'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { useAssessmentPosterLock } from '@/context/BackgroundContext';
import SkillSelectorCard from '@/components/candidate/SkillSelectorCard';
import SkillTierBadge from '@/components/candidate/SkillTierBadge';
import SkillUpdateRequestPanel from '@/components/candidate/SkillUpdateRequestPanel';
import { api } from '@/lib/api';
import { normalizeSkills } from '@/lib/formatters';
import { CandidateSkillStatus } from '@/types';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Camera,
  CheckCircle2,
  Clock,
  Lock,
  Maximize2,
  ShieldCheck,
  Sparkles,
  VideoOff,
  XCircle,
} from 'lucide-react';

interface SelfTestQuestion {
  id: string;
  skill: string;
  difficulty: string;
  category: string;
  prompt: string;
  codeSnippet?: string;
  options: string[];
}

interface SelfTestSession {
  sessionId: string;
  title: string;
  durationMinutes: number;
  skills: string[];
  totalQuestions: number;
  questions: SelfTestQuestion[];
}

interface BreakdownItem {
  id: string;
  skill: string;
  prompt: string;
  options: string[];
  selectedIndex: number;
  correctIndex: number;
  isCorrect: boolean;
  explanation: string;
}

const MAX_WARNINGS = 3;

export default function CandidateSkillTestPage() {
  const [phase, setPhase] = useState<'setup' | 'active' | 'completed'>('setup');
  useAssessmentPosterLock(phase === 'active');
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [skillStatus, setSkillStatus] = useState<CandidateSkillStatus | null>(null);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [savingSkills, setSavingSkills] = useState(false);
  const [confirmingSkills, setConfirmingSkills] = useState(false);

  // Camera state
  const streamRef = useRef<MediaStream | null>(null);
  const setupVideoRef = useRef<HTMLVideoElement | null>(null);
  const pipVideoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraGranted, setCameraGranted] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Active test state
  const [startingTest, setStartingTest] = useState(false);
  const [session, setSession] = useState<SelfTestSession | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Proctoring state
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [fullscreenExitCount, setFullscreenExitCount] = useState(0);
  const [proctorBlockedReason, setProctorBlockedReason] = useState<string | null>(null);

  // Results state
  const [result, setResult] = useState<{
    title: string;
    scorePercentage: number;
    correctCount: number;
    totalQuestions: number;
    badgeTier?: string;
    badgeLabel?: string;
    skills: string[];
    proctoring: any;
    breakdown: BreakdownItem[];
  } | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraGranted(false);
  }, []);

  const exitFullscreenSafely = useCallback(() => {
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  const loadSkillStatus = useCallback(async () => {
    try {
      const statusData = await api.getMySkillStatus();
      setSkillStatus(statusData);
      setSelectedSkills(normalizeSkills(statusData?.skills));
    } catch {
      const cand: any = await api.getMyCandidateProfile().catch(() => null);
      if (cand) {
        setSelectedSkills(normalizeSkills(cand?.skills));
      }
    } finally {
      setLoadingProfile(false);
    }
  }, []);

  // Load candidate profile skills & lock status initially
  useEffect(() => {
    loadSkillStatus();

    return () => {
      stopCamera();
      exitFullscreenSafely();
    };
  }, [loadSkillStatus, stopCamera, exitFullscreenSafely]);

  // Attach active webcam stream to visible video preview whenever phase changes
  useEffect(() => {
    const stream = streamRef.current;
    if (!stream) return;
    if (phase === 'setup' && setupVideoRef.current) {
      setupVideoRef.current.srcObject = stream;
    }
    if (phase === 'active' && pipVideoRef.current) {
      pipVideoRef.current.srcObject = stream;
    }
  }, [phase, cameraGranted]);

  const handleRequestCamera = async () => {
    setCameraError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not supported in this browser.');
      return;
    }

    try {
      setCameraLoading(true);
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraGranted(true);
      if (setupVideoRef.current) {
        setupVideoRef.current.srcObject = stream;
      }
    } catch (err: any) {
      setCameraGranted(false);
      setCameraError(
        err?.name === 'NotAllowedError'
          ? 'Camera permission was denied. Allow camera access in your browser site settings and retry.'
          : err?.message || 'Unable to access camera. Check that a webcam is connected and permitted.'
      );
    } finally {
      setCameraLoading(false);
    }
  };

  const handleSaveSkillsInline = async () => {
    try {
      setSavingSkills(true);
      setError(null);
      await api.updateMyCandidateProfile({ skills: selectedSkills });
      await loadSkillStatus();
    } catch (err: any) {
      setError(err?.message || 'Unable to save skills to profile.');
    } finally {
      setSavingSkills(false);
    }
  };

  const handleConfirmLockSkills = async () => {
    try {
      setConfirmingSkills(true);
      setError(null);
      await api.confirmMySkills(selectedSkills);
      await loadSkillStatus();
    } catch (err: any) {
      setError(err?.message || 'Unable to confirm and lock skills.');
    } finally {
      setConfirmingSkills(false);
    }
  };

  const submitTest = useCallback(
    async (autoSubmitted = false) => {
      if (!session || submitting) return;
      try {
        setSubmitting(true);
        setError(null);
        const res = await api.post('/assessments/self-test/submit', {
          sessionId: session.sessionId,
          skills: session.skills,
          questionIds: session.questions.map((q) => q.id),
          answers,
          proctoring: {
            cameraGranted,
            fullscreenUsed: true,
            tabSwitchCount,
            fullscreenExitCount,
            autoSubmitted,
          },
        });
        setResult(res.data?.data);
        setPhase('completed');
        setProctorBlockedReason(null);
        stopCamera();
        exitFullscreenSafely();
        await loadSkillStatus();
      } catch (err: any) {
        setError(err?.message || 'Failed to submit test.');
      } finally {
        setSubmitting(false);
      }
    },
    [
      session,
      submitting,
      answers,
      cameraGranted,
      tabSwitchCount,
      fullscreenExitCount,
      stopCamera,
      exitFullscreenSafely,
      loadSkillStatus,
    ]
  );

  // Countdown timer during active test
  useEffect(() => {
    if (phase !== 'active' || secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          submitTest(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [phase, secondsLeft, submitTest]);

  // Enforce Fullscreen + Detect Tab Switching / Window Blur during active test
  useEffect(() => {
    if (phase !== 'active') return;

    const handleViolation = (kind: 'tab' | 'fullscreen', reasonText: string) => {
      if (submitting) return;
      if (kind === 'tab') {
        setTabSwitchCount((prev) => {
          const next = prev + 1;
          if (next + fullscreenExitCount >= MAX_WARNINGS) {
            submitTest(true);
          }
          return next;
        });
      } else {
        setFullscreenExitCount((prev) => {
          const next = prev + 1;
          if (tabSwitchCount + next >= MAX_WARNINGS) {
            submitTest(true);
          }
          return next;
        });
      }
      setProctorBlockedReason(reasonText);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        handleViolation(
          'tab',
          'Tab switch or minimized browser detected. Stay on the test window to continue.'
        );
      }
    };

    const onWindowBlur = () => {
      handleViolation(
        'tab',
        'Window focus left the assessment screen. Return and stay in fullscreen mode.'
      );
    };

    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        handleViolation(
          'fullscreen',
          'Fullscreen mode was exited. Re-enter fullscreen to unlock your test questions.'
        );
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('fullscreenchange', onFullscreenChange);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, [phase, submitting, tabSwitchCount, fullscreenExitCount, submitTest]);

  const handleEnterFullscreenAndStart = async () => {
    setError(null);
    if (selectedSkills.length === 0) {
      setError('Select or write at least one skill before starting the MCQ test.');
      return;
    }
    if (!cameraGranted || !streamRef.current) {
      setError('Enable camera access first before starting the proctored test.');
      return;
    }

    try {
      setStartingTest(true);
      if (!skillStatus?.skillsLocked) {
        await api.confirmMySkills(selectedSkills).catch(() => {});
      }

      const res = await api.post('/assessments/self-test/start', {
        skills: selectedSkills,
      });
      const testSession: SelfTestSession = res.data?.data;

      // Request fullscreen before unlocking test
      const docEl = document.documentElement as any;
      if (docEl.requestFullscreen) {
        await docEl.requestFullscreen();
      } else if (docEl.webkitRequestFullscreen) {
        await docEl.webkitRequestFullscreen();
      }

      setSession(testSession);
      setAnswers({});
      setCurrentIdx(0);
      setTabSwitchCount(0);
      setFullscreenExitCount(0);
      setProctorBlockedReason(null);
      setSecondsLeft((testSession.durationMinutes || 60) * 60);
      setPhase('active');
    } catch (err: any) {
      setError(
        err?.message ||
          'Unable to enter fullscreen or start the test. Allow fullscreen permission and try again.'
      );
    } finally {
      setStartingTest(false);
    }
  };

  const handleReenterFullscreen = async () => {
    try {
      const docEl = document.documentElement as any;
      if (!document.fullscreenElement && docEl.requestFullscreen) {
        await docEl.requestFullscreen();
      }
      setProctorBlockedReason(null);
    } catch {
      setError('Fullscreen permission is required to resume this test.');
    }
  };

  const formatTimer = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const totalWarnings = tabSwitchCount + fullscreenExitCount;
  const activeQuestion = session?.questions[currentIdx];
  const answeredCount = Object.keys(answers).length;
  const skillsLocked = Boolean(skillStatus?.skillsLocked && !skillStatus?.canRetakeSkillTest);
  const testAlreadyLocked = Boolean(
    skillStatus?.skillTestCompleted && !skillStatus?.canRetakeSkillTest
  );

  return (
    <ProtectedRoute allowedRoles={['CANDIDATE', 'ADMIN']}>
      <AppShell>
        {/* SETUP PHASE */}
        {phase === 'setup' && (
          <div className="space-y-6 pb-12 max-w-5xl mx-auto">
            <div className="bg-[#101014]/75 backdrop-blur-xl p-6 rounded-xl border border-white/[0.09] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <Link
                    href="/dashboard/candidate"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#191920]/80 hover:bg-[#23232B] border border-white/10 text-xs text-[#D4D4D8] hover:text-white transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Dashboard
                  </Link>
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#C89B3C]/10 text-[#C89B3C] border border-[#C89B3C]/25">
                    Proctored MCQ verification
                  </span>
                </div>
                <h1 className="text-2xl font-semibold tracking-tight text-[#EDEDED]">
                  Skill verification test
                </h1>
                <p className="text-xs text-[#B4B4BE] mt-1">
                  Confirm your selected skills, enable webcam access, and complete the fullscreen MCQ assessment.
                </p>
              </div>
              <div className="px-3.5 py-2 rounded-xl bg-[#08080A]/85 border border-white/[0.08] text-xs font-mono text-[#D4D4D8]">
                Format: 15–20 AI MCQs · 60 mins
              </div>
            </div>

            {skillStatus?.canRetakeSkillTest && (
              <div className="p-4 rounded-xl bg-[#0C1C15]/85 border border-[#4CC38A]/40 text-xs flex items-center gap-2.5 text-[#6EE7B7]">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#4CC38A]" strokeWidth={1.75} />
                <span>
                  Admin approved your skill update request! Update &amp; confirm your skills below, then take your one-time 60-minute AI MCQ retake.
                </span>
              </div>
            )}

            {error && (
              <div className="p-3.5 rounded-xl bg-[#2A1014]/90 border border-[#F87171]/40 text-[#FECACA] text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-[#F87171]" strokeWidth={1.5} />
                <span>{error}</span>
              </div>
            )}

            {testAlreadyLocked ? (
              <div className="space-y-6">
                <div className="glass-panel p-6 rounded-xl space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
                    <div className="flex items-start gap-3">
                      <div className="w-11 h-11 rounded-xl bg-[#C89B3C]/15 border border-[#C89B3C]/35 text-[#C89B3C] flex items-center justify-center shrink-0">
                        <Lock className="w-5 h-5" strokeWidth={1.75} />
                      </div>
                      <div>
                        <h2 className="text-lg font-semibold text-[#EDEDED]">
                          Skill verification completed &amp; locked
                        </h2>
                        <p className="text-xs text-[#B4B4BE] mt-0.5">
                          Your confirmed skills, verified score, and quality tier badge are finalized. Direct retakes are disabled unless an Admin approves a request.
                        </p>
                      </div>
                    </div>
                    <SkillTierBadge
                      tier={skillStatus?.skillBadgeTier}
                      score={skillStatus?.skillTestScore}
                      size="lg"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    <div className="p-4 rounded-xl bg-[#08080A]/80 border border-white/[0.08]">
                      <span className="text-[#B4B4BE] block">Verified Score</span>
                      <span className="text-2xl font-semibold font-mono tabular-nums text-[#4CC38A] mt-1 block">
                        {typeof skillStatus?.skillTestScore === 'number'
                          ? `${Math.round(skillStatus.skillTestScore)}%`
                          : '—'}
                      </span>
                    </div>
                    <div className="p-4 rounded-xl bg-[#08080A]/80 border border-white/[0.08]">
                      <span className="text-[#B4B4BE] block">Last Attempt MCQs</span>
                      <span className="text-2xl font-semibold font-mono tabular-nums text-[#EDEDED] mt-1 block">
                        {skillStatus?.latestSession
                          ? `${skillStatus.latestSession.correctCount ?? 0}/${skillStatus.latestSession.totalQuestions}`
                          : 'Completed'}
                      </span>
                    </div>
                    <div className="p-4 rounded-xl bg-[#08080A]/80 border border-white/[0.08]">
                      <span className="text-[#B4B4BE] block">Verified On</span>
                      <span className="text-sm font-mono text-[#D4D4D8] mt-1.5 block">
                        {skillStatus?.skillTestTakenAt
                          ? new Date(skillStatus.skillTestTakenAt).toLocaleDateString()
                          : 'Recorded'}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-medium text-[#E4E4E7]">Confirmed &amp; Locked Skills</p>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedSkills.map((sk) => (
                        <span
                          key={sk}
                          className="px-2.5 py-1 rounded-lg bg-[#C89B3C]/15 border border-[#C89B3C]/40 text-[#F3D792] text-[11px] font-medium"
                        >
                          {sk}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <SkillUpdateRequestPanel
                  latestRequest={skillStatus?.latestSkillUpdateRequest}
                  canRetakeSkillTest={Boolean(skillStatus?.canRetakeSkillTest)}
                  onSubmitted={loadSkillStatus}
                />
              </div>
            ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Skill Selection + Custom Skills */}
              <div className="lg:col-span-7 glass-panel p-6 rounded-xl space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#EDEDED] flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#C89B3C]" strokeWidth={1.5} />
                    Step 1 · Select &amp; confirm skills (locks once confirmed)
                  </h2>
                  <span className="text-[11px] font-mono tabular-nums text-[#C89B3C]">
                    {selectedSkills.length} selected
                  </span>
                </div>

                {loadingProfile ? (
                  <p className="text-xs text-[#B4B4BE] py-6">Loading your profile skills...</p>
                ) : (
                  <SkillSelectorCard
                    selectedSkills={selectedSkills}
                    onChange={setSelectedSkills}
                    onSave={handleSaveSkillsInline}
                    saving={savingSkills}
                    saveLabel="Save draft skills"
                    locked={skillsLocked}
                    onConfirmLock={handleConfirmLockSkills}
                    confirmingLock={confirmingSkills}
                    confirmLockLabel="Confirm & lock skills"
                  />
                )}
              </div>

              {/* Right: Camera Verification + Fullscreen Start */}
              <div className="lg:col-span-5 space-y-4">
                <div className="glass-panel p-6 rounded-xl space-y-4 text-xs">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-[#EDEDED] flex items-center gap-2">
                      <Camera className="w-4 h-4 text-[#C89B3C]" strokeWidth={1.5} />
                      Step 2 · Camera check
                    </h2>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-medium border ${
                        cameraGranted
                          ? 'bg-[#4CC38A]/10 text-[#4CC38A] border-[#4CC38A]/25'
                          : 'bg-[#C89B3C]/10 text-[#C89B3C] border-[#C89B3C]/25'
                      }`}
                    >
                      {cameraGranted ? 'Camera active' : 'Required'}
                    </span>
                  </div>

                  {/* Webcam preview box */}
                  <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-[#060608] border border-white/[0.08] flex items-center justify-center">
                    <video
                      ref={setupVideoRef}
                      autoPlay
                      muted
                      playsInline
                      className={`h-full w-full object-cover ${cameraGranted ? 'block' : 'hidden'}`}
                    />
                    {!cameraGranted && (
                      <div className="text-center p-4 space-y-2">
                        <VideoOff className="w-8 h-8 text-[#B4B4BE] mx-auto" strokeWidth={1.5} />
                        <p className="text-[#D4D4D8] font-medium">Webcam preview inactive</p>
                        <p className="text-[11px] text-[#B4B4BE]">
                          Grant camera access so proctoring stays verified during the test.
                        </p>
                      </div>
                    )}
                  </div>

                  {cameraError && (
                    <div className="p-3 rounded-lg bg-[#2A1014]/90 border border-[#F87171]/40 text-[#FECACA] text-[11px]">
                      {cameraError}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleRequestCamera}
                    disabled={cameraLoading}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#191920]/85 hover:bg-[#23232B] border border-white/15 text-[#F8FAFC] font-medium flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                  >
                    <Camera className="w-4 h-4 text-[#C89B3C]" strokeWidth={1.5} />
                    {cameraLoading
                      ? 'Requesting camera...'
                      : cameraGranted
                        ? 'Recheck camera'
                        : 'Allow camera access'}
                  </button>
                </div>

                {/* Proctoring Rules & Launch */}
                <div className="glass-panel p-6 rounded-xl space-y-4 text-xs">
                  <h2 className="text-sm font-semibold text-[#EDEDED] flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#4CC38A]" strokeWidth={1.5} />
                    Fullscreen &amp; tab-lock rules
                  </h2>
                  <ul className="space-y-2 text-[#D4D4D8] text-[11px] leading-relaxed">
                    <li>· 15 to 20 AI-generated &amp; varied MCQs unique to your skills, with a 60-minute timer.</li>
                    <li>· Skills and results lock automatically once confirmed — retakes require Admin approval.</li>
                    <li>· The test opens in locked fullscreen mode with your webcam enabled.</li>
                    <li>· Reaching {MAX_WARNINGS} tab-switch or fullscreen-exit warnings auto-submits your test.</li>
                  </ul>

                  <button
                    type="button"
                    onClick={handleEnterFullscreenAndStart}
                    disabled={startingTest || !cameraGranted || selectedSkills.length === 0}
                    className="w-full py-3 px-4 rounded-lg bg-[#EDEDED] hover:bg-white text-[#141415] font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <Maximize2 className="w-4 h-4" strokeWidth={1.75} />
                    {startingTest
                      ? 'Generating AI MCQs & entering fullscreen...'
                      : 'Lock skills, enter fullscreen & start (60 min)'}
                  </button>
                </div>
              </div>
            </div>
            )}
          </div>
        )}

        {/* ACTIVE FULLSCREEN LOCKED MCQ RUNNER */}
        {phase === 'active' && session && activeQuestion && (
          <div
            onContextMenu={(e) => e.preventDefault()}
            onCopy={(e) => e.preventDefault()}
            className="fixed inset-0 z-50 bg-[#050507] text-[#EDEDED] overflow-y-auto select-none"
          >
            {/* Top Proctoring Header */}
            <header className="sticky top-0 z-20 border-b border-white/[0.08] bg-[#070709]/95 backdrop-blur-xl px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h1 className="text-sm font-semibold text-[#EDEDED] truncate">{session.title}</h1>
                <p className="text-[11px] text-[#B4B4BE] font-mono tabular-nums">
                  Question {currentIdx + 1} of {session.totalQuestions} · {answeredCount} answered
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono tabular-nums flex items-center gap-1.5 ${
                    totalWarnings > 0
                      ? 'bg-[#2A1014]/90 border-[#F87171]/40 text-[#FECACA]'
                      : 'bg-[#101014] border-white/10 text-[#4CC38A]'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Warnings: {totalWarnings}/{MAX_WARNINGS}</span>
                </div>

                <div
                  className={`px-3 py-1.5 rounded-lg border text-xs font-mono tabular-nums font-medium flex items-center gap-1.5 ${
                    secondsLeft < 180
                      ? 'bg-[#2A1014]/90 border-[#F87171]/40 text-[#FECACA]'
                      : 'bg-[#101014] border-white/15 text-[#C89B3C]'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" strokeWidth={1.5} />
                  {formatTimer(secondsLeft)}
                </div>
              </div>
            </header>

            {/* Fullscreen / Tab-Switch Blocker Overlay */}
            {proctorBlockedReason && (
              <div className="fixed inset-0 z-50 bg-black/92 backdrop-blur-xl flex items-center justify-center p-4">
                <div className="max-w-md w-full video-glass-panel rounded-xl p-6 text-center space-y-4">
                  <div className="w-12 h-12 rounded-xl bg-[#2A1014]/90 border border-[#F87171]/40 flex items-center justify-center mx-auto text-[#F87171]">
                    <AlertTriangle className="w-6 h-6" strokeWidth={1.5} />
                  </div>
                  <h2 className="text-lg font-semibold text-[#F8FAFC]">
                    Proctoring interruption detected
                  </h2>
                  <p className="text-xs text-[#D4D4D8] leading-relaxed">{proctorBlockedReason}</p>
                  <p className="text-xs font-mono text-[#FCA5A5]">
                    Warning {totalWarnings} of {MAX_WARNINGS} recorded
                  </p>
                  <button
                    type="button"
                    onClick={handleReenterFullscreen}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#EDEDED] hover:bg-white text-[#141415] text-xs font-semibold flex items-center justify-center gap-2"
                  >
                    <Maximize2 className="w-4 h-4" strokeWidth={1.75} />
                    Re-enter fullscreen &amp; resume test
                  </button>
                </div>
              </div>
            )}

            <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Main MCQ Card */}
              <div className="lg:col-span-8 glass-panel p-6 rounded-xl space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium px-2.5 py-0.5 rounded bg-[#C89B3C]/10 text-[#C89B3C] border border-[#C89B3C]/25">
                    {activeQuestion.skill}
                  </span>
                  <span className="text-[11px] font-mono text-[#B4B4BE]">
                    {activeQuestion.difficulty} · MCQ
                  </span>
                </div>

                <h2 className="text-base sm:text-lg font-medium text-[#F8FAFC] leading-relaxed">
                  {activeQuestion.prompt}
                </h2>

                {activeQuestion.codeSnippet && (
                  <pre className="p-4 rounded-xl bg-[#090B0E] border border-white/10 text-xs font-mono text-[#E4E4E7] overflow-x-auto">
                    {activeQuestion.codeSnippet}
                  </pre>
                )}

                <div className="space-y-2.5">
                  {activeQuestion.options.map((opt, idx) => {
                    const isSelected = answers[activeQuestion.id] === idx;
                    const letter = String.fromCharCode(65 + idx);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [activeQuestion.id]: idx }))
                        }
                        className={`w-full text-left p-3.5 rounded-xl border text-xs sm:text-sm flex items-start gap-3 transition-colors ${
                          isSelected
                            ? 'bg-[#171510]/90 border-[#C89B3C] text-[#F8FAFC]'
                            : 'bg-[#090B0E]/85 border-white/10 text-[#D4D4D8] hover:border-white/25 hover:bg-[#12151B]'
                        }`}
                      >
                        <span
                          className={`w-6 h-6 rounded-md flex items-center justify-center font-mono text-xs font-semibold shrink-0 ${
                            isSelected
                              ? 'bg-[#C89B3C] text-[#111318]'
                              : 'bg-white/10 text-[#E4E4E7]'
                          }`}
                        >
                          {letter}
                        </span>
                        <span className="leading-relaxed">{opt}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={currentIdx === 0}
                    onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#191920] hover:bg-[#23232B] border border-white/10 text-xs font-medium text-[#EDEDED] disabled:opacity-40"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Previous
                  </button>

                  {currentIdx < session.questions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setCurrentIdx((i) => Math.min(session.questions.length - 1, i + 1))
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EDEDED] hover:bg-white text-[#141415] text-xs font-medium"
                    >
                      Next question
                      <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => submitTest(false)}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#4CC38A] hover:bg-[#3DB37B] text-[#08130D] text-xs font-semibold disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />
                      {submitting ? 'Submitting...' : 'Submit MCQ test'}
                    </button>
                  )}
                </div>
              </div>

              {/* Right Sidebar: Live Camera PIP + Question Palette */}
              <div className="lg:col-span-4 space-y-4">
                <div className="glass-panel p-4 rounded-xl space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-[#E4E4E7] flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#4CC38A]" />
                      Camera proctoring active
                    </span>
                    <span className="font-mono text-[#B4B4BE]">LIVE</span>
                  </div>
                  <video
                    ref={pipVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className="w-full aspect-video rounded-lg object-cover bg-black border border-white/10"
                  />
                </div>

                <div className="glass-panel p-4 rounded-xl space-y-3">
                  <p className="text-xs font-medium text-[#E4E4E7]">Question navigator</p>
                  <div className="grid grid-cols-4 gap-2">
                    {session.questions.map((q, idx) => {
                      const answered = typeof answers[q.id] === 'number';
                      const current = idx === currentIdx;
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => setCurrentIdx(idx)}
                          className={`h-9 rounded-lg font-mono text-xs font-medium border transition-colors ${
                            current
                              ? 'bg-[#C89B3C] text-[#111318] border-[#C89B3C]'
                              : answered
                                ? 'bg-[#4CC38A]/15 text-[#4CC38A] border-[#4CC38A]/35'
                                : 'bg-[#090B0E] text-[#D4D4D8] border-white/10 hover:border-white/25'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => submitTest(false)}
                    className="w-full py-2.5 rounded-lg bg-[#EDEDED] hover:bg-white text-[#141415] text-xs font-semibold transition-colors disabled:opacity-50"
                  >
                    {submitting ? 'Submitting...' : `Finish & submit (${answeredCount}/${session.totalQuestions})`}
                  </button>
                </div>
              </div>
            </main>
          </div>
        )}

        {/* COMPLETED RESULTS VIEW */}
        {phase === 'completed' && result && (
          <div className="space-y-6 pb-12 max-w-4xl mx-auto">
            <div className="glass-panel p-8 rounded-xl text-center space-y-4">
              <div className="w-12 h-12 rounded-xl bg-[#4CC38A]/15 border border-[#4CC38A]/30 text-[#4CC38A] flex items-center justify-center mx-auto">
                <Award className="w-6 h-6" strokeWidth={1.5} />
              </div>
              <div>
                <h1 className="text-2xl font-semibold text-[#EDEDED]">
                  Skill test completed &amp; locked
                </h1>
                <p className="text-xs text-[#B4B4BE] mt-1">{result.title}</p>
                <div className="mt-3 flex justify-center">
                  <SkillTierBadge
                    tier={result.badgeTier}
                    score={result.scorePercentage}
                    size="lg"
                  />
                </div>
              </div>

              <div className="inline-flex flex-wrap items-center justify-center gap-6 px-6 py-4 rounded-xl bg-[#08080A]/85 border border-white/[0.08]">
                <div>
                  <span className="text-[11px] text-[#B4B4BE] block">Score</span>
                  <span className="text-2xl font-semibold font-mono tabular-nums text-[#4CC38A]">
                    {result.scorePercentage}%
                  </span>
                </div>
                <div className="h-8 w-px bg-white/10 hidden sm:block" />
                <div>
                  <span className="text-[11px] text-[#B4B4BE] block">Correct MCQs</span>
                  <span className="text-2xl font-semibold font-mono tabular-nums text-[#EDEDED]">
                    {result.correctCount}/{result.totalQuestions}
                  </span>
                </div>
                <div className="h-8 w-px bg-white/10 hidden sm:block" />
                <div>
                  <span className="text-[11px] text-[#B4B4BE] block">Tab / Fullscreen warnings</span>
                  <span className="text-2xl font-semibold font-mono tabular-nums text-[#C89B3C]">
                    {(result.proctoring?.tabSwitchCount ?? 0) +
                      (result.proctoring?.fullscreenExitCount ?? 0)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Link
                  href="/dashboard/candidate"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EDEDED] hover:bg-white text-[#141415] text-xs font-medium"
                >
                  <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Back to dashboard
                </Link>
                <button
                  type="button"
                  onClick={() => setPhase('setup')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#191920] hover:bg-[#23232B] border border-white/15 text-[#EDEDED] text-xs font-medium"
                >
                  <Lock className="w-3.5 h-3.5 text-[#C89B3C]" strokeWidth={1.5} />
                  Request Admin skill update / retake
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-[#EDEDED]">MCQ answer review</h2>
              {result.breakdown.map((item, idx) => (
                <div key={item.id} className="glass-panel p-5 rounded-xl space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-medium text-[#EDEDED]">
                      {idx + 1}. {item.prompt}
                    </span>
                    {item.isCorrect ? (
                      <span className="inline-flex items-center gap-1 text-[#4CC38A] shrink-0 font-medium">
                        <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} /> Correct
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[#FCA5A5] shrink-0 font-medium">
                        <XCircle className="w-4 h-4" strokeWidth={1.5} /> Incorrect
                      </span>
                    )}
                  </div>
                  <p className="text-[#B4B4BE]">
                    Your answer:{' '}
                    <span className="text-[#EDEDED]">
                      {item.selectedIndex >= 0 ? item.options[item.selectedIndex] : 'Not answered'}
                    </span>
                    {!item.isCorrect && (
                      <>
                        {' · '}Correct:{' '}
                        <span className="text-[#4CC38A]">{item.options[item.correctIndex]}</span>
                      </>
                    )}
                  </p>
                  <p className="text-[11px] text-[#D4D4D8] bg-[#08080A]/80 p-2.5 rounded-lg border border-white/[0.06]">
                    {item.explanation}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </AppShell>
    </ProtectedRoute>
  );
}

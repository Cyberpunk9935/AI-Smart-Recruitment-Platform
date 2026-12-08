'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  AlertCircle,
  AlertTriangle,
  BrainCircuit,
  Camera,
  CheckCircle2,
  Clock,
  Code2,
  Maximize2,
  Mic,
  MicOff,
  ShieldCheck,
  VideoOff,
  XCircle,
} from 'lucide-react';
import { useAssessmentPosterLock } from '@/context/BackgroundContext';
import VoiceAnswerRecorder, { VoiceAnswerValue } from '@/components/candidate/VoiceAnswerRecorder';
import CodingSandboxRunner, {
  CodingSandboxValue,
  SandboxTestCase,
} from '@/components/candidate/CodingSandboxRunner';
import { AnimatePresence, motion } from 'motion/react';

interface QuestionView {
  id: string;
  skill: string;
  difficulty: string;
  category: string;
  type?: 'MCQ' | 'VOICE' | 'CODING';
  minDurationSeconds?: number;
  prompt: string;
  codeSnippet?: string;
  starterCode?: string;
  language?: 'javascript' | 'system_design';
  functionName?: string;
  testCases?: SandboxTestCase[];
  rubricCriteria?: string[];
  options: string[];
  correctIndex?: number;
  selectedIndex?: number;
  voiceResponse?: VoiceAnswerValue;
  codingResponse?: CodingSandboxValue;
  explanation?: string;
}

interface PortalSession {
  id: string;
  title: string;
  difficulty: string;
  durationMinutes: number;
  totalQuestions: number;
  mcqCount?: number;
  voiceCount?: number;
  codingCount?: number;
  status: string;
  expiresAt: string;
  startedAt?: string;
  completedAt?: string;
  scorePercentage?: number;
  correctCount?: number;
  candidate: { firstName: string; lastName: string; email: string };
  job: { title: string; department: string; company?: string; level: string };
  questions: QuestionView[];
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
const MAX_WARNINGS = 3;

export default function AssessmentPortalPage() {
  const params = useParams();
  const router = useRouter();
  const token = String(params?.token || '');

  const [phase, setPhase] = useState<'gate' | 'active' | 'completed'>('gate');
  useAssessmentPosterLock(phase === 'active');
  const [session, setSession] = useState<PortalSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Answers & navigation
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [voiceResponses, setVoiceResponses] = useState<Record<string, VoiceAnswerValue>>({});
  const [codingResponses, setCodingResponses] = useState<Record<string, CodingSandboxValue>>({});
  const [submitting, setSubmitting] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  // Proctoring: Camera + Microphone + Fullscreen + Tab-Lock
  const streamRef = useRef<MediaStream | null>(null);
  const gateVideoRef = useRef<HTMLVideoElement | null>(null);
  const pipVideoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraGranted, setCameraGranted] = useState(false);
  const [microphoneGranted, setMicrophoneGranted] = useState(false);
  const [checkingDevices, setCheckingDevices] = useState(false);
  const [deviceError, setDeviceError] = useState<string | null>(null);
  const [startingExam, setStartingExam] = useState(false);

  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [fullscreenExitCount, setFullscreenExitCount] = useState(0);
  const [proctorBlockedReason, setProctorBlockedReason] = useState<string | null>(null);

  const [submissionResult, setSubmissionResult] = useState<{
    scorePercentage: number;
    correctCount: number;
    totalQuestions: number;
    eligibleForInterview?: boolean;
    breakdown: Array<{
      id: string;
      type?: 'MCQ' | 'VOICE' | 'CODING';
      language?: 'javascript' | 'system_design';
      skill: string;
      prompt: string;
      selectedIndex: number;
      correctIndex: number;
      isCorrect: boolean;
      voiceResponse?: VoiceAnswerValue;
      codingResponse?: CodingSandboxValue;
      explanation: string;
    }>;
  } | null>(null);

  const stopDevices = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraGranted(false);
    setMicrophoneGranted(false);
  }, []);

  const exitFullscreenSafely = useCallback(() => {
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    const loadSession = async () => {
      try {
        setLoading(true);
        const res = await fetch(`${API_BASE}/assessments/portal/${encodeURIComponent(token)}`);
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'Unable to load assessment.');
        }
        const data: PortalSession = json.data;
        setSession(data);

        if (data.status === 'COMPLETED') {
          setPhase('completed');
        } else if (data.startedAt && data.durationMinutes) {
          const endMs =
            new Date(data.startedAt).getTime() + data.durationMinutes * 60 * 1000;
          const remaining = Math.max(60, Math.floor((endMs - Date.now()) / 1000));
          setSecondsLeft(remaining);
        } else {
          setSecondsLeft((data.durationMinutes || 60) * 60);
        }
      } catch (err: any) {
        setError(err.message || 'Invalid or expired assessment link or key.');
      } finally {
        setLoading(false);
      }
    };
    loadSession();

    return () => {
      stopDevices();
      exitFullscreenSafely();
    };
  }, [token, stopDevices, exitFullscreenSafely]);

  // Keep live video preview synced cleanly across gate/active phases
  useEffect(() => {
    const stream = streamRef.current;
    if (!stream) return;
    if (phase === 'gate' && gateVideoRef.current) {
      gateVideoRef.current.srcObject = stream;
    }
    if (phase === 'active' && pipVideoRef.current) {
      pipVideoRef.current.srcObject = stream;
    }
  }, [phase, cameraGranted, microphoneGranted]);

  const handleRequestCameraAndMic = async () => {
    setDeviceError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setDeviceError('Camera and microphone access are not supported in this browser.');
      return;
    }

    try {
      setCheckingDevices(true);
      stopDevices();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: true,
      });
      const hasVideo = stream.getVideoTracks().some((t) => t.readyState === 'live');
      const hasAudio = stream.getAudioTracks().some((t) => t.readyState === 'live');
      if (!hasVideo || !hasAudio) {
        stream.getTracks().forEach((t) => t.stop());
        setDeviceError('Both active camera AND microphone permissions are required to begin.');
        return;
      }

      streamRef.current = stream;
      setCameraGranted(true);
      setMicrophoneGranted(true);
      if (gateVideoRef.current) {
        gateVideoRef.current.srcObject = stream;
      }
    } catch (err: any) {
      stopDevices();
      setDeviceError(
        err?.name === 'NotAllowedError'
          ? 'Camera or microphone permission was denied. Allow BOTH Camera and Microphone access in your browser site settings and retry.'
          : err?.message || 'Unable to access camera and microphone. Connect both devices and grant permission.'
      );
    } finally {
      setCheckingDevices(false);
    }
  };

  const submitAssessment = useCallback(
    async (autoSubmitted = false) => {
      if (!session || submitting) return;
      try {
        setSubmitting(true);
        setError(null);

        const cleanVoicePayload: Record<
          string,
          { transcript?: string; durationSeconds?: number; audioCaptured?: boolean }
        > = {};
        for (const [qId, val] of Object.entries(voiceResponses)) {
          cleanVoicePayload[qId] = {
            transcript: val.transcript,
            durationSeconds: val.durationSeconds,
            audioCaptured: val.audioCaptured,
          };
        }

        const cleanCodingPayload: Record<string, CodingSandboxValue> = {};
        for (const [qId, val] of Object.entries(codingResponses)) {
          cleanCodingPayload[qId] = {
            code: val.code,
            notes: val.notes,
            language: val.language,
            clientPassedCount: val.clientPassedCount,
            clientTotalCount: val.clientTotalCount,
          };
        }

        const res = await fetch(
          `${API_BASE}/assessments/portal/${encodeURIComponent(token)}/submit`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              answers,
              voiceResponses: cleanVoicePayload,
              codingResponses: cleanCodingPayload,
              proctoring: {
                cameraGranted,
                microphoneGranted,
                fullscreenUsed: true,
                tabSwitchCount,
                fullscreenExitCount,
                autoSubmitted,
              },
            }),
          }
        );
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'Failed to submit answers');
        }
        setSubmissionResult(json.data);
        setPhase('completed');
        setProctorBlockedReason(null);
        stopDevices();
        exitFullscreenSafely();
      } catch (err: any) {
        setError(err.message || 'Submission failed');
      } finally {
        setSubmitting(false);
      }
    },
    [
      session,
      submitting,
      token,
      answers,
      voiceResponses,
      codingResponses,
      cameraGranted,
      microphoneGranted,
      tabSwitchCount,
      fullscreenExitCount,
      stopDevices,
      exitFullscreenSafely,
    ]
  );

  // Countdown timer during active proctored session
  useEffect(() => {
    if (phase !== 'active' || secondsLeft === null || secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          clearInterval(timer);
          submitAssessment(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [phase, secondsLeft, submitAssessment]);

  // Enforce Fullscreen + Tab-Switch Lock during active exam
  useEffect(() => {
    if (phase !== 'active') return;

    const handleViolation = (kind: 'tab' | 'fullscreen', reasonText: string) => {
      if (submitting) return;
      if (kind === 'tab') {
        setTabSwitchCount((prev) => {
          const next = prev + 1;
          if (next + fullscreenExitCount >= MAX_WARNINGS) {
            submitAssessment(true);
          }
          return next;
        });
      } else {
        setFullscreenExitCount((prev) => {
          const next = prev + 1;
          if (tabSwitchCount + next >= MAX_WARNINGS) {
            submitAssessment(true);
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
          'Tab switching or browser minimization detected. Stay on this assessment tab.'
        );
      }
    };

    const onWindowBlur = () => {
      handleViolation(
        'tab',
        'Window focus left the proctored assessment. Return and remain in fullscreen mode.'
      );
    };

    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        handleViolation(
          'fullscreen',
          'Fullscreen mode was exited. Re-enter fullscreen to unlock your assessment.'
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
  }, [phase, submitting, tabSwitchCount, fullscreenExitCount, submitAssessment]);

  const handleEnterFullscreenAndBegin = async () => {
    setError(null);
    if (!cameraGranted || !microphoneGranted || !streamRef.current) {
      setError('Allow BOTH Camera and Microphone permissions before entering the assessment.');
      return;
    }

    try {
      setStartingExam(true);
      const docEl = document.documentElement as any;
      if (docEl.requestFullscreen) {
        await docEl.requestFullscreen();
      } else if (docEl.webkitRequestFullscreen) {
        await docEl.webkitRequestFullscreen();
      }
      setTabSwitchCount(0);
      setFullscreenExitCount(0);
      setProctorBlockedReason(null);
      setCurrentIdx(0);
      setPhase('active');
    } catch {
      setError('Fullscreen permission is required to start this proctored assessment.');
    } finally {
      setStartingExam(false);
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
      setError('Fullscreen mode must stay active during the assessment.');
    }
  };

  const formatTimer = (secs: number | null) => {
    if (secs === null) return '--:--';
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-transparent text-[var(--text-primary)] flex items-center justify-center p-6">
        <div className="glass-panel rounded-2xl px-8 py-6 text-center space-y-3">
          <div className="w-8 h-8 border-2 border-[#C89B3C] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-[var(--text-muted)]">Loading proctored job assessment...</p>
        </div>
      </div>
    );
  }

  if (error && !session) {
    return (
      <div className="min-h-screen bg-transparent text-[var(--text-primary)] flex items-center justify-center p-6">
        <div className="glass-panel max-w-md w-full rounded-2xl p-8 text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-rose-400 mx-auto" />
          <h1 className="text-lg font-bold text-[var(--text-primary)]">Assessment Unavailable</h1>
          <p className="text-sm text-[var(--text-secondary)]">{error}</p>
          <Link
            href="/dashboard/candidate"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-xs font-semibold text-white"
          >
            Back to Dashboard <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  if (!session) return null;

  const isQuestionAnswered = (q: QuestionView) => {
    if (q.type === 'VOICE') return Boolean(voiceResponses[q.id]?.audioCaptured);
    if (q.type === 'CODING') {
      const cr = codingResponses[q.id];
      const starter = (q.starterCode || '').trim();
      return Boolean(
        cr &&
          ((cr.code && cr.code.trim() !== starter && cr.code.trim().length > 15) ||
            (cr.notes && cr.notes.trim().length > 15))
      );
    }
    return typeof answers[q.id] === 'number';
  };

  const answeredCount = session.questions.filter(isQuestionAnswered).length;
  const activeQuestion = session.questions[currentIdx];
  const totalWarnings = tabSwitchCount + fullscreenExitCount;
  const completedData = submissionResult || (session.status === 'COMPLETED' ? session : null);
  const mcqTotal =
    session.mcqCount ?? session.questions.filter((q) => (q.type || 'MCQ') === 'MCQ').length;
  const voiceTotal =
    session.voiceCount ?? session.questions.filter((q) => q.type === 'VOICE').length;
  const codingTotal =
    session.codingCount ?? session.questions.filter((q) => q.type === 'CODING').length;

  return (
    <div className="relative min-h-screen bg-transparent text-[var(--text-primary)] pb-16">
      {/* Top Header (Shown in Gate & Completed Phases) */}
      {phase !== 'active' && (
        <header className="sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--chrome-surface)]">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() =>
                  window.history.length > 1 ? router.back() : router.push('/dashboard/candidate')
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#191920]/75 hover:bg-[#23232B]/85 border border-white/[0.08] text-xs font-medium text-[#A1A1A6] hover:text-[#EDEDED] transition-colors shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                Back
              </button>
              <div className="w-8 h-8 rounded-lg bg-[#191920]/75 border border-white/[0.08] flex items-center justify-center shrink-0">
                <BrainCircuit className="w-4 h-4 text-[#C89B3C]" strokeWidth={1.5} />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm font-semibold text-[#EDEDED] truncate">{session.title}</h1>
                <p className="text-[11px] text-[#B4B4BE] truncate">
                  {session.candidate.firstName} {session.candidate.lastName} · {session.job.title}
                </p>
              </div>
            </div>

            <div className="px-3 py-1.5 rounded-lg bg-[#08080A]/85 border border-white/[0.08] text-xs font-mono text-[#D4D4D8] shrink-0">
              {mcqTotal} MCQs{voiceTotal > 0 ? ` + ${voiceTotal} Voice` : ''}
              {codingTotal > 0 ? ` + ${codingTotal} Sandbox` : ''} · {session.durationMinutes} mins
            </div>
          </div>
        </header>
      )}

      {/* PHASE 1: PROCTORING GATE (CAMERA + MICROPHONE + FULLSCREEN CHECK) */}
      {phase === 'gate' && !completedData && (
        <main className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 pt-8 space-y-6">
          {error && (
            <div className="p-3.5 rounded-xl bg-[#2A1014]/90 border border-[#F87171]/40 text-[#FECACA] text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#F87171]" />
              <span>{error}</span>
            </div>
          )}

          <div className="glass-panel p-6 rounded-xl space-y-2">
            <span className="text-[11px] font-medium px-2.5 py-0.5 rounded bg-[#C89B3C]/10 text-[#C89B3C] border border-[#C89B3C]/25">
              Mandatory Proctoring &amp; Voice Verification Gate
            </span>
            <h2 className="text-xl font-semibold text-[#EDEDED]">
              Allow Camera &amp; Microphone to unlock your assessment
            </h2>
            <p className="text-xs text-[#B4B4BE] leading-relaxed">
              This assessment contains <strong className="text-[#EDEDED]">{mcqTotal} job-skill MCQs</strong>
              {voiceTotal > 0 ? (
                <>
                  {' '}and <strong className="text-[#EDEDED]">{voiceTotal} Voice-Only questions</strong> that can only be answered using your microphone
                </>
              ) : null}
              {codingTotal > 0 ? (
                <>
                  {' '}plus <strong className="text-[#EDEDED]">{codingTotal} Live Coding / System Design sandbox challenges</strong>
                </>
              ) : null}
              . Camera monitoring, microphone capture, and locked fullscreen mode are mandatory.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Device Permissions Preview */}
            <div className="glass-panel p-6 rounded-xl space-y-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#EDEDED] flex items-center gap-2">
                  <Camera className="w-4 h-4 text-[#C89B3C]" />
                  Camera &amp; Microphone Check
                </h3>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono border ${
                      cameraGranted
                        ? 'bg-[#0C1C15] text-[#6EE7B7] border-[#4CC38A]/35'
                        : 'bg-[#171510] text-[#F3D792] border-[#C89B3C]/35'
                    }`}
                  >
                    Cam: {cameraGranted ? 'OK' : 'Off'}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono border ${
                      microphoneGranted
                        ? 'bg-[#0C1C15] text-[#6EE7B7] border-[#4CC38A]/35'
                        : 'bg-[#171510] text-[#F3D792] border-[#C89B3C]/35'
                    }`}
                  >
                    Mic: {microphoneGranted ? 'OK' : 'Off'}
                  </span>
                </div>
              </div>

              <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-[#060608] border border-white/[0.08] flex items-center justify-center">
                <video
                  ref={gateVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className={`h-full w-full object-cover ${cameraGranted ? 'block' : 'hidden'}`}
                />
                {!cameraGranted && (
                  <div className="text-center p-4 space-y-2">
                    <div className="flex items-center justify-center gap-3 text-[#B4B4BE]">
                      <VideoOff className="w-6 h-6" strokeWidth={1.5} />
                      <MicOff className="w-6 h-6" strokeWidth={1.5} />
                    </div>
                    <p className="text-[#D4D4D8] font-medium">
                      Camera &amp; microphone inactive
                    </p>
                    <p className="text-[11px] text-[#B4B4BE]">
                      Both devices must stay active for proctoring and spoken answers.
                    </p>
                  </div>
                )}
              </div>

              {deviceError && (
                <div className="p-3 rounded-lg bg-[#2A1014]/90 border border-[#F87171]/40 text-[#FECACA] text-[11px]">
                  {deviceError}
                </div>
              )}

              <button
                type="button"
                onClick={handleRequestCameraAndMic}
                disabled={checkingDevices}
                className="w-full py-2.5 px-4 rounded-lg bg-[#191920]/90 hover:bg-[#23232B] border border-white/15 text-[#F8FAFC] font-medium flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
              >
                <Camera className="w-4 h-4 text-[#C89B3C]" />
                <Mic className="w-4 h-4 text-[#4CC38A]" />
                {checkingDevices
                  ? 'Requesting Camera & Microphone...'
                  : cameraGranted && microphoneGranted
                    ? 'Recheck Camera & Microphone'
                    : 'Allow Camera & Microphone Access'}
              </button>
            </div>

            {/* Proctoring Rules & Launch */}
            <div className="glass-panel p-6 rounded-xl space-y-4 text-xs flex flex-col justify-between">
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-[#EDEDED] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#4CC38A]" />
                  Assessment &amp; Tab-Lock Rules
                </h3>
                <ul className="space-y-2.5 text-[#D4D4D8] text-[11px] leading-relaxed">
                  <li>· You cannot open assessment questions without active Camera and Microphone monitoring.</li>
                  <li>· The test runs exclusively in locked fullscreen mode to block tab switching.</li>
                  <li>· Switching tabs, losing window focus, or exiting fullscreen triggers a proctoring lock and logs a warning (auto-submits after {MAX_WARNINGS} warnings).</li>
                  <li>· Voice-only questions disable text typing and accept only spoken microphone recordings.</li>
                  <li>· Scoring at least <strong className="text-[#4CC38A]">60%</strong> qualifies you for the Interviewer round.</li>
                </ul>
              </div>

              <button
                type="button"
                onClick={handleEnterFullscreenAndBegin}
                disabled={startingExam || !cameraGranted || !microphoneGranted}
                className="w-full py-3 px-4 rounded-lg bg-[#EDEDED] hover:bg-white text-[#141415] font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Maximize2 className="w-4 h-4" strokeWidth={1.75} />
                {startingExam
                  ? 'Entering fullscreen...'
                  : 'Enter Fullscreen & Start Proctored Assessment'}
              </button>
            </div>
          </div>
        </main>
      )}

      {/* PHASE 2: ACTIVE LOCKED FULLSCREEN PROCTORED ASSESSMENT */}
      {phase === 'active' && activeQuestion && !completedData && (
        <div
          onContextMenu={(e) => e.preventDefault()}
          onCopy={(e) => e.preventDefault()}
          className="fixed inset-0 z-50 bg-[#050507] text-[#EDEDED] overflow-y-auto select-none"
        >
          {/* Proctored Top Header */}
          <header className="sticky top-0 z-20 border-b border-white/[0.08] bg-[#070709]/95 backdrop-blur-xl px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-sm font-semibold text-[#EDEDED] truncate">{session.title}</h1>
              <p className="text-[11px] text-[#B4B4BE] font-mono tabular-nums">
                Question {currentIdx + 1} of {session.totalQuestions} · {answeredCount} answered
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0C1C15] border border-[#4CC38A]/35 text-[11px] text-[#6EE7B7] font-mono">
                <Camera className="w-3 h-3" />
                <Mic className="w-3 h-3" />
                Live Proctoring
              </span>

              <div
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono tabular-nums flex items-center gap-1.5 ${
                  totalWarnings > 0
                    ? 'bg-[#2A1014]/90 border-[#F87171]/40 text-[#FECACA]'
                    : 'bg-[#101014] border-white/10 text-[#4CC38A]'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Warnings: {totalWarnings}/{MAX_WARNINGS}</span>
              </div>

              <div
                className={`px-3 py-1.5 rounded-lg border text-xs font-mono tabular-nums font-medium flex items-center gap-1.5 ${
                  secondsLeft !== null && secondsLeft < 300
                    ? 'bg-[#2A1014]/90 border-[#F87171]/40 text-[#FECACA]'
                    : 'bg-[#101014] border-white/15 text-[#C89B3C]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                {formatTimer(secondsLeft)}
              </div>
            </div>
          </header>

          {/* Tab-Switch / Fullscreen Exit Blocker Overlay */}
          {proctorBlockedReason && (
            <div className="fixed inset-0 z-50 bg-black/92 backdrop-blur-xl flex items-center justify-center p-4">
              <div className="max-w-md w-full video-glass-panel rounded-xl p-6 text-center space-y-4">
                <div className="w-12 h-12 rounded-xl bg-[#2A1014]/90 border border-[#F87171]/40 flex items-center justify-center mx-auto text-[#F87171]">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <h2 className="text-lg font-semibold text-[#F8FAFC]">
                  Proctoring Warning Detected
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
                  <Maximize2 className="w-4 h-4" />
                  Re-enter Fullscreen &amp; Continue
                </button>
              </div>
            </div>
          )}

          <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Main Question Runner (MCQ or Voice-Only) */}
            <div className="lg:col-span-8 glass-panel p-6 rounded-xl space-y-5 overflow-hidden">
              {error && (
                <div className="p-3 rounded-lg bg-[#2A1014]/90 border border-[#F87171]/40 text-[#FECACA] text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-[#F87171]" />
                  <span>{error}</span>
                </div>
              )}

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeQuestion.id}
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-medium px-2.5 py-0.5 rounded bg-[#C89B3C]/10 text-[#C89B3C] border border-[#C89B3C]/25">
                        {activeQuestion.skill}
                      </span>
                      <span
                        className={`text-[11px] font-mono px-2.5 py-0.5 rounded border ${
                          activeQuestion.type === 'VOICE'
                            ? 'bg-[#1F170B] text-[#F3D792] border-[#C89B3C]/45'
                            : activeQuestion.type === 'CODING'
                              ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40'
                              : 'bg-[#10141D] text-blue-300 border-blue-500/30'
                        }`}
                      >
                        {activeQuestion.type === 'VOICE'
                          ? 'VOICE-ONLY RESPONSE'
                          : activeQuestion.type === 'CODING'
                            ? activeQuestion.language === 'system_design'
                              ? 'SYSTEM DESIGN SANDBOX'
                              : 'LIVE CODING SANDBOX'
                            : 'MCQ'}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-[#B4B4BE]">
                      {activeQuestion.difficulty}
                    </span>
                  </div>

                  <h2 className="text-base sm:text-lg font-medium text-[#F8FAFC] leading-relaxed">
                    {activeQuestion.prompt}
                  </h2>

                  {activeQuestion.codeSnippet && (
                    <pre className="p-4 rounded-xl bg-[#090B0E] border border-white/10 text-xs font-mono text-[#E4E4E7] overflow-x-auto flex items-start gap-2">
                      <Code2 className="w-4 h-4 text-[#B4B4BE] shrink-0 mt-0.5" />
                      <code>{activeQuestion.codeSnippet}</code>
                    </pre>
                  )}

                  {activeQuestion.type === 'VOICE' ? (
                    <VoiceAnswerRecorder
                      questionId={activeQuestion.id}
                      mediaStream={streamRef.current}
                      value={voiceResponses[activeQuestion.id]}
                      minDurationSeconds={activeQuestion.minDurationSeconds}
                      onChange={(nextVal) =>
                        setVoiceResponses((prev) => ({
                          ...prev,
                          [activeQuestion.id]: nextVal,
                        }))
                      }
                    />
                  ) : activeQuestion.type === 'CODING' ? (
                    <CodingSandboxRunner
                      questionId={activeQuestion.id}
                      language={activeQuestion.language || 'javascript'}
                      functionName={activeQuestion.functionName}
                      starterCode={activeQuestion.starterCode}
                      testCases={activeQuestion.testCases}
                      rubricCriteria={activeQuestion.rubricCriteria}
                      value={codingResponses[activeQuestion.id]}
                      onChange={(nextVal) =>
                        setCodingResponses((prev) => ({
                          ...prev,
                          [activeQuestion.id]: nextVal,
                        }))
                      }
                    />
                  ) : (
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
                            className={`w-full text-left flex items-start gap-3 p-3.5 rounded-xl border text-xs sm:text-sm transition-colors ${
                              isSelected
                                ? 'bg-[#C89B3C]/15 border-[#C89B3C] text-white'
                                : 'bg-[#090B0E]/90 border-white/10 text-[#D4D4D8] hover:border-white/25 hover:bg-[#141418]'
                            }`}
                          >
                            <span
                              className={`w-6 h-6 rounded-md flex items-center justify-center font-mono text-xs shrink-0 ${
                                isSelected
                                  ? 'bg-[#C89B3C] text-[#111318] font-bold'
                                  : 'bg-[#191920] text-[#B4B4BE]'
                              }`}
                            >
                              {letter}
                            </span>
                            <span className="leading-relaxed pt-0.5">{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>

              <div className="flex items-center justify-between gap-3 pt-4 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  disabled={currentIdx === 0}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#191920] hover:bg-[#23232B] border border-white/10 text-xs font-medium text-[#EDEDED] disabled:opacity-40"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Previous
                </button>

                {currentIdx < session.questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentIdx((i) => Math.min(session.questions.length - 1, i + 1))
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EDEDED] hover:bg-white text-[#141415] text-xs font-semibold"
                  >
                    Next Question
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => submitAssessment(false)}
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#4CC38A] hover:bg-[#3DB37B] text-[#09120D] text-xs font-semibold disabled:opacity-50"
                  >
                    {submitting ? 'Grading Assessment...' : 'Submit Assessment'}
                  </button>
                )}
              </div>
            </div>

            {/* Right Sidebar: Live Camera + Mic Feed & Question Map */}
            <aside className="lg:col-span-4 space-y-4">
              <div
                className={`glass-panel p-4 rounded-xl space-y-2.5 transition-all duration-300 ${
                  proctorBlockedReason || totalWarnings > 0
                    ? 'border-[#F59E0B]/60 shadow-[0_0_26px_rgba(245,158,11,0.16)]'
                    : 'border-[#4CC38A]/45 shadow-[0_0_26px_rgba(76,195,138,0.12)]'
                }`}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#D4D4D8] font-medium flex items-center gap-1.5">
                    <span
                      className={`w-2 h-2 rounded-full animate-pulse ${
                        totalWarnings > 0 ? 'bg-[#F59E0B]' : 'bg-[#4CC38A]'
                      }`}
                    />
                    Camera &amp; Mic Proctoring Active
                  </span>
                  <span className="text-[#B4B4BE] font-mono">REC</span>
                </div>
                <div
                  className={`aspect-video w-full rounded-lg overflow-hidden bg-black border transition-colors ${
                    totalWarnings > 0 ? 'border-[#F59E0B]/50' : 'border-[#4CC38A]/35'
                  }`}
                >
                  <video
                    ref={pipVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>

              <div className="glass-panel p-4 rounded-xl space-y-3 text-xs">
                <p className="font-medium text-[#D4D4D8]">
                  Question Navigator ({answeredCount}/{session.totalQuestions})
                </p>
                <div className="grid grid-cols-5 gap-2">
                  {session.questions.map((q, idx) => {
                    const answered = isQuestionAnswered(q);
                    const isCurrent = idx === currentIdx;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setCurrentIdx(idx)}
                        title={
                          q.type === 'VOICE'
                            ? `Q${idx + 1} (Voice Only)`
                            : q.type === 'CODING'
                              ? `Q${idx + 1} (Sandbox)`
                              : `Q${idx + 1} (MCQ)`
                        }
                        className={`h-9 rounded-lg font-mono text-xs border transition-colors flex items-center justify-center gap-0.5 ${
                          isCurrent
                            ? 'bg-[#EDEDED] text-[#141415] border-[#EDEDED] font-bold'
                            : answered
                              ? 'bg-[#0C1C15] text-[#6EE7B7] border-[#4CC38A]/45'
                              : q.type === 'VOICE'
                                ? 'bg-[#171510] text-[#F3D792] border-[#C89B3C]/40'
                                : q.type === 'CODING'
                                  ? 'bg-[#0B1915] text-emerald-300 border-emerald-500/35'
                                  : 'bg-[#090B0E] text-[#B4B4BE] border-white/10 hover:border-white/25'
                        }`}
                      >
                        {q.type === 'VOICE' && <Mic className="w-2.5 h-2.5 shrink-0" />}
                        {q.type === 'CODING' && <Code2 className="w-2.5 h-2.5 shrink-0" />}
                        <span>{idx + 1}</span>
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => submitAssessment(false)}
                  disabled={submitting || answeredCount === 0}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#4CC38A] hover:bg-[#3DB37B] text-[#09120D] font-semibold transition-colors disabled:opacity-45"
                >
                  {submitting ? 'Submitting...' : 'Finish & Submit Assessment'}
                </button>
              </div>
            </aside>
          </main>
        </div>
      )}

      {/* PHASE 3: COMPLETED RESULTS & ELIGIBILITY VIEW */}
      {completedData && (
        <main className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 pt-8 space-y-6">
          <div className="rounded-xl bg-[#101014]/75 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] border border-white/[0.08] p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-[#4CC38A]/10 border border-[#4CC38A]/25 flex items-center justify-center mx-auto text-[#4CC38A]">
              <Award className="w-6 h-6" strokeWidth={1.5} />
            </div>
            <h2 className="text-2xl font-semibold text-[#EDEDED]">Assessment Completed</h2>
            <p className="text-sm text-[#A1A1A6]">
              Your MCQ, Voice, and Sandbox responses along with proctoring telemetry have been recorded for{' '}
              <strong className="text-[#EDEDED]">{session.job.title}</strong>.
            </p>
            <div className="inline-flex flex-wrap items-center justify-center gap-5 px-6 py-4 rounded-xl bg-[#070709]/85 border border-white/[0.08] mt-2">
              <div>
                <span className="text-[11px] text-[#B4B4BE] block">Final Score</span>
                <span className="text-2xl font-semibold font-mono tabular-nums text-[#4CC38A]">
                  {Math.round(completedData.scorePercentage ?? 0)}%
                </span>
              </div>
              <div className="h-8 w-px bg-[#18181E]/85 hidden sm:block" />
              <div>
                <span className="text-[11px] uppercase text-slate-400 block">Passed Units</span>
                <span className="text-2xl font-bold font-mono text-white">
                  {completedData.correctCount}/{completedData.totalQuestions}
                </span>
              </div>
              <div className="h-8 w-px bg-[#18181E]/85 hidden sm:block" />
              <div>
                <span className="text-[11px] uppercase text-slate-400 block">Interview Eligibility</span>
                <span
                  className={`text-sm font-bold inline-block mt-1 px-2.5 py-0.5 rounded-full border ${
                    (completedData.scorePercentage ?? 0) >= 60
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                      : 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                  }`}
                >
                  {(completedData.scorePercentage ?? 0) >= 60
                    ? 'Eligible for Interview Round'
                    : 'Below 60% Threshold'}
                </span>
              </div>
            </div>

            <div className="pt-2">
              <Link
                href="/dashboard/candidate"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EDEDED] hover:bg-white text-[#141415] text-xs font-semibold"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Return to Candidate Dashboard
              </Link>
            </div>
          </div>

          {submissionResult?.breakdown && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-white">Detailed Question Review</h3>
              {submissionResult.breakdown.map((item, idx) => (
                <div
                  key={item.id}
                  className={`p-4 rounded-2xl border text-xs space-y-2 ${
                    item.isCorrect
                      ? 'bg-emerald-950/15 border-emerald-500/30'
                      : 'bg-rose-950/15 border-rose-500/30'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-white">
                      Q{idx + 1}. ({item.skill} ·{' '}
                      {item.type === 'VOICE'
                        ? 'Voice Answer'
                        : item.type === 'CODING'
                          ? item.language === 'system_design'
                            ? 'System Design'
                            : 'Coding Sandbox'
                          : 'MCQ'}
                      ) {item.prompt}
                    </span>
                    {item.isCorrect ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    )}
                  </div>
                  {item.type === 'VOICE' && item.voiceResponse?.transcript && (
                    <p className="text-[#F3D792] bg-[#0B0D12] p-2.5 rounded-lg border border-white/10">
                      Captured Speech ({Math.round(item.voiceResponse.durationSeconds || 0)}s):{' '}
                      {item.voiceResponse.transcript}
                    </p>
                  )}
                  {item.type === 'CODING' && item.codingResponse?.code && (
                    <div className="bg-[#0B0D12] p-3 rounded-lg border border-white/10 space-y-1.5">
                      {typeof item.codingResponse.clientTotalCount === 'number' &&
                        item.codingResponse.clientTotalCount > 0 && (
                          <p className="text-[11px] font-mono text-emerald-300">
                            Sandbox Tests: {item.codingResponse.clientPassedCount ?? 0}/
                            {item.codingResponse.clientTotalCount} passed
                          </p>
                        )}
                      <pre className="text-[11px] font-mono text-[#E4E4E7] overflow-x-auto whitespace-pre-wrap">
                        {item.codingResponse.code}
                      </pre>
                    </div>
                  )}
                  <p className="text-slate-300 leading-relaxed">{item.explanation}</p>
                </div>
              ))}
            </div>
          )}
        </main>
      )}
    </div>
  );
}

'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { normalizeSkills } from '@/lib/formatters';
import SkillSelectorCard from '@/components/candidate/SkillSelectorCard';
import SkillTierBadge from '@/components/candidate/SkillTierBadge';
import SkillUpdateRequestPanel from '@/components/candidate/SkillUpdateRequestPanel';
import CareerRoleCard from '@/components/candidate/CareerRoleCard';
import {
  Briefcase,
  FileText,
  CalendarCheck,
  CheckCircle2,
  SlidersHorizontal,
  ArrowRight,
  Upload,
  AlertCircle,
  UserCheck,
  Code2,
  ShieldCheck,
  ChevronDown,
  Check,
  X,
  KeyRound,
  Compass,
} from 'lucide-react';
import {
  Application,
  CandidateSkillStatus,
  CareerExplorerData,
  Interview,
  Job,
} from '@/types';
import { motion } from 'motion/react';
import {
  CountUpNumber,
  GlassSkeleton,
  SpotlightCard,
} from '@/components/ui/MotionPrimitives';

const ONBOARDING_DOC_TYPES = [
  { value: 'ID_PROOF', label: 'Government ID Proof', hint: 'Passport, Aadhaar, or Driver’s License' },
  { value: 'TAX_FORM', label: 'Tax & Payroll Form', hint: 'PAN / W-4 / W-9 or Tax Declaration' },
  { value: 'NDA', label: 'Signed Confidentiality NDA', hint: 'Signed non-disclosure agreement' },
  { value: 'EDUCATION_CERT', label: 'Education Certificates', hint: 'Degree certificate or academic transcript' },
  { value: 'BACKGROUND_CHECK', label: 'Background Verification', hint: 'Previous employment / relieving letter' },
  { value: 'BANK_DETAILS', label: 'Direct Deposit Form', hint: 'Void check or bank account proof' },
];

export default function CandidateDashboardPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [assessmentKeyInput, setAssessmentKeyInput] = useState('');
  const [candidateProfile, setCandidateProfile] = useState<any>(null);
  const [skillStatus, setSkillStatus] = useState<CandidateSkillStatus | null>(null);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [showSkillEditor, setShowSkillEditor] = useState(false);
  const [savingSkills, setSavingSkills] = useState(false);
  const [confirmingSkills, setConfirmingSkills] = useState(false);
  const [skillSavedMsg, setSkillSavedMsg] = useState<string | null>(null);
  const [assessments, setAssessments] = useState<any[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [openJobs, setOpenJobs] = useState<Job[]>([]);
  const [docs, setDocs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [careerExplorer, setCareerExplorer] = useState<CareerExplorerData | null>(null);
  const [careerLoading, setCareerLoading] = useState(true);
  const [careerError, setCareerError] = useState<string | null>(null);
  const [careerEmploymentType, setCareerEmploymentType] = useState<string>('ALL');
  const [applyingCareerJobId, setApplyingCareerJobId] = useState<string | null>(null);

  const [docType, setDocType] = useState('ID_PROOF');
  const [docMenuOpen, setDocMenuOpen] = useState(false);
  const docDropdownRef = useRef<HTMLDivElement | null>(null);
  const docFileInputRef = useRef<HTMLInputElement | null>(null);
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docName, setDocName] = useState('');
  const [docError, setDocError] = useState<string | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [docSuccess, setDocSuccess] = useState<string | null>(null);

  const fetchCareerExplorer = async (empType: string = careerEmploymentType) => {
    try {
      setCareerLoading(true);
      setCareerError(null);
      const res = await api.getMyCareerExplorer({
        employmentType: empType,
        limit: 3,
      });
      setCareerExplorer(res);
    } catch (err: any) {
      setCareerError(err?.message || 'Unable to load career suggestions right now.');
    } finally {
      setCareerLoading(false);
    }
  };

  const handleCareerQuickApply = async (jobId: string, jobTitle: string) => {
    if (!user?.candidateId) return;
    try {
      setApplyingCareerJobId(jobId);
      await api.createApplication({ candidateId: user.candidateId, jobId });
      setSkillSavedMsg(`Applied to "${jobTitle}".`);
      setTimeout(() => setSkillSavedMsg(null), 4000);
      await loadData();
    } catch (err: any) {
      setCareerError(err?.message || 'Unable to submit application.');
    } finally {
      setApplyingCareerJobId(null);
    }
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const [appsRes, intsRes, jobsRes, docsRes, profileRes, assessRes, statusRes] = await Promise.all([
        api.getApplications({ limit: 20 }).catch(() => ({ applications: [] })),
        api.getInterviews().catch(() => []),
        api.getJobs({ status: 'OPEN', limit: 10 }).catch(() => ({ jobs: [] })),
        api.getOnboardingDocuments().catch(() => []),
        api.getMyCandidateProfile().catch(() => null),
        api.get('/assessments/my').catch(() => ({ data: { data: [] } })),
        api.getMySkillStatus().catch(() => null),
      ]);
      const appList = Array.isArray(appsRes) ? appsRes : (appsRes as any)?.applications || [];
      const intList = Array.isArray(intsRes) ? intsRes : (intsRes as any)?.interviews || [];
      const jobList = Array.isArray(jobsRes) ? jobsRes : (jobsRes as any)?.jobs || [];
      const assessList = Array.isArray((assessRes as any)?.data?.data)
        ? (assessRes as any).data.data
        : [];
      setApplications(appList);
      setInterviews(intList);
      setOpenJobs(jobList);
      setDocs(Array.isArray(docsRes) ? docsRes : []);
      setCandidateProfile(profileRes);
      setSkillStatus(statusRes);
      setSelectedSkills(
        normalizeSkills(statusRes?.skills?.length ? statusRes.skills : (profileRes as any)?.skills)
      );
      setAssessments(assessList);
      setError(null);
      await fetchCareerExplorer(careerEmploymentType);
    } catch (err: any) {
      setError(err.message || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSkills = async () => {
    try {
      setSavingSkills(true);
      setError(null);
      await api.updateMyCandidateProfile({ skills: selectedSkills });
      setSkillSavedMsg('Skills draft saved.');
      setTimeout(() => setSkillSavedMsg(null), 3500);
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to save skills');
    } finally {
      setSavingSkills(false);
    }
  };

  const handleConfirmLockSkills = async () => {
    try {
      setConfirmingSkills(true);
      setError(null);
      await api.confirmMySkills(selectedSkills);
      setSkillSavedMsg('Skills confirmed & locked! You can now start your 60-minute skill test.');
      setTimeout(() => setSkillSavedMsg(null), 4500);
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to confirm & lock skills');
    } finally {
      setConfirmingSkills(false);
    }
  };

  useEffect(() => {
    loadData();
    const onWorkspaceUpdate = () => {
      loadData();
    };
    window.addEventListener('workspace-metrics-update', onWorkspaceUpdate);
    return () => window.removeEventListener('workspace-metrics-update', onWorkspaceUpdate);
  }, []);

  useEffect(() => {
    if (!docMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (docDropdownRef.current && !docDropdownRef.current.contains(e.target as Node)) {
        setDocMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDocMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [docMenuOpen]);

  const handleSelectDocFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setDocError(null);
    const chosen = e.target.files?.[0] || null;
    if (!chosen) return;
    if (chosen.size > 10 * 1024 * 1024) {
      setDocError('Selected file exceeds the 10 MB limit.');
      e.target.value = '';
      return;
    }
    setDocFile(chosen);
    setDocName(chosen.name);
  };

  const handleUploadDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    setDocError(null);
    if (!docFile && !docName.trim()) {
      setDocError('Please choose a document file to upload.');
      return;
    }
    try {
      setUploadingDoc(true);
      await api.uploadOnboardingDocument({
        docType,
        file: docFile || undefined,
        fileName: docName.trim() || docFile?.name || 'document.pdf',
      });
      setDocFile(null);
      setDocName('');
      if (docFileInputRef.current) {
        docFileInputRef.current.value = '';
      }
      const selectedLabel =
        ONBOARDING_DOC_TYPES.find((d) => d.value === docType)?.label || docType;
      setDocSuccess(`${selectedLabel} uploaded and submitted for HR review.`);
      setTimeout(() => setDocSuccess(null), 4000);
      await loadData();
    } catch (err: any) {
      setDocError(err.message || 'Failed to upload onboarding document');
    } finally {
      setUploadingDoc(false);
    }
  };

  const offerApps = applications.filter((a) => a.status === 'OFFERED' || a.status === 'HIRED');
  const scheduledInts = interviews.filter((i) => i.status === 'SCHEDULED');

  const profileDone = Boolean(
    candidateProfile?.firstName &&
      candidateProfile?.lastName &&
      (candidateProfile?.phone ||
        candidateProfile?.location ||
        candidateProfile?.education ||
        candidateProfile?.bio)
  );
  const skillsLockedFlag = Boolean(skillStatus?.skillsLocked ?? candidateProfile?.skillsLocked);
  const canRetakeFlag = Boolean(skillStatus?.canRetakeSkillTest ?? candidateProfile?.canRetakeSkillTest);
  const effectiveSkillsLocked = skillsLockedFlag && !canRetakeFlag;
  const skillTestCompletedFlag = Boolean(
    skillStatus?.skillTestCompleted ?? candidateProfile?.skillTestCompleted
  );
  const resolvedBadgeTier =
    skillStatus?.skillBadgeTier ?? candidateProfile?.skillBadgeTier ?? null;
  const resolvedTestScore =
    skillStatus?.skillTestScore ??
    assessments.find((a) => a.status === 'COMPLETED')?.scorePercentage ??
    (skillTestCompletedFlag ? candidateProfile?.score : null);

  const skillsDone = selectedSkills.length > 0;
  const resumeDone = Boolean(candidateProfile?.resume || candidateProfile?.resumeText);
  const testDone = skillTestCompletedFlag || assessments.some((a) => a.status === 'COMPLETED');

  const journeySteps = [
    {
      id: 'profile',
      stepNum: 1,
      title: 'Fill profile',
      description: 'Personal info, contact, location & education',
      done: profileDone,
      href: '/candidate/profile',
      ctaLabel: profileDone ? 'Edit profile' : 'Complete profile',
      icon: UserCheck,
    },
    {
      id: 'skills',
      stepNum: 2,
      title: 'Select skills',
      description:
        selectedSkills.length > 0
          ? effectiveSkillsLocked
            ? `${selectedSkills.length} skills confirmed & locked`
            : `${selectedSkills.length} skills drafted · confirm once to lock`
          : 'Pick options & write custom skills',
      done: skillsDone,
      onClick: () => setShowSkillEditor((prev) => !prev),
      ctaLabel: showSkillEditor
        ? 'Hide skills'
        : effectiveSkillsLocked
          ? 'View / Request update'
          : skillsDone
            ? 'Confirm / edit skills'
            : 'Select skills',
      icon: SlidersHorizontal,
    },
    {
      id: 'resume',
      stepNum: 3,
      title: 'Upload resume',
      description: resumeDone ? 'Resume parsed and synced' : 'Upload PDF, DOCX, or TXT resume',
      done: resumeDone,
      href: '/candidate/resumes',
      ctaLabel: resumeDone ? 'Update resume' : 'Upload resume',
      icon: Upload,
    },
    {
      id: 'test',
      stepNum: 4,
      title: 'Give skill test',
      description:
        testDone && !canRetakeFlag
          ? `Completed · ${Math.round(resolvedTestScore ?? 0)}% · Result locked`
          : canRetakeFlag
            ? 'Admin approved 1 retake · Confirm skills & begin 60-min MCQ test'
            : '60-min camera + fullscreen AI MCQ test (15–20 Qs)',
      done: testDone && !canRetakeFlag,
      href: '/candidate/skill-test',
      ctaLabel:
        testDone && !canRetakeFlag
          ? 'View result / Request update'
          : canRetakeFlag
            ? 'Start approved retake'
            : 'Start skill test',
      icon: ShieldCheck,
    },
  ];

  const completedStepsCount = journeySteps.filter((s) => s.done).length;
  const progressPercent = Math.round((completedStepsCount / journeySteps.length) * 100);
  const firstIncompleteId = journeySteps.find((s) => !s.done)?.id;

  return (
    <ProtectedRoute allowedRoles={['CANDIDATE', 'ADMIN']}>
      <AppShell>
        <div className="space-y-6 pb-12">
          {/* Welcome Header (Lighter Glass Surface) */}
          <div className="glass-welcome flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 p-6 rounded-2xl">
            <div>
              <span className="text-xs font-mono text-[var(--text-muted)]">
                Candidate workspace
              </span>
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] mt-1">
                {user?.firstName ? `${user.firstName}'s applications` : 'Candidate overview'}
              </h1>
              <p className="text-sm text-[var(--text-secondary)] mt-1">
                Explore {openJobs.length} published openings, track {applications.length} active applications, and manage onboarding documents.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/candidate/resumes"
                className="flex items-center gap-2 h-9 px-3.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:border-[var(--accent-border)] text-[var(--text-primary)] text-xs font-medium border border-[var(--border-subtle)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-text)]"
              >
                <Upload className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.5} /> Upload resume
              </Link>
              <Link
                href="/candidate/jobs"
                className="flex items-center gap-2 h-9 px-4 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-text)]"
              >
                <Briefcase className="w-4 h-4" strokeWidth={1.5} /> Browse open jobs
              </Link>
            </div>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-[var(--error-bg)] border border-[var(--error-border)] text-[var(--error-text)] text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
              <span>{error}</span>
            </div>
          )}

          {/* Candidate Onboarding & Skill Verification Progress Flow (Denser Glass) */}
          <section className="glass-panel p-6 rounded-xl space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]">
                    Candidate journey
                  </span>
                  <span className="text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                    {completedStepsCount}/{journeySteps.length} steps completed (
                    <CountUpNumber value={progressPercent} suffix="%" duration={0.6} />)
                  </span>
                  {testDone && (
                    <SkillTierBadge
                      tier={resolvedBadgeTier}
                      score={resolvedTestScore}
                      size="md"
                    />
                  )}
                </div>
                <h2 className="text-base font-semibold text-[var(--text-primary)] mt-1.5">
                  Complete your profile, confirm skills, upload resume, and pass the 60-min MCQ test
                </h2>
              </div>
              <Link
                href="/candidate/skill-test"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white text-xs font-medium transition-colors shrink-0 self-start sm:self-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-text)]"
              >
                <Code2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                {testDone && !canRetakeFlag ? 'View verification badge' : 'Open skill test section'}
              </Link>
            </div>

            {/* Linear Progress Bar */}
            <div className="w-full h-3 rounded-full bg-[var(--bg-input)] border border-[var(--border-subtle)] overflow-hidden relative">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${progressPercent}%` }}
                transition={{ type: 'spring', stiffness: 95, damping: 18 }}
                className={`h-full rounded-full relative overflow-hidden ${
                  progressPercent === 100
                    ? 'bg-[#4CC38A]'
                    : 'bg-[#C89B3C]'
                }`}
              />
            </div>

            {/* 4 Step Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {journeySteps.map((step, stepIdx) => {
                const Icon = step.icon;
                const isCurrent = firstIncompleteId === step.id;
                return (
                  <motion.div
                    key={step.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: stepIdx * 0.07, duration: 0.35 }}
                    className="flex"
                  >
                    <SpotlightCard
                      className={`w-full p-4 rounded-xl border flex flex-col justify-between gap-3 transition-colors ${
                        step.done
                          ? 'bg-[var(--success-bg)] border-[var(--success-border)]'
                          : isCurrent
                            ? 'bg-[var(--accent-soft)] border-[var(--accent-border)]'
                            : 'bg-[var(--bg-surface-elevated)] border-[var(--border-subtle)]'
                      }`}
                    >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
                          Step {step.stepNum}
                        </span>
                        {step.done ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--success-text)]">
                            <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                            Done
                          </span>
                        ) : isCurrent ? (
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--accent-text)]">
                            <span className="inline-flex rounded-full h-2 w-2 bg-[var(--accent-text)]" />
                            Next
                          </span>
                        ) : (
                          <span className="text-[11px] text-[var(--text-muted)]">Pending</span>
                        )}
                      </div>
                      <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            step.done ? 'text-[var(--success-text)]' : 'text-[var(--accent-text)]'
                          }`}
                          strokeWidth={1.5}
                        />
                        {step.title}
                      </h3>
                      <p className="text-[11px] text-[var(--text-secondary)] leading-snug">{step.description}</p>
                    </div>

                    {step.href ? (
                      <Link
                        href={step.href}
                        className={`inline-flex items-center justify-center gap-1.5 w-full py-2 px-3 rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-text)] ${
                          isCurrent
                            ? 'bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white'
                            : 'bg-[var(--bg-surface)] hover:border-[var(--accent-border)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                        }`}
                      >
                        <span>{step.ctaLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={step.onClick}
                        className={`inline-flex items-center justify-center gap-1.5 w-full py-2 px-3 rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-text)] ${
                          isCurrent
                            ? 'bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white'
                            : 'bg-[var(--bg-surface)] hover:border-[var(--accent-border)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                        }`}
                      >
                        <span>{step.ctaLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </button>
                    )}
                    </SpotlightCard>
                  </motion.div>
                );
              })}
            </div>

            {/* Interactive Step 2 Skill Selection + Custom Skill Writer */}
            {(showSkillEditor || (!skillsDone && firstIncompleteId === 'skills')) && (
              <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                      Step 2 · Select &amp; write your skills
                    </h3>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Choose skills from multiple categories or type custom skills below. Your Skill Test questions will be generated from these skills.
                    </p>
                  </div>
                  {skillSavedMsg && (
                    <span className="text-xs text-[#4CC38A] inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> {skillSavedMsg}
                    </span>
                  )}
                </div>

                <SkillSelectorCard
                  selectedSkills={selectedSkills}
                  onChange={setSelectedSkills}
                  onSave={handleSaveSkills}
                  saving={savingSkills}
                  saveLabel="Save draft skills"
                  locked={effectiveSkillsLocked}
                  onConfirmLock={handleConfirmLockSkills}
                  confirmingLock={confirmingSkills}
                  confirmLockLabel="Confirm & lock skills"
                />

                {(effectiveSkillsLocked || testDone || canRetakeFlag) && (
                  <SkillUpdateRequestPanel
                    latestRequest={skillStatus?.latestSkillUpdateRequest}
                    canRetakeSkillTest={canRetakeFlag}
                    onSubmitted={loadData}
                  />
                )}
              </div>
            )}
          </section>

          {/* Quick Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="glass-panel p-5 rounded-xl space-y-2">
              <div className="flex items-center justify-between text-[var(--text-secondary)]">
                <span>My applications</span>
                <FileText className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
              </div>
              <p className="text-2xl font-medium font-mono tabular-nums text-[var(--text-primary)]">{applications.length}</p>
              <p className="text-[11px] text-[var(--text-muted)]">Submitted across active roles</p>
            </div>

            <div className="glass-panel p-5 rounded-xl space-y-2">
              <div className="flex items-center justify-between text-[var(--text-secondary)]">
                <span>Published openings</span>
                <Briefcase className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
              </div>
              <p className="text-2xl font-medium font-mono tabular-nums text-[var(--text-primary)]">{openJobs.length}</p>
              <p className="text-[11px] text-[var(--text-muted)]">Open for immediate apply</p>
            </div>

            <div className="glass-panel p-5 rounded-xl space-y-2">
              <div className="flex items-center justify-between text-[var(--text-secondary)]">
                <span>Scheduled interviews</span>
                <CalendarCheck className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
              </div>
              <p className="text-2xl font-medium font-mono tabular-nums text-[var(--text-primary)]">{scheduledInts.length}</p>
              <p className="text-[11px] text-[var(--text-muted)]">{interviews.length} total rounds</p>
            </div>

            <div className="glass-panel p-5 rounded-xl space-y-2">
              <div className="flex items-center justify-between text-[var(--text-secondary)]">
                <span>Offers and hires</span>
                <CheckCircle2 className="w-4 h-4 text-[var(--success-text)]" strokeWidth={1.5} />
              </div>
              <p className="text-2xl font-medium font-mono tabular-nums text-[var(--accent-text)]">{offerApps.length}</p>
              <p className="text-[11px] text-[var(--text-muted)]">{docs.length} onboarding documents</p>
            </div>
          </div>

          {/* Career Explorer Section (Up to 3 Suggested Roles) */}
          <section
            aria-label="Career Explorer"
            className="glass-panel p-6 rounded-2xl border border-[var(--border-subtle)] space-y-5"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]">
                    Career Explorer
                  </span>
                  {careerExplorer?.experienceGuidance && (
                    <span className="text-[11px] font-mono text-[var(--text-muted)]">
                      {careerExplorer.experienceGuidance.levelLabel}
                    </span>
                  )}
                </div>
                <h2 className="text-base font-semibold text-[var(--text-primary)] mt-1 flex items-center gap-2">
                  <Compass className="w-4 h-4 text-[var(--accent-text)]" strokeWidth={1.75} />
                  Suggested Career Paths Based on Your Skills
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Transparent role guidance from your saved profile skills. You can still browse and apply to all roles on the job board.
                </p>
              </div>
              <Link
                href="/candidate/career-explorer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-text)] hover:underline shrink-0 self-start md:self-auto"
              >
                <span>View all career options</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Employment Type Filter (Separate from Career Role & Experience Level) */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-[var(--text-muted)]">
                Filter related openings by employment type:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { value: 'ALL', label: 'All types' },
                  { value: 'FULL_TIME', label: 'Full-time' },
                  { value: 'PART_TIME', label: 'Part-time' },
                  { value: 'CONTRACT', label: 'Contract' },
                  { value: 'INTERNSHIP', label: 'Internship' },
                ].map((opt) => {
                  const isActive = careerEmploymentType === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setCareerEmploymentType(opt.value);
                        fetchCareerExplorer(opt.value);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                        isActive
                          ? 'bg-[var(--accent-bg)] text-white border-[var(--accent-border)]'
                          : 'bg-[var(--bg-chrome)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {careerLoading ? (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <GlassSkeleton className="h-64 rounded-2xl" />
                <GlassSkeleton className="h-64 rounded-2xl" />
                <GlassSkeleton className="h-64 rounded-2xl" />
              </div>
            ) : careerError ? (
              <div className="p-5 rounded-xl bg-[var(--error-bg)] border border-[var(--error-border)] text-[var(--error-text)] text-xs flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{careerError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => fetchCareerExplorer(careerEmploymentType)}
                  className="px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-medium"
                >
                  Retry
                </button>
              </div>
            ) : !careerExplorer?.hasSavedSkills ? (
              <div className="p-6 rounded-xl bg-[var(--bg-chrome)] border border-dashed border-[var(--border-subtle)] text-center space-y-2.5 text-xs">
                <Compass className="w-7 h-7 text-[var(--accent-text)] mx-auto" />
                <p className="font-semibold text-[var(--text-primary)]">
                  Add skills to get career suggestions
                </p>
                <p className="text-[var(--text-secondary)] max-w-md mx-auto">
                  Save skills in your profile (or parse your resume) so Career Explorer can match roles, highlight skill gaps, and surface relevant open jobs.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <Link
                    href="/candidate/profile"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white font-medium"
                  >
                    Open Profile Editor <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    href="/candidate/jobs"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-medium"
                  >
                    Browse All Jobs
                  </Link>
                </div>
              </div>
            ) : careerExplorer.roles.length === 0 ? (
              <div className="p-6 rounded-xl bg-[var(--bg-chrome)] border border-[var(--border-subtle)] text-center space-y-2 text-xs">
                <p className="font-medium text-[var(--text-primary)]">
                  No catalog roles matched your saved skills yet.
                </p>
                <p className="text-[var(--text-muted)]">
                  Update your skills in Profile Editor or browse all openings directly.
                </p>
                <Link
                  href="/candidate/jobs"
                  className="inline-flex items-center gap-1 text-[var(--accent-text)] hover:underline font-medium"
                >
                  Browse Published Jobs <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {careerExplorer.roles.slice(0, 3).map((role) => (
                  <CareerRoleCard
                    key={role.id}
                    role={role}
                    appliedJobIds={new Set(applications.map((a) => a.jobId))}
                    employmentFilter={careerEmploymentType}
                    onQuickApply={handleCareerQuickApply}
                    applyingJobId={applyingCareerJobId}
                  />
                ))}
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Pre-Interview Job Assessments & Assessment Key Access */}
            <div className="lg:col-span-3 glass-panel p-6 rounded-2xl border border-[var(--border-subtle)] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-[#C89B3C]" />
                    Pre-Interview Job Assessments (Assessment Key)
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    Enter the Assessment Key sent in your invitation email to start your 18–20 MCQ job skill test. Scoring &ge;60% qualifies you for the interview round.
                  </p>
                </div>
                <Link
                  href="/candidate/assessments"
                  className="text-xs text-[var(--accent-text)] hover:underline flex items-center gap-1 font-medium shrink-0"
                >
                  All assessments <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const key = assessmentKeyInput.trim();
                  if (!key) return;
                  router.push(`/assessment/${encodeURIComponent(key)}`);
                }}
                className="flex flex-col sm:flex-row gap-2.5 text-xs"
              >
                <input
                  type="text"
                  value={assessmentKeyInput}
                  onChange={(e) => setAssessmentKeyInput(e.target.value)}
                  placeholder="Enter emailed Assessment Key (e.g. ASSESS-A1B2C3D4...)"
                  className="flex-1 bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-xl px-3.5 py-2.5 font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-border)]"
                />
                <button
                  type="submit"
                  disabled={!assessmentKeyInput.trim()}
                  className="px-5 py-2.5 rounded-xl bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 shrink-0"
                >
                  Open Assessment <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </form>

              {assessments.filter((a) => a.jobId).length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-1">
                  {assessments.slice(0, 4).map((a) => (
                    <div
                      key={a.id}
                      className="p-3.5 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[var(--text-primary)] truncate">{a.title}</p>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                          {a.job?.title || 'Role Assessment'} · {a.totalQuestions} Qs · {a.durationMinutes} mins
                        </p>
                      </div>
                      {a.status === 'COMPLETED' ? (
                        <div className="text-right shrink-0 space-y-0.5">
                          <span className="font-mono font-bold text-[var(--success-text)] block">
                            {Math.round(a.scorePercentage ?? 0)}%
                          </span>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded border inline-block ${
                              (a.scorePercentage ?? 0) >= 60
                                ? 'bg-[var(--success-bg)] text-[var(--success-text)] border-[var(--success-border)]'
                                : 'bg-[var(--error-bg)] text-[var(--error-text)] border-[var(--error-border)]'
                            }`}
                          >
                            {(a.scorePercentage ?? 0) >= 60 ? 'Eligible' : 'Below 60%'}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)] shrink-0">
                          {a.status}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Applications */}
            <div className="lg:col-span-2 glass-panel p-6 rounded-2xl border border-[var(--border-subtle)] space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-blue-400" /> Active Job Applications
                </h2>
                <Link
                  href="/candidate/applications"
                  className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 font-medium"
                >
                  View all <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              {loading ? (
                <p className="text-xs text-[var(--text-muted)] py-6 text-center">Loading applications...</p>
              ) : applications.length === 0 ? (
                <div className="py-8 text-center border border-dashed border-[var(--border-subtle)] rounded-xl space-y-2">
                  <p className="text-xs text-[var(--text-muted)]">You have not applied to any positions yet.</p>
                  <Link
                    href="/candidate/jobs"
                    className="inline-block text-xs text-blue-400 hover:underline font-medium"
                  >
                    Browse Published Jobs →
                  </Link>
                </div>
              ) : (
                <div className="space-y-3 text-xs">
                  {applications.slice(0, 5).map((app) => (
                    <div
                      key={app.id}
                      className="p-4 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-semibold text-[var(--text-primary)]">{app.job?.title || 'Job Opening'}</p>
                        <p className="text-[var(--text-muted)]">
                          {app.job?.department || 'Engineering'} • Applied{' '}
                          {new Date(app.appliedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)] font-mono text-[10px]">
                        {app.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Onboarding Documents Submission */}
            <div className="glass-panel p-6 rounded-2xl border border-[var(--border-subtle)] space-y-4 text-xs">
              <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <FileText className="w-4 h-4 text-[var(--success-text)]" /> Onboarding Documents
              </h2>
              <p className="text-[var(--text-secondary)]">
                Select a verification document type and upload your file for HR review.
              </p>

              {docError && (
                <div className="p-2.5 rounded-lg bg-[var(--error-bg)] border border-[var(--error-border)] text-[var(--error-text)] flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{docError}</span>
                </div>
              )}

              {docSuccess && (
                <div className="p-2.5 rounded-lg bg-[var(--success-bg)] border border-[var(--success-border)] text-[var(--success-text)]">
                  {docSuccess}
                </div>
              )}

              <form onSubmit={handleUploadDoc} className="space-y-3">
                {/* Accessible High-Contrast Custom Dropdown */}
                <div ref={docDropdownRef} className="relative">
                  <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                    Document Type
                  </label>
                  <button
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={docMenuOpen}
                    onClick={() => setDocMenuOpen((prev) => !prev)}
                    className="w-full rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] hover:border-[var(--accent-border)] focus-visible:border-[var(--accent-border)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-text)] px-3 py-2.5 text-left text-[var(--text-primary)] flex items-center justify-between gap-2 transition-colors"
                  >
                    <span className="truncate font-medium">
                      {ONBOARDING_DOC_TYPES.find((d) => d.value === docType)?.label || docType}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[var(--text-muted)] shrink-0 transition-transform ${
                        docMenuOpen ? 'rotate-180 text-[var(--accent-text)]' : ''
                      }`}
                    />
                  </button>

                  {docMenuOpen && (
                    <div
                      role="listbox"
                      aria-label="Select onboarding document type"
                      className="absolute left-0 right-0 mt-1.5 z-40 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-2xl py-1.5 max-h-64 overflow-y-auto"
                    >
                      {ONBOARDING_DOC_TYPES.map((option) => {
                        const isSelected = option.value === docType;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => {
                              setDocType(option.value);
                              setDocMenuOpen(false);
                            }}
                            className={`w-full px-3 py-2 text-left flex items-start justify-between gap-2 transition-colors ${
                              isSelected
                                ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                                : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="font-medium leading-tight">{option.label}</p>
                              <p className="text-[10px] text-[var(--text-muted)] mt-0.5">{option.hint}</p>
                            </div>
                            {isSelected && (
                              <Check className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0 mt-0.5" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Actual File Upload Control */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
                    Upload {ONBOARDING_DOC_TYPES.find((d) => d.value === docType)?.label || 'Document'} File
                  </label>
                  <input
                    ref={docFileInputRef}
                    type="file"
                    accept=".pdf,.docx,.doc,.png,.jpg,.jpeg,.webp,.txt"
                    onChange={handleSelectDocFile}
                    className="hidden"
                    id="onboarding-doc-file-input"
                  />

                  <label
                    htmlFor="onboarding-doc-file-input"
                    className="flex flex-col items-center justify-center gap-1.5 p-4 rounded-xl bg-[var(--bg-input)] hover:bg-[var(--bg-surface-elevated)] border border-dashed border-[var(--border-subtle)] hover:border-[var(--accent-border)] cursor-pointer text-center transition-colors"
                  >
                    <Upload className="w-4 h-4 text-[var(--accent-text)]" strokeWidth={1.75} />
                    {docFile ? (
                      <div className="space-y-0.5 max-w-full">
                        <p className="font-medium text-[var(--text-primary)] truncate max-w-[230px]">
                          {docFile.name}
                        </p>
                        <p className="text-[10px] text-[var(--success-text)] font-mono">
                          {(docFile.size / 1024).toFixed(1)} KB · Ready to upload (click to replace)
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-0.5">
                        <p className="font-medium text-[var(--text-primary)]">
                          Click to upload selected document
                        </p>
                        <p className="text-[10px] text-[var(--text-muted)]">
                          PDF, DOCX, PNG, JPG or WEBP (max 10 MB)
                        </p>
                      </div>
                    )}
                  </label>

                  {docFile && (
                    <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[11px]">
                      <span className="text-[var(--text-secondary)] truncate">{docName}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setDocFile(null);
                          setDocName('');
                          if (docFileInputRef.current) docFileInputRef.current.value = '';
                        }}
                        className="text-[var(--text-muted)] hover:text-[var(--text-primary)] ml-2 shrink-0 inline-flex items-center gap-1"
                      >
                        <X className="w-3 h-3" /> Clear
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={uploadingDoc || (!docFile && !docName.trim())}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                >
                  <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
                  {uploadingDoc ? 'Uploading Document...' : 'Upload & Submit Document'}
                </button>
              </form>

              {docs.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)] max-h-44 overflow-y-auto pr-1">
                  {docs.map((d) => {
                    const typeMeta = ONBOARDING_DOC_TYPES.find((t) => t.value === d.docType);
                    return (
                      <div
                        key={d.id}
                        className="p-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-[10px] font-medium text-[var(--accent-text)]">
                            {typeMeta?.label || d.docType}
                          </p>
                          <p className="truncate text-[var(--text-primary)] font-medium">{d.fileName}</p>
                        </div>
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded border shrink-0 ${
                            d.status === 'APPROVED'
                              ? 'bg-[var(--success-bg)] text-[var(--success-text)] border-[var(--success-border)]'
                              : d.status === 'REJECTED'
                                ? 'bg-[var(--error-bg)] text-[var(--error-text)] border-[var(--error-border)]'
                                : 'bg-[var(--accent-soft)] text-[var(--accent-text)] border-[var(--accent-border)]'
                          }`}
                        >
                          {d.status}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}

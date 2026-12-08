'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Kanban,
  Search,
  Filter,
  Plus,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  Calendar,
  UserCheck,
  UserX,
  Clock,
  Briefcase,
  Mail,
  Phone,
  MapPin,
  Star,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  RefreshCw,
  Eye,
  CalendarPlus,
  Building2,
  X,
  FileText,
  TrendingUp,
  Award,
  DollarSign,
  LayoutList,
  GripVertical,
} from 'lucide-react';
import { api } from '@/lib/api';
import { normalizeSkills } from '@/lib/formatters';
import { Application, Candidate, Job, ScreeningResult, EmailTemplateType } from '@/types';
import OfferGeneratorModal from '@/components/OfferGeneratorModal';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import CandidateCommunicationModal from '@/components/CandidateCommunicationModal';
import { motion } from 'motion/react';
import { CountUpNumber, GlassSkeleton } from '@/components/ui/MotionPrimitives';

type PipelineStage = 'APPLIED' | 'SCREENING' | 'INTERVIEWING' | 'OFFERED' | 'HIRED' | 'REJECTED';

interface StageConfig {
  id: PipelineStage;
  title: string;
  badgeColor: string;
  borderColor: string;
  accentBg: string;
  dotColor: string;
  description: string;
}

const PIPELINE_STAGES: StageConfig[] = [
  {
    id: 'APPLIED',
    title: 'Applied',
    badgeColor: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
    borderColor: 'border-blue-500/20',
    accentBg: 'bg-blue-950/10',
    dotColor: 'bg-blue-500',
    description: 'New applicant submissions',
  },
  {
    id: 'SCREENING',
    title: 'AI Screening',
    badgeColor: 'bg-purple-500/15 text-purple-400 border-purple-500/30',
    borderColor: 'border-purple-500/20',
    accentBg: 'bg-purple-950/10',
    dotColor: 'bg-purple-500',
    description: 'AI qualification & skill scoring',
  },
  {
    id: 'INTERVIEWING',
    title: 'Interviewing',
    badgeColor: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    borderColor: 'border-amber-500/20',
    accentBg: 'bg-amber-950/10',
    dotColor: 'bg-amber-500',
    description: 'Technical & behavioral rounds',
  },
  {
    id: 'OFFERED',
    title: 'Offer Stage',
    badgeColor: 'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
    borderColor: 'border-indigo-500/20',
    accentBg: 'bg-indigo-950/10',
    dotColor: 'bg-indigo-500',
    description: 'Final offer extended',
  },
  {
    id: 'HIRED',
    title: 'Hired',
    badgeColor: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    borderColor: 'border-emerald-500/20',
    accentBg: 'bg-emerald-950/10',
    dotColor: 'bg-emerald-500',
    description: 'Accepted & onboarded',
  },
  {
    id: 'REJECTED',
    title: 'Archived',
    badgeColor: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    borderColor: 'border-rose-500/20',
    accentBg: 'bg-rose-950/10',
    dotColor: 'bg-rose-500',
    description: 'Not selected / withdrawn',
  },
];

const STAGE_ORDER: PipelineStage[] = ['APPLIED', 'SCREENING', 'INTERVIEWING', 'OFFERED', 'HIRED'];

export default function PipelinePage() {
  return (
    <ProtectedRoute allowedRoles={['HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN']}>
      <AppShell>
        <PipelinePageContent />
      </AppShell>
    </ProtectedRoute>
  );
}

function PipelinePageContent() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [screenings, setScreenings] = useState<ScreeningResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedJobId, setSelectedJobId] = useState<string>('ALL');
  const [selectedStage, setSelectedStage] = useState<PipelineStage | 'ALL'>('ALL');
  const [viewMode, setViewMode] = useState<'board' | 'list'>('board');
  const [searchQuery, setSearchQuery] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Quick Action Modals
  const [activeCandidateDetail, setActiveCandidateDetail] = useState<{
    application: Application;
    screening?: ScreeningResult;
  } | null>(null);

  const [scheduleModalApp, setScheduleModalApp] = useState<Application | null>(null);
  const [scheduleFormData, setScheduleFormData] = useState({
    type: 'TECHNICAL' as const,
    scheduledDate: new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 16),
    duration: 45,
    meetingLink: 'https://meet.google.com/xyz-recruitment',
  });

  const [showNewAppModal, setShowNewAppModal] = useState(false);
  const [newAppForm, setNewAppForm] = useState({
    candidateId: '',
    jobId: '',
    notes: 'Direct application via talent pipeline',
  });

  const [offerTarget, setOfferTarget] = useState<{
    candidateId: string;
    candidateName?: string;
    jobId?: string;
    applicationId?: string;
  } | null>(null);

  const [communicationTarget, setCommunicationTarget] = useState<{
    candidate: Candidate;
    job?: Job;
    applicationId?: string;
    interviewId?: string;
    initialTemplate?: EmailTemplateType;
    initialContext?: Record<string, any>;
  } | null>(null);

  const [screeningInProgress, setScreeningInProgress] = useState<string | null>(null);
  const [isBulkScreening, setIsBulkScreening] = useState(false);
  const [draggedAppId, setDraggedAppId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<PipelineStage | null>(null);
  const [slaSummary, setSlaSummary] = useState<{
    counts: {
      staleApplications: number;
      overdueFeedbackInterviews: number;
      upcoming24hInterviews: number;
      upcoming1hInterviews: number;
    };
    staleApplications: Array<{
      id: string;
      status: string;
      daysWaiting: number;
      candidateName: string;
      jobTitle: string;
    }>;
  } | null>(null);
  const [runningSlaScan, setRunningSlaScan] = useState(false);
  const [showSlaDetails, setShowSlaDetails] = useState(false);

  useEffect(() => {
    loadPipelineData();
  }, []);

  const loadPipelineData = async () => {
    try {
      setLoading(true);
      const [appsData, jobsData, candData, screenData, slaRes] = await Promise.all([
        api.getApplications(),
        api.getJobs(),
        api.getCandidates(),
        api.getScreenings(),
        api.get('/notifications/sla-summary').catch(() => null),
      ]);
      if (slaRes?.data?.data) {
        setSlaSummary(slaRes.data.data);
      }

      const appList = Array.isArray(appsData)
        ? appsData
        : (appsData as any)?.applications || [];
      const jobList = Array.isArray(jobsData)
        ? jobsData
        : (jobsData as any)?.jobs || [];
      const candList = Array.isArray(candData)
        ? candData
        : (candData as any)?.candidates || [];
      const screenList = Array.isArray(screenData)
        ? screenData
        : [];

      setApplications(appList);
      setJobs(jobList);
      setCandidates(candList);
      setScreenings(screenList);

      if (candList.length > 0) {
        setNewAppForm((prev) => ({ ...prev, candidateId: candList[0].id }));
      }
      if (jobList.length > 0) {
        setNewAppForm((prev) => ({ ...prev, jobId: jobList[0].id }));
      }
    } catch (err: any) {
      console.error('Failed to load hiring pipeline:', err);
      setFeedbackMsg({ type: 'error', text: 'Failed to load pipeline data from backend.' });
    } finally {
      setLoading(false);
    }
  };

  // Helper to find existing screening result for an application
  const getAppScreening = (app: Application) => {
    return screenings.find(
      (s) => s.candidateId === app.candidateId && s.jobId === app.jobId
    );
  };

  // Filter applications by Job and Search Query
  const filteredApplications = useMemo(() => {
    return applications.filter((app) => {
      const matchesJob = selectedJobId === 'ALL' || app.jobId === selectedJobId;
      const cand = app.candidate;
      const candidateName = `${cand?.firstName || ''} ${cand?.lastName || ''}`.toLowerCase();
      const candidateEmail = (cand?.email || '').toLowerCase();
      const jobTitle = (app.job?.title || '').toLowerCase();
      const query = searchQuery.toLowerCase().trim();

      const matchesSearch =
        !query ||
        candidateName.includes(query) ||
        candidateEmail.includes(query) ||
        jobTitle.includes(query);

      return matchesJob && matchesSearch;
    });
  }, [applications, selectedJobId, searchQuery]);

  // Stage Transition Handler
  const handleMoveStage = async (appId: string, newStage: PipelineStage) => {
    try {
      // Optimistic update
      setApplications((prev) =>
        prev.map((app) => (app.id === appId ? { ...app, status: newStage as any } : app))
      );

      await api.updateApplicationStatus(appId, newStage);
      setFeedbackMsg({
        type: 'success',
        text: `Application moved to ${newStage.replace('_', ' ')} stage.`,
      });
      setTimeout(() => setFeedbackMsg(null), 3000);
    } catch (err: any) {
      // Revert if error
      loadPipelineData();
      setFeedbackMsg({ type: 'error', text: err.message || 'Failed to update application stage.' });
      setTimeout(() => setFeedbackMsg(null), 4000);
    }
  };

  // Quick Run AI Screening for Single Candidate
  const handleRunAiScreen = async (app: Application) => {
    try {
      setScreeningInProgress(app.id);
      const result = await api.screenCandidate({
        candidateId: app.candidateId,
        jobId: app.jobId,
      });

      // Update screenings state
      setScreenings((prev) => {
        const index = prev.findIndex((s) => s.id === result.id);
        if (index >= 0) {
          const updated = [...prev];
          updated[index] = result;
          return updated;
        }
        return [result, ...prev];
      });

      // Advance stage to SCREENING if currently APPLIED
      if (app.status === 'APPLIED') {
        await handleMoveStage(app.id, 'SCREENING');
      }

      setFeedbackMsg({
        type: 'success',
        text: `AI Resume Screening finished! Score: ${result.matchPercentage}% (${result.recommendation.replace('_', ' ')})`,
      });
      setTimeout(() => setFeedbackMsg(null), 4000);
    } catch (err: any) {
      setFeedbackMsg({ type: 'error', text: err.message || 'Failed to run AI screening.' });
    } finally {
      setScreeningInProgress(null);
    }
  };

  // Bulk Screen all candidates in current selected job
  const handleBulkScreen = async () => {
    if (selectedJobId === 'ALL') {
      setFeedbackMsg({
        type: 'error',
        text: 'Select a specific Job Requisition in the filter bar before running bulk AI screening.',
      });
      return;
    }

    try {
      setIsBulkScreening(true);
      const results = await api.screenAllApplicants(selectedJobId);
      setScreenings((prev) => [...results, ...prev]);

      // Refresh applications to get latest scores
      await loadPipelineData();

      setFeedbackMsg({
        type: 'success',
        text: `Successfully screened ${results.length} applicants with AI!`,
      });
      setTimeout(() => setFeedbackMsg(null), 4000);
    } catch (err: any) {
      setFeedbackMsg({ type: 'error', text: err.message || 'Failed to complete bulk screening.' });
    } finally {
      setIsBulkScreening(false);
    }
  };

  // Submit Schedule Interview
  const handleScheduleInterviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleModalApp) return;

    try {
      await api.scheduleInterview({
        applicationId: scheduleModalApp.id,
        candidateId: scheduleModalApp.candidateId,
        type: scheduleFormData.type,
        scheduledDate: new Date(scheduleFormData.scheduledDate).toISOString(),
        duration: Number(scheduleFormData.duration),
        meetingLink: scheduleFormData.meetingLink,
      });

      // Move application to INTERVIEWING stage if not already
      if (scheduleModalApp.status !== 'INTERVIEWING') {
        await handleMoveStage(scheduleModalApp.id, 'INTERVIEWING');
      }

      setScheduleModalApp(null);
      setFeedbackMsg({
        type: 'success',
        text: 'Interview successfully scheduled & synced to calendar!',
      });
      setTimeout(() => setFeedbackMsg(null), 4000);
    } catch (err: any) {
      alert(err.message || 'Failed to schedule interview');
    }
  };

  // Submit New Application
  const handleCreateNewApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await api.createApplication({
        candidateId: newAppForm.candidateId,
        jobId: newAppForm.jobId,
        notes: newAppForm.notes,
      });

      setApplications([created, ...applications]);
      setShowNewAppModal(false);
      setFeedbackMsg({
        type: 'success',
        text: 'Candidate successfully attached to job pipeline!',
      });
      setTimeout(() => setFeedbackMsg(null), 4000);
    } catch (err: any) {
      alert(err.message || 'Failed to create application');
    }
  };

  // Metrics computation
  const metrics = useMemo(() => {
    const total = applications.length;
    const inScreening = applications.filter((a) => a.status === 'SCREENING' || a.status === 'SCREENED').length;
    const inInterview = applications.filter((a) => a.status === 'INTERVIEWING').length;
    const inOffer = applications.filter((a) => a.status === 'OFFERED' || a.status === 'SHORTLISTED').length;
    const hired = applications.filter((a) => a.status === 'HIRED').length;
    const avgScore =
      applications.reduce((acc, app) => acc + (app.candidate?.score || 0), 0) / (total || 1);

    return {
      total,
      inScreening,
      inInterview,
      inOffer,
      hired,
      avgScore: Math.round(avgScore),
    };
  }, [applications]);

  const matchesStage = (status: string | undefined, stageId: PipelineStage) => {
    const st = (status || 'APPLIED').toUpperCase();
    if (stageId === 'SCREENING') {
      return st === 'SCREENING' || st === 'SCREENED';
    }
    if (stageId === 'OFFERED') {
      return st === 'OFFERED' || st === 'SHORTLISTED';
    }
    return st === stageId;
  };

  const visibleApplications = useMemo(() => {
    if (selectedStage === 'ALL') return filteredApplications;
    return filteredApplications.filter((app) => matchesStage(app.status, selectedStage));
  }, [filteredApplications, selectedStage]);

  const visibleStages = useMemo(() => {
    if (selectedStage === 'ALL') return PIPELINE_STAGES;
    return PIPELINE_STAGES.filter((s) => s.id === selectedStage);
  }, [selectedStage]);

  const renderApplicationCard = (app: Application, stage: StageConfig) => {
    const cand = app.candidate;
    const screening = getAppScreening(app);
    const matchScore = screening?.matchPercentage ?? cand?.score ?? 0;
    const isScreening = screeningInProgress === app.id;
    const skills = normalizeSkills(cand?.skills);

    const scoreColor =
      matchScore >= 80
        ? 'text-emerald-400 bg-emerald-950/40 border-emerald-500/40'
        : matchScore >= 60
        ? 'text-blue-400 bg-blue-950/40 border-blue-500/40'
        : matchScore > 0
        ? 'text-amber-400 bg-amber-950/40 border-amber-500/40'
        : 'text-[var(--text-muted)] bg-[var(--bg-input)] border-[var(--border-subtle)]';

    return (
      <motion.div
        key={app.id}
        layout
        layoutId={`pipeline-card-${app.id}`}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        whileHover={{ y: -2 }}
        draggable
        onDragStart={() => setDraggedAppId(app.id)}
        onDragEnd={() => {
          setDraggedAppId(null);
          setDragOverStage(null);
        }}
        className={`group bg-slate-950/85 hover:bg-[var(--bg-surface)] border p-3.5 rounded-xl transition-all shadow-sm hover:shadow-md space-y-3 cursor-grab active:cursor-grabbing ${
          draggedAppId === app.id
            ? 'border-[#C89B3C]/65 opacity-75 scale-[0.98]'
            : 'border-[var(--border-subtle)] hover:border-white/20'
        }`}
      >
        {/* Candidate Name & AI Match Badge */}
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-1.5 min-w-0 flex-1">
            <GripVertical className="w-3.5 h-3.5 text-slate-500/80 group-hover:text-[#C89B3C] mt-0.5 shrink-0 transition-colors" />
            <div className="min-w-0 flex-1">
              <h4 className="font-semibold text-sm text-[var(--text-primary)] group-hover:text-blue-400 transition-colors truncate">
                {cand?.firstName} {cand?.lastName}
              </h4>
              <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5 mt-0.5 min-w-0">
                <Mail className="w-3 h-3 text-slate-500 shrink-0" />
                <span className="truncate">{cand?.email}</span>
              </p>
            </div>
          </div>

          <div
            className={`px-2 py-0.5 rounded-lg text-[11px] font-mono font-bold border flex items-center gap-1 shrink-0 ${scoreColor}`}
            title={`AI Match Score: ${matchScore}%`}
          >
            <Sparkles className="w-3 h-3" />
            <span>{matchScore > 0 ? `${matchScore}%` : 'Unrated'}</span>
          </div>
        </div>

        {/* Applied Job & Experience */}
        <div className="text-xs bg-[var(--bg-surface)] p-2.5 rounded-lg border border-[var(--border-subtle)] space-y-1">
          <div className="text-[var(--text-primary)] font-medium flex items-center gap-1.5 min-w-0">
            <Briefcase className="w-3 h-3 text-blue-400 shrink-0" />
            <span className="truncate">{app.job?.title || 'General Position'}</span>
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
            <span>{cand?.experience || 0} yrs exp</span>
            <span className="shrink-0">
              {new Date(app.appliedAt).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
              })}
            </span>
          </div>
        </div>

        {/* Skills Preview */}
        {skills.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {skills.slice(0, 3).map((skill, idx) => (
              <span
                key={idx}
                className="text-[10px] bg-[var(--bg-surface)] text-[var(--text-secondary)] px-2 py-0.5 rounded-md border border-[var(--border-subtle)] truncate max-w-[115px]"
              >
                {skill}
              </span>
            ))}
            {skills.length > 3 && (
              <span className="text-[10px] text-[var(--text-muted)] px-1 self-center font-mono">
                +{skills.length - 3}
              </span>
            )}
          </div>
        )}

        {/* Balanced 2x2 Action Grid */}
        <div className="pt-2.5 border-t border-[var(--border-subtle)] grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => handleRunAiScreen(app)}
            disabled={isScreening}
            className="px-2.5 py-1.5 rounded-lg bg-purple-950/50 hover:bg-purple-900/50 border border-purple-500/30 text-purple-300 text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
            title="Run AI Resume Screening"
          >
            <Sparkles className={`w-3 h-3 shrink-0 ${isScreening ? 'animate-spin' : 'text-purple-400'}`} />
            <span className="truncate">{isScreening ? 'Analyzing...' : 'AI Screen'}</span>
          </button>

          {app.preInterviewScore !== null && app.preInterviewScore !== undefined ? (
            <button
              type="button"
              onClick={() => {
                if (app.preInterviewEligible) setScheduleModalApp(app);
              }}
              disabled={!app.preInterviewEligible}
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors ${
                app.preInterviewEligible
                  ? 'bg-blue-950/50 hover:bg-blue-900/50 border-blue-500/30 text-blue-300'
                  : 'bg-rose-950/30 border-rose-500/25 text-rose-300/80 cursor-not-allowed'
              }`}
              title={
                app.preInterviewEligible
                  ? `Pre-Interview Score: ${app.preInterviewScore}% (Eligible) — Schedule Interview`
                  : `Pre-Interview Score: ${app.preInterviewScore}% (Below 60% eligibility threshold)`
              }
            >
              <CalendarPlus className="w-3 h-3 shrink-0" />
              <span className="truncate">
                {app.preInterviewEligible
                  ? `Interview (${app.preInterviewScore}%)`
                  : `Ineligible (${app.preInterviewScore}%)`}
              </span>
            </button>
          ) : (
            <span
              className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[10px] text-[var(--text-muted)] text-center truncate"
              title="Candidate must complete their Pre-Interview Skill Assessment before scheduling"
            >
              Pre-Test Pending
            </span>
          )}

          {(app.isEvaluated || cand?.isEvaluated) && (
            <button
              type="button"
              onClick={() =>
                setOfferTarget({
                  candidateId: app.candidateId,
                  candidateName: cand ? `${cand.firstName} ${cand.lastName}` : undefined,
                  jobId: app.jobId,
                  applicationId: app.id,
                })
              }
              className="px-2.5 py-1.5 rounded-lg bg-emerald-950/50 hover:bg-emerald-900/50 border border-emerald-500/30 text-emerald-300 text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors"
              title="Generate Offer & Compensation Benchmark"
            >
              <DollarSign className="w-3 h-3 shrink-0 text-emerald-400" />
              <span className="truncate">
                Offer ({app.evaluationScore ?? cand?.evaluationScore}/10)
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (cand) {
                setCommunicationTarget({
                  candidate: cand,
                  job: app.job || jobs.find((j) => j.id === app.jobId) || undefined,
                  applicationId: app.id,
                  initialTemplate:
                    stage.id === 'OFFERED'
                      ? 'OFFER_LETTER'
                      : stage.id === 'REJECTED'
                      ? 'REJECTION'
                      : stage.id === 'INTERVIEWING'
                      ? 'INTERVIEW_INVITATION'
                      : 'STAGE_ADVANCEMENT',
                });
              }
            }}
            className="px-2.5 py-1.5 rounded-lg bg-indigo-950/50 hover:bg-indigo-900/50 border border-indigo-500/30 text-indigo-300 text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors"
            title="Send Email / Candidate Communication"
          >
            <Mail className="w-3 h-3 shrink-0 text-indigo-400" />
            <span className="truncate">Email</span>
          </button>
        </div>

        {/* Stage Progression & Details Footer */}
        <div className="pt-1 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveCandidateDetail({ application: app, screening })}
            className="p-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors shrink-0"
            title="View candidate details & AI breakdown"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>

          <select
            value={stage.id}
            onChange={(e) => handleMoveStage(app.id, e.target.value as PipelineStage)}
            className="text-[11px] bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-subtle)] rounded-lg px-2 py-1.5 focus:outline-none focus:border-blue-500 flex-1 min-w-0"
          >
            {PIPELINE_STAGES.map((s) => (
              <option key={s.id} value={s.id}>
                Stage: {s.title}
              </option>
            ))}
          </select>

          {stage.id !== 'HIRED' && stage.id !== 'REJECTED' && (
            <button
              type="button"
              onClick={() => {
                const currentIndex = STAGE_ORDER.indexOf(stage.id);
                if (currentIndex >= 0 && currentIndex < STAGE_ORDER.length - 1) {
                  handleMoveStage(app.id, STAGE_ORDER[currentIndex + 1]);
                }
              }}
              className="p-1.5 rounded-lg bg-emerald-950/50 hover:bg-emerald-900/60 border border-emerald-500/30 text-emerald-400 transition-colors shrink-0"
              title="Advance to next pipeline stage"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </motion.div>
    );
  };

  return (
    <div className="space-y-6 min-w-0">
      {/* Top Banner & Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2.5 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--accent-text)] shrink-0">
            <Kanban className="w-5 h-5" strokeWidth={1.5} />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold text-[var(--text-primary)] tracking-tight flex flex-wrap items-center gap-2">
              Hiring pipeline
              <span className="text-[11px] px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)] font-medium">
                Live ATS
              </span>
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-0.5">
              Recruitment pipeline with candidate screening, interview scheduling, and stage progression.
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => loadPipelineData()}
            className="p-2.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            title="Refresh pipeline"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[var(--accent-text)]' : ''}`} strokeWidth={1.5} />
          </button>

          {selectedJobId !== 'ALL' && (
            <button
              type="button"
              onClick={handleBulkScreen}
              disabled={isBulkScreening}
              className="px-4 py-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--accent-border)] text-[var(--text-primary)] text-sm font-medium flex items-center gap-2 transition-colors disabled:opacity-60"
            >
              <Sparkles className={`w-4 h-4 ${isBulkScreening ? 'animate-spin text-[var(--accent-text)]' : 'text-[var(--accent-text)]'}`} strokeWidth={1.5} />
              {isBulkScreening ? 'Screening all...' : 'Bulk screen job'}
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowNewAppModal(true)}
            className="px-4 py-2 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white text-sm font-medium flex items-center gap-2 transition-colors"
          >
            <Plus className="w-4 h-4" strokeWidth={1.5} />
            Add application
          </button>
        </div>
      </div>

      {/* Notification Toast */}
      {feedbackMsg && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 text-sm transition-colors ${
            feedbackMsg.type === 'success'
              ? 'bg-[var(--success-bg)] border-[var(--success-border)] text-[var(--success-text)]'
              : 'bg-[var(--error-bg)] border-[var(--error-border)] text-[var(--error-text)]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {feedbackMsg.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-[var(--success-text)] shrink-0" strokeWidth={1.5} />
            ) : (
              <AlertCircle className="w-4 h-4 text-[var(--error-text)] shrink-0" strokeWidth={1.5} />
            )}
            <span>{feedbackMsg.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackMsg(null)}
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 shrink-0 transition-colors"
          >
            <X className="w-3.5 h-3.5" strokeWidth={1.5} />
          </button>
        </div>
      )}

      {/* Metrics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-4">
          <div className="text-xs font-medium text-[var(--text-muted)] mb-1">Total pipeline</div>
          <div className="text-2xl font-semibold text-[var(--text-primary)] font-mono tabular-nums">{metrics.total}</div>
        </div>
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-4">
          <div className="text-xs font-medium text-[var(--accent-text)] mb-1 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} /> Screened
          </div>
          <div className="text-2xl font-semibold text-[var(--text-primary)] font-mono tabular-nums">{metrics.inScreening}</div>
        </div>
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-4">
          <div className="text-xs font-medium text-[var(--text-secondary)] mb-1 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} /> Interviews
          </div>
          <div className="text-2xl font-semibold text-[var(--text-primary)] font-mono tabular-nums">{metrics.inInterview}</div>
        </div>
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-4">
          <div className="text-xs font-medium text-[var(--text-secondary)] mb-1 flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 shrink-0 text-[var(--accent-text)]" strokeWidth={1.5} /> Offers out
          </div>
          <div className="text-2xl font-semibold text-[var(--text-primary)] font-mono tabular-nums">{metrics.inOffer}</div>
        </div>
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-4">
          <div className="text-xs font-medium text-[var(--success-text)] mb-1 flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} /> Hired
          </div>
          <div className="text-2xl font-semibold text-[var(--success-text)] font-mono tabular-nums">{metrics.hired}</div>
        </div>
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-4">
          <div className="text-xs font-medium text-[var(--accent-text)] mb-1 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} /> Avg match score
          </div>
          <div className="text-2xl font-semibold text-[var(--accent-text)] font-mono tabular-nums">{metrics.avgScore}%</div>
        </div>
      </div>

      {/* SLA & Automated Interview Reminders Bar */}
      {slaSummary && (
        <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 font-medium">
                <Clock className="w-3.5 h-3.5" />
                {slaSummary.counts.staleApplications} Stale (&gt;5d)
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 font-medium">
                <AlertCircle className="w-3.5 h-3.5" />
                {slaSummary.counts.overdueFeedbackInterviews} Overdue Scorecards
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-500/15 border border-blue-500/30 text-blue-300 font-medium">
                <Calendar className="w-3.5 h-3.5" />
                {slaSummary.counts.upcoming24hInterviews} Interviews in Next 24h
              </span>
            </div>

            <div className="flex items-center gap-2">
              {slaSummary.staleApplications.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowSlaDetails((prev) => !prev)}
                  className="px-3 py-1.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  {showSlaDetails ? 'Hide Details' : 'Inspect Bottlenecks'}
                </button>
              )}
              <button
                type="button"
                disabled={runningSlaScan}
                onClick={async () => {
                  try {
                    setRunningSlaScan(true);
                    const res = await api.post('/notifications/sla-scan', {});
                    const d = res.data?.data;
                    if (d?.summary) setSlaSummary(d.summary);
                    setFeedbackMsg({
                      type: 'success',
                      text: `SLA scan complete: ${d?.reminders24h ?? 0} 24h reminders, ${d?.reminders1h ?? 0} 1h reminders, ${d?.slaAlertsSent ?? 0} SLA alert(s) dispatched.`,
                    });
                    setTimeout(() => setFeedbackMsg(null), 5000);
                  } catch (err: any) {
                    setFeedbackMsg({
                      type: 'error',
                      text: err.message || 'Failed to run SLA & reminder scan',
                    });
                  } finally {
                    setRunningSlaScan(false);
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-indigo-600/25 hover:bg-indigo-600/40 border border-indigo-500/40 text-indigo-200 text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${runningSlaScan ? 'animate-spin' : ''}`} />
                {runningSlaScan ? 'Scanning...' : 'Run SLA & Reminder Scan'}
              </button>
            </div>
          </div>

          {showSlaDetails && slaSummary.staleApplications.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs">
              {slaSummary.staleApplications.slice(0, 6).map((item) => (
                <div
                  key={item.id}
                  className="p-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[var(--text-primary)] truncate">{item.candidateName}</p>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">
                      {item.jobTitle} &bull; {item.status}
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 font-mono text-[11px] shrink-0">
                    {item.daysWaiting}d
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Filter, Search, View Switcher & Stage Pills */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3.5 rounded-2xl  space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 min-w-0">
            {/* Job Requisition Selector */}
            <div className="flex items-center gap-2 w-full sm:w-72 lg:w-80 min-w-0">
              <Briefcase className="w-4 h-4 text-[var(--text-muted)] ml-1 shrink-0" />
              <select
                value={selectedJobId}
                onChange={(e) => setSelectedJobId(e.target.value)}
                className="bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-blue-500 w-full min-w-0 truncate"
              >
                <option value="ALL">All Active Job Requisitions ({jobs.length})</option>
                {jobs.map((job) => (
                  <option key={job.id} value={job.id}>
                    {job.title} — {job.department} ({job.level})
                  </option>
                ))}
              </select>
            </div>

            {/* Search Box */}
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search candidate name, email, or job title..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-xl pl-10 pr-8 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-blue-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Count & Board/List Toggle */}
          <div className="flex items-center justify-between lg:justify-end gap-2.5 shrink-0">
            <div className="text-xs text-[var(--text-muted)] font-mono px-3 py-1.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] flex items-center gap-2">
              <span>Showing:</span>
              <span className="text-blue-400 font-bold">{visibleApplications.length} Applicants</span>
            </div>

            <div className="inline-flex items-center p-1 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setViewMode('board')}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                  viewMode === 'board'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Kanban className="w-3.5 h-3.5" />
                Board
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                  viewMode === 'list'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" />
                List
              </button>
            </div>
          </div>
        </div>

        {/* Stage Focus Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 pt-1 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => setSelectedStage('ALL')}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors border ${
              selectedStage === 'ALL'
                ? 'bg-blue-600/20 text-blue-300 border-blue-500/40'
                : 'bg-[var(--bg-input)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
            }`}
          >
            All Stages ({filteredApplications.length})
          </button>
          {PIPELINE_STAGES.map((stage) => {
            const count = filteredApplications.filter((app) => matchesStage(app.status, stage.id)).length;
            const active = selectedStage === stage.id;
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => setSelectedStage(active ? 'ALL' : stage.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors border flex items-center gap-1.5 ${
                  active
                    ? stage.badgeColor
                    : 'bg-[var(--bg-input)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${stage.dotColor}`} />
                <span>{stage.title}</span>
                <span className="font-mono text-[11px] opacity-80">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* PIPELINE VIEW: LIST MODE */}
      {viewMode === 'list' ? (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden">
          {loading ? (
            <div className="p-8 space-y-3 animate-pulse">
              <div className="h-14 bg-slate-800/50 rounded-xl" />
              <div className="h-14 bg-slate-800/50 rounded-xl" />
              <div className="h-14 bg-slate-800/50 rounded-xl" />
            </div>
          ) : visibleApplications.length === 0 ? (
            <div className="p-12 text-center text-sm text-[var(--text-muted)]">
              No candidates match the selected stage, job requisition, or search query.
            </div>
          ) : (
            <div className="divide-y divide-slate-800/70">
              {visibleApplications.map((app) => {
                const cand = app.candidate;
                const screening = getAppScreening(app);
                const matchScore = screening?.matchPercentage ?? cand?.score ?? 0;
                const currentStage =
                  PIPELINE_STAGES.find((s) => matchesStage(app.status, s.id)) || PIPELINE_STAGES[0];
                const isScreening = screeningInProgress === app.id;
                const skills = normalizeSkills(cand?.skills);

                return (
                  <div
                    key={app.id}
                    className="p-4 hover:bg-[var(--bg-surface)] transition-colors flex flex-col xl:flex-row xl:items-center justify-between gap-4"
                  >
                    {/* Candidate & Job Identity */}
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="w-10 h-10 rounded-xl bg-blue-600/15 border border-blue-500/30 flex items-center justify-center text-blue-300 font-bold text-xs shrink-0">
                        {cand?.firstName?.charAt(0)}
                        {cand?.lastName?.charAt(0)}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-semibold text-sm text-[var(--text-primary)]">
                            {cand?.firstName} {cand?.lastName}
                          </h4>
                          <span className={`text-[11px] px-2 py-0.5 rounded-full font-mono border ${currentStage.badgeColor}`}>
                            {currentStage.title}
                          </span>
                          <span className="text-[11px] font-mono text-purple-300 bg-purple-950/40 border border-purple-500/30 px-2 py-0.5 rounded-md">
                            {matchScore > 0 ? `${matchScore}% AI Match` : 'Unrated'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-muted)]">
                          <span className="truncate">{cand?.email}</span>
                          <span className="flex items-center gap-1 text-[var(--text-secondary)]">
                            <Briefcase className="w-3 h-3 text-blue-400" />
                            {app.job?.title || 'General Position'}
                          </span>
                          <span>{cand?.experience || 0} yrs exp</span>
                        </div>
                        {skills.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {skills.slice(0, 5).map((skill, idx) => (
                              <span
                                key={idx}
                                className="text-[10px] bg-[var(--bg-input)] text-[var(--text-secondary)] px-1.5 py-0.5 rounded border border-[var(--border-subtle)]"
                              >
                                {skill}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Stage Mover + Quick Actions */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setActiveCandidateDetail({ application: app, screening })}
                        className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] text-xs font-medium flex items-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRunAiScreen(app)}
                        disabled={isScreening}
                        className="px-2.5 py-1.5 rounded-lg bg-purple-950/60 hover:bg-purple-900/60 border border-purple-500/30 text-purple-300 text-xs font-medium flex items-center gap-1.5 disabled:opacity-60"
                      >
                        <Sparkles className={`w-3.5 h-3.5 ${isScreening ? 'animate-spin' : ''}`} />
                        {isScreening ? 'Analyzing...' : 'AI Screen'}
                      </button>
                      {app.preInterviewEligible ? (
                        <button
                          type="button"
                          onClick={() => setScheduleModalApp(app)}
                          className="px-2.5 py-1.5 rounded-lg bg-blue-950/60 hover:bg-blue-900/60 border border-blue-500/30 text-blue-300 text-xs font-medium flex items-center gap-1.5"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                          Interview ({app.preInterviewScore}%)
                        </button>
                      ) : (
                        <span className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                          {app.preInterviewScore !== null && app.preInterviewScore !== undefined
                            ? `Pre-Test ${app.preInterviewScore}% (<60%)`
                            : 'Pre-Test Pending'}
                        </span>
                      )}
                      {(app.isEvaluated || cand?.isEvaluated) && (
                        <button
                          type="button"
                          onClick={() =>
                            setOfferTarget({
                              candidateId: app.candidateId,
                              candidateName: cand ? `${cand.firstName} ${cand.lastName}` : undefined,
                              jobId: app.jobId,
                              applicationId: app.id,
                            })
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-500/30 text-emerald-300 text-xs font-medium flex items-center gap-1.5"
                        >
                          <DollarSign className="w-3.5 h-3.5" />
                          Offer ({app.evaluationScore ?? cand?.evaluationScore}/10)
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (cand) {
                            setCommunicationTarget({
                              candidate: cand,
                              job: app.job || jobs.find((j) => j.id === app.jobId) || undefined,
                              applicationId: app.id,
                              initialTemplate:
                                currentStage.id === 'OFFERED'
                                  ? 'OFFER_LETTER'
                                  : currentStage.id === 'REJECTED'
                                  ? 'REJECTION'
                                  : currentStage.id === 'INTERVIEWING'
                                  ? 'INTERVIEW_INVITATION'
                                  : 'STAGE_ADVANCEMENT',
                            });
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-indigo-950/60 hover:bg-indigo-900/60 border border-indigo-500/30 text-indigo-300 text-xs font-medium flex items-center gap-1.5"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        Email
                      </button>
                      <select
                        value={currentStage.id}
                        onChange={(e) => handleMoveStage(app.id, e.target.value as PipelineStage)}
                        className="text-xs bg-[var(--bg-input)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-blue-500"
                      >
                        {PIPELINE_STAGES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : selectedStage !== 'ALL' ? (
        /* FOCUSED SINGLE-STAGE GRID VIEW */
        (() => {
          const activeStage = visibleStages[0];
          const stageApps = visibleApplications;
          return (
            <div className={`rounded-2xl bg-[var(--bg-surface)] border ${activeStage.borderColor}  p-4 space-y-4`}>
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                <div className="flex items-center gap-2.5">
                  <span className={`w-3 h-3 rounded-full ${activeStage.dotColor}`} />
                  <div>
                    <h3 className="font-semibold text-base text-[var(--text-primary)]">{activeStage.title}</h3>
                    <p className="text-xs text-[var(--text-muted)]">{activeStage.description}</p>
                  </div>
                </div>
                <span className={`text-xs px-2.5 py-0.5 rounded-full font-mono font-bold border ${activeStage.badgeColor}`}>
                  {stageApps.length}
                </span>
              </div>

              {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 animate-pulse">
                  <div className="h-44 bg-slate-800/50 rounded-xl" />
                  <div className="h-44 bg-slate-800/50 rounded-xl" />
                  <div className="h-44 bg-slate-800/50 rounded-xl" />
                </div>
              ) : stageApps.length === 0 ? (
                <div className="py-12 flex flex-col items-center justify-center text-center border border-dashed border-[var(--border-subtle)] rounded-xl text-[var(--text-muted)] text-xs">
                  <span>No candidates in {activeStage.title}</span>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {stageApps.map((app) => renderApplicationCard(app, activeStage))}
                </div>
              )}
            </div>
          );
        })()
      ) : (
        /* HORIZONTAL KANBAN BOARD (NON-CRUSHING COLUMNS) */
        <div className="flex gap-4 overflow-x-auto pb-4 snap-x snap-mandatory">
          {PIPELINE_STAGES.map((stage) => {
            const stageApps = filteredApplications.filter((app) => matchesStage(app.status, stage.id));

            const isDropTarget = dragOverStage === stage.id && draggedAppId !== null;

            return (
              <div
                key={stage.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverStage !== stage.id) {
                    setDragOverStage(stage.id);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverStage === stage.id) {
                    setDragOverStage(null);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggedAppId) {
                    handleMoveStage(draggedAppId, stage.id);
                  }
                  setDraggedAppId(null);
                  setDragOverStage(null);
                }}
                className={`w-[300px] sm:w-[320px] shrink-0 snap-start flex flex-col rounded-2xl bg-[var(--bg-surface)] border transition-all min-h-[260px] max-h-[680px] ${
                  isDropTarget
                    ? 'border-[#C89B3C] shadow-[0_0_24px_rgba(200,155,60,0.16)]'
                    : stage.borderColor
                }`}
              >
                {/* Column Header */}
                <div className="p-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between bg-[var(--bg-surface)] rounded-t-2xl shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${stage.dotColor}`} />
                    <h3 className="font-semibold text-sm text-[var(--text-primary)] tracking-tight truncate">{stage.title}</h3>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-mono font-bold border shrink-0 ${stage.badgeColor}`}>
                    {stageApps.length}
                  </span>
                </div>

                {/* Column Description */}
                <div className="px-3.5 py-1.5 bg-slate-950/40 text-[11px] text-[var(--text-muted)] border-b border-[var(--border-subtle)] shrink-0">
                  {stage.description}
                </div>

                {/* Candidate Cards List */}
                <div className="p-3 space-y-3 flex-1 overflow-y-auto">
                  {isDropTarget && (
                    <div className="p-2.5 rounded-xl border border-dashed border-[#C89B3C] bg-[#C89B3C]/10 text-[#F3D792] text-[11px] font-medium text-center">
                      Drop to move to {stage.title}
                    </div>
                  )}
                  {loading ? (
                    <div className="space-y-3 p-1">
                      <GlassSkeleton className="h-32" />
                      <GlassSkeleton className="h-32" />
                    </div>
                  ) : stageApps.length === 0 ? (
                    <div className="h-32 flex flex-col items-center justify-center text-center p-4 border border-dashed border-[var(--border-subtle)] rounded-xl text-[var(--text-muted)] text-xs">
                      <span>No candidates in {stage.title}</span>
                    </div>
                  ) : (
                    stageApps.map((app) => renderApplicationCard(app, stage))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL 1: Candidate AI Detail & Resume Drawer */}
      {activeCandidateDetail && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveCandidateDetail(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden"
          >
            {/* Modal Header */}
            <div className="p-5 border-b border-[var(--border-subtle)] flex items-center justify-between bg-[var(--bg-chrome)] shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setActiveCandidateDetail(null)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Back
                </button>
                <div className="w-9 h-9 rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent-text)] font-semibold shrink-0">
                  {activeCandidateDetail.application.candidate?.firstName?.charAt(0)}
                  {activeCandidateDetail.application.candidate?.lastName?.charAt(0)}
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-base text-[var(--text-primary)] truncate">
                    {activeCandidateDetail.application.candidate?.firstName}{' '}
                    {activeCandidateDetail.application.candidate?.lastName}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] truncate">
                    Applying for: {activeCandidateDetail.application.job?.title} (
                    {activeCandidateDetail.application.job?.department})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActiveCandidateDetail(null)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1.5 rounded-lg hover:bg-[var(--bg-surface-elevated)] shrink-0"
              >
                <X className="w-5 h-5" strokeWidth={1.5} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto text-sm">
              {/* Candidate Info Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-[var(--bg-input)] p-3.5 rounded-xl border border-[var(--border-subtle)] text-xs">
                <div>
                  <span className="text-[var(--text-muted)] block mb-0.5">Email</span>
                  <span className="text-[var(--text-primary)] font-medium">
                    {activeCandidateDetail.application.candidate?.email}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)] block mb-0.5">Phone</span>
                  <span className="text-[var(--text-primary)] font-medium">
                    {activeCandidateDetail.application.candidate?.phone || 'N/A'}
                  </span>
                </div>
                <div>
                  <span className="text-[var(--text-muted)] block mb-0.5">Experience</span>
                  <span className="text-[var(--text-primary)] font-medium">
                    {activeCandidateDetail.application.candidate?.experience || 0} Years
                  </span>
                </div>
              </div>

              {/* AI Screening Analysis Card */}
              {activeCandidateDetail.screening ? (
                <div className="bg-purple-950/20 border border-purple-900/40 p-4 rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-purple-400" />
                      <span className="font-semibold text-purple-300">AI Screening Fit Evaluation</span>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-lg bg-purple-500/20 border border-purple-500/40 text-purple-300 font-mono font-bold text-xs">
                      {activeCandidateDetail.screening.matchPercentage}% Match Rate
                    </span>
                  </div>

                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {activeCandidateDetail.screening.analysis}
                  </p>

                  {/* Matched vs Missing Skills */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <div className="bg-[var(--bg-input)] p-3 rounded-lg border border-emerald-900/30">
                      <span className="text-[11px] font-semibold text-emerald-400 mb-1.5 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Matched Skills
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {activeCandidateDetail.screening.skillsMatched?.map((s, idx) => (
                          <span
                            key={idx}
                            className="text-[10px] bg-emerald-950/60 text-emerald-300 border border-emerald-800/40 px-1.5 py-0.5 rounded"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="bg-[var(--bg-input)] p-3 rounded-lg border border-rose-900/30">
                      <span className="text-[11px] font-semibold text-rose-400 mb-1.5 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" /> Missing / Gaps
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {activeCandidateDetail.screening.skillsMissing &&
                        activeCandidateDetail.screening.skillsMissing.length > 0 ? (
                          activeCandidateDetail.screening.skillsMissing.map((s, idx) => (
                            <span
                              key={idx}
                              className="text-[10px] bg-rose-950/60 text-rose-300 border border-rose-800/40 px-1.5 py-0.5 rounded"
                            >
                              {s}
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] text-[var(--text-muted)]">No major skill gaps identified.</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-4 bg-[var(--bg-input)] border border-dashed border-[var(--border-subtle)] rounded-xl text-center space-y-2">
                  <p className="text-xs text-[var(--text-muted)]">This applicant has not been evaluated by AI resume screening yet.</p>
                  <button
                    onClick={() => {
                      handleRunAiScreen(activeCandidateDetail.application);
                      setActiveCandidateDetail(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-[var(--text-primary)] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Run AI Screening Now
                  </button>
                </div>
              )}

              {/* Resume Text Snippet */}
              {activeCandidateDetail.application.candidate?.resumeText && (
                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-blue-400" /> Resume Profile Extract
                  </span>
                  <div className="p-3 bg-[var(--bg-input)] rounded-xl border border-[var(--border-subtle)] text-xs text-[var(--text-muted)] max-h-40 overflow-y-auto whitespace-pre-wrap font-mono">
                    {activeCandidateDetail.application.candidate.resumeText}
                  </div>
                </div>
              )}

              {/* Application Notes */}
              {activeCandidateDetail.application.notes && (
                <div className="text-xs bg-[var(--bg-input)] p-3 rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                  <span className="text-[var(--text-muted)] block mb-1">Recruiter Notes:</span>
                  <p>{activeCandidateDetail.application.notes}</p>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-[var(--border-subtle)] bg-[var(--bg-input)] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs text-[var(--text-muted)]">Current Stage:</span>
                <span className="text-xs font-bold text-blue-400 font-mono">
                  {activeCandidateDetail.application.status}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => {
                    const app = activeCandidateDetail.application;
                    if (app.candidate) {
                      setCommunicationTarget({
                        candidate: app.candidate,
                        job: app.job || undefined,
                        applicationId: app.id,
                        initialTemplate:
                          app.status === 'OFFERED'
                            ? 'OFFER_LETTER'
                            : app.status === 'REJECTED'
                            ? 'REJECTION'
                            : app.status === 'INTERVIEWING'
                            ? 'INTERVIEW_INVITATION'
                            : 'STAGE_ADVANCEMENT',
                      });
                      setActiveCandidateDetail(null);
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Email Candidate
                </button>
                {(activeCandidateDetail.application.isEvaluated ||
                  activeCandidateDetail.application.candidate?.isEvaluated) && (
                  <button
                    onClick={() => {
                      const app = activeCandidateDetail.application;
                      setOfferTarget({
                        candidateId: app.candidateId,
                        candidateName: app.candidate ? `${app.candidate.firstName} ${app.candidate.lastName}` : undefined,
                        jobId: app.jobId,
                        applicationId: app.id,
                      });
                      setActiveCandidateDetail(null);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <DollarSign className="w-3.5 h-3.5" />
                    Generate Offer ({activeCandidateDetail.application.evaluationScore ?? activeCandidateDetail.application.candidate?.evaluationScore}/10)
                  </button>
                )}
                {activeCandidateDetail.application.preInterviewEligible ? (
                  <button
                    onClick={() => {
                      setScheduleModalApp(activeCandidateDetail.application);
                      setActiveCandidateDetail(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    Schedule Interview ({activeCandidateDetail.application.preInterviewScore}%)
                  </button>
                ) : (
                  <span className="px-3.5 py-2 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
                    {activeCandidateDetail.application.preInterviewScore !== null &&
                    activeCandidateDetail.application.preInterviewScore !== undefined
                      ? `Pre-Test: ${activeCandidateDetail.application.preInterviewScore}% (Min 60% Required)`
                      : 'Pre-Interview Assessment Pending'}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Quick Schedule Interview Modal */}
      {scheduleModalApp && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 bg-[var(--bg-chrome)]">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => setScheduleModalApp(null)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Back
                </button>
                <h3 className="font-semibold text-sm text-[var(--text-primary)] flex items-center gap-2 truncate">
                  <CalendarPlus className="w-4 h-4 text-[var(--accent-text)] shrink-0" strokeWidth={1.5} />
                  Schedule for {scheduleModalApp.candidate?.firstName} {scheduleModalApp.candidate?.lastName}
                </h3>
              </div>
              <button
                onClick={() => setScheduleModalApp(null)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 rounded-lg hover:bg-[var(--bg-surface-elevated)] shrink-0"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleScheduleInterviewSubmit} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-[var(--text-secondary)] font-medium mb-1">Interview Round Type</label>
                <select
                  value={scheduleFormData.type}
                  onChange={(e) =>
                    setScheduleFormData({ ...scheduleFormData, type: e.target.value as any })
                  }
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-blue-500"
                >
                  <option value="PHONE_SCREEN">Phone Screening</option>
                  <option value="TECHNICAL">Technical Round</option>
                  <option value="HR">HR / Cultural Fit</option>
                  <option value="BEHAVIORAL">Behavioral</option>
                  <option value="FINAL">Executive / Final Round</option>
                </select>
              </div>

              <div>
                <label className="block text-[var(--text-secondary)] font-medium mb-1">Date & Time</label>
                <input
                  type="datetime-local"
                  value={scheduleFormData.scheduledDate}
                  onChange={(e) =>
                    setScheduleFormData({ ...scheduleFormData, scheduledDate: e.target.value })
                  }
                  required
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[var(--text-secondary)] font-medium mb-1">Duration (minutes)</label>
                  <input
                    type="number"
                    min="15"
                    max="180"
                    step="15"
                    value={scheduleFormData.duration}
                    onChange={(e) =>
                      setScheduleFormData({ ...scheduleFormData, duration: Number(e.target.value) })
                    }
                    className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[var(--text-secondary)] font-medium mb-1">Meeting Platform</label>
                  <input
                    type="url"
                    value={scheduleFormData.meetingLink}
                    onChange={(e) =>
                      setScheduleFormData({ ...scheduleFormData, meetingLink: e.target.value })
                    }
                    placeholder="https://meet.google.com/..."
                    className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setScheduleModalApp(null)}
                  className="px-3.5 py-2 rounded-xl bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold"
                >
                  Confirm & Schedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: New Candidate Application Modal */}
      {showNewAppModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 bg-[var(--bg-chrome)]">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => setShowNewAppModal(false)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Back
                </button>
                <h3 className="font-semibold text-sm text-[var(--text-primary)] flex items-center gap-2 truncate">
                  <Plus className="w-4 h-4 text-[var(--accent-text)] shrink-0" strokeWidth={1.5} />
                  Add candidate to pipeline
                </h3>
              </div>
              <button
                onClick={() => setShowNewAppModal(false)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 rounded-lg hover:bg-[var(--bg-surface-elevated)] shrink-0"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleCreateNewApplication} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-[var(--text-secondary)] font-medium mb-1">Select Candidate</label>
                <select
                  value={newAppForm.candidateId}
                  onChange={(e) => setNewAppForm({ ...newAppForm, candidateId: e.target.value })}
                  required
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-blue-500"
                >
                  {candidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.firstName} {c.lastName} ({c.email})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[var(--text-secondary)] font-medium mb-1">Target Job Position</label>
                <select
                  value={newAppForm.jobId}
                  onChange={(e) => setNewAppForm({ ...newAppForm, jobId: e.target.value })}
                  required
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-blue-500"
                >
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title} — {j.department} ({j.level})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[var(--text-secondary)] font-medium mb-1">Application Notes</label>
                <textarea
                  value={newAppForm.notes}
                  onChange={(e) => setNewAppForm({ ...newAppForm, notes: e.target.value })}
                  rows={3}
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-blue-500 resize-none"
                  placeholder="Notes about candidate sourcing, referral, or initial screening..."
                />
              </div>

              <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewAppModal(false)}
                  className="px-3.5 py-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white font-medium transition-colors"
                >
                  Create application
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: Offer Generator & Compensation Benchmark Modal */}
      {offerTarget && (
        <OfferGeneratorModal
          isOpen={true}
          onClose={() => setOfferTarget(null)}
          candidateId={offerTarget.candidateId}
          candidateName={offerTarget.candidateName}
          jobId={offerTarget.jobId}
          applicationId={offerTarget.applicationId}
          onOfferExtended={() => {
            loadPipelineData();
            setFeedbackMsg({
              type: 'success',
              text: 'Formal offer extended successfully! Candidate moved to Offered stage.',
            });
          }}
        />
      )}

      {/* MODAL 5: Candidate Communication & Calendar Modal */}
      {communicationTarget && (
        <CandidateCommunicationModal
          isOpen={true}
          onClose={() => setCommunicationTarget(null)}
          candidate={communicationTarget.candidate}
          job={communicationTarget.job}
          applicationId={communicationTarget.applicationId}
          interviewId={communicationTarget.interviewId}
          initialTemplate={communicationTarget.initialTemplate}
          initialContext={communicationTarget.initialContext}
          onDispatched={() => {
            setFeedbackMsg({
              type: 'success',
              text: `Communication successfully dispatched to ${communicationTarget.candidate.firstName} ${communicationTarget.candidate.lastName}!`,
            });
          }}
        />
      )}
    </div>
  );
}

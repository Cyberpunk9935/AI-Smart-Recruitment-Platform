'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  Users,
  Briefcase,
  SlidersHorizontal,
  CalendarCheck,
  TrendingUp,
  ArrowRight,
  Clock,
  AlertCircle,
  Video,
  Plus,
  Target,
  Award,
  CalendarPlus,
  X,
  BarChart2,
  CheckCircle2,
  ChevronRight,
} from 'lucide-react';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import ScheduleFromAssessmentModal, {
  EligibleAssessmentItem,
} from '@/components/ScheduleFromAssessmentModal';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { DashboardSummary } from '@/types';
import { CountUpNumber, GlassSkeleton } from '@/components/ui/MotionPrimitives';

const FUNNEL_STAGES = [
  { label: 'Applied', key: 'APPLIED', tone: 'text-[var(--text-primary)]' },
  { label: 'Screening', key: 'SCREENING', tone: 'text-[var(--text-primary)]' },
  { label: 'Shortlisted', key: 'SHORTLISTED', tone: 'text-[var(--accent-text)]' },
  { label: 'Interviewing', key: 'INTERVIEWING', tone: 'text-[var(--accent-text)]' },
  { label: 'Offered', key: 'OFFERED', tone: 'text-[var(--success-text)]' },
  { label: 'Hired', key: 'HIRED', tone: 'text-[var(--success-text)]' },
  { label: 'Rejected', key: 'REJECTED', tone: 'text-[var(--text-muted)]' },
];

export default function RecruiterDashboardPage() {
  const { user: _user } = useAuth();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [eligibleAssessments, setEligibleAssessments] = useState<EligibleAssessmentItem[]>([]);
  const [scheduleTarget, setScheduleTarget] = useState<EligibleAssessmentItem | null>(null);
  const [inspectTarget, setInspectTarget] = useState<EligibleAssessmentItem | null>(null);
  const [selectedStage, setSelectedStage] = useState<string>('ALL');
  const [scheduleToast, setScheduleToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDashboardData = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const [res, assessRes] = await Promise.all([
        api.getDashboardSummary(),
        api.get('/assessments?status=COMPLETED').catch(() => ({ data: { data: [] } })),
      ]);
      setData(res);
      const assessList: EligibleAssessmentItem[] = Array.isArray(assessRes.data?.data)
        ? assessRes.data.data
        : [];
      setEligibleAssessments(
        assessList.filter((a) => typeof a.scorePercentage === 'number' && a.scorePercentage >= 60)
      );
      setError(null);
    } catch (err: any) {
      console.error('Failed to load recruiter dashboard:', err);
      if (!silent) {
        setError(err.message || 'Failed to connect to backend server');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Auto-refresh when backend Socket.IO emits workspace updates
  useEffect(() => {
    const onMetricsUpdate = () => {
      fetchDashboardData(true);
    };
    window.addEventListener('workspace-metrics-update', onMetricsUpdate);
    return () => window.removeEventListener('workspace-metrics-update', onMetricsUpdate);
  }, [fetchDashboardData]);

  // Close dossier drawer on Escape
  useEffect(() => {
    if (!inspectTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setInspectTarget(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspectTarget]);

  const metrics = data?.metrics || {
    totalCandidates: 0,
    totalJobs: 0,
    activeJobs: 0,
    totalApplications: 0,
    totalInterviews: 0,
    screenedCandidates: 0,
    avgScore: 0,
    avgMatchRate: 0,
  };

  const pipeline = data?.pipeline?.applications || {};

  const filteredApplications = useMemo(() => {
    const apps = data?.recentApplications || [];
    if (selectedStage === 'ALL') return apps;
    return apps.filter((app) => (app.status || '').toUpperCase() === selectedStage);
  }, [data?.recentApplications, selectedStage]);

  return (
    <ProtectedRoute allowedRoles={['RECRUITER', 'HR', 'HIRING_MANAGER', 'ADMIN']}>
      <AppShell>
        <div className="space-y-6 pb-12">
          {/* Header & Primary Actions */}
          <div className="glass-welcome flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-xl">
            <div>
              <span className="inline-block text-xs font-medium text-[var(--accent-text)] mb-1">
                Recruiter console
              </span>
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                Recruitment overview
              </h1>
              <p className="text-sm text-[var(--text-secondary)] mt-1">
                Pipeline stage distribution, assessment qualification, and interview scheduling.
              </p>
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <Link
                href="/jobs?action=create"
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:border-[var(--accent-border)] text-[var(--text-primary)] text-xs font-medium border border-[var(--border-subtle)] transition-colors"
              >
                <Plus className="w-3.5 h-3.5 text-[var(--text-secondary)]" strokeWidth={1.5} />
                Post job
              </Link>
              <Link
                href="/candidates?action=add"
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:border-[var(--accent-border)] text-[var(--text-primary)] text-xs font-medium border border-[var(--border-subtle)] transition-colors"
              >
                <Plus className="w-3.5 h-3.5 text-[var(--text-secondary)]" strokeWidth={1.5} />
                Add candidate
              </Link>
              <Link
                href="/screening"
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white text-xs font-medium transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.5} />
                Screen candidates
              </Link>
            </div>
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-[var(--error-bg)] border border-[var(--error-border)] text-[var(--error-text)] text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
              <span>{error}</span>
            </div>
          )}

          {/* KPI Metric Cards */}
          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <GlassSkeleton key={i} className="h-[104px]" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              <div className="glass-panel p-4 rounded-xl">
                <div className="flex items-center justify-between text-[var(--text-muted)] mb-2">
                  <span className="text-xs font-medium">Candidates</span>
                  <Users className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                </div>
                <p className="text-2xl font-semibold font-mono tabular-nums text-[var(--text-primary)]">
                  <CountUpNumber value={metrics.totalCandidates} />
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-1">Active talent pool</p>
              </div>

              <div className="glass-panel p-4 rounded-xl">
                <div className="flex items-center justify-between text-[var(--text-muted)] mb-2">
                  <span className="text-xs font-medium">Active jobs</span>
                  <Briefcase className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                </div>
                <p className="text-2xl font-semibold font-mono tabular-nums text-[var(--text-primary)]">
                  <CountUpNumber value={metrics.activeJobs} />
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-1">{metrics.totalJobs} total postings</p>
              </div>

              <div className="glass-panel p-4 rounded-xl">
                <div className="flex items-center justify-between text-[var(--text-muted)] mb-2">
                  <span className="text-xs font-medium">Applications</span>
                  <Target className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                </div>
                <p className="text-2xl font-semibold font-mono tabular-nums text-[var(--text-primary)]">
                  <CountUpNumber value={metrics.totalApplications} />
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-1">Past 365 days</p>
              </div>

              <div className="glass-panel p-4 rounded-xl">
                <div className="flex items-center justify-between text-[var(--text-muted)] mb-2">
                  <span className="text-xs font-medium">Interviews</span>
                  <CalendarCheck className="w-4 h-4 text-[var(--success-text)]" strokeWidth={1.5} />
                </div>
                <p className="text-2xl font-semibold font-mono tabular-nums text-[var(--text-primary)]">
                  <CountUpNumber value={metrics.totalInterviews} />
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-1">Scheduled / held</p>
              </div>

              <div className="glass-panel p-4 rounded-xl">
                <div className="flex items-center justify-between text-[var(--text-muted)] mb-2">
                  <span className="text-xs font-medium">Match rate</span>
                  <BarChart2 className="w-4 h-4 text-[var(--accent-text)]" strokeWidth={1.5} />
                </div>
                <p className="text-2xl font-semibold font-mono tabular-nums text-[var(--accent-text)]">
                  <CountUpNumber value={metrics.avgMatchRate} suffix="%" />
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-1">Avg candidate fit</p>
              </div>

              <div className="glass-panel p-4 rounded-xl">
                <div className="flex items-center justify-between text-[var(--text-muted)] mb-2">
                  <span className="text-xs font-medium">Avg score</span>
                  <TrendingUp className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                </div>
                <p className="text-2xl font-semibold font-mono tabular-nums text-[var(--text-primary)]">
                  <CountUpNumber value={metrics.avgScore} suffix="/100" />
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-1">Screening quality</p>
              </div>
            </div>
          )}

          {/* Interactive Application Funnel Stages (Click to cross-filter Recent Applications) */}
          <div className="glass-panel p-6 rounded-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-medium text-[var(--text-primary)]">
                  Application status breakdown
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Click a stage to filter recent applications below ({metrics.totalApplications} past 365 days
                  {typeof data?.funnel?.screened === 'number'
                    ? ` · ${data.funnel.screened} screened`
                    : ''}
                  )
                </p>
              </div>
              <div className="flex items-center gap-3">
                {selectedStage !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => setSelectedStage('ALL')}
                    className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-md bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]"
                  >
                    <X className="w-3 h-3" />
                    Clear stage filter
                  </button>
                )}
                <Link
                  href="/candidates"
                  className="text-xs text-[var(--accent-text)] hover:underline flex items-center gap-1 transition-colors"
                >
                  View all candidates <ArrowRight className="w-3 h-3" strokeWidth={1.5} />
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              {FUNNEL_STAGES.map((stage) => {
                const count = pipeline[stage.key] || 0;
                const isSelected = selectedStage === stage.key;
                return (
                  <button
                    key={stage.key}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() =>
                      setSelectedStage((prev) => (prev === stage.key ? 'ALL' : stage.key))
                    }
                    className={`p-3.5 rounded-lg border flex flex-col items-center justify-center text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-bg)] ${
                      isSelected
                        ? 'bg-[var(--accent-soft)] border-[var(--accent-border)]'
                        : 'bg-[var(--bg-surface-elevated)] border-[var(--border-subtle)] hover:border-[var(--accent-border)]'
                    }`}
                  >
                    <span className={`text-2xl font-semibold font-mono tabular-nums tracking-tight ${stage.tone}`}>
                      {count}
                    </span>
                    <span className="text-xs font-medium text-[var(--text-secondary)] mt-1">
                      {stage.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {scheduleToast && (
            <div className="p-3.5 rounded-xl bg-[var(--success-bg)] border border-[var(--success-border)] text-[var(--success-text)] text-xs flex items-center gap-2">
              <CalendarCheck className="w-4 h-4 shrink-0" />
              <span>{scheduleToast}</span>
            </div>
          )}

          {/* Eligible Pre-Interview Assessment Candidates with Slide-Over Dossier */}
          {eligibleAssessments.length > 0 && (
            <div className="glass-panel p-6 rounded-xl space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-medium text-[var(--text-primary)] flex items-center gap-2">
                    <Award className="w-4 h-4 text-[var(--success-text)]" />
                    Eligible for Interview (Score &ge; 60%)
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Inspect an assessment dossier or assign an interviewer for the assessed role.
                  </p>
                </div>
                <Link
                  href="/assessments"
                  className="text-xs text-[var(--accent-text)] hover:underline shrink-0"
                >
                  All assessments
                </Link>
              </div>

              <div className="divide-y divide-[var(--border-subtle)] text-xs">
                {eligibleAssessments.slice(0, 6).map((item) => {
                  const pct = Math.round(item.scorePercentage ?? 0);
                  return (
                    <div
                      key={item.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => setInspectTarget(item)}
                        className="min-w-0 flex-1 text-left group flex items-center justify-between gap-3 pr-2"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-sm text-[var(--text-primary)] group-hover:text-[var(--accent-text)] transition-colors">
                              {item.candidate
                                ? `${item.candidate.firstName} ${item.candidate.lastName}`
                                : 'Candidate'}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[var(--success-bg)] text-[var(--success-text)] border border-[var(--success-border)] font-mono text-[10px]">
                              {pct}% ({item.correctCount ?? 0}/{item.totalQuestions})
                            </span>
                          </div>
                          <p className="text-[var(--text-muted)] mt-0.5 truncate">
                            Assessed role: <span className="text-[var(--text-secondary)] font-medium">{item.job?.title || item.title}</span>
                          </p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] shrink-0 hidden sm:block" />
                      </button>

                      <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
                        <button
                          type="button"
                          onClick={() => setInspectTarget(item)}
                          className="px-3 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:border-[var(--accent-border)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-medium"
                        >
                          Inspect
                        </button>
                        <button
                          type="button"
                          onClick={() => setScheduleTarget(item)}
                          className="px-3.5 py-1.5 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white font-medium inline-flex items-center gap-1.5"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
                          Schedule Interview
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Grid: Recent Applications & Upcoming Interviews */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-panel p-6 rounded-xl flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-medium text-[var(--text-primary)] flex items-center gap-2">
                    <Users className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                    Recent applications
                    {selectedStage !== 'ALL' && (
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]">
                        {selectedStage}
                      </span>
                    )}
                  </h2>
                </div>
                <Link href="/candidates" className="text-xs text-[var(--accent-text)] hover:underline transition-colors">
                  Manage
                </Link>
              </div>

              {filteredApplications.length > 0 ? (
                <div className="divide-y divide-[var(--border-subtle)] flex-1">
                  {filteredApplications.map((app) => (
                    <div key={app.id} className="py-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {app.candidate?.firstName} {app.candidate?.lastName}
                        </p>
                        <p className="text-xs text-[var(--text-muted)] truncate">
                          Applied for <span className="text-[var(--text-secondary)]">{app.job?.title}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                          {app.status}
                        </span>
                        <Link
                          href={`/screening?applicationId=${encodeURIComponent(app.id)}&candidateId=${encodeURIComponent(app.candidateId || app.candidate?.id || '')}&jobId=${encodeURIComponent(app.jobId || app.job?.id || '')}`}
                          className="p-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:border-[var(--accent-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)] transition-colors"
                          title="Review screening"
                          aria-label="Review screening"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-[var(--text-muted)] text-xs gap-2">
                  <Users className="w-7 h-7 text-[var(--text-muted)]" strokeWidth={1.5} />
                  <span>
                    {selectedStage !== 'ALL'
                      ? `No recent applications in ${selectedStage} stage.`
                      : 'No applications submitted yet.'}
                  </span>
                  {selectedStage !== 'ALL' && (
                    <button
                      type="button"
                      onClick={() => setSelectedStage('ALL')}
                      className="text-[var(--accent-text)] hover:underline font-medium"
                    >
                      Show all stages
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="glass-panel p-6 rounded-xl flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-medium text-[var(--text-primary)] flex items-center gap-2">
                  <CalendarCheck className="w-4 h-4 text-[var(--success-text)]" strokeWidth={1.5} />
                  Upcoming interviews
                </h2>
                <Link href="/interviews?action=schedule" className="text-xs text-[var(--accent-text)] hover:underline transition-colors">
                  Schedule
                </Link>
              </div>

              {data?.upcomingInterviews && data.upcomingInterviews.length > 0 ? (
                <div className="divide-y divide-[var(--border-subtle)] flex-1">
                  {data.upcomingInterviews.map((interview) => (
                    <div key={interview.id} className="py-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {interview.candidate?.firstName} {interview.candidate?.lastName}
                        </p>
                        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] mt-0.5">
                          <span className="text-[var(--accent-text)] font-medium">{interview.type}</span>
                          <span>·</span>
                          <span className="flex items-center gap-1 font-mono tabular-nums">
                            <Clock className="w-3 h-3 text-[var(--text-muted)]" strokeWidth={1.5} />
                            {new Date(interview.scheduledDate).toLocaleDateString()} at{' '}
                            {new Date(interview.scheduledDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>
                      {interview.meetingLink && (
                        <a
                          href={interview.meetingLink}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--success-bg)] border border-[var(--success-border)] text-[var(--success-text)] text-xs font-medium transition-colors shrink-0"
                        >
                          <Video className="w-3 h-3" strokeWidth={1.5} />
                          Join
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-[var(--text-muted)] text-xs">
                  <CalendarCheck className="w-7 h-7 text-[var(--text-muted)] mb-2" strokeWidth={1.5} />
                  No upcoming interviews scheduled.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Slide-Over Assessment Dossier Drawer */}
        <AnimatePresence>
          {inspectTarget && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={() => setInspectTarget(null)}
              className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm flex justify-end"
            >
              <motion.aside
                role="dialog"
                aria-modal="true"
                aria-label="Candidate assessment dossier"
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md h-full bg-[var(--bg-surface)] border-l border-[var(--border-subtle)] p-6 flex flex-col justify-between overflow-y-auto shadow-2xl"
              >
                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
                    <div>
                      <span className="text-[11px] font-mono text-[var(--success-text)] flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Assessment Qualified (&ge;60%)
                      </span>
                      <h3 className="text-lg font-semibold text-[var(--text-primary)] mt-1">
                        {inspectTarget.candidate
                          ? `${inspectTarget.candidate.firstName} ${inspectTarget.candidate.lastName}`
                          : 'Candidate'}
                      </h3>
                      <p className="text-xs text-[var(--text-muted)]">
                        {inspectTarget.candidate?.email}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInspectTarget(null)}
                      aria-label="Close dossier"
                      className="p-1.5 rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Visual Score & 60% Qualification Threshold Meter */}
                  <div className="p-4 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[var(--text-secondary)] font-medium">Auto-score</span>
                      <span className="font-mono font-semibold text-[var(--success-text)]">
                        {Math.round(inspectTarget.scorePercentage ?? 0)}% ({inspectTarget.correctCount ?? 0}/{inspectTarget.totalQuestions})
                      </span>
                    </div>
                    <div className="relative h-2.5 w-full rounded-full bg-[var(--bg-input)] border border-[var(--border-subtle)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--success-text)]"
                        style={{ width: `${Math.min(100, Math.max(0, inspectTarget.scorePercentage ?? 0))}%` }}
                      />
                      <div
                        aria-hidden="true"
                        className="absolute top-0 bottom-0 left-[60%] w-0.5 bg-[var(--text-primary)]"
                        title="60% qualification threshold"
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)]">
                      <span>0%</span>
                      <span>60% threshold</span>
                      <span>100%</span>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between py-2 border-b border-[var(--border-subtle)]">
                      <span className="text-[var(--text-muted)]">Assessed job role</span>
                      <span className="text-[var(--text-primary)] font-medium">
                        {inspectTarget.job?.title || inspectTarget.title}
                      </span>
                    </div>
                    <div className="flex justify-between py-2 border-b border-[var(--border-subtle)]">
                      <span className="text-[var(--text-muted)]">Status</span>
                      <span className="font-mono text-[var(--success-text)]">Eligible for Interview</span>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center gap-2.5">
                  <Link
                    href="/assessments"
                    className="flex-1 text-center px-3.5 py-2.5 rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-border)]"
                  >
                    View all results
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      const target = inspectTarget;
                      setInspectTarget(null);
                      setScheduleTarget(target);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white text-xs font-medium"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    Schedule Interview
                  </button>
                </div>
              </motion.aside>
            </motion.div>
          )}
        </AnimatePresence>

        <ScheduleFromAssessmentModal
          assessment={scheduleTarget}
          onClose={() => setScheduleTarget(null)}
          onScheduled={(msg) => {
            setScheduleToast(msg);
            setTimeout(() => setScheduleToast(null), 5000);
            fetchDashboardData();
          }}
        />
      </AppShell>
    </ProtectedRoute>
  );
}

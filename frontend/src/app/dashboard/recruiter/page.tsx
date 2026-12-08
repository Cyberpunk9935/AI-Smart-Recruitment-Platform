'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  Briefcase,
  Sparkles,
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
} from 'lucide-react';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import ScheduleFromAssessmentModal, {
  EligibleAssessmentItem,
} from '@/components/ScheduleFromAssessmentModal';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { DashboardSummary } from '@/types';
import { CountUpNumber, GlassSkeleton, SpotlightCard } from '@/components/ui/MotionPrimitives';

export default function RecruiterDashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [eligibleAssessments, setEligibleAssessments] = useState<EligibleAssessmentItem[]>([]);
  const [scheduleTarget, setScheduleTarget] = useState<EligibleAssessmentItem | null>(null);
  const [scheduleToast, setScheduleToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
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
      setError(err.message || 'Failed to connect to backend server');
    } finally {
      setLoading(false);
    }
  };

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

  return (
    <ProtectedRoute allowedRoles={['RECRUITER', 'HR', 'HIRING_MANAGER', 'ADMIN']}>
      <AppShell>
        <div className="space-y-8 pb-12">
          {/* Header & Quick Action Banner */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[var(--bg-surface)] p-6 rounded-xl border border-[var(--border-subtle)]">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]">
                  Recruiter console
                </span>
                <span className="text-xs text-[var(--text-muted)]">Active talent pipeline</span>
              </div>
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                Recruitment overview
              </h1>
              <p className="text-sm text-[var(--text-secondary)] mt-1">
                Candidate pipeline, resume match scoring, and interview scheduling.
              </p>
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <Link
                href="/jobs?action=create"
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] text-xs font-medium border border-[var(--border-subtle)] transition-colors"
              >
                <Plus className="w-3.5 h-3.5 text-[var(--text-secondary)]" strokeWidth={1.5} />
                Post job
              </Link>
              <Link
                href="/candidates?action=add"
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] text-xs font-medium border border-[var(--border-subtle)] transition-colors"
              >
                <Plus className="w-3.5 h-3.5 text-[var(--text-secondary)]" strokeWidth={1.5} />
                Add candidate
              </Link>
              <Link
                href="/screening"
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white text-xs font-medium transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" strokeWidth={1.5} />
                Screen candidates
              </Link>
            </div>
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-text)] text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
              <span>Note: {error}</span>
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
              <SpotlightCard className="bg-[var(--bg-surface)] p-4 rounded-xl border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-colors">
                <div className="flex items-center justify-between text-[var(--text-muted)] mb-2">
                  <span className="text-xs font-medium">Candidates</span>
                  <Users className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                </div>
                <p className="text-2xl font-semibold font-mono tabular-nums text-[var(--text-primary)]">
                  <CountUpNumber value={metrics.totalCandidates} />
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-1">All-time talent pool</p>
              </SpotlightCard>

              <SpotlightCard className="bg-[var(--bg-surface)] p-4 rounded-xl border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-colors">
                <div className="flex items-center justify-between text-[var(--text-muted)] mb-2">
                  <span className="text-xs font-medium">Active jobs</span>
                  <Briefcase className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                </div>
                <p className="text-2xl font-semibold font-mono tabular-nums text-[var(--text-primary)]">
                  <CountUpNumber value={metrics.activeJobs} />
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-1">{metrics.totalJobs} total postings</p>
              </SpotlightCard>

              <SpotlightCard className="bg-[var(--bg-surface)] p-4 rounded-xl border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-colors">
                <div className="flex items-center justify-between text-[var(--text-muted)] mb-2">
                  <span className="text-xs font-medium">Applications</span>
                  <Target className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                </div>
                <p className="text-2xl font-semibold font-mono tabular-nums text-[var(--text-primary)]">
                  <CountUpNumber value={metrics.totalApplications} />
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-1">Past 365 days</p>
              </SpotlightCard>

              <SpotlightCard className="bg-[var(--bg-surface)] p-4 rounded-xl border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-colors">
                <div className="flex items-center justify-between text-[var(--text-muted)] mb-2">
                  <span className="text-xs font-medium">Interviews</span>
                  <CalendarCheck className="w-4 h-4 text-[var(--success-text)]" strokeWidth={1.5} />
                </div>
                <p className="text-2xl font-semibold font-mono tabular-nums text-[var(--text-primary)]">
                  <CountUpNumber value={metrics.totalInterviews} />
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-1">Scheduled / held</p>
              </SpotlightCard>

              <SpotlightCard className="bg-[var(--bg-surface)] p-4 rounded-xl border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-colors">
                <div className="flex items-center justify-between text-[var(--text-muted)] mb-2">
                  <span className="text-xs font-medium">Match rate</span>
                  <Sparkles className="w-4 h-4 text-[var(--accent-text)]" strokeWidth={1.5} />
                </div>
                <p className="text-2xl font-semibold font-mono tabular-nums text-[var(--accent-text)]">
                  <CountUpNumber value={metrics.avgMatchRate} suffix="%" />
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-1">Avg candidate match</p>
              </SpotlightCard>

              <SpotlightCard className="bg-[var(--bg-surface)] p-4 rounded-xl border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-colors">
                <div className="flex items-center justify-between text-[var(--text-muted)] mb-2">
                  <span className="text-xs font-medium">Avg fit score</span>
                  <TrendingUp className="w-4 h-4 text-[var(--accent-text)]" strokeWidth={1.5} />
                </div>
                <p className="text-2xl font-semibold font-mono tabular-nums text-[var(--text-primary)]">
                  <CountUpNumber value={metrics.avgScore} suffix="/100" />
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-1">Screening quality</p>
              </SpotlightCard>
            </div>
          )}

          {/* Application Funnel Stages */}
          <div className="bg-[var(--bg-surface)] p-6 rounded-xl border border-[var(--border-subtle)]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-medium text-[var(--text-primary)]">Application status breakdown</h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Exclusive current stage across {metrics.totalApplications} applications (past 365 days)
                  {typeof data?.funnel?.screened === 'number'
                    ? ` · ${data.funnel.screened} screened across all stages`
                    : ''}
                </p>
              </div>
              <Link href="/candidates" className="text-xs text-[var(--accent-text)] hover:text-[var(--accent-text-hover)] flex items-center gap-1 transition-colors">
                View all candidates <ArrowRight className="w-3 h-3" strokeWidth={1.5} />
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              {[
                { label: 'Applied', key: 'APPLIED', tone: 'text-[var(--text-primary)]' },
                { label: 'Screening', key: 'SCREENING', tone: 'text-[var(--text-primary)]' },
                { label: 'Shortlisted', key: 'SHORTLISTED', tone: 'text-[var(--accent-text)]' },
                { label: 'Interviewing', key: 'INTERVIEWING', tone: 'text-[var(--accent-text)]' },
                { label: 'Offered', key: 'OFFERED', tone: 'text-[var(--success-text)]' },
                { label: 'Hired', key: 'HIRED', tone: 'text-[var(--success-text)]' },
                { label: 'Rejected', key: 'REJECTED', tone: 'text-[var(--text-muted)]' },
              ].map((stage) => {
                const count = pipeline[stage.key] || 0;
                return (
                  <div
                    key={stage.key}
                    className="p-3.5 rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] flex flex-col items-center justify-center text-center"
                  >
                    <span className={`text-2xl font-semibold font-mono tabular-nums tracking-tight ${stage.tone}`}>{count}</span>
                    <span className="text-xs font-medium text-[var(--text-secondary)] mt-1">
                      {stage.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {scheduleToast && (
            <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs flex items-center gap-2">
              <CalendarCheck className="w-4 h-4 shrink-0" />
              <span>{scheduleToast}</span>
            </div>
          )}

          {/* Eligible Pre-Interview Assessment Candidates Ready for Interviewer Assignment */}
          {eligibleAssessments.length > 0 && (
            <div className="glass-panel p-6 rounded-xl border border-emerald-500/30 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-medium text-[var(--text-primary)] flex items-center gap-2">
                    <Award className="w-4 h-4 text-[#4CC38A]" />
                    Eligible for Interview (Pre-Interview Assessments Passed)
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Candidates scoring &ge;60% on their job-role assessment — assign an Interviewer for their assessed role.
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
                {eligibleAssessments.slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-[var(--text-primary)]">
                          {item.candidate
                            ? `${item.candidate.firstName} ${item.candidate.lastName}`
                            : 'Candidate'}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 font-mono text-[10px]">
                          Eligible · {Math.round(item.scorePercentage ?? 0)}% ({item.correctCount ?? 0}/{item.totalQuestions})
                        </span>
                      </div>
                      <p className="text-[var(--text-muted)] mt-0.5 truncate">
                        Assessed Role: <strong className="text-[var(--text-secondary)]">{item.job?.title || item.title}</strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setScheduleTarget(item)}
                      className="px-3.5 py-2 rounded-lg bg-[#4CC38A] hover:bg-[#3DB37B] text-[#09120D] font-semibold inline-flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" strokeWidth={2} />
                      Schedule Interview
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Grid: Recent Applications & Upcoming Interviews */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[var(--bg-surface)] p-6 rounded-xl border border-[var(--border-subtle)] flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-medium text-[var(--text-primary)] flex items-center gap-2">
                  <Users className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                  Recent applications
                </h2>
                <Link href="/candidates" className="text-xs text-[var(--accent-text)] hover:text-[var(--accent-text-hover)] transition-colors">
                  Manage
                </Link>
              </div>

              {data?.recentApplications && data.recentApplications.length > 0 ? (
                <div className="divide-y divide-[var(--border-subtle)] flex-1">
                  {data.recentApplications.map((app) => (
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
                        <span className="text-[11px] px-2 py-0.5 rounded font-medium bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                          {app.status}
                        </span>
                        <Link
                          href={`/screening?applicationId=${encodeURIComponent(app.id)}&candidateId=${encodeURIComponent(app.candidateId || app.candidate?.id || '')}&jobId=${encodeURIComponent(app.jobId || app.job?.id || '')}`}
                          className="p-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)] transition-colors"
                          title="Run screening"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-[var(--accent-text)]" strokeWidth={1.5} />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-[var(--text-muted)] text-xs">
                  <Users className="w-7 h-7 text-[var(--text-muted)] mb-2" strokeWidth={1.5} />
                  No applications submitted yet.
                </div>
              )}
            </div>

            <div className="bg-[var(--bg-surface)] p-6 rounded-xl border border-[var(--border-subtle)] flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-medium text-[var(--text-primary)] flex items-center gap-2">
                  <CalendarCheck className="w-4 h-4 text-[var(--success-text)]" strokeWidth={1.5} />
                  Upcoming interviews
                </h2>
                <Link href="/interviews?action=schedule" className="text-xs text-[var(--accent-text)] hover:text-[var(--accent-text-hover)] transition-colors">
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
                          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--success-bg)] hover:bg-[var(--success-bg)] border border-[var(--success-border)] text-[var(--success-text)] text-xs font-medium transition-colors shrink-0"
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

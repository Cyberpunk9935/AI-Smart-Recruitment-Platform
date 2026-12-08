'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  Briefcase,
  TrendingUp,
  Building2,
  ShieldAlert,
  BarChart3,
  UserCheck,
  ArrowRight,
  AlertCircle,
  Sparkles,
  Award,
  CalendarCheck,
  CalendarPlus,
} from 'lucide-react';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import ScheduleFromAssessmentModal, {
  EligibleAssessmentItem,
} from '@/components/ScheduleFromAssessmentModal';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { CountUpNumber, GlassSkeleton, SpotlightCard } from '@/components/ui/MotionPrimitives';

export default function HrDashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [eligibleAssessments, setEligibleAssessments] = useState<EligibleAssessmentItem[]>([]);
  const [scheduleTarget, setScheduleTarget] = useState<EligibleAssessmentItem | null>(null);
  const [scheduleToast, setScheduleToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchHrOverview();
  }, []);

  const fetchHrOverview = async () => {
    try {
      setLoading(true);
      const [summary, assessRes] = await Promise.all([
        api.getDashboardSummary().catch(() => null),
        api.get('/assessments?status=COMPLETED').catch(() => ({ data: { data: [] } })),
      ]);
      setData(summary);
      const assessList: EligibleAssessmentItem[] = Array.isArray(assessRes.data?.data)
        ? assessRes.data.data
        : [];
      setEligibleAssessments(
        assessList.filter((a) => typeof a.scorePercentage === 'number' && a.scorePercentage >= 60)
      );
      setError(null);
    } catch (err: any) {
      console.error('Failed to load HR dashboard:', err);
      setError(err.message || 'Failed to load workforce analytics');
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
    avgScore: 0,
    avgMatchRate: 0,
  };

  return (
    <ProtectedRoute allowedRoles={['HR', 'HIRING_MANAGER', 'ADMIN']}>
      <AppShell>
        <div className="space-y-8 pb-12">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)]">
            <div>
              <span className="text-xs font-mono text-[var(--text-muted)]">
                HR operations &amp; compliance
              </span>
              <h1 className="text-2xl font-medium tracking-tight text-[var(--text-primary)] mt-1">
                HR workforce and recruitment overview
              </h1>
              <p className="text-sm text-[var(--text-secondary)] mt-1">
                Monitor headcount metrics, pipeline velocity, recruiter assignments, and compliance analytics.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Link
                href="/analytics"
                className="flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white text-xs font-medium transition-colors"
              >
                <BarChart3 className="w-4 h-4" strokeWidth={1.5} />
                Analytics report
              </Link>
            </div>
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[#E5C170] text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
              <span>{error}</span>
            </div>
          )}

          {/* Key Metrics */}
          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <GlassSkeleton key={i} className="h-[106px]" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <SpotlightCard className="glass-card p-5 rounded-xl">
                <div className="flex items-center justify-between text-[var(--text-secondary)] mb-2">
                  <span className="text-xs font-medium">Total talent pool</span>
                  <Users className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                </div>
                <p className="text-2xl font-medium font-mono tabular-nums text-[var(--text-primary)]">
                  <CountUpNumber value={metrics.totalCandidates} />
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-1">Registered candidates</p>
              </SpotlightCard>

              <SpotlightCard className="glass-card p-5 rounded-xl">
                <div className="flex items-center justify-between text-[var(--text-secondary)] mb-2">
                  <span className="text-xs font-medium">Active openings</span>
                  <Briefcase className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                </div>
                <p className="text-2xl font-medium font-mono tabular-nums text-[var(--text-primary)]">
                  <CountUpNumber value={metrics.activeJobs} />
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-1">{metrics.totalJobs} total jobs</p>
              </SpotlightCard>

              <SpotlightCard className="glass-card p-5 rounded-xl">
                <div className="flex items-center justify-between text-[var(--text-secondary)] mb-2">
                  <span className="text-xs font-medium">Screened quality</span>
                  <Sparkles className="w-4 h-4 text-[var(--accent-text)]" strokeWidth={1.5} />
                </div>
                <p className="text-2xl font-medium font-mono tabular-nums text-[var(--accent-text)]">
                  <CountUpNumber value={metrics.avgScore} suffix="/100" />
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-1">Average screening score</p>
              </SpotlightCard>

              <SpotlightCard className="glass-card p-5 rounded-xl">
                <div className="flex items-center justify-between text-[var(--text-secondary)] mb-2">
                  <span className="text-xs font-medium">Scheduled interviews</span>
                  <UserCheck className="w-4 h-4 text-[var(--success-text)]" strokeWidth={1.5} />
                </div>
                <p className="text-2xl font-medium font-mono tabular-nums text-[var(--success-text)]">
                  <CountUpNumber value={metrics.scheduledInterviews ?? 0} />
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-1">{metrics.totalApplications} applications in period</p>
              </SpotlightCard>
            </div>
          )}

          {scheduleToast && (
            <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs flex items-center gap-2">
              <CalendarCheck className="w-4 h-4 shrink-0" />
              <span>{scheduleToast}</span>
            </div>
          )}

          {/* Eligible Pre-Interview Assessment Candidates */}
          {eligibleAssessments.length > 0 && (
            <div className="glass-panel p-6 rounded-2xl border border-emerald-500/30 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-medium text-[var(--text-primary)] flex items-center gap-2">
                    <Award className="w-4 h-4 text-[#4CC38A]" />
                    Eligible for Interview (Pre-Interview Assessments Passed)
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Candidates who passed their pre-interview skill assessment (&ge;60%) — assign an Interviewer for their assessed job role.
                  </p>
                </div>
                <Link
                  href="/assessments"
                  className="text-xs text-[var(--accent-text)] hover:underline shrink-0"
                >
                  View assessments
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

          {/* Quick Links / Modules */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="glass-panel p-6 rounded-2xl space-y-3">
              <div className="w-9 h-9 rounded-lg bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] flex items-center justify-center border border-[var(--border-subtle)]">
                <Users className="w-4 h-4" strokeWidth={1.5} />
              </div>
              <h2 className="text-base font-medium text-[var(--text-primary)]">Recruiter team oversight</h2>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Manage recruiter allocations and review candidate assignment distribution across active recruiting personnel.
              </p>
              <Link href="/candidates" className="text-xs text-[var(--accent-text)] hover:underline font-medium flex items-center gap-1 pt-2">
                View candidate directory <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
              </Link>
            </div>

            <div className="glass-panel p-6 rounded-2xl space-y-3">
              <div className="w-9 h-9 rounded-lg bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] flex items-center justify-center border border-[var(--border-subtle)]">
                <BarChart3 className="w-4 h-4" strokeWidth={1.5} />
              </div>
              <h2 className="text-base font-medium text-[var(--text-primary)]">Workforce analytics and funnel</h2>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Inspect conversion rates through screening, interviewing, offer stage, and source channel efficiency.
              </p>
              <Link href="/analytics" className="text-xs text-[var(--accent-text)] hover:underline font-medium flex items-center gap-1 pt-2">
                Open analytics suite <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
              </Link>
            </div>

            <div className="glass-panel p-6 rounded-2xl border border-[var(--border-subtle)] space-y-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30">
                <Briefcase className="w-5 h-5" />
              </div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">Job Requisition Approvals</h2>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                Review and approve new department hiring requisitions, salary budget tiers, and role descriptions.
              </p>
              <Link href="/jobs" className="text-xs text-emerald-400 hover:text-emerald-300 font-medium flex items-center gap-1 pt-2">
                Manage Job Postings <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </div>

        <ScheduleFromAssessmentModal
          assessment={scheduleTarget}
          onClose={() => setScheduleTarget(null)}
          onScheduled={(msg) => {
            setScheduleToast(msg);
            setTimeout(() => setScheduleToast(null), 5000);
            fetchHrOverview();
          }}
        />
      </AppShell>
    </ProtectedRoute>
  );
}

'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CalendarCheck,
  Video,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileText,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { CountUpNumber, GlassSkeleton, SpotlightCard } from '@/components/ui/MotionPrimitives';

export default function InterviewerDashboardPage() {
  const { user } = useAuth();
  const [interviews, setInterviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAssignedInterviews();
  }, []);

  const fetchAssignedInterviews = async () => {
    try {
      setLoading(true);
      const res = await api.getInterviews().catch(() => []);
      setInterviews(Array.isArray(res) ? res : []);
      setError(null);
    } catch (err: any) {
      console.error('Failed to load interviewer schedule:', err);
      setError(err.message || 'Failed to load interviews');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ProtectedRoute allowedRoles={['INTERVIEWER', 'ADMIN']}>
      <AppShell>
        <div className="space-y-8 pb-12">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)]">
            <div>
              <span className="text-xs font-mono text-[var(--text-muted)]">
                Interviewer evaluation console
              </span>
              <h1 className="text-2xl font-medium tracking-tight text-[var(--text-primary)] mt-1">
                Assigned interview schedule and playbooks
              </h1>
              <p className="text-sm text-[var(--text-secondary)] mt-1">
                Review candidate briefs, interview playbooks, join calls, and submit structured rubric feedback.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Link
                href="/interviews"
                className="flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white text-xs font-medium transition-colors"
              >
                <CalendarCheck className="w-4 h-4" strokeWidth={1.5} />
                View all interviews
              </Link>
            </div>
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[#E5C170] text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
              <span>{error}</span>
            </div>
          )}

          {/* Quick Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <SpotlightCard className="glass-card p-5 rounded-xl">
              <div className="flex items-center justify-between text-[var(--text-secondary)] mb-2">
                <span className="text-xs font-medium">Assigned interviews</span>
                <CalendarCheck className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
              </div>
              <p className="text-2xl font-medium font-mono tabular-nums text-[var(--text-primary)]">
                <CountUpNumber value={interviews.length} />
              </p>
              <p className="text-[11px] text-[var(--text-muted)] mt-1">Total in queue</p>
            </SpotlightCard>

            <SpotlightCard className="glass-card p-5 rounded-xl">
              <div className="flex items-center justify-between text-[var(--text-secondary)] mb-2">
                <span className="text-xs font-medium">Feedback submitted</span>
                <CheckCircle2 className="w-4 h-4 text-[var(--success-text)]" strokeWidth={1.5} />
              </div>
              <p className="text-2xl font-medium font-mono tabular-nums text-[var(--success-text)]">
                <CountUpNumber value={interviews.filter((i) => i.feedbackScore).length} />
              </p>
              <p className="text-[11px] text-[var(--text-muted)] mt-1">Completed rubrics</p>
            </SpotlightCard>

            <SpotlightCard className="glass-card p-5 rounded-xl">
              <div className="flex items-center justify-between text-[var(--text-secondary)] mb-2">
                <span className="text-xs font-medium">Playbooks ready</span>
                <Sparkles className="w-4 h-4 text-[var(--accent-text)]" strokeWidth={1.5} />
              </div>
              <p className="text-2xl font-medium font-mono tabular-nums text-[var(--accent-text)]">
                <CountUpNumber value={100} suffix="%" />
              </p>
              <p className="text-[11px] text-[var(--text-muted)] mt-1">Targeted questions active</p>
            </SpotlightCard>
          </div>

          {/* Interviews Schedule */}
          <div className="glass-panel p-6 rounded-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-medium text-[var(--text-primary)] flex items-center gap-2">
                <CalendarCheck className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                Interview schedule and evaluation queue
              </h2>
            </div>

            {loading ? (
              <div className="space-y-3 py-2">
                <GlassSkeleton className="h-16" />
                <GlassSkeleton className="h-16" />
                <GlassSkeleton className="h-16" />
              </div>
            ) : interviews.length > 0 ? (
              <div className="divide-y divide-[var(--border-subtle)]">
                {interviews.map((int) => (
                  <div key={int.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-[var(--text-primary)]">
                          {int.candidate?.firstName} {int.candidate?.lastName}
                        </span>
                        <span className="text-[11px] font-mono text-[var(--accent-text)]">
                          {int.type}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Role: <span className="text-[var(--text-primary)]">{int.application?.job?.title || 'Open Requisition'}</span>
                      </p>
                      <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5 font-mono tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-[var(--text-muted)]" strokeWidth={1.5} />
                        {new Date(int.scheduledDate).toLocaleString()} ({int.duration || 45} mins)
                      </p>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      {int.meetingLink && (
                        <a
                          href={int.meetingLink}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[#2B2B2E] border border-[var(--border-subtle)] text-[var(--success-text)] text-xs font-medium transition-colors"
                        >
                          <Video className="w-3.5 h-3.5" strokeWidth={1.5} />
                          Join call
                        </a>
                      )}
                      <Link
                        href={`/interviews`}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-xs font-medium transition-colors"
                      >
                        <FileText className="w-3.5 h-3.5 text-blue-400" />
                        Submit Feedback
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-12 text-center text-[var(--text-muted)] text-xs">
                <CalendarCheck className="w-8 h-8 text-[var(--text-muted)] mx-auto mb-2" />
                No interviews currently assigned to your schedule.
              </div>
            )}
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}

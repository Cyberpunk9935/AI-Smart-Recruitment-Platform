'use client';

import React, { useEffect, useState } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { Job } from '@/types';
import { BrainCircuit, Building, CheckCircle2 } from 'lucide-react';

export default function CandidateRecommendationsPage() {
  const { user } = useAuth();
  const [rankedJobs, setRankedJobs] = useState<Array<{ job: Job; matchPct: number; matched: string[] }>>([]);
  const [appliedIds, setAppliedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    async function loadMatches() {
      try {
        setLoading(true);
        const [jobsRes, profile, appsRes] = await Promise.all([
          api.getJobs({ status: 'OPEN', limit: 50 }),
          api.getMyCandidateProfile().catch(() => null),
          api.getApplications({ limit: 50 }).catch(() => ({ applications: [] })),
        ]);
        const jobs: Job[] = Array.isArray(jobsRes) ? jobsRes : (jobsRes as any)?.jobs || [];
        const apps = Array.isArray(appsRes) ? appsRes : (appsRes as any)?.applications || [];
        setAppliedIds(new Set(apps.map((a: any) => a.jobId)));

        let candSkills: string[] = [];
        if (profile?.skills) {
          candSkills = Array.isArray(profile.skills)
            ? profile.skills
            : (() => {
                try {
                  return JSON.parse(profile.skills as any);
                } catch {
                  return [];
                }
              })();
        }
        const candSet = new Set(candSkills.map((s) => s.toLowerCase()));

        const scored = jobs
          .map((job) => {
            const reqSkills = job.skills || [];
            const matched = reqSkills.filter((s) => candSet.has(s.toLowerCase()));
            const matchPct =
              reqSkills.length > 0 && candSet.size > 0
                ? Math.round((matched.length / reqSkills.length) * 100)
                : 0;
            return { job, matchPct, matched };
          })
          .sort((a, b) => b.matchPct - a.matchPct);

        setRankedJobs(scored);
      } finally {
        setLoading(false);
      }
    }
    loadMatches();
  }, []);

  const handleApply = async (job: Job) => {
    if (!user?.candidateId) return;
    try {
      await api.createApplication({ candidateId: user.candidateId, jobId: job.id });
      setAppliedIds((prev) => new Set([...Array.from(prev), job.id]));
      setFeedback(`Applied to "${job.title}".`);
    } catch (err: any) {
      setFeedback(err.message || 'Unable to submit application');
    }
  };

  return (
    <ProtectedRoute allowedRoles={['CANDIDATE', 'ADMIN']}>
      <AppShell>
        <div className="space-y-6 pb-12 max-w-4xl mx-auto">
          <div className="flex items-center justify-between bg-[var(--bg-surface)] p-6 rounded-xl border border-[var(--border-subtle)]">
            <div>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]">
                Skill-matched openings
              </span>
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] mt-1.5">
                Recommended jobs for you
              </h1>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Ranked against published jobs based on your profile and parsed resume skills.
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
              <BrainCircuit className="w-5 h-5 text-[var(--accent-text)]" strokeWidth={1.5} />
            </div>
          </div>

          {feedback && (
            <div className="p-3 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-text)] text-xs">
              {feedback}
            </div>
          )}

          {loading ? (
            <p className="py-10 text-center text-xs text-[var(--text-muted)]">Computing skill matches...</p>
          ) : rankedJobs.length === 0 ? (
            <div className="bg-[var(--bg-surface)] p-10 rounded-xl border border-[var(--border-subtle)] text-center text-xs text-[var(--text-muted)]">
              No open jobs available for matching yet.
            </div>
          ) : (
            <div className="space-y-4 text-xs">
              {rankedJobs.map(({ job, matchPct, matched }) => {
                const isApplied = appliedIds.has(job.id);
                return (
                  <div
                    key={job.id}
                    className="bg-[var(--bg-surface)] p-6 rounded-xl border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <h2 className="text-sm font-semibold text-[var(--text-primary)]">{job.title}</h2>
                        <span className="text-[11px] font-mono tabular-nums px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)] font-medium">
                          {matchPct}% match
                        </span>
                      </div>
                      <p className="text-[var(--text-muted)] flex items-center gap-1.5">
                        <Building className="w-3.5 h-3.5 text-[var(--text-muted)]" strokeWidth={1.5} />
                        {job.company || 'AI Smart Recruitment'} · {job.department}
                      </p>
                      <p className="text-[var(--text-secondary)] bg-[var(--bg-chrome)] p-3 rounded-xl border border-[var(--border-subtle)]">
                        <span className="text-[var(--accent-text)] font-medium">Skill overlap:</span>{' '}
                        {matched.length > 0
                          ? `Matched on ${matched.join(', ')}`
                          : 'Add matching skills in My Profile or upload a resume to improve alignment.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isApplied}
                      onClick={() => handleApply(job)}
                      className={`px-5 py-2.5 rounded-lg font-medium transition-colors shrink-0 flex items-center gap-1.5 ${
                        isApplied
                          ? 'bg-[var(--success-bg)] text-[var(--success-text)] border border-[var(--success-border)]'
                          : 'bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white'
                      }`}
                    >
                      {isApplied ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" /> Applied
                        </>
                      ) : (
                        'Apply Now'
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}

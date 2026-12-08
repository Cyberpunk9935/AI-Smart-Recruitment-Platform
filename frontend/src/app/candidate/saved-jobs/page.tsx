'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { Job } from '@/types';
import { Bookmark, Building, MapPin, Trash2, CheckCircle2 } from 'lucide-react';

export default function CandidateSavedJobsPage() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [appliedIds, setAppliedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [savedList, appsRes] = await Promise.all([
        api.getMySavedJobs(),
        api.getApplications({ limit: 100 }).catch(() => ({ applications: [] })),
      ]);
      const apps = Array.isArray(appsRes) ? appsRes : (appsRes as any)?.applications || [];
      setJobs(Array.isArray(savedList) ? savedList : []);
      setAppliedIds(new Set(apps.map((a: any) => a.jobId)));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleApply = async (job: Job) => {
    if (!user?.candidateId) return;
    try {
      await api.createApplication({ candidateId: user.candidateId, jobId: job.id });
      setAppliedIds((prev) => new Set([...Array.from(prev), job.id]));
      setMsg(`Applied to "${job.title}".`);
    } catch (err: any) {
      setMsg(err.message || 'Unable to apply');
    }
  };

  const handleRemove = async (jobId: string) => {
    await api.toggleSavedJob(jobId);
    setJobs((prev) => prev.filter((j) => j.id !== jobId));
  };

  return (
    <ProtectedRoute allowedRoles={['CANDIDATE', 'ADMIN']}>
      <AppShell>
        <div className="space-y-6 pb-12 max-w-4xl mx-auto">
          <div className="flex items-center justify-between bg-gradient-to-r from-blue-950/40 via-slate-900/60 to-cyan-950/40 p-6 rounded-2xl border border-blue-900/30">
            <div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 uppercase font-semibold">
                Saved Positions
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] mt-1">Bookmarked Jobs</h1>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Review and apply to open positions you have saved.
              </p>
            </div>
          </div>

          {msg && (
            <div className="p-3 rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-200 text-xs">
              {msg}
            </div>
          )}

          {loading ? (
            <p className="py-10 text-center text-xs text-[var(--text-muted)]">Loading saved jobs...</p>
          ) : jobs.length === 0 ? (
            <div className="glass-panel p-10 rounded-2xl border border-[var(--border-subtle)] text-center text-xs text-[var(--text-muted)] space-y-2">
              <Bookmark className="w-8 h-8 text-slate-500 mx-auto" />
              <p>You have no saved jobs yet.</p>
              <Link href="/candidate/jobs" className="text-blue-400 hover:underline inline-block">
                Browse Open Jobs →
              </Link>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              {jobs.map((job) => {
                const isApplied = appliedIds.has(job.id);
                return (
                  <div
                    key={job.id}
                    className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)] flex items-center justify-between gap-4"
                  >
                    <div>
                      <h2 className="text-sm font-semibold text-[var(--text-primary)]">{job.title}</h2>
                      <p className="text-[var(--text-muted)] flex items-center gap-1.5 mt-0.5">
                        <Building className="w-3.5 h-3.5 text-blue-400" />
                        {job.company || 'AI Smart Recruitment'} •{' '}
                        <MapPin className="w-3.5 h-3.5 text-[var(--text-muted)]" /> {job.location}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        disabled={isApplied}
                        onClick={() => handleApply(job)}
                        className={`px-4 py-2 rounded-xl font-semibold transition-all flex items-center gap-1.5 ${
                          isApplied
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-blue-600 hover:bg-blue-500 text-white'
                        }`}
                      >
                        {isApplied ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" /> Applied
                          </>
                        ) : (
                          'Apply Now'
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemove(job.id)}
                        className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-colors"
                        title="Remove"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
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

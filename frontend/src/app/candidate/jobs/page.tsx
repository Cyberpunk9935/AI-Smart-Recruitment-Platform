'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { formatSalaryRange } from '@/lib/formatters';
import { Job } from '@/types';
import {
  ArrowLeft,
  Briefcase,
  Search,
  MapPin,
  Building,
  Bookmark,
  CheckCircle2,
  Eye,
  X,
  AlertCircle,
} from 'lucide-react';

export default function CandidateJobsPage() {
  return (
    <ProtectedRoute allowedRoles={['CANDIDATE', 'ADMIN']}>
      <AppShell>
        <Suspense
          fallback={
            <p className="py-12 text-center text-xs text-[var(--text-muted)]">
              Loading published jobs...
            </p>
          }
        >
          <CandidateJobsContent />
        </Suspense>
      </AppShell>
    </ProtectedRoute>
  );
}

function CandidateJobsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedJobId = searchParams.get('jobId');
  const rawReturnTo = searchParams.get('returnTo');
  const safeReturnTo =
    rawReturnTo && rawReturnTo.startsWith('/candidate/career-explorer')
      ? rawReturnTo
      : null;
  const { user } = useAuth();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [appliedJobIds, setAppliedJobIds] = useState<Set<string>>(new Set());
  const [savedJobIds, setSavedJobIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [jobsRes, appsRes, savedRes] = await Promise.all([
        api.getJobs({ status: 'OPEN', limit: 100 }),
        api.getApplications({ limit: 100 }).catch(() => ({ applications: [] })),
        api.getMySavedJobs().catch(() => []),
      ]);
      const jobList = Array.isArray(jobsRes) ? jobsRes : (jobsRes as any)?.jobs || [];
      const appList = Array.isArray(appsRes) ? appsRes : (appsRes as any)?.applications || [];
      const savedList = Array.isArray(savedRes) ? savedRes : [];

      setJobs(jobList);
      setAppliedJobIds(new Set(appList.map((a: any) => a.jobId)));
      setSavedJobIds(new Set(savedList.map((j: any) => j.id)));

      if (requestedJobId) {
        const match = jobList.find((j: Job) => j.id === requestedJobId);
        if (match) {
          setSelectedJob(match);
        }
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Failed to load published jobs' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleApply = async (job: Job) => {
    if (!user?.candidateId) {
      setMessage({
        type: 'error',
        text: 'Your Candidate profile is still provisioning. Please refresh or update your profile first.',
      });
      return;
    }
    try {
      setApplyingId(job.id);
      await api.createApplication({
        candidateId: user.candidateId,
        jobId: job.id,
      });
      setAppliedJobIds((prev) => new Set([...Array.from(prev), job.id]));
      setMessage({ type: 'success', text: `Successfully applied to "${job.title}".` });
      setTimeout(() => setMessage(null), 4500);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Unable to submit application.' });
    } finally {
      setApplyingId(null);
    }
  };

  const handleToggleSave = async (jobId: string) => {
    try {
      const res = await api.toggleSavedJob(jobId);
      setSavedJobIds(new Set(res.savedJobIds));
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Failed to update saved job' });
    }
  };

  const filtered = jobs.filter((job) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      job.title.toLowerCase().includes(q) ||
      (job.company || '').toLowerCase().includes(q) ||
      job.department.toLowerCase().includes(q) ||
      (job.location || '').toLowerCase().includes(q) ||
      (job.skills || []).some((s) => s.toLowerCase().includes(q))
    );
  });

  return (
    <>
        <div className="space-y-6 pb-12">
          {safeReturnTo && (
            <div>
              <Link
                href={safeReturnTo}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-text)] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Career Explorer
              </Link>
            </div>
          )}
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-gradient-to-r from-blue-950/40 via-slate-900/60 to-cyan-950/40 p-6 rounded-2xl border border-blue-900/30">
            <div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 uppercase font-semibold">
                Live Job Board
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] mt-1">
                Browse Published Openings
              </h1>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Explore {jobs.length} published job positions and apply directly with one click.
              </p>
            </div>
            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search title, skills, department..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-xl pl-10 pr-4 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {message && (
            <div
              className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
                message.type === 'success'
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                  : 'bg-red-500/15 border-red-500/30 text-red-300'
              }`}
            >
              {message.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{message.text}</span>
            </div>
          )}

          {loading ? (
            <p className="py-12 text-center text-xs text-[var(--text-muted)]">Loading published jobs...</p>
          ) : filtered.length === 0 ? (
            <div className="glass-panel p-12 rounded-2xl border border-[var(--border-subtle)] text-center text-xs text-[var(--text-muted)]">
              <Briefcase className="w-10 h-10 text-slate-500 mx-auto mb-2" />
              No open jobs match your search right now.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {filtered.map((job) => {
                const isApplied = appliedJobIds.has(job.id);
                const isSaved = savedJobIds.has(job.id);
                return (
                  <div
                    key={job.id}
                    className="glass-panel p-6 rounded-2xl border border-[var(--border-subtle)] space-y-4 flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h2 className="text-sm font-semibold text-[var(--text-primary)]">{job.title}</h2>
                          <p className="text-[var(--text-muted)] flex flex-wrap items-center gap-1.5 mt-0.5">
                            <Building className="w-3.5 h-3.5 text-blue-400" />
                            <span>{job.company || 'AI Smart Recruitment'}</span>
                            <span>•</span>
                            <MapPin className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                            <span>{job.location}</span>
                          </p>
                        </div>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 shrink-0">
                          {job.department}
                        </span>
                      </div>

                      <p className="text-[var(--text-secondary)] line-clamp-2 leading-relaxed">{job.description}</p>

                      <p className="text-[var(--text-primary)] font-medium">
                        {formatSalaryRange(
                          job.salary_min,
                          job.salary_max,
                          job.currency,
                          'Competitive Compensation'
                        )}{' '}
                        • {job.workMode || 'REMOTE'}
                      </p>

                      <div className="flex flex-wrap gap-1.5">
                        {(job.skills || []).slice(0, 6).map((tag, i) => (
                          <span
                            key={i}
                            className="text-[10px] px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] font-mono"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleToggleSave(job.id)}
                          className={`transition-colors flex items-center gap-1 ${
                            isSaved ? 'text-amber-300 font-medium' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          <Bookmark className="w-4 h-4" />
                          {isSaved ? 'Saved' : 'Save'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedJob(job)}
                          className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1"
                        >
                          <Eye className="w-4 h-4" />
                          Details
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleApply(job)}
                        disabled={isApplied || applyingId === job.id}
                        className={`px-4 py-2 rounded-lg font-medium transition-colors flex items-center gap-1.5 ${
                          isApplied
                            ? 'bg-[var(--success-bg)] text-[var(--success-text)] border border-[var(--success-border)] cursor-default'
                            : 'bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white'
                        }`}
                      >
                        {isApplied ? (
                          <>
                            <CheckCircle2 className="w-4 h-4" /> Applied
                          </>
                        ) : applyingId === job.id ? (
                          'Submitting...'
                        ) : (
                          'Apply Now'
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {selectedJob && (
          <div
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setSelectedJob(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl max-h-[88vh] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl flex flex-col overflow-hidden text-xs"
            >
              <div className="px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-between gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (safeReturnTo) {
                      router.push(safeReturnTo);
                    } else {
                      setSelectedJob(null);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>{safeReturnTo ? 'Back to Career Explorer' : 'Back'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedJob(null)}
                  aria-label="Close job details"
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>
              <div className="p-6 overflow-y-auto flex-1 space-y-4">
                <h2 className="text-xl font-semibold text-[var(--text-primary)]">{selectedJob.title}</h2>
                <p className="text-[var(--text-muted)]">
                  {selectedJob.company || 'AI Smart Recruitment'} · {selectedJob.department} · {selectedJob.location}
                </p>
                <p className="text-[var(--text-primary)] leading-relaxed">{selectedJob.description}</p>
                {selectedJob.responsibilities && (
                  <div>
                    <h4 className="font-medium text-[var(--text-primary)] mb-1">Responsibilities</h4>
                    <p className="text-[var(--text-secondary)] whitespace-pre-line">{selectedJob.responsibilities}</p>
                  </div>
                )}
                {selectedJob.requirements?.length > 0 && (
                  <div>
                    <h4 className="font-medium text-[var(--text-primary)] mb-1">Requirements</h4>
                    <ul className="list-disc pl-5 space-y-1 text-[var(--text-secondary)]">
                      {selectedJob.requirements.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              <div className="px-5 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-between gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (safeReturnTo) {
                      router.push(safeReturnTo);
                    } else {
                      setSelectedJob(null);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-medium transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                  {safeReturnTo ? 'Back to Career Explorer' : 'Back to jobs'}
                </button>
                <button
                  type="button"
                  onClick={() => handleApply(selectedJob)}
                  disabled={appliedJobIds.has(selectedJob.id) || applyingId === selectedJob.id}
                  className={`px-4 py-2 rounded-lg font-medium transition-colors flex items-center gap-1.5 ${
                    appliedJobIds.has(selectedJob.id)
                      ? 'bg-[var(--success-bg)] text-[var(--success-text)] border border-[var(--success-border)] cursor-default'
                      : 'bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white'
                  }`}
                >
                  {appliedJobIds.has(selectedJob.id) ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" /> Applied
                    </>
                  ) : applyingId === selectedJob.id ? (
                    'Submitting...'
                  ) : (
                    'Apply Now'
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
    </>
  );
}

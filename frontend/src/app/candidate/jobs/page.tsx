'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { formatSalaryRange } from '@/lib/formatters';
import { CandidateAtsFitResult, Job } from '@/types';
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
  Sparkles,
  Copy,
  Check,
  Loader2,
  Target,
  TrendingUp,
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
  const [modalTab, setModalTab] = useState<'overview' | 'ats'>('overview');
  const [atsReport, setAtsReport] = useState<CandidateAtsFitResult | null>(null);
  const [atsLoading, setAtsLoading] = useState(false);
  const [atsError, setAtsError] = useState<string | null>(null);
  const [copiedBullet, setCopiedBullet] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const openJobModal = async (job: Job, tab: 'overview' | 'ats' = 'overview') => {
    setSelectedJob(job);
    setModalTab(tab);
    setAtsError(null);
    setCopiedBullet(false);
    if (atsReport?.job?.id !== job.id) {
      setAtsReport(null);
    }
    if (tab === 'ats') {
      await runAtsCheck(job.id);
    }
  };

  const runAtsCheck = async (jobId: string) => {
    try {
      setAtsLoading(true);
      setAtsError(null);
      const report = await api.getMyAtsFitCheck(jobId);
      setAtsReport(report);
    } catch (err: any) {
      setAtsError(err?.message || 'Unable to run ATS Fit Check.');
    } finally {
      setAtsLoading(false);
    }
  };

  const handleCopyBullet = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedBullet(true);
      setTimeout(() => setCopiedBullet(false), 2500);
    } catch {
      // Ignore clipboard permission errors
    }
  };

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
                          onClick={() => openJobModal(job, 'overview')}
                          className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1"
                        >
                          <Eye className="w-4 h-4" />
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => openJobModal(job, 'ats')}
                          className="text-indigo-300 hover:text-indigo-200 flex items-center gap-1 font-medium"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          ATS Fit Check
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
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalTab('overview')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      modalTab === 'overview'
                        ? 'bg-[var(--accent-bg)] text-white'
                        : 'bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
                    }`}
                  >
                    Job Overview
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModalTab('ats');
                      if (!atsReport || atsReport.job.id !== selectedJob.id) {
                        runAtsCheck(selectedJob.id);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                      modalTab === 'ats'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-indigo-500/15 text-indigo-300 hover:bg-indigo-500/25 border border-indigo-500/30'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    ATS Fit &amp; Resume Coach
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
              </div>
              <div className="p-6 overflow-y-auto flex-1 space-y-4">
                {modalTab === 'overview' ? (
                  <>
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
                  </>
                ) : atsLoading ? (
                  <div className="py-14 flex flex-col items-center justify-center gap-3 text-[var(--text-muted)]">
                    <Loader2 className="w-7 h-7 animate-spin text-indigo-400" />
                    <p>Comparing your profile, verified skills, and resume against {selectedJob.title}...</p>
                  </div>
                ) : atsError ? (
                  <div className="p-4 rounded-xl bg-red-500/15 border border-red-500/35 text-red-300 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{atsError}</span>
                  </div>
                ) : atsReport ? (
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <span className="text-[10px] font-mono uppercase text-indigo-300">
                          ATS Fit &amp; Resume Coach
                        </span>
                        <h3 className="text-base font-semibold text-[var(--text-primary)] mt-0.5">
                          {atsReport.verdictLabel}
                        </h3>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                          {atsReport.experienceAlignment.note}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <span className="text-[10px] text-[var(--text-muted)] block uppercase">ATS Fit</span>
                          <span
                            className={`text-2xl font-bold font-mono ${
                              atsReport.fitScore >= 75
                                ? 'text-emerald-400'
                                : atsReport.fitScore >= 55
                                  ? 'text-amber-300'
                                  : 'text-rose-300'
                            }`}
                          >
                            {atsReport.fitScore}%
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-3.5 rounded-xl bg-emerald-950/15 border border-emerald-500/25 space-y-2">
                        <p className="font-semibold text-emerald-300 flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Matched Skills ({atsReport.matchedRequiredSkills.length})
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {atsReport.matchedRequiredSkills.length > 0 ? (
                            atsReport.matchedRequiredSkills.map((sk) => (
                              <span
                                key={sk}
                                className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 text-[11px] font-mono"
                              >
                                {sk}
                              </span>
                            ))
                          ) : (
                            <span className="text-[11px] text-[var(--text-muted)]">No direct keyword overlap yet</span>
                          )}
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl bg-amber-950/15 border border-amber-500/25 space-y-2">
                        <p className="font-semibold text-amber-300 flex items-center gap-1.5">
                          <Target className="w-3.5 h-3.5" />
                          Missing Keywords ({atsReport.missingRequiredSkills.length})
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {atsReport.missingRequiredSkills.length > 0 ? (
                            atsReport.missingRequiredSkills.map((sk) => (
                              <span
                                key={sk}
                                className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/25 text-[11px] font-mono"
                              >
                                {sk}
                              </span>
                            ))
                          ) : (
                            <span className="text-[11px] text-emerald-300">All listed requirements covered!</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {atsReport.gapBridgingTips.length > 0 && (
                      <div className="p-3.5 rounded-xl bg-[var(--bg-chrome)] border border-[var(--border-subtle)] space-y-2">
                        <p className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                          <TrendingUp className="w-3.5 h-3.5 text-indigo-400" />
                          Tailoring Recommendations Before You Apply
                        </p>
                        <ul className="space-y-1.5">
                          {atsReport.gapBridgingTips.map((item, idx) => (
                            <li key={idx} className="text-[11px] text-[var(--text-secondary)] flex items-start gap-2">
                              <span
                                className={`px-1.5 py-0.2 rounded text-[10px] font-mono shrink-0 mt-0.5 ${
                                  item.priority === 'HIGH'
                                    ? 'bg-rose-500/15 text-rose-300 border border-rose-500/25'
                                    : 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/25'
                                }`}
                              >
                                {item.skill}
                              </span>
                              <span>{item.tip}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="p-3.5 rounded-xl bg-indigo-950/20 border border-indigo-500/30 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-indigo-300">
                          Suggested Resume Summary Bullet
                        </p>
                        <button
                          type="button"
                          onClick={() => handleCopyBullet(atsReport.suggestedSummaryBullet)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-500/35 text-[11px]"
                        >
                          {copiedBullet ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                          {copiedBullet ? 'Copied' : 'Copy Bullet'}
                        </button>
                      </div>
                      <p className="text-[11px] text-[var(--text-primary)] leading-relaxed bg-black/25 p-2.5 rounded-lg border border-white/10">
                        {atsReport.suggestedSummaryBullet}
                      </p>
                      <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] pt-1">
                        <span>{atsReport.educationAlignment.note}</span>
                        <Link href="/candidate/profile" className="text-[var(--accent-text)] hover:underline shrink-0 ml-2">
                          Update Profile
                        </Link>
                      </div>
                    </div>
                  </div>
                ) : null}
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

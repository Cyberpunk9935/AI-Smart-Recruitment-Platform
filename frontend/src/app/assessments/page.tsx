'use client';

import React, { useEffect, useState } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import ScheduleFromAssessmentModal, {
  EligibleAssessmentItem,
} from '@/components/ScheduleFromAssessmentModal';
import { api } from '@/lib/api';
import { Candidate, Job } from '@/types';
import {
  Code2,
  Send,
  Copy,
  Check,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Award,
  CalendarPlus,
  Clock,
} from 'lucide-react';

interface AssessmentRecord {
  id: string;
  candidateId?: string;
  jobId?: string;
  applicationId?: string | null;
  title: string;
  difficulty: string;
  durationMinutes: number;
  totalQuestions: number;
  status: string;
  scorePercentage?: number | null;
  correctCount?: number | null;
  expiresAt: string;
  completedAt?: string | null;
  proctoring?: {
    cameraGranted?: boolean;
    microphoneGranted?: boolean;
    fullscreenUsed?: boolean;
    tabSwitchCount?: number;
    fullscreenExitCount?: number;
  } | null;
  voiceResponsesCount?: number;
  codingResponsesCount?: number;
  candidate?: { id: string; firstName: string; lastName: string; email: string };
  job?: { id: string; title: string; department: string; level: string };
}

export default function SkillAssessmentsPage() {
  return (
    <ProtectedRoute allowedRoles={['HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN']}>
      <AppShell>
        <SkillAssessmentsContent />
      </AppShell>
    </ProtectedRoute>
  );
}

function SkillAssessmentsContent() {
  const [assessments, setAssessments] = useState<AssessmentRecord[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [assigning, setAssigning] = useState(false);

  const [candidateId, setCandidateId] = useState('');
  const [jobId, setJobId] = useState('');
  const [questionCount, setQuestionCount] = useState(18);
  const [durationMinutes, setDurationMinutes] = useState(60);

  const [lastCreatedLink, setLastCreatedLink] = useState<{
    url: string;
    token?: string;
    emailStatus?: string;
    candidateName?: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [scheduleTarget, setScheduleTarget] = useState<EligibleAssessmentItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [assessRes, candRes, jobRes] = await Promise.all([
        api.get('/assessments'),
        api.getCandidates(),
        api.getJobs(),
      ]);
      const aList = assessRes.data?.data ?? [];
      const cList = Array.isArray(candRes) ? candRes : (candRes as any)?.candidates || [];
      const jList = Array.isArray(jobRes) ? jobRes : (jobRes as any)?.jobs || [];

      setAssessments(Array.isArray(aList) ? aList : []);
      setCandidates(cList);
      setJobs(jList);
      if (cList.length > 0 && !candidateId) setCandidateId(cList[0].id);
      if (jList.length > 0 && !jobId) setJobId(jList[0].id);
    } catch (err: any) {
      setError(err.message || 'Failed to load skill assessments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!candidateId || !jobId) return;
    try {
      setAssigning(true);
      setError(null);
      const res = await api.post('/assessments/assign', {
        candidateId,
        jobId,
        questionCount,
        durationMinutes,
      });
      const payload = res.data?.data;
      setLastCreatedLink({
        url: payload?.assessmentUrl,
        token: payload?.assessmentKey || payload?.token,
        emailStatus: payload?.emailDelivery?.status,
        candidateName: payload?.assessment?.candidate
          ? `${payload.assessment.candidate.firstName} ${payload.assessment.candidate.lastName}`
          : undefined,
      });
      setToast('Pre-interview skill assessment dispatched with Assessment Key via email.');
      setTimeout(() => setToast(null), 4000);
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to assign assessment');
    } finally {
      setAssigning(false);
    }
  };

  const completedCount = assessments.filter((a) => a.status === 'COMPLETED').length;
  const avgScore =
    completedCount > 0
      ? Math.round(
          assessments
            .filter((a) => a.status === 'COMPLETED' && typeof a.scorePercentage === 'number')
            .reduce((sum, a) => sum + (a.scorePercentage || 0), 0) / completedCount
        )
      : 0;

  return (
    <div className="space-y-6 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--accent-text)]">
            <Code2 className="w-5 h-5" strokeWidth={1.5} />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-[var(--text-primary)] tracking-tight">
              Pre-interview skill assessments
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Dispatch 18–20 AI-generated MCQs per candidate tailored to job role skills via emailed Assessment Key. Scores &ge;60% unlock interview scheduling.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="p-2.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] self-start transition-colors"
          title="Refresh assessments"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[var(--accent-text)]' : ''}`} strokeWidth={1.5} />
        </button>
      </div>

      {toast && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="glass-panel p-4 rounded-2xl border border-[var(--border-subtle)]">
          <span className="text-xs text-[var(--text-muted)]">Total Dispatched</span>
          <p className="text-2xl font-bold text-[var(--text-primary)] font-mono mt-1">{assessments.length}</p>
        </div>
        <div className="glass-panel p-4 rounded-2xl border border-[var(--border-subtle)]">
          <span className="text-xs text-[var(--text-muted)]">Completed</span>
          <p className="text-2xl font-bold text-emerald-400 font-mono mt-1">{completedCount}</p>
        </div>
        <div className="glass-panel p-4 rounded-2xl border border-[var(--border-subtle)]">
          <span className="text-xs text-[var(--text-muted)]">Pending / Active</span>
          <p className="text-2xl font-bold text-blue-300 font-mono mt-1">
            {assessments.filter((a) => a.status === 'PENDING' || a.status === 'IN_PROGRESS').length}
          </p>
        </div>
        <div className="glass-panel p-4 rounded-2xl border border-[var(--border-subtle)]">
          <span className="text-xs text-[var(--text-muted)]">Average Score</span>
          <p className="text-2xl font-bold text-purple-300 font-mono mt-1">{avgScore}%</p>
        </div>
      </div>

      {/* Assign Assessment Form */}
      <div className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)] space-y-4">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Send New Technical Challenge</h2>
        <form onSubmit={handleAssign} className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs items-end">
          <div className="md:col-span-4">
            <label className="block text-[var(--text-muted)] mb-1">Candidate</label>
            <select
              value={candidateId}
              onChange={(e) => setCandidateId(e.target.value)}
              required
              className="w-full rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] px-3 py-2.5 text-[var(--text-primary)]"
            >
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.firstName} {c.lastName} ({c.email})
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-4">
            <label className="block text-[var(--text-muted)] mb-1">Target Job Requisition</label>
            <select
              value={jobId}
              onChange={(e) => setJobId(e.target.value)}
              required
              className="w-full rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] px-3 py-2.5 text-[var(--text-primary)]"
            >
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title} ({j.department})
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-1">
            <label className="block text-[var(--text-muted)] mb-1">Questions</label>
            <input
              type="number"
              min={18}
              max={20}
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
              className="w-full rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] px-3 py-2.5 text-[var(--text-primary)]"
            />
          </div>
          <div className="md:col-span-1">
            <label className="block text-[var(--text-muted)] mb-1">Mins</label>
            <input
              type="number"
              min={15}
              max={90}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="w-full rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] px-3 py-2.5 text-[var(--text-primary)]"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={assigning}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              {assigning ? 'Sending...' : 'Send Challenge'}
            </button>
          </div>
        </form>

        {lastCreatedLink?.url && (
          <div className="p-4 rounded-xl bg-blue-950/40 border border-blue-800/50 text-xs flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <p className="text-blue-200 font-semibold">
                Assessment Dispatched {lastCreatedLink.candidateName ? `for ${lastCreatedLink.candidateName}` : ''} (
                Email: {lastCreatedLink.emailStatus || 'DISPATCHED'})
              </p>
              {lastCreatedLink.token && (
                <p className="font-mono text-xs text-[#F3D792]">
                  Assessment Key: <strong className="select-all">{lastCreatedLink.token}</strong>
                </p>
              )}
              <p className="font-mono text-[11px] text-[var(--text-secondary)] truncate">{lastCreatedLink.url}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {lastCreatedLink.token && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(lastCreatedLink.token || '');
                    setCopiedKey(true);
                    setTimeout(() => setCopiedKey(false), 2000);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#C89B3C]/20 border border-[#C89B3C]/50 text-[#F3D792] hover:text-white inline-flex items-center gap-1.5 font-medium"
                >
                  {copiedKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey ? 'Copied Key' : 'Copy Key'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(lastCreatedLink.url);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-blue-300 hover:text-[var(--text-primary)] inline-flex items-center gap-1.5"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied URL' : 'Copy URL'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Assessment Records Table */}
      <div className="glass-panel rounded-2xl border border-[var(--border-subtle)] overflow-hidden">
        <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">Dispatched Challenges &amp; Results</h2>
          <span className="text-xs text-[var(--text-muted)] font-mono">{assessments.length} records</span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-[var(--text-muted)]">Loading assessments...</div>
        ) : assessments.length === 0 ? (
          <div className="p-10 text-center text-xs text-[var(--text-muted)]">
            No pre-interview assessments have been dispatched yet. Use the form above to send one.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/80 text-xs">
            {assessments.map((item) => (
              <div
                key={item.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-900/50"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-[var(--text-primary)]">
                      {item.candidate
                        ? `${item.candidate.firstName} ${item.candidate.lastName}`
                        : 'Candidate'}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                        item.status === 'COMPLETED'
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : item.status === 'EXPIRED'
                            ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                            : 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                  <p className="text-[var(--text-secondary)]">{item.title}</p>
                  <p className="text-[11px] text-[var(--text-muted)] flex flex-wrap items-center gap-3">
                    <span>{item.candidate?.email}</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {item.totalQuestions} questions &bull; {item.durationMinutes} mins
                    </span>
                    <span>Expires {new Date(item.expiresAt).toLocaleDateString()}</span>
                    {item.status === 'COMPLETED' && item.proctoring && (
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#0C1219] border border-white/10 text-[#D4D4D8]">
                        Cam:{item.proctoring.cameraGranted ? 'OK' : 'No'} · Mic:{item.proctoring.microphoneGranted ? 'OK' : 'No'} · Warnings:{(item.proctoring.tabSwitchCount ?? 0) + (item.proctoring.fullscreenExitCount ?? 0)}
                        {item.voiceResponsesCount ? ` · Voice:${item.voiceResponsesCount}` : ''}
                        {item.codingResponsesCount ? ` · Sandbox:${item.codingResponsesCount}` : ''}
                      </span>
                    )}
                  </p>
                </div>

                <div className="shrink-0 flex flex-wrap items-center gap-2.5">
                  {item.status === 'COMPLETED' ? (
                    <>
                      <span
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                          (item.scorePercentage ?? 0) >= 60
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                            : 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                        }`}
                      >
                        {(item.scorePercentage ?? 0) >= 60
                          ? 'Eligible for Interview'
                          : 'Below 60% · Not Eligible'}
                      </span>
                      {(item.scorePercentage ?? 0) >= 60 && (
                        <button
                          type="button"
                          onClick={() => setScheduleTarget(item)}
                          className="px-3 py-1.5 rounded-lg bg-[#4CC38A] hover:bg-[#3DB37B] text-[#09120D] text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                          title="Assign an Interviewer for this candidate's assessed role"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" strokeWidth={2} />
                          Schedule Interview
                        </button>
                      )}
                      <div className="px-3.5 py-2 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-right">
                        <span className="text-[10px] uppercase text-emerald-300 block">Auto-Score</span>
                        <span className="text-base font-bold font-mono text-[var(--text-primary)] flex items-center gap-1">
                          <Award className="w-4 h-4 text-emerald-400" />
                          {Math.round(item.scorePercentage ?? 0)}% ({item.correctCount}/{item.totalQuestions})
                        </span>
                      </div>
                    </>
                  ) : (
                    <span className="text-[11px] text-[var(--text-muted)] italic">Awaiting candidate submission</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ScheduleFromAssessmentModal
        assessment={scheduleTarget}
        onClose={() => setScheduleTarget(null)}
        onScheduled={(msg) => {
          setToast(msg);
          setTimeout(() => setToast(null), 5000);
          loadData();
        }}
      />
    </div>
  );
}

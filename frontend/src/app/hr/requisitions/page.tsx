'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { api } from '@/lib/api';
import {
  ArrowLeft,
  FileText,
  CheckCircle2,
  XCircle,
  Plus,
  Clock,
  X,
  Briefcase,
  Sparkles,
  DollarSign,
} from 'lucide-react';
import { GeneratedJobDraftResult } from '@/types';

interface RequisitionItem {
  id: string;
  title: string;
  department: string;
  hiringManager: string;
  headcount: number;
  status: 'Pending Approval' | 'Approved' | 'Rejected';
  date: string;
  jobId?: string;
}

export default function JobRequisitionsPage() {
  const [requisitions, setRequisitions] = useState<RequisitionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [draftingAi, setDraftingAi] = useState(false);
  const [salaryHint, setSalaryHint] = useState<GeneratedJobDraftResult['salaryBand'] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: '',
    department: 'Engineering',
    location: 'Remote',
    level: 'SENIOR',
    headcount: 1,
    description: '',
    skills: '',
    minSalary: '',
    maxSalary: '',
    currency: 'USD',
  });

  const handleAutoDraftRequisition = async () => {
    if (!form.title.trim() || form.title.trim().length < 2) {
      setError('Enter a Role title first (at least 2 characters) to Auto-Draft.');
      return;
    }
    try {
      setDraftingAi(true);
      setError(null);
      const draft = await api.generateJobAiDraft({
        title: form.title.trim(),
        department: form.department,
        level: form.level,
        location: form.location,
        currency: form.currency,
        currentMinSalary: form.minSalary.trim() ? Number(form.minSalary) : null,
        currentMaxSalary: form.maxSalary.trim() ? Number(form.maxSalary) : null,
      });
      setForm((prev) => ({
        ...prev,
        description: draft.description,
        skills: draft.skills.join(', '),
        minSalary: prev.minSalary.trim() ? prev.minSalary : String(draft.salaryBand.salary_min),
        maxSalary: prev.maxSalary.trim() ? prev.maxSalary : String(draft.salaryBand.salary_max),
      }));
      setSalaryHint(draft.salaryBand);
    } catch (err: any) {
      setError(err?.message || 'Failed to auto-draft requisition.');
    } finally {
      setDraftingAi(false);
    }
  };

  useEffect(() => {
    loadFromJobs();
  }, []);

  const loadFromJobs = async () => {
    try {
      setLoading(true);
      const res = await api.getJobs({ limit: 50 });
      const jobs = Array.isArray(res) ? res : (res as any)?.jobs || [];
      const mapped: RequisitionItem[] = jobs.map((j: any) => ({
        id: j.id,
        jobId: j.id,
        title: j.title,
        department: j.department,
        hiringManager: j.creator
          ? `${j.creator.firstName} ${j.creator.lastName}`
          : 'HR Lead',
        headcount: j.vacancies || 1,
        status:
          j.status === 'OPEN'
            ? 'Approved'
            : j.status === 'CLOSED' || j.status === 'ARCHIVED'
              ? 'Rejected'
              : 'Pending Approval',
        date: new Date(j.createdAt).toLocaleDateString(),
      }));
      setRequisitions(mapped);
    } catch (err: any) {
      setError(err.message || 'Failed to load job requisitions');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (item: RequisitionItem) => {
    try {
      await api.updateJobStatus(item.id, 'OPEN');
      await loadFromJobs();
    } catch (err: any) {
      setError(err.message || 'Failed to approve requisition');
    }
  };

  const handleReject = async (item: RequisitionItem) => {
    try {
      await api.updateJobStatus(item.id, 'CLOSED');
      await loadFromJobs();
    } catch (err: any) {
      setError(err.message || 'Failed to close requisition');
    }
  };

  const handleCreateRequisition = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!form.title.trim() || form.title.trim().length < 2) {
      setError('Requisition title must be at least 2 characters.');
      return;
    }
    try {
      setCreating(true);
      await api.createJob({
        title: form.title.trim(),
        department: form.department,
        location: form.location,
        level: form.level,
        vacancies: Math.max(1, Number(form.headcount) || 1),
        description:
          form.description.trim() ||
          `Requisition for ${form.title.trim()} in ${form.department}.`,
        skills: form.skills
          ? form.skills.split(',').map((s) => s.trim()).filter(Boolean)
          : ['Communication', 'Domain Expertise'],
        salary_min: form.minSalary ? Number(form.minSalary) : undefined,
        salary_max: form.maxSalary ? Number(form.maxSalary) : undefined,
        currency: form.currency || 'USD',
        status: 'DRAFT',
      });
      setShowModal(false);
      setSalaryHint(null);
      setForm({
        title: '',
        department: 'Engineering',
        location: 'Remote',
        level: 'SENIOR',
        headcount: 1,
        description: '',
        skills: '',
        minSalary: '',
        maxSalary: '',
        currency: 'USD',
      });
      await loadFromJobs();
    } catch (err: any) {
      setError(err.message || 'Failed to create requisition');
    } finally {
      setCreating(false);
    }
  };

  const pendingCount = requisitions.filter((r) => r.status === 'Pending Approval').length;
  const approvedCount = requisitions.filter((r) => r.status === 'Approved').length;

  return (
    <ProtectedRoute allowedRoles={['HR', 'HIRING_MANAGER', 'ADMIN']}>
      <AppShell>
        <div className="space-y-6 pb-12 max-w-6xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[var(--bg-surface)] p-6 rounded-xl border border-[var(--border-subtle)]">
            <div>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]">
                HR approvals
              </span>
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] mt-1.5">
                Job requisitions management
              </h1>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Review draft requisitions, approve headcount requests, and publish openings to candidates.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white font-medium text-xs transition-colors"
            >
              <Plus className="w-4 h-4" strokeWidth={1.5} /> New requisition
            </button>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)] space-y-1">
              <p className="text-xs text-[var(--text-muted)]">Total Requisitions</p>
              <p className="text-2xl font-bold text-[var(--text-primary)]">{requisitions.length}</p>
            </div>
            <div className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)] space-y-1">
              <p className="text-xs text-[var(--text-muted)]">Pending HR Approval (Drafts)</p>
              <p className="text-2xl font-bold text-amber-400">{pendingCount}</p>
            </div>
            <div className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)] space-y-1">
              <p className="text-xs text-[var(--text-muted)]">Approved &amp; Published</p>
              <p className="text-2xl font-bold text-emerald-400">{approvedCount}</p>
            </div>
          </div>

          <div className="glass-panel rounded-2xl border border-[var(--border-subtle)] overflow-hidden text-xs">
            <div className="p-4 border-b border-[var(--border-subtle)] font-semibold text-[var(--text-primary)] flex items-center justify-between">
              <span className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-400" /> Requisitions Queue
              </span>
              <Link href="/jobs" className="text-blue-400 hover:underline flex items-center gap-1">
                <Briefcase className="w-3.5 h-3.5" /> Open Full Job Manager
              </Link>
            </div>
            {loading ? (
              <p className="p-8 text-center text-[var(--text-muted)]">Loading requisitions...</p>
            ) : requisitions.length === 0 ? (
              <p className="p-8 text-center text-[var(--text-muted)]">No job requisitions found.</p>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {requisitions.map((req) => (
                  <div
                    key={req.id}
                    className="p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 hover:bg-[var(--bg-surface-elevated)] transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                          {req.id.slice(0, 10)}
                        </span>
                        <h3 className="font-bold text-[var(--text-primary)] text-sm">{req.title}</h3>
                      </div>
                      <p className="text-[var(--text-muted)]">
                        Department: <span className="text-[var(--text-primary)]">{req.department}</span> • Creator:{' '}
                        <span className="text-[var(--text-primary)]">{req.hiringManager}</span> • Vacancies:{' '}
                        <span className="text-[var(--text-primary)] font-bold">{req.headcount}</span> • {req.date}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
                      <span
                        className={`px-2.5 py-1 rounded-full font-semibold text-[10px] flex items-center gap-1 ${
                          req.status === 'Approved'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : req.status === 'Rejected'
                              ? 'bg-red-500/20 text-red-300 border border-red-500/30'
                              : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        }`}
                      >
                        {req.status === 'Approved' && <CheckCircle2 className="w-3 h-3" />}
                        {req.status === 'Rejected' && <XCircle className="w-3 h-3" />}
                        {req.status === 'Pending Approval' && <Clock className="w-3 h-3" />}
                        {req.status}
                      </span>
                      {req.status === 'Pending Approval' && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleApprove(req)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium transition-all"
                          >
                            Approve &amp; Publish
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReject(req)}
                            className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-medium transition-all"
                          >
                            Close
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {showModal && (
          <div
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setShowModal(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg max-h-[88vh] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl flex flex-col overflow-hidden text-xs"
            >
              <div className="px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Back
                  </button>
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">New job requisition</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  aria-label="Close modal"
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>
              <form onSubmit={handleCreateRequisition} className="p-5 overflow-y-auto flex-1 space-y-3">
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <label className="block text-[var(--text-secondary)] mb-1">Role title *</label>
                    <input
                      type="text"
                      required
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      className="w-full rounded-lg bg-[var(--bg-chrome)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-border)]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAutoDraftRequisition}
                    disabled={draftingAi}
                    className="px-3 py-2 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/35 text-indigo-200 font-medium inline-flex items-center gap-1.5 shrink-0 disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {draftingAi ? 'Drafting...' : 'Auto-Draft JD'}
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[var(--text-secondary)] mb-1">Department</label>
                    <input
                      type="text"
                      value={form.department}
                      onChange={(e) => setForm({ ...form, department: e.target.value })}
                      className="w-full rounded-lg bg-[var(--bg-chrome)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-border)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--text-secondary)] mb-1">Level</label>
                    <select
                      value={form.level}
                      onChange={(e) => setForm({ ...form, level: e.target.value })}
                      className="w-full rounded-lg bg-[var(--bg-chrome)] border border-[var(--border-subtle)] px-2.5 py-2 text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-border)]"
                    >
                      <option value="ENTRY">ENTRY</option>
                      <option value="MID">MID</option>
                      <option value="SENIOR">SENIOR</option>
                      <option value="LEAD">LEAD</option>
                      <option value="EXECUTIVE">EXECUTIVE</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[var(--text-secondary)] mb-1">Headcount</label>
                    <input
                      type="number"
                      min={1}
                      value={form.headcount}
                      onChange={(e) => setForm({ ...form, headcount: Number(e.target.value) })}
                      className="w-full rounded-lg bg-[var(--bg-chrome)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-border)]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[var(--text-secondary)] mb-1">Currency</label>
                    <select
                      value={form.currency}
                      onChange={(e) => setForm({ ...form, currency: e.target.value })}
                      className="w-full rounded-lg bg-[var(--bg-chrome)] border border-[var(--border-subtle)] px-2.5 py-2 text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-border)]"
                    >
                      {['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD', 'SGD', 'AED'].map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[var(--text-secondary)] mb-1">Min Salary</label>
                    <input
                      type="number"
                      min={0}
                      value={form.minSalary}
                      onChange={(e) => setForm({ ...form, minSalary: e.target.value })}
                      placeholder="Optional"
                      className="w-full rounded-lg bg-[var(--bg-chrome)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-border)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--text-secondary)] mb-1">Max Salary</label>
                    <input
                      type="number"
                      min={0}
                      value={form.maxSalary}
                      onChange={(e) => setForm({ ...form, maxSalary: e.target.value })}
                      placeholder="Optional"
                      className="w-full rounded-lg bg-[var(--bg-chrome)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-border)]"
                    />
                  </div>
                </div>
                {salaryHint && (
                  <p className="text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-lg px-3 py-1.5 flex items-center gap-1.5">
                    <DollarSign className="w-3.5 h-3.5 shrink-0" />
                    <span>{salaryHint.recommendation}</span>
                  </p>
                )}
                <div>
                  <label className="block text-[var(--text-secondary)] mb-1">Justification / description</label>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full rounded-lg bg-[var(--bg-chrome)] border border-[var(--border-subtle)] p-2.5 text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-border)]"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="px-4 py-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)] transition-colors"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={creating}
                    className="px-4 py-2 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white font-medium transition-colors"
                  >
                    {creating ? 'Submitting...' : 'Submit draft requisition'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </AppShell>
    </ProtectedRoute>
  );
}

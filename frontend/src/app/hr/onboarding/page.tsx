'use client';

import React, { useEffect, useState } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { api } from '@/lib/api';
import {
  OnboardingListResponse,
  OnboardingPlan,
  OnboardingTaskCategory,
  OnboardingTaskStatus,
} from '@/types';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileText,
  UserCheck,
  Send,
  Laptop,
  ShieldCheck,
  DollarSign,
  Users,
  KeyRound,
  Plus,
  Search,
  X,
  Mail,
  AlertCircle,
  Loader2,
  RefreshCw,
} from 'lucide-react';

const CATEGORY_META: Record<
  OnboardingTaskCategory,
  { label: string; icon: any; badgeClass: string }
> = {
  IT_HARDWARE: {
    label: 'IT Hardware',
    icon: Laptop,
    badgeClass: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
  },
  WORKSPACE_ACCESS: {
    label: 'Workspace & SSO',
    icon: KeyRound,
    badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  },
  COMPLIANCE_DOCS: {
    label: 'Compliance & Legal',
    icon: ShieldCheck,
    badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  },
  PAYROLL_BENEFITS: {
    label: 'Payroll & Benefits',
    icon: DollarSign,
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  TEAM_ORIENTATION: {
    label: 'Team Orientation',
    icon: Users,
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
};

export default function OnboardingManagementPage() {
  const [plans, setPlans] = useState<OnboardingPlan[]>([]);
  const [summary, setSummary] = useState<OnboardingListResponse['summary']>({
    total: 0,
    active: 0,
    readyForDayOne: 0,
    completed: 0,
    avgProgress: 0,
  });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [selectedPlan, setSelectedPlan] = useState<OnboardingPlan | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [mentorNameInput, setMentorNameInput] = useState('');
  const [mentorEmailInput, setMentorEmailInput] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [documents, setDocuments] = useState<any[]>([]);

  const [newPlanForm, setNewPlanForm] = useState({
    candidateName: '',
    candidateEmail: '',
    roleTitle: '',
    department: 'Engineering',
    workModel: 'REMOTE' as 'REMOTE' | 'HYBRID' | 'ON_SITE',
    startDate: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
    mentorName: '',
    mentorEmail: '',
  });

  useEffect(() => {
    loadPlans();
  }, [statusFilter]);

  const loadPlans = async () => {
    try {
      setLoading(true);
      const [res, docsRes] = await Promise.all([
        api.getOnboardingPlans({
          status: statusFilter,
          search: search.trim() || undefined,
        }),
        api.getOnboardingDocuments().catch(() => []),
      ]);
      setPlans(res.plans || []);
      setDocuments(Array.isArray(docsRes) ? docsRes : []);
      setSummary(
        res.summary || {
          total: 0,
          active: 0,
          readyForDayOne: 0,
          completed: 0,
          avgProgress: 0,
        }
      );
      if (selectedPlan) {
        const refreshed = (res.plans || []).find((p) => p.id === selectedPlan.id);
        if (refreshed) setSelectedPlan(refreshed);
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to load onboarding plans.' });
    } finally {
      setLoading(false);
    }
  };

  const syncPlanInState = (updated: OnboardingPlan) => {
    setPlans((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    if (selectedPlan?.id === updated.id) {
      setSelectedPlan(updated);
    }
  };

  const handleToggleTask = async (taskId: string, currentStatus: OnboardingTaskStatus) => {
    const nextStatus: OnboardingTaskStatus =
      currentStatus === 'COMPLETED' ? 'PENDING' : 'COMPLETED';
    try {
      setBusyAction(`task-${taskId}`);
      const updatedPlan = await api.updateOnboardingTaskStatus(taskId, nextStatus);
      syncPlanInState(updatedPlan);
      await loadPlans();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to update task status.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleAssignMentor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan || !mentorNameInput.trim()) return;
    try {
      setBusyAction('mentor');
      const updatedPlan = await api.assignOnboardingMentor(selectedPlan.id, {
        mentorName: mentorNameInput.trim(),
        mentorEmail: mentorEmailInput.trim() || undefined,
      });
      syncPlanInState(updatedPlan);
      setFeedback({ type: 'success', text: `Assigned ${mentorNameInput.trim()} as onboarding buddy.` });
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to assign mentor.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendWelcome = async (planId: string) => {
    try {
      setBusyAction(`welcome-${planId}`);
      const res = await api.sendOnboardingWelcome(planId);
      syncPlanInState(res.plan);
      setFeedback({
        type: 'success',
        text: `Welcome package dispatched to ${res.plan.candidateEmail} (${res.emailDispatch.status}).`,
      });
      setTimeout(() => setFeedback(null), 5000);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to dispatch welcome package.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setBusyAction('create');
      const created = await api.createOnboardingPlan({
        ...newPlanForm,
        mentorName: newPlanForm.mentorName.trim() || undefined,
        mentorEmail: newPlanForm.mentorEmail.trim() || undefined,
      });
      setShowCreateModal(false);
      setNewPlanForm({
        candidateName: '',
        candidateEmail: '',
        roleTitle: '',
        department: 'Engineering',
        workModel: 'REMOTE',
        startDate: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
        mentorName: '',
        mentorEmail: '',
      });
      setFeedback({
        type: 'success',
        text: `Provisioned 9-step onboarding checklist for ${created.candidateName}.`,
      });
      await loadPlans();
      setSelectedPlan(created);
      setMentorNameInput(created.mentorName || '');
      setMentorEmailInput(created.mentorEmail || '');
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to create onboarding plan.' });
    } finally {
      setBusyAction(null);
    }
  };

  const openChecklist = (plan: OnboardingPlan) => {
    setSelectedPlan(plan);
    setMentorNameInput(plan.mentorName || '');
    setMentorEmailInput(plan.mentorEmail || '');
  };

  const filteredPlans = plans.filter((p) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      p.candidateName.toLowerCase().includes(q) ||
      p.candidateEmail.toLowerCase().includes(q) ||
      p.roleTitle.toLowerCase().includes(q) ||
      p.department.toLowerCase().includes(q)
    );
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
      case 'READY':
        return 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30';
      case 'IN_PROGRESS':
        return 'bg-blue-500/20 text-blue-300 border border-blue-500/30';
      default:
        return 'bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]';
    }
  };

  return (
    <ProtectedRoute allowedRoles={['HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN']}>
      <AppShell>
        <div className="space-y-6 pb-12 max-w-6xl mx-auto">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-emerald-950/40 via-slate-900/65 to-blue-950/40 p-6 rounded-2xl border border-emerald-900/30">
            <div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 uppercase font-semibold">
                Automated Provisioning & Employee Lifecycle
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] mt-1">
                Onboarding & IT Provisioning Console
              </h1>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Auto-provisions hardware, workspace SSO, I-9 compliance, payroll, mentor matching, and Day-1 welcome dispatches for hired candidates.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                onClick={loadPlans}
                className="p-2.5 rounded-xl bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)] transition-colors"
                title="Sync hired candidates & refresh"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-400' : ''}`} />
              </button>
              <button
                onClick={() => setShowCreateModal(true)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-lg shadow-emerald-500/20 transition-all"
              >
                <Plus className="w-4 h-4" /> Provision New Hire
              </button>
            </div>
          </div>

          {feedback && (
            <div
              className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                feedback.type === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
              }`}
            >
              <div className="flex items-center gap-2">
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                )}
                <span>{feedback.text}</span>
              </div>
              <button onClick={() => setFeedback(null)} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)] space-y-1">
              <p className="text-xs text-[var(--text-muted)]">Active Onboarding</p>
              <p className="text-2xl font-bold text-[var(--text-primary)]">{summary.active}</p>
              <p className="text-[11px] text-[var(--text-muted)]">{summary.total} total plans</p>
            </div>
            <div className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)] space-y-1">
              <p className="text-xs text-[var(--text-muted)]">Ready for Day 1</p>
              <p className="text-2xl font-bold text-cyan-400">{summary.readyForDayOne}</p>
              <p className="text-[11px] text-[var(--text-muted)]">&ge;75% checklist complete</p>
            </div>
            <div className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)] space-y-1">
              <p className="text-xs text-[var(--text-muted)]">Fully Completed</p>
              <p className="text-2xl font-bold text-emerald-400">{summary.completed}</p>
              <p className="text-[11px] text-[var(--text-muted)]">100% provisioned</p>
            </div>
            <div className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)] space-y-1">
              <p className="text-xs text-[var(--text-muted)]">Avg. Completion</p>
              <p className="text-2xl font-bold text-blue-400">{summary.avgProgress}%</p>
              <p className="text-[11px] text-[var(--text-muted)]">Across active cohort</p>
            </div>
          </div>

          {/* Search & Status Filter */}
          <div className="glass-panel p-4 rounded-xl border border-[var(--border-subtle)] flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search new hires by name, role, or department..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg pl-9 pr-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto">
              {['ALL', 'NOT_STARTED', 'IN_PROGRESS', 'READY', 'COMPLETED'].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    statusFilter === st
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)]'
                  }`}
                >
                  {st.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          {/* New Hire Pipeline List */}
          <div className="glass-panel rounded-2xl border border-[var(--border-subtle)] overflow-hidden text-xs">
            <div className="p-4 border-b border-[var(--border-subtle)] font-semibold text-[var(--text-primary)] flex items-center justify-between">
              <span className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-400" />
                New Hire Provisioning Queue ({filteredPlans.length})
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                Accepted offers automatically generate a 9-step checklist
              </span>
            </div>

            {loading ? (
              <div className="p-12 flex flex-col items-center justify-center gap-2 text-[var(--text-muted)]">
                <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
                <span>Syncing hired candidates and onboarding tasks...</span>
              </div>
            ) : filteredPlans.length === 0 ? (
              <div className="p-12 text-center space-y-3">
                <UserCheck className="w-10 h-10 text-[var(--text-muted)] mx-auto" />
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">No onboarding plans found</h3>
                <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
                  When a candidate accepts an offer via the portal—or when you click Provision New Hire—their IT, compliance, payroll, and orientation checklist appears here.
                </p>
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                >
                  Create First Onboarding Plan
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {filteredPlans.map((plan) => (
                  <div
                    key={plan.id}
                    className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[var(--bg-surface-elevated)] transition-colors"
                  >
                    <div className="space-y-1.5 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-[var(--text-primary)] text-sm">{plan.candidateName}</h3>
                        <span className="px-2 py-0.5 rounded bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] text-[10px] font-mono">
                          {plan.workModel}
                        </span>
                        {plan.welcomeEmailSent && (
                          <span className="px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 text-[10px] flex items-center gap-1">
                            <Mail className="w-3 h-3" /> Welcome Sent
                          </span>
                        )}
                      </div>
                      <p className="text-[var(--text-secondary)]">
                        Role: <span className="text-[var(--text-primary)] font-medium">{plan.roleTitle}</span> ({plan.department}) &bull; Start:{' '}
                        <span className="text-[var(--text-primary)]">{new Date(plan.startDate).toLocaleDateString()}</span>
                        {plan.mentorName && (
                          <>
                            {' '}&bull; Buddy: <span className="text-indigo-300 font-medium">{plan.mentorName}</span>
                          </>
                        )}
                      </p>
                      <div className="flex items-center gap-3 pt-1">
                        <div className="w-44 bg-[var(--bg-surface-elevated)] rounded-full h-1.5 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-300"
                            style={{ width: `${plan.progress}%` }}
                          />
                        </div>
                        <span className="text-emerald-400 font-bold font-mono">{plan.progress}%</span>
                        <span className="text-[var(--text-muted)] text-[11px]">
                          ({plan.tasks.filter((t) => t.status === 'COMPLETED').length}/{plan.tasks.length} tasks)
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span
                        className={`px-2.5 py-1 rounded-full font-semibold text-[10px] flex items-center gap-1 ${getStatusBadge(
                          plan.status
                        )}`}
                      >
                        {plan.status === 'COMPLETED' || plan.status === 'READY' ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        {plan.status.replace('_', ' ')}
                      </span>

                      <button
                        onClick={() => handleSendWelcome(plan.id)}
                        disabled={busyAction === `welcome-${plan.id}`}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 font-medium flex items-center gap-1.5 transition-all disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {busyAction === `welcome-${plan.id}`
                          ? 'Sending...'
                          : plan.welcomeEmailSent
                          ? 'Resend Welcome'
                          : 'Send Welcome'}
                      </button>

                      <button
                        onClick={() => openChecklist(plan)}
                        className="px-3 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)] font-medium transition-all"
                      >
                        Manage Checklist
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Candidate Submitted Onboarding Documents */}
          <div className="glass-panel rounded-2xl border border-[var(--border-subtle)] overflow-hidden text-xs">
            <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <span className="font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <FileText className="w-4 h-4 text-purple-400" />
                Candidate Onboarding Documents Review ({documents.length})
              </span>
            </div>
            {documents.length === 0 ? (
              <p className="p-6 text-center text-[var(--text-muted)]">
                No compliance documents uploaded by candidates yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-semibold text-[var(--text-primary)]">
                        {doc.docType} • {doc.fileName}
                      </p>
                      <p className="text-[var(--text-muted)] text-[11px]">
                        Candidate ID: {doc.candidateId} • Uploaded{' '}
                        {new Date(doc.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-mono text-[10px] border ${
                          doc.status === 'APPROVED'
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                            : doc.status === 'REJECTED'
                              ? 'bg-red-500/20 text-red-300 border-red-500/30'
                              : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                        }`}
                      >
                        {doc.status}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.reviewOnboardingDocument(doc.id, 'APPROVED');
                          await loadPlans();
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.reviewOnboardingDocument(doc.id, 'REJECTED');
                          await loadPlans();
                        }}
                        className="px-2.5 py-1 rounded-lg bg-red-600/20 hover:bg-red-600/30 text-red-300 border border-red-500/30"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Checklist & Mentor Drawer Modal */}
        {selectedPlan && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden my-auto">
              <div className="p-5 border-b border-[var(--border-subtle)] flex items-center justify-between bg-[var(--bg-chrome)] shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedPlan(null)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors shrink-0"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Back
                  </button>
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2 truncate">
                      <UserCheck className="w-5 h-5 text-[var(--success-text)] shrink-0" strokeWidth={1.5} />
                      {selectedPlan.candidateName} — Onboarding checklist
                    </h2>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate">
                      {selectedPlan.roleTitle} ({selectedPlan.department}) · Start:{' '}
                      {new Date(selectedPlan.startDate).toLocaleDateString()} · {selectedPlan.progress}% complete
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedPlan(null)}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] shrink-0"
                >
                  <X className="w-5 h-5" strokeWidth={1.5} />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-5 flex-1 text-xs">
                {/* Mentor / Buddy Assignment */}
                <form
                  onSubmit={handleAssignMentor}
                  className="p-4 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-indigo-400" />
                      Onboarding Buddy / Mentor Assignment
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSendWelcome(selectedPlan.id)}
                      disabled={busyAction === `welcome-${selectedPlan.id}`}
                      className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold flex items-center gap-1.5"
                    >
                      <Send className="w-3 h-3" />
                      {selectedPlan.welcomeEmailSent ? 'Resend Welcome Package' : 'Send Welcome Package'}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      required
                      value={mentorNameInput}
                      onChange={(e) => setMentorNameInput(e.target.value)}
                      placeholder="Mentor Name (e.g. Alex Rivera)"
                      className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-indigo-500"
                    />
                    <input
                      type="email"
                      value={mentorEmailInput}
                      onChange={(e) => setMentorEmailInput(e.target.value)}
                      placeholder="Mentor Email (optional)"
                      className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-indigo-500"
                    />
                    <button
                      type="submit"
                      disabled={busyAction === 'mentor'}
                      className="px-3 py-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)] font-semibold transition-colors"
                    >
                      {busyAction === 'mentor' ? 'Saving...' : 'Save Mentor Assignment'}
                    </button>
                  </div>
                </form>

                {/* Provisioning Tasks */}
                <div className="space-y-2.5">
                  {selectedPlan.tasks.map((task) => {
                    const meta = CATEGORY_META[task.category] || CATEGORY_META.TEAM_ORIENTATION;
                    const Icon = meta.icon;
                    const isDone = task.status === 'COMPLETED';
                    return (
                      <div
                        key={task.id}
                        onClick={() => handleToggleTask(task.id, task.status)}
                        className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-start justify-between gap-3 ${
                          isDone
                            ? 'bg-emerald-950/20 border-emerald-500/30'
                            : 'bg-[var(--bg-input)] border-[var(--border-subtle)] hover:border-[var(--border-subtle)]'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={isDone}
                            onChange={() => {}}
                            className="mt-1 w-4 h-4 rounded border-slate-600 bg-[var(--bg-surface)] text-emerald-500 cursor-pointer"
                          />
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`font-semibold ${
                                  isDone ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'
                                }`}
                              >
                                {task.title}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-medium border flex items-center gap-1 ${meta.badgeClass}`}
                              >
                                <Icon className="w-3 h-3" />
                                {meta.label}
                              </span>
                            </div>
                            {task.description && (
                              <p className="text-[var(--text-muted)] text-[11px]">{task.description}</p>
                            )}
                            <p className="text-[var(--text-muted)] text-[10px] font-mono">
                              Owner: {task.assignee}
                              {task.dueDate
                                ? ` • Due: ${new Date(task.dueDate).toLocaleDateString()}`
                                : ''}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold shrink-0 ${
                            isDone
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {busyAction === `task-${task.id}` ? '...' : task.status}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Create New Hire Plan Modal */}
        {showCreateModal && (
          <div
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setShowCreateModal(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl w-full max-w-lg max-h-[88vh] flex flex-col overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Back
                  </button>
                  <h2 className="text-base font-semibold text-[var(--text-primary)] flex items-center gap-2">
                    <Plus className="w-4 h-4 text-[var(--success-text)]" strokeWidth={1.5} />
                    New hire onboarding
                  </h2>
                </div>
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>

              <form onSubmit={handleCreatePlan} className="p-5 overflow-y-auto flex-1 space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[var(--text-secondary)] mb-1">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={newPlanForm.candidateName}
                      onChange={(e) =>
                        setNewPlanForm({ ...newPlanForm, candidateName: e.target.value })
                      }
                      placeholder="Sarah Miller"
                      className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--text-secondary)] mb-1">Personal Email *</label>
                    <input
                      type="email"
                      required
                      value={newPlanForm.candidateEmail}
                      onChange={(e) =>
                        setNewPlanForm({ ...newPlanForm, candidateEmail: e.target.value })
                      }
                      placeholder="sarah.miller@example.com"
                      className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[var(--text-secondary)] mb-1">Role Title *</label>
                    <input
                      type="text"
                      required
                      value={newPlanForm.roleTitle}
                      onChange={(e) =>
                        setNewPlanForm({ ...newPlanForm, roleTitle: e.target.value })
                      }
                      placeholder="Senior Full Stack Engineer"
                      className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--text-secondary)] mb-1">Department</label>
                    <input
                      type="text"
                      value={newPlanForm.department}
                      onChange={(e) =>
                        setNewPlanForm({ ...newPlanForm, department: e.target.value })
                      }
                      className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[var(--text-secondary)] mb-1">Work Model</label>
                    <select
                      value={newPlanForm.workModel}
                      onChange={(e) =>
                        setNewPlanForm({ ...newPlanForm, workModel: e.target.value as any })
                      }
                      className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-emerald-500"
                    >
                      <option value="REMOTE">Remote</option>
                      <option value="HYBRID">Hybrid</option>
                      <option value="ON_SITE">On-Site</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[var(--text-secondary)] mb-1">Start Date</label>
                    <input
                      type="date"
                      value={newPlanForm.startDate}
                      onChange={(e) =>
                        setNewPlanForm({ ...newPlanForm, startDate: e.target.value })
                      }
                      className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[var(--text-secondary)] mb-1">Onboarding Mentor (Optional)</label>
                    <input
                      type="text"
                      value={newPlanForm.mentorName}
                      onChange={(e) =>
                        setNewPlanForm({ ...newPlanForm, mentorName: e.target.value })
                      }
                      placeholder="Alex Rivera"
                      className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--text-secondary)] mb-1">Mentor Email (Optional)</label>
                    <input
                      type="email"
                      value={newPlanForm.mentorEmail}
                      onChange={(e) =>
                        setNewPlanForm({ ...newPlanForm, mentorEmail: e.target.value })
                      }
                      placeholder="alex@company.com"
                      className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="px-4 py-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busyAction === 'create'}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                  >
                    {busyAction === 'create' ? 'Creating...' : 'Create 9-Step Checklist'}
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

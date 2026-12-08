'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import {
  AlertCircle,
  BarChart3,
  Briefcase,
  Calendar,
  CheckCircle2,
  FileJson,
  FileText,
  Filter,
  RefreshCw,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { CountUpNumber, GlassSkeleton, SpotlightCard } from '@/components/ui/MotionPrimitives';

const CHART_COLORS = [
  '#3B82F6',
  '#6366F1',
  '#10B981',
  '#F59E0B',
  '#8B5CF6',
  '#EF4444',
  '#06B6D4',
];

function EmptyChart({ message = 'No records match the selected filters.' }: { message?: string }) {
  return (
    <div className="h-[260px] flex flex-col items-center justify-center text-center border border-dashed border-[var(--border-subtle)] rounded-xl px-4">
      <BarChart3 className="w-8 h-8 text-slate-600 mb-2" />
      <p className="text-xs text-[var(--text-muted)]">{message}</p>
    </div>
  );
}

export default function AnalyticsPage() {
  return (
    <ProtectedRoute
      allowedRoles={[
        'HR',
        'RECRUITER',
        'HIRING_MANAGER',
        'INTERVIEWER',
        'CANDIDATE',
        'ADMIN',
      ]}
    >
      <AppShell>
        <AnalyticsPageContent />
      </AppShell>
    </ProtectedRoute>
  );
}

function AnalyticsPageContent() {
  const { user } = useAuth();
  const role = user?.role;

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [startDate, setStartDate] = useState(
    new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  );
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [company, setCompany] = useState('ALL');
  const [department, setDepartment] = useState('ALL');
  const [jobId, setJobId] = useState('ALL');
  const [status, setStatus] = useState('ALL');

  const isStaff =
    role === 'HR' ||
    role === 'RECRUITER' ||
    role === 'HIRING_MANAGER' ||
    role === 'ADMIN';

  const fetchAnalytics = useCallback(async () => {
    if (!role) return;
    try {
      setLoading(true);
      setError(null);

      if (role === 'CANDIDATE') {
        const res = await api.get('/analytics/candidate');
        setData(res.data?.data ?? res.data);
      } else if (role === 'INTERVIEWER') {
        const res = await api.get('/analytics/interviewer');
        setData(res.data?.data ?? res.data);
      } else {
        const params = new URLSearchParams({ startDate, endDate });
        if (company !== 'ALL') params.set('company', company);
        if (department !== 'ALL') params.set('department', department);
        if (jobId !== 'ALL') params.set('jobId', jobId);
        if (status !== 'ALL') params.set('status', status);

        const res = await api.get(`/analytics/summary?${params.toString()}`);
        setData(res.data?.data ?? res.data);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load analytics data.');
    } finally {
      setLoading(false);
    }
  }, [role, startDate, endDate, company, department, jobId, status]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const handleExport = async (format: 'csv' | 'pdf' | 'json') => {
    try {
      const params = new URLSearchParams({ startDate, endDate, format });
      if (company !== 'ALL') params.set('company', company);
      if (department !== 'ALL') params.set('department', department);
      if (jobId !== 'ALL') params.set('jobId', jobId);
      if (status !== 'ALL') params.set('status', status);

      const response = await api.get(`/analytics/export?${params.toString()}`, {
        responseType: 'blob',
      });
      const mimeType =
        format === 'pdf'
          ? 'application/pdf'
          : format === 'csv'
          ? 'text/csv;charset=utf-8'
          : 'application/json';
      const url = window.URL.createObjectURL(new Blob([response.data], { type: mimeType }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `ai-smart-recruitment-analytics.${format}`);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.message || 'Export failed.');
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-6 pb-12">
        <GlassSkeleton className="h-24 rounded-2xl" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <GlassSkeleton key={i} className="h-20" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <GlassSkeleton className="h-72 rounded-2xl" />
          <GlassSkeleton className="h-72 rounded-2xl" />
        </div>
      </div>
    );
  }

  // Candidate Scoped Analytics
  if (role === 'CANDIDATE') {
    const m = data?.metrics || {};
    const statusDist = data?.statusDistribution || [];
    return (
      <div className="space-y-6 pb-12">
        <div className="flex items-center justify-between bg-gradient-to-r from-blue-950/40 via-slate-900/70 to-indigo-950/40 p-6 rounded-2xl border border-blue-900/30">
          <div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 uppercase">
              Personal Candidate Metrics
            </span>
            <h1 className="text-2xl font-bold text-[var(--text-primary)] mt-1">My Application Analytics</h1>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Real-time overview of your submitted applications, scheduled interviews, and AI match scores.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchAnalytics}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-xs text-[var(--text-primary)] border border-[var(--border-subtle)]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            { label: 'Total Applications', value: m.totalApplications ?? 0 },
            { label: 'Shortlisted', value: m.shortlisted ?? 0 },
            { label: 'Scheduled Interviews', value: m.scheduledInterviews ?? 0 },
            { label: 'Offers Received', value: m.offersReceived ?? 0 },
            { label: 'Avg AI Match', value: `${m.avgAiMatch ?? 0}%` },
          ].map((kpi) => (
            <div key={kpi.label} className="glass-card p-4 rounded-xl border border-[var(--border-subtle)]">
              <p className="text-xs text-[var(--text-muted)]">{kpi.label}</p>
              <p className="text-2xl font-bold text-[var(--text-primary)] mt-1">{kpi.value}</p>
            </div>
          ))}
        </div>

        <div className="glass-panel p-6 rounded-2xl border border-[var(--border-subtle)]">
          <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-4">Your Applications by Stage</h2>
          {statusDist.length === 0 ? (
            <EmptyChart message="Apply to open jobs to visualize your application pipeline." />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={statusDist}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="status" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f8fafc' }} />
                <Bar dataKey="count" fill="#3B82F6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    );
  }

  // Interviewer Scoped Analytics
  if (role === 'INTERVIEWER') {
    const m = data?.metrics || {};
    const byStatus = data?.interviewsByStatus || [];
    return (
      <div className="space-y-6 pb-12">
        <div className="flex items-center justify-between bg-gradient-to-r from-emerald-950/40 via-slate-900/70 to-blue-950/40 p-6 rounded-2xl border border-emerald-900/30">
          <div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 uppercase">
              Interviewer Scope
            </span>
            <h1 className="text-2xl font-bold text-[var(--text-primary)] mt-1">Assigned Interview Analytics</h1>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Track your assigned evaluation queue, completion rate, and average rubric scores.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchAnalytics}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-xs text-[var(--text-primary)] border border-[var(--border-subtle)]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            { label: 'Assigned Interviews', value: m.totalAssigned ?? 0 },
            { label: 'Upcoming / Scheduled', value: m.scheduled ?? 0 },
            { label: 'Completed', value: m.completed ?? 0 },
            { label: 'Completion Rate', value: `${m.completionRate ?? 0}%` },
            { label: 'Avg Feedback Score', value: `${m.avgFeedbackScore ?? 0}/10` },
          ].map((kpi) => (
            <div key={kpi.label} className="glass-card p-4 rounded-xl border border-[var(--border-subtle)]">
              <p className="text-xs text-[var(--text-muted)]">{kpi.label}</p>
              <p className="text-2xl font-bold text-[var(--text-primary)] mt-1">{kpi.value}</p>
            </div>
          ))}
        </div>

        <div className="glass-panel p-6 rounded-2xl border border-[var(--border-subtle)]">
          <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-4">Assigned Interview Status Breakdown</h2>
          {(m.totalAssigned ?? 0) === 0 ? (
            <EmptyChart message="No interviews have been assigned to you yet." />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={byStatus}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="status" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f8fafc' }} />
                <Bar dataKey="count" fill="#10B981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    );
  }

  // Full HR / Recruiter / Admin Analytics
  const m = data?.metrics || {};
  const filterOptions = data?.filterOptions || { departments: [], companies: [], jobs: [] };

  const funnelChartData = data?.funnel
    ? [
        { name: 'Applied', value: data.funnel.applied },
        { name: 'Screened', value: data.funnel.screened },
        { name: 'Interviewed', value: data.funnel.interviewed },
        { name: 'Offered / Hired', value: data.funnel.offered },
        { name: 'Hired', value: data.funnel.hired },
      ]
    : [];

  const interviewChartData = data?.interviewStats
    ? [
        { name: 'Scheduled', count: data.interviewStats.scheduled },
        { name: 'Completed', count: data.interviewStats.completed },
      ]
    : [];

  const selectionChartData = data?.selectionStats
    ? [
        { name: 'Shortlisted', count: data.selectionStats.shortlisted },
        { name: 'Selected / Offered', count: data.selectionStats.selected },
        { name: 'Rejected', count: data.selectionStats.rejected },
      ]
    : [];

  const onboardingChartData = data?.onboardingProgress?.byStatus || [];

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-indigo-950/50 via-slate-900/70 to-blue-950/40 p-6 rounded-2xl border border-indigo-900/30">
        <div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 uppercase font-semibold">
            {role === 'ADMIN' ? 'System-Wide Analytics' : 'Recruitment Analytics'}
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] mt-1 flex items-center gap-2">
            <TrendingUp className="w-6 h-6 text-blue-400" />
            Recruitment Performance &amp; Pipeline Analytics
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Live recruitment metrics for {startDate} to {endDate}. Candidate pool reflects all registered profiles.
          </p>
        </div>

        {isStaff && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={fetchAnalytics}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] text-xs border border-[var(--border-subtle)]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => handleExport('csv')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] text-xs border border-[var(--border-subtle)]"
            >
              <FileText className="w-3.5 h-3.5 text-emerald-400" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => handleExport('pdf')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600/25 hover:bg-indigo-600/40 text-indigo-200 text-xs border border-indigo-500/40 font-medium"
            >
              <FileText className="w-3.5 h-3.5 text-indigo-300" />
              Export PDF
            </button>
            <button
              type="button"
              onClick={() => handleExport('json')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium"
            >
              <FileJson className="w-3.5 h-3.5" />
              Export JSON
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={fetchAnalytics}
            className="px-3 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-200 font-medium"
          >
            Retry
          </button>
        </div>
      )}

      {/* Functional Filter Bar */}
      <div className="glass-panel p-4 rounded-2xl border border-[var(--border-subtle)] space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-blue-400" />
            Analytics Filters
          </span>
          <button
            type="button"
            onClick={() => {
              setCompany('ALL');
              setDepartment('ALL');
              setJobId('ALL');
              setStatus('ALL');
            }}
            className="text-[11px] text-blue-400 hover:underline"
          >
            Reset Filters
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
          <div>
            <label className="block text-[11px] text-[var(--text-muted)] mb-1">Start Date</label>
            <div className="relative">
              <Calendar className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-2.5 pointer-events-none" />
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)] pl-8 pr-2 py-1.5 text-[var(--text-primary)]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-[var(--text-muted)] mb-1">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label className="block text-[11px] text-[var(--text-muted)] mb-1">Organization</label>
            <select
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-[var(--text-primary)]"
            >
              <option value="ALL">All Organizations</option>
              {(filterOptions.companies || []).map((c: string) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-[var(--text-muted)] mb-1">Department</label>
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-[var(--text-primary)]"
            >
              <option value="ALL">All Departments</option>
              {(filterOptions.departments || []).map((d: string) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-[var(--text-muted)] mb-1">Job Position</label>
            <select
              value={jobId}
              onChange={(e) => setJobId(e.target.value)}
              className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-[var(--text-primary)]"
            >
              <option value="ALL">All Positions</option>
              {(filterOptions.jobs || []).map((j: any) => (
                <option key={j.id} value={j.id}>
                  {j.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-[var(--text-muted)] mb-1">Application Stage</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-[var(--text-primary)]"
            >
              <option value="ALL">All Stages</option>
              {['APPLIED', 'SCREENING', 'SHORTLISTED', 'INTERVIEWING', 'OFFERED', 'HIRED', 'REJECTED'].map(
                (st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                )
              )}
            </select>
          </div>
        </div>
      </div>

      {/* 13 Real Database Metrics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-7 gap-3">
        {[
          { label: 'Total Jobs', value: m.totalJobs ?? 0, icon: Briefcase, color: 'text-blue-400' },
          { label: 'Active Jobs', value: m.activeJobs ?? 0, icon: CheckCircle2, color: 'text-emerald-400' },
          { label: 'Draft Jobs', value: m.draftJobs ?? 0, icon: FileText, color: 'text-amber-400' },
          { label: 'Closed Jobs', value: m.closedJobs ?? 0, icon: Briefcase, color: 'text-[var(--text-muted)]' },
          { label: 'Candidate Pool (All-Time)', value: m.totalCandidates ?? 0, icon: Users, color: 'text-cyan-400' },
          { label: 'Applications (Period)', value: m.totalApplications ?? 0, icon: TrendingUp, color: 'text-indigo-400' },
          { label: 'Shortlisted', value: m.shortlistedCandidates ?? 0, icon: UserCheck, color: 'text-purple-400' },
          { label: 'Scheduled Int.', value: m.scheduledInterviews ?? 0, icon: Calendar, color: 'text-blue-300' },
          { label: 'Completed Int.', value: m.completedInterviews ?? 0, icon: CheckCircle2, color: 'text-emerald-300' },
          { label: 'Selected', value: m.selectedCandidates ?? 0, icon: Sparkles, color: 'text-emerald-400' },
          { label: 'Rejected', value: m.rejectedCandidates ?? 0, icon: AlertCircle, color: 'text-red-400' },
          { label: 'Offers Released', value: m.offersReleased ?? 0, icon: FileText, color: 'text-amber-300' },
          { label: 'Onboarded', value: m.candidatesOnboarded ?? 0, icon: UserCheck, color: 'text-emerald-400' },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <SpotlightCard key={card.label} className="glass-card p-3.5 rounded-xl border border-[var(--border-subtle)]">
              <div className="flex items-center justify-between text-[var(--text-muted)] mb-1.5">
                <span className="text-[11px] font-medium truncate">{card.label}</span>
                <Icon className={`w-3.5 h-3.5 shrink-0 ${card.color}`} />
              </div>
              <p className="text-xl font-bold text-[var(--text-primary)]">
                <CountUpNumber value={card.value} />
              </p>
            </SpotlightCard>
          );
        })}
      </div>

      {/* 10 Real Recharts Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Recruitment Funnel */}
        <div className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)]">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">1. Recruitment Funnel (Stage Progression)</h2>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
              Cumulative applications reaching each milestone in the selected period (stages overlap as candidates advance).
            </p>
          </div>
          {funnelChartData.every((d) => d.value === 0) ? (
            <EmptyChart />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={funnelChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f8fafc' }} />
                <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                  {funnelChartData.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* 2. Applications Over Time */}
        <div className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)]">
          <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-4">2. Applications Over Time</h2>
          {(data?.applicationsOverTime || []).length === 0 ? (
            <EmptyChart />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={data.applicationsOverTime}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f8fafc' }} />
                <Line type="monotone" dataKey="applications" stroke="#3B82F6" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* 3. Job-Wise Application Distribution */}
        <div className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)]">
          <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-4">3. Job-Wise Application Distribution</h2>
          {(data?.jobDistribution || []).length === 0 ? (
            <EmptyChart />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={data.jobDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="title" stroke="#94a3b8" fontSize={10} interval={0} angle={-18} textAnchor="end" height={60} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f8fafc' }} />
                <Bar dataKey="applications" fill="#6366F1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* 4. Application Status Distribution */}
        <div className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)]">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">4. Application Status Distribution (Current Stage)</h2>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
              Mutually exclusive current stage across {m.totalApplications ?? 0} applications in range.
            </p>
          </div>
          {(data?.statusDistribution || []).every((s: any) => s.count === 0) ? (
            <EmptyChart />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={(data?.statusDistribution || []).filter((s: any) => s.count > 0)}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  label={(entry: any) => `${entry.status}: ${entry.count}`}
                >
                  {(data?.statusDistribution || []).map((_: any, i: number) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f8fafc' }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* 5. Interview Completion Rate */}
        <div className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">5. Interview Completion Rate</h2>
            <span className="text-xs font-mono text-emerald-300 bg-emerald-500/15 px-2.5 py-0.5 rounded-full border border-emerald-500/30">
              {data?.interviewStats?.completionRate ?? 0}% Completed
            </span>
          </div>
          {(data?.interviewStats?.total ?? 0) === 0 ? (
            <EmptyChart message="No interviews recorded in this range." />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={interviewChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f8fafc' }} />
                <Bar dataKey="count" fill="#10B981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* 6. Candidate Selection Rate */}
        <div className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">6. Candidate Selection Rate</h2>
            <span className="text-xs font-mono text-blue-300 bg-blue-500/15 px-2.5 py-0.5 rounded-full border border-blue-500/30">
              {data?.selectionStats?.selectionRate ?? 0}% Selection Rate
            </span>
          </div>
          {selectionChartData.every((d) => d.count === 0) ? (
            <EmptyChart />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={selectionChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f8fafc' }} />
                <Bar dataKey="count" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* 7. Skill Distribution */}
        <div className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)]">
          <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-4">7. Top Candidate Skill Distribution</h2>
          {(data?.skillDistribution || []).length === 0 ? (
            <EmptyChart />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={data.skillDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="skill" stroke="#94a3b8" fontSize={10} interval={0} angle={-20} textAnchor="end" height={55} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f8fafc' }} />
                <Bar dataKey="count" fill="#06B6D4" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* 8. AI Matching Score Distribution */}
        <div className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)]">
          <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-4">8. AI Matching Score Distribution</h2>
          {(data?.scoreDistribution || []).every((b: any) => b.count === 0) ? (
            <EmptyChart message="Run AI screening on candidates to populate score distributions." />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={data.scoreDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="range" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f8fafc' }} />
                <Bar dataKey="count" fill="#F59E0B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* 9. Department-Wise Hiring */}
        <div className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)]">
          <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-4">9. Department-Wise Hiring</h2>
          {(data?.departmentHiring || []).length === 0 ? (
            <EmptyChart />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={data.departmentHiring}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="department" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f8fafc' }} />
                <Legend />
                <Bar dataKey="applications" name="Applications" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="hired" name="Hired" fill="#10B981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* 10. Onboarding Progress */}
        <div className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">10. Onboarding Progress</h2>
            <span className="text-xs font-mono text-indigo-300 bg-indigo-500/15 px-2.5 py-0.5 rounded-full border border-indigo-500/30">
              {data?.onboardingProgress?.avgProgress ?? 0}% Avg Completion ({data?.onboardingProgress?.totalPlans ?? 0} Plans)
            </span>
          </div>
          {(data?.onboardingProgress?.totalPlans ?? 0) === 0 ? (
            <EmptyChart message="No onboarding plans provisioned yet. Hired candidates will populate this chart." />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={onboardingChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="status" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f8fafc' }} />
                <Bar dataKey="count" fill="#6366F1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}

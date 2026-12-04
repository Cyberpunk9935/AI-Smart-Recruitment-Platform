'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  Briefcase,
  Sparkles,
  CalendarCheck,
  TrendingUp,
  ArrowRight,
  Clock,
  AlertCircle,
  Video,
  Plus,
  Target,
} from 'lucide-react';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { DashboardSummary } from '@/types';

export default function RecruiterDashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const res = await api.getDashboardSummary();
      setData(res);
      setError(null);
    } catch (err: any) {
      console.error('Failed to load recruiter dashboard:', err);
      setError(err.message || 'Failed to connect to backend server');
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
    screenedCandidates: 0,
    avgScore: 0,
    avgMatchRate: 0,
  };

  const pipeline = data?.pipeline?.applications || {};

  return (
    <ProtectedRoute allowedRoles={['RECRUITER', 'HR', 'HIRING_MANAGER', 'ADMIN']}>
      <AppShell>
        <div className="space-y-8 pb-12">
          {/* Header & Quick Action Banner */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-blue-950/40 via-slate-900/60 to-purple-950/30 p-6 rounded-2xl border border-blue-900/30">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 uppercase font-semibold">
                  Recruiter Console
                </span>
                <span className="text-xs text-slate-400">• Active Talent Pipeline</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                Recruitment Executive Dashboard
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                Real-time candidate pipeline, AI resume match intelligence, and interview scheduling.
              </p>
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <Link
                href="/jobs?action=create"
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Post New Job
              </Link>
              <Link
                href="/candidates?action=add"
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Candidate
              </Link>
              <Link
                href="/screening"
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-medium shadow-md shadow-blue-500/20 transition-all"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Run AI Screening
              </Link>
            </div>
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Note: {error}</span>
            </div>
          )}

          {/* KPI Metric Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="glass-card p-4 rounded-xl border border-slate-800/80 hover:border-slate-700 transition-all">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium">Candidates</span>
                <Users className="w-4 h-4 text-blue-400" />
              </div>
              <p className="text-2xl font-bold text-white">{metrics.totalCandidates}</p>
              <p className="text-[11px] text-slate-400 mt-1">All-time talent pool</p>
            </div>

            <div className="glass-card p-4 rounded-xl border border-slate-800/80 hover:border-slate-700 transition-all">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium">Active Jobs</span>
                <Briefcase className="w-4 h-4 text-indigo-400" />
              </div>
              <p className="text-2xl font-bold text-white">{metrics.activeJobs}</p>
              <p className="text-[11px] text-slate-400 mt-1">{metrics.totalJobs} total postings</p>
            </div>

            <div className="glass-card p-4 rounded-xl border border-slate-800/80 hover:border-slate-700 transition-all">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium">Applications</span>
                <Target className="w-4 h-4 text-purple-400" />
              </div>
              <p className="text-2xl font-bold text-white">{metrics.totalApplications}</p>
              <p className="text-[11px] text-slate-400 mt-1">Past 365 days</p>
            </div>

            <div className="glass-card p-4 rounded-xl border border-slate-800/80 hover:border-slate-700 transition-all">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium">Interviews</span>
                <CalendarCheck className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-2xl font-bold text-white">{metrics.totalInterviews}</p>
              <p className="text-[11px] text-slate-400 mt-1">Scheduled / held</p>
            </div>

            <div className="glass-card p-4 rounded-xl border border-slate-800/80 hover:border-slate-700 transition-all">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium">AI Match Rate</span>
                <Sparkles className="w-4 h-4 text-cyan-400" />
              </div>
              <p className="text-2xl font-bold text-cyan-400">{metrics.avgMatchRate}%</p>
              <p className="text-[11px] text-slate-400 mt-1">Avg candidate match</p>
            </div>

            <div className="glass-card p-4 rounded-xl border border-slate-800/80 hover:border-slate-700 transition-all">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium">Avg Fit Score</span>
                <TrendingUp className="w-4 h-4 text-amber-400" />
              </div>
              <p className="text-2xl font-bold text-amber-400">{metrics.avgScore}/100</p>
              <p className="text-[11px] text-slate-400 mt-1">Screening quality</p>
            </div>
          </div>

          {/* Application Funnel Stages */}
          <div className="glass-panel p-6 rounded-2xl border border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-semibold text-white">Application Status Breakdown</h2>
                <p className="text-xs text-slate-400">
                  Exclusive current stage across {metrics.totalApplications} applications (past 365 days)
                  {typeof data?.funnel?.screened === 'number'
                    ? ` • ${data.funnel.screened} AI-screened across all stages`
                    : ''}
                </p>
              </div>
              <Link href="/candidates" className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1">
                View All Candidates <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              {[
                { label: 'Applied', key: 'APPLIED', color: 'border-blue-500/40 bg-blue-500/10 text-blue-400' },
                { label: 'Screening', key: 'SCREENING', color: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-400' },
                { label: 'Shortlisted', key: 'SHORTLISTED', color: 'border-indigo-500/40 bg-indigo-500/10 text-indigo-400' },
                { label: 'Interviewing', key: 'INTERVIEWING', color: 'border-purple-500/40 bg-purple-500/10 text-purple-400' },
                { label: 'Offered', key: 'OFFERED', color: 'border-amber-500/40 bg-amber-500/10 text-amber-400' },
                { label: 'Hired', key: 'HIRED', color: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400' },
                { label: 'Rejected', key: 'REJECTED', color: 'border-slate-600/40 bg-slate-800/40 text-slate-400' },
              ].map((stage) => {
                const count = pipeline[stage.key] || 0;
                return (
                  <div
                    key={stage.key}
                    className={`p-3.5 rounded-xl border ${stage.color} flex flex-col items-center justify-center text-center`}
                  >
                    <span className="text-2xl font-bold tracking-tight">{count}</span>
                    <span className="text-xs font-medium uppercase tracking-wider mt-1 opacity-90">
                      {stage.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Grid: Recent Applications & Upcoming Interviews */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-panel p-6 rounded-2xl border border-slate-800 flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-blue-400" />
                  Recent Applications
                </h2>
                <Link href="/candidates" className="text-xs text-blue-400 hover:text-blue-300">
                  Manage
                </Link>
              </div>

              {data?.recentApplications && data.recentApplications.length > 0 ? (
                <div className="divide-y divide-slate-800/60 flex-1">
                  {data.recentApplications.map((app) => (
                    <div key={app.id} className="py-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-100 truncate">
                          {app.candidate?.firstName} {app.candidate?.lastName}
                        </p>
                        <p className="text-xs text-slate-400 truncate">
                          Applied for <span className="text-slate-300">{app.job?.title}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-blue-500/20 text-blue-300 border border-blue-500/30">
                          {app.status}
                        </span>
                        <Link
                          href={`/screening?applicationId=${encodeURIComponent(app.id)}&candidateId=${encodeURIComponent(app.candidateId || app.candidate?.id || '')}&jobId=${encodeURIComponent(app.jobId || app.job?.id || '')}`}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white"
                          title="Run AI Screen"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400 text-xs">
                  <Users className="w-8 h-8 text-slate-400 mb-2" />
                  No applications submitted yet.
                </div>
              )}
            </div>

            <div className="glass-panel p-6 rounded-2xl border border-slate-800 flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-white flex items-center gap-2">
                  <CalendarCheck className="w-4 h-4 text-emerald-400" />
                  Upcoming Interviews
                </h2>
                <Link href="/interviews?action=schedule" className="text-xs text-blue-400 hover:text-blue-300">
                  Schedule
                </Link>
              </div>

              {data?.upcomingInterviews && data.upcomingInterviews.length > 0 ? (
                <div className="divide-y divide-slate-800/60 flex-1">
                  {data.upcomingInterviews.map((interview) => (
                    <div key={interview.id} className="py-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-100 truncate">
                          {interview.candidate?.firstName} {interview.candidate?.lastName}
                        </p>
                        <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                          <span className="text-purple-400 font-medium">{interview.type}</span>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3 text-slate-400" />
                            {new Date(interview.scheduledDate).toLocaleDateString()} at{' '}
                            {new Date(interview.scheduledDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>
                      {interview.meetingLink && (
                        <a
                          href={interview.meetingLink}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 text-xs font-medium transition-colors shrink-0"
                        >
                          <Video className="w-3 h-3" />
                          Join
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400 text-xs">
                  <CalendarCheck className="w-8 h-8 text-slate-400 mb-2" />
                  No upcoming interviews scheduled.
                </div>
              )}
            </div>
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}

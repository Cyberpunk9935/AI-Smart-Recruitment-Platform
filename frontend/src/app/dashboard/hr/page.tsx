'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  Briefcase,
  TrendingUp,
  Building2,
  ShieldAlert,
  BarChart3,
  UserCheck,
  ArrowRight,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';

export default function HrDashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchHrOverview();
  }, []);

  const fetchHrOverview = async () => {
    try {
      setLoading(true);
      const summary = await api.getDashboardSummary().catch(() => null);
      setData(summary);
      setError(null);
    } catch (err: any) {
      console.error('Failed to load HR dashboard:', err);
      setError(err.message || 'Failed to load workforce analytics');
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
    avgScore: 0,
    avgMatchRate: 0,
  };

  return (
    <ProtectedRoute allowedRoles={['HR', 'HIRING_MANAGER', 'ADMIN']}>
      <AppShell>
        <div className="space-y-8 pb-12">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-purple-950/50 via-slate-900/60 to-indigo-950/40 p-6 rounded-2xl border border-purple-900/40">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 uppercase font-semibold">
                  HR Executive Suite
                </span>
                <span className="text-xs text-slate-400">• Organization Workforce & Compliance</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                HR Workforce & Recruitment Overview
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                Monitor headcount metrics, talent pipeline velocity, recruiter assignments, and diversity analytics.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Link
                href="/analytics"
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-medium shadow-md shadow-purple-500/20 transition-all"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                Advanced Analytics
              </Link>
            </div>
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Key Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="glass-card p-4 rounded-xl border border-slate-800">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium">Total Talent Pool</span>
                <Users className="w-4 h-4 text-blue-400" />
              </div>
              <p className="text-2xl font-bold text-white">{metrics.totalCandidates}</p>
              <p className="text-[11px] text-slate-400 mt-1">Registered candidates</p>
            </div>

            <div className="glass-card p-4 rounded-xl border border-slate-800">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium">Active Openings</span>
                <Briefcase className="w-4 h-4 text-indigo-400" />
              </div>
              <p className="text-2xl font-bold text-white">{metrics.activeJobs}</p>
              <p className="text-[11px] text-slate-400 mt-1">{metrics.totalJobs} total jobs</p>
            </div>

            <div className="glass-card p-4 rounded-xl border border-slate-800">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium">Screened Quality</span>
                <Sparkles className="w-4 h-4 text-cyan-400" />
              </div>
              <p className="text-2xl font-bold text-cyan-400">{metrics.avgScore}/100</p>
              <p className="text-[11px] text-slate-400 mt-1">Average screening score</p>
            </div>

            <div className="glass-card p-4 rounded-xl border border-slate-800">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium">Scheduled Interviews</span>
                <UserCheck className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-2xl font-bold text-emerald-400">{metrics.scheduledInterviews ?? 0}</p>
              <p className="text-[11px] text-slate-400 mt-1">{metrics.totalApplications} applications in period</p>
            </div>
          </div>

          {/* Quick Links / Modules */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center border border-blue-500/30">
                <Users className="w-5 h-5" />
              </div>
              <h2 className="text-base font-semibold text-white">Recruiter Team Oversight</h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                Manage recruiter allocations, review candidate assignment distribution across active recruiting personnel.
              </p>
              <Link href="/candidates" className="text-xs text-blue-400 hover:text-blue-300 font-medium flex items-center gap-1 pt-2">
                View Candidate Directory <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-purple-500/20 text-purple-400 flex items-center justify-center border border-purple-500/30">
                <BarChart3 className="w-5 h-5" />
              </div>
              <h2 className="text-base font-semibold text-white">Workforce Analytics & Funnel</h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                Inspect conversion rates through screening, interviewing, offer stage, and source channel efficiency.
              </p>
              <Link href="/analytics" className="text-xs text-purple-400 hover:text-purple-300 font-medium flex items-center gap-1 pt-2">
                Open Analytics Suite <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30">
                <Briefcase className="w-5 h-5" />
              </div>
              <h2 className="text-base font-semibold text-white">Job Requisition Approvals</h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                Review and approve new department hiring requisitions, salary budget tiers, and role descriptions.
              </p>
              <Link href="/jobs" className="text-xs text-emerald-400 hover:text-emerald-300 font-medium flex items-center gap-1 pt-2">
                Manage Job Postings <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}

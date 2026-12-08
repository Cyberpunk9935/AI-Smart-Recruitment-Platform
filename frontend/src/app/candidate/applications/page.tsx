'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { api } from '@/lib/api';
import { Application } from '@/types';
import { FileText, Building, RefreshCw } from 'lucide-react';

export default function CandidateApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadApps = async () => {
    try {
      setLoading(true);
      const res = await api.getApplications({ limit: 100 });
      const list = Array.isArray(res) ? res : (res as any)?.applications || [];
      setApplications(list);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to load applications');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApps();
  }, []);

  return (
    <ProtectedRoute allowedRoles={['CANDIDATE', 'ADMIN']}>
      <AppShell>
        <div className="space-y-6 pb-12 max-w-4xl mx-auto">
          <div className="flex items-center justify-between bg-gradient-to-r from-blue-950/40 via-slate-900/60 to-indigo-950/40 p-6 rounded-2xl border border-blue-900/30">
            <div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 uppercase font-semibold">
                Application Tracking
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] mt-1">
                My Applications &amp; Hiring Pipeline
              </h1>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Track real-time status updates across all your submitted job applications.
              </p>
            </div>
            <button
              type="button"
              onClick={loadApps}
              className="px-3.5 py-2 rounded-xl bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] text-xs flex items-center gap-1.5 border border-[var(--border-subtle)]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
              {error}
            </div>
          )}

          {loading ? (
            <p className="py-10 text-center text-xs text-[var(--text-muted)]">Loading applications...</p>
          ) : applications.length === 0 ? (
            <div className="glass-panel p-10 rounded-2xl border border-[var(--border-subtle)] text-center text-xs text-[var(--text-muted)] space-y-2">
              <FileText className="w-9 h-9 text-slate-500 mx-auto" />
              <p>You haven&apos;t applied to any jobs yet.</p>
              <Link href="/candidate/jobs" className="text-blue-400 hover:underline inline-block">
                Browse Open Jobs →
              </Link>
            </div>
          ) : (
            <div className="space-y-4 text-xs">
              {applications.map((app) => (
                <div
                  key={app.id}
                  className="glass-panel p-6 rounded-2xl border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                      {app.job?.title || 'Job Opening'}
                    </h2>
                    <p className="text-[var(--text-muted)] flex items-center gap-1.5">
                      <Building className="w-3.5 h-3.5 text-blue-400" />
                      {app.job?.department || 'Engineering'} • Applied on{' '}
                      {new Date(app.appliedAt).toLocaleDateString()}
                    </p>
                    <p className="text-[11px] text-emerald-400 font-mono">
                      Current Stage: {app.status}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] font-mono px-2.5 py-1 rounded-lg bg-blue-500/20 text-blue-300 font-semibold border border-blue-500/30">
                      {app.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}

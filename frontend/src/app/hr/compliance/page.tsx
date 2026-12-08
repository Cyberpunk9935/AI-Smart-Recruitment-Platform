'use client';

import React, { useEffect, useState } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { api } from '@/lib/api';
import { AuditLogRecord } from '@/types';
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Lock,
  RefreshCw,
  AlertCircle,
  Download,
} from 'lucide-react';

export default function ComplianceAuditPage() {
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [eventFilter, setEventFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.get('/admin/compliance-logs?limit=100');
      setAuditLogs(res.data?.data ?? []);
    } catch (err: any) {
      setError(err.message || 'Failed to load compliance audit trail.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const handleExport = async (format: 'csv' | 'pdf') => {
    try {
      setExporting(format);
      setError(null);
      const params = new URLSearchParams({ format, limit: '250' });
      if (eventFilter !== 'ALL') params.set('event', eventFilter);

      const response = await api.get(`/admin/compliance-export?${params.toString()}`, {
        responseType: 'blob',
      });
      const mime = format === 'pdf' ? 'application/pdf' : 'text/csv;charset=utf-8';
      const url = window.URL.createObjectURL(new Blob([response.data], { type: mime }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `compliance-audit-report.${format}`);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.message || `Failed to export ${format.toUpperCase()} report.`);
    } finally {
      setExporting(null);
    }
  };

  const distinctEvents = Array.from(new Set(auditLogs.map((l) => l.event))).sort();
  const visibleLogs =
    eventFilter === 'ALL' ? auditLogs : auditLogs.filter((l) => l.event === eventFilter);
  const flaggedCount = visibleLogs.filter((l) => l.statusCode >= 400).length;

  return (
    <ProtectedRoute allowedRoles={['HR', 'ADMIN']}>
      <AppShell>
        <div className="space-y-6 pb-12 max-w-6xl mx-auto">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-indigo-950/40 via-slate-900/65 to-blue-950/40 p-6 rounded-2xl border border-indigo-900/30">
            <div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 uppercase font-semibold">
                Governance &amp; Security
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] mt-1">
                Compliance &amp; Audit Center
              </h1>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Live platform governance logs, access control tracking, and downloadable CSV/PDF audit reports.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={loadLogs}
                className="px-3 py-2 rounded-xl bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => handleExport('csv')}
                className="px-3 py-2 rounded-xl bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <FileText className="w-3.5 h-3.5 text-emerald-400" />
                {exporting === 'csv' ? 'Exporting...' : 'Export CSV'}
              </button>
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => handleExport('pdf')}
                className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <Download className="w-3.5 h-3.5" />
                {exporting === 'pdf' ? 'Exporting...' : 'Export PDF Report'}
              </button>
            </div>
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)] space-y-1">
              <p className="text-xs text-[var(--text-muted)]">Compliance Standard</p>
              <p className="text-lg font-bold text-emerald-400 flex items-center gap-1.5">
                <ShieldCheck className="w-5 h-5" />
                EEOC &amp; GDPR
              </p>
            </div>
            <div className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)] space-y-1">
              <p className="text-xs text-[var(--text-muted)]">Audited Events Loaded</p>
              <p className="text-2xl font-bold text-[var(--text-primary)] font-mono">{visibleLogs.length}</p>
            </div>
            <div className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)] space-y-1">
              <p className="text-xs text-[var(--text-muted)]">Denied / Error Events</p>
              <p className="text-2xl font-bold text-amber-400 font-mono">{flaggedCount}</p>
            </div>
            <div className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)] space-y-1">
              <p className="text-xs text-[var(--text-muted)]">Distinct Event Types</p>
              <p className="text-2xl font-bold text-blue-400 font-mono">{distinctEvents.length}</p>
            </div>
          </div>

          <div className="glass-panel rounded-2xl border border-[var(--border-subtle)] overflow-hidden text-xs">
            <div className="p-4 border-b border-[var(--border-subtle)] font-semibold text-[var(--text-primary)] flex flex-wrap items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-purple-400" /> Live System Audit Logs &amp; Access Trail
              </span>
              <select
                value={eventFilter}
                onChange={(e) => setEventFilter(e.target.value)}
                className="rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-primary)] font-normal"
              >
                <option value="ALL">All Event Types ({auditLogs.length})</option>
                {distinctEvents.map((ev) => (
                  <option key={ev} value={ev}>
                    {ev}
                  </option>
                ))}
              </select>
            </div>

            {loading ? (
              <div className="p-8 text-center text-[var(--text-muted)]">Loading system audit trail...</div>
            ) : visibleLogs.length === 0 ? (
              <div className="p-10 text-center text-[var(--text-muted)]">
                No audit events match the selected filter.
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {visibleLogs.map((log) => {
                  const isFlagged = log.statusCode >= 400;
                  return (
                    <div
                      key={log.id}
                      className="p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 hover:bg-[var(--bg-surface-elevated)] transition-colors"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[10px] text-purple-300 bg-purple-500/10 px-2 py-0.5 rounded border border-purple-500/20">
                            {log.event}
                          </span>
                          <span className="font-mono text-[10px] text-[var(--text-muted)]">
                            {log.method} {log.endpoint}
                          </span>
                        </div>
                        {log.reason && <p className="text-[var(--text-primary)] font-medium">{log.reason}</p>}
                        <p className="text-[var(--text-muted)]">
                          Actor: <span className="text-[var(--text-primary)]">{log.userEmail || 'SYSTEM'}</span>
                          {log.role ? ` (${log.role})` : ''} &bull; Timestamp:{' '}
                          <span className="text-[var(--text-secondary)]">
                            {new Date(log.timestamp).toLocaleString()}
                          </span>
                        </p>
                      </div>
                      <div className="shrink-0">
                        <span
                          className={`px-2.5 py-1 rounded-full font-semibold text-[10px] flex items-center gap-1 ${
                            isFlagged
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                              : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          }`}
                        >
                          {isFlagged ? (
                            <AlertTriangle className="w-3 h-3" />
                          ) : (
                            <CheckCircle2 className="w-3 h-3" />
                          )}
                          HTTP {log.statusCode}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}

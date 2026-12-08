'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { api } from '@/lib/api';
import { Bell, CheckCircle2, CalendarCheck, FileText } from 'lucide-react';

export default function CandidateNotificationsPage() {
  const [items, setItems] = useState<Array<{ title: string; desc: string; time: string; href: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.getApplications({ limit: 20 }).catch(() => ({ applications: [] })),
      api.getInterviews().catch(() => []),
      api.getOnboardingDocuments().catch(() => []),
    ])
      .then(([appsRes, intsRes, docsRes]) => {
        const apps = Array.isArray(appsRes) ? appsRes : (appsRes as any)?.applications || [];
        const ints = Array.isArray(intsRes) ? intsRes : (intsRes as any)?.interviews || [];
        const docs = Array.isArray(docsRes) ? docsRes : [];

        const list: Array<{ title: string; desc: string; time: string; href: string }> = [];
        ints.forEach((i: any) => {
          list.push({
            title: `Interview ${i.status}: ${i.type}`,
            desc: `${i.application?.job?.title || 'Role'} scheduled for ${new Date(i.scheduledDate).toLocaleString()}`,
            time: new Date(i.createdAt || i.scheduledDate).toLocaleDateString(),
            href: '/candidate/interviews',
          });
        });
        apps.forEach((a: any) => {
          list.push({
            title: `Application Status: ${a.status}`,
            desc: `${a.job?.title || 'Job Opening'} (${a.job?.department || ''})`,
            time: new Date(a.updatedAt || a.appliedAt).toLocaleDateString(),
            href: '/candidate/applications',
          });
        });
        docs.forEach((d: any) => {
          list.push({
            title: `Onboarding Document ${d.status}`,
            desc: `${d.docType}: ${d.fileName}`,
            time: new Date(d.updatedAt || d.createdAt).toLocaleDateString(),
            href: '/dashboard/candidate',
          });
        });
        setItems(list);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <ProtectedRoute allowedRoles={['CANDIDATE', 'ADMIN']}>
      <AppShell>
        <div className="space-y-6 pb-12 max-w-4xl mx-auto">
          <div className="flex items-center justify-between bg-gradient-to-r from-blue-950/40 via-slate-900/65 to-indigo-950/40 p-6 rounded-2xl border border-blue-900/30">
            <div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 uppercase font-semibold">
                Alerts &amp; Updates
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] mt-1">Notifications</h1>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Live updates from your job applications, interview schedule, and onboarding submissions.
              </p>
            </div>
          </div>

          {loading ? (
            <p className="py-10 text-center text-xs text-[var(--text-muted)]">Loading activity alerts...</p>
          ) : items.length === 0 ? (
            <div className="glass-panel p-10 rounded-2xl border border-[var(--border-subtle)] text-center text-xs text-[var(--text-muted)]">
              <Bell className="w-8 h-8 text-slate-500 mx-auto mb-2" />
              No notifications yet. Activity from applications and interviews will appear here.
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              {items.map((n, i) => (
                <Link
                  key={i}
                  href={n.href}
                  className="p-4 rounded-2xl border glass-panel border-[var(--border-subtle)] hover:border-blue-500/40 flex items-start gap-4 transition-colors"
                >
                  <div className="w-9 h-9 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0 mt-0.5">
                    {n.title.includes('Interview') ? (
                      <CalendarCheck className="w-4 h-4" />
                    ) : n.title.includes('Document') ? (
                      <FileText className="w-4 h-4" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-[var(--text-primary)]">{n.title}</p>
                      <span className="text-[10px] text-[var(--text-muted)] font-mono">{n.time}</span>
                    </div>
                    <p className="text-[var(--text-muted)] mt-0.5">{n.desc}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}

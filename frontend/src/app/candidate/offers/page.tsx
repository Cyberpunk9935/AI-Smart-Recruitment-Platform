'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { api } from '@/lib/api';
import { Application } from '@/types';
import { Award, CheckCircle2, FileText } from 'lucide-react';

export default function CandidateOffersPage() {
  const [offerApps, setOfferApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getApplications({ limit: 50 })
      .then((res) => {
        const list = Array.isArray(res) ? res : (res as any)?.applications || [];
        setOfferApps(
          list.filter((a: Application) => a.status === 'OFFERED' || a.status === 'HIRED')
        );
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <ProtectedRoute allowedRoles={['CANDIDATE', 'ADMIN']}>
      <AppShell>
        <div className="space-y-6 pb-12 max-w-4xl mx-auto">
          <div className="flex items-center justify-between bg-gradient-to-r from-amber-950/40 via-slate-900/65 to-blue-950/40 p-6 rounded-2xl border border-amber-900/30">
            <div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 uppercase font-semibold">
                Employment Offers
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] mt-1">
                Official Job Offers
              </h1>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                View offers extended to your applications and access e-signature portals.
              </p>
            </div>
          </div>

          {loading ? (
            <p className="py-10 text-center text-xs text-[var(--text-muted)]">Checking offers...</p>
          ) : offerApps.length === 0 ? (
            <div className="glass-panel p-10 rounded-2xl border border-[var(--border-subtle)] text-center text-xs text-[var(--text-muted)] space-y-2">
              <Award className="w-9 h-9 text-slate-500 mx-auto" />
              <p>No official job offers have been extended yet.</p>
              <Link href="/candidate/applications" className="text-blue-400 hover:underline inline-block">
                Track My Applications →
              </Link>
            </div>
          ) : (
            <div className="space-y-4 text-xs">
              {offerApps.map((app) => (
                <div
                  key={app.id}
                  className="glass-panel p-6 rounded-2xl border border-[var(--border-subtle)] space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-bold text-[var(--text-primary)]">
                        {app.job?.title || 'Employment Offer'}
                      </h2>
                      <p className="text-[var(--text-muted)]">{app.job?.department}</p>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-mono flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {app.status}
                    </span>
                  </div>
                  {app.notes && (
                    <p className="text-[var(--text-secondary)] bg-[var(--bg-input)] p-3 rounded-xl border border-[var(--border-subtle)] flex items-start gap-2">
                      <FileText className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                      <span>{app.notes}</span>
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}

'use client';

import React, { useEffect, useState } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { api } from '@/lib/api';
import { Interview } from '@/types';
import { CalendarCheck, Building, Video, Clock } from 'lucide-react';

export default function CandidateInterviewsPage() {
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getInterviews()
      .then((res: any) => {
        const list = Array.isArray(res) ? res : res?.interviews || [];
        setInterviews(list);
      })
      .catch((err) => setError(err.message || 'Failed to load scheduled interviews'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <ProtectedRoute allowedRoles={['CANDIDATE', 'ADMIN']}>
      <AppShell>
        <div className="space-y-6 pb-12 max-w-4xl mx-auto">
          <div className="flex items-center justify-between bg-gradient-to-r from-emerald-950/40 via-slate-900/60 to-blue-950/40 p-6 rounded-2xl border border-emerald-900/30">
            <div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 uppercase font-semibold">
                Schedule &amp; Calendar
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] mt-1">
                Scheduled Interviews
              </h1>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Access your upcoming technical rounds, hiring manager interviews, and meeting links.
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
              {error}
            </div>
          )}

          {loading ? (
            <p className="py-10 text-center text-xs text-[var(--text-muted)]">Loading interviews...</p>
          ) : interviews.length === 0 ? (
            <div className="glass-panel p-10 rounded-2xl border border-[var(--border-subtle)] text-center text-xs text-[var(--text-muted)]">
              <CalendarCheck className="w-9 h-9 text-slate-500 mx-auto mb-2" />
              No interviews scheduled for your applications yet.
            </div>
          ) : (
            <div className="space-y-4 text-xs">
              {interviews.map((int) => (
                <div
                  key={int.id}
                  className="glass-panel p-6 rounded-2xl border border-[var(--border-subtle)] space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                        {int.type} • {int.application?.job?.title || 'Interview Session'}
                      </h2>
                      <p className="text-[var(--text-muted)] flex items-center gap-1.5 mt-1">
                        <Building className="w-3.5 h-3.5 text-blue-400" />
                        Interviewer:{' '}
                        {int.interviewer
                          ? `${int.interviewer.firstName} ${int.interviewer.lastName}`
                          : 'Assigned Panel'}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 font-semibold border border-emerald-500/30 flex items-center gap-1 w-fit">
                      <Clock className="w-3 h-3" />
                      {new Date(int.scheduledDate).toLocaleString()} ({int.duration || 45}m)
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
                    <span className="text-[11px] text-[var(--text-muted)] font-mono">Status: {int.status}</span>
                    {int.meetingLink ? (
                      <a
                        href={int.meetingLink}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-[var(--text-primary)] font-semibold shadow-lg shadow-emerald-500/20 transition-all"
                      >
                        <Video className="w-4 h-4" /> Join Meeting Link
                      </a>
                    ) : (
                      <span className="text-[var(--text-muted)]">Meeting link pending</span>
                    )}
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

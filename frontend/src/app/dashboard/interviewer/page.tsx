'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CalendarCheck,
  Video,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileText,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';

export default function InterviewerDashboardPage() {
  const { user } = useAuth();
  const [interviews, setInterviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAssignedInterviews();
  }, []);

  const fetchAssignedInterviews = async () => {
    try {
      setLoading(true);
      const res = await api.getInterviews().catch(() => []);
      setInterviews(Array.isArray(res) ? res : []);
      setError(null);
    } catch (err: any) {
      console.error('Failed to load interviewer schedule:', err);
      setError(err.message || 'Failed to load interviews');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ProtectedRoute allowedRoles={['INTERVIEWER', 'ADMIN']}>
      <AppShell>
        <div className="space-y-8 pb-12">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-emerald-950/50 via-slate-900/60 to-blue-950/40 p-6 rounded-2xl border border-emerald-900/40">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 uppercase font-semibold">
                  Interviewer Portal
                </span>
                <span className="text-xs text-slate-400">• Evaluation & Feedback Console</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                Assigned Interview Schedule & Playbooks
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                Review candidate briefs, AI interview playbooks, join video calls, and submit structured scoring feedback.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Link
                href="/interviews"
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-medium shadow-md shadow-emerald-500/20 transition-all"
              >
                <CalendarCheck className="w-3.5 h-3.5" />
                View All Interviews
              </Link>
            </div>
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Quick Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="glass-card p-4 rounded-xl border border-slate-800">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium">Assigned Interviews</span>
                <CalendarCheck className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-2xl font-bold text-white">{interviews.length}</p>
              <p className="text-[11px] text-slate-400 mt-1">Total in queue</p>
            </div>

            <div className="glass-card p-4 rounded-xl border border-slate-800">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium">Feedback Submitted</span>
                <CheckCircle2 className="w-4 h-4 text-blue-400" />
              </div>
              <p className="text-2xl font-bold text-blue-300">
                {interviews.filter((i) => i.feedbackScore).length}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Completed rubrics</p>
            </div>

            <div className="glass-card p-4 rounded-xl border border-slate-800">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium">AI Playbooks Ready</span>
                <Sparkles className="w-4 h-4 text-purple-400" />
              </div>
              <p className="text-2xl font-bold text-purple-300">100%</p>
              <p className="text-[11px] text-slate-400 mt-1">Targeted questions active</p>
            </div>
          </div>

          {/* Interviews Schedule */}
          <div className="glass-panel p-6 rounded-2xl border border-slate-800">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <CalendarCheck className="w-4 h-4 text-emerald-400" />
                Your Interview Schedule & Evaluation Queue
              </h2>
            </div>

            {loading ? (
              <div className="py-12 text-center text-xs text-slate-400">Loading schedule...</div>
            ) : interviews.length > 0 ? (
              <div className="divide-y divide-slate-800/60">
                {interviews.map((int) => (
                  <div key={int.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-white">
                          {int.candidate?.firstName} {int.candidate?.lastName}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-mono bg-purple-500/20 text-purple-300 border border-purple-500/30">
                          {int.type}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400">
                        Role: <span className="text-slate-200">{int.application?.job?.title || 'Open Requisition'}</span>
                      </p>
                      <p className="text-xs text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {new Date(int.scheduledDate).toLocaleString()} ({int.duration || 45} mins)
                      </p>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      {int.meetingLink && (
                        <a
                          href={int.meetingLink}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-medium transition-colors"
                        >
                          <Video className="w-3.5 h-3.5" />
                          Join Call
                        </a>
                      )}
                      <Link
                        href={`/interviews`}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium transition-colors"
                      >
                        <FileText className="w-3.5 h-3.5 text-blue-400" />
                        Submit Feedback
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-12 text-center text-slate-400 text-xs">
                <CalendarCheck className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                No interviews currently assigned to your schedule.
              </div>
            )}
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}

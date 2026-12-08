'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { api } from '@/lib/api';
import { Code2, Clock, Award, AlertCircle, KeyRound, ArrowRight } from 'lucide-react';

export default function CandidateAssessmentsPage() {
  const router = useRouter();
  const [assessmentKey, setAssessmentKey] = useState('');
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const handleLaunchWithKey = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = assessmentKey.trim();
    if (!cleaned) return;
    router.push(`/assessment/${encodeURIComponent(cleaned)}`);
  };

  useEffect(() => {
    api
      .get('/assessments/my')
      .then((res) => {
        setItems(res.data?.data ?? []);
      })
      .catch((err: any) => {
        setError(err.message || 'Failed to load your assessments');
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <ProtectedRoute allowedRoles={['CANDIDATE', 'ADMIN']}>
      <AppShell>
        <div className="space-y-6 pb-12 max-w-4xl mx-auto">
          <div className="bg-gradient-to-r from-indigo-950/50 via-slate-900/70 to-blue-950/40 p-6 rounded-2xl border border-indigo-900/30">
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 uppercase font-semibold">
              Pre-Interview Screening
            </span>
            <h1 className="text-2xl font-bold text-[var(--text-primary)] mt-1 flex items-center gap-2">
              <Code2 className="w-6 h-6 text-indigo-400" />
              My Skill Assessments
            </h1>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Enter your emailed Assessment Key below to open a job assessment, and track your eligibility for the next interview round.
            </p>
          </div>

          <form
            onSubmit={handleLaunchWithKey}
            className="glass-panel p-5 rounded-2xl border border-[#C89B3C]/35 flex flex-col sm:flex-row sm:items-center gap-3 text-xs"
          >
            <div className="flex items-center gap-2 text-[#F3D792] font-semibold shrink-0">
              <KeyRound className="w-4 h-4 text-[#C89B3C]" />
              <span>Have an Assessment Key from email?</span>
            </div>
            <input
              type="text"
              value={assessmentKey}
              onChange={(e) => setAssessmentKey(e.target.value)}
              placeholder="Paste key (e.g. ASSESS-A1B2C3D4...)"
              className="flex-1 bg-[#090B0E] border border-white/15 rounded-xl px-3.5 py-2 font-mono text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#C89B3C]"
            />
            <button
              type="submit"
              disabled={!assessmentKey.trim()}
              className="px-4 py-2 rounded-xl bg-[#C89B3C] hover:bg-[#D6AA4C] text-[#111318] font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 shrink-0"
            >
              Start Assessment
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>

          {error && (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="p-8 text-center text-xs text-[var(--text-muted)]">Loading your assessments...</div>
          ) : items.length === 0 ? (
            <div className="p-10 rounded-2xl border border-dashed border-[var(--border-subtle)] text-center text-xs text-[var(--text-muted)]">
              You have no pre-interview skill assessments yet. When a recruiter invites you, your email will contain the direct launch link and results will appear here.
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-bold text-[var(--text-primary)]">{item.title}</h2>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-mono border ${
                          item.status === 'COMPLETED'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-3">
                      <span>{item.job?.title} ({item.job?.department})</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {item.totalQuestions} questions &bull; {item.durationMinutes} mins
                      </span>
                    </p>
                  </div>

                  {item.status === 'COMPLETED' ? (
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                          (item.scorePercentage ?? 0) >= 60
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                            : 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                        }`}
                      >
                        {(item.scorePercentage ?? 0) >= 60
                          ? 'Eligible for Interview Round'
                          : 'Below 60% Threshold'}
                      </span>
                      <div className="px-4 py-2 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 text-xs font-mono font-bold flex items-center gap-1.5">
                        <Award className="w-4 h-4" />
                        {Math.round(item.scorePercentage ?? 0)}% ({item.correctCount}/{item.totalQuestions})
                      </div>
                    </div>
                  ) : (
                    <span className="text-xs text-[#F3D792]">
                      Paste your emailed Assessment Key above before{' '}
                      {new Date(item.expiresAt).toLocaleDateString()}.
                    </span>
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

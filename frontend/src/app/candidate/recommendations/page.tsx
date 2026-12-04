'use client';

import React, { useEffect, useState } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { Job } from '@/types';
import { BrainCircuit, Building, CheckCircle2 } from 'lucide-react';

export default function CandidateRecommendationsPage() {
  const { user } = useAuth();
  const [rankedJobs, setRankedJobs] = useState<Array<{ job: Job; matchPct: number; matched: string[] }>>([]);
  const [appliedIds, setAppliedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    async function loadMatches() {
      try {
        setLoading(true);
        const [jobsRes, profile, appsRes] = await Promise.all([
          api.getJobs({ status: 'OPEN', limit: 50 }),
          api.getMyCandidateProfile().catch(() => null),
          api.getApplications({ limit: 50 }).catch(() => ({ applications: [] })),
        ]);
        const jobs: Job[] = Array.isArray(jobsRes) ? jobsRes : (jobsRes as any)?.jobs || [];
        const apps = Array.isArray(appsRes) ? appsRes : (appsRes as any)?.applications || [];
        setAppliedIds(new Set(apps.map((a: any) => a.jobId)));

        let candSkills: string[] = [];
        if (profile?.skills) {
          candSkills = Array.isArray(profile.skills)
            ? profile.skills
            : (() => {
                try {
                  return JSON.parse(profile.skills as any);
                } catch {
                  return [];
                }
              })();
        }
        const candSet = new Set(candSkills.map((s) => s.toLowerCase()));

        const scored = jobs
          .map((job) => {
            const reqSkills = job.skills || [];
            const matched = reqSkills.filter((s) => candSet.has(s.toLowerCase()));
            const matchPct =
              reqSkills.length > 0 && candSet.size > 0
                ? Math.round((matched.length / reqSkills.length) * 100)
                : 0;
            return { job, matchPct, matched };
          })
          .sort((a, b) => b.matchPct - a.matchPct);

        setRankedJobs(scored);
      } finally {
        setLoading(false);
      }
    }
    loadMatches();
  }, []);

  const handleApply = async (job: Job) => {
    if (!user?.candidateId) return;
    try {
      await api.createApplication({ candidateId: user.candidateId, jobId: job.id });
      setAppliedIds((prev) => new Set([...Array.from(prev), job.id]));
      setFeedback(`Applied to "${job.title}".`);
    } catch (err: any) {
      setFeedback(err.message || 'Unable to submit application');
    }
  };

  return (
    <ProtectedRoute allowedRoles={['CANDIDATE', 'ADMIN']}>
      <AppShell>
        <div className="space-y-6 pb-12 max-w-4xl mx-auto">
          <div className="flex items-center justify-between bg-gradient-to-r from-purple-950/40 via-slate-900/60 to-blue-950/40 p-6 rounded-2xl border border-purple-900/30">
            <div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 uppercase font-semibold">
                Skill-Matched Openings
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-white mt-1">
                Recommended Jobs for You
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                Ranked against published jobs based on your profile and parsed resume skills.
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-purple-500/20">
              <BrainCircuit className="w-6 h-6 text-white" />
            </div>
          </div>

          {feedback && (
            <div className="p-3 rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-200 text-xs">
              {feedback}
            </div>
          )}

          {loading ? (
            <p className="py-10 text-center text-xs text-slate-400">Computing skill matches...</p>
          ) : rankedJobs.length === 0 ? (
            <div className="glass-panel p-10 rounded-2xl border border-slate-800 text-center text-xs text-slate-400">
              No open jobs available for matching yet.
            </div>
          ) : (
            <div className="space-y-4 text-xs">
              {rankedJobs.map(({ job, matchPct, matched }) => {
                const isApplied = appliedIds.has(job.id);
                return (
                  <div
                    key={job.id}
                    className="glass-panel p-6 rounded-2xl border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <h2 className="text-sm font-semibold text-white">{job.title}</h2>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 font-bold">
                          {matchPct}% Skill Match
                        </span>
                      </div>
                      <p className="text-slate-400 flex items-center gap-1.5">
                        <Building className="w-3.5 h-3.5 text-blue-400" />
                        {job.company || 'AI Smart Recruitment'} • {job.department}
                      </p>
                      <p className="text-slate-300 bg-slate-950/60 p-3 rounded-xl border border-slate-800/80">
                        <span className="text-purple-400 font-semibold">Skill Overlap:</span>{' '}
                        {matched.length > 0
                          ? `Matched on ${matched.join(', ')}`
                          : 'Add matching skills in My Profile or upload a resume to boost alignment.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isApplied}
                      onClick={() => handleApply(job)}
                      className={`px-5 py-2.5 rounded-xl font-semibold transition-all shrink-0 flex items-center gap-1.5 ${
                        isApplied
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white'
                      }`}
                    >
                      {isApplied ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" /> Applied
                        </>
                      ) : (
                        'Apply Now'
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}

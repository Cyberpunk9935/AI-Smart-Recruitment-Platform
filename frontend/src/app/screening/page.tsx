'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Sparkles,
  Zap,
  Target,
  Users,
  Briefcase,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  ArrowRight,
  Clock,
  FileCheck,
  CalendarCheck,
  HelpCircle,
  Layers,
  UploadCloud,
  CheckSquare,
  Square,
  BarChart3,
  Flame,
} from 'lucide-react';
import { api } from '@/lib/api';
import { normalizeSkills } from '@/lib/formatters';
import { Candidate, Job, Application, ScreeningResult, ResumeUploadResponse } from '@/types';
import ResumeDropzone from '@/components/ResumeDropzone';
import CandidateComparisonModal from '@/components/CandidateComparisonModal';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import InterviewPlaybookModal from '@/components/InterviewPlaybookModal';

export default function ScreeningPage() {
  return (
    <ProtectedRoute allowedRoles={['HR', 'RECRUITER', 'HIRING_MANAGER', 'INTERVIEWER', 'ADMIN']}>
      <AppShell>
        <Suspense
          fallback={
            <div className="py-16 text-center text-xs text-slate-400">
              Loading AI Screening Workspace...
            </div>
          }
        >
          <ScreeningPageContent />
        </Suspense>
      </AppShell>
    </ProtectedRoute>
  );
}

function ScreeningPageContent() {
  const searchParams = useSearchParams();
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedApplication, setSelectedApplication] = useState<Application | null>(null);
  const [selectedCandidateId, setSelectedCandidateId] = useState('');
  const [selectedJobId, setSelectedJobId] = useState('');
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [currentResult, setCurrentResult] = useState<ScreeningResult | null>(null);
  const [recentScreenings, setRecentScreenings] = useState<ScreeningResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [showUploadModal, setShowUploadModal] = useState(false);

  // Tab mode: 'single' | 'comparison'
  const [activeTab, setActiveTab] = useState<'single' | 'comparison'>('single');
  const [selectedMultiCandidateIds, setSelectedMultiCandidateIds] = useState<string[]>([]);
  const [showComparisonModal, setShowComparisonModal] = useState(false);

  // AI Interview Playbook State
  const [playbookTarget, setPlaybookTarget] = useState<{
    candidateId: string;
    candidateName?: string;
    jobId?: string;
  } | null>(null);

  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    try {
      setLoading(true);
      const paramAppId = searchParams.get('applicationId') || '';
      const paramCandidateId = searchParams.get('candidateId') || '';
      const paramJobId = searchParams.get('jobId') || '';

      const [rawCandidates, rawJobs, screeningsData, fetchedApplication] = await Promise.all([
        api.getCandidates({ limit: 100 }),
        api.getJobs({ limit: 100 }),
        api.getScreenings(),
        paramAppId ? api.getApplicationById(paramAppId).catch(() => null) : Promise.resolve(null),
      ]);

      const candidatesList = Array.isArray(rawCandidates)
        ? rawCandidates
        : (rawCandidates as any)?.candidates || [];
      const jobsList = Array.isArray(rawJobs)
        ? rawJobs
        : (rawJobs as any)?.jobs || [];
      const screeningsList = Array.isArray(screeningsData)
        ? screeningsData
        : [];

      // Ensure candidate/job referenced by the exact application exist in dropdowns even if beyond pagination
      if (fetchedApplication?.candidate && !candidatesList.some((c: Candidate) => c.id === fetchedApplication.candidateId)) {
        candidatesList.unshift(fetchedApplication.candidate);
      }
      if (fetchedApplication?.job && !jobsList.some((j: Job) => j.id === fetchedApplication.jobId)) {
        jobsList.unshift(fetchedApplication.job);
      }

      setCandidates(candidatesList);
      setJobs(jobsList);
      setRecentScreenings(screeningsList);

      if (fetchedApplication) {
        setSelectedApplication(fetchedApplication);
        setSelectedCandidateId(fetchedApplication.candidateId);
        setSelectedJobId(fetchedApplication.jobId);
      } else {
        setSelectedApplication(null);
        if (paramCandidateId && candidatesList.some((c: Candidate) => c.id === paramCandidateId)) {
          setSelectedCandidateId(paramCandidateId);
        } else if (candidatesList.length > 0) {
          setSelectedCandidateId(candidatesList[0].id);
        }

        if (paramJobId && jobsList.some((j: Job) => j.id === paramJobId)) {
          setSelectedJobId(paramJobId);
        } else if (jobsList.length > 0) {
          setSelectedJobId(jobsList[0].id);
        }
      }

      if (candidatesList.length > 0) {
        setSelectedMultiCandidateIds(candidatesList.slice(0, 3).map((c: Candidate) => c.id));
      }
    } catch (err: any) {
      console.error('Failed to load screening prerequisites:', err);
      setError('Failed to connect to backend API server.');
    } finally {
      setLoading(false);
    }
  };

  const handleRunScreening = async () => {
    if (!selectedCandidateId || !selectedJobId) {
      setError('Please select both a candidate and a target job position.');
      return;
    }

    try {
      setAnalyzing(true);
      setError(null);
      setSuccessMessage(null);

      const result = await api.runScreening(selectedCandidateId, selectedJobId);
      setCurrentResult(result);
      setRecentScreenings([result, ...recentScreenings]);
      setSuccessMessage('AI Multi-Factor Resume Analysis successfully completed!');
    } catch (err: any) {
      console.error('Screening error:', err);
      setError(err.message || 'Screening analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const toggleMultiCandidateSelection = (id: string) => {
    setSelectedMultiCandidateIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((candId) => candId !== id);
      }
      if (prev.length >= 5) {
        setError('You can select up to 5 candidates for simultaneous comparative analysis.');
        setTimeout(() => setError(null), 3500);
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleUploadSuccess = (response: ResumeUploadResponse) => {
    setCandidates((prev) => [response.candidate, ...prev]);
    setSelectedCandidateId(response.candidate.id);

    if (response.screening) {
      setCurrentResult(response.screening);
      setRecentScreenings((prev) => [response.screening!, ...prev]);
      if (response.screening.jobId) {
        setSelectedJobId(response.screening.jobId);
      }
      setSuccessMessage(
        `Candidate ${response.candidate.firstName} ${response.candidate.lastName} parsed & screened with score: ${response.screening.score}% (${response.screening.recommendation})`
      );
    } else {
      setSuccessMessage(
        `Candidate ${response.candidate.firstName} ${response.candidate.lastName} uploaded successfully! Choose a job and click screen.`
      );
    }
    setShowUploadModal(false);
  };

  const selectedCandidate = candidates.find((c) => c.id === selectedCandidateId);
  const selectedJob = jobs.find((j) => j.id === selectedJobId);

  const getRecommendationBadge = (rec: string) => {
    switch (rec) {
      case 'STRONG_MATCH':
        return {
          label: 'Strong Match',
          classes: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-emerald-500/10 shadow-lg',
        };
      case 'MATCH':
        return {
          label: 'Recommended Match',
          classes: 'bg-blue-500/20 text-blue-300 border-blue-500/40 shadow-blue-500/10 shadow-lg',
        };
      case 'WEAK_MATCH':
        return {
          label: 'Potential Fit / Skills Gap',
          classes: 'bg-amber-500/20 text-amber-300 border-amber-500/40 shadow-amber-500/10 shadow-lg',
        };
      default:
        return {
          label: 'Not Recommended',
          classes: 'bg-red-500/20 text-red-300 border-red-500/40 shadow-red-500/10 shadow-lg',
        };
    }
  };

  return (
    <div className="space-y-8 pb-16">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-blue-950/40 via-indigo-950/30 to-purple-950/40 p-6 rounded-2xl border border-blue-900/30">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <Sparkles className="w-6 h-6 text-blue-400 animate-spin-slow" />
            AI Resume Screening & Comparison Hub
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Algorithmic multi-factor candidate evaluation: Skill Match (50%), Experience Alignment (30%), and Keyword Relevance (20%).
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowUploadModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white text-xs font-semibold shadow-lg shadow-indigo-500/25 transition-all"
          >
            <UploadCloud className="w-4 h-4" />
            Upload & Screen Resume
          </button>
          <span className="text-xs px-3 py-2 rounded-xl bg-blue-500/10 text-blue-300 border border-blue-500/20 font-mono hidden sm:inline-block">
            Engine: Multi-Factor Synthesizer v2.4
          </span>
        </div>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3 flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('single')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
              activeTab === 'single'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            Single Candidate Deep Screen
          </button>
          <button
            onClick={() => setActiveTab('comparison')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
              activeTab === 'comparison'
                ? 'bg-gradient-to-r from-indigo-600 via-purple-600 to-cyan-600 text-white shadow-md shadow-indigo-500/30'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-indigo-400" />
            Multi-Candidate Comparison Matrix
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-indigo-500/30 text-indigo-200 ml-1">
              New
            </span>
          </button>
        </div>

        {activeTab === 'comparison' && selectedMultiCandidateIds.length >= 2 && (
          <button
            onClick={() => setShowComparisonModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 text-white text-xs font-bold shadow-lg shadow-indigo-500/30 transition-all"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Launch Matrix Viewer ({selectedMultiCandidateIds.length})
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Tab 1: Single Candidate Screening View */}
      {activeTab === 'single' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Selector Panel */}
          <div className="lg:col-span-5 space-y-5">
            <div className="glass-panel p-5 rounded-2xl border border-slate-800 space-y-4">
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <Zap className="w-4 h-4 text-blue-400" />
                Configure Screening Parameters
              </h2>

              {selectedApplication && (
                <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/30 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-blue-200">Selected Application Context</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                      {selectedApplication.status}
                    </span>
                  </div>
                  <p className="text-slate-300 text-[11px]">
                    {selectedApplication.candidate?.firstName} {selectedApplication.candidate?.lastName} →{' '}
                    <span className="font-medium text-white">{selectedApplication.job?.title}</span>
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Review the candidate and job requisition below, then click Execute AI Multi-Factor Screen when ready.
                  </p>
                </div>
              )}

              {/* Candidate Selector */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5 flex items-center justify-between">
                  <span>Select Candidate Profile</span>
                  <Link href="/candidates?action=add" className="text-[11px] text-blue-400 hover:text-blue-300">
                    + New Candidate
                  </Link>
                </label>
                <select
                  value={selectedCandidateId}
                  onChange={(e) => {
                    const nextCandId = e.target.value;
                    setSelectedCandidateId(nextCandId);
                    if (selectedApplication && selectedApplication.candidateId !== nextCandId) {
                      setSelectedApplication(null);
                    }
                  }}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                >
                  {candidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.firstName} {c.lastName} ({c.notes || `${c.experience} yrs exp`}) - {c.location || 'Remote'}
                    </option>
                  ))}
                </select>
              </div>

              {/* Candidate Quick Preview Card */}
              {selectedCandidate && (
                <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-200">
                      {selectedCandidate.firstName} {selectedCandidate.lastName}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {selectedCandidate.experience} Yrs Experience
                    </span>
                  </div>
                  <div className="text-slate-400 text-[11px] truncate">{selectedCandidate.email}</div>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {(() => {
                      try {
                        const skillsArray = typeof selectedCandidate.skills === 'string'
                          ? JSON.parse(selectedCandidate.skills || '[]')
                          : (selectedCandidate.skills || []);
                        return skillsArray.map((s: string, idx: number) => (
                          <span
                            key={idx}
                            className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700/60"
                          >
                            {s}
                          </span>
                        ));
                      } catch (e) {
                        return null;
                      }
                    })()}
                  </div>
                </div>
              )}

              {/* Job Requisition Selector */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5 flex items-center justify-between">
                  <span>Target Job Requisition</span>
                  <Link href="/jobs?action=create" className="text-[11px] text-indigo-400 hover:text-indigo-300">
                    + New Requisition
                  </Link>
                </label>
                <select
                  value={selectedJobId}
                  onChange={(e) => {
                    const nextJobId = e.target.value;
                    setSelectedJobId(nextJobId);
                    if (selectedApplication && selectedApplication.jobId !== nextJobId) {
                      setSelectedApplication(null);
                    }
                  }}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
                >
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title} ({j.department}) - {j.level}
                    </option>
                  ))}
                </select>
              </div>

              {/* Target Job Quick Preview */}
              {selectedJob && (
                <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-200">{selectedJob.title}</span>
                    <span className="text-[10px] text-indigo-400 font-medium">{selectedJob.department}</span>
                  </div>
                  <div className="text-slate-400 text-[11px]">
                    Target Level: <strong className="text-slate-300">{selectedJob.level}</strong>
                  </div>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {(selectedJob.skills || []).map((s, idx) => (
                      <span
                        key={idx}
                        className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-500/20"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Run Button */}
              <button
                onClick={handleRunScreening}
                disabled={analyzing || !selectedCandidateId || !selectedJobId}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-medium text-xs shadow-lg shadow-blue-500/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {analyzing ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Analyzing Resume & Parsing Requirements...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Execute AI Multi-Factor Screen</span>
                  </>
                )}
              </button>
            </div>

            {/* Direct Resume Upload Quick Card */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-950/40 via-purple-950/20 to-slate-900/60 border border-indigo-500/20 text-xs space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white flex items-center gap-1.5">
                  <UploadCloud className="w-4 h-4 text-indigo-400" />
                  Screen Unlisted Candidate?
                </span>
                <span className="text-[10px] bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded-full font-mono">
                  1-Click Ingest
                </span>
              </div>
              <p className="text-slate-400 text-[11px] leading-relaxed">
                Drop any candidate&apos;s PDF/DOCX resume to auto-extract skills, contact metadata, experience, and immediately match against your chosen job position.
              </p>
              <button
                onClick={() => setShowUploadModal(true)}
                className="w-full py-2 px-3 rounded-xl bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-200 border border-indigo-500/30 font-medium text-xs transition-colors flex items-center justify-center gap-2"
              >
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Launch Resume Dropzone</span>
              </button>
            </div>

            {/* Screening Methodology Explainer */}
            <div className="p-4 rounded-2xl bg-slate-900/40 border border-slate-800 text-xs space-y-2">
              <h4 className="font-semibold text-slate-300 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-blue-400" />
                Algorithmic Score Breakdown
              </h4>
              <ul className="text-slate-400 space-y-1.5 text-[11px]">
                <li className="flex items-center justify-between">
                  <span>Skill Match Ratio (Overlap with Job Skills)</span>
                  <span className="font-semibold text-slate-200">50% Weight</span>
                </li>
                <li className="flex items-center justify-between">
                  <span>Experience Level Alignment (Years vs Benchmarks)</span>
                  <span className="font-semibold text-slate-200">30% Weight</span>
                </li>
                <li className="flex items-center justify-between">
                  <span>Keyword & Semantic Resume Relevance</span>
                  <span className="font-semibold text-slate-200">20% Weight</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Right Column: AI Analysis Result Display */}
          <div className="lg:col-span-7">
            {currentResult ? (
              <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-6">
                {/* Top Banner: Score & Recommendation */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-xl bg-slate-950/80 border border-slate-800">
                  <div className="flex items-center gap-4">
                    <div className="relative w-16 h-16 rounded-full bg-slate-900 border-2 border-blue-500/40 flex flex-col items-center justify-center shadow-lg shadow-blue-500/20">
                      <span className="text-xl font-bold text-white tracking-tight">{currentResult.score}</span>
                      <span className="text-[9px] uppercase font-mono text-blue-400">/ 100</span>
                    </div>
                    <div>
                      <span className="text-xs text-slate-400 block mb-1">AI Recommendation</span>
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                          getRecommendationBadge(currentResult.recommendation).classes
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {getRecommendationBadge(currentResult.recommendation).label}
                      </span>
                    </div>
                  </div>

                  <div className="text-right sm:border-l sm:border-slate-800 sm:pl-4">
                    <span className="text-xs text-slate-400 block">Calculated Match Rate</span>
                    <span className="text-2xl font-bold text-cyan-400 font-mono">{currentResult.matchPercentage}%</span>
                  </div>
                </div>

                {/* Skills Analysis: Matched vs Missing */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Matched Skills */}
                  <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-900/40">
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Matched Skills ({(currentResult.skillsMatched || []).length})
                      </span>
                    </div>
                    {(currentResult.skillsMatched || []).length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {(currentResult.skillsMatched || []).map((skill, idx) => (
                          <span
                            key={idx}
                            className="text-xs px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400">No overlapping skills found.</p>
                    )}
                  </div>

                  {/* Missing Skills */}
                  <div className="p-4 rounded-xl bg-amber-950/20 border border-amber-900/40">
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5" />
                        Identified Skills Gap ({(currentResult.skillsMissing || []).length})
                      </span>
                    </div>
                    {(currentResult.skillsMissing || []).length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {(currentResult.skillsMissing || []).map((skill, idx) => (
                          <span
                            key={idx}
                            className="text-xs px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-emerald-400">All required skills present in profile!</p>
                    )}
                  </div>
                </div>

                {/* AI Qualitative Synthesis / Feedback */}
                <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800">
                  <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                    AI Summary & Recommendation Synthesis
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed font-sans">
                    {currentResult.analysis || 'Candidate demonstrates solid alignment with core functional requirements.'}
                  </p>
                </div>

                {/* Action Buttons */}
                <div className="pt-2 flex items-center justify-end gap-3">
                  <button
                    onClick={() => {
                      const matchedCand = candidates.find((c) => c.id === currentResult.candidateId);
                      setPlaybookTarget({
                        candidateId: currentResult.candidateId,
                        candidateName: matchedCand
                          ? `${matchedCand.firstName} ${matchedCand.lastName}`
                          : undefined,
                        jobId: currentResult.jobId || selectedJobId,
                      });
                    }}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-semibold transition-all shadow-md shadow-purple-500/20 flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    AI Interview Playbook
                  </button>
                  <Link
                    href="/interviews"
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-medium transition-all shadow-md shadow-emerald-500/20 flex items-center gap-1.5"
                  >
                    <CalendarCheck className="w-3.5 h-3.5" />
                    Schedule Interview
                  </Link>
                </div>
              </div>
            ) : (
              <div className="glass-panel p-12 rounded-2xl border border-slate-800 text-center flex flex-col items-center justify-center min-h-[400px]">
                <Sparkles className="w-12 h-12 text-slate-400 mb-3" />
                <h3 className="text-base font-semibold text-white">Ready to Screen</h3>
                <p className="text-xs text-slate-400 mt-1 max-w-sm">
                  Select a candidate and target job requisition on the left, then click &quot;Execute AI Multi-Factor Screen&quot; to generate an instant match score.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Multi-Candidate Comparison Matrix Mode */}
      {activeTab === 'comparison' && (
        <div className="space-y-6">
          <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Layers className="w-5 h-5 text-indigo-400" />
                  Select Candidates to Benchmark Against Job Requisition
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Pick a target job position and select 2 to 5 candidate profiles to generate side-by-side gap matrices and comparative synthesis.
                </p>
              </div>

              {/* Job Selector */}
              <div className="w-full sm:w-72">
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Target Requisition</label>
                <select
                  value={selectedJobId}
                  onChange={(e) => setSelectedJobId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-indigo-500 font-medium"
                >
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title} ({j.department})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Candidate Multi-Selection Cards */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                  Select Candidates ({selectedMultiCandidateIds.length}/5 selected)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setSelectedMultiCandidateIds(candidates.slice(0, 5).map((c) => c.id))}
                    className="text-xs text-indigo-400 hover:text-indigo-300"
                  >
                    Select First 5
                  </button>
                  <span className="text-slate-500">•</span>
                  <button
                    onClick={() => setSelectedMultiCandidateIds([])}
                    className="text-xs text-slate-400 hover:text-slate-300"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {candidates.map((cand) => {
                  const isSelected = selectedMultiCandidateIds.includes(cand.id);

                  return (
                    <div
                      key={cand.id}
                      onClick={() => toggleMultiCandidateSelection(cand.id)}
                      className={`p-3.5 rounded-xl border cursor-pointer transition-all flex flex-col justify-between ${
                        isSelected
                          ? 'bg-indigo-950/40 border-indigo-500 shadow-md shadow-indigo-950/50 ring-1 ring-indigo-500/50'
                          : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <h4 className="text-xs font-bold text-white">{cand.firstName} {cand.lastName}</h4>
                          <p className="text-[11px] text-slate-400">{cand.experience ?? 0} yrs exp • {cand.location || 'Remote'}</p>
                        </div>
                        <div className={`p-1 rounded ${isSelected ? 'text-indigo-400' : 'text-slate-400'}`}>
                          {isSelected ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1 mt-2">
                        {(() => {
                          const skills = normalizeSkills(cand.skills);
                          return (
                            <>
                              {skills.slice(0, 3).map((s, idx) => (
                                <span key={idx} className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-800">
                                  {s}
                                </span>
                              ))}
                              {skills.length > 3 && (
                                <span className="text-[10px] text-slate-400 px-1 py-0.5">
                                  +{skills.length - 3}
                                </span>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Launch Matrix CTA */}
            <div className="p-4 rounded-xl bg-gradient-to-r from-indigo-950/40 via-purple-950/30 to-cyan-950/30 border border-indigo-500/30 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <span className="text-sm font-bold text-white block">
                  {selectedMultiCandidateIds.length < 2
                    ? 'Select at least 2 candidates to generate side-by-side comparison'
                    : `Ready to compare ${selectedMultiCandidateIds.length} candidates against "${selectedJob?.title || 'Target Job'}"`}
                </span>
                <p className="text-xs text-slate-400 mt-0.5">
                  AI will compute unique skill differentiators, experience delta benchmarks, and comparative rankings.
                </p>
              </div>
              <button
                disabled={selectedMultiCandidateIds.length < 2}
                onClick={() => setShowComparisonModal(true)}
                className={`px-5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all shadow-lg ${
                  selectedMultiCandidateIds.length >= 2
                    ? 'bg-gradient-to-r from-indigo-600 via-purple-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 text-white shadow-indigo-500/30 cursor-pointer'
                    : 'bg-slate-800 text-slate-400 border border-slate-700/60 cursor-not-allowed'
                }`}
              >
                <Sparkles className="w-4 h-4" />
                Generate AI Comparison Matrix
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Historical Screenings Log */}
      <div className="glass-panel p-6 rounded-2xl border border-slate-800">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <FileCheck className="w-4 h-4 text-blue-400" />
            Recent Screening Audit Log
          </h2>
          <span className="text-xs text-slate-400">{recentScreenings.length} total evaluations</span>
        </div>

        {recentScreenings.length > 0 ? (
          <div className="divide-y divide-slate-800/60 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-slate-800">
                  <th className="pb-3 font-medium">Candidate</th>
                  <th className="pb-3 font-medium">Job Title</th>
                  <th className="pb-3 font-medium">Fit Score</th>
                  <th className="pb-3 font-medium">Match Rate</th>
                  <th className="pb-3 font-medium">Recommendation</th>
                  <th className="pb-3 font-medium">Date</th>
                  <th className="pb-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40">
                {recentScreenings.map((sc) => (
                  <tr key={sc.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 text-slate-200 font-medium">
                      {sc.candidate ? `${sc.candidate.firstName} ${sc.candidate.lastName}` : 'Candidate'}
                    </td>
                    <td className="py-3 text-slate-300">{sc.job?.title || 'Job Position'}</td>
                    <td className="py-3">
                      <span className="font-bold text-white">{sc.score}</span>
                      <span className="text-slate-400 text-[10px]">/100</span>
                    </td>
                    <td className="py-3 text-cyan-400 font-mono">{sc.matchPercentage}%</td>
                    <td className="py-3">
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                          sc.recommendation === 'STRONG_MATCH'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : sc.recommendation === 'MATCH'
                            ? 'bg-blue-500/20 text-blue-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {sc.recommendation}
                      </span>
                    </td>
                    <td className="py-3 text-slate-400">
                      {new Date(sc.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        onClick={() => {
                          setPlaybookTarget({
                            candidateId: sc.candidateId,
                            candidateName: sc.candidate ? `${sc.candidate.firstName} ${sc.candidate.lastName}` : undefined,
                            jobId: sc.jobId,
                          });
                        }}
                        className="px-2.5 py-1 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[11px] font-medium transition-colors inline-flex items-center gap-1"
                        title="Generate assessment playbook with gap probes and scoring rubric"
                      >
                        <Sparkles className="w-3 h-3 text-purple-400" />
                        Playbook
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-slate-400 text-center py-6">No previous screening logs found.</p>
        )}
      </div>

      {/* AI Multi-Candidate Comparison & Shortlisting Matrix Modal */}
      <CandidateComparisonModal
        isOpen={showComparisonModal}
        onClose={() => setShowComparisonModal(false)}
        candidateIds={selectedMultiCandidateIds}
        initialJobId={selectedJobId}
        jobs={jobs}
        onCandidateAction={(candId, action) => {
          loadInitialData();
        }}
        onOpenPlaybook={(candidateId, jobId) => {
          const matchedCand = candidates.find((c) => c.id === candidateId);
          setPlaybookTarget({
            candidateId,
            candidateName: matchedCand ? `${matchedCand.firstName} ${matchedCand.lastName}` : undefined,
            jobId: jobId || selectedJobId,
          });
        }}
      />

      {/* Resume Dropzone Upload & Screening Modal */}
      <ResumeDropzone
        isOpen={showUploadModal}
        onClose={() => setShowUploadModal(false)}
        jobs={jobs}
        defaultJobId={selectedJobId}
        onSuccess={handleUploadSuccess}
      />

      {/* AI Interview Question Generator & Assessment Playbook Modal */}
      <InterviewPlaybookModal
        isOpen={Boolean(playbookTarget)}
        onClose={() => setPlaybookTarget(null)}
        candidateId={playbookTarget?.candidateId || ''}
        candidateName={playbookTarget?.candidateName}
        jobId={playbookTarget?.jobId || selectedJobId}
        jobs={jobs}
      />
    </div>
  );
}

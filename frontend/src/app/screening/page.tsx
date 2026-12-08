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
import { useAuth } from '@/context/AuthContext';
import { motion } from 'motion/react';
import { CountUpNumber } from '@/components/ui/MotionPrimitives';

export default function ScreeningPage() {
  return (
    <ProtectedRoute allowedRoles={['HR', 'RECRUITER', 'HIRING_MANAGER', 'INTERVIEWER', 'ADMIN']}>
      <AppShell>
        <Suspense
          fallback={
            <div className="py-16 text-center text-xs text-[var(--text-muted)]">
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
  const { user } = useAuth();
  const isInterviewer = user?.role === 'INTERVIEWER';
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
      setError(err?.message || 'Failed to connect to backend API server.');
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

      const [result] = await Promise.all([
        api.runScreening(selectedCandidateId, selectedJobId),
        new Promise((resolve) => setTimeout(resolve, 550)),
      ]);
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
          label: 'Strong match',
          classes: 'bg-[var(--success-bg)] text-[var(--success-text)] border-[var(--success-border)]',
        };
      case 'MATCH':
        return {
          label: 'Recommended match',
          classes: 'bg-[var(--accent-soft)] text-[var(--accent-text)] border-[var(--accent-border)]',
        };
      case 'WEAK_MATCH':
        return {
          label: 'Skills gap',
          classes: 'bg-[var(--accent-soft)] text-[var(--warning-text)] border-[var(--accent-border)]',
        };
      default:
        return {
          label: 'Not recommended',
          classes: 'bg-[var(--error-bg)] text-[var(--error-text)] border-[var(--error-border)]',
        };
    }
  };

  return (
    <div className="space-y-8 pb-16">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[var(--bg-surface)] p-6 rounded-xl border border-[var(--border-subtle)]">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-[var(--accent-text)]" strokeWidth={1.5} />
            Resume screening and comparison
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Multi-factor evaluation across skill match (50%), experience alignment (30%), and keyword relevance (20%).
          </p>
        </div>
        <div className="flex items-center gap-3">
          {!isInterviewer && (
            <button
              onClick={() => setShowUploadModal(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white text-xs font-medium transition-colors"
            >
              <UploadCloud className="w-4 h-4" strokeWidth={1.5} />
              Upload &amp; screen resume
            </button>
          )}
          <span className="text-xs px-3 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)] font-mono hidden sm:inline-block">
            Synthesizer v2.4
          </span>
        </div>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3 flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('single')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors ${
              activeTab === 'single'
                ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                : 'bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-[var(--accent-text)]" strokeWidth={1.5} />
            Single candidate screen
          </button>
          <button
            onClick={() => setActiveTab('comparison')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-colors ${
              activeTab === 'comparison'
                ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                : 'bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-[var(--accent-text)]" strokeWidth={1.5} />
            Comparison matrix
          </button>
        </div>

        {activeTab === 'comparison' && selectedMultiCandidateIds.length >= 2 && (
          <button
            onClick={() => setShowComparisonModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white text-xs font-medium transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" strokeWidth={1.5} />
            View matrix ({selectedMultiCandidateIds.length})
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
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
            <div className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)] space-y-4">
              <h2 className="text-base font-semibold text-[var(--text-primary)] flex items-center gap-2">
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
                  <p className="text-[var(--text-secondary)] text-[11px]">
                    {selectedApplication.candidate?.firstName} {selectedApplication.candidate?.lastName} →{' '}
                    <span className="font-medium text-[var(--text-primary)]">{selectedApplication.job?.title}</span>
                  </p>
                  <p className="text-[10px] text-[var(--text-muted)]">
                    Review the candidate and job requisition below, then click Execute AI Multi-Factor Screen when ready.
                  </p>
                </div>
              )}

              {/* Candidate Selector */}
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5 flex items-center justify-between">
                  <span>Select Candidate Profile</span>
                  {!isInterviewer && (
                    <Link href="/candidates?action=add" className="text-[11px] text-blue-400 hover:text-blue-300">
                      + New Candidate
                    </Link>
                  )}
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
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-blue-500"
                >
                  {candidates.length === 0 && (
                    <option value="">
                      {isInterviewer ? 'No assigned interview candidates yet' : 'No candidates available'}
                    </option>
                  )}
                  {candidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.firstName} {c.lastName} ({c.notes || `${c.experience} yrs exp`}) - {c.location || 'Remote'}
                    </option>
                  ))}
                </select>
              </div>

              {/* Candidate Quick Preview Card */}
              {selectedCandidate && (
                <div className="p-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {selectedCandidate.firstName} {selectedCandidate.lastName}
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)] font-mono">
                      {selectedCandidate.experience} Yrs Experience
                    </span>
                  </div>
                  <div className="text-[var(--text-muted)] text-[11px] truncate">{selectedCandidate.email}</div>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {(() => {
                      try {
                        const skillsArray = typeof selectedCandidate.skills === 'string'
                          ? JSON.parse(selectedCandidate.skills || '[]')
                          : (selectedCandidate.skills || []);
                        return skillsArray.map((s: string, idx: number) => (
                          <span
                            key={idx}
                            className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]"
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
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5 flex items-center justify-between">
                  <span>Target Job Requisition</span>
                  {!isInterviewer && (
                    <Link href="/jobs?action=create" className="text-[11px] text-indigo-400 hover:text-indigo-300">
                      + New Requisition
                    </Link>
                  )}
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
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-indigo-500"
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
                <div className="p-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[var(--text-primary)]">{selectedJob.title}</span>
                    <span className="text-[10px] text-indigo-400 font-medium">{selectedJob.department}</span>
                  </div>
                  <div className="text-[var(--text-muted)] text-[11px]">
                    Target Level: <strong className="text-[var(--text-secondary)]">{selectedJob.level}</strong>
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
                className="w-full py-3 px-4 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white font-medium text-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {analyzing ? (
                  <>
                    <div className="w-4 h-4 border-2 border-[#141415] border-t-transparent rounded-full animate-spin"></div>
                    <span>Analyzing resume and requirements...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" strokeWidth={1.5} />
                    <span>Run multi-factor screen</span>
                  </>
                )}
              </button>
            </div>

            {/* Direct Resume Upload Quick Card (Staff only) */}
            {!isInterviewer && (
              <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                    <UploadCloud className="w-4 h-4 text-[var(--accent-text)]" strokeWidth={1.5} />
                    Screen unlisted candidate
                  </span>
                  <span className="text-[11px] bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] px-2 py-0.5 rounded font-mono border border-[var(--border-subtle)]">
                    Direct ingest
                  </span>
                </div>
                <p className="text-[var(--text-muted)] text-[11px] leading-relaxed">
                  Drop a PDF or DOCX resume to extract skills, contact details, and experience against your selected job.
                </p>
                <button
                  onClick={() => setShowUploadModal(true)}
                  className="w-full py-2 px-3 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)] font-medium text-xs transition-colors flex items-center justify-center gap-2"
                >
                  <UploadCloud className="w-3.5 h-3.5 text-[var(--accent-text)]" strokeWidth={1.5} />
                  <span>Open resume dropzone</span>
                </button>
              </div>
            )}

            {/* Screening Methodology Explainer */}
            <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs space-y-2">
              <h4 className="font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[var(--accent-text)]" strokeWidth={1.5} />
                Score breakdown
              </h4>
              <ul className="text-[var(--text-muted)] space-y-1.5 text-[11px]">
                <li className="flex items-center justify-between">
                  <span>Skill match ratio (overlap with job skills)</span>
                  <span className="font-medium font-mono tabular-nums text-[var(--text-primary)]">50%</span>
                </li>
                <li className="flex items-center justify-between">
                  <span>Experience alignment (years vs benchmark)</span>
                  <span className="font-medium font-mono tabular-nums text-[var(--text-primary)]">30%</span>
                </li>
                <li className="flex items-center justify-between">
                  <span>Keyword and semantic relevance</span>
                  <span className="font-medium font-mono tabular-nums text-[var(--text-primary)]">20%</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Right Column: AI Analysis Result Display */}
          <div className="lg:col-span-7">
            {analyzing ? (
              <div className="glass-panel p-8 rounded-2xl border border-[#C89B3C]/35 relative overflow-hidden min-h-[400px] flex flex-col items-center justify-center space-y-6">
                <div
                  aria-hidden="true"
                  className="ai-scan-beam pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-transparent via-[#C89B3C]/20 to-transparent border-b border-[#C89B3C]/60"
                />
                <div className="w-16 h-16 rounded-2xl bg-[#171510] border border-[#C89B3C]/45 flex items-center justify-center relative z-10">
                  <Sparkles className="w-7 h-7 text-[#C89B3C] animate-pulse" strokeWidth={1.75} />
                </div>
                <div className="text-center space-y-1.5 relative z-10 max-w-sm">
                  <h3 className="text-base font-semibold text-[#EDEDED]">
                    AI Multi-Factor Scan in Progress
                  </h3>
                  <p className="text-xs text-[#B4B4BE]">
                    Evaluating skill overlap, experience benchmark, and semantic resume relevance...
                  </p>
                </div>
                <div className="w-full max-w-xs space-y-2 relative z-10 text-[11px] font-mono">
                  {[
                    { label: 'Skill match ratio (50%)', delay: 0 },
                    { label: 'Experience alignment (30%)', delay: 0.15 },
                    { label: 'Keyword & semantic relevance (20%)', delay: 0.3 },
                  ].map((stage) => (
                    <motion.div
                      key={stage.label}
                      initial={{ opacity: 0.35 }}
                      animate={{ opacity: [0.4, 1, 0.4] }}
                      transition={{ duration: 1.5, repeat: Infinity, delay: stage.delay }}
                      className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-[#090B0E]/85 border border-white/10 text-[#D4D4D8]"
                    >
                      <span>{stage.label}</span>
                      <span className="text-[#4CC38A]">Scanning</span>
                    </motion.div>
                  ))}
                </div>
              </div>
            ) : currentResult ? (
              <motion.div
                key={currentResult.id || `${currentResult.candidateId}-${currentResult.jobId}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                className="bg-[var(--bg-surface)] p-6 rounded-xl border border-[var(--border-subtle)] space-y-6"
              >
                {/* Top Banner: Score & Recommendation */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-xl bg-[var(--bg-chrome)] border border-[var(--border-subtle)]">
                  <div className="flex items-center gap-4">
                    <div className="relative w-18 h-18 w-[72px] h-[72px] flex flex-col items-center justify-center shrink-0">
                      <svg className="w-full h-full -rotate-90" viewBox="0 0 64 64">
                        <circle
                          cx="32"
                          cy="32"
                          r="27"
                          fill="none"
                          stroke="rgba(255,255,255,0.08)"
                          strokeWidth="4"
                        />
                        <motion.circle
                          cx="32"
                          cy="32"
                          r="27"
                          fill="none"
                          stroke={currentResult.score >= 65 ? '#4CC38A' : '#C89B3C'}
                          strokeWidth="4"
                          strokeLinecap="round"
                          strokeDasharray={2 * Math.PI * 27}
                          initial={{ strokeDashoffset: 2 * Math.PI * 27 }}
                          animate={{
                            strokeDashoffset:
                              2 * Math.PI * 27 * (1 - Math.max(0, Math.min(100, currentResult.score)) / 100),
                          }}
                          transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-lg font-semibold font-mono tabular-nums text-[var(--text-primary)] leading-none">
                          <CountUpNumber value={currentResult.score} duration={0.8} />
                        </span>
                        <span className="text-[9px] font-mono text-[var(--accent-text)] mt-0.5">/ 100</span>
                      </div>
                    </div>
                    <div>
                      <span className="text-xs text-[var(--text-muted)] block mb-1">AI Recommendation</span>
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

                  <div className="text-right sm:border-l sm:border-[var(--border-subtle)] sm:pl-4">
                    <span className="text-xs text-[var(--text-muted)] block">Calculated Match Rate</span>
                    <span className="text-2xl font-bold text-cyan-400 font-mono">
                      <CountUpNumber value={currentResult.matchPercentage} suffix="%" duration={0.8} />
                    </span>
                  </div>
                </div>

                {/* Animated Multi-Factor Score Breakdown Bars */}
                <div className="p-4 rounded-xl bg-[#090B0E]/85 border border-white/[0.08] space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] font-medium text-[#D4D4D8]">
                    <span>Multi-Factor Evaluation Breakdown</span>
                    <span className="font-mono text-[#C89B3C]">Score {currentResult.score}/100</span>
                  </div>
                  {[
                    {
                      label: 'Skill Coverage (50%)',
                      pct: Math.min(
                        100,
                        Math.round(
                          ((currentResult.skillsMatched?.length || 0) /
                            Math.max(
                              1,
                              (currentResult.skillsMatched?.length || 0) +
                                (currentResult.skillsMissing?.length || 0)
                            )) *
                            100
                        )
                      ),
                      barClass: 'bg-[#4CC38A]',
                    },
                    {
                      label: 'Calculated Match Rate',
                      pct: Math.min(100, Math.round(currentResult.matchPercentage || 0)),
                      barClass: 'bg-[#C89B3C]',
                    },
                  ].map((factor) => (
                    <div key={factor.label} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-[#B4B4BE]">
                        <span>{factor.label}</span>
                        <span className="font-mono tabular-nums text-[#EDEDED]">
                          <CountUpNumber value={factor.pct} suffix="%" duration={0.7} />
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#151820] overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${factor.pct}%` }}
                          transition={{ type: 'spring', stiffness: 100, damping: 18 }}
                          className={`h-full rounded-full ${factor.barClass}`}
                        />
                      </div>
                    </div>
                  ))}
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
                          <motion.span
                            key={`${skill}-${idx}`}
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: Math.min(idx * 0.03, 0.45), duration: 0.2 }}
                            className="text-xs px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                          >
                            {skill}
                          </motion.span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-[var(--text-muted)]">No overlapping skills found.</p>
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
                          <motion.span
                            key={`${skill}-${idx}`}
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: Math.min(idx * 0.03, 0.45), duration: 0.2 }}
                            className="text-xs px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30"
                          >
                            {skill}
                          </motion.span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-emerald-400">All required skills present in profile!</p>
                    )}
                  </div>
                </div>

                {/* AI Qualitative Synthesis / Feedback */}
                <div className="p-4 rounded-xl bg-[var(--bg-chrome)] border border-[var(--border-subtle)]">
                  <h4 className="text-xs font-medium text-[var(--text-secondary)] mb-2 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[var(--accent-text)]" strokeWidth={1.5} />
                    Summary and recommendation synthesis
                  </h4>
                  <p className="text-xs text-[var(--text-primary)] leading-relaxed font-sans">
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
                    className="px-4 py-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)] text-xs font-medium transition-colors flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[var(--accent-text)]" strokeWidth={1.5} />
                    Interview playbook
                  </button>
                  {!isInterviewer && (
                    <Link
                      href="/interviews"
                      className="px-4 py-2 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white text-xs font-medium transition-colors flex items-center gap-1.5"
                    >
                      <CalendarCheck className="w-3.5 h-3.5" strokeWidth={1.5} />
                      Schedule interview
                    </Link>
                  )}
                </div>
              </motion.div>
            ) : (
              <div className="glass-panel p-12 rounded-2xl border border-[var(--border-subtle)] text-center flex flex-col items-center justify-center min-h-[400px]">
                <Sparkles className="w-12 h-12 text-[var(--text-muted)] mb-3" />
                <h3 className="text-base font-semibold text-[var(--text-primary)]">Ready to Screen</h3>
                <p className="text-xs text-[var(--text-muted)] mt-1 max-w-sm">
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
          <div className="glass-panel p-6 rounded-2xl border border-[var(--border-subtle)] space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
                  <Layers className="w-5 h-5 text-indigo-400" />
                  Select Candidates to Benchmark Against Job Requisition
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  Pick a target job position and select 2 to 5 candidate profiles to generate side-by-side gap matrices and comparative synthesis.
                </p>
              </div>

              {/* Job Selector */}
              <div className="w-full sm:w-72">
                <label className="block text-[11px] font-medium text-[var(--text-muted)] mb-1">Target Requisition</label>
                <select
                  value={selectedJobId}
                  onChange={(e) => setSelectedJobId(e.target.value)}
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-indigo-500 font-medium"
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
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Select candidates ({selectedMultiCandidateIds.length}/5 selected)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setSelectedMultiCandidateIds(candidates.slice(0, 5).map((c) => c.id))}
                    className="text-xs text-[var(--accent-text)] hover:text-[var(--accent-text-hover)] transition-colors"
                  >
                    Select first 5
                  </button>
                  <span className="text-[var(--text-muted)]">·</span>
                  <button
                    onClick={() => setSelectedMultiCandidateIds([])}
                    className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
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
                      className={`p-3.5 rounded-xl border cursor-pointer transition-colors flex flex-col justify-between ${
                        isSelected
                          ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] ring-1 ring-[var(--accent-border)]'
                          : 'bg-[var(--bg-chrome)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <h4 className="text-xs font-medium text-[var(--text-primary)]">{cand.firstName} {cand.lastName}</h4>
                          <p className="text-[11px] text-[var(--text-muted)]">{cand.experience ?? 0} yrs exp · {cand.location || 'Remote'}</p>
                        </div>
                        <div className={`p-1 rounded ${isSelected ? 'text-[var(--accent-text)]' : 'text-[var(--text-muted)]'}`}>
                          {isSelected ? <CheckSquare className="w-4 h-4" strokeWidth={1.5} /> : <Square className="w-4 h-4" strokeWidth={1.5} />}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1 mt-2">
                        {(() => {
                          const skills = normalizeSkills(cand.skills);
                          return (
                            <>
                              {skills.slice(0, 3).map((s, idx) => (
                                <span key={idx} className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                                  {s}
                                </span>
                              ))}
                              {skills.length > 3 && (
                                <span className="text-[10px] text-[var(--text-muted)] px-1 py-0.5">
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
            <div className="p-4 rounded-xl bg-[var(--bg-chrome)] border border-[var(--border-subtle)] flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <span className="text-sm font-medium text-[var(--text-primary)] block">
                  {selectedMultiCandidateIds.length < 2
                    ? 'Select at least 2 candidates to generate a comparison'
                    : `Ready to compare ${selectedMultiCandidateIds.length} candidates against "${selectedJob?.title || 'Target job'}"`}
                </span>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Computes skill differentiators, experience delta benchmarks, and comparative rankings.
                </p>
              </div>
              <button
                disabled={selectedMultiCandidateIds.length < 2}
                onClick={() => setShowComparisonModal(true)}
                className={`px-5 py-2.5 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors ${
                  selectedMultiCandidateIds.length >= 2
                    ? 'bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white cursor-pointer'
                    : 'bg-[var(--bg-surface-elevated)] text-[var(--text-muted)] border border-[var(--border-subtle)] cursor-not-allowed'
                }`}
              >
                <Sparkles className="w-4 h-4" strokeWidth={1.5} />
                Generate comparison matrix
                <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Historical Screenings Log */}
      <div className="glass-panel p-6 rounded-2xl border border-[var(--border-subtle)]">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <FileCheck className="w-4 h-4 text-blue-400" />
            Recent Screening Audit Log
          </h2>
          <span className="text-xs text-[var(--text-muted)]">{recentScreenings.length} total evaluations</span>
        </div>

        {recentScreenings.length > 0 ? (
          <div className="divide-y divide-slate-800/60 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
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
                  <tr key={sc.id} className="hover:bg-[var(--bg-surface-elevated)]/30 transition-colors">
                    <td className="py-3 text-[var(--text-primary)] font-medium">
                      {sc.candidate ? `${sc.candidate.firstName} ${sc.candidate.lastName}` : 'Candidate'}
                    </td>
                    <td className="py-3 text-[var(--text-secondary)]">{sc.job?.title || 'Job Position'}</td>
                    <td className="py-3">
                      <span className="font-bold text-[var(--text-primary)]">{sc.score}</span>
                      <span className="text-[var(--text-muted)] text-[10px]">/100</span>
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
                    <td className="py-3 text-[var(--text-muted)]">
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
          <p className="text-xs text-[var(--text-muted)] text-center py-6">No previous screening logs found.</p>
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

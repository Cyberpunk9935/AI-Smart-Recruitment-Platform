'use client';

import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  X,
  Sparkles,
  Trophy,
  Award,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Briefcase,
  Layers,
  ChevronDown,
  TrendingUp,
  UserCheck,
  Calendar,
  ArrowRight,
  ShieldCheck,
  Flame,
  Check,
  RefreshCw,
  Loader2,
  ExternalLink,
  BookOpen,
  DollarSign,
} from 'lucide-react';
import { api } from '@/lib/api';
import { Job, Candidate, CandidateComparisonResult, CandidateComparisonEntry } from '@/types';
import { motion } from 'motion/react';
import { CountUpNumber, SpotlightCard } from '@/components/ui/MotionPrimitives';

interface CandidateComparisonModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidateIds: string[];
  initialJobId?: string;
  jobs?: Job[];
  onCandidateAction?: (candidateId: string, action: 'SHORTLIST' | 'INTERVIEW') => void;
  onOpenPlaybook?: (candidateId: string, jobId?: string) => void;
  onOpenOffer?: (candidateId: string, candidateName?: string, jobId?: string) => void;
}

export default function CandidateComparisonModal({
  isOpen,
  onClose,
  candidateIds,
  initialJobId,
  jobs = [],
  onCandidateAction,
  onOpenPlaybook,
  onOpenOffer,
}: CandidateComparisonModalProps) {
  const [selectedJobId, setSelectedJobId] = useState<string>(initialJobId || '');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [comparisonResult, setComparisonResult] = useState<CandidateComparisonResult | null>(null);
  const [shortlistedIds, setShortlistedIds] = useState<Set<string>>(new Set());
  const [actionSuccessMessage, setActionSuccessMessage] = useState<string | null>(null);

  // Sync initialJobId when it changes or modal opens
  useEffect(() => {
    if (initialJobId) {
      setSelectedJobId(initialJobId);
    } else if (jobs.length > 0 && !selectedJobId) {
      setSelectedJobId(jobs[0].id);
    }
  }, [initialJobId, jobs]);

  // Fetch comparison when selectedJobId or candidateIds change
  useEffect(() => {
    if (!isOpen || candidateIds.length < 2 || !selectedJobId) return;

    let isMounted = true;
    const fetchComparison = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await api.compareCandidates({
          jobId: selectedJobId,
          candidateIds,
        });
        if (isMounted) {
          setComparisonResult(result);
        }
      } catch (err: any) {
        if (isMounted) {
          setError(err.message || 'Failed to compare candidates against target requisition');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchComparison();
    return () => {
      isMounted = false;
    };
  }, [isOpen, selectedJobId, candidateIds]);

  if (!isOpen) return null;

  const handleShortlist = async (candidateId: string, name: string) => {
    try {
      await api.updateCandidate(candidateId, { status: 'REVIEWED' });
      setShortlistedIds((prev) => new Set(prev).add(candidateId));
      setActionSuccessMessage(`Candidate ${name} successfully shortlisted!`);
      if (onCandidateAction) onCandidateAction(candidateId, 'SHORTLIST');
      setTimeout(() => setActionSuccessMessage(null), 3500);
    } catch (err: any) {
      setError(err.message || 'Failed to shortlist candidate');
    }
  };

  const getRankBadge = (rank: number) => {
    switch (rank) {
      case 1:
        return {
          bg: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
          label: '#1 Top Match',
          icon: Trophy,
        };
      case 2:
        return {
          bg: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30',
          label: '#2 Strong Contender',
          icon: Award,
        };
      case 3:
        return {
          bg: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30',
          label: '#3 Solid Contender',
          icon: ShieldCheck,
        };
      default:
        return {
          bg: 'bg-[var(--bg-surface-elevated)] text-[var(--text-muted)] border-[var(--border-subtle)]',
          label: `#${rank} Candidate`,
          icon: UserCheck,
        };
    }
  };

  const getRecommendationColor = (rec: string) => {
    switch (rec) {
      case 'STRONG_MATCH':
        return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
      case 'MATCH':
        return 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20';
      case 'WEAK_MATCH':
        return 'text-amber-400 bg-amber-500/10 border-amber-500/20';
      default:
        return 'text-rose-400 bg-rose-500/10 border-rose-500/20';
    }
  };

  const topCandidate = comparisonResult?.candidates?.[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity"
        onClick={onClose}
      />

      {/* Modal Container */}
      <div className="relative w-full max-w-7xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl z-10 overflow-hidden flex flex-col max-h-[92vh] my-auto">

        {/* Header Bar */}
        <div className="px-6 py-5 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
              Back
            </button>
            <div className="p-2.5 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--accent-text)]">
              <Layers className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold text-[var(--text-primary)] tracking-tight">
                  Candidate comparison matrix
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-medium font-mono tabular-nums bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]">
                  {candidateIds.length} selected
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Multi-factor candidate benchmarking and skill coverage gap matrix
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Job Requisition Dropdown */}
            {jobs.length > 0 && (
              <div className="relative min-w-[240px]">
                <label className="block text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-semibold mb-1">
                  Target Requisition
                </label>
                <div className="relative">
                  <select
                    value={selectedJobId}
                    onChange={(e) => setSelectedJobId(e.target.value)}
                    className="w-full appearance-none bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] hover:border-slate-600 rounded-lg px-3 py-1.5 pr-8 text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                  >
                    {jobs.map((job) => (
                      <option key={job.id} value={job.id}>
                        {job.title} ({job.department || 'Engineering'} • {job.level})
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            )}

            <button
              onClick={onClose}
              className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Action Feedback Banner */}
        {actionSuccessMessage && (
          <div className="bg-emerald-500/10 border-b border-emerald-500/30 px-6 py-2.5 flex items-center gap-2 text-xs font-medium text-emerald-300 animate-fadeIn">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{actionSuccessMessage}</span>
          </div>
        )}

        {/* Body Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-6">
          {loading ? (
            <div className="py-24 flex flex-col items-center justify-center text-center space-y-4">
              <div className="relative">
                <div className="w-12 h-12 rounded-full border-2 border-[var(--accent-border)] border-t-[var(--accent-text)] animate-spin flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-[var(--accent-text)]" strokeWidth={1.5} />
                </div>
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-medium text-[var(--text-primary)]">Running comparative analysis</h3>
                <p className="text-xs text-[var(--text-muted)] max-w-sm">
                  Benchmarking skill overlap, experience delta, keyword relevance, and generating shortlisting recommendations...
                </p>
              </div>
            </div>
          ) : error ? (
            <div className="p-8 rounded-xl bg-rose-500/10 border border-rose-500/20 text-center space-y-3">
              <AlertTriangle className="w-8 h-8 text-rose-400 mx-auto" />
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Comparison Failed</h3>
              <p className="text-xs text-rose-300 max-w-md mx-auto">{error}</p>
              <button
                onClick={() => setSelectedJobId(selectedJobId)}
                className="px-4 py-1.5 text-xs font-medium bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 rounded-lg transition-colors inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retry Analysis
              </button>
            </div>
          ) : comparisonResult ? (
            <>
              {/* Top Fit & AI Synthesis Section */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Top Fit Spotlight Card */}
                {topCandidate && (
                  <div className="lg:col-span-4 rounded-xl p-5 bg-gradient-to-br from-indigo-950/40 via-slate-900/80 to-slate-900/80 border border-indigo-500/30 relative overflow-hidden shadow-lg flex flex-col justify-between">
                    <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
                      <Trophy className="w-32 h-32 text-indigo-400" />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shadow-sm">
                          <Trophy className="w-3.5 h-3.5 text-emerald-400" />
                          Top Ranked Fit
                        </span>
                        <div className="text-right">
                          <span className="text-2xl font-black text-[var(--text-primary)]">{topCandidate.score}%</span>
                          <span className="text-[10px] text-[var(--text-muted)] block -mt-1 font-medium">MATCH RATE</span>
                        </div>
                      </div>

                      <h3 className="text-lg font-bold text-[var(--text-primary)]">
                        {topCandidate.candidate.firstName} {topCandidate.candidate.lastName}
                      </h3>
                      <p className="text-xs text-[var(--text-muted)] mb-4 flex items-center gap-2">
                        <span>{topCandidate.experience} Years Exp</span>
                        <span>•</span>
                        <span className="text-indigo-300 font-medium">
                          {topCandidate.experienceDelta >= 0
                            ? `+${topCandidate.experienceDelta} yrs vs req`
                            : `${topCandidate.experienceDelta} yrs vs req`}
                        </span>
                      </p>

                      <div className="space-y-2 mb-4">
                        <div className="text-[11px] font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
                          Key Advantages
                        </div>
                        <ul className="space-y-1.5">
                          {topCandidate.keyStrengths.slice(0, 3).map((st, i) => (
                            <li key={i} className="text-xs text-[var(--text-secondary)] flex items-start gap-2">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                              <span>{st}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center gap-2">
                      <button
                        onClick={() =>
                          handleShortlist(
                            topCandidate.candidate.id,
                            `${topCandidate.candidate.firstName} ${topCandidate.candidate.lastName}`
                          )
                        }
                        disabled={shortlistedIds.has(topCandidate.candidate.id)}
                        className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all shadow-md ${
                          shortlistedIds.has(topCandidate.candidate.id)
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 cursor-default'
                            : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-[var(--text-primary)] shadow-emerald-950/40'
                        }`}
                      >
                        {shortlistedIds.has(topCandidate.candidate.id) ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            Shortlisted
                          </>
                        ) : (
                          <>
                            <UserCheck className="w-3.5 h-3.5" />
                            Shortlist #1 Candidate
                          </>
                        )}
                      </button>

                      {onOpenPlaybook && (
                        <button
                          onClick={() => onOpenPlaybook(topCandidate.candidate.id, selectedJobId)}
                          className="py-2 px-3 rounded-lg text-xs font-semibold bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-300 border border-indigo-500/40 flex items-center gap-1.5 transition-colors"
                          title="Generate AI Interview Playbook"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          AI Playbook
                        </button>
                      )}

                      {onOpenOffer && topCandidate.candidate.isEvaluated && typeof topCandidate.candidate.evaluationScore === 'number' && (
                        <button
                          onClick={() =>
                            onOpenOffer(
                              topCandidate.candidate.id,
                              `${topCandidate.candidate.firstName} ${topCandidate.candidate.lastName}`,
                              selectedJobId
                            )
                          }
                          className="py-2 px-3 rounded-lg text-xs font-semibold bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-300 border border-emerald-500/40 flex items-center gap-1.5 transition-colors"
                          title="Generate Offer & Compensation Benchmark"
                        >
                          <DollarSign className="w-3.5 h-3.5" />
                          Offer · {topCandidate.candidate.evaluationScore}/10
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* AI Executive Summary Box */}
                <div className="lg:col-span-8 rounded-xl p-5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-md flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <h4 className="text-sm font-bold text-[var(--text-primary)] tracking-tight">
                        AI Executive Summary & Comparative Matrix Rationale
                      </h4>
                    </div>

                    <div className="text-xs text-[var(--text-secondary)] space-y-2.5 leading-relaxed bg-slate-950/40 p-4 rounded-xl border border-[var(--border-subtle)] whitespace-pre-line">
                      {comparisonResult.aiSummary}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
                    <div className="flex items-center gap-4">
                      <span className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                        Covered Skills Match
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-rose-400"></span>
                        Skill Gaps
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-cyan-400"></span>
                        Unique Differentiators
                      </span>
                    </div>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Evaluated for requisition: <strong className="text-[var(--text-primary)]">{comparisonResult.job.title}</strong>
                    </span>
                  </div>
                </div>
              </div>

              {/* Side-by-Side Candidate Benchmarking Cards */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-cyan-400" />
                    Side-by-Side Candidate Evaluation Cards
                  </h4>
                  <span className="text-xs text-[var(--text-muted)]">
                    Ranked by multi-factor score (Skills 50%, Experience 30%, Relevance 20%)
                  </span>
                </div>

                <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-${Math.min(comparisonResult.candidates.length, 4)} gap-4`}>
                  {comparisonResult.candidates.map((entry, idx) => {
                    const rankInfo = getRankBadge(entry.rank);
                    const RankIcon = rankInfo.icon;
                    const isShortlisted = shortlistedIds.has(entry.candidate.id);

                    return (
                      <motion.div
                        key={entry.candidate.id}
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.07, duration: 0.3 }}
                        className="flex"
                      >
                        <SpotlightCard
                          className={`w-full rounded-xl p-4 bg-[var(--bg-surface)] border transition-all flex flex-col justify-between ${
                            entry.rank === 1
                              ? 'border-indigo-500/40 shadow-indigo-950/30 shadow-md ring-1 ring-indigo-500/20'
                              : 'border-[var(--border-subtle)] hover:border-white/20'
                          }`}
                        >
                        <div>
                          {/* Card Header & Rank */}
                          <div className="flex items-start justify-between gap-2 mb-3">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${rankInfo.bg}`}
                            >
                              <RankIcon className="w-3 h-3" />
                              {rankInfo.label}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${getRecommendationColor(
                                entry.recommendation
                              )}`}
                            >
                              {entry.recommendation.replace('_', ' ')}
                            </span>
                          </div>

                          {/* Candidate Identity */}
                          <h5 className="text-base font-bold text-[var(--text-primary)] leading-tight">
                            {entry.candidate.firstName} {entry.candidate.lastName}
                          </h5>
                          <p className="text-xs text-[var(--text-muted)] mb-3">
                            {entry.candidate.location || 'Remote'} • {entry.experience} yrs exp
                          </p>

                          {/* Score Progress Bar */}
                          <div className="space-y-1 mb-4">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-[var(--text-muted)] font-medium">Fit Match Score</span>
                              <span className="font-bold text-[var(--text-primary)]">
                                <CountUpNumber value={entry.score} suffix="%" duration={0.75} />
                              </span>
                            </div>
                            <div className="w-full bg-[var(--bg-surface-elevated)] rounded-full h-2 overflow-hidden">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${entry.score}%` }}
                                transition={{ type: 'spring', stiffness: 100, damping: 18, delay: 0.15 }}
                                className={`h-full rounded-full ${
                                  entry.score >= 80
                                    ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                                    : entry.score >= 65
                                    ? 'bg-gradient-to-r from-cyan-500 to-blue-500'
                                    : 'bg-gradient-to-r from-amber-500 to-orange-500'
                                }`}
                              />
                            </div>
                          </div>

                          {/* Unique Skills Badge (if any) */}
                          {entry.uniqueSkills.length > 0 && (
                            <div className="mb-3 p-2 rounded-lg bg-cyan-950/30 border border-cyan-500/20">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400 block mb-1">
                                Unique Skills vs Group:
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {entry.uniqueSkills.slice(0, 3).map((us, i) => (
                                  <span
                                    key={i}
                                    className="px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 text-[10px] font-medium"
                                  >
                                    {us}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Strengths & Gaps */}
                          <div className="space-y-2 mb-4">
                            <div className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                              Key Signals
                            </div>
                            <ul className="space-y-1">
                              {entry.keyStrengths.slice(0, 2).map((st, i) => (
                                <li key={i} className="text-xs text-[var(--text-secondary)] flex items-start gap-1.5">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                                  <span className="line-clamp-2">{st}</span>
                                </li>
                              ))}
                              {entry.concerns.slice(0, 2).map((cn, i) => (
                                <li key={i} className="text-xs text-[var(--text-muted)] flex items-start gap-1.5">
                                  <XCircle className="w-3.5 h-3.5 text-rose-400/80 shrink-0 mt-0.5" />
                                  <span className="line-clamp-2">{cn}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        {/* Card Action Buttons */}
                        <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center gap-2">
                          <button
                            onClick={() =>
                              handleShortlist(
                                entry.candidate.id,
                                `${entry.candidate.firstName} ${entry.candidate.lastName}`
                              )
                            }
                            disabled={isShortlisted}
                            className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                              isShortlisted
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 cursor-default'
                                : 'bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                            }`}
                          >
                            {isShortlisted ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-400" />
                                Shortlisted
                              </>
                            ) : (
                              <>
                                <UserCheck className="w-3 h-3 text-[var(--text-secondary)]" />
                                Shortlist
                              </>
                            )}
                          </button>

                          {onOpenPlaybook && (
                            <button
                              onClick={() => onOpenPlaybook(entry.candidate.id, selectedJobId)}
                              className="py-1.5 px-2.5 rounded-lg text-xs font-medium bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 border border-indigo-500/30 flex items-center gap-1 transition-colors"
                              title="Generate AI Playbook"
                            >
                              <BookOpen className="w-3 h-3" />
                              Playbook
                            </button>
                          )}

                          {onOpenOffer && entry.candidate.isEvaluated && typeof entry.candidate.evaluationScore === 'number' && (
                            <button
                              onClick={() =>
                                onOpenOffer(
                                  entry.candidate.id,
                                  `${entry.candidate.firstName} ${entry.candidate.lastName}`,
                                  selectedJobId
                                )
                              }
                              className="py-1.5 px-2.5 rounded-lg text-xs font-medium bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-300 border border-emerald-500/30 flex items-center gap-1 transition-colors"
                              title="Generate Offer"
                            >
                              <DollarSign className="w-3 h-3" />
                              Offer · {entry.candidate.evaluationScore}/10
                            </button>
                          )}
                        </div>
                        </SpotlightCard>
                      </motion.div>
                    );
                  })}
                </div>
              </div>

              {/* Unified Skills Coverage Matrix Grid */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden shadow-md">
                <div className="p-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-indigo-400" />
                    <h4 className="text-sm font-bold text-[var(--text-primary)]">Target Skills Coverage Matrix</h4>
                  </div>
                  <span className="text-xs text-[var(--text-muted)]">
                    {comparisonResult.targetSkills.length} Total Target Skills & Requirements
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] text-[var(--text-muted)] font-medium">
                        <th className="py-3 px-4 min-w-[200px]">Requisition target skill</th>
                        {comparisonResult.candidates.map((entry) => (
                          <th key={entry.candidate.id} className="py-3 px-4 text-center min-w-[150px]">
                            <div className="font-medium text-[var(--text-primary)]">
                              {entry.candidate.firstName} {entry.candidate.lastName}
                            </div>
                            <div className="text-[11px] text-[var(--accent-text)] font-mono tabular-nums">
                              Rank #{entry.rank} · {entry.score}%
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {comparisonResult.targetSkills.map((skill, idx) => {
                        return (
                          <tr key={idx} className="hover:bg-[var(--bg-surface-elevated)] transition-colors">
                            <td className="py-2.5 px-4 font-medium text-[var(--text-primary)]">
                              <span className="px-2 py-0.5 rounded bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                                {skill}
                              </span>
                            </td>
                            {comparisonResult.candidates.map((entry) => {
                              const isCovered = entry.skillsMatched.some(
                                (sm) => sm.toLowerCase() === skill.toLowerCase()
                              );

                              return (
                                <td key={entry.candidate.id} className="py-2.5 px-4 text-center">
                                  {isCovered ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      Covered
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--bg-surface-elevated)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                                      <XCircle className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                                      Gap
                                    </span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}

                      {/* Summary Row */}
                      <tr className="bg-[var(--bg-input)] font-bold border-t-2 border-[var(--border-subtle)]">
                        <td className="py-3 px-4 text-[var(--text-secondary)]">Total Skills Coverage</td>
                        {comparisonResult.candidates.map((entry) => (
                          <td key={entry.candidate.id} className="py-3 px-4 text-center">
                            <span className="text-sm text-cyan-400">
                              {entry.skillsMatched.length} / {comparisonResult.targetSkills.length}
                            </span>
                            <span className="text-[10px] text-[var(--text-muted)] block font-normal">
                              ({Math.round((entry.skillsMatched.length / (comparisonResult.targetSkills.length || 1)) * 100)}% coverage)
                            </span>
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : null}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between shrink-0">
          <span className="text-xs text-[var(--text-muted)]">
            AI Multi-Candidate Matrix powered by semantic NLP & weighted factor engine
          </span>
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] rounded-lg transition-colors"
            >
              Close Matrix
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

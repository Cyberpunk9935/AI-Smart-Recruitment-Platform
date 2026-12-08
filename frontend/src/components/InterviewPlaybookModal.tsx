'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  X,
  Sparkles,
  BrainCircuit,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Flame,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Star,
  Layers,
  Send,
  Loader2,
  FileText,
  Search,
  Printer,
  Compass,
  Code2,
  Cpu,
  Users2,
  Target,
  HelpCircle,
  Award,
} from 'lucide-react';
import { api } from '@/lib/api';
import {
  Job,
  InterviewPlaybook,
  InterviewQuestion,
  InterviewQuestionCategory,
} from '@/types';
import { AnimatePresence, motion } from 'motion/react';

interface InterviewPlaybookModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidateId: string;
  candidateName?: string;
  initialJobId?: string;
  jobId?: string;
  applicationId?: string;
  interviewId?: string;
  jobs?: Job[];
  onFeedbackSubmitted?: () => void;
}

export default function InterviewPlaybookModal({
  isOpen,
  onClose,
  candidateId,
  candidateName,
  initialJobId,
  jobId,
  applicationId,
  interviewId,
  jobs = [],
  onFeedbackSubmitted,
}: InterviewPlaybookModalProps) {
  const effectiveInitialJobId = jobId || initialJobId || '';
  const [mounted, setMounted] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState<string>(effectiveInitialJobId);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [playbook, setPlaybook] = useState<InterviewPlaybook | null>(null);

  // Filter and view states
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedQuestionIds, setExpandedQuestionIds] = useState<Set<string>>(new Set());
  const [copiedQuestionId, setCopiedQuestionId] = useState<string | null>(null);
  const [copiedPlaybook, setCopiedPlaybook] = useState<boolean>(false);

  // Live Scorecard State
  const [questionScores, setQuestionScores] = useState<Record<string, number>>({});
  const [questionNotes, setQuestionNotes] = useState<Record<string, string>>({});
  const [checkedCriteria, setCheckedCriteria] = useState<Record<string, boolean>>({});
  const [submittingFeedback, setSubmittingFeedback] = useState<boolean>(false);
  const [feedbackSuccessMsg, setFeedbackSuccessMsg] = useState<string | null>(null);

  // Sync initialJobId / jobId
  useEffect(() => {
    const targetJobId = jobId || initialJobId;
    if (targetJobId) {
      setSelectedJobId(targetJobId);
    } else if (jobs.length > 0 && !selectedJobId) {
      setSelectedJobId(jobs[0].id);
    }
  }, [initialJobId, jobId, jobs]);

  // Fetch or generate playbook
  useEffect(() => {
    if (!isOpen || !candidateId) return;

    let isMounted = true;
    const fetchPlaybook = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await api.generateInterviewPlaybook({
          candidateId,
          jobId: selectedJobId || undefined,
          applicationId: applicationId || undefined,
          interviewId: interviewId || undefined,
        });

        if (isMounted) {
          setPlaybook(data);
          // Expand first 2 questions by default
          if (data.questions && data.questions.length > 0) {
            setExpandedQuestionIds(new Set([data.questions[0].id, data.questions[1]?.id].filter(Boolean)));
          }
        }
      } catch (err: any) {
        if (isMounted) {
          setError(err.message || 'Failed to generate interview playbook');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchPlaybook();
    return () => {
      isMounted = false;
    };
  }, [isOpen, candidateId, selectedJobId, applicationId, interviewId]);

  // Filter questions
  const filteredQuestions = useMemo(() => {
    if (!playbook?.questions) return [];
    return playbook.questions.filter((q) => {
      const matchCategory = selectedCategory === 'ALL' || q.category === selectedCategory;
      const matchSearch =
        !searchQuery.trim() ||
        q.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (q.targetSkill && q.targetSkill.toLowerCase().includes(searchQuery.toLowerCase())) ||
        q.contextAndObjective.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCategory && matchSearch;
    });
  }, [playbook?.questions, selectedCategory, searchQuery]);

  // Category counts
  const categoryCounts = useMemo(() => {
    if (!playbook?.questions) return { ALL: 0, GAP_PROBE: 0, TECHNICAL_CORE: 0, SYSTEM_DESIGN: 0, BEHAVIORAL: 0 };
    return {
      ALL: playbook.questions.length,
      GAP_PROBE: playbook.questions.filter((q) => q.category === 'GAP_PROBE').length,
      TECHNICAL_CORE: playbook.questions.filter((q) => q.category === 'TECHNICAL_CORE').length,
      SYSTEM_DESIGN: playbook.questions.filter((q) => q.category === 'SYSTEM_DESIGN').length,
      BEHAVIORAL: playbook.questions.filter((q) => q.category === 'BEHAVIORAL').length,
    };
  }, [playbook?.questions]);

  // Live Aggregate Score (converted to 1-10 scale)
  const scorecardSummary = useMemo(() => {
    const scores = Object.values(questionScores).filter((s) => s > 0);
    if (scores.length === 0) return { avg5: 0, score10: 0, count: 0 };
    const avg5 = scores.reduce((sum, s) => sum + s, 0) / scores.length;
    const score10 = Math.round((avg5 / 5) * 10 * 10) / 10;
    return { avg5: Math.round(avg5 * 10) / 10, score10, count: scores.length };
  }, [questionScores]);

  if (!isOpen || !mounted) return null;

  const toggleExpand = (id: string) => {
    setExpandedQuestionIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const expandAll = () => {
    if (!playbook?.questions) return;
    setExpandedQuestionIds(new Set(playbook.questions.map((q) => q.id)));
  };

  const collapseAll = () => {
    setExpandedQuestionIds(new Set());
  };

  const copyQuestionText = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedQuestionId(id);
    setTimeout(() => setCopiedQuestionId(null), 2000);
  };

  const copyFullPlaybookMarkdown = () => {
    if (!playbook) return;

    let md = `# Interview Playbook: ${playbook.candidate.name} - ${playbook.job.title}\n\n`;
    md += `**Seniority Level:** ${playbook.job.level} | **Department:** ${playbook.job.department}\n`;
    md += `**AI Screening Fit:** ${playbook.screeningSummary.score}% (${playbook.screeningSummary.recommendation})\n`;
    md += `**Skills Matched:** ${playbook.screeningSummary.skillsMatched.join(', ')}\n`;
    md += `**Skills Missing / Probed:** ${playbook.screeningSummary.skillsMissing.join(', ')}\n\n`;
    md += `## Interviewer Briefing\n${playbook.interviewerBriefing}\n\n`;
    md += `## Recommended Timeline\n`;
    playbook.recommendedTimeAllocation.forEach((t) => {
      md += `- **${t.phase} (${t.minutes} mins):** ${t.focus}\n`;
    });
    md += `\n## Synthesized Interview Questions\n\n`;

    playbook.questions.forEach((q, idx) => {
      md += `### ${idx + 1}. [${q.category}] ${q.targetSkill ? `(${q.targetSkill})` : ''} - Difficulty: ${q.difficulty}\n`;
      md += `**Question:** "${q.question}"\n\n`;
      md += `**Objective:** ${q.contextAndObjective}\n\n`;
      md += `**Expected Criteria:**\n`;
      q.expectedAnswerCriteria.forEach((c) => (md += `- ${c}\n`));
      md += `\n**Scoring Rubric:**\n`;
      md += `- 1 (Unsatisfactory): ${q.scoringRubric.score1}\n`;
      md += `- 3 (Baseline): ${q.scoringRubric.score3}\n`;
      md += `- 5 (Exceptional): ${q.scoringRubric.score5}\n\n`;
      md += `**Red Flags:** ${q.redFlags.join(' | ')}\n\n`;
      md += `**Follow-up Probes:** ${q.followUpProbes.join(' | ')}\n\n---\n\n`;
    });

    navigator.clipboard.writeText(md);
    setCopiedPlaybook(true);
    setTimeout(() => setCopiedPlaybook(false), 2500);
  };

  const handleScoreChange = (questionId: string, rating: number) => {
    setQuestionScores((prev) => ({ ...prev, [questionId]: rating }));
  };

  const handleCriteriaToggle = (criteriaKey: string) => {
    setCheckedCriteria((prev) => ({ ...prev, [criteriaKey]: !prev[criteriaKey] }));
  };

  const handleSubmitScorecard = async () => {
    if (!interviewId) {
      setError('Cannot submit feedback: No associated Interview ID found.');
      return;
    }
    if (scorecardSummary.count === 0) {
      setError('Please rate at least one question before submitting feedback.');
      return;
    }

    setSubmittingFeedback(true);
    setError(null);
    try {
      // Build feedback notes summary from scored questions
      let notes = `AI Playbook Scorecard (${scorecardSummary.count}/${playbook?.questions.length || 0} questions evaluated - Avg: ${scorecardSummary.avg5}/5.0 stars):\n\n`;
      if (playbook?.questions) {
        playbook.questions.forEach((q) => {
          const score = questionScores[q.id];
          const note = questionNotes[q.id];
          if (score || note) {
            notes += `• [${q.category}] ${q.targetSkill || q.question.slice(0, 30)}: ${score ? `${score}/5 ⭐` : 'Unrated'}\n`;
            if (note) notes += `  Notes: ${note}\n`;
          }
        });
      }

      await api.submitInterviewFeedback(interviewId, {
        feedbackScore: Math.max(1, Math.min(10, Math.round(scorecardSummary.score10))),
        feedbackNotes: notes,
      });

      setFeedbackSuccessMsg(`Interview feedback successfully submitted (${scorecardSummary.score10}/10 score)!`);
      if (onFeedbackSubmitted) onFeedbackSubmitted();
      setTimeout(() => setFeedbackSuccessMsg(null), 4000);
    } catch (err: any) {
      setError(err.message || 'Failed to submit interview feedback');
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const getCategoryBadge = (category: InterviewQuestionCategory) => {
    switch (category) {
      case 'GAP_PROBE':
        return {
          label: 'Gap Probe',
          icon: Target,
          color: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
        };
      case 'TECHNICAL_CORE':
        return {
          label: 'Technical Core',
          icon: Code2,
          color: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
        };
      case 'SYSTEM_DESIGN':
        return {
          label: 'System Design',
          icon: Cpu,
          color: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
        };
      case 'BEHAVIORAL':
        return {
          label: 'Behavioral & STAR',
          icon: Users2,
          color: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
        };
      default:
        return {
          label: category,
          icon: HelpCircle,
          color: 'bg-slate-700 text-[var(--text-secondary)] border-slate-600',
        };
    }
  };

  const getDifficultyBadge = (difficulty: string) => {
    switch (difficulty) {
      case 'LEAD':
        return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
      case 'SENIOR':
        return 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30';
      case 'MID':
        return 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30';
      default:
        return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Interview question playbook"
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity"
        onClick={onClose}
      />

      {/* Modal Card */}
      <div className="relative w-full max-w-6xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl z-10 overflow-hidden flex flex-col max-h-[92vh] my-auto shadow-2xl">

        {/* Top Header Bar */}
        <div className="px-4 sm:px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0">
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
              <BrainCircuit className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-semibold text-[var(--text-primary)] tracking-tight">
                  Interview question playbook
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]">
                  Role-tailored
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Technical deep dives, resume gap probes, scoring rubrics, and live scorecard
              </p>
            </div>
          </div>

          {/* Quick Actions & Requisition Selector */}
          <div className="flex items-center gap-3 self-end md:self-auto">
            {jobs.length > 0 && (
              <div className="relative min-w-[220px]">
                <select
                  value={selectedJobId}
                  onChange={(e) => setSelectedJobId(e.target.value)}
                  className="w-full appearance-none bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] hover:border-slate-600 rounded-lg px-3 py-1.5 pr-8 text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                >
                  {jobs.map((job) => (
                    <option key={job.id} value={job.id}>
                      {job.title} ({job.level || 'Standard'})
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            )}

            <button
              onClick={copyFullPlaybookMarkdown}
              disabled={!playbook}
              className="px-3 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] flex items-center gap-1.5 transition-colors disabled:opacity-40"
              title="Copy entire interview guide as clean Markdown"
            >
              {copiedPlaybook ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400">Copied MD</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <span>Export MD</span>
                </>
              )}
            </button>

            <button
              onClick={() => window.print()}
              disabled={!playbook}
              className="p-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] transition-colors disabled:opacity-40"
              title="Print Interview Playbook"
            >
              <Printer className="w-4 h-4" />
            </button>

            <button
              onClick={onClose}
              className="p-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Status Alerts */}
        {feedbackSuccessMsg && (
          <div className="bg-emerald-950/80 border-b border-emerald-500/30 px-6 py-2.5 flex items-center justify-between text-xs text-emerald-300">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span>{feedbackSuccessMsg}</span>
            </div>
            <button onClick={() => setFeedbackSuccessMsg(null)}>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {error && (
          <div className="bg-rose-950/80 border-b border-rose-500/30 px-6 py-2.5 flex items-center justify-between text-xs text-rose-300">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0" />
              <span>{error}</span>
            </div>
            <button onClick={() => setError(null)}>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 text-[var(--text-muted)] space-y-4">
              <div className="relative">
                <Loader2 className="w-10 h-10 text-[var(--accent-text)] animate-spin" />
                <Sparkles className="w-4 h-4 text-[var(--accent-text)] absolute -top-1 -right-1" strokeWidth={1.5} />
              </div>
              <div className="text-center">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Synthesizing Custom Interview Playbook & Rubrics...
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-1 max-w-md">
                  Analyzing candidate screening gap areas, mapping seniority calibration, and formulating 1–5 evaluation standards.
                </p>
              </div>
            </div>
          ) : playbook ? (
            <>
              {/* 1. Candidate & Role Overview Banner */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Candidate & Position Card */}
                <div className="lg:col-span-2 bg-gradient-to-r from-slate-900/90 to-indigo-950/30 border border-[var(--border-subtle)] rounded-xl p-4.5 flex flex-col justify-between">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <h3 className="text-lg font-bold text-[var(--text-primary)]">
                          {playbook.candidate.name}
                        </h3>
                        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                          {playbook.candidate.experience} Yrs Exp
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">
                        Target Position: <span className="text-[var(--text-primary)] font-medium">{playbook.job.title}</span> • Level: <span className="text-indigo-300 font-semibold">{playbook.job.level}</span> ({playbook.job.department})
                      </p>
                    </div>

                    {/* Screening Fit Badge */}
                    <div className="flex flex-col items-end">
                      <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]">
                        <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                        <span className="text-xs font-semibold text-[var(--text-secondary)]">Screening Fit:</span>
                        <span className="text-xs font-bold text-emerald-400">
                          {playbook.screeningSummary.score}%
                        </span>
                      </div>
                      <span className="text-[10px] text-[var(--text-muted)] mt-1 uppercase tracking-wider font-semibold">
                        {playbook.screeningSummary.recommendation.replace('_', ' ')}
                      </span>
                    </div>
                  </div>

                  {/* Skills Matched & Missing Chips */}
                  <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-4 text-xs">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] font-semibold text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Matched ({playbook.screeningSummary.skillsMatched.length}):
                      </span>
                      {playbook.screeningSummary.skillsMatched.slice(0, 4).map((s, i) => (
                        <span key={i} className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 text-[10px]">
                          {s}
                        </span>
                      ))}
                      {playbook.screeningSummary.skillsMatched.length > 4 && (
                        <span className="text-[10px] text-[var(--text-muted)]">+{playbook.screeningSummary.skillsMatched.length - 4} more</span>
                      )}
                    </div>

                    {playbook.screeningSummary.skillsMissing.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] font-semibold text-amber-400 flex items-center gap-1">
                          <Target className="w-3 h-3" /> Probed Gaps ({playbook.screeningSummary.skillsMissing.length}):
                        </span>
                        {playbook.screeningSummary.skillsMissing.slice(0, 3).map((s, i) => (
                          <span key={i} className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20 text-[10px]">
                            {s}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Scorecard Widget Card */}
                <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-4.5 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Award className="w-4 h-4 text-indigo-400" />
                      <span className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider">
                        Live Scorecard
                      </span>
                    </div>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {scorecardSummary.count}/{playbook.questions.length} Rated
                    </span>
                  </div>

                  <div className="my-2.5 flex items-center justify-between">
                    <div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-2xl font-black text-[var(--text-primary)]">
                          {scorecardSummary.score10 > 0 ? scorecardSummary.score10 : '--'}
                        </span>
                        <span className="text-xs text-[var(--text-muted)] font-medium">/ 10 Score</span>
                      </div>
                      <p className="text-[10px] text-[var(--text-muted)]">
                        {scorecardSummary.avg5 > 0 ? `Avg: ${scorecardSummary.avg5}/5.0 Stars` : 'Rate questions below to grade'}
                      </p>
                    </div>

                    {interviewId && (
                      <button
                        onClick={handleSubmitScorecard}
                        disabled={submittingFeedback || scorecardSummary.count === 0}
                        className="px-3 py-1.5 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-40"
                      >
                        {submittingFeedback ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Send className="w-3.5 h-3.5" strokeWidth={1.5} />
                        )}
                        <span>Submit feedback</span>
                      </button>
                    )}
                  </div>

                  <div className="w-full bg-[var(--bg-surface-elevated)] rounded-full h-1.5 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{
                        width: `${(scorecardSummary.count / (playbook.questions.length || 1)) * 100}%`,
                      }}
                      transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                      className="bg-gradient-to-r from-[#C89B3C] to-[#4CC38A] h-full rounded-full"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Interviewer Briefing Card */}
              <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-4 flex items-start gap-3.5">
                <div className="p-2 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 flex-shrink-0 mt-0.5">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="flex-1">
                  <h4 className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1">
                    AI Interviewer Briefing & Assessment Strategy
                  </h4>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {playbook.interviewerBriefing}
                  </p>
                </div>
              </div>

              {/* 3. Recommended Time Allocation Timeline */}
              <div className="bg-slate-900/50 border border-[var(--border-subtle)] rounded-xl p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-cyan-400" />
                    <h4 className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider">
                      Recommended 60-Minute Session Timeline
                    </h4>
                  </div>
                  <span className="text-[11px] text-[var(--text-muted)] font-medium">
                    Total: {playbook.recommendedTimeAllocation.reduce((sum, t) => sum + t.minutes, 0)} Mins
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {playbook.recommendedTimeAllocation.map((t, idx) => (
                    <div
                      key={idx}
                      className="bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] rounded-lg p-2.5 flex flex-col justify-between hover:border-slate-600 transition-colors"
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[10px] font-bold text-indigo-300 px-1.5 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20">
                          {t.minutes}m
                        </span>
                        <span className="text-[10px] text-[var(--text-muted)] font-semibold">
                          #{idx + 1}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-[var(--text-primary)] truncate" title={t.phase}>
                        {t.phase.replace(/^\d+\.\s*/, '')}
                      </p>
                      <p className="text-[10px] text-[var(--text-muted)] line-clamp-2 mt-1" title={t.focus}>
                        {t.focus}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* 4. Question Category Tabs & Filter Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                {/* Category Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
                  <button
                    onClick={() => setSelectedCategory('ALL')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                      selectedCategory === 'ALL'
                        ? 'bg-[var(--accent-bg)] text-white'
                        : 'bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
                    }`}
                  >
                    <span>All questions</span>
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono tabular-nums bg-black/15">
                      {categoryCounts.ALL}
                    </span>
                  </button>

                  <button
                    onClick={() => setSelectedCategory('GAP_PROBE')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                      selectedCategory === 'GAP_PROBE'
                        ? 'bg-[var(--accent-bg)] text-white'
                        : 'bg-[var(--bg-surface-elevated)] text-[var(--accent-text)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]'
                    }`}
                  >
                    <Target className="w-3 h-3" strokeWidth={1.5} />
                    <span>Gap probes</span>
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono tabular-nums bg-black/15">
                      {categoryCounts.GAP_PROBE}
                    </span>
                  </button>

                  <button
                    onClick={() => setSelectedCategory('TECHNICAL_CORE')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                      selectedCategory === 'TECHNICAL_CORE'
                        ? 'bg-[var(--accent-bg)] text-white'
                        : 'bg-[var(--bg-surface-elevated)] text-[var(--success-text)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)]'
                    }`}
                  >
                    <Code2 className="w-3 h-3" strokeWidth={1.5} />
                    <span>Tech core</span>
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono tabular-nums bg-black/15">
                      {categoryCounts.TECHNICAL_CORE}
                    </span>
                  </button>

                  <button
                    onClick={() => setSelectedCategory('SYSTEM_DESIGN')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                      selectedCategory === 'SYSTEM_DESIGN'
                        ? 'bg-[var(--accent-bg)] text-white'
                        : 'bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
                    }`}
                  >
                    <Cpu className="w-3 h-3" strokeWidth={1.5} />
                    <span>System design</span>
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono tabular-nums bg-black/15">
                      {categoryCounts.SYSTEM_DESIGN}
                    </span>
                  </button>

                  <button
                    onClick={() => setSelectedCategory('BEHAVIORAL')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap ${
                      selectedCategory === 'BEHAVIORAL'
                        ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/30'
                        : 'bg-[var(--bg-surface-elevated)] text-emerald-400/80 hover:text-emerald-300 border border-[var(--border-subtle)]'
                    }`}
                  >
                    <Users2 className="w-3 h-3 text-emerald-400" />
                    <span>Behavioral</span>
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-500/20 text-emerald-300">
                      {categoryCounts.BEHAVIORAL}
                    </span>
                  </button>
                </div>

                {/* Search & Bulk Expand Controls */}
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 sm:w-56">
                    <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search questions & skills..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg pl-8 pr-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>

                  <button
                    onClick={expandAll}
                    className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] text-[11px] font-medium transition-colors"
                  >
                    Expand All
                  </button>
                  <button
                    onClick={collapseAll}
                    className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] text-[11px] font-medium transition-colors"
                  >
                    Collapse
                  </button>
                </div>
              </div>

              {/* 5. Question Cards Accordion List */}
              <div className="space-y-4">
                {filteredQuestions.length === 0 ? (
                  <div className="text-center py-12 bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] rounded-xl text-[var(--text-muted)] text-xs">
                    No interview questions match the selected category or search filter.
                  </div>
                ) : (
                  filteredQuestions.map((q, index) => {
                    const isExpanded = expandedQuestionIds.has(q.id);
                    const categoryInfo = getCategoryBadge(q.category);
                    const CategoryIcon = categoryInfo.icon;
                    const score = questionScores[q.id] || 0;

                    return (
                      <div
                        key={q.id}
                        className={`border rounded-xl transition-all duration-200 overflow-hidden ${
                          isExpanded
                            ? 'bg-[var(--bg-surface)] border-[var(--border-subtle)] shadow-lg shadow-black/40'
                            : 'bg-slate-900/50 border-[var(--border-subtle)] hover:border-[var(--border-subtle)]'
                        }`}
                      >
                        {/* Question Header Accordion Trigger */}
                        <div
                          onClick={() => toggleExpand(q.id)}
                          className="px-5 py-4 cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-3 select-none"
                        >
                          <div className="flex items-start gap-3 flex-1">
                            <span className="flex-shrink-0 w-6 h-6 rounded-full bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[11px] font-bold text-[var(--text-secondary)] flex items-center justify-center mt-0.5">
                              {index + 1}
                            </span>

                            <div className="space-y-1.5 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold border flex items-center gap-1 ${categoryInfo.color}`}
                                >
                                  <CategoryIcon className="w-3 h-3" />
                                  {categoryInfo.label}
                                </span>

                                {q.targetSkill && (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                                    Target: <span className="font-semibold text-[var(--text-primary)]">{q.targetSkill}</span>
                                  </span>
                                )}

                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${getDifficultyBadge(
                                    q.difficulty
                                  )}`}
                                >
                                  {q.difficulty}
                                </span>

                                {score > 0 && (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                                    <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                                    Scored: {score}/5
                                  </span>
                                )}
                              </div>

                              <p className="text-sm font-semibold text-[var(--text-primary)] leading-snug">
                                &ldquo;{q.question}&rdquo;
                              </p>
                            </div>
                          </div>

                          {/* Quick Score Stars & Expand Toggle */}
                          <div className="flex items-center gap-3 self-end md:self-center">
                            {/* 1-5 Star Quick Rater */}
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center gap-1 bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] px-2 py-1 rounded-lg"
                            >
                              {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                  key={star}
                                  type="button"
                                  onClick={() => handleScoreChange(q.id, star === score ? 0 : star)}
                                  className="p-0.5 hover:scale-110 transition-transform"
                                  title={`Rate Score ${star} / 5`}
                                >
                                  <Star
                                    className={`w-3.5 h-3.5 ${
                                      star <= score
                                        ? 'fill-amber-400 text-amber-400'
                                        : 'text-slate-500 hover:text-[var(--text-secondary)]'
                                    }`}
                                  />
                                </button>
                              ))}
                            </div>

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                copyQuestionText(q.id, q.question);
                              }}
                              className="p-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                              title="Copy question text"
                            >
                              {copiedQuestionId === q.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>

                            <motion.div
                              animate={{ rotate: isExpanded ? 180 : 0 }}
                              transition={{ duration: 0.2 }}
                              className="p-1 text-[var(--text-muted)]"
                            >
                              <ChevronDown className="w-4 h-4" />
                            </motion.div>
                          </div>
                        </div>

                        {/* Expandable Assessment Guide Details */}
                        <AnimatePresence initial={false}>
                          {isExpanded && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                              className="overflow-hidden"
                            >
                              <div className="px-5 pb-5 pt-1 border-t border-[var(--border-subtle)] space-y-4">
                            {/* Objective & Rationale */}
                            <div className="bg-[var(--bg-input)] rounded-lg p-3 border border-[var(--border-subtle)] text-xs">
                              <span className="font-bold text-[var(--text-secondary)] uppercase tracking-wider text-[10px] block mb-1">
                                Evaluation Objective & Rationale:
                              </span>
                              <p className="text-[var(--text-muted)] leading-relaxed">
                                {q.contextAndObjective}
                              </p>
                            </div>

                            {/* Two-column layout: Expected Answers & Scoring Rubric */}
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                              {/* Left Column: Expected Criteria Checklist */}
                              <div className="bg-slate-950/40 border border-[var(--border-subtle)] rounded-lg p-3.5 space-y-2.5">
                                <div className="flex items-center justify-between">
                                  <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    Expected Answer Criteria Checklist
                                  </span>
                                  <span className="text-[10px] text-[var(--text-muted)]">
                                    Live Checkoff
                                  </span>
                                </div>

                                <div className="space-y-1.5">
                                  {q.expectedAnswerCriteria.map((criterion, cIdx) => {
                                    const cKey = `${q.id}-c-${cIdx}`;
                                    const isChecked = checkedCriteria[cKey] || false;
                                    return (
                                      <label
                                        key={cIdx}
                                        className={`flex items-start gap-2 text-xs p-1.5 rounded cursor-pointer transition-colors ${
                                          isChecked
                                            ? 'bg-emerald-950/30 text-emerald-200'
                                            : 'hover:bg-[var(--bg-surface-elevated)]/50 text-[var(--text-secondary)]'
                                        }`}
                                      >
                                        <input
                                          type="checkbox"
                                          checked={isChecked}
                                          onChange={() => handleCriteriaToggle(cKey)}
                                          className="mt-0.5 rounded border-[var(--border-subtle)] text-emerald-500 focus:ring-emerald-500/30"
                                        />
                                        <span className={isChecked ? 'line-through opacity-80' : ''}>
                                          {criterion}
                                        </span>
                                      </label>
                                    );
                                  })}
                                </div>
                              </div>

                              {/* Right Column: 1-5 Scoring Rubric */}
                              <div className="bg-slate-950/40 border border-[var(--border-subtle)] rounded-lg p-3.5 space-y-2.5">
                                <span className="text-[11px] font-bold text-indigo-400 uppercase tracking-wider flex items-center gap-1.5">
                                  <Award className="w-3.5 h-3.5" />
                                  Objective 1–5 Scoring Rubric
                                </span>

                                <div className="space-y-2 text-xs">
                                  {/* Score 1 */}
                                  <div className="p-2 rounded bg-rose-950/20 border border-rose-900/40 text-rose-200/90">
                                    <span className="font-bold text-rose-400 block text-[10px] uppercase mb-0.5">
                                      Score 1 (Unsatisfactory / Severe Gap)
                                    </span>
                                    <p className="text-[11px] leading-relaxed">
                                      {q.scoringRubric.score1}
                                    </p>
                                  </div>

                                  {/* Score 3 */}
                                  <div className="p-2 rounded bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                                    <span className="font-bold text-amber-400 block text-[10px] uppercase mb-0.5">
                                      Score 3 (Competent / Baseline Standard)
                                    </span>
                                    <p className="text-[11px] leading-relaxed">
                                      {q.scoringRubric.score3}
                                    </p>
                                  </div>

                                  {/* Score 5 */}
                                  <div className="p-2 rounded bg-emerald-950/20 border border-emerald-900/40 text-emerald-200/90">
                                    <span className="font-bold text-emerald-400 block text-[10px] uppercase mb-0.5">
                                      Score 5 (Exceptional / Architectural Mastery)
                                    </span>
                                    <p className="text-[11px] leading-relaxed">
                                      {q.scoringRubric.score5}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Red Flags & Follow-up Probes */}
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                              {/* Red Flags Warning Callout */}
                              {q.redFlags && q.redFlags.length > 0 && (
                                <div className="bg-rose-950/20 border border-rose-500/20 rounded-lg p-3">
                                  <span className="text-[10px] font-bold text-rose-400 uppercase tracking-wider flex items-center gap-1 mb-1.5">
                                    <AlertTriangle className="w-3 h-3 text-rose-400" />
                                    Candidate Anti-Pattern Red Flags:
                                  </span>
                                  <ul className="space-y-1">
                                    {q.redFlags.map((rf, rfIdx) => (
                                      <li
                                        key={rfIdx}
                                        className="text-xs text-rose-300/90 flex items-start gap-1.5"
                                      >
                                        <span className="text-rose-500 font-bold">•</span>
                                        <span>{rf}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                              {/* Follow-up Probing Questions */}
                              {q.followUpProbes && q.followUpProbes.length > 0 && (
                                <div className="bg-cyan-950/20 border border-cyan-500/20 rounded-lg p-3">
                                  <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-1 mb-1.5">
                                    <Compass className="w-3 h-3 text-cyan-400" />
                                    Suggested Follow-Up Probes:
                                  </span>
                                  <ul className="space-y-1">
                                    {q.followUpProbes.map((probe, pIdx) => (
                                      <li
                                        key={pIdx}
                                        className="text-xs text-cyan-300/90 flex items-start gap-1.5"
                                      >
                                        <span className="text-cyan-500 font-bold">→</span>
                                        <span>&ldquo;{probe}&rdquo;</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>

                            {/* Interviewer Notes for this question */}
                            <div className="pt-2">
                              <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                                Interviewer Question Notes / Observations:
                              </label>
                              <textarea
                                value={questionNotes[q.id] || ''}
                                onChange={(e) =>
                                  setQuestionNotes((prev) => ({ ...prev, [q.id]: e.target.value }))
                                }
                                placeholder="Record candidate specific responses, depth of explanation, or areas for follow-up..."
                                rows={2}
                                className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-indigo-500"
                              />
                            </div>
                          </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          ) : null}
        </div>

        {/* Footer Bar */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <Sparkles className="w-4 h-4 text-cyan-400" />
            <span>AI Smart Recruitment Playbook Engine</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-xs font-semibold text-[var(--text-secondary)] transition-colors"
            >
              Close Playbook
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

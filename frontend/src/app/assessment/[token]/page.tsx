'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  BrainCircuit,
  Clock,
  CheckCircle2,
  AlertCircle,
  Code2,
  Award,
  ArrowRight,
  XCircle,
} from 'lucide-react';

interface QuestionView {
  id: string;
  skill: string;
  difficulty: string;
  category: string;
  prompt: string;
  codeSnippet?: string;
  options: string[];
  correctIndex?: number;
  selectedIndex?: number;
  explanation?: string;
}

interface PortalSession {
  id: string;
  title: string;
  difficulty: string;
  durationMinutes: number;
  totalQuestions: number;
  status: string;
  expiresAt: string;
  startedAt?: string;
  completedAt?: string;
  scorePercentage?: number;
  correctCount?: number;
  candidate: { firstName: string; lastName: string; email: string };
  job: { title: string; department: string; company?: string; level: string };
  questions: QuestionView[];
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

export default function AssessmentPortalPage() {
  const params = useParams();
  const token = String(params?.token || '');

  const [session, setSession] = useState<PortalSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [submissionResult, setSubmissionResult] = useState<{
    scorePercentage: number;
    correctCount: number;
    totalQuestions: number;
    breakdown: Array<{
      id: string;
      skill: string;
      prompt: string;
      selectedIndex: number;
      correctIndex: number;
      isCorrect: boolean;
      explanation: string;
    }>;
  } | null>(null);

  useEffect(() => {
    if (!token) return;
    const loadSession = async () => {
      try {
        setLoading(true);
        const res = await fetch(`${API_BASE}/assessments/portal/${encodeURIComponent(token)}`);
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'Unable to load assessment.');
        }
        const data: PortalSession = json.data;
        setSession(data);

        if (data.status !== 'COMPLETED' && data.startedAt && data.durationMinutes) {
          const endMs =
            new Date(data.startedAt).getTime() + data.durationMinutes * 60 * 1000;
          const remaining = Math.max(0, Math.floor((endMs - Date.now()) / 1000));
          setSecondsLeft(remaining);
        }
      } catch (err: any) {
        setError(err.message || 'Invalid or expired assessment link.');
      } finally {
        setLoading(false);
      }
    };
    loadSession();
  }, [token]);

  useEffect(() => {
    if (secondsLeft === null || secondsLeft <= 0 || session?.status === 'COMPLETED' || submissionResult) {
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft, session?.status, submissionResult]);

  const formatTimer = (secs: number | null) => {
    if (secs === null) return '--:--';
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    try {
      setSubmitting(true);
      setError(null);
      const res = await fetch(
        `${API_BASE}/assessments/portal/${encodeURIComponent(token)}/submit`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ answers }),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to submit answers');
      }
      setSubmissionResult(json.data);
    } catch (err: any) {
      setError(err.message || 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#090d16] text-slate-200 flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-slate-400">Preparing skill assessment environment...</p>
        </div>
      </div>
    );
  }

  if (error && !session) {
    return (
      <div className="min-h-screen bg-[#090d16] text-slate-200 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-slate-900 border border-slate-800 p-8 text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-rose-400 mx-auto" />
          <h1 className="text-lg font-bold text-white">Assessment Unavailable</h1>
          <p className="text-sm text-slate-400">{error}</p>
          <Link
            href="/careers"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white"
          >
            Browse Open Positions <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  if (!session) return null;

  const answeredCount = Object.keys(answers).length;
  const completedData = submissionResult || (session.status === 'COMPLETED' ? session : null);

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 pb-16">
      <header className="sticky top-0 z-20 border-b border-slate-800 bg-[#090d16]/95 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center shrink-0">
              <BrainCircuit className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-bold text-white truncate">{session.title}</h1>
              <p className="text-[11px] text-slate-400 truncate">
                {session.candidate.firstName} {session.candidate.lastName} &bull; {session.job.title}
              </p>
            </div>
          </div>

          {!completedData && (
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-xs font-mono text-slate-400">
                {answeredCount}/{session.totalQuestions} answered
              </span>
              <div
                className={`px-3 py-1.5 rounded-xl border text-xs font-mono font-bold flex items-center gap-1.5 ${
                  secondsLeft !== null && secondsLeft < 300
                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                    : 'bg-blue-500/15 border-blue-500/30 text-blue-300'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                {formatTimer(secondsLeft)}
              </div>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-8 space-y-6">
        {error && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {completedData ? (
          <div className="space-y-6">
            <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950/40 to-slate-900 border border-slate-800 p-8 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-400">
                <Award className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-bold text-white">Assessment Completed</h2>
              <p className="text-sm text-slate-300">
                Your results have been recorded and shared with the hiring team for{' '}
                <strong>{session.job.title}</strong>.
              </p>
              <div className="inline-flex items-center gap-4 px-5 py-3 rounded-2xl bg-slate-950 border border-slate-800 mt-2">
                <div>
                  <span className="text-[11px] uppercase text-slate-400 block">Final Score</span>
                  <span className="text-2xl font-bold font-mono text-emerald-400">
                    {Math.round(completedData.scorePercentage ?? 0)}%
                  </span>
                </div>
                <div className="h-8 w-px bg-slate-800" />
                <div>
                  <span className="text-[11px] uppercase text-slate-400 block">Correct</span>
                  <span className="text-2xl font-bold font-mono text-white">
                    {completedData.correctCount}/{completedData.totalQuestions}
                  </span>
                </div>
              </div>
            </div>

            {submissionResult?.breakdown && (
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-white">Detailed Answer Review</h3>
                {submissionResult.breakdown.map((item, idx) => (
                  <div
                    key={item.id}
                    className={`p-4 rounded-2xl border text-xs space-y-2 ${
                      item.isCorrect
                        ? 'bg-emerald-950/15 border-emerald-500/30'
                        : 'bg-rose-950/15 border-rose-500/30'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-white">
                        Q{idx + 1}. ({item.skill}) {item.prompt}
                      </span>
                      {item.isCorrect ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      )}
                    </div>
                    <p className="text-slate-300 leading-relaxed">{item.explanation}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {session.questions.map((q, idx) => (
              <div
                key={q.id}
                className="rounded-2xl bg-slate-900/70 border border-slate-800 p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-mono text-blue-400 font-semibold">
                    Question {idx + 1} of {session.totalQuestions}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-300">
                      {q.skill}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 font-mono">
                      {q.category.replace(/_/g, ' ')}
                    </span>
                  </div>
                </div>

                <p className="text-sm font-medium text-white leading-relaxed">{q.prompt}</p>

                {q.codeSnippet && (
                  <pre className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-emerald-300 overflow-x-auto flex items-start gap-2">
                    <Code2 className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                    <code>{q.codeSnippet}</code>
                  </pre>
                )}

                <div className="space-y-2">
                  {q.options.map((opt, optIdx) => {
                    const selected = answers[q.id] === optIdx;
                    return (
                      <label
                        key={optIdx}
                        className={`flex items-start gap-3 p-3 rounded-xl border text-xs cursor-pointer transition-colors ${
                          selected
                            ? 'bg-blue-600/20 border-blue-500 text-white'
                            : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`q-${q.id}`}
                          checked={selected}
                          onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                          className="mt-0.5 accent-blue-500"
                        />
                        <span className="leading-relaxed">{opt}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}

            <div className="flex items-center justify-between gap-4 pt-2">
              <p className="text-xs text-slate-400">
                Ensure you have reviewed all answers before submitting.
              </p>
              <button
                type="submit"
                disabled={submitting || answeredCount === 0}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-sm font-semibold shadow-lg shadow-blue-600/25 disabled:opacity-50"
              >
                {submitting ? 'Submitting & Grading...' : 'Submit Skill Assessment'}
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}

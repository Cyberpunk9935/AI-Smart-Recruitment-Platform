'use client';

import React, { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  CalendarCheck,
  Lock,
  UserCheck,
  X,
} from 'lucide-react';

export interface EligibleAssessmentItem {
  id: string;
  candidateId?: string;
  jobId?: string;
  applicationId?: string | null;
  title: string;
  scorePercentage?: number | null;
  correctCount?: number | null;
  totalQuestions: number;
  candidate?: { id: string; firstName: string; lastName: string; email: string };
  job?: { id: string; title: string; department?: string; level?: string };
}

interface ScheduleFromAssessmentModalProps {
  assessment: EligibleAssessmentItem | null;
  onClose: () => void;
  onScheduled: (msg: string) => void;
}

export default function ScheduleFromAssessmentModal({
  assessment,
  onClose,
  onScheduled,
}: ScheduleFromAssessmentModalProps) {
  const [interviewers, setInterviewers] = useState<
    Array<{ id: string; firstName: string; lastName: string; email: string; role: string }>
  >([]);
  const [loadingInterviewers, setLoadingInterviewers] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [interviewerId, setInterviewerId] = useState('');
  const [roundType, setRoundType] = useState('TECHNICAL');
  const [scheduledDate, setScheduledDate] = useState(
    new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 16)
  );
  const [duration, setDuration] = useState(45);
  const [meetingLink, setMeetingLink] = useState('');
  const [notifyCandidate, setNotifyCandidate] = useState(true);

  useEffect(() => {
    if (!assessment) return;
    setError(null);
    setLoadingInterviewers(true);
    api
      .getAvailableInterviewers()
      .then((list) => {
        const clean = Array.isArray(list) ? list : [];
        const dedicated = clean.filter((u) => u.role === 'INTERVIEWER');
        const pool = dedicated.length > 0 ? dedicated : clean;
        setInterviewers(pool);
        setInterviewerId(pool[0]?.id || '');
      })
      .catch(() => {
        setInterviewers([]);
      })
      .finally(() => setLoadingInterviewers(false));
  }, [assessment]);

  if (!assessment) return null;

  const candidateName = assessment.candidate
    ? `${assessment.candidate.firstName} ${assessment.candidate.lastName}`
    : 'Candidate';
  const roleLabel = assessment.job?.title
    ? `${assessment.job.title}${assessment.job.department ? ` (${assessment.job.department})` : ''}`
    : assessment.title;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    if (!interviewerId) {
      setError('Please select which Interviewer will conduct this interview.');
      return;
    }

    try {
      setSubmitting(true);
      await api.scheduleInterview({
        assessmentId: assessment.id,
        candidateId: assessment.candidateId || assessment.candidate?.id,
        jobId: assessment.jobId || assessment.job?.id,
        applicationId: assessment.applicationId || undefined,
        interviewerId,
        type: roundType,
        scheduledDate: new Date(scheduledDate).toISOString(),
        duration: Number(duration) || 45,
        meetingLink: meetingLink.trim() || undefined,
        notifyCandidate,
        notifyInterviewer: true,
      });
      onScheduled(`Interview scheduled for ${candidateName} (${roleLabel}).`);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to schedule interview');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90vh] bg-[#0E1116] border border-white/15 rounded-2xl flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Pinned Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] bg-[#08090C] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#191920] hover:bg-[#23232B] border border-white/10 text-xs font-medium text-[#D4D4D8] hover:text-white transition-colors shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </button>
            <h2 className="text-base font-semibold text-[#EDEDED] flex items-center gap-2 truncate">
              <CalendarCheck className="w-4 h-4 text-[#4CC38A] shrink-0" />
              Schedule Eligible Interview
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#B4B4BE] hover:text-white hover:bg-[#191920]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto flex-1 space-y-4 text-xs">
          {error && (
            <div className="p-3 rounded-xl bg-[#2A1014]/90 border border-[#F87171]/40 text-[#FECACA] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#F87171]" />
              <span>{error}</span>
            </div>
          )}

          {/* Locked Candidate & Assessed Role Summary */}
          <div className="p-4 rounded-xl bg-[#090B0E] border border-[#C89B3C]/35 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#F3D792] inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#C89B3C]" />
                Candidate &amp; Assessed Role Locked
              </span>
              <span className="px-2 py-0.5 rounded bg-[#0C1C15] border border-[#4CC38A]/40 text-[#6EE7B7] font-mono text-[10px] inline-flex items-center gap-1">
                <Award className="w-3 h-3" />
                Eligible · {Math.round(assessment.scorePercentage ?? 0)}%
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <span className="text-[10px] uppercase tracking-wider text-[#B4B4BE] block">
                  Candidate
                </span>
                <p className="font-semibold text-[#F8FAFC] mt-0.5">{candidateName}</p>
                {assessment.candidate?.email && (
                  <p className="text-[11px] text-[#B4B4BE] font-mono truncate">
                    {assessment.candidate.email}
                  </p>
                )}
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-wider text-[#B4B4BE] block">
                  Job Role (Locked)
                </span>
                <input
                  type="text"
                  readOnly
                  disabled
                  value={roleLabel}
                  aria-label="Locked assessed job role"
                  className="mt-1 w-full bg-[#12151C] border border-white/10 rounded-lg px-2.5 py-1.5 text-[#D4D4D8] font-medium cursor-not-allowed opacity-90"
                />
              </div>
            </div>
          </div>

          {/* Assign Which Interviewer */}
          <div>
            <label className="font-medium text-[#E4E4E7] mb-1.5 flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-[#4CC38A]" />
              Assign Interviewer *
            </label>
            {loadingInterviewers ? (
              <p className="text-[#B4B4BE]">Loading available interviewers...</p>
            ) : interviewers.length > 0 ? (
              <select
                required
                value={interviewerId}
                onChange={(e) => setInterviewerId(e.target.value)}
                className="w-full rounded-xl bg-[#090B0E] border border-white/15 px-3 py-2.5 text-[#F8FAFC] focus:outline-none focus:border-[#C89B3C]"
              >
                {interviewers.map((iv) => (
                  <option key={iv.id} value={iv.id}>
                    {iv.firstName} {iv.lastName} ({iv.email}) · {iv.role}
                  </option>
                ))}
              </select>
            ) : (
              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/35 text-amber-200">
                No active Interviewer accounts found. Create or approve an Interviewer first.
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-[#E4E4E7] mb-1">Round Type</label>
              <select
                value={roundType}
                onChange={(e) => setRoundType(e.target.value)}
                className="w-full rounded-xl bg-[#090B0E] border border-white/15 px-3 py-2 text-[#F8FAFC] focus:outline-none focus:border-[#C89B3C]"
              >
                <option value="TECHNICAL">Technical</option>
                <option value="PHONE_SCREEN">Phone Screen</option>
                <option value="HR">HR</option>
                <option value="BEHAVIORAL">Behavioral</option>
                <option value="FINAL">Final</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-[#E4E4E7] mb-1">Duration</label>
              <select
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="w-full rounded-xl bg-[#090B0E] border border-white/15 px-3 py-2 text-[#F8FAFC] focus:outline-none focus:border-[#C89B3C]"
              >
                <option value={30}>30 Minutes</option>
                <option value={45}>45 Minutes</option>
                <option value={60}>60 Minutes</option>
                <option value={90}>90 Minutes</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-medium text-[#E4E4E7] mb-1">
              Scheduled Date &amp; Time *
            </label>
            <input
              type="datetime-local"
              required
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
              className="w-full rounded-xl bg-[#090B0E] border border-white/15 px-3 py-2 text-[#F8FAFC] focus:outline-none focus:border-[#C89B3C]"
            />
          </div>

          <div>
            <label className="block font-medium text-[#E4E4E7] mb-1">
              Video Meeting Link (Optional)
            </label>
            <input
              type="url"
              value={meetingLink}
              onChange={(e) => setMeetingLink(e.target.value)}
              placeholder="https://meet.google.com/..."
              className="w-full rounded-xl bg-[#090B0E] border border-white/15 px-3 py-2 text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#C89B3C]"
            />
          </div>

          <label className="flex items-center gap-2 text-[#D4D4D8] cursor-pointer">
            <input
              type="checkbox"
              checked={notifyCandidate}
              onChange={(e) => setNotifyCandidate(e.target.checked)}
              className="w-4 h-4 rounded accent-[#4CC38A]"
            />
            <span>Send interview invite email to candidate &amp; assigned interviewer</span>
          </label>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-[#191920] hover:bg-[#23232B] text-[#D4D4D8] font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !interviewerId}
              className="px-4 py-2 rounded-lg bg-[#4CC38A] hover:bg-[#3DB37B] text-[#09120D] font-semibold disabled:opacity-45"
            >
              {submitting ? 'Scheduling...' : 'Assign Interviewer & Schedule'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

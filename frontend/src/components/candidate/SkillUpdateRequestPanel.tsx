'use client';

import React, { useState } from 'react';
import { api } from '@/lib/api';
import { SkillUpdateRequest } from '@/types';
import { AlertCircle, CheckCircle2, Clock, Lock, Send, XCircle } from 'lucide-react';

interface SkillUpdateRequestPanelProps {
  latestRequest?: SkillUpdateRequest | null;
  canRetakeSkillTest?: boolean;
  onSubmitted?: () => Promise<void> | void;
}

export default function SkillUpdateRequestPanel({
  latestRequest,
  canRetakeSkillTest = false,
  onSubmitted,
}: SkillUpdateRequestPanelProps) {
  const [reason, setReason] = useState('');
  const [desiredSkillsText, setDesiredSkillsText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isPending = latestRequest?.status === 'PENDING';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 5) {
      setError('Please enter a brief explanation (minimum 5 characters) for the Administrator.');
      return;
    }
    try {
      setSubmitting(true);
      setError(null);
      const requestedSkills = desiredSkillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await api.requestSkillUpdate({
        reason: reason.trim(),
        requestedSkills: requestedSkills.length > 0 ? requestedSkills : undefined,
      });
      setReason('');
      setDesiredSkillsText('');
      setSuccessMsg('Request sent to Admin. Once approved, you can update skills once and retake the test.');
      if (onSubmitted) await onSubmitted();
    } catch (err: any) {
      setError(err?.message || 'Failed to submit skill update request.');
    } finally {
      setSubmitting(false);
    }
  };

  if (canRetakeSkillTest) {
    return (
      <div className="p-4 rounded-xl bg-[#0C1C15]/85 border border-[#4CC38A]/40 text-xs flex items-start gap-2.5">
        <CheckCircle2 className="w-4 h-4 text-[#4CC38A] shrink-0 mt-0.5" strokeWidth={1.75} />
        <div>
          <p className="font-semibold text-[#6EE7B7]">
            Admin approved: Skills unlocked for one-time update &amp; retake
          </p>
          <p className="text-[#D4D4D8] mt-0.5">
            Update and confirm your skills, then start your 60-minute AI MCQ retake. Once completed, skills &amp; results lock again.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-5 rounded-xl bg-[#090B0E]/85 border border-white/[0.1] space-y-3.5 text-xs">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          <Lock className="w-4 h-4 text-[#C89B3C] shrink-0 mt-0.5" strokeWidth={1.75} />
          <div>
            <h3 className="text-sm font-semibold text-[#EDEDED]">
              Need to update skills or retake the test?
            </h3>
            <p className="text-[11px] text-[#B4B4BE] mt-0.5">
              Skills and verified test results are locked after confirmation. Submit a request to Admin for a one-time unlock &amp; retake.
            </p>
          </div>
        </div>

        {latestRequest && (
          <span
            className={`px-2.5 py-0.5 rounded-md text-[10px] font-mono border shrink-0 ${
              latestRequest.status === 'PENDING'
                ? 'bg-[#C89B3C]/15 text-[#F3D792] border-[#C89B3C]/40'
                : latestRequest.status === 'REJECTED'
                  ? 'bg-[#2A1014] text-[#FCA5A5] border-[#F87171]/40'
                  : 'bg-[#0C1C15] text-[#6EE7B7] border-[#4CC38A]/40'
            }`}
          >
            {latestRequest.status}
          </span>
        )}
      </div>

      {isPending ? (
        <div className="p-3.5 rounded-lg bg-[#171510]/90 border border-[#C89B3C]/35 flex items-start gap-2 text-[#F3D792]">
          <Clock className="w-4 h-4 shrink-0 mt-0.5 text-[#C89B3C]" strokeWidth={1.5} />
          <div className="space-y-1">
            <p className="font-medium">Pending Administrator review</p>
            {latestRequest?.reason && (
              <p className="text-[11px] text-[#D4D4D8]">Reason: {latestRequest.reason}</p>
            )}
            {latestRequest?.requestedSkills && latestRequest.requestedSkills.length > 0 && (
              <p className="text-[11px] text-[#B4B4BE]">
                Requested skills: {latestRequest.requestedSkills.join(', ')}
              </p>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          {latestRequest?.status === 'REJECTED' && (
            <div className="p-3 rounded-lg bg-[#2A1014]/80 border border-[#F87171]/30 flex items-start gap-2 text-[#FECACA] text-[11px]">
              <XCircle className="w-4 h-4 shrink-0 text-[#F87171] mt-0.5" strokeWidth={1.5} />
              <div>
                <p className="font-medium">Previous request declined</p>
                {latestRequest.reviewNotes && <p className="opacity-90 mt-0.5">{latestRequest.reviewNotes}</p>}
              </div>
            </div>
          )}

          {error && (
            <div className="p-2.5 rounded-lg bg-[#2A1014]/90 border border-[#F87171]/40 text-[#FECACA] text-[11px] flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 text-[#F87171]" strokeWidth={1.5} />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-2.5 rounded-lg bg-[#0C1C15]/90 border border-[#4CC38A]/40 text-[#6EE7B7] text-[11px] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#4CC38A]" strokeWidth={1.5} />
              <span>{successMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-medium text-[#D4D4D8] mb-1">
              Reason for skill update / retake request <span className="text-[#F87171]">*</span>
            </label>
            <textarea
              rows={2}
              maxLength={500}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why you want to update your confirmed skills or retake the test (e.g. acquired FastAPI & Docker certification)..."
              className="w-full bg-[#060709] border border-white/15 rounded-xl p-3 text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#C89B3C]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#D4D4D8] mb-1">
              Target skills to add or change (optional, comma-separated)
            </label>
            <input
              type="text"
              value={desiredSkillsText}
              onChange={(e) => setDesiredSkillsText(e.target.value)}
              placeholder="e.g. Python, FastAPI, PostgreSQL, Docker"
              className="w-full bg-[#060709] border border-white/15 rounded-xl px-3 py-2 text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#C89B3C]"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting || reason.trim().length < 5}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C89B3C] hover:bg-[#D6AA4C] text-[#111318] font-semibold transition-colors disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
              {submitting ? 'Submitting request...' : 'Request Admin approval'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

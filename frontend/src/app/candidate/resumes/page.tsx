'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { api } from '@/lib/api';
import { normalizeSkills } from '@/lib/formatters';
import { ParsedResumeData } from '@/types';
import {
  Upload,
  FileText,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Check,
  Plus,
  Compass,
  Lock,
} from 'lucide-react';

export default function CandidateResumesPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [candidate, setCandidate] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [parsing, setParsing] = useState(false);
  const [savingReview, setSavingReview] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [parsedPreview, setParsedPreview] = useState<ParsedResumeData | null>(null);
  const [selectedReviewSkills, setSelectedReviewSkills] = useState<string[]>([]);
  const [customExtractedSkill, setCustomExtractedSkill] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadProfile = async () => {
    try {
      setLoading(true);
      const profile = await api.getMyCandidateProfile();
      setCandidate(profile);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Failed to load resume profile' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const isSkillsLocked =
    Boolean(candidate?.skillsLocked) && !Boolean(candidate?.canRetakeSkillTest);

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setParsing(true);
      setMessage(null);
      const parsed = await api.parseResume(file);
      const extracted = normalizeSkills(parsed.skills);
      const existingSaved = normalizeSkills(candidate?.skills);
      const mergedUnique = Array.from(
        new Map(
          [...existingSaved, ...extracted].map((s) => [s.toLowerCase(), s])
        ).values()
      );
      setPendingFile(file);
      setParsedPreview(parsed);
      setSelectedReviewSkills(mergedUnique);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Failed to parse resume file' });
    } finally {
      setParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const toggleReviewSkill = (skill: string) => {
    setSelectedReviewSkills((prev) => {
      const exists = prev.some((s) => s.toLowerCase() === skill.toLowerCase());
      if (exists) {
        return prev.filter((s) => s.toLowerCase() !== skill.toLowerCase());
      }
      return [...prev, skill];
    });
  };

  const handleAddCustomReviewSkill = () => {
    const trimmed = customExtractedSkill.trim().replace(/,+$/, '');
    if (!trimmed) return;
    setSelectedReviewSkills((prev) =>
      prev.some((s) => s.toLowerCase() === trimmed.toLowerCase()) ? prev : [...prev, trimmed]
    );
    setCustomExtractedSkill('');
  };

  const handleConfirmUpload = async (includeConfirmedSkills: boolean) => {
    if (!pendingFile) return;
    try {
      setSavingReview(true);
      setMessage(null);
      const skillsToSave = includeConfirmedSkills
        ? selectedReviewSkills
        : normalizeSkills(candidate?.skills);

      await api.uploadCandidateResume(pendingFile, {
        customData: {
          skills: skillsToSave,
          ...(typeof parsedPreview?.experience === 'number'
            ? { experience: parsedPreview.experience }
            : {}),
        },
      });
      setMessage({
        type: 'success',
        text: includeConfirmedSkills
          ? `Resume "${pendingFile.name}" saved with ${skillsToSave.length} confirmed skill(s). Your Career Explorer recommendations have been updated.`
          : `Resume "${pendingFile.name}" saved while preserving your existing saved skills.`,
      });
      setPendingFile(null);
      setParsedPreview(null);
      await loadProfile();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Failed to save resume and confirmed skills' });
    } finally {
      setSavingReview(false);
    }
  };

  const skills: string[] = normalizeSkills(candidate?.skills);

  return (
    <ProtectedRoute allowedRoles={['CANDIDATE', 'ADMIN']}>
      <AppShell>
        <div className="space-y-6 pb-12 max-w-4xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-blue-950/40 via-slate-900/60 to-purple-950/40 p-6 rounded-2xl border border-blue-900/30">
            <div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 uppercase font-semibold">
                AI Powered
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] mt-1">
                Resume Management &amp; Parser
              </h1>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Upload PDF, DOCX, or TXT resumes for instant AI skill extraction and profile syncing.
              </p>
            </div>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg,.webp"
                onChange={handleFileSelected}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={parsing || savingReview}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white text-xs font-medium transition-colors disabled:opacity-50"
              >
                <Upload className="w-4 h-4" />
                {parsing ? 'Parsing Resume...' : 'Upload & Review Resume'}
              </button>
            </div>
          </div>

          {pendingFile && parsedPreview && (
            <div className="glass-panel p-6 rounded-2xl border border-[#C89B3C]/45 space-y-4 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#C89B3C]/15 text-[#F3D792] border border-[#C89B3C]/35 uppercase">
                    Step 2 · Review Extracted Skills Before Saving
                  </span>
                  <h2 className="text-base font-semibold text-[var(--text-primary)] mt-1.5">
                    Confirm skills from &ldquo;{pendingFile.name}&rdquo;
                  </h2>
                  <p className="text-[var(--text-muted)] mt-0.5">
                    Select or adjust extracted skills before adding them to your profile and Career Explorer recommendations.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPendingFile(null);
                    setParsedPreview(null);
                  }}
                  className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  Cancel
                </button>
              </div>

              {isSkillsLocked ? (
                <div className="p-3 rounded-xl bg-[#171510] border border-[#C89B3C]/35 text-[#F3D792] flex items-center gap-2">
                  <Lock className="w-4 h-4 shrink-0 text-[#C89B3C]" />
                  <span>
                    Your profile skills are currently locked. Uploading this resume updates your resume file while keeping your locked skills unchanged.
                  </span>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap gap-2">
                    {Array.from(
                      new Map(
                        [...selectedReviewSkills, ...normalizeSkills(parsedPreview.skills)].map((s) => [
                          s.toLowerCase(),
                          s,
                        ])
                      ).values()
                    ).map((skill) => {
                      const active = selectedReviewSkills.some(
                        (s) => s.toLowerCase() === skill.toLowerCase()
                      );
                      return (
                        <button
                          key={skill}
                          type="button"
                          onClick={() => toggleReviewSkill(skill)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-medium transition-colors ${
                            active
                              ? 'bg-[#0C1C15] border-[#4CC38A]/50 text-[#6EE7B7]'
                              : 'bg-[#090B0E] border-white/10 text-[#B4B4BE] hover:border-white/25'
                          }`}
                        >
                          {active && <Check className="w-3 h-3 text-[#4CC38A]" />}
                          <span>{skill}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customExtractedSkill}
                      onChange={(e) => setCustomExtractedSkill(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustomReviewSkill();
                        }
                      }}
                      placeholder="Add another skill (e.g. Excel, SQL, Tableau)"
                      className="flex-1 bg-[#090B0E] border border-white/15 rounded-xl px-3 py-2 text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#C89B3C]"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomReviewSkill}
                      className="px-3.5 py-2 rounded-xl bg-[#191920] hover:bg-[#23232B] border border-white/15 text-[#EDEDED] font-medium inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add
                    </button>
                  </div>
                </>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-white/[0.08]">
                <button
                  type="button"
                  disabled={savingReview}
                  onClick={() => handleConfirmUpload(false)}
                  className="px-4 py-2 rounded-xl bg-[#191920] hover:bg-[#23232B] border border-white/15 text-[#EDEDED] font-medium disabled:opacity-50"
                >
                  Save Resume Only
                </button>
                {!isSkillsLocked && (
                  <button
                    type="button"
                    disabled={savingReview}
                    onClick={() => handleConfirmUpload(true)}
                    className="px-4 py-2 rounded-xl bg-[#C89B3C] hover:bg-[#D6AA4C] text-[#111318] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {savingReview
                      ? 'Saving...'
                      : `Confirm & Save ${selectedReviewSkills.length} Skill(s)`}
                  </button>
                )}
              </div>
            </div>
          )}

          {message && (
            <div
              className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
                message.type === 'success'
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                  : 'bg-red-500/15 border-red-500/30 text-red-300'
              }`}
            >
              {message.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{message.text}</span>
            </div>
          )}

          <div className="glass-panel p-6 rounded-2xl border border-[var(--border-subtle)] space-y-4 text-xs">
            <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-400" /> Current Stored Resume
            </h2>

            {loading ? (
              <p className="text-[var(--text-muted)] py-6 text-center">Loading resume details...</p>
            ) : candidate?.resume || candidate?.resumeText ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-semibold text-[var(--text-primary)]">
                        {candidate.resume || 'Parsed Resume Document'}
                      </p>
                      <p className="text-[var(--text-muted)] text-[11px]">
                        Last updated {new Date(candidate.updatedAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Active Profile Resume
                  </span>
                </div>

                {skills.length > 0 && (
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <p className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                        Saved Profile Skills ({skills.length})
                      </p>
                      <Link
                        href="/candidate/career-explorer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#C89B3C] hover:underline"
                      >
                        <Compass className="w-3.5 h-3.5" />
                        View Career Explorer Suggestions
                      </Link>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {skills.map((skill, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 font-mono text-[11px]"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {candidate.resumeText && (
                  <div>
                    <p className="font-semibold text-[var(--text-primary)] mb-1.5">Extracted Text Preview</p>
                    <pre className="p-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[var(--text-secondary)] whitespace-pre-wrap max-h-60 overflow-y-auto font-mono text-[11px]">
                      {candidate.resumeText}
                    </pre>
                  </div>
                )}
              </div>
            ) : (
              <div className="py-10 text-center text-[var(--text-muted)] border border-dashed border-[var(--border-subtle)] rounded-xl">
                No resume uploaded yet. Click &ldquo;Upload Resume&rdquo; above to parse and attach your CV.
              </div>
            )}
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}

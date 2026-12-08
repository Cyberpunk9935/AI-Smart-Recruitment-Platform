'use client';

import React, { useEffect, useRef, useState } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { api } from '@/lib/api';
import { normalizeSkills } from '@/lib/formatters';
import { Upload, FileText, CheckCircle2, AlertCircle, Sparkles } from 'lucide-react';

export default function CandidateResumesPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [candidate, setCandidate] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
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

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploading(true);
      setMessage(null);
      await api.uploadCandidateResume(file);
      setMessage({
        type: 'success',
        text: `Resume "${file.name}" parsed and saved to your profile.`,
      });
      await loadProfile();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Failed to parse and upload resume' });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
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
                disabled={uploading}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white text-xs font-medium transition-colors disabled:opacity-50"
              >
                <Upload className="w-4 h-4" />
                {uploading ? 'Parsing & Saving...' : 'Upload Resume'}
              </button>
            </div>
          </div>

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
                    <p className="font-semibold text-[var(--text-primary)] mb-2 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                      Extracted Skills ({skills.length})
                    </p>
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

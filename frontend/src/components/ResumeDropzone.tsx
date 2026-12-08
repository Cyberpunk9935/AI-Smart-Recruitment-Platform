'use client';

import React, { useState, useRef, useCallback } from 'react';
import {
  UploadCloud,
  FileText,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  X,
  Plus,
  Loader2,
  Briefcase,
  UserCheck,
  Zap,
  Clock,
  MapPin,
  Mail,
  Phone,
  GraduationCap,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import { api } from '@/lib/api';
import { Candidate, Job, ParsedResumeData, ResumeUploadResponse } from '@/types';
import { motion } from 'motion/react';

interface ResumeDropzoneProps {
  isOpen?: boolean;
  onClose?: () => void;
  onSuccess?: (response: ResumeUploadResponse) => void;
  jobs?: Job[];
  defaultJobId?: string;
  inline?: boolean;
}

export default function ResumeDropzone({
  isOpen = true,
  onClose,
  onSuccess,
  jobs = [],
  defaultJobId = '',
  inline = false,
}: ResumeDropzoneProps) {
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [parsing, setParsing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [parsingStage, setParsingStage] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [parsedData, setParsedData] = useState<ParsedResumeData | null>(null);

  // Form editable state
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editExperience, setEditExperience] = useState<number>(0);
  const [skillsList, setSkillsList] = useState<string[]>([]);
  const [newSkillInput, setNewSkillInput] = useState('');
  const [selectedJobId, setSelectedJobId] = useState<string>(defaultJobId);
  const [uploadResult, setUploadResult] = useState<ResumeUploadResponse | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  const processFile = async (file: File) => {
    const validExtensions = ['.pdf', '.docx', '.doc', '.txt', '.png', '.jpg', '.jpeg', '.webp'];
    const fileName = file.name.toLowerCase();
    const isValid = validExtensions.some((ext) => fileName.endsWith(ext));

    if (!isValid) {
      setError('Please upload a valid document (.PDF, .DOCX, .TXT) or scanned image (.PNG, .JPG, .WEBP).');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError('File size exceeds the 10MB limit.');
      return;
    }

    setError(null);
    setSelectedFile(file);
    setParsing(true);

    try {
      setParsingStage('Extracting document text & running OCR if scanned...');
      const result = await api.parseResume(file);

      setParsedData(result);
      setEditFirstName(result.firstName || 'Candidate');
      setEditLastName(result.lastName || 'Profile');
      setEditEmail(result.email || '');
      setEditPhone(result.phone || '');
      setEditLocation(result.location || '');
      setEditExperience(result.experience || 0);
      setSkillsList(Array.isArray(result.skills) ? result.skills : []);
    } catch (err: any) {
      console.error('Resume parsing failed:', err);
      setError(err.message || 'Failed to parse resume document.');
    } finally {
      setParsing(false);
      setParsingStage('');
    }
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    setSkillsList(skillsList.filter((s) => s !== skillToRemove));
  };

  const handleAddSkill = () => {
    const trimmed = newSkillInput.trim();
    if (trimmed && !skillsList.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setSkillsList([...skillsList, trimmed]);
      setNewSkillInput('');
    }
  };

  const handleKeyDownSkill = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddSkill();
    }
  };

  const handleConfirmAndSave = async () => {
    if (!selectedFile) return;
    if (!editEmail.trim() || !editFirstName.trim()) {
      setError('First name and email are required to save candidate.');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      const response = await api.uploadCandidateResume(selectedFile, {
        jobId: selectedJobId || undefined,
        customData: {
          firstName: editFirstName.trim(),
          lastName: editLastName.trim(),
          email: editEmail.trim(),
          phone: editPhone.trim(),
          location: editLocation.trim(),
          experience: Number(editExperience),
          skills: skillsList,
        },
      });

      setUploadResult(response);
      if (onSuccess) {
        onSuccess(response);
      }
    } catch (err: any) {
      console.error('Save candidate error:', err);
      setError(err.message || 'Failed to create candidate and process screening.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetUpload = () => {
    setSelectedFile(null);
    setParsedData(null);
    setUploadResult(null);
    setError(null);
    setSkillsList([]);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  if (!inline && !isOpen) return null;

  const content = (
    <div className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl shadow-2xl overflow-hidden flex flex-col text-[var(--text-primary)]">
      {/* Modal / Panel Header */}
      <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-indigo-500/30 text-indigo-400">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-semibold text-[var(--text-primary)] text-base flex items-center gap-2">
              AI Resume Parser & Intake
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                Auto-Extract
              </span>
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Drag & drop any resume for instant parsing, skill extraction, and automated screening.
            </p>
          </div>
        </div>

        {!inline && onClose && (
          <button
            onClick={onClose}
            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-surface-elevated)] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <div className="p-6 space-y-6">
        {/* Error Notification */}
        {error && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-start gap-3">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div className="flex-1">{error}</div>
            <button onClick={() => setError(null)} className="text-rose-400 hover:text-rose-200">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* State 1: Dropzone (No file selected or parsing) */}
        {!parsedData && !uploadResult && (
          <div>
            <div
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              onClick={() => !parsing && fileInputRef.current?.click()}
              className={`relative cursor-pointer rounded-xl border-2 border-dashed transition-colors p-8 flex flex-col items-center justify-center text-center ${
                dragActive
                  ? 'border-[var(--accent-bg)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border-subtle)] hover:border-[var(--accent-border)] hover:bg-[var(--bg-surface-elevated)] bg-[#101014]/72  shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.doc,.txt,.png,.jpg,.jpeg,.webp"
                onChange={handleFileChange}
                className="hidden"
                disabled={parsing}
              />

              {parsing ? (
                <div className="py-6 flex flex-col items-center gap-4 relative w-full overflow-hidden rounded-xl">
                  <div
                    aria-hidden="true"
                    className="ai-scan-beam pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-transparent via-[#C89B3C]/20 to-transparent border-b border-[#C89B3C]/65"
                  />
                  <div className="relative z-10">
                    <div className="w-14 h-14 rounded-full border-4 border-[var(--accent-border)] border-t-[var(--accent-text)] animate-spin" />
                    <Sparkles className="w-6 h-6 text-[var(--accent-text)] absolute inset-0 m-auto" strokeWidth={1.5} />
                  </div>
                  <div className="relative z-10 text-center">
                    <h4 className="text-sm font-medium text-[var(--text-primary)] mb-1">Analyzing resume</h4>
                    <p className="text-xs text-[var(--accent-text)] font-mono">
                      {parsingStage || 'Extracting candidate details...'}
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="w-12 h-12 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--accent-text)] flex items-center justify-center mb-4">
                    <UploadCloud className="w-6 h-6" strokeWidth={1.5} />
                  </div>

                  <h4 className="text-sm font-medium text-[var(--text-primary)] mb-1">
                    Drag and drop resume here, or <span className="text-indigo-400 underline">browse files</span>
                  </h4>
                  <p className="text-xs text-[var(--text-muted)] max-w-sm mb-4">
                    Supports PDF (native &amp; scanned via OCR), Word (.DOCX, .DOC), TXT, or image resumes up to 10MB.
                  </p>

                  <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] text-[var(--text-muted)] bg-[var(--bg-surface-elevated)] px-3 py-1.5 rounded-full border border-[var(--border-subtle)]">
                    <span className="flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-400" /> PDF &amp; Tesseract OCR
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Skill Section &amp; Taxonomy Analysis
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Instant AI Matching
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* State 2: Parsed Preview & Editor */}
        {parsedData && !uploadResult && (
          <div className="space-y-6">
            {/* File info banner */}
            <div className="p-3 bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] rounded-xl flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2 rounded-lg bg-indigo-500/20 text-indigo-400 shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-xs font-medium text-[var(--text-primary)] truncate max-w-xs sm:max-w-md">
                      {selectedFile?.name}
                    </p>
                    {parsedData.extractionMethod && (
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                          parsedData.ocrUsed
                            ? 'bg-purple-500/20 text-purple-300 border-purple-500/30'
                            : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                        }`}
                      >
                        {parsedData.ocrUsed
                          ? `OCR (${parsedData.ocrConfidence ? `${parsedData.ocrConfidence}% conf.` : 'Tesseract'})`
                          : parsedData.extractionMethod.replace('_', ' ')}
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-[var(--text-muted)]">
                    {((selectedFile?.size || 0) / 1024).toFixed(1)} KB •{' '}
                    {parsedData.pageCount ? `${parsedData.pageCount} page(s) • ` : ''}
                    {(parsedData.rawText || '').length} chars • Extracted {skillsList.length} skills &amp;{' '}
                    {editExperience} yrs exp
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={resetUpload}
                className="text-xs text-[var(--text-muted)] hover:text-indigo-400 flex items-center gap-1 px-2 py-1 rounded hover:bg-[var(--bg-surface-elevated)]/50 transition-colors shrink-0"
              >
                <RefreshCw className="w-3 h-3" /> Re-upload
              </button>
            </div>

            {/* Editable Profile Information */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">First Name</label>
                <input
                  type="text"
                  value={editFirstName}
                  onChange={(e) => setEditFirstName(e.target.value)}
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-indigo-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Last Name</label>
                <input
                  type="text"
                  value={editLastName}
                  onChange={(e) => setEditLastName(e.target.value)}
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-indigo-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5 flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5 text-[var(--text-muted)]" /> Email Address
                </label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-indigo-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5 flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-[var(--text-muted)]" /> Phone Number
                </label>
                <input
                  type="text"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="e.g. +1 (555) 000-0000"
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[var(--text-muted)]" /> Location
                </label>
                <input
                  type="text"
                  value={editLocation}
                  onChange={(e) => setEditLocation(e.target.value)}
                  placeholder="e.g. San Francisco, CA"
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[var(--text-muted)]" /> Total Experience (Years)
                </label>
                <input
                  type="number"
                  min="0"
                  max="40"
                  value={editExperience}
                  onChange={(e) => setEditExperience(Number(e.target.value))}
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            {/* Extracted Education snippet if present */}
            {parsedData.education && parsedData.education.length > 0 && (
              <div className="p-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] flex items-start gap-2.5">
                <GraduationCap className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                <div>
                  <span className="text-xs font-medium text-[var(--text-secondary)]">Detected Education: </span>
                  <span className="text-xs text-[var(--text-muted)]">{parsedData.education.join(' • ')}</span>
                </div>
              </div>
            )}

            {/* Skills Tag Management */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                  Extracted Skills & Competencies ({skillsList.length})
                </label>
                <span className="text-[10px] text-[var(--text-muted)]">Click &times; to remove, or type to add</span>
              </div>

              {/* Tag Cloud */}
              <div className="p-3 bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-xl min-h-[80px] max-h-[160px] overflow-y-auto flex flex-wrap gap-1.5">
                {skillsList.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 hover:border-indigo-500/50 transition-colors"
                  >
                    {skill}
                    <button
                      type="button"
                      onClick={() => handleRemoveSkill(skill)}
                      className="hover:text-rose-400 transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>

              {/* Add Custom Skill Input */}
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  placeholder="Add another skill (press Enter)..."
                  value={newSkillInput}
                  onChange={(e) => setNewSkillInput(e.target.value)}
                  onKeyDown={handleKeyDownSkill}
                  className="flex-1 bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-xl px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-indigo-500"
                />
                <button
                  type="button"
                  onClick={handleAddSkill}
                  className="px-3 py-1.5 rounded-xl bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-xs font-medium text-[var(--text-primary)] flex items-center gap-1 border border-[var(--border-subtle)]"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </div>

            {/* Extracted Resume Summary & Raw Text Details */}
            {parsedData.summary && (
              <div className="p-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] space-y-1">
                <span className="text-xs font-medium text-[var(--text-secondary)] block">Detected Profile Summary</span>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">{parsedData.summary}</p>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-cyan-400" />
                  Extracted Resume Text ({(parsedData.rawText || '').length} characters)
                </label>
                <span className="text-[10px] text-[var(--text-muted)]">
                  {parsedData.ocrUsed ? 'Extracted via Tesseract OCR' : 'Extracted from document'}
                </span>
              </div>
              <pre className="p-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] font-mono whitespace-pre-wrap max-h-48 overflow-y-auto leading-relaxed">
                {parsedData.rawText || 'No readable text could be extracted.'}
              </pre>
            </div>

            {/* Optional Immediate AI Screening Selection */}
            <div className="p-4 rounded-xl bg-gradient-to-r from-indigo-950/40 via-purple-950/30 to-slate-900 border border-indigo-500/20">
              <label className="block text-xs font-semibold text-indigo-300 mb-1.5 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                Assign to Job Requisition & Auto-Run AI Screening (Optional)
              </label>
              <select
                value={selectedJobId}
                onChange={(e) => setSelectedJobId(e.target.value)}
                className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-indigo-500"
              >
                <option value="">-- Save candidate to talent pool only (No job screening) --</option>
                {jobs.map((job) => (
                  <option key={job.id} value={job.id}>
                    {job.title} ({job.department} • {job.level})
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-[var(--text-muted)] mt-1.5">
                {selectedJobId
                  ? '⚡ When saved, our AI will screen candidate qualifications against this job and calculate multi-factor fit score.'
                  : 'Candidate will be stored in your directory for future requisition matching.'}
              </p>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[var(--border-subtle)]">
              {!inline && onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
                >
                  Cancel
                </button>
              )}

              <button
                type="button"
                onClick={handleConfirmAndSave}
                disabled={submitting}
                className="px-5 py-2 rounded-lg text-xs font-medium bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white flex items-center gap-2 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {selectedJobId ? 'Saving and screening...' : 'Creating candidate...'}
                  </>
                ) : (
                  <>
                    <UserCheck className="w-4 h-4" strokeWidth={1.5} />
                    {selectedJobId ? 'Create candidate and screen' : 'Save candidate profile'}
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* State 3: Success Confirmation */}
        {uploadResult && (
          <div className="py-6 text-center space-y-5">
            <div className="w-14 h-14 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div>
              <h4 className="text-base font-bold text-[var(--text-primary)] mb-1">Candidate Profile Created!</h4>
              <p className="text-xs text-[var(--text-muted)]">
                <span className="font-semibold text-[var(--text-primary)]">
                  {uploadResult.candidate.firstName} {uploadResult.candidate.lastName}
                </span>{' '}
                ({uploadResult.candidate.email}) has been added to your recruitment database.
              </p>
            </div>

            {/* Screening outcome summary if screened */}
            {uploadResult.screening && (
              <div className="p-4 rounded-xl bg-[var(--bg-input)] border border-indigo-500/30 text-left max-w-lg mx-auto space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-indigo-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                    AI Screening Complete
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                      uploadResult.screening.score >= 80
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : uploadResult.screening.score >= 60
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    }`}
                  >
                    Fit Score: {uploadResult.screening.score}% ({uploadResult.screening.recommendation.replace('_', ' ')})
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                  {uploadResult.screening.analysis}
                </p>
                <div className="text-[11px] text-[var(--text-muted)]">
                  <span className="text-emerald-400 font-medium">Matched Skills:</span>{' '}
                  {uploadResult.screening.skillsMatched.join(', ') || 'None'}
                </div>
              </div>
            )}

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={resetUpload}
                className="px-4 py-2 rounded-xl text-xs font-medium bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] transition-colors"
              >
                Upload Another Resume
              </button>

              {!inline && onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
                >
                  Done
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  if (inline) {
    return content;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl"
      >
        {content}
      </motion.div>
    </div>
  );
}

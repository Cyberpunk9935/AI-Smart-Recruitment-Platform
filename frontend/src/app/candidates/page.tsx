'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Users,
  Search,
  Filter,
  Plus,
  Sparkles,
  FileText,
  Mail,
  MapPin,
  Briefcase,
  X,
  CheckCircle2,
  UploadCloud,
  Layers,
  CheckSquare,
  Square,
  ArrowRight,
  ShieldCheck,
  DollarSign,
} from 'lucide-react';
import { api } from '@/lib/api';
import SkillTierBadge from '@/components/candidate/SkillTierBadge';
import { normalizeSkills } from '@/lib/formatters';
import {
  EMAIL_MAX_LENGTH,
  PHONE_RAW_MAX_LENGTH,
  sanitizeEmailInput,
  sanitizeInternationalPhone,
} from '@/lib/validation';
import { Candidate, Job, ResumeUploadResponse, EmailTemplateType } from '@/types';
import ResumeDropzone from '@/components/ResumeDropzone';
import CandidateComparisonModal from '@/components/CandidateComparisonModal';
import InterviewPlaybookModal from '@/components/InterviewPlaybookModal';
import OfferGeneratorModal from '@/components/OfferGeneratorModal';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import CandidateCommunicationModal from '@/components/CandidateCommunicationModal';

export default function CandidatesPage() {
  return (
    <ProtectedRoute allowedRoles={['HR', 'RECRUITER', 'HIRING_MANAGER', 'INTERVIEWER', 'ADMIN']}>
      <AppShell>
        <Suspense
          fallback={
            <div className="py-16 text-center text-xs text-[var(--text-muted)]">
              Loading Candidate Directory...
            </div>
          }
        >
          <CandidatesPageContent />
        </Suspense>
      </AppShell>
    </ProtectedRoute>
  );
}

function CandidatesPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Multi-Candidate Selection & Comparison State
  const [selectedCandidateIds, setSelectedCandidateIds] = useState<string[]>([]);
  const [showComparisonModal, setShowComparisonModal] = useState(false);

  // AI Interview Playbook State
  const [playbookTarget, setPlaybookTarget] = useState<{
    candidateId: string;
    candidateName?: string;
    jobId?: string;
  } | null>(null);

  // AI Offer Letter & Compensation Generator State
  const [offerTarget, setOfferTarget] = useState<{
    candidateId: string;
    candidateName?: string;
    jobId?: string;
    applicationId?: string;
  } | null>(null);

  // Candidate Communication & Email Engine State
  const [communicationTarget, setCommunicationTarget] = useState<{
    candidate: Candidate;
    job?: Job;
    applicationId?: string;
    initialTemplate?: EmailTemplateType;
    initialContext?: Record<string, any>;
  } | null>(null);

  // New Candidate Form State
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    location: 'Remote, US',
    experience: 3,
    currentCompany: '',
    currentTitle: '',
    education: "Bachelor's Degree in Computer Science",
    skills: 'React, TypeScript, Node.js, Next.js, Tailwind CSS',
    resumeText: '',
  });

  useEffect(() => {
    const action = searchParams.get('action');
    if (action === 'add') {
      setShowAddModal(true);
    }
  }, [searchParams]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [candidatesData, jobsData] = await Promise.all([
        api.getCandidates(),
        api.getJobs(),
      ]);
      const candList = Array.isArray(candidatesData)
        ? candidatesData
        : (candidatesData as any)?.candidates || [];
      const jobList = Array.isArray(jobsData)
        ? jobsData
        : (jobsData as any)?.jobs || [];
      setCandidates(candList);
      setJobs(jobList);
    } catch (err: any) {
      console.error('Failed to load candidate directory:', err);
    } finally {
      setLoading(false);
    }
  };

  const closeAddModal = () => {
    setShowAddModal(false);
    if (searchParams.get('action') === 'add') {
      router.replace('/candidates', { scroll: false });
    }
  };

  const openCandidateProfile = async (cand: Candidate) => {
    setSelectedCandidate(cand);
    try {
      const full = await api.getCandidateById(cand.id);
      if (full) setSelectedCandidate(full);
    } catch {
      // Keep already loaded summary card if fetch fails
    }
  };

  const toggleCandidateSelection = (id: string) => {
    setSelectedCandidateIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((candId) => candId !== id);
      }
      if (prev.length >= 5) {
        setFeedbackMsg({ type: 'error', text: 'You can compare up to 5 candidates simultaneously.' });
        setTimeout(() => setFeedbackMsg(null), 3500);
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleSelectAllFiltered = () => {
    const idsToSelect = filteredCandidates.slice(0, 5).map((c) => c.id);
    setSelectedCandidateIds(idsToSelect);
  };

  const clearSelection = () => {
    setSelectedCandidateIds([]);
  };

  const handleCreateCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const skillsArray = formData.skills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const newCand = await api.createCandidate({
        firstName: formData.firstName,
        lastName: formData.lastName,
        email: formData.email,
        phone: formData.phone,
        location: formData.location,
        experience: Number(formData.experience),
        skills: skillsArray,
        resumeText:
          formData.resumeText ||
          `${formData.currentTitle ? `Title: ${formData.currentTitle}. ` : ''}${formData.currentCompany ? `Company: ${formData.currentCompany}. ` : ''}${formData.education ? `Education: ${formData.education}. ` : ''}Experienced professional proficient in ${formData.skills}.`,
        notes: formData.currentCompany ? `Company: ${formData.currentCompany}` : undefined,
      });

      setCandidates([newCand, ...candidates]);
      closeAddModal();
      setFeedbackMsg({ type: 'success', text: `Candidate ${newCand.firstName} ${newCand.lastName} added successfully!` });
      setTimeout(() => setFeedbackMsg(null), 4000);
      // Reset form
      setFormData({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        location: 'Remote, US',
        experience: 3,
        currentCompany: '',
        currentTitle: '',
        education: "Bachelor's Degree in Computer Science",
        skills: 'React, TypeScript, Node.js, Next.js, Tailwind CSS',
        resumeText: '',
      });
    } catch (err: any) {
      alert(err.message || 'Failed to create candidate');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadSuccess = (response: ResumeUploadResponse) => {
    setFeedbackMsg({
      type: 'success',
      text: `Candidate ${response.candidate.firstName} ${response.candidate.lastName} parsed & saved successfully!${
        response.screening ? ` AI match score: ${response.screening.score}%` : ''
      }`,
    });
    loadData();
    setTimeout(() => setFeedbackMsg(null), 5000);
  };

  const filteredCandidates = candidates.filter((c) => {
    const matchesSearch =
      `${c.firstName} ${c.lastName}`.toLowerCase().includes(search.toLowerCase()) ||
      c.email.toLowerCase().includes(search.toLowerCase()) ||
      normalizeSkills(c.skills).some((s) => s.toLowerCase().includes(search.toLowerCase())) ||
      c.location?.toLowerCase().includes(search.toLowerCase()) ||
      c.notes?.toLowerCase().includes(search.toLowerCase()) ||
      c.resumeText?.toLowerCase().includes(search.toLowerCase());

    const matchesStatus = statusFilter === 'ALL' || c.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6 pb-28">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] flex items-center gap-2.5">
            <Users className="w-5 h-5 text-[var(--accent-text)]" strokeWidth={1.5} />
            Candidate pool
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Manage applicants, inspect parsed resumes, and compare candidates across requisitions.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {filteredCandidates.length >= 2 && (
            <button
              onClick={handleSelectAllFiltered}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] text-xs font-medium border border-[var(--border-subtle)] transition-colors"
            >
              <CheckSquare className="w-3.5 h-3.5 text-[var(--accent-text)]" strokeWidth={1.5} />
              Select top candidates
            </button>
          )}
          <button
            onClick={() => setShowUploadModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white text-xs font-medium transition-colors"
          >
            <UploadCloud className="w-4 h-4" strokeWidth={1.5} />
            Upload resume
          </button>
          <Link
            href="/screening"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] text-xs font-medium border border-[var(--border-subtle)] transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent-text)]" strokeWidth={1.5} />
            Screen candidates
          </Link>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] text-xs font-medium border border-[var(--border-subtle)] transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--text-secondary)]" strokeWidth={1.5} />
            Add manually
          </button>
        </div>
      </div>

      {feedbackMsg && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 animate-fadeIn ${
            feedbackMsg.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
              : 'bg-red-500/10 border-red-500/30 text-red-400'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedbackMsg.text}</span>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="glass-panel p-4 rounded-xl border border-[var(--border-subtle)] flex flex-col md:flex-row gap-3 items-center justify-between">
        <div className="relative w-full md:w-96">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search candidates by name, email, role, or skills..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg pl-10 pr-4 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-blue-500 transition-colors"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
          <Filter className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          {['ALL', 'NEW', 'REVIEWED', 'SCREENING', 'INTERVIEWING', 'OFFERED', 'HIRED', 'REJECTED'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                statusFilter === st
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-[var(--bg-surface-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Candidate Grid */}
      {loading ? (
        <div className="flex flex-col items-center justify-center min-h-[40vh] gap-3">
          <div className="w-7 h-7 border-2 border-[var(--accent-bg)] border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs text-[var(--text-muted)]">Loading candidates...</p>
        </div>
      ) : filteredCandidates.length === 0 ? (
        <div className="bg-[var(--bg-surface)] p-12 rounded-xl border border-[var(--border-subtle)] text-center flex flex-col items-center justify-center">
          <Users className="w-10 h-10 text-[var(--text-muted)] mb-3" strokeWidth={1.5} />
          <h3 className="text-base font-medium text-[var(--text-primary)]">No candidates found</h3>
          <p className="text-xs text-[var(--text-muted)] mt-1 max-w-sm">
            Upload PDF or DOCX resumes for parsing, or manually add new candidate profiles.
          </p>
          <div className="flex items-center gap-3 mt-5">
            <button
              onClick={() => setShowUploadModal(true)}
              className="px-4 py-2 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white text-xs font-medium transition-colors flex items-center gap-1.5"
            >
              <UploadCloud className="w-4 h-4" strokeWidth={1.5} />
              Upload resume
            </button>
            <button
              onClick={() => setShowAddModal(true)}
              className="px-4 py-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] text-xs font-medium border border-[var(--border-subtle)] transition-colors"
            >
              Add manually
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCandidates.map((cand) => {
            const isSelected = selectedCandidateIds.includes(cand.id);

            return (
              <div
                key={cand.id}
                className={`p-5 rounded-xl border transition-colors flex flex-col justify-between group relative overflow-hidden ${
                  isSelected
                    ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent-border)]'
                    : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-[var(--bg-surface)]'
                }`}
              >
                {/* Selection Checkbox Overlay */}
                <button
                  type="button"
                  onClick={() => toggleCandidateSelection(cand.id)}
                  aria-label={isSelected ? 'Deselect candidate' : 'Select candidate for comparison'}
                  className={`absolute top-4 right-4 p-1.5 rounded-lg border transition-colors z-10 flex items-center gap-1.5 text-xs font-medium ${
                    isSelected
                      ? 'bg-[var(--accent-bg)] text-white border-[var(--accent-bg)]'
                      : 'bg-[var(--bg-surface-elevated)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
                  }`}
                >
                  {isSelected ? (
                    <>
                      <CheckSquare className="w-3.5 h-3.5" />
                      <span className="text-[10px] font-bold">Selected</span>
                    </>
                  ) : (
                    <>
                      <Square className="w-3.5 h-3.5" />
                      <span className="text-[10px] opacity-70 group-hover:opacity-100">Compare</span>
                    </>
                  )}
                </button>

                <div>
                  <div className="flex items-start justify-between gap-3 mb-3 pr-20">
                    <div>
                      <h3 className="text-base font-semibold text-[var(--text-primary)] group-hover:text-blue-400 transition-colors">
                        {cand.firstName} {cand.lastName}
                      </h3>
                      <p className="text-xs text-[var(--text-muted)] font-medium">
                        {cand.notes || `${cand.experience} yrs experience`} • {cand.location || 'Remote'}
                      </p>
                    </div>
                  </div>

                  {/* Status Badge & Interview Evaluation Score */}
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                        cand.status === 'HIRED'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : cand.status === 'INTERVIEWING'
                          ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                          : cand.status === 'SCREENING'
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                          : cand.status === 'REVIEWED'
                          ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                          : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                      }`}
                    >
                      {cand.status}
                    </span>
                    {cand.isEvaluated && typeof cand.evaluationScore === 'number' && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-mono font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
                        Eval: {cand.evaluationScore}/10
                      </span>
                    )}
                  </div>

                  {/* Info Pills */}
                  <div className="space-y-1.5 text-xs text-[var(--text-muted)] mb-4">
                    <div className="flex items-center gap-2 truncate">
                      <Mail className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                      <span className="truncate">{cand.email}</span>
                    </div>
                    {cand.location && (
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                        <span>{cand.location}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <Briefcase className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                      <span>{cand.experience ?? 0} years experience</span>
                    </div>
                  </div>

                  {/* Skills Badges */}
                  {(cand.skillBadgeTier || cand.skillTestCompleted) && (
                    <div className="mb-2.5">
                      <SkillTierBadge
                        tier={cand.skillBadgeTier}
                        score={cand.skillTestScore}
                        size="sm"
                      />
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {(() => {
                      const skillsArray = normalizeSkills(cand.skills);
                      return (
                        <>
                          {skillsArray.slice(0, 5).map((skill: string, idx: number) => (
                            <span
                              key={idx}
                              className="text-[11px] px-2 py-0.5 rounded-md bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]"
                            >
                              {skill}
                            </span>
                          ))}
                          {skillsArray.length > 5 && (
                            <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                              +{skillsArray.length - 5}
                            </span>
                          )}
                        </>
                      );
                    })()}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openCandidateProfile(cand)}
                    className="flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    Profile
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCommunicationTarget({
                          candidate: cand,
                          job: jobs[0],
                          initialTemplate: 'CUSTOM',
                        });
                      }}
                      className="flex items-center gap-1 text-[11px] font-medium text-indigo-400 hover:text-indigo-300 transition-colors px-2 py-1 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30"
                      title="Send dynamic email or calendar dispatch"
                    >
                      <Mail className="w-3 h-3 text-indigo-400" />
                      Email
                    </button>
                    {cand.isEvaluated && typeof cand.evaluationScore === 'number' && (
                      <button
                        type="button"
                        onClick={() => {
                          const firstApp = cand.applications?.[0];
                          setOfferTarget({
                            candidateId: cand.id,
                            candidateName: `${cand.firstName} ${cand.lastName}`,
                            jobId: firstApp?.jobId,
                            applicationId: firstApp?.id,
                          });
                        }}
                        className="flex items-center gap-1 text-[11px] font-medium text-emerald-400 hover:text-emerald-300 transition-colors px-2 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30"
                        title={`Interview evaluated (${cand.evaluationScore}/10) — generate offer letter`}
                      >
                        <DollarSign className="w-3 h-3 text-emerald-400" />
                        Offer · {cand.evaluationScore}/10
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setPlaybookTarget({
                          candidateId: cand.id,
                          candidateName: `${cand.firstName} ${cand.lastName}`,
                          jobId: cand.applications?.[0]?.jobId || jobs[0]?.id,
                        });
                      }}
                      className="flex items-center gap-1 text-[11px] font-medium text-purple-400 hover:text-purple-300 transition-colors px-2 py-1 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30"
                      title="Generate tailored AI interview questions and scoring rubric"
                    >
                      <Sparkles className="w-3 h-3 text-purple-400" />
                      Playbook
                    </button>
                    <Link
                      href={`/screening?candidateId=${encodeURIComponent(cand.id)}`}
                      className="flex items-center gap-1 text-[11px] font-medium text-blue-400 hover:text-blue-300 transition-colors px-2 py-1 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30"
                    >
                      Screen
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Floating Bottom Comparison Action Bar */}
      {selectedCandidateIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 md:left-[calc(50%+8rem)] -translate-x-1/2 z-40 w-full max-w-2xl px-4 animate-slideUp">
          <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--accent-border)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-[var(--accent-text)] font-medium text-sm">
                <Layers className="w-4 h-4" strokeWidth={1.5} />
              </div>
              <div>
                <span className="text-sm font-medium text-[var(--text-primary)] block leading-tight font-mono tabular-nums">
                  {selectedCandidateIds.length} {selectedCandidateIds.length === 1 ? 'candidate' : 'candidates'} selected
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {selectedCandidateIds.length >= 2
                    ? 'Ready for side-by-side comparison'
                    : 'Select at least 1 more candidate (up to 5) to compare'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={clearSelection}
                className="px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              >
                Clear
              </button>
              <button
                disabled={selectedCandidateIds.length < 2}
                onClick={() => setShowComparisonModal(true)}
                className={`px-4 py-2 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors ${
                  selectedCandidateIds.length >= 2
                    ? 'bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white cursor-pointer'
                    : 'bg-[var(--bg-surface-elevated)] text-[var(--text-muted)] border border-[var(--border-subtle)] cursor-not-allowed'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" strokeWidth={1.5} />
                Compare matrix
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Candidate Detail / Resume Modal Drawer */}
      {selectedCandidate && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedCandidate(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[88vh] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedCandidate(null)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                Back
              </button>
              <button
                onClick={() => setSelectedCandidate(null)}
                aria-label="Close candidate details"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
              >
                <X className="w-5 h-5" strokeWidth={1.5} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
              <div className="flex items-start gap-4 mb-5">
                <div className="w-12 h-12 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent-text)] font-semibold text-lg">
                  {selectedCandidate.firstName[0]}
                  {selectedCandidate.lastName[0]}
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-[var(--text-primary)]">
                    {selectedCandidate.firstName} {selectedCandidate.lastName}
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    {selectedCandidate.experience ?? 0} yrs experience · {selectedCandidate.location || 'Remote'}
                  </p>
                </div>
              </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] mb-5 text-xs">
              <div>
                <span className="text-[var(--text-muted)] block text-[10px] uppercase">Email</span>
                <span className="text-[var(--text-primary)] truncate block">{selectedCandidate.email}</span>
              </div>
              <div>
                <span className="text-[var(--text-muted)] block text-[10px] uppercase">Phone</span>
                <span className="text-[var(--text-primary)]">{selectedCandidate.phone || 'N/A'}</span>
              </div>
              <div>
                <span className="text-[var(--text-muted)] block text-[10px] uppercase">Experience</span>
                <span className="text-[var(--text-primary)]">{selectedCandidate.experience ?? 0} Yrs</span>
              </div>
              <div>
                <span className="text-[var(--text-muted)] block text-[10px] uppercase">Status</span>
                <span className="text-blue-400 font-semibold">{selectedCandidate.status}</span>
              </div>
            </div>

            {/* Skills */}
            <div className="mb-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <h4 className="text-xs font-medium text-[var(--text-secondary)]">Verified skills</h4>
                {(selectedCandidate.skillBadgeTier || selectedCandidate.skillTestCompleted) && (
                  <SkillTierBadge
                    tier={selectedCandidate.skillBadgeTier}
                    score={selectedCandidate.skillTestScore}
                    size="sm"
                  />
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(() => {
                  const candSkills = normalizeSkills(selectedCandidate.skills);
                  return candSkills.length > 0 ? (
                    candSkills.map((skill, idx) => (
                      <span
                        key={idx}
                        className="text-xs px-2.5 py-1 rounded-md bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)]"
                      >
                        {skill}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-[var(--text-muted)]">No skills recorded yet.</span>
                  );
                })()}
              </div>
            </div>

            {/* Applications History */}
            {selectedCandidate.applications && selectedCandidate.applications.length > 0 && (
              <div className="mb-5">
                <h4 className="text-xs font-medium text-[var(--text-secondary)] mb-2">
                  Applications ({selectedCandidate.applications.length})
                </h4>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {selectedCandidate.applications.map((app) => (
                    <div
                      key={app.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--bg-chrome)] border border-[var(--border-subtle)] text-xs"
                    >
                      <span className="text-[var(--text-primary)] font-medium truncate">
                        {app.job?.title || 'Job Opening'}
                      </span>
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)] shrink-0">
                        {app.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Resume Text */}
            <div className="mb-6">
              <h4 className="text-xs font-medium text-[var(--text-secondary)] mb-2">Resume extract</h4>
              <div className="p-4 rounded-xl bg-[var(--bg-chrome)] border border-[var(--border-subtle)] max-h-56 overflow-y-auto text-xs text-[var(--text-secondary)] font-mono leading-relaxed whitespace-pre-wrap">
                {selectedCandidate.resumeText || 'No plain resume text stored for this candidate.'}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="p-4 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-xs text-[var(--text-secondary)]">
                <span>Actions</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => {
                    const cand = selectedCandidate;
                    setSelectedCandidate(null);
                    setCommunicationTarget({
                      candidate: cand,
                      job: jobs[0],
                      initialTemplate: 'CUSTOM',
                    });
                  }}
                  className="px-3.5 py-2 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)] text-xs font-medium transition-colors flex items-center gap-1.5"
                >
                  <Mail className="w-3.5 h-3.5 text-[var(--text-secondary)]" strokeWidth={1.5} />
                  Email candidate
                </button>
                {(selectedCandidate.isEvaluated ||
                  (selectedCandidate.interviews &&
                    selectedCandidate.interviews.some((iv) => typeof iv.feedbackScore === 'number'))) && (
                  <button
                    onClick={() => {
                      const cand = selectedCandidate;
                      const firstApp = cand.applications?.[0];
                      setSelectedCandidate(null);
                      setOfferTarget({
                        candidateId: cand.id,
                        candidateName: `${cand.firstName} ${cand.lastName}`,
                        jobId: firstApp?.jobId,
                        applicationId: firstApp?.id,
                      });
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[var(--success-bg)] hover:bg-[var(--accent-bg)]/25 border border-[var(--success-border)] text-[var(--success-text)] text-xs font-medium transition-colors flex items-center gap-1.5"
                  >
                    <DollarSign className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Generate offer ({selectedCandidate.evaluationScore ?? selectedCandidate.interviews?.find((iv) => typeof iv.feedbackScore === 'number')?.feedbackScore}/10)
                  </button>
                )}
                <button
                  onClick={() => {
                    const cand = selectedCandidate;
                    setSelectedCandidate(null);
                    setPlaybookTarget({
                      candidateId: cand.id,
                      candidateName: `${cand.firstName} ${cand.lastName}`,
                      jobId: jobs[0]?.id,
                    });
                  }}
                  className="px-3.5 py-2 rounded-lg bg-[var(--accent-soft)] hover:bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-text)] text-xs font-medium transition-colors flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Interview playbook
                </button>
                <button
                  onClick={() => {
                    toggleCandidateSelection(selectedCandidate.id);
                    setSelectedCandidate(null);
                  }}
                  className="px-3.5 py-2 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white text-xs font-medium transition-colors flex items-center gap-1.5"
                >
                  <Layers className="w-3.5 h-3.5" strokeWidth={1.5} />
                  {selectedCandidateIds.includes(selectedCandidate.id)
                    ? 'Remove from comparison'
                    : 'Add to comparison'}
                </button>
              </div>
            </div>
            </div>
            <div className="px-5 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-end shrink-0">
              <button
                type="button"
                onClick={() => setSelectedCandidate(null)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                Back to candidates
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Candidate Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={closeAddModal}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[88vh] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={closeAddModal}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Back
                </button>
                <h2 className="text-base font-semibold text-[var(--text-primary)] flex items-center gap-2 truncate">
                  <Plus className="w-4 h-4 text-[var(--accent-text)] shrink-0" strokeWidth={1.5} />
                  Add candidate
                </h2>
              </div>
              <button
                type="button"
                onClick={closeAddModal}
                aria-label="Close add candidate modal"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors shrink-0"
              >
                <X className="w-5 h-5" strokeWidth={1.5} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
            <p className="text-xs text-[var(--text-muted)] mb-4">
              Enter candidate details and paste their resume text to enable automatic parsing and matching.
            </p>

            <form onSubmit={handleCreateCandidate} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">First Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.firstName}
                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                    placeholder="e.g. Jordan"
                    className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Last Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.lastName}
                    onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                    placeholder="e.g. Miller"
                    className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Email *</label>
                  <input
                    type="email"
                    maxLength={EMAIL_MAX_LENGTH}
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: sanitizeEmailInput(e.target.value) })}
                    placeholder="jordan.miller@example.com"
                    className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Phone</label>
                  <input
                    type="tel"
                    inputMode="tel"
                    maxLength={PHONE_RAW_MAX_LENGTH}
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: sanitizeInternationalPhone(e.target.value) })}
                    placeholder="+1 (555) 345-6789"
                    className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Experience (Years)</label>
                  <input
                    type="number"
                    min="0"
                    max="40"
                    value={formData.experience}
                    onChange={(e) => setFormData({ ...formData, experience: Number(e.target.value) })}
                    className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Current Role</label>
                  <input
                    type="text"
                    value={formData.currentTitle}
                    onChange={(e) => setFormData({ ...formData, currentTitle: e.target.value })}
                    placeholder="Full Stack Engineer"
                    className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Location</label>
                  <input
                    type="text"
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    placeholder="Austin, TX"
                    className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Skills (comma separated) *</label>
                <input
                  type="text"
                  required
                  value={formData.skills}
                  onChange={(e) => setFormData({ ...formData, skills: e.target.value })}
                  placeholder="React, TypeScript, Node.js, Next.js, PostgreSQL, Docker"
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">Resume Plain Text / Summary</label>
                  <button
                    type="button"
                    onClick={() =>
                      setFormData({
                        ...formData,
                        resumeText: `Software Engineer with ${formData.experience} years building enterprise web apps. Expert in ${formData.skills}. Successfully reduced latency by 45% using Next.js App Router and optimized database querying with Prisma ORM.`,
                      })
                    }
                    className="text-[11px] text-blue-400 hover:text-blue-300"
                  >
                    Auto-fill Sample Bio
                  </button>
                </div>
                <textarea
                  rows={4}
                  value={formData.resumeText}
                  onChange={(e) => setFormData({ ...formData, resumeText: e.target.value })}
                  placeholder="Paste resume content here for deep lexical matching and keyword extraction..."
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg p-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-blue-500 font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={closeAddModal}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)] text-xs font-medium transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Back
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white text-xs font-medium transition-colors flex items-center gap-1.5"
                >
                  {submitting ? 'Creating...' : 'Save candidate'}
                </button>
              </div>
            </form>
            </div>
          </div>
        </div>
      )}

      {/* AI Multi-Candidate Comparison & Shortlisting Matrix Modal */}
      <CandidateComparisonModal
        isOpen={showComparisonModal}
        onClose={() => setShowComparisonModal(false)}
        candidateIds={selectedCandidateIds}
        jobs={jobs}
        onCandidateAction={(candId, action) => {
          loadData();
        }}
        onOpenOffer={(candidateId, candidateName, jobId) => {
          setShowComparisonModal(false);
          setOfferTarget({
            candidateId,
            candidateName,
            jobId,
          });
        }}
      />

      {/* AI Resume Dropzone & Smart Ingestion Modal */}
      <ResumeDropzone
        isOpen={showUploadModal}
        onClose={() => setShowUploadModal(false)}
        jobs={jobs}
        onSuccess={handleUploadSuccess}
      />

      {/* AI Interview Question Generator & Assessment Playbook Modal */}
      <InterviewPlaybookModal
        isOpen={Boolean(playbookTarget)}
        onClose={() => setPlaybookTarget(null)}
        candidateId={playbookTarget?.candidateId || ''}
        candidateName={playbookTarget?.candidateName}
        jobId={playbookTarget?.jobId}
        jobs={jobs}
      />

      {/* AI Automated Offer Letter & Compensation Benchmark Generator Modal */}
      <OfferGeneratorModal
        isOpen={Boolean(offerTarget)}
        onClose={() => setOfferTarget(null)}
        candidateId={offerTarget?.candidateId || ''}
        candidateName={offerTarget?.candidateName}
        jobId={offerTarget?.jobId}
        applicationId={offerTarget?.applicationId}
        jobs={jobs}
        onOfferExtended={() => {
          loadData();
          setFeedbackMsg({
            type: 'success',
            text: `Offer successfully extended to ${offerTarget?.candidateName || 'candidate'}!`,
          });
        }}
      />

      {/* Candidate Communication Studio Modal */}
      {communicationTarget && (
        <CandidateCommunicationModal
          isOpen={true}
          onClose={() => setCommunicationTarget(null)}
          candidate={communicationTarget.candidate}
          job={communicationTarget.job}
          applicationId={communicationTarget.applicationId}
          initialTemplate={communicationTarget.initialTemplate || 'CUSTOM'}
          initialContext={communicationTarget.initialContext}
          onDispatched={() => {
            setFeedbackMsg({
              type: 'success',
              text: `Communication successfully dispatched to ${communicationTarget.candidate.firstName} ${communicationTarget.candidate.lastName}!`,
            });
            setTimeout(() => setFeedbackMsg(null), 4000);
          }}
        />
      )}
    </div>
  );
}

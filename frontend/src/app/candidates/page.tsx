'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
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
import { normalizeSkills } from '@/lib/formatters';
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
            <div className="py-16 text-center text-xs text-slate-400">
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
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <Users className="w-6 h-6 text-blue-400" />
            Candidate Talent Pool
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Manage applicants, inspect AI-parsed resumes, and compare candidates across job requisitions.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {filteredCandidates.length >= 2 && (
            <button
              onClick={handleSelectAllFiltered}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition-colors"
            >
              <CheckSquare className="w-3.5 h-3.5 text-indigo-400" />
              Select Top Candidates
            </button>
          )}
          <button
            onClick={() => setShowUploadModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white text-xs font-semibold shadow-lg shadow-indigo-500/25 transition-all"
          >
            <UploadCloud className="w-4 h-4" />
            Upload Resume (AI Parse)
          </button>
          <Link
            href="/screening"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-400" />
            Screen Candidates
          </Link>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Manually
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
      <div className="glass-panel p-4 rounded-xl border border-slate-800 flex flex-col md:flex-row gap-3 items-center justify-between">
        <div className="relative w-full md:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search candidates by name, email, role, or skills..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-900/80 border border-slate-700/80 rounded-lg pl-10 pr-4 py-2 text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:border-blue-500 transition-colors"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
          <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          {['ALL', 'NEW', 'REVIEWED', 'SCREENING', 'INTERVIEWING', 'OFFERED', 'HIRED', 'REJECTED'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                statusFilter === st
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-800/80 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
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
          <div className="w-8 h-8 border-3 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs text-slate-400">Loading candidates from database...</p>
        </div>
      ) : filteredCandidates.length === 0 ? (
        <div className="glass-panel p-12 rounded-2xl border border-slate-800 text-center flex flex-col items-center justify-center">
          <Users className="w-12 h-12 text-slate-400 mb-3" />
          <h3 className="text-base font-semibold text-white">No candidates found</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm">
            Upload PDF/DOCX resumes for instant parsing or manually add new candidate profiles.
          </p>
          <div className="flex items-center gap-3 mt-5">
            <button
              onClick={() => setShowUploadModal(true)}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white text-xs font-medium transition-all shadow-md shadow-indigo-500/20 flex items-center gap-1.5"
            >
              <UploadCloud className="w-4 h-4" />
              Upload Resume (AI Parse)
            </button>
            <button
              onClick={() => setShowAddModal(true)}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition-colors"
            >
              Add Manually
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
                className={`glass-card p-5 rounded-2xl border transition-all flex flex-col justify-between group relative overflow-hidden ${
                  isSelected
                    ? 'border-indigo-500/80 bg-indigo-950/20 shadow-indigo-950/40 shadow-lg ring-1 ring-indigo-500/40'
                    : 'border-slate-800/80 hover:border-slate-700 bg-slate-900/60'
                }`}
              >
                {/* Selection Checkbox Overlay */}
                <button
                  type="button"
                  onClick={() => toggleCandidateSelection(cand.id)}
                  aria-label={isSelected ? 'Deselect candidate' : 'Select candidate for comparison'}
                  className={`absolute top-4 right-4 p-1.5 rounded-lg border transition-all z-10 flex items-center gap-1.5 text-xs font-medium ${
                    isSelected
                      ? 'bg-indigo-600 text-white border-indigo-400 shadow-md shadow-indigo-600/40'
                      : 'bg-slate-800/80 text-slate-400 border-slate-700 hover:text-white hover:bg-slate-700'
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
                      <h3 className="text-base font-semibold text-white group-hover:text-blue-400 transition-colors">
                        {cand.firstName} {cand.lastName}
                      </h3>
                      <p className="text-xs text-slate-400 font-medium">
                        {cand.notes || `${cand.experience} yrs experience`} • {cand.location || 'Remote'}
                      </p>
                    </div>
                  </div>

                  {/* Status Badge */}
                  <div className="mb-3">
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
                  </div>

                  {/* Info Pills */}
                  <div className="space-y-1.5 text-xs text-slate-400 mb-4">
                    <div className="flex items-center gap-2 truncate">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{cand.email}</span>
                    </div>
                    {cand.location && (
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{cand.location}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{cand.experience ?? 0} years experience</span>
                    </div>
                  </div>

                  {/* Skills Badges */}
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {(() => {
                      const skillsArray = normalizeSkills(cand.skills);
                      return (
                        <>
                          {skillsArray.slice(0, 5).map((skill: string, idx: number) => (
                            <span
                              key={idx}
                              className="text-[11px] px-2 py-0.5 rounded-md bg-slate-800/90 text-slate-300 border border-slate-700/60"
                            >
                              {skill}
                            </span>
                          ))}
                          {skillsArray.length > 5 && (
                            <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-slate-800/70 text-slate-300 border border-slate-700/60">
                              +{skillsArray.length - 5}
                            </span>
                          )}
                        </>
                      );
                    })()}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="pt-3 border-t border-slate-800/60 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openCandidateProfile(cand)}
                    className="flex items-center gap-1 text-xs text-slate-400 hover:text-white transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5 text-slate-400" />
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
                      title="Calculate compensation benchmark and generate offer letter"
                    >
                      <DollarSign className="w-3 h-3 text-emerald-400" />
                      Offer
                    </button>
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
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 w-full max-w-2xl px-4 animate-slideUp">
          <div className="p-3.5 rounded-2xl bg-slate-900/95 border border-indigo-500/40 backdrop-blur-xl shadow-2xl shadow-indigo-950/60 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 font-bold text-sm">
                <Layers className="w-4 h-4" />
              </div>
              <div>
                <span className="text-sm font-bold text-white block leading-tight">
                  {selectedCandidateIds.length} {selectedCandidateIds.length === 1 ? 'Candidate' : 'Candidates'} Selected
                </span>
                <span className="text-[11px] text-slate-400">
                  {selectedCandidateIds.length >= 2
                    ? 'Ready for side-by-side matrix evaluation'
                    : 'Select at least 1 more candidate (up to 5) to compare'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={clearSelection}
                className="px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors"
              >
                Clear
              </button>
              <button
                disabled={selectedCandidateIds.length < 2}
                onClick={() => setShowComparisonModal(true)}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all shadow-lg ${
                  selectedCandidateIds.length >= 2
                    ? 'bg-gradient-to-r from-indigo-600 via-purple-600 to-cyan-600 hover:from-indigo-500 hover:to-cyan-500 text-white shadow-indigo-500/30 cursor-pointer'
                    : 'bg-slate-800 text-slate-400 border border-slate-700/60 cursor-not-allowed'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Compare with AI Matrix
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Candidate Detail / Resume Modal Drawer */}
      {selectedCandidate && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="glass-panel w-full max-w-2xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-6 relative my-8">
            <button
              onClick={() => setSelectedCandidate(null)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-start gap-4 mb-5">
              <div className="w-12 h-12 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 font-bold text-lg">
                {selectedCandidate.firstName[0]}
                {selectedCandidate.lastName[0]}
              </div>
              <div>
                <h2 className="text-xl font-bold text-white">
                  {selectedCandidate.firstName} {selectedCandidate.lastName}
                </h2>
                <p className="text-xs text-slate-400">
                  {selectedCandidate.experience ?? 0} Yrs Experience • {selectedCandidate.location || 'Remote'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 mb-5 text-xs">
              <div>
                <span className="text-slate-400 block text-[10px] uppercase">Email</span>
                <span className="text-slate-200 truncate block">{selectedCandidate.email}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] uppercase">Phone</span>
                <span className="text-slate-200">{selectedCandidate.phone || 'N/A'}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] uppercase">Experience</span>
                <span className="text-slate-200">{selectedCandidate.experience ?? 0} Yrs</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] uppercase">Status</span>
                <span className="text-blue-400 font-semibold">{selectedCandidate.status}</span>
              </div>
            </div>

            {/* Skills */}
            <div className="mb-5">
              <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">Verified Skills</h4>
              <div className="flex flex-wrap gap-1.5">
                {(() => {
                  const candSkills = normalizeSkills(selectedCandidate.skills);
                  return candSkills.length > 0 ? (
                    candSkills.map((skill, idx) => (
                      <span
                        key={idx}
                        className="text-xs px-2.5 py-1 rounded-md bg-blue-500/10 text-blue-300 border border-blue-500/20"
                      >
                        {skill}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-400">No skills recorded yet.</span>
                  );
                })()}
              </div>
            </div>

            {/* Applications History */}
            {selectedCandidate.applications && selectedCandidate.applications.length > 0 && (
              <div className="mb-5">
                <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
                  Applications ({selectedCandidate.applications.length})
                </h4>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {selectedCandidate.applications.map((app) => (
                    <div
                      key={app.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-950/60 border border-slate-800 text-xs"
                    >
                      <span className="text-slate-200 font-medium truncate">
                        {app.job?.title || 'Job Opening'}
                      </span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 shrink-0">
                        {app.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Resume Text */}
            <div className="mb-6">
              <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">Resume Extract</h4>
              <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 max-h-56 overflow-y-auto text-xs text-slate-300 font-mono leading-relaxed whitespace-pre-wrap">
                {selectedCandidate.resumeText || 'No plain resume text stored for this candidate.'}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="p-4 rounded-xl bg-slate-800/40 border border-slate-700/60 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-xs text-slate-300">
                <span>Actions:</span>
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
                  className="px-3.5 py-2 rounded-lg bg-indigo-600/90 hover:bg-indigo-600 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 shadow-md shadow-indigo-500/20"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Email Candidate
                </button>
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
                  className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 shadow-md shadow-emerald-500/20"
                >
                  <DollarSign className="w-3.5 h-3.5" />
                  Generate Offer
                </button>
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
                  className="px-3.5 py-2 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 shadow-md shadow-purple-500/20"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Generate AI Playbook
                </button>
                <button
                  onClick={() => {
                    toggleCandidateSelection(selectedCandidate.id);
                    setSelectedCandidate(null);
                  }}
                  className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors flex items-center gap-1.5"
                >
                  <Layers className="w-3.5 h-3.5" />
                  {selectedCandidateIds.includes(selectedCandidate.id)
                    ? 'Remove from Comparison'
                    : 'Add to Comparison Matrix'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Candidate Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="glass-panel w-full max-w-xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-6 relative my-8">
            <button
              type="button"
              onClick={closeAddModal}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-lg font-bold text-white mb-1 flex items-center gap-2">
              <Plus className="w-5 h-5 text-blue-400" />
              Add Candidate to Talent Pool
            </h2>
            <p className="text-xs text-slate-400 mb-4">
              Enter candidate details and paste their resume text to enable automatic AI parsing and matching.
            </p>

            <form onSubmit={handleCreateCandidate} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">First Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.firstName}
                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                    placeholder="e.g. Jordan"
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Last Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.lastName}
                    onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                    placeholder="e.g. Miller"
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="jordan.miller@example.com"
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Phone</label>
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+1 (555) 345-6789"
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Experience (Years)</label>
                  <input
                    type="number"
                    min="0"
                    max="40"
                    value={formData.experience}
                    onChange={(e) => setFormData({ ...formData, experience: Number(e.target.value) })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Current Role</label>
                  <input
                    type="text"
                    value={formData.currentTitle}
                    onChange={(e) => setFormData({ ...formData, currentTitle: e.target.value })}
                    placeholder="Full Stack Engineer"
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Location</label>
                  <input
                    type="text"
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    placeholder="Austin, TX"
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Skills (comma separated) *</label>
                <input
                  type="text"
                  required
                  value={formData.skills}
                  onChange={(e) => setFormData({ ...formData, skills: e.target.value })}
                  placeholder="React, TypeScript, Node.js, Next.js, PostgreSQL, Docker"
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-slate-300">Resume Plain Text / Summary</label>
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
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-3 text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:border-blue-500 font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors flex items-center gap-1.5"
                >
                  {submitting ? 'Creating...' : 'Save Candidate'}
                </button>
              </div>
            </form>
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

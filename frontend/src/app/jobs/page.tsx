'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Briefcase,
  Plus,
  Search,
  Filter,
  Users,
  Sparkles,
  MapPin,
  DollarSign,
  Calendar,
  X,
  CheckCircle2,
  AlertCircle,
  Edit3,
  Eye,
  Archive,
  Lock,
  RotateCcw,
  Send,
  Save,
  Building2,
  Trash2,
} from 'lucide-react';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { api, ApiError } from '@/lib/api';
import { formatSalaryRange, SUPPORTED_CURRENCIES } from '@/lib/formatters';
import { Application, GeneratedJobDraftResult, Job, JobStatus } from '@/types';

interface JobFormState {
  title: string;
  company: string;
  department: string;
  location: string;
  workMode: 'REMOTE' | 'HYBRID' | 'ON_SITE';
  employmentType: 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP';
  experienceLevel: string;
  experienceRequired: string;
  education: string;
  vacancies: number;
  minSalary: string;
  maxSalary: string;
  currency: string;
  closingDate: string;
  skills: string;
  preferredSkills: string;
  description: string;
  requirements: string;
  responsibilities: string;
  eligibility: string;
  recruitmentProcess: string;
}

const DEFAULT_FORM: JobFormState = {
  title: '',
  company: '',
  department: '',
  location: '',
  workMode: 'REMOTE',
  employmentType: 'FULL_TIME',
  experienceLevel: 'MID',
  experienceRequired: '',
  education: '',
  vacancies: 1,
  minSalary: '',
  maxSalary: '',
  currency: 'USD',
  closingDate: '',
  skills: '',
  preferredSkills: '',
  description: '',
  requirements: '',
  responsibilities: '',
  eligibility: '',
  recruitmentProcess: '',
};

const STATUS_FILTERS: Array<{ id: 'ALL' | JobStatus; label: string }> = [
  { id: 'ALL', label: 'All Postings' },
  { id: 'OPEN', label: 'Published' },
  { id: 'DRAFT', label: 'Drafts' },
  { id: 'CLOSED', label: 'Closed' },
  { id: 'ON_HOLD', label: 'On Hold' },
  { id: 'ARCHIVED', label: 'Archived' },
];

export default function JobsPage() {
  return (
    <ProtectedRoute allowedRoles={['HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN']}>
      <AppShell>
        <Suspense
          fallback={
            <div className="flex items-center justify-center min-h-[50vh] text-xs text-[var(--text-muted)]">
              Loading Job Management...
            </div>
          }
        >
          <JobsPageContent />
        </Suspense>
      </AppShell>
    </ProtectedRoute>
  );
}

function JobsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | JobStatus>('ALL');

  const [showModal, setShowModal] = useState(false);
  const [editingJobId, setEditingJobId] = useState<string | null>(null);
  const [previewInModal, setPreviewInModal] = useState(false);
  const [formData, setFormData] = useState<JobFormState>(DEFAULT_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submittingMode, setSubmittingMode] = useState<'DRAFT' | 'OPEN' | null>(null);
  const submitting = submittingMode !== null;
  const [draftingAi, setDraftingAi] = useState(false);
  const [checkingSalary, setCheckingSalary] = useState(false);
  const [salaryCheckResult, setSalaryCheckResult] = useState<GeneratedJobDraftResult['salaryBand'] | null>(null);
  const [busyJobId, setBusyJobId] = useState<string | null>(null);

  const [viewJob, setViewJob] = useState<Job | null>(null);
  const [appsJob, setAppsJob] = useState<Job | null>(null);
  const [jobApplications, setJobApplications] = useState<Application[]>([]);
  const [loadingApps, setLoadingApps] = useState(false);

  const [feedbackMsg, setFeedbackMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    const action = searchParams.get('action');
    const st = searchParams.get('status')?.toUpperCase();
    if (action === 'create') {
      openCreateModal();
    }
    if (st && ['ALL', 'OPEN', 'DRAFT', 'CLOSED', 'ON_HOLD', 'ARCHIVED'].includes(st)) {
      setStatusFilter(st as 'ALL' | JobStatus);
    }
  }, [searchParams]);

  useEffect(() => {
    loadJobs();
  }, []);

  const showToast = (type: 'success' | 'error', text: string) => {
    setFeedbackMsg({ type, text });
    setTimeout(() => setFeedbackMsg(null), 5000);
  };

  const loadJobs = async () => {
    try {
      setLoading(true);
      const data = await api.getJobs({ limit: 100 });
      const jobList = Array.isArray(data) ? data : (data as any)?.jobs || [];
      setJobs(jobList);
    } catch (err: any) {
      showToast('error', err.message || 'Failed to load jobs');
    } finally {
      setLoading(false);
    }
  };

  const updateFormField = <K extends keyof JobFormState>(key: K, value: JobFormState[K]) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleAutoDraftJob = async () => {
    if (!formData.title.trim() || formData.title.trim().length < 2) {
      setFormError('Enter a Job Title first (at least 2 characters) to Auto-Draft JD.');
      return;
    }
    try {
      setDraftingAi(true);
      setFormError(null);
      const draft = await api.generateJobAiDraft({
        title: formData.title.trim(),
        department: formData.department || 'Engineering',
        level: formData.experienceLevel || 'MID',
        workMode: formData.workMode,
        employmentType: formData.employmentType,
        location: formData.location.trim() || 'Remote',
        currency: formData.currency || 'USD',
        skills: formData.skills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        currentMinSalary: formData.minSalary.trim() ? Number(formData.minSalary) : null,
        currentMaxSalary: formData.maxSalary.trim() ? Number(formData.maxSalary) : null,
      });

      setFormData((prev) => ({
        ...prev,
        department: prev.department || 'Engineering',
        location: prev.location || 'Remote',
        description: draft.description,
        responsibilities: draft.responsibilities,
        requirements: draft.requirements.join('\n'),
        skills: draft.skills.join(', '),
        preferredSkills: draft.preferredSkills.join(', '),
        experienceRequired: draft.experienceRequired,
        education: draft.education,
        eligibility: draft.eligibility,
        recruitmentProcess: draft.recruitmentProcess,
        minSalary: prev.minSalary.trim() ? prev.minSalary : String(draft.salaryBand.salary_min),
        maxSalary: prev.maxSalary.trim() ? prev.maxSalary : String(draft.salaryBand.salary_max),
      }));
      setSalaryCheckResult(draft.salaryBand);
    } catch (err: any) {
      setFormError(err?.message || 'Failed to generate AI job draft.');
    } finally {
      setDraftingAi(false);
    }
  };

  const handleCheckSalaryBand = async () => {
    if (!formData.title.trim() || formData.title.trim().length < 2) {
      setFormError('Enter a Job Title first to check market salary bands.');
      return;
    }
    try {
      setCheckingSalary(true);
      setFormError(null);
      const draft = await api.generateJobAiDraft({
        title: formData.title.trim(),
        department: formData.department || 'Engineering',
        level: formData.experienceLevel || 'MID',
        workMode: formData.workMode,
        employmentType: formData.employmentType,
        location: formData.location.trim() || 'Remote',
        currency: formData.currency || 'USD',
        currentMinSalary: formData.minSalary.trim() ? Number(formData.minSalary) : null,
        currentMaxSalary: formData.maxSalary.trim() ? Number(formData.maxSalary) : null,
      });
      setSalaryCheckResult(draft.salaryBand);
    } catch (err: any) {
      setFormError(err?.message || 'Unable to check market salary band.');
    } finally {
      setCheckingSalary(false);
    }
  };

  const closeModal = () => {
    setShowModal(false);
    setFieldErrors({});
    setFormError(null);
    if (searchParams.get('action') === 'create') {
      router.replace('/jobs', { scroll: false });
    }
  };

  const openCreateModal = () => {
    setEditingJobId(null);
    setFormData(DEFAULT_FORM);
    setFieldErrors({});
    setFormError(null);
    setPreviewInModal(false);
    setShowModal(true);
  };

  const openEditModal = (job: Job) => {
    setEditingJobId(job.id);
    setFormData({
      title: job.title || '',
      company: job.company || '',
      department: job.department || '',
      location: job.location || '',
      workMode: (job.workMode as any) || 'REMOTE',
      employmentType: (job.employmentType as any) || 'FULL_TIME',
      experienceLevel: job.level || 'MID',
      experienceRequired: job.experienceRequired || '',
      education: job.education || '',
      vacancies: job.vacancies || 1,
      minSalary: job.salary_min !== null && job.salary_min !== undefined ? String(job.salary_min) : '',
      maxSalary: job.salary_max !== null && job.salary_max !== undefined ? String(job.salary_max) : '',
      currency: (job.currency || 'USD').toUpperCase(),
      closingDate: job.closingDate ? String(job.closingDate).split('T')[0] : '',
      skills: (job.skills || []).join(', '),
      preferredSkills: (job.preferredSkills || []).join(', '),
      description: job.description || '',
      requirements: (job.requirements || []).join('\n'),
      responsibilities: job.responsibilities || '',
      eligibility: job.eligibility || '',
      recruitmentProcess: job.recruitmentProcess || '',
    });
    setFieldErrors({});
    setFormError(null);
    setPreviewInModal(false);
    setShowModal(true);
  };

  const handleSaveJob = async (targetStatus: 'DRAFT' | 'OPEN') => {
    if (submitting) return;
    setFormError(null);
    const nextErrors: Record<string, string> = {};

    const titleTrimmed = formData.title.trim();
    if (!titleTrimmed || titleTrimmed.length < 2) {
      nextErrors.title = 'Job title must be at least 2 characters.';
    }

    const deptTrimmed = formData.department.trim();
    if (!deptTrimmed || deptTrimmed.length < 2) {
      nextErrors.department = 'Please select a department.';
    }

    const locationTrimmed = formData.location.trim();
    if (targetStatus === 'OPEN' && (!locationTrimmed || locationTrimmed.length < 2)) {
      nextErrors.location = 'Location is required before publishing a job.';
    }

    if (!formData.experienceLevel) {
      nextErrors.experienceLevel = 'Seniority level is required.';
    }

    const vacanciesNum = Number(formData.vacancies);
    if (!Number.isInteger(vacanciesNum) || vacanciesNum < 1) {
      nextErrors.vacancies = 'Vacancies must be a whole number of at least 1.';
    }

    const minSal = formData.minSalary.trim() ? Number(formData.minSalary) : null;
    const maxSal = formData.maxSalary.trim() ? Number(formData.maxSalary) : null;

    if (minSal !== null && (Number.isNaN(minSal) || minSal < 0)) {
      nextErrors.minSalary = 'Minimum salary must be a valid non-negative number.';
    }
    if (maxSal !== null && (Number.isNaN(maxSal) || maxSal < 0)) {
      nextErrors.maxSalary = 'Maximum salary must be a valid non-negative number.';
    }
    if (
      minSal !== null &&
      maxSal !== null &&
      !Number.isNaN(minSal) &&
      !Number.isNaN(maxSal) &&
      maxSal < minSal
    ) {
      nextErrors.maxSalary = 'Maximum salary must be greater than or equal to minimum salary.';
    }

    if (!SUPPORTED_CURRENCIES.some((c) => c.code === formData.currency)) {
      nextErrors.currency = 'Select a supported currency.';
    }

    if (formData.closingDate) {
      const parsedDate = new Date(formData.closingDate);
      if (Number.isNaN(parsedDate.getTime())) {
        nextErrors.closingDate = 'Please enter a valid deadline date.';
      } else if (targetStatus === 'OPEN') {
        const todayStr = new Date().toISOString().split('T')[0];
        if (formData.closingDate < todayStr) {
          nextErrors.closingDate = 'Application deadline cannot be in the past when publishing.';
        }
      }
    }

    const skillsArray = formData.skills
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const preferredArray = formData.preferredSkills
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const requirementsArray = formData.requirements
      .split('\n')
      .map((r) => r.trim())
      .filter(Boolean);

    if (targetStatus === 'OPEN' && skillsArray.length === 0) {
      nextErrors.skills = 'Specify at least one required skill before publishing.';
    }

    const descriptionText = formData.description.trim();
    if (!descriptionText || descriptionText.length < 10) {
      nextErrors.description = 'Job description must be at least 10 characters.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setFormError('Please correct the highlighted fields before continuing.');
      return;
    }

    setFieldErrors({});

    const payload = {
      title: titleTrimmed,
      company: formData.company.trim() || undefined,
      department: deptTrimmed,
      location: locationTrimmed || undefined,
      workMode: formData.workMode,
      employmentType: formData.employmentType,
      level: formData.experienceLevel,
      experienceRequired: formData.experienceRequired.trim() || undefined,
      education: formData.education.trim() || undefined,
      vacancies: vacanciesNum,
      salary_min: minSal,
      salary_max: maxSal,
      currency: formData.currency || 'USD',
      closingDate: formData.closingDate || null,
      skills: skillsArray,
      preferredSkills: preferredArray,
      requirements: requirementsArray,
      description: descriptionText,
      responsibilities: formData.responsibilities.trim() || undefined,
      eligibility: formData.eligibility.trim() || undefined,
      recruitmentProcess: formData.recruitmentProcess.trim() || undefined,
      status: targetStatus,
    };

    try {
      setSubmittingMode(targetStatus);
      if (editingJobId) {
        await api.updateJob(editingJobId, payload);
        showToast(
          'success',
          targetStatus === 'DRAFT'
            ? `Updated draft "${payload.title}".`
            : `Updated and published "${payload.title}".`
        );
      } else {
        await api.createJob(payload);
        showToast(
          'success',
          targetStatus === 'DRAFT'
            ? `Saved "${payload.title}" as draft.`
            : `Job "${payload.title}" published successfully!`
        );
      }
      closeModal();
      await loadJobs();
    } catch (err: any) {
      if (err instanceof ApiError && err.details?.length) {
        const keyMap: Record<string, string> = {
          salary_min: 'minSalary',
          salary_max: 'maxSalary',
          level: 'experienceLevel',
        };
        const apiFieldErrors: Record<string, string> = {};
        for (const detail of err.details) {
          const rawKey = detail.path?.[0] ? String(detail.path[0]) : '';
          if (rawKey) {
            apiFieldErrors[keyMap[rawKey] || rawKey] = detail.message;
          }
        }
        if (Object.keys(apiFieldErrors).length > 0) {
          setFieldErrors(apiFieldErrors);
        }
      }
      setFormError(err.message || 'Failed to save job requisition.');
    } finally {
      setSubmittingMode(null);
    }
  };

  const handleStatusChange = async (job: Job, nextStatus: JobStatus) => {
    try {
      setBusyJobId(job.id);
      await api.updateJobStatus(job.id, nextStatus);
      showToast('success', `Job "${job.title}" status updated to ${nextStatus}.`);
      await loadJobs();
    } catch (err: any) {
      showToast('error', err.message || 'Failed to update job status');
    } finally {
      setBusyJobId(null);
    }
  };

  const handleDeleteJob = async (job: Job) => {
    if (
      typeof window !== 'undefined' &&
      !window.confirm(`Delete job "${job.title}"? This will also remove associated applications.`)
    ) {
      return;
    }
    try {
      setBusyJobId(job.id);
      await api.deleteJob(job.id);
      showToast('success', `Deleted "${job.title}".`);
      await loadJobs();
    } catch (err: any) {
      showToast('error', err.message || 'Failed to delete job');
    } finally {
      setBusyJobId(null);
    }
  };

  const openJobApplications = async (job: Job) => {
    setAppsJob(job);
    setLoadingApps(true);
    try {
      const res = await api.getApplications({ jobId: job.id, limit: 50 });
      const list = Array.isArray(res) ? res : (res as any)?.applications || [];
      setJobApplications(list);
    } catch (err: any) {
      showToast('error', err.message || 'Failed to load applications');
      setJobApplications([]);
    } finally {
      setLoadingApps(false);
    }
  };

  const filteredJobs = jobs.filter((j) => {
    const q = search.toLowerCase().trim();
    const matchesSearch =
      !q ||
      j.title.toLowerCase().includes(q) ||
      j.department.toLowerCase().includes(q) ||
      (j.company || '').toLowerCase().includes(q) ||
      j.skills?.some((s) => s.toLowerCase().includes(q));
    const matchesDept = deptFilter === 'ALL' || j.department === deptFilter;
    const matchesStatus = statusFilter === 'ALL' || j.status === statusFilter;
    return matchesSearch && matchesDept && matchesStatus;
  });

  const departments = ['ALL', ...Array.from(new Set(jobs.map((j) => j.department)))];

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)] flex items-center gap-2.5">
            <Briefcase className="w-5 h-5 text-[var(--accent-text)]" strokeWidth={1.5} />
            Job management and postings
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Create requisitions, save drafts, publish roles to candidates, and manage active hiring funnels.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/screening"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)] text-xs font-medium transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent-text)]" strokeWidth={1.5} />
            Screen applicants
          </Link>
          <button
            type="button"
            onClick={openCreateModal}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white text-xs font-medium transition-colors"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
            Create job
          </button>
        </div>
      </div>

      {feedbackMsg && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
            feedbackMsg.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-red-500/10 border-red-500/30 text-red-300'
          }`}
        >
          {feedbackMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedbackMsg.text}</span>
        </div>
      )}

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {STATUS_FILTERS.map((st) => {
          const count =
            st.id === 'ALL' ? jobs.length : jobs.filter((j) => j.status === st.id).length;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => setStatusFilter(st.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                statusFilter === st.id
                  ? 'bg-blue-600/20 border-blue-500/40 text-blue-300'
                  : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {st.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Search & Department Toolbar */}
      <div className="glass-panel p-4 rounded-xl border border-[var(--border-subtle)] flex flex-col md:flex-row gap-3 items-center justify-between">
        <div className="relative w-full md:w-96">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search jobs by title, company, department, or skills..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg pl-10 pr-4 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-blue-500 transition-colors"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
          <Filter className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          {departments.map((dept) => (
            <button
              key={dept}
              type="button"
              onClick={() => setDeptFilter(dept)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                deptFilter === dept
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-[var(--bg-surface-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]'
              }`}
            >
              {dept}
            </button>
          ))}
        </div>
      </div>

      {/* Jobs Grid */}
      {loading ? (
        <div className="flex flex-col items-center justify-center min-h-[40vh] gap-3">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-[var(--text-muted)]">Loading job postings...</p>
        </div>
      ) : filteredJobs.length === 0 ? (
        <div className="glass-panel p-12 rounded-2xl border border-[var(--border-subtle)] text-center flex flex-col items-center justify-center">
          <Briefcase className="w-12 h-12 text-[var(--text-muted)] mb-3" />
          <h3 className="text-base font-semibold text-[var(--text-primary)]">No job postings match filters</h3>
          <p className="text-xs text-[var(--text-muted)] mt-1 max-w-sm">
            Create a new job requisition or adjust your search and status filters.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-4 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition-colors"
          >
            Create Job Requisition
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredJobs.map((job) => {
            const isBusy = busyJobId === job.id;
            return (
              <div
                key={job.id}
                className="glass-card p-5 rounded-2xl border border-[var(--border-subtle)] hover:border-[var(--border-subtle)] transition-all flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2.5">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-[var(--text-primary)] group-hover:text-indigo-400 transition-colors truncate">
                        {job.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)] mt-0.5">
                        {job.company && (
                          <span className="text-[var(--text-secondary)] flex items-center gap-1">
                            <Building2 className="w-3 h-3 text-blue-400" />
                            {job.company}
                          </span>
                        )}
                        <span>•</span>
                        <span className="text-indigo-300 font-medium">{job.department}</span>
                        <span>•</span>
                        <span className="capitalize">{(job.level || 'Mid').toLowerCase()}</span>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] px-2.5 py-0.5 rounded-full font-semibold shrink-0 border ${
                        job.status === 'OPEN'
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                          : job.status === 'DRAFT'
                            ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                            : job.status === 'CLOSED'
                              ? 'bg-red-500/15 text-red-300 border-red-500/30'
                              : 'bg-slate-700/50 text-[var(--text-secondary)] border-slate-600/40'
                      }`}
                    >
                      {job.status}
                    </span>
                  </div>

                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2 mb-3 leading-relaxed">
                    {job.description}
                  </p>

                  <div className="grid grid-cols-2 gap-2 text-xs text-[var(--text-muted)] mb-3 bg-slate-950/40 p-2.5 rounded-xl border border-[var(--border-subtle)]">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                      <span className="truncate">
                        {job.location} {job.workMode ? `(${job.workMode})` : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <DollarSign className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                      <span>
                        {formatSalaryRange(job.salary_min, job.salary_max, job.currency)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                      <span>
                        {job._count?.applications || 0} Applicants • {job.vacancies || 1} Open
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                      <span>{new Date(job.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {(job.skills || []).slice(0, 6).map((skill, idx) => (
                      <span
                        key={idx}
                        className="text-[11px] px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-300 border border-indigo-500/20"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Full Action Row */}
                <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setViewJob(job)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] text-[11px] transition-colors"
                    >
                      <Eye className="w-3 h-3" />
                      Details
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(job)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] text-[11px] transition-colors"
                    >
                      <Edit3 className="w-3 h-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => openJobApplications(job)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 text-blue-300 text-[11px] transition-colors"
                    >
                      <Users className="w-3 h-3" />
                      Applicants ({job._count?.applications || 0})
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {job.status === 'DRAFT' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(job, 'OPEN')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-medium transition-colors"
                      >
                        <Send className="w-3 h-3" />
                        Publish
                      </button>
                    )}
                    {job.status === 'OPEN' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(job, 'CLOSED')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/30 text-amber-300 text-[11px] transition-colors"
                      >
                        <Lock className="w-3 h-3" />
                        Close
                      </button>
                    )}
                    {(job.status === 'CLOSED' || job.status === 'ON_HOLD' || job.status === 'ARCHIVED') && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(job, 'OPEN')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 text-[11px] transition-colors"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reopen
                      </button>
                    )}
                    {job.status !== 'ARCHIVED' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(job, 'ARCHIVED')}
                        title="Archive Job"
                        className="p-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDeleteJob(job)}
                      title="Delete Job"
                      className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Job Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-6 relative my-6">
            <div className="flex items-center justify-between gap-2 pb-4 mb-4 border-b border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={closeModal}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                Back to jobs
              </button>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close job editor"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
              >
                <X className="w-5 h-5" strokeWidth={1.5} />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <Plus className="w-4 h-4 text-[var(--accent-text)]" strokeWidth={1.5} />
                  {editingJobId ? 'Edit job posting' : 'Create job requisition'}
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Complete all job requirements to save as draft or publish directly to candidates.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAutoDraftJob}
                  disabled={draftingAi}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/35 text-xs font-medium text-indigo-200 transition-colors disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5 text-indigo-300" strokeWidth={1.5} />
                  {draftingAi ? 'Drafting JD...' : 'Auto-Draft JD'}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewInModal((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-xs text-[var(--text-primary)] border border-[var(--border-subtle)] transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
                  {previewInModal ? 'Back to editor' : 'Preview posting'}
                </button>
              </div>
            </div>

            {formError && (
              <div className="mb-4 p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {previewInModal ? (
              <div className="space-y-4 bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-xl p-5 text-xs">
                <div className="border-b border-[var(--border-subtle)] pb-3">
                  <h3 className="text-xl font-bold text-[var(--text-primary)]">{formData.title || 'Untitled Role'}</h3>
                  <p className="text-[var(--text-muted)] mt-1">
                    {formData.company || 'AI Smart Recruitment'} • {formData.department || 'Department'} •{' '}
                    {formData.location || 'Location TBD'} ({formData.workMode}) • {formData.employmentType} •{' '}
                    {formatSalaryRange(
                      formData.minSalary ? Number(formData.minSalary) : null,
                      formData.maxSalary ? Number(formData.maxSalary) : null,
                      formData.currency
                    )}
                  </p>
                </div>
                <p className="text-[var(--text-primary)] leading-relaxed">{formData.description || 'No description entered yet.'}</p>
                {formData.responsibilities && (
                  <div>
                    <h4 className="font-semibold text-[var(--text-primary)] mb-1">Responsibilities</h4>
                    <p className="text-[var(--text-secondary)] whitespace-pre-line">{formData.responsibilities}</p>
                  </div>
                )}
                <div>
                  <h4 className="font-semibold text-[var(--text-primary)] mb-1">Required Skills</h4>
                  <p className="text-indigo-300">{formData.skills}</p>
                </div>
                {formData.eligibility && (
                  <div>
                    <h4 className="font-semibold text-[var(--text-primary)] mb-1">Eligibility</h4>
                    <p className="text-[var(--text-secondary)]">{formData.eligibility}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-[var(--text-secondary)] mb-1">Job Title *</label>
                    <input
                      type="text"
                      required
                      value={formData.title}
                      onChange={(e) => updateFormField('title', e.target.value)}
                      placeholder="e.g. Senior Full Stack Engineer"
                      className={`w-full bg-[var(--bg-input)] border rounded-lg px-3 py-2 text-[var(--text-primary)] placeholder-slate-500 focus:outline-none ${
                        fieldErrors.title ? 'border-red-500 focus:border-red-400' : 'border-[var(--border-subtle)] focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.title && (
                      <p className="text-[11px] text-red-400 mt-1">{fieldErrors.title}</p>
                    )}
                  </div>
                  <div>
                    <label className="block font-medium text-[var(--text-secondary)] mb-1">Company / Organization</label>
                    <input
                      type="text"
                      value={formData.company}
                      onChange={(e) => updateFormField('company', e.target.value)}
                      placeholder="e.g. Acme Corp"
                      className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-medium text-[var(--text-secondary)] mb-1">Department *</label>
                    <select
                      value={formData.department}
                      onChange={(e) => updateFormField('department', e.target.value)}
                      className={`w-full bg-[var(--bg-input)] border rounded-lg px-3 py-2 text-[var(--text-primary)] focus:outline-none ${
                        fieldErrors.department ? 'border-red-500 focus:border-red-400' : 'border-[var(--border-subtle)] focus:border-indigo-500'
                      }`}
                    >
                      <option value="">Select department...</option>
                      <option value="Engineering">Engineering</option>
                      <option value="Product">Product</option>
                      <option value="Design">Design</option>
                      <option value="Data & AI">Data &amp; AI</option>
                      <option value="Human Resources">Human Resources</option>
                      <option value="Marketing">Marketing</option>
                      <option value="Sales">Sales</option>
                      <option value="Operations">Operations</option>
                    </select>
                    {fieldErrors.department && (
                      <p className="text-[11px] text-red-400 mt-1">{fieldErrors.department}</p>
                    )}
                  </div>
                  <div>
                    <label className="block font-medium text-[var(--text-secondary)] mb-1">Work Mode</label>
                    <select
                      value={formData.workMode}
                      onChange={(e) => updateFormField('workMode', e.target.value as any)}
                      className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-indigo-500"
                    >
                      <option value="REMOTE">Remote</option>
                      <option value="HYBRID">Hybrid</option>
                      <option value="ON_SITE">On-Site</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-[var(--text-secondary)] mb-1">Employment Type</label>
                    <select
                      value={formData.employmentType}
                      onChange={(e) => updateFormField('employmentType', e.target.value as any)}
                      className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-indigo-500"
                    >
                      <option value="FULL_TIME">Full Time</option>
                      <option value="PART_TIME">Part Time</option>
                      <option value="CONTRACT">Contract</option>
                      <option value="INTERNSHIP">Internship</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-medium text-[var(--text-secondary)] mb-1">Job Location *</label>
                    <input
                      type="text"
                      value={formData.location}
                      onChange={(e) => updateFormField('location', e.target.value)}
                      placeholder="e.g. Bengaluru, IN or Remote"
                      className={`w-full bg-[var(--bg-input)] border rounded-lg px-3 py-2 text-[var(--text-primary)] placeholder-slate-500 focus:outline-none ${
                        fieldErrors.location ? 'border-red-500 focus:border-red-400' : 'border-[var(--border-subtle)] focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.location && (
                      <p className="text-[11px] text-red-400 mt-1">{fieldErrors.location}</p>
                    )}
                  </div>
                  <div>
                    <label className="block font-medium text-[var(--text-secondary)] mb-1">Seniority Level *</label>
                    <select
                      value={formData.experienceLevel}
                      onChange={(e) => updateFormField('experienceLevel', e.target.value)}
                      className={`w-full bg-[var(--bg-input)] border rounded-lg px-3 py-2 text-[var(--text-primary)] focus:outline-none ${
                        fieldErrors.experienceLevel ? 'border-red-500 focus:border-red-400' : 'border-[var(--border-subtle)] focus:border-indigo-500'
                      }`}
                    >
                      <option value="ENTRY">Entry Level (0-2 yrs)</option>
                      <option value="MID">Mid Level (2-5 yrs)</option>
                      <option value="SENIOR">Senior (5-8 yrs)</option>
                      <option value="LEAD">Staff / Lead (8+ yrs)</option>
                      <option value="EXECUTIVE">Executive / Director</option>
                    </select>
                    {fieldErrors.experienceLevel && (
                      <p className="text-[11px] text-red-400 mt-1">{fieldErrors.experienceLevel}</p>
                    )}
                  </div>
                  <div>
                    <label className="block font-medium text-[var(--text-secondary)] mb-1">Experience Required</label>
                    <input
                      type="text"
                      value={formData.experienceRequired}
                      onChange={(e) => updateFormField('experienceRequired', e.target.value)}
                      placeholder="e.g. 3-5 years"
                      className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div>
                    <label className="block font-medium text-[var(--text-secondary)] mb-1">Vacancies *</label>
                    <input
                      type="number"
                      min={1}
                      value={formData.vacancies}
                      onChange={(e) => updateFormField('vacancies', Number(e.target.value))}
                      className={`w-full bg-[var(--bg-input)] border rounded-lg px-3 py-2 text-[var(--text-primary)] focus:outline-none ${
                        fieldErrors.vacancies ? 'border-red-500 focus:border-red-400' : 'border-[var(--border-subtle)] focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.vacancies && (
                      <p className="text-[11px] text-red-400 mt-1">{fieldErrors.vacancies}</p>
                    )}
                  </div>
                  <div>
                    <label className="block font-medium text-[var(--text-secondary)] mb-1">Currency</label>
                    <select
                      value={formData.currency}
                      onChange={(e) => updateFormField('currency', e.target.value)}
                      className={`w-full bg-[var(--bg-input)] border rounded-lg px-3 py-2 text-[var(--text-primary)] focus:outline-none ${
                        fieldErrors.currency ? 'border-red-500 focus:border-red-400' : 'border-[var(--border-subtle)] focus:border-indigo-500'
                      }`}
                    >
                      {SUPPORTED_CURRENCIES.map((cur) => (
                        <option key={cur.code} value={cur.code}>
                          {cur.label}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.currency && (
                      <p className="text-[11px] text-red-400 mt-1">{fieldErrors.currency}</p>
                    )}
                  </div>
                  <div>
                    <label className="block font-medium text-[var(--text-secondary)] mb-1">
                      Min Salary ({formData.currency})
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={formData.minSalary}
                      onChange={(e) => updateFormField('minSalary', e.target.value)}
                      placeholder="Optional"
                      className={`w-full bg-[var(--bg-input)] border rounded-lg px-3 py-2 text-[var(--text-primary)] placeholder-slate-500 focus:outline-none ${
                        fieldErrors.minSalary ? 'border-red-500 focus:border-red-400' : 'border-[var(--border-subtle)] focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.minSalary && (
                      <p className="text-[11px] text-red-400 mt-1">{fieldErrors.minSalary}</p>
                    )}
                  </div>
                  <div>
                    <label className="block font-medium text-[var(--text-secondary)] mb-1">
                      Max Salary ({formData.currency})
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={formData.maxSalary}
                      onChange={(e) => updateFormField('maxSalary', e.target.value)}
                      placeholder="Optional"
                      className={`w-full bg-[var(--bg-input)] border rounded-lg px-3 py-2 text-[var(--text-primary)] placeholder-slate-500 focus:outline-none ${
                        fieldErrors.maxSalary ? 'border-red-500 focus:border-red-400' : 'border-[var(--border-subtle)] focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.maxSalary && (
                      <p className="text-[11px] text-red-400 mt-1">{fieldErrors.maxSalary}</p>
                    )}
                  </div>
                  <div>
                    <label className="block font-medium text-[var(--text-secondary)] mb-1">Deadline</label>
                    <input
                      type="date"
                      value={formData.closingDate}
                      onChange={(e) => updateFormField('closingDate', e.target.value)}
                      className={`w-full bg-[var(--bg-input)] border rounded-lg px-3 py-2 text-[var(--text-primary)] focus:outline-none ${
                        fieldErrors.closingDate ? 'border-red-500 focus:border-red-400' : 'border-[var(--border-subtle)] focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.closingDate && (
                      <p className="text-[11px] text-red-400 mt-1">{fieldErrors.closingDate}</p>
                    )}
                  </div>
                </div>

                {/* Salary Band Checker */}
                <div className="p-3 rounded-xl bg-[var(--bg-chrome)] border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-[var(--text-primary)] inline-flex items-center gap-1">
                        <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                        Market Salary Band Checker
                      </span>
                      {salaryCheckResult && (
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                            salaryCheckResult.currentStatus === 'COMPETITIVE'
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : salaryCheckResult.currentStatus === 'BELOW_MARKET'
                                ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                : 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
                          }`}
                        >
                          {salaryCheckResult.currentStatus.replace('_', ' ')}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      {salaryCheckResult
                        ? salaryCheckResult.recommendation
                        : `Check ${formData.currency} compensation benchmark for ${formData.experienceLevel} roles before publishing.`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleCheckSalaryBand}
                      disabled={checkingSalary}
                      className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:border-[var(--accent-border)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-primary)] disabled:opacity-50"
                    >
                      {checkingSalary ? 'Checking...' : 'Check Band'}
                    </button>
                    {salaryCheckResult && (
                      <button
                        type="button"
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            minSalary: String(salaryCheckResult.salary_min),
                            maxSalary: String(salaryCheckResult.salary_max),
                          }))
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/35 text-[11px] font-medium text-emerald-300"
                      >
                        Apply Band
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-[var(--text-secondary)] mb-1">Required Skills (comma separated) *</label>
                    <input
                      type="text"
                      required
                      value={formData.skills}
                      onChange={(e) => updateFormField('skills', e.target.value)}
                      placeholder="e.g. TypeScript, React, Node.js"
                      className={`w-full bg-[var(--bg-input)] border rounded-lg px-3 py-2 text-[var(--text-primary)] placeholder-slate-500 focus:outline-none ${
                        fieldErrors.skills ? 'border-red-500 focus:border-red-400' : 'border-[var(--border-subtle)] focus:border-indigo-500'
                      }`}
                    />
                    {fieldErrors.skills && (
                      <p className="text-[11px] text-red-400 mt-1">{fieldErrors.skills}</p>
                    )}
                  </div>
                  <div>
                    <label className="block font-medium text-[var(--text-secondary)] mb-1">Preferred Skills</label>
                    <input
                      type="text"
                      value={formData.preferredSkills}
                      onChange={(e) => updateFormField('preferredSkills', e.target.value)}
                      placeholder="Optional comma separated skills"
                      className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-[var(--text-secondary)] mb-1">Educational Qualification</label>
                  <input
                    type="text"
                    value={formData.education}
                    onChange={(e) => updateFormField('education', e.target.value)}
                    placeholder="Optional qualification requirements"
                    className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-medium text-[var(--text-secondary)] mb-1">Job Description *</label>
                  <textarea
                    rows={3}
                    value={formData.description}
                    onChange={(e) => updateFormField('description', e.target.value)}
                    placeholder="Role overview, team context, and core goals (min 10 characters)..."
                    className={`w-full bg-[var(--bg-input)] border rounded-lg p-2.5 text-[var(--text-primary)] placeholder-slate-500 focus:outline-none ${
                      fieldErrors.description ? 'border-red-500 focus:border-red-400' : 'border-[var(--border-subtle)] focus:border-indigo-500'
                    }`}
                  />
                  {fieldErrors.description && (
                    <p className="text-[11px] text-red-400 mt-1">{fieldErrors.description}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-[var(--text-secondary)] mb-1">Responsibilities</label>
                    <textarea
                      rows={2}
                      value={formData.responsibilities}
                      onChange={(e) => updateFormField('responsibilities', e.target.value)}
                      placeholder="Key day-to-day responsibilities..."
                      className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg p-2.5 text-[var(--text-primary)] placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[var(--text-secondary)] mb-1">Requirements (one per line)</label>
                    <textarea
                      rows={2}
                      value={formData.requirements}
                      onChange={(e) => updateFormField('requirements', e.target.value)}
                      placeholder="One requirement per line..."
                      className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg p-2.5 text-[var(--text-primary)] font-mono placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-[var(--text-secondary)] mb-1">Eligibility Criteria</label>
                    <input
                      type="text"
                      value={formData.eligibility}
                      onChange={(e) => updateFormField('eligibility', e.target.value)}
                      placeholder="Optional work authorization or eligibility notes"
                      className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[var(--text-secondary)] mb-1">Recruitment Process</label>
                    <input
                      type="text"
                      value={formData.recruitmentProcess}
                      onChange={(e) => updateFormField('recruitmentProcess', e.target.value)}
                      placeholder="Optional interview stages overview"
                      className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-4 mt-4 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={closeModal}
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] text-xs font-medium transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSaveJob('DRAFT')}
                className="px-4 py-2 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/40 text-amber-200 text-xs font-semibold transition-colors flex items-center gap-1.5 disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {submittingMode === 'DRAFT' ? 'Saving Draft...' : 'Save as Draft'}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSaveJob('OPEN')}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                {submittingMode === 'OPEN'
                  ? 'Publishing...'
                  : editingJobId
                    ? 'Update & Publish'
                    : 'Publish Job'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Job Details Modal */}
      {viewJob && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setViewJob(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[88vh] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl flex flex-col overflow-hidden text-xs"
          >
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setViewJob(null)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                Back
              </button>
              <button
                type="button"
                onClick={() => setViewJob(null)}
                aria-label="Close job view"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
              >
                <X className="w-5 h-5" strokeWidth={1.5} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto flex-1 space-y-4">
              <div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]">
                  {viewJob.status}
                </span>
                <h2 className="text-xl font-semibold text-[var(--text-primary)] mt-2">{viewJob.title}</h2>
                <p className="text-[var(--text-muted)] mt-0.5">
                  {viewJob.company || 'AI Smart Recruitment'} · {viewJob.department} · {viewJob.location} ({viewJob.workMode || 'REMOTE'})
                </p>
              </div>
              <p className="text-[var(--text-primary)] leading-relaxed">{viewJob.description}</p>
              {viewJob.responsibilities && (
                <div>
                  <h4 className="font-medium text-[var(--text-primary)] mb-1">Responsibilities</h4>
                  <p className="text-[var(--text-secondary)] whitespace-pre-line">{viewJob.responsibilities}</p>
                </div>
              )}
              {viewJob.requirements?.length > 0 && (
                <div>
                  <h4 className="font-medium text-[var(--text-primary)] mb-1">Requirements</h4>
                  <ul className="list-disc pl-5 space-y-1 text-[var(--text-secondary)]">
                    {viewJob.requirements.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--border-subtle)] text-[var(--text-secondary)]">
                <div>Education: {viewJob.education || '—'}</div>
                <div>Experience: {viewJob.experienceRequired || viewJob.level}</div>
                <div>Vacancies: {viewJob.vacancies || 1}</div>
                <div>
                  Deadline:{' '}
                  {viewJob.closingDate ? new Date(viewJob.closingDate).toLocaleDateString() : 'Rolling'}
                </div>
              </div>
            </div>
            <div className="px-5 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-end shrink-0">
              <button
                type="button"
                onClick={() => setViewJob(null)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-medium transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                Back to jobs
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Job Applications Modal */}
      {appsJob && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setAppsJob(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[88vh] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl flex flex-col overflow-hidden text-xs"
          >
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setAppsJob(null)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Back
                </button>
                <h2 className="text-base font-semibold text-[var(--text-primary)] truncate">Applications for {appsJob.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setAppsJob(null)}
                aria-label="Close job applications"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] shrink-0"
              >
                <X className="w-5 h-5" strokeWidth={1.5} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto flex-1 space-y-4">
              <p className="text-[var(--text-muted)]">
                Review candidates who applied to this requisition
              </p>
              {loadingApps ? (
                <p className="py-8 text-center text-[var(--text-muted)]">Loading applications...</p>
              ) : jobApplications.length === 0 ? (
                <p className="py-8 text-center text-[var(--text-muted)] border border-dashed border-[var(--border-subtle)] rounded-xl">
                  No applications submitted for this job yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {jobApplications.map((app) => (
                    <div
                      key={app.id}
                      className="p-3.5 rounded-xl bg-[var(--bg-chrome)] border border-[var(--border-subtle)] flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-medium text-[var(--text-primary)]">
                          {app.candidate?.firstName} {app.candidate?.lastName}
                        </p>
                        <p className="text-[var(--text-muted)]">{app.candidate?.email}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded bg-[var(--bg-surface-elevated)] text-[var(--accent-text)] border border-[var(--border-subtle)] font-mono text-[11px]">
                          {app.status}
                        </span>
                        <Link
                          href="/pipeline"
                          className="px-2.5 py-1 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)] transition-colors"
                        >
                          Pipeline →
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="px-5 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-end shrink-0">
              <button
                type="button"
                onClick={() => setAppsJob(null)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-medium transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                Back to jobs
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

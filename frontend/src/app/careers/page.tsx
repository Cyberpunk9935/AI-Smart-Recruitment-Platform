'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BrainCircuit,
  Briefcase,
  Building2,
  MapPin,
  Search,
  Sparkles,
  Upload,
  CheckCircle2,
  AlertCircle,
  X,
  Clock,
  Users,
  ArrowRight,
  LogIn,
} from 'lucide-react';
import { formatSalaryRange, normalizeSkills } from '@/lib/formatters';

interface PublicJobItem {
  id: string;
  title: string;
  company?: string | null;
  description: string;
  requirements?: string | null;
  skillsList: string[];
  preferredSkillsList: string[];
  requirementsList: string[];
  location?: string | null;
  workMode?: string | null;
  employmentType?: string | null;
  experienceRequired?: string | null;
  education?: string | null;
  vacancies?: number;
  responsibilities?: string | null;
  eligibility?: string | null;
  recruitmentProcess?: string | null;
  department: string;
  level: string;
  salary_min?: number | null;
  salary_max?: number | null;
  currency?: string;
  postedDate: string;
  closingDate?: string | null;
  applicantsCount: number;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

export default function PublicCareersPage() {
  const [jobs, setJobs] = useState<PublicJobItem[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [workModeFilter, setWorkModeFilter] = useState('ALL');
  const [levelFilter, setLevelFilter] = useState('ALL');

  const [detailJob, setDetailJob] = useState<PublicJobItem | null>(null);
  const [applyJob, setApplyJob] = useState<PublicJobItem | null>(null);

  // Quick Apply form state
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [parsingResume, setParsingResume] = useState(false);
  const [submittingApp, setSubmittingApp] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [applySuccess, setApplySuccess] = useState<{
    jobTitle: string;
    aiMatchScore?: number;
    message: string;
  } | null>(null);

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    location: '',
    experience: '',
    skills: '',
    linkedIn: '',
    portfolio: '',
    notes: '',
  });

  const loadJobs = async () => {
    try {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (departmentFilter !== 'ALL') params.set('department', departmentFilter);
      if (workModeFilter !== 'ALL') params.set('workMode', workModeFilter);
      if (levelFilter !== 'ALL') params.set('level', levelFilter);

      const res = await fetch(`${API_BASE}/public/jobs?${params.toString()}`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to load open careers');
      }
      setJobs(json.data?.jobs || []);
      setDepartments(json.data?.departments || []);
    } catch (err: any) {
      setError(err.message || 'Unable to load career listings right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobs();
  }, [departmentFilter, workModeFilter, levelFilter]);

  const openApplyModal = (job: PublicJobItem) => {
    setDetailJob(null);
    setApplyJob(job);
    setApplyError(null);
    setApplySuccess(null);
    setResumeFile(null);
    setForm({
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      location: '',
      experience: '',
      skills: '',
      linkedIn: '',
      portfolio: '',
      notes: '',
    });
  };

  const handleResumeSelected = async (file: File | null) => {
    setResumeFile(file);
    if (!file || !applyJob) return;
    try {
      setParsingResume(true);
      setApplyError(null);
      const fd = new FormData();
      fd.append('resume', file);
      const res = await fetch(`${API_BASE}/public/jobs/${applyJob.id}/parse-resume`, {
        method: 'POST',
        body: fd,
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Could not auto-fill from this file.');
      }
      const parsed = json.data || {};
      const skillsList = normalizeSkills(parsed.skills);
      setForm((prev) => ({
        ...prev,
        firstName: parsed.firstName || prev.firstName,
        lastName: parsed.lastName || prev.lastName,
        email: parsed.email || prev.email,
        phone: parsed.phone || prev.phone,
        location: parsed.location || prev.location,
        experience:
          parsed.experience !== undefined && parsed.experience !== null
            ? String(parsed.experience)
            : prev.experience,
        skills: skillsList.length > 0 ? skillsList.join(', ') : prev.skills,
      }));
    } catch (err: any) {
      setApplyError(err.message || 'Resume uploaded, please fill in any missing fields below.');
    } finally {
      setParsingResume(false);
    }
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyJob) return;
    try {
      setSubmittingApp(true);
      setApplyError(null);

      const fd = new FormData();
      if (resumeFile) fd.append('resume', resumeFile);
      fd.append('firstName', form.firstName.trim());
      fd.append('lastName', form.lastName.trim());
      fd.append('email', form.email.trim());
      if (form.phone.trim()) fd.append('phone', form.phone.trim());
      if (form.location.trim()) fd.append('location', form.location.trim());
      if (form.experience !== '') fd.append('experience', form.experience);
      if (form.skills.trim()) fd.append('skills', form.skills.trim());
      if (form.linkedIn.trim()) fd.append('linkedIn', form.linkedIn.trim());
      if (form.portfolio.trim()) fd.append('portfolio', form.portfolio.trim());
      if (form.notes.trim()) fd.append('notes', form.notes.trim());

      const res = await fetch(`${API_BASE}/public/jobs/${applyJob.id}/apply`, {
        method: 'POST',
        body: fd,
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to submit application');
      }

      setApplySuccess({
        jobTitle: json.data?.jobTitle || applyJob.title,
        aiMatchScore: json.data?.aiMatchScore,
        message: json.data?.message || 'Application submitted successfully!',
      });
      loadJobs();
    } catch (err: any) {
      setApplyError(err.message || 'Unable to submit application');
    } finally {
      setSubmittingApp(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100">
      {/* Top Public Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#090d16]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/careers" className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/20 shrink-0">
              <BrainCircuit className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-base text-white tracking-tight block truncate">
                AI Smart Recruitment
              </span>
              <span className="text-[11px] text-blue-400 font-medium block">Public Careers Portal</span>
            </div>
          </Link>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/login"
              className="px-3.5 py-2 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In
            </Link>
            <Link
              href="/register?role=CANDIDATE"
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 shadow-md shadow-blue-600/20"
            >
              Candidate Sign Up
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Hero Banner */}
        <section className="rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950/50 to-slate-900 border border-slate-800/90 p-6 sm:p-10 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/15 border border-blue-500/30 text-blue-300 text-xs font-medium">
            <Sparkles className="w-3.5 h-3.5" />
            Instant Resume Parsing &amp; AI Skill Matching
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight max-w-2xl">
            Build the Future with High-Impact Engineering &amp; Product Teams
          </h1>
          <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
            Explore {jobs.length} live open positions. Upload your resume to auto-fill your profile in seconds and receive instant confirmation.
          </p>

          {/* Search & Filters */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadJobs();
            }}
            className="pt-2 grid grid-cols-1 md:grid-cols-12 gap-3"
          >
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, skills, location, company..."
                className="w-full rounded-xl bg-slate-950 border border-slate-700/80 pl-10 pr-3.5 py-2.5 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
              />
            </div>

            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="md:col-span-2 rounded-xl bg-slate-950 border border-slate-700/80 px-3 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-blue-500"
            >
              <option value="ALL">All Departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              value={workModeFilter}
              onChange={(e) => setWorkModeFilter(e.target.value)}
              className="md:col-span-2 rounded-xl bg-slate-950 border border-slate-700/80 px-3 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-blue-500"
            >
              <option value="ALL">Any Work Mode</option>
              <option value="REMOTE">Remote</option>
              <option value="HYBRID">Hybrid</option>
              <option value="ON_SITE">On-Site</option>
            </select>

            <select
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
              className="md:col-span-2 rounded-xl bg-slate-950 border border-slate-700/80 px-3 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-blue-500"
            >
              <option value="ALL">Any Level</option>
              <option value="ENTRY">Entry</option>
              <option value="MID">Mid</option>
              <option value="SENIOR">Senior</option>
              <option value="LEAD">Lead</option>
              <option value="EXECUTIVE">Executive</option>
            </select>

            <button
              type="submit"
              className="md:col-span-1 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold px-4 py-2.5 transition-colors"
            >
              Find
            </button>
          </form>
        </section>

        {error && (
          <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Open Positions Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 animate-pulse">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-56 rounded-2xl bg-slate-900 border border-slate-800" />
            ))}
          </div>
        ) : jobs.length === 0 ? (
          <div className="p-12 rounded-2xl border border-dashed border-slate-800 text-center space-y-2">
            <Briefcase className="w-8 h-8 text-slate-500 mx-auto" />
            <p className="text-sm font-medium text-slate-300">No open roles match your current filters.</p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setDepartmentFilter('ALL');
                setWorkModeFilter('ALL');
                setLevelFilter('ALL');
              }}
              className="text-xs text-blue-400 hover:underline"
            >
              Clear all filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {jobs.map((job) => (
              <div
                key={job.id}
                className="flex flex-col justify-between rounded-2xl bg-slate-900/70 border border-slate-800 hover:border-blue-500/40 p-5 transition-all space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-400">
                        {job.department} &bull; {job.level}
                      </span>
                      <h2 className="text-lg font-bold text-white mt-0.5 line-clamp-2">{job.title}</h2>
                    </div>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-medium shrink-0">
                      {job.workMode || 'REMOTE'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400">
                    {job.company && (
                      <span className="flex items-center gap-1 text-slate-300">
                        <Building2 className="w-3.5 h-3.5 text-indigo-400" />
                        {job.company}
                      </span>
                    )}
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-500" />
                      {job.location || 'Remote'}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-500" />
                      {job.employmentType || 'FULL_TIME'}
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 line-clamp-3 leading-relaxed">
                    {job.description}
                  </p>

                  {job.skillsList?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {job.skillsList.slice(0, 4).map((skill, idx) => (
                        <span
                          key={idx}
                          className="text-[11px] px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-slate-300"
                        >
                          {skill}
                        </span>
                      ))}
                      {job.skillsList.length > 4 && (
                        <span className="text-[11px] text-slate-400 self-center font-mono">
                          +{job.skillsList.length - 4}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-800/80 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-emerald-300">
                      {formatSalaryRange(job.salary_min, job.salary_max, job.currency || 'USD')}
                    </span>
                    <span className="text-slate-400 flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      {job.applicantsCount} applicants
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDetailJob(job)}
                      className="flex-1 py-2 px-3 rounded-xl border border-slate-700 bg-slate-950 hover:bg-slate-800 text-xs font-medium text-slate-200 transition-colors"
                    >
                      View Details
                    </button>
                    <button
                      type="button"
                      onClick={() => openApplyModal(job)}
                      className="flex-1 py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition-colors"
                    >
                      Quick Apply
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Job Details Modal */}
      {detailJob && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="p-5 border-b border-slate-800 flex items-start justify-between gap-4 bg-slate-950/60">
              <div>
                <span className="text-xs font-semibold text-blue-400 uppercase">
                  {detailJob.department} &bull; {detailJob.level}
                </span>
                <h2 className="text-xl font-bold text-white mt-0.5">{detailJob.title}</h2>
                <p className="text-xs text-slate-400 mt-1">
                  {detailJob.company || 'AI Smart Recruitment'} &bull; {detailJob.location || 'Remote'} &bull;{' '}
                  {formatSalaryRange(detailJob.salary_min, detailJob.salary_max, detailJob.currency || 'USD')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailJob(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-sm text-slate-300">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Role Overview
                </h3>
                <p className="whitespace-pre-line leading-relaxed">{detailJob.description}</p>
              </div>

              {detailJob.responsibilities && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Key Responsibilities
                  </h3>
                  <p className="whitespace-pre-line leading-relaxed">{detailJob.responsibilities}</p>
                </div>
              )}

              {detailJob.requirementsList?.length > 0 && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Requirements
                  </h3>
                  <ul className="list-disc list-inside space-y-1 text-xs">
                    {detailJob.requirementsList.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}

              {detailJob.skillsList?.length > 0 && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Required Skills
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {detailJob.skillsList.map((s, i) => (
                      <span
                        key={i}
                        className="text-xs px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-slate-200"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-800 bg-slate-950/60 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDetailJob(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => openApplyModal(detailJob)}
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white"
              >
                Apply Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Apply Modal */}
      {applyJob && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
              <div>
                <h3 className="font-bold text-base text-white">Apply for {applyJob.title}</h3>
                <p className="text-xs text-slate-400">
                  {applyJob.department} &bull; {applyJob.location || 'Remote'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setApplyJob(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {applySuccess ? (
              <div className="p-8 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-400">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div className="space-y-1.5">
                  <h4 className="text-lg font-bold text-white">Application Received!</h4>
                  <p className="text-sm text-slate-300">{applySuccess.message}</p>
                  {applySuccess.aiMatchScore !== undefined && (
                    <p className="text-xs text-blue-300 font-mono pt-1">
                      Initial AI Skill Fit Score: {Math.round(applySuccess.aiMatchScore)}%
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setApplyJob(null)}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white"
                  >
                    Back to Careers
                  </button>
                  <Link
                    href="/register?role=CANDIDATE"
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white"
                  >
                    Track Application via Candidate Account
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitApplication} className="p-5 overflow-y-auto space-y-4 text-xs">
                {/* Resume Auto-Fill Box */}
                <label className="block p-4 rounded-xl border border-dashed border-blue-500/40 bg-blue-950/20 hover:bg-blue-950/30 cursor-pointer transition-colors">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-2 rounded-lg bg-blue-600/20 text-blue-400 shrink-0">
                        <Upload className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-white truncate">
                          {resumeFile ? resumeFile.name : 'Upload Resume (PDF, DOCX, TXT, or Image)'}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {parsingResume
                            ? 'Running OCR & skill extraction...'
                            : 'Auto-fills contact details & extracts technical skills automatically'}
                        </p>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 shrink-0">
                      {resumeFile ? 'Change' : 'Choose File'}
                    </span>
                  </div>
                  <input
                    type="file"
                    accept=".pdf,.docx,.doc,.txt,.png,.jpg,.jpeg,.webp"
                    className="hidden"
                    onChange={(e) => handleResumeSelected(e.target.files?.[0] || null)}
                  />
                </label>

                {applyError && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{applyError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-300 font-medium mb-1">First Name *</label>
                    <input
                      type="text"
                      required
                      value={form.firstName}
                      onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                      className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-medium mb-1">Last Name *</label>
                    <input
                      type="text"
                      required
                      value={form.lastName}
                      onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                      className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-300 font-medium mb-1">Email *</label>
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-medium mb-1">Phone</label>
                    <input
                      type="text"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-300 font-medium mb-1">Location</label>
                    <input
                      type="text"
                      value={form.location}
                      onChange={(e) => setForm({ ...form, location: e.target.value })}
                      placeholder="e.g. Remote / Austin, TX"
                      className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-medium mb-1">Years of Experience</label>
                    <input
                      type="number"
                      min="0"
                      max="50"
                      value={form.experience}
                      onChange={(e) => setForm({ ...form, experience: e.target.value })}
                      className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Key Skills (comma separated)
                  </label>
                  <input
                    type="text"
                    value={form.skills}
                    onChange={(e) => setForm({ ...form, skills: e.target.value })}
                    placeholder="TypeScript, React, Node.js, PostgreSQL"
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-300 font-medium mb-1">LinkedIn URL</label>
                    <input
                      type="url"
                      value={form.linkedIn}
                      onChange={(e) => setForm({ ...form, linkedIn: e.target.value })}
                      placeholder="https://linkedin.com/in/..."
                      className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-medium mb-1">Portfolio / GitHub</label>
                    <input
                      type="url"
                      value={form.portfolio}
                      onChange={(e) => setForm({ ...form, portfolio: e.target.value })}
                      placeholder="https://github.com/..."
                      className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">Cover Note (Optional)</label>
                  <textarea
                    rows={2}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Tell the hiring team why you are a strong fit..."
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-500 resize-none"
                  />
                </div>

                <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setApplyJob(null)}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingApp || parsingResume}
                    className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold disabled:opacity-60"
                  >
                    {submittingApp ? 'Submitting...' : 'Submit Application'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

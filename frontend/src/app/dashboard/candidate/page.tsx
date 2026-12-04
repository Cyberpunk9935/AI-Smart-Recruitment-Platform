'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import {
  BrainCircuit,
  Briefcase,
  FileText,
  CalendarCheck,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  Upload,
  AlertCircle,
} from 'lucide-react';
import { Application, Interview, Job } from '@/types';

export default function CandidateDashboardPage() {
  const { user } = useAuth();
  const [applications, setApplications] = useState<Application[]>([]);
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [openJobs, setOpenJobs] = useState<Job[]>([]);
  const [docs, setDocs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [docType, setDocType] = useState('ID_PROOF');
  const [docName, setDocName] = useState('');
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [docSuccess, setDocSuccess] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [appsRes, intsRes, jobsRes, docsRes] = await Promise.all([
        api.getApplications({ limit: 20 }).catch(() => ({ applications: [] })),
        api.getInterviews().catch(() => []),
        api.getJobs({ status: 'OPEN', limit: 10 }).catch(() => ({ jobs: [] })),
        api.getOnboardingDocuments().catch(() => []),
      ]);
      const appList = Array.isArray(appsRes) ? appsRes : (appsRes as any)?.applications || [];
      const intList = Array.isArray(intsRes) ? intsRes : (intsRes as any)?.interviews || [];
      const jobList = Array.isArray(jobsRes) ? jobsRes : (jobsRes as any)?.jobs || [];
      setApplications(appList);
      setInterviews(intList);
      setOpenJobs(jobList);
      setDocs(Array.isArray(docsRes) ? docsRes : []);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleUploadDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docName.trim()) return;
    try {
      setUploadingDoc(true);
      await api.uploadOnboardingDocument({
        docType,
        fileName: docName.trim(),
      });
      setDocName('');
      setDocSuccess('Onboarding document submitted for HR review.');
      setTimeout(() => setDocSuccess(null), 4000);
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to upload onboarding document');
    } finally {
      setUploadingDoc(false);
    }
  };

  const offerApps = applications.filter((a) => a.status === 'OFFERED' || a.status === 'HIRED');
  const scheduledInts = interviews.filter((i) => i.status === 'SCHEDULED');

  return (
    <ProtectedRoute allowedRoles={['CANDIDATE', 'ADMIN']}>
      <AppShell>
        <div className="space-y-6 pb-12">
          {/* Welcome Banner */}
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-gradient-to-r from-blue-950/50 via-slate-900/80 to-indigo-950/50 p-6 rounded-2xl border border-blue-900/30">
            <div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 uppercase font-semibold">
                Candidate Portal
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-white mt-1">
                Welcome back, {user?.firstName || 'Candidate'}!
              </h1>
              <p className="text-xs text-slate-400 mt-1">
                Explore {openJobs.length} published openings, track {applications.length} active application(s), and manage your onboarding documents.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/candidate/resumes"
                className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition-colors"
              >
                <Upload className="w-3.5 h-3.5" /> Upload Resume
              </Link>
              <Link
                href="/candidate/jobs"
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-semibold shadow-lg shadow-blue-500/20 transition-all"
              >
                <Sparkles className="w-4 h-4" /> Browse Open Jobs
              </Link>
            </div>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Quick Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="glass-panel p-4 rounded-xl border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-slate-400">
                <span>My Applications</span>
                <FileText className="w-4 h-4 text-blue-400" />
              </div>
              <p className="text-2xl font-bold text-white">{applications.length}</p>
              <p className="text-[11px] text-slate-400">Submitted across active roles</p>
            </div>

            <div className="glass-panel p-4 rounded-xl border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-slate-400">
                <span>Published Openings</span>
                <BrainCircuit className="w-4 h-4 text-purple-400" />
              </div>
              <p className="text-2xl font-bold text-white">{openJobs.length}</p>
              <p className="text-[11px] text-purple-300">Open for immediate apply</p>
            </div>

            <div className="glass-panel p-4 rounded-xl border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-slate-400">
                <span>Scheduled Interviews</span>
                <CalendarCheck className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-2xl font-bold text-white">{scheduledInts.length}</p>
              <p className="text-[11px] text-slate-400">{interviews.length} total rounds</p>
            </div>

            <div className="glass-panel p-4 rounded-xl border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-slate-400">
                <span>Offers &amp; Hires</span>
                <CheckCircle2 className="w-4 h-4 text-amber-400" />
              </div>
              <p className="text-2xl font-bold text-white">{offerApps.length}</p>
              <p className="text-[11px] text-amber-300">{docs.length} onboarding doc(s)</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Recent Applications */}
            <div className="lg:col-span-2 glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-blue-400" /> Active Job Applications
                </h2>
                <Link
                  href="/candidate/applications"
                  className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 font-medium"
                >
                  View all <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              {loading ? (
                <p className="text-xs text-slate-400 py-6 text-center">Loading applications...</p>
              ) : applications.length === 0 ? (
                <div className="py-8 text-center border border-dashed border-slate-800 rounded-xl space-y-2">
                  <p className="text-xs text-slate-400">You have not applied to any positions yet.</p>
                  <Link
                    href="/candidate/jobs"
                    className="inline-block text-xs text-blue-400 hover:underline font-medium"
                  >
                    Browse Published Jobs →
                  </Link>
                </div>
              ) : (
                <div className="space-y-3 text-xs">
                  {applications.slice(0, 5).map((app) => (
                    <div
                      key={app.id}
                      className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-semibold text-white">{app.job?.title || 'Job Opening'}</p>
                        <p className="text-slate-400">
                          {app.job?.department || 'Engineering'} • Applied{' '}
                          {new Date(app.appliedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-blue-500/20 text-blue-300 border border-blue-500/30 font-mono text-[10px]">
                        {app.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Onboarding Documents Submission */}
            <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4 text-xs">
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-400" /> Onboarding Documents
              </h2>
              <p className="text-slate-400">
                Submit verification and compliance documents for HR review.
              </p>

              {docSuccess && (
                <div className="p-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                  {docSuccess}
                </div>
              )}

              <form onSubmit={handleUploadDoc} className="space-y-2.5">
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-slate-200"
                >
                  <option value="ID_PROOF">Government ID Proof</option>
                  <option value="TAX_FORM">Tax &amp; Payroll Form</option>
                  <option value="NDA">Signed Confidentiality NDA</option>
                  <option value="EDUCATION_CERT">Education Certificates</option>
                  <option value="BACKGROUND_CHECK">Background Verification</option>
                  <option value="BANK_DETAILS">Direct Deposit Form</option>
                </select>
                <input
                  type="text"
                  required
                  value={docName}
                  onChange={(e) => setDocName(e.target.value)}
                  placeholder="Document filename (e.g. passport_id.pdf)"
                  className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-slate-200 placeholder:text-slate-500"
                />
                <button
                  type="submit"
                  disabled={uploadingDoc}
                  className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold transition-colors disabled:opacity-60"
                >
                  {uploadingDoc ? 'Submitting...' : 'Submit Document'}
                </button>
              </form>

              {docs.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-800 max-h-40 overflow-y-auto">
                  {docs.map((d) => (
                    <div
                      key={d.id}
                      className="p-2 rounded-lg bg-slate-950/60 border border-slate-800 flex items-center justify-between"
                    >
                      <span className="truncate text-slate-200">{d.fileName}</span>
                      <span className="text-[10px] font-mono text-amber-300 shrink-0 ml-2">
                        {d.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}

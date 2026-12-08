'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  CalendarCheck,
  Plus,
  Video,
  Clock,
  UserCheck,
  CheckCircle2,
  Star,
  X,
  Sparkles,
  DollarSign,
  Mail,
  Calendar,
  Download,
  ExternalLink,
  ChevronDown,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Interview, Application, InterviewStatus, WebCalendarLinks, EmailTemplateType } from '@/types';
import InterviewPlaybookModal from '@/components/InterviewPlaybookModal';
import OfferGeneratorModal from '@/components/OfferGeneratorModal';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import CandidateCommunicationModal from '@/components/CandidateCommunicationModal';

export default function InterviewsPage() {
  return (
    <ProtectedRoute allowedRoles={['HR', 'RECRUITER', 'HIRING_MANAGER', 'INTERVIEWER', 'ADMIN']}>
      <AppShell>
        <Suspense
          fallback={
            <div className="py-16 text-center text-xs text-[var(--text-muted)]">
              Loading Interviews Console...
            </div>
          }
        >
          <InterviewsPageContent />
        </Suspense>
      </AppShell>
    </ProtectedRoute>
  );
}

function InterviewsPageContent() {
  const { user } = useAuth();
  const isInterviewer = user?.role === 'INTERVIEWER';
  const router = useRouter();
  const searchParams = useSearchParams();
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [availableInterviewers, setAvailableInterviewers] = useState<
    Array<{
      id: string;
      firstName: string;
      lastName: string;
      email: string;
      role: string;
      company?: string | null;
    }>
  >([]);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [selectedInterviewForFeedback, setSelectedInterviewForFeedback] = useState<Interview | null>(null);
  const [playbookTarget, setPlaybookTarget] = useState<{
    candidateId: string;
    candidateName?: string;
    jobId?: string;
    applicationId?: string;
    interviewId?: string;
  } | null>(null);
  const [offerTarget, setOfferTarget] = useState<{
    candidateId: string;
    candidateName?: string;
    jobId?: string;
    applicationId?: string;
  } | null>(null);
  const [communicationTarget, setCommunicationTarget] = useState<{
    candidateId: string;
    candidateName?: string;
    candidateEmail?: string;
    jobId?: string;
    jobTitle?: string;
    applicationId?: string;
    interviewId?: string;
    initialTemplate?: EmailTemplateType;
  } | null>(null);
  const [calendarMenuOpenId, setCalendarMenuOpenId] = useState<string | null>(null);
  const [calendarLinksCache, setCalendarLinksCache] = useState<Record<string, WebCalendarLinks>>({});
  const [calendarLoadingId, setCalendarLoadingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // New Interview Form
  const [formData, setFormData] = useState({
    applicationId: '',
    interviewerId: '',
    type: 'TECHNICAL',
    scheduledDate: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
    duration: 45,
    meetingLink: '',
    location: 'Google Meet',
    notes: '',
    notifyCandidate: true,
    notifyInterviewer: true,
  });

  // Feedback Form
  const [feedbackScore, setFeedbackScore] = useState(8);
  const [technicalScore, setTechnicalScore] = useState(8);
  const [communicationScore, setCommunicationScore] = useState(8);
  const [problemSolvingScore, setProblemSolvingScore] = useState(8);
  const [recommendation, setRecommendation] = useState<'STRONG_HIRE' | 'HIRE' | 'HOLD' | 'NO_HIRE'>('HIRE');
  const [feedbackNotes, setFeedbackNotes] = useState('Strong domain knowledge and clean architectural explanation.');

  useEffect(() => {
    const action = searchParams.get('action');
    const st = searchParams.get('status')?.toUpperCase();
    const appIdParam = searchParams.get('applicationId');

    if (action === 'schedule') {
      setShowScheduleModal(true);
    }
    if (st && ['ALL', 'SCHEDULED', 'COMPLETED', 'CANCELLED', 'RESCHEDULED'].includes(st)) {
      setStatusFilter(st);
    }
    if (appIdParam) {
      setFormData((prev) => ({ ...prev, applicationId: appIdParam }));
    }
  }, [searchParams]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [interviewsData, applicationsData, interviewersData] = await Promise.all([
        api.getInterviews(),
        api.getApplications({ limit: 100 }),
        api.getAvailableInterviewers().catch(() => []),
      ]);

      const interviewList = Array.isArray(interviewsData)
        ? interviewsData
        : (interviewsData as any)?.interviews || [];

      const appList = Array.isArray(applicationsData)
        ? applicationsData
        : (applicationsData as any)?.applications || [];

      const interviewerList = Array.isArray(interviewersData) ? interviewersData : [];

      setInterviews(interviewList);
      setApplications(appList);
      setAvailableInterviewers(interviewerList);

      const requestedAppId = searchParams.get('applicationId');
      const preferredInterviewer =
        interviewerList.find((u) => u.role === 'INTERVIEWER') || interviewerList[0];

      setFormData((prev) => ({
        ...prev,
        applicationId:
          requestedAppId && appList.some((a: Application) => a.id === requestedAppId)
            ? requestedAppId
            : prev.applicationId || appList[0]?.id || '',
        interviewerId: prev.interviewerId || preferredInterviewer?.id || '',
      }));
    } catch (err: any) {
      console.error('Failed to load interviews:', err);
    } finally {
      setLoading(false);
    }
  };

  const closeScheduleModal = () => {
    setShowScheduleModal(false);
    setScheduleError(null);
    if (searchParams.get('action') === 'schedule') {
      router.replace('/interviews', { scroll: false });
    }
  };

  const handleScheduleInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setScheduleError(null);

    if (!formData.applicationId) {
      setScheduleError('Please select a candidate application.');
      return;
    }

    if (availableInterviewers.length > 0 && !formData.interviewerId) {
      setScheduleError('Please select an interviewer account to assign.');
      return;
    }

    try {
      setSubmitting(true);
      const created = await api.createInterview({
        applicationId: formData.applicationId,
        interviewerId: formData.interviewerId || undefined,
        type: formData.type,
        scheduledDate: new Date(formData.scheduledDate).toISOString(),
        duration: Number(formData.duration),
        meetingLink: formData.meetingLink.trim() || undefined,
        notifyCandidate: formData.notifyCandidate,
        notifyInterviewer: formData.notifyInterviewer,
      });

      setInterviews([created, ...interviews]);
      closeScheduleModal();
      setFeedbackMsg({
        type: 'success',
        text: formData.notifyCandidate
          ? 'Interview scheduled and calendar invite sent to candidate & assigned interviewer!'
          : 'Interview session scheduled and assigned successfully!',
      });
      setTimeout(() => setFeedbackMsg(null), 5000);
    } catch (err: any) {
      setScheduleError(err.message || 'Failed to schedule interview');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInterviewForFeedback) return;

    try {
      setSubmitting(true);
      const updated = await api.submitInterviewFeedback(selectedInterviewForFeedback.id, {
        feedbackScore: Number(feedbackScore),
        technicalScore: Number(technicalScore),
        communicationScore: Number(communicationScore),
        problemSolvingScore: Number(problemSolvingScore),
        recommendation,
        feedbackNotes,
      });

      setInterviews(interviews.map((i) => (i.id === updated.id ? updated : i)));
      setSelectedInterviewForFeedback(null);
      setFeedbackMsg({ type: 'success', text: 'Interview evaluation & score successfully recorded!' });
      setTimeout(() => setFeedbackMsg(null), 4000);
    } catch (err: any) {
      alert(err.message || 'Failed to record feedback');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusUpdate = async (id: string, newStatus: InterviewStatus) => {
    try {
      const updated = await api.updateInterview(id, { status: newStatus });
      setInterviews(interviews.map((i) => (i.id === updated.id ? updated : i)));
    } catch (err: any) {
      alert('Failed to update status: ' + err.message);
    }
  };

  const toggleCalendarMenu = async (interviewId: string) => {
    if (calendarMenuOpenId === interviewId) {
      setCalendarMenuOpenId(null);
      return;
    }
    setCalendarMenuOpenId(interviewId);
    if (!calendarLinksCache[interviewId]) {
      try {
        setCalendarLoadingId(interviewId);
        const links = await api.getCalendarLinks(interviewId);
        setCalendarLinksCache((prev) => ({ ...prev, [interviewId]: links }));
      } catch (err) {
        console.error('Failed to load calendar links', err);
      } finally {
        setCalendarLoadingId(null);
      }
    }
  };

  const filteredInterviews = interviews.filter((i) => {
    if (statusFilter === 'ALL') return true;
    return i.status === statusFilter;
  });

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] flex items-center gap-2.5">
            <CalendarCheck className="w-6 h-6 text-emerald-400" />
            Interview Lifecycle & Evaluations
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Coordinate interview rounds, conduct video screens, generate calendar invitations, and capture feedback scores.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowScheduleModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-[var(--text-primary)] text-xs font-medium shadow-md shadow-emerald-500/20 transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            Schedule Interview
          </button>
        </div>
      </div>

      {feedbackMsg && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
            feedbackMsg.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
              : 'bg-red-500/10 border-red-500/30 text-red-400'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedbackMsg.text}</span>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
        {['ALL', 'SCHEDULED', 'COMPLETED', 'CANCELLED'].map((tab) => (
          <button
            key={tab}
            onClick={() => setStatusFilter(tab)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              statusFilter === tab
                ? 'bg-[var(--bg-surface-elevated)] text-emerald-400 border border-emerald-500/30 shadow-sm'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {tab} (
            {tab === 'ALL'
              ? interviews.length
              : interviews.filter((i) => i.status === tab).length}
            )
          </button>
        ))}
      </div>

      {/* Interviews List */}
      {loading ? (
        <div className="flex flex-col items-center justify-center min-h-[40vh] gap-3">
          <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs text-[var(--text-muted)]">Loading interview rounds...</p>
        </div>
      ) : filteredInterviews.length === 0 ? (
        <div className="glass-panel p-12 rounded-2xl border border-[var(--border-subtle)] text-center flex flex-col items-center justify-center">
          <CalendarCheck className="w-12 h-12 text-[var(--text-muted)] mb-3" />
          <h3 className="text-base font-semibold text-[var(--text-primary)]">No interviews found</h3>
          <p className="text-xs text-[var(--text-muted)] mt-1 max-w-sm">
            Schedule an interview for screened applicants to coordinate evaluation panels and record scorecards.
          </p>
          <button
            onClick={() => setShowScheduleModal(true)}
            className="mt-4 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition-colors"
          >
            Schedule First Interview
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredInterviews.map((interview) => (
            <div
              key={interview.id}
              className="glass-card p-5 rounded-2xl border border-[var(--border-subtle)] hover:border-[var(--border-subtle)] transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-5"
            >
              <div className="space-y-2 flex-1">
                <div className="flex items-center gap-3">
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">
                    {interview.candidate?.firstName} {interview.candidate?.lastName}
                  </h3>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30 font-medium">
                    {interview.type}
                  </span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                      interview.status === 'COMPLETED'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : interview.status === 'SCHEDULED'
                        ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                        : 'bg-slate-700/50 text-[var(--text-muted)]'
                    }`}
                  >
                    {interview.status}
                  </span>
                </div>

                <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span>
                    Position: <strong className="text-[var(--text-primary)]">{interview.application?.job?.title || 'Target Role'}</strong>
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    {new Date(interview.scheduledDate).toLocaleDateString()} at{' '}
                    {new Date(interview.scheduledDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} (
                    {interview.duration} mins)
                  </span>
                  {interview.interviewer && (
                    <>
                      <span>•</span>
                      <span className="flex items-center gap-1 text-[var(--text-secondary)]">
                        <UserCheck className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        Interviewer: {interview.interviewer.firstName} {interview.interviewer.lastName}
                      </span>
                    </>
                  )}
                </div>

                {interview.notes && (
                  <p className="text-xs text-[var(--text-muted)] bg-slate-950/40 p-2.5 rounded-xl border border-[var(--border-subtle)] max-w-2xl">
                    <strong className="text-[var(--text-secondary)]">Agenda / Focus:</strong> {interview.notes}
                  </p>
                )}

                {interview.feedbackNotes && (
                  <div className="text-xs bg-emerald-950/20 border border-emerald-900/40 p-3 rounded-xl max-w-2xl space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-emerald-400 flex items-center gap-1.5">
                        <Star className="w-3.5 h-3.5 fill-emerald-400 text-emerald-400" />
                        Panel Evaluation Score: {interview.feedbackScore !== undefined ? `${interview.feedbackScore}/10` : 'Evaluated'}
                      </span>
                    </div>
                    <p className="text-[var(--text-secondary)]">{interview.feedbackNotes}</p>
                  </div>
                )}
              </div>

              {/* Action Toolbar */}
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {interview.candidateId && (
                  <>
                    <button
                      onClick={() => {
                        setCommunicationTarget({
                          candidateId: interview.candidateId,
                          candidateName: interview.candidate
                            ? `${interview.candidate.firstName} ${interview.candidate.lastName}`
                            : undefined,
                          candidateEmail: interview.candidate?.email,
                          jobId: interview.application?.job?.id,
                          jobTitle: interview.application?.job?.title,
                          applicationId: interview.applicationId,
                          interviewId: interview.id,
                          initialTemplate: 'INTERVIEW_INVITATION',
                        });
                      }}
                      className="px-3 py-1.5 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-300 text-xs font-semibold flex items-center gap-1.5 transition-all"
                      title="Compose custom candidate interview invitation"
                    >
                      <Mail className="w-3.5 h-3.5 text-blue-400" />
                      Email Invite
                    </button>

                    {/* 1-Click Calendar Dropdown */}
                    <div className="relative">
                      <button
                        onClick={() => toggleCalendarMenu(interview.id)}
                        className="px-3 py-1.5 rounded-xl bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] text-xs font-medium flex items-center gap-1.5 transition-all"
                        title="Add to Google Calendar, Outlook, or download .ics"
                      >
                        <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Calendar</span>
                        <ChevronDown className="w-3 h-3 text-[var(--text-muted)]" />
                      </button>

                      {calendarMenuOpenId === interview.id && (
                        <div className="absolute right-0 mt-1.5 w-52 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl shadow-2xl p-1.5 z-30 text-xs space-y-0.5">
                          {calendarLoadingId === interview.id ? (
                            <div className="p-3 text-center text-[var(--text-muted)] flex items-center justify-center gap-2">
                              <div className="w-3.5 h-3.5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                              <span>Generating links...</span>
                            </div>
                          ) : (
                            <>
                              {calendarLinksCache[interview.id]?.google && (
                                <a
                                  href={calendarLinksCache[interview.id].google}
                                  target="_blank"
                                  rel="noreferrer"
                                  onClick={() => setCalendarMenuOpenId(null)}
                                  className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] transition-colors"
                                >
                                  <ExternalLink className="w-3.5 h-3.5 text-blue-400" />
                                  <span>Google Calendar</span>
                                </a>
                              )}
                              {calendarLinksCache[interview.id]?.outlook && (
                                <a
                                  href={calendarLinksCache[interview.id].outlook}
                                  target="_blank"
                                  rel="noreferrer"
                                  onClick={() => setCalendarMenuOpenId(null)}
                                  className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] transition-colors"
                                >
                                  <ExternalLink className="w-3.5 h-3.5 text-sky-400" />
                                  <span>Outlook Web</span>
                                </a>
                              )}
                              {calendarLinksCache[interview.id]?.yahoo && (
                                <a
                                  href={calendarLinksCache[interview.id].yahoo}
                                  target="_blank"
                                  rel="noreferrer"
                                  onClick={() => setCalendarMenuOpenId(null)}
                                  className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] transition-colors"
                                >
                                  <ExternalLink className="w-3.5 h-3.5 text-purple-400" />
                                  <span>Yahoo Calendar</span>
                                </a>
                              )}
                              <a
                                href={`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'}/communications/calendar/${interview.id}/ics`}
                                download={`interview-${interview.id}.ics`}
                                onClick={() => setCalendarMenuOpenId(null)}
                                className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-emerald-500/20 text-emerald-300 font-medium transition-colors border-t border-[var(--border-subtle)] mt-1 pt-2"
                              >
                                <Download className="w-3.5 h-3.5 text-emerald-400" />
                                <span>Download .ics file</span>
                              </a>
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    <button
                      onClick={() => {
                        setPlaybookTarget({
                          candidateId: interview.candidateId,
                          candidateName: interview.candidate
                            ? `${interview.candidate.firstName} ${interview.candidate.lastName}`
                            : undefined,
                          jobId: interview.application?.job?.id,
                          applicationId: interview.applicationId,
                          interviewId: interview.id,
                        });
                      }}
                      className="px-3 py-1.5 rounded-xl bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 text-purple-200 text-xs font-semibold flex items-center gap-1.5 transition-all"
                      title="Generate personalized AI questions, gap probes & scoring rubric"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                      Playbook
                    </button>
                    {typeof interview.feedbackScore === 'number' && !isInterviewer && (
                      <button
                        onClick={() => {
                          setOfferTarget({
                            candidateId: interview.candidateId,
                            candidateName: interview.candidate
                              ? `${interview.candidate.firstName} ${interview.candidate.lastName}`
                              : undefined,
                            jobId: interview.application?.job?.id,
                            applicationId: interview.applicationId,
                          });
                        }}
                        className="px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-200 text-xs font-semibold flex items-center gap-1.5 transition-all"
                        title="Benchmark market compensation and generate tailored offer letter"
                      >
                        <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                        Offer · {interview.feedbackScore}/10
                      </button>
                    )}
                  </>
                )}

                {interview.meetingLink && (
                  <a
                    href={interview.meetingLink}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-300 text-xs font-medium flex items-center gap-1.5 transition-colors"
                  >
                    <Video className="w-3.5 h-3.5 text-blue-400" />
                    Join Room
                  </a>
                )}

                {interview.status === 'SCHEDULED' && (
                  <>
                    {isInterviewer ? (
                      <button
                        onClick={() => {
                          setSelectedInterviewForFeedback(interview);
                          setFeedbackScore(interview.feedbackScore ?? 8);
                          setFeedbackNotes(interview.feedbackNotes || '');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-medium flex items-center gap-1.5 transition-colors"
                      >
                        <Star className="w-3.5 h-3.5 text-emerald-400" />
                        Score
                      </button>
                    ) : (
                      <span
                        className="px-2.5 py-1 rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]"
                        title="Only the assigned Interviewer can submit evaluation scores"
                      >
                        Awaiting Interviewer score
                      </span>
                    )}
                    {!isInterviewer && (
                      <button
                        onClick={() => handleStatusUpdate(interview.id, 'CANCELLED')}
                        className="p-1.5 rounded-xl bg-[var(--bg-surface-elevated)] hover:bg-red-500/20 hover:text-red-300 text-[var(--text-muted)] border border-[var(--border-subtle)] transition-colors"
                        title="Cancel Interview"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Schedule Interview Modal */}
      {showScheduleModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={closeScheduleModal}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[88vh] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={closeScheduleModal}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Back
                </button>
                <h2 className="text-base font-semibold text-[var(--text-primary)] flex items-center gap-2 truncate">
                  <CalendarCheck className="w-4 h-4 text-[var(--success-text)] shrink-0" strokeWidth={1.5} />
                  Schedule interview round
                </h2>
              </div>
              <button
                onClick={closeScheduleModal}
                aria-label="Close schedule modal"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors shrink-0"
              >
                <X className="w-5 h-5" strokeWidth={1.5} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
            <p className="text-xs text-[var(--text-muted)] mb-4">
              Select candidate application, panel format, date/time, and video conference link.
            </p>

            <form onSubmit={handleScheduleInterview} className="space-y-4">
              {scheduleError && (
                <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/35 text-red-300 text-xs">
                  {scheduleError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Candidate Application *</label>
                <select
                  value={formData.applicationId}
                  onChange={(e) => setFormData({ ...formData, applicationId: e.target.value })}
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-emerald-500"
                >
                  {applications.map((app) => {
                    const preLabel =
                      app.preInterviewScore !== null && app.preInterviewScore !== undefined
                        ? app.preInterviewEligible
                          ? `Pre-Test: ${app.preInterviewScore}% · Eligible`
                          : `Pre-Test: ${app.preInterviewScore}% · Below 60%`
                        : 'Pre-Test: Pending';
                    return (
                      <option key={app.id} value={app.id}>
                        {app.candidate?.firstName} {app.candidate?.lastName} - {app.job?.title} ({preLabel})
                      </option>
                    );
                  })}
                </select>
                {(() => {
                  const chosen = applications.find((a) => a.id === formData.applicationId);
                  if (!chosen || chosen.preInterviewEligible) return null;
                  return (
                    <p className="mt-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/35 text-amber-200 text-[11px]">
                      {chosen.preInterviewScore !== null && chosen.preInterviewScore !== undefined
                        ? `Blocked: This candidate scored ${chosen.preInterviewScore}% on the Pre-Interview Skill Assessment (minimum 60% required to schedule an interview).`
                        : 'Blocked: This candidate has not completed their Pre-Interview Skill Assessment yet.'}
                    </p>
                  );
                })()}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Round Type</label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                    className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-emerald-500"
                  >
                    <option value="PHONE_SCREEN">Phone Screen</option>
                    <option value="TECHNICAL">Technical</option>
                    <option value="HR">HR</option>
                    <option value="BEHAVIORAL">Behavioral</option>
                    <option value="FINAL">Final</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Duration (Minutes)</label>
                  <select
                    value={formData.duration}
                    onChange={(e) => setFormData({ ...formData, duration: Number(e.target.value) })}
                    className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-emerald-500"
                  >
                    <option value={30}>30 Minutes</option>
                    <option value={45}>45 Minutes</option>
                    <option value={60}>60 Minutes</option>
                    <option value={90}>90 Minutes</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Scheduled Date & Time *</label>
                <input
                  type="datetime-local"
                  required
                  value={formData.scheduledDate}
                  onChange={(e) => setFormData({ ...formData, scheduledDate: e.target.value })}
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Video Meeting Link (URL)</label>
                <input
                  type="url"
                  value={formData.meetingLink}
                  onChange={(e) => setFormData({ ...formData, meetingLink: e.target.value })}
                  placeholder="https://meet.google.com/..."
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Assign Interviewer *
                </label>
                {availableInterviewers.length > 0 ? (
                  <select
                    required
                    value={formData.interviewerId}
                    onChange={(e) => setFormData({ ...formData, interviewerId: e.target.value })}
                    className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-emerald-500"
                  >
                    <option value="">Select an interviewer account...</option>
                    {availableInterviewers.some((u) => u.role === 'INTERVIEWER') && (
                      <optgroup label="Interviewer Accounts">
                        {availableInterviewers
                          .filter((u) => u.role === 'INTERVIEWER')
                          .map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.firstName} {u.lastName} ({u.email})
                            </option>
                          ))}
                      </optgroup>
                    )}
                    {availableInterviewers.some((u) => u.role !== 'INTERVIEWER') && (
                      <optgroup label="Hiring Managers & Panel Staff">
                        {availableInterviewers
                          .filter((u) => u.role !== 'INTERVIEWER')
                          .map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.firstName} {u.lastName} — {u.role} ({u.email})
                            </option>
                          ))}
                      </optgroup>
                    )}
                  </select>
                ) : (
                  <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
                    No active interviewer accounts found. Create or approve an Interviewer account to assign specific panelists.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Focus Areas & Notes</label>
                <textarea
                  rows={2}
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Optional technical focus areas, rubric notes, or panel instructions..."
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg p-2.5 text-xs text-[var(--text-primary)] placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Automatic Email & Calendar Dispatch Toggles */}
              <div className="bg-[var(--bg-input)] p-3 rounded-xl border border-[var(--border-subtle)] space-y-2">
                <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.notifyCandidate}
                    onChange={(e) => setFormData({ ...formData, notifyCandidate: e.target.checked })}
                    className="w-4 h-4 rounded text-emerald-500 bg-[var(--bg-surface)] border-[var(--border-subtle)] focus:ring-emerald-500 focus:ring-offset-slate-900"
                  />
                  <span>Email invitation & RFC 5545 .ics calendar invite to candidate</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.notifyInterviewer}
                    onChange={(e) => setFormData({ ...formData, notifyInterviewer: e.target.checked })}
                    className="w-4 h-4 rounded text-emerald-500 bg-[var(--bg-surface)] border-[var(--border-subtle)] focus:ring-emerald-500 focus:ring-offset-slate-900"
                  />
                  <span>CC interviewer & send calendar invitation file</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={closeScheduleModal}
                  className="px-4 py-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] text-xs font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    submitting ||
                    !applications.find((a) => a.id === formData.applicationId)?.preInterviewEligible
                  }
                  className="px-4 py-2 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white text-xs font-medium transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {submitting ? 'Scheduling...' : 'Confirm & schedule'}
                </button>
              </div>
            </form>
            </div>
          </div>
        </div>
      )}

      {/* Score & Feedback Modal (Interviewer Only) */}
      {selectedInterviewForFeedback && isInterviewer && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedInterviewForFeedback(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[88vh] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setSelectedInterviewForFeedback(null)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Back
                </button>
                <h2 className="text-base font-semibold text-[var(--text-primary)] flex items-center gap-2 truncate">
                  <Star className="w-4 h-4 text-[var(--accent-text)] shrink-0" strokeWidth={1.5} />
                  Interview evaluation
                </h2>
              </div>
              <button
                onClick={() => setSelectedInterviewForFeedback(null)}
                aria-label="Close evaluation modal"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors shrink-0"
              >
                <X className="w-5 h-5" strokeWidth={1.5} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
            <p className="text-xs text-[var(--text-muted)] mb-4">
              Candidate: <strong className="text-[var(--text-primary)]">{selectedInterviewForFeedback.candidate?.firstName} {selectedInterviewForFeedback.candidate?.lastName}</strong> ({selectedInterviewForFeedback.type})
            </p>

            <form onSubmit={handleSaveFeedback} className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="flex justify-between text-[var(--text-secondary)] mb-1">
                    <span>Technical (1-10)</span>
                    <strong className="text-blue-300">{technicalScore}</strong>
                  </label>
                  <input
                    type="range"
                    min="1"
                    max="10"
                    step="0.5"
                    value={technicalScore}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setTechnicalScore(val);
                      setFeedbackScore(Number(((val + communicationScore + problemSolvingScore) / 3).toFixed(1)));
                    }}
                    className="w-full h-1.5 bg-[var(--bg-input)] rounded-lg accent-blue-500"
                  />
                </div>
                <div>
                  <label className="flex justify-between text-[var(--text-secondary)] mb-1">
                    <span>Communication (1-10)</span>
                    <strong className="text-indigo-300">{communicationScore}</strong>
                  </label>
                  <input
                    type="range"
                    min="1"
                    max="10"
                    step="0.5"
                    value={communicationScore}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setCommunicationScore(val);
                      setFeedbackScore(Number(((technicalScore + val + problemSolvingScore) / 3).toFixed(1)));
                    }}
                    className="w-full h-1.5 bg-[var(--bg-input)] rounded-lg accent-indigo-500"
                  />
                </div>
                <div>
                  <label className="flex justify-between text-[var(--text-secondary)] mb-1">
                    <span>Problem Solving (1-10)</span>
                    <strong className="text-purple-300">{problemSolvingScore}</strong>
                  </label>
                  <input
                    type="range"
                    min="1"
                    max="10"
                    step="0.5"
                    value={problemSolvingScore}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setProblemSolvingScore(val);
                      setFeedbackScore(Number(((technicalScore + communicationScore + val) / 3).toFixed(1)));
                    }}
                    className="w-full h-1.5 bg-[var(--bg-input)] rounded-lg accent-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-[var(--text-secondary)] mb-1">Recommendation</label>
                  <select
                    value={recommendation}
                    onChange={(e) => setRecommendation(e.target.value as any)}
                    className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                  >
                    <option value="STRONG_HIRE">Strong Hire</option>
                    <option value="HIRE">Hire</option>
                    <option value="HOLD">Hold / Further Review</option>
                    <option value="NO_HIRE">No Hire</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)] mb-1">
                  <span>Overall Evaluation Score (1-10):</span>
                  <span className="text-emerald-400 font-bold font-mono text-sm">{feedbackScore} / 10</span>
                </label>
                <input
                  type="range"
                  min="1"
                  max="10"
                  step="0.5"
                  value={feedbackScore}
                  onChange={(e) => setFeedbackScore(Number(e.target.value))}
                  className="w-full h-2 bg-[var(--bg-input)] rounded-lg appearance-none cursor-pointer accent-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Qualitative Feedback & Notes</label>
                <textarea
                  rows={4}
                  required
                  value={feedbackNotes}
                  onChange={(e) => setFeedbackNotes(e.target.value)}
                  placeholder="Summarize candidate technical competency, architecture choices, communication, and team fit..."
                  className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg p-2.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setSelectedInterviewForFeedback(null)}
                  className="px-4 py-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] text-xs font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white text-xs font-medium transition-colors"
                >
                  {submitting ? 'Saving...' : 'Submit evaluation'}
                </button>
              </div>
            </form>
            </div>
          </div>
        </div>
      )}

      {/* Candidate Communication Modal */}
      {communicationTarget && (
        <CandidateCommunicationModal
          isOpen={!!communicationTarget}
          onClose={() => setCommunicationTarget(null)}
          candidate={{
            id: communicationTarget.candidateId,
            name: communicationTarget.candidateName,
            email: communicationTarget.candidateEmail || '',
            role: communicationTarget.jobTitle,
          }}
          job={{
            id: communicationTarget.jobId,
            title: communicationTarget.jobTitle,
          }}
          applicationId={communicationTarget.applicationId}
          interviewId={communicationTarget.interviewId}
          initialTemplate={communicationTarget.initialTemplate}
          onDispatched={() => {
            setFeedbackMsg({
              type: 'success',
              text: 'Candidate email communication dispatched successfully!',
            });
            setTimeout(() => setFeedbackMsg(null), 5000);
          }}
        />
      )}

      {/* AI Interview Playbook Modal */}
      {playbookTarget && (
        <InterviewPlaybookModal
          isOpen={!!playbookTarget}
          onClose={() => setPlaybookTarget(null)}
          candidateId={playbookTarget.candidateId}
          candidateName={playbookTarget.candidateName}
          initialJobId={playbookTarget.jobId}
          applicationId={playbookTarget.applicationId}
          interviewId={playbookTarget.interviewId}
          onFeedbackSubmitted={() => {
            loadData();
            setFeedbackMsg({
              type: 'success',
              text: 'Interview evaluation score and rubric notes submitted successfully!',
            });
            setTimeout(() => setFeedbackMsg(null), 5000);
          }}
        />
      )}

      {/* Offer Generator & Benchmark Modal */}
      {offerTarget && (
        <OfferGeneratorModal
          isOpen={!!offerTarget}
          onClose={() => setOfferTarget(null)}
          candidateId={offerTarget.candidateId}
          candidateName={offerTarget.candidateName}
          initialJobId={offerTarget.jobId}
          applicationId={offerTarget.applicationId}
          onOfferExtended={() => {
            loadData();
            setFeedbackMsg({
              type: 'success',
              text: 'Offer package extended and candidate pipeline stage updated to OFFERED!',
            });
            setTimeout(() => setFeedbackMsg(null), 6000);
          }}
        />
      )}
    </div>
  );
}

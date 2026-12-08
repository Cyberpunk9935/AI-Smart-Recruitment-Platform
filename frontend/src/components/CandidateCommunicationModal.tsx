'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  X,
  Mail,
  Send,
  Sparkles,
  Calendar,
  Clock,
  Video,
  FileText,
  User,
  Building2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Copy,
  Check,
  Eye,
  Code2,
  Smartphone,
  Monitor,
  ExternalLink,
  Download,
  Plus,
  Trash2,
  History,
  ShieldCheck,
  Layers,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { api } from '@/lib/api';
import {
  Candidate,
  Job,
  Application,
  EmailTemplateType,
  EmailDispatchPayload,
  EmailPreviewResponse,
  WebCalendarLinks,
  CommunicationAuditRecord,
  EmailTemplateMetadata,
} from '@/types';

interface CandidateCommunicationModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidate: {
    id: string;
    name?: string;
    firstName?: string;
    lastName?: string;
    email: string;
    role?: string;
  };
  job?: {
    id?: string;
    title?: string;
    department?: string;
    level?: string;
  };
  applicationId?: string;
  interviewId?: string;
  initialTemplate?: EmailTemplateType;
  initialContext?: Record<string, any>;
  onDispatched?: (record?: CommunicationAuditRecord) => void;
}

const TEMPLATE_OPTIONS: {
  id: EmailTemplateType;
  label: string;
  icon: any;
  color: string;
  description: string;
}[] = [
  {
    id: 'INTERVIEW_INVITATION',
    label: 'Interview Invite',
    icon: Calendar,
    color: 'from-blue-500 to-indigo-600',
    description: 'Formal interview invitation with video link and calendar invite (.ics)',
  },
  {
    id: 'OFFER_LETTER',
    label: 'Offer Letter',
    icon: FileText,
    color: 'from-emerald-500 to-teal-600',
    description: 'Executive offer dispatch with compensation highlights & deadline',
  },
  {
    id: 'APPLICATION_RECEIVED',
    label: 'App Received',
    icon: CheckCircle2,
    color: 'from-amber-600 to-amber-700',
    description: 'Instant confirmation acknowledging application receipt',
  },
  {
    id: 'STAGE_ADVANCEMENT',
    label: 'Stage Advance',
    icon: Sparkles,
    color: 'from-amber-500 to-orange-600',
    description: 'Notify candidate of advancement to next hiring pipeline stage',
  },
  {
    id: 'REJECTION',
    label: 'Decision Notice',
    icon: AlertCircle,
    color: 'from-rose-500 to-red-600',
    description: 'Empathetic, respectful disposition notice with optional feedback',
  },
  {
    id: 'CUSTOM',
    label: 'Custom Message',
    icon: Mail,
    color: 'from-gray-600 to-slate-700',
    description: 'Ad-hoc direct communication with customized rich text',
  },
];

export default function CandidateCommunicationModal({
  isOpen,
  onClose,
  candidate,
  job,
  applicationId,
  interviewId,
  initialTemplate = 'INTERVIEW_INVITATION',
  initialContext = {},
  onDispatched,
}: CandidateCommunicationModalProps) {
  const [template, setTemplate] = useState<EmailTemplateType>(initialTemplate);
  const [toEmail, setToEmail] = useState<string>(candidate.email || '');
  const [ccEmail, setCcEmail] = useState<string>('');
  const [showCc, setShowCc] = useState<boolean>(false);
  const [subject, setSubject] = useState<string>('');
  const [customBody, setCustomBody] = useState<string>('');

  // Specific Context Fields
  const [meetingLink, setMeetingLink] = useState<string>(
    initialContext.meetingLink || 'https://meet.smart-recruitment.ai/int-' + Math.random().toString(36).substring(7)
  );
  const [interviewDate, setInterviewDate] = useState<string>(
    initialContext.interviewDate || 'Thursday, October 15, 2026'
  );
  const [interviewTime, setInterviewTime] = useState<string>(
    initialContext.interviewTime || '02:00 PM EST'
  );
  const [duration, setDuration] = useState<string>(initialContext.duration || '45 minutes');
  const [interviewerName, setInterviewerName] = useState<string>(
    initialContext.interviewerName || 'Alex Carter'
  );
  const [interviewerRole, setInterviewerRole] = useState<string>(
    initialContext.interviewerRole || 'Senior Hiring Lead'
  );
  const [stageName, setStageName] = useState<string>(
    initialContext.stageName || 'Technical Architecture Evaluation'
  );
  const [startDate, setStartDate] = useState<string>(
    initialContext.startDate || 'November 16, 2026'
  );
  const [expirationDate, setExpirationDate] = useState<string>(
    initialContext.expirationDate || 'October 25, 2026'
  );
  const [baseSalary, setBaseSalary] = useState<string>(
    initialContext.baseSalary || '$185,000 USD'
  );
  const [bonusPercentage, setBonusPercentage] = useState<string>(
    initialContext.bonusPercentage || '15%'
  );
  const [equityUnits, setEquityUnits] = useState<string>(
    initialContext.equityUnits || '12,000 RSUs ($120,000 est. 4-yr value)'
  );
  const [rejectionFeedback, setRejectionFeedback] = useState<string>(
    initialContext.rejectionFeedback || 'Strong communication, but prioritizing candidates with more production Go/Kubernetes experience.'
  );
  const [includeCalendarInvite, setIncludeCalendarInvite] = useState<boolean>(true);

  // Studio Preview States
  const [previewTab, setPreviewTab] = useState<'HTML' | 'TEXT' | 'CALENDAR' | 'AUDIT'>('HTML');
  const [viewportMode, setViewportMode] = useState<'DESKTOP' | 'MOBILE'>('DESKTOP');
  const [previewLoading, setPreviewLoading] = useState<boolean>(false);
  const [previewData, setPreviewData] = useState<EmailPreviewResponse | null>(null);
  const [dispatchLoading, setDispatchLoading] = useState<boolean>(false);
  const [dispatchSuccess, setDispatchSuccess] = useState<boolean>(false);
  const [dispatchMessage, setDispatchMessage] = useState<string>('');
  const [copiedSubject, setCopiedSubject] = useState<boolean>(false);
  const [auditHistory, setAuditHistory] = useState<CommunicationAuditRecord[]>([]);
  const [auditLoading, setAuditLoading] = useState<boolean>(false);

  // Derived candidate display values
  const candidateFullName =
    candidate.name ||
    (candidate.firstName && candidate.lastName
      ? `${candidate.firstName} ${candidate.lastName}`
      : candidate.firstName || candidate.email.split('@')[0]);

  const candidateFirstName =
    candidate.firstName || candidateFullName.split(' ')[0] || 'Candidate';

  // Construct dynamic context payload
  const currentContext = useMemo(() => {
    return {
      candidateName: candidateFullName,
      firstName: candidateFirstName,
      jobTitle: job?.title || 'Senior Software Engineer',
      jobLevel: job?.level || 'L5 / Senior',
      department: job?.department || 'Engineering Core',
      companyName: 'AI Smart Recruitment Corp',
      interviewType: 'TECHNICAL_DEEP_DIVE',
      interviewDate,
      interviewTime,
      duration,
      meetingLink,
      interviewerName,
      interviewerRole,
      stageName,
      startDate,
      expirationDate,
      baseSalary,
      bonusPercentage,
      equityUnits,
      rejectionFeedback,
      recruiterName: interviewerName,
      recruiterEmail: 'recruitment@platform.ai',
      customBody,
      ...initialContext,
    };
  }, [
    candidateFullName,
    candidateFirstName,
    job,
    interviewDate,
    interviewTime,
    duration,
    meetingLink,
    interviewerName,
    interviewerRole,
    stageName,
    startDate,
    expirationDate,
    baseSalary,
    bonusPercentage,
    equityUnits,
    rejectionFeedback,
    customBody,
    initialContext,
  ]);

  // Fetch Live Preview from backend API
  const refreshPreview = useCallback(async () => {
    try {
      setPreviewLoading(true);
      const res = await api.previewCommunication({
        template,
        subject: subject.trim() || undefined,
        html: customBody.trim() || undefined,
        text: customBody.trim() || undefined,
        context: currentContext,
      });

      setPreviewData(res);
      if (!subject && res.subject) {
        setSubject(res.subject);
      }
    } catch (err) {
      console.error('Failed to preview email template:', err);
    } finally {
      setPreviewLoading(false);
    }
  }, [template, subject, customBody, currentContext]);

  // Initial preview fetch & template change
  useEffect(() => {
    if (isOpen) {
      setToEmail(candidate.email || '');
      refreshPreview();
    }
  }, [isOpen, template]);

  // Fetch audit history when tab opened
  const loadAuditHistory = async () => {
    try {
      setAuditLoading(true);
      const history = await api.getCommunicationHistory({
        candidateId: candidate.id,
        applicationId,
      });
      setAuditHistory(history);
    } catch (err) {
      console.error('Failed to load communication history:', err);
    } finally {
      setAuditLoading(false);
    }
  };

  useEffect(() => {
    if (previewTab === 'AUDIT' && isOpen) {
      loadAuditHistory();
    }
  }, [previewTab, isOpen]);

  // Variable insertion into active inputs
  const insertVariable = (variableKey: string) => {
    const placeholder = `{{${variableKey}}}`;
    if (template === 'CUSTOM') {
      setCustomBody((prev) => prev + ' ' + placeholder);
    } else {
      setSubject((prev) => prev + ' ' + placeholder);
    }
  };

  // Dispatch Email Handler
  const handleSendEmail = async () => {
    if (!toEmail) {
      alert('Recipient email address is required.');
      return;
    }

    try {
      setDispatchLoading(true);
      setDispatchSuccess(false);

      const payload: EmailDispatchPayload = {
        to: toEmail.trim(),
        cc: ccEmail.trim() ? ccEmail.split(',').map((e) => e.trim()) : undefined,
        subject: subject.trim() || previewData?.subject || 'Message from AI Smart Recruitment',
        templateType: template,
        html: template === 'CUSTOM' ? customBody : undefined,
        text: template === 'CUSTOM' ? customBody : undefined,
        context: currentContext,
        candidateId: candidate.id,
        applicationId,
        jobId: job?.id,
        interviewId,
        includeIcsCalendar: template === 'INTERVIEW_INVITATION' ? includeCalendarInvite : false,
        calendarDetails:
          template === 'INTERVIEW_INVITATION'
            ? {
                title: `${job?.title || 'Technical'} Interview: ${candidateFullName}`,
                description: `Candidate: ${candidateFullName} (${toEmail})\nMeeting Link: ${meetingLink}\nInterviewer: ${interviewerName}`,
                location: meetingLink,
                startDate: new Date().toISOString(), // In real workflow, ISO parsed
                durationMinutes: parseInt(duration) || 45,
                interviewerName,
                interviewerEmail: 'interviewer@platform.ai',
              }
            : undefined,
      };

      const result = await api.sendCommunication(payload);

      if (result.success) {
        setDispatchSuccess(true);
        setDispatchMessage(
          result.status === 'SIMULATED'
            ? '✓ Email dispatched in Simulated Sandbox Mode and logged to candidate history.'
            : '✓ Email delivered successfully via SMTP server.'
        );

        if (onDispatched) {
          onDispatched(result.auditRecord);
        }

        setTimeout(() => {
          setDispatchSuccess(false);
          onClose();
        }, 2200);
      } else {
        alert(`Dispatch failed: ${result.error || 'Unknown error'}`);
      }
    } catch (err: any) {
      console.error('Failed to dispatch email:', err);
      alert(`Dispatch error: ${err.message || 'Network error'}`);
    } finally {
      setDispatchLoading(false);
    }
  };

  // Copy Subject
  const handleCopySubject = () => {
    if (subject || previewData?.subject) {
      navigator.clipboard.writeText(subject || previewData?.subject || '');
      setCopiedSubject(true);
      setTimeout(() => setCopiedSubject(false), 2000);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 backdrop-blur-md p-4 sm:p-6">
      <div
        className="relative flex flex-col w-full max-w-7xl h-[92vh] bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl overflow-hidden"
        role="dialog"
      >
        {/* Top Header Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] rounded-xl text-[var(--accent-text)]">
              <Mail className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold text-[var(--text-primary)] tracking-tight">
                  Candidate communication
                </h2>
                <span className="px-2 py-0.5 text-[11px] font-medium bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)] rounded-full">
                  Email draft
                </span>
                <span className="px-2 py-0.5 text-[11px] font-medium bg-[var(--success-bg)] text-[var(--success-text)] border border-[var(--success-border)] rounded-full flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" strokeWidth={1.5} /> Ready
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)]">
                To: <span className="text-[var(--text-primary)] font-medium">{candidateFullName}</span> (
                <span className="text-[var(--accent-text)]">{candidate.email}</span>) · Requisition:{' '}
                <span className="text-[var(--text-secondary)]">{job?.title || 'Open Requisition'}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="p-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-elevated)] rounded-lg transition-colors border border-[var(--border-subtle)]"
            >
              <X className="w-5 h-5" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* Template Quick-Picker Bar */}
        <div className="px-6 py-2.5 bg-[var(--bg-chrome)] border-b border-[var(--border-subtle)] flex items-center gap-2 overflow-x-auto no-scrollbar">
          <span className="text-xs font-medium text-[var(--text-muted)] whitespace-nowrap mr-1">
            Templates
          </span>
          {TEMPLATE_OPTIONS.map((item) => {
            const Icon = item.icon;
            const isSelected = template === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setTemplate(item.id);
                  setSubject(''); // Reset subject to let template re-populate
                }}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition whitespace-nowrap ${
                  isSelected
                    ? 'bg-gradient-to-r text-[var(--text-primary)] shadow-md border border-white/20 ' + item.color
                    : 'bg-gray-800/50 text-gray-300 hover:bg-gray-800 hover:text-[var(--text-primary)] border border-gray-700/40'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Main Studio Body: 2 Columns */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left Column: Editor & Parameters (5 cols) */}
          <div className="lg:col-span-5 flex flex-col border-r border-gray-800/80 bg-gray-900/30 overflow-y-auto p-5 space-y-4">
            {/* Recipient & CC Bar */}
            <div className="space-y-3 bg-gray-900/60 border border-gray-800/70 p-3.5 rounded-xl">
              <div className="flex items-center justify-between text-xs text-gray-400">
                <span className="font-semibold text-gray-300">Message Headers</span>
                <button
                  type="button"
                  onClick={() => setShowCc(!showCc)}
                  className="text-indigo-400 hover:text-indigo-300 font-medium"
                >
                  {showCc ? 'Hide CC' : '+ Add CC'}
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-gray-400 mb-1">To</label>
                <input
                  type="email"
                  value={toEmail}
                  onChange={(e) => setToEmail(e.target.value)}
                  className="w-full bg-gray-950 border border-gray-700/70 rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder-gray-400 focus:outline-none focus:border-indigo-500"
                  placeholder="candidate@example.com"
                />
              </div>

              {showCc && (
                <div>
                  <label className="block text-[11px] font-medium text-gray-400 mb-1">
                    CC (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={ccEmail}
                    onChange={(e) => setCcEmail(e.target.value)}
                    className="w-full bg-gray-950 border border-gray-700/70 rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder-gray-400 focus:outline-none focus:border-indigo-500"
                    placeholder="hiring.manager@platform.ai, interviewer@platform.ai"
                  />
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-medium text-gray-400">
                    Subject Line
                  </label>
                  <button
                    onClick={handleCopySubject}
                    className="text-[10px] text-gray-400 hover:text-gray-200 flex items-center gap-1"
                  >
                    {copiedSubject ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    {copiedSubject ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={previewData?.subject || 'Subject line...'}
                  className="w-full bg-gray-950 border border-gray-700/70 rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder-gray-400 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            {/* Template Specific Dynamic Inputs */}
            <div className="space-y-3 bg-gray-900/60 border border-gray-800/70 p-3.5 rounded-xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-300">
                  Dynamic Parameters & Placeholders
                </span>
                <span className="text-[10px] px-2 py-0.5 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded">
                  Auto-interpolated
                </span>
              </div>

              {/* Variable Insertion Pills */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {[
                  'candidate_name',
                  'first_name',
                  'job_title',
                  'interview_date',
                  'interview_time',
                  'meeting_link',
                  'interviewer_name',
                  'base_salary',
                  'expiration_date',
                ].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => insertVariable(v)}
                    className="px-2 py-0.5 text-[10px] bg-gray-800 hover:bg-indigo-600/30 text-gray-300 hover:text-indigo-200 rounded border border-gray-700/50 transition"
                  >
                    + {v}
                  </button>
                ))}
              </div>

              {/* Conditional Inputs based on Template */}
              {template === 'INTERVIEW_INVITATION' && (
                <div className="space-y-2.5 pt-2 border-t border-gray-800/60">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-gray-400 mb-0.5">Interview Date</label>
                      <input
                        type="text"
                        value={interviewDate}
                        onChange={(e) => setInterviewDate(e.target.value)}
                        className="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1 text-xs text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-gray-400 mb-0.5">Time & Zone</label>
                      <input
                        type="text"
                        value={interviewTime}
                        onChange={(e) => setInterviewTime(e.target.value)}
                        className="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1 text-xs text-[var(--text-primary)]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-gray-400 mb-0.5">Duration</label>
                      <input
                        type="text"
                        value={duration}
                        onChange={(e) => setDuration(e.target.value)}
                        className="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1 text-xs text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-gray-400 mb-0.5">Interviewer Name</label>
                      <input
                        type="text"
                        value={interviewerName}
                        onChange={(e) => setInterviewerName(e.target.value)}
                        className="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1 text-xs text-[var(--text-primary)]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-gray-400 mb-0.5">Video Meeting URL</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={meetingLink}
                        onChange={(e) => setMeetingLink(e.target.value)}
                        className="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1 text-xs text-[var(--text-primary)]"
                        placeholder="https://meet.google.com/..."
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setMeetingLink(
                            'https://meet.smart-recruitment.ai/int-' +
                              Math.random().toString(36).substring(7)
                          )
                        }
                        className="px-2 py-1 text-[11px] bg-gray-800 hover:bg-gray-700 text-gray-300 rounded whitespace-nowrap border border-gray-700"
                        title="Generate fresh meeting link"
                      >
                        New Link
                      </button>
                    </div>
                  </div>

                  {/* Calendar Attachment Toggle */}
                  <div className="pt-2">
                    <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeCalendarInvite}
                        onChange={(e) => setIncludeCalendarInvite(e.target.checked)}
                        className="rounded border-gray-700 bg-gray-900 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="flex items-center gap-1.5 font-medium">
                        <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                        Attach RFC 5545 iCalendar (<code className="text-[10px] bg-gray-800 px-1 py-0.5 rounded">.ics</code>) invite file
                      </span>
                    </label>
                  </div>
                </div>
              )}

              {template === 'OFFER_LETTER' && (
                <div className="space-y-2.5 pt-2 border-t border-gray-800/60">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-gray-400 mb-0.5">Base Salary</label>
                      <input
                        type="text"
                        value={baseSalary}
                        onChange={(e) => setBaseSalary(e.target.value)}
                        className="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1 text-xs text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-gray-400 mb-0.5">Bonus / Incentives</label>
                      <input
                        type="text"
                        value={bonusPercentage}
                        onChange={(e) => setBonusPercentage(e.target.value)}
                        className="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1 text-xs text-[var(--text-primary)]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-gray-400 mb-0.5">Equity / RSUs</label>
                    <input
                      type="text"
                      value={equityUnits}
                      onChange={(e) => setEquityUnits(e.target.value)}
                      className="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1 text-xs text-[var(--text-primary)]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-gray-400 mb-0.5">Anticipated Start Date</label>
                      <input
                        type="text"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1 text-xs text-[var(--text-primary)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-gray-400 mb-0.5">Offer Expiration Date</label>
                      <input
                        type="text"
                        value={expirationDate}
                        onChange={(e) => setExpirationDate(e.target.value)}
                        className="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1 text-xs text-[var(--text-primary)]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {template === 'STAGE_ADVANCEMENT' && (
                <div className="space-y-2.5 pt-2 border-t border-gray-800/60">
                  <div>
                    <label className="block text-[11px] text-gray-400 mb-0.5">Advancing Stage Name</label>
                    <input
                      type="text"
                      value={stageName}
                      onChange={(e) => setStageName(e.target.value)}
                      className="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1 text-xs text-[var(--text-primary)]"
                      placeholder="e.g. Technical System Design Evaluation"
                    />
                  </div>
                </div>
              )}

              {template === 'REJECTION' && (
                <div className="space-y-2.5 pt-2 border-t border-gray-800/60">
                  <div>
                    <label className="block text-[11px] text-gray-400 mb-0.5">
                      Constructive Feedback (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={rejectionFeedback}
                      onChange={(e) => setRejectionFeedback(e.target.value)}
                      className="w-full bg-gray-950 border border-gray-700 rounded px-2.5 py-1.5 text-xs text-[var(--text-primary)] placeholder-gray-400"
                      placeholder="Share helpful notes or leave empty for clean disposition..."
                    />
                  </div>
                </div>
              )}

              {template === 'CUSTOM' && (
                <div className="space-y-2.5 pt-2 border-t border-gray-800/60">
                  <div>
                    <label className="block text-[11px] text-gray-400 mb-0.5">
                      Custom Body Message (Supports Markdown & Placeholders)
                    </label>
                    <textarea
                      rows={6}
                      value={customBody}
                      onChange={(e) => setCustomBody(e.target.value)}
                      className="w-full bg-gray-950 border border-gray-700 rounded-lg p-2.5 text-xs text-[var(--text-primary)] placeholder-gray-400 font-mono"
                      placeholder="Dear {{candidate_name}},&#10;&#10;We are writing to share an update regarding..."
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={refreshPreview}
                  className="px-3 py-1 text-xs font-medium bg-gray-800 hover:bg-gray-700 text-indigo-300 hover:text-indigo-200 rounded-lg border border-gray-700 transition flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                  Refresh Live Preview
                </button>
              </div>
            </div>

            {/* Quick Status / Audit Notice */}
            <div className="p-3 bg-indigo-950/20 border border-indigo-800/30 rounded-xl text-xs text-indigo-300/80 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-indigo-200">Simulated Safe Environment</p>
                <p className="text-[11px] text-indigo-300/70 mt-0.5">
                  In local mode, emails are simulated and logged to the candidate audit history with RFC 5545 attachments without firing production SMTP credentials.
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Live Interactive Email Studio & Preview (7 cols) */}
          <div className="lg:col-span-7 flex flex-col bg-gray-950 overflow-hidden">
            {/* Viewport & View Mode Bar */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-gray-800/80 bg-gray-900/40">
              <div className="flex items-center gap-1 bg-gray-900 p-1 rounded-lg border border-gray-800">
                <button
                  onClick={() => setPreviewTab('HTML')}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs font-medium transition ${
                    previewTab === 'HTML'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-gray-400 hover:text-gray-200'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  Live Preview
                </button>
                <button
                  onClick={() => setPreviewTab('TEXT')}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs font-medium transition ${
                    previewTab === 'TEXT'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-gray-400 hover:text-gray-200'
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5" />
                  Plain Text
                </button>
                {template === 'INTERVIEW_INVITATION' && (
                  <button
                    onClick={() => setPreviewTab('CALENDAR')}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs font-medium transition ${
                      previewTab === 'CALENDAR'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-gray-400 hover:text-gray-200'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    Web Calendar Links
                  </button>
                )}
                <button
                  onClick={() => setPreviewTab('AUDIT')}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs font-medium transition ${
                    previewTab === 'AUDIT'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-gray-400 hover:text-gray-200'
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  Audit History
                </button>
              </div>

              {previewTab === 'HTML' && (
                <div className="flex items-center gap-1 bg-gray-900 p-1 rounded-lg border border-gray-800">
                  <button
                    onClick={() => setViewportMode('DESKTOP')}
                    className={`p-1.5 rounded text-xs transition ${
                      viewportMode === 'DESKTOP'
                        ? 'bg-gray-800 text-[var(--text-primary)]'
                        : 'text-gray-400 hover:text-gray-200'
                    }`}
                    title="Desktop Preview"
                  >
                    <Monitor className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setViewportMode('MOBILE')}
                    className={`p-1.5 rounded text-xs transition ${
                      viewportMode === 'MOBILE'
                        ? 'bg-gray-800 text-[var(--text-primary)]'
                        : 'text-gray-400 hover:text-gray-200'
                    }`}
                    title="Mobile Viewport Preview"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Preview Viewport Canvas */}
            <div className="flex-1 bg-gray-900/60 p-4 sm:p-6 overflow-y-auto flex items-center justify-center">
              {previewLoading ? (
                <div className="flex flex-col items-center justify-center space-y-3 py-12">
                  <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
                  <p className="text-xs text-gray-400">Rendering template & interpolating tokens...</p>
                </div>
              ) : previewTab === 'HTML' ? (
                <div
                  className={`transition-all duration-300 w-full shadow-2xl rounded-xl overflow-hidden border border-gray-800 bg-gray-950 ${
                    viewportMode === 'MOBILE' ? 'max-w-sm h-[580px]' : 'max-w-2xl h-[600px]'
                  }`}
                >
                  {previewData?.html ? (
                    <iframe
                      title="Email HTML Preview"
                      srcDoc={previewData.html}
                      className="w-full h-full border-0 bg-transparent"
                      sandbox="allow-same-origin"
                    />
                  ) : (
                    <div className="p-8 text-center text-gray-400 text-xs">
                      No preview generated. Click refresh to render.
                    </div>
                  )}
                </div>
              ) : previewTab === 'TEXT' ? (
                <div className="w-full max-w-2xl h-[580px] bg-gray-950 rounded-xl border border-gray-800 p-5 overflow-y-auto font-mono text-xs text-gray-300 leading-relaxed whitespace-pre-wrap">
                  {previewData?.text || 'No plain-text version available.'}
                </div>
              ) : previewTab === 'CALENDAR' ? (
                <div className="w-full max-w-2xl space-y-4 bg-gray-950 rounded-xl border border-gray-800 p-6 text-gray-300">
                  <div className="flex items-center gap-3 pb-3 border-b border-gray-800">
                    <div className="p-3 bg-blue-500/10 text-blue-400 rounded-xl border border-blue-500/20">
                      <Calendar className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-[var(--text-primary)]">1-Click Web Calendar Deep-Links</h4>
                      <p className="text-xs text-gray-400">
                        Candidates and interviewers can add this event to their personal calendars with 1-click.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <a
                      href={`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
                        (job?.title || 'Technical') + ' Interview: ' + candidateFullName
                      )}&details=${encodeURIComponent(
                        'Meeting Link: ' + meetingLink + '\nInterviewer: ' + interviewerName
                      )}&location=${encodeURIComponent(meetingLink)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-3.5 bg-gray-900 hover:bg-gray-800/80 border border-gray-800 hover:border-indigo-500/40 rounded-xl transition group"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-red-500/10 text-red-400 flex items-center justify-center font-bold text-xs">
                          G
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-[var(--text-primary)] group-hover:text-indigo-300">
                            Google Calendar
                          </p>
                          <p className="text-[10px] text-gray-400">Open in Web Browser</p>
                        </div>
                      </div>
                      <ExternalLink className="w-4 h-4 text-gray-400 group-hover:text-indigo-400" />
                    </a>

                    <a
                      href={`https://outlook.live.com/calendar/0/deeplink/compose?path=%2Fcalendar%2Faction%2Fcompose&rru=addevent&subject=${encodeURIComponent(
                        (job?.title || 'Technical') + ' Interview: ' + candidateFullName
                      )}&body=${encodeURIComponent(
                        'Meeting Link: ' + meetingLink
                      )}&location=${encodeURIComponent(meetingLink)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-3.5 bg-gray-900 hover:bg-gray-800/80 border border-gray-800 hover:border-indigo-500/40 rounded-xl transition group"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center font-bold text-xs">
                          O
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-[var(--text-primary)] group-hover:text-indigo-300">
                            Outlook Live
                          </p>
                          <p className="text-[10px] text-gray-400">Personal MS Account</p>
                        </div>
                      </div>
                      <ExternalLink className="w-4 h-4 text-gray-400 group-hover:text-indigo-400" />
                    </a>

                    <a
                      href={`https://outlook.office.com/calendar/0/deeplink/compose?path=%2Fcalendar%2Faction%2Fcompose&rru=addevent&subject=${encodeURIComponent(
                        (job?.title || 'Technical') + ' Interview: ' + candidateFullName
                      )}&body=${encodeURIComponent(
                        'Meeting Link: ' + meetingLink
                      )}&location=${encodeURIComponent(meetingLink)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-3.5 bg-gray-900 hover:bg-gray-800/80 border border-gray-800 hover:border-indigo-500/40 rounded-xl transition group"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-cyan-500/10 text-cyan-400 flex items-center justify-center font-bold text-xs">
                          365
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-[var(--text-primary)] group-hover:text-indigo-300">
                            Office 365
                          </p>
                          <p className="text-[10px] text-gray-400">Corporate Microsoft</p>
                        </div>
                      </div>
                      <ExternalLink className="w-4 h-4 text-gray-400 group-hover:text-indigo-400" />
                    </a>

                    <a
                      href={`https://calendar.yahoo.com/?v=60&title=${encodeURIComponent(
                        (job?.title || 'Technical') + ' Interview: ' + candidateFullName
                      )}&desc=${encodeURIComponent(
                        'Meeting Link: ' + meetingLink
                      )}&in_loc=${encodeURIComponent(meetingLink)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-3.5 bg-gray-900 hover:bg-gray-800/80 border border-gray-800 hover:border-indigo-500/40 rounded-xl transition group"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-purple-500/10 text-purple-400 flex items-center justify-center font-bold text-xs">
                          Y
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-[var(--text-primary)] group-hover:text-indigo-300">
                            Yahoo Calendar
                          </p>
                          <p className="text-[10px] text-gray-400">Open in Web Browser</p>
                        </div>
                      </div>
                      <ExternalLink className="w-4 h-4 text-gray-400 group-hover:text-indigo-400" />
                    </a>
                  </div>

                  <div className="p-4 bg-gray-900/80 border border-gray-800 rounded-xl flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-[var(--text-primary)]">Direct .ICS Calendar File</p>
                      <p className="text-[11px] text-gray-400">
                        RFC 5545 compliant calendar payload attached to candidate dispatches
                      </p>
                    </div>
                    <span className="px-2.5 py-1 text-xs font-medium bg-indigo-500/10 text-indigo-300 border border-indigo-500/30 rounded-lg flex items-center gap-1.5">
                      <Download className="w-3.5 h-3.5" />
                      Auto-Attached
                    </span>
                  </div>
                </div>
              ) : (
                /* AUDIT HISTORY TAB */
                <div className="w-full max-w-2xl h-[580px] bg-gray-950 rounded-xl border border-gray-800 p-5 overflow-y-auto space-y-3">
                  <div className="flex items-center justify-between pb-3 border-b border-gray-800">
                    <h4 className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider">
                      Communication Audit Log ({candidateFullName})
                    </h4>
                    <button
                      onClick={loadAuditHistory}
                      className="text-[11px] text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                    >
                      <History className="w-3 h-3" /> Refresh Logs
                    </button>
                  </div>

                  {auditLoading ? (
                    <div className="py-8 text-center text-xs text-gray-400">
                      <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-indigo-400" />
                      Fetching audit records...
                    </div>
                  ) : auditHistory.length === 0 ? (
                    <div className="py-12 text-center text-xs text-gray-400">
                      No communications sent to this candidate yet in this session.
                    </div>
                  ) : (
                    auditHistory.map((item) => (
                      <div
                        key={item.id}
                        className="p-3.5 bg-gray-900/70 border border-gray-800/80 rounded-xl space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[var(--text-primary)]">{item.subject}</span>
                          <span
                            className={`px-2 py-0.5 text-[10px] font-medium rounded-full ${
                              item.status === 'DELIVERED'
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                                : 'bg-blue-500/10 text-blue-400 border border-blue-500/30'
                            }`}
                          >
                            {item.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-gray-400 line-clamp-2">
                          {item.previewSnippet}
                        </p>
                        <div className="flex items-center justify-between pt-1 text-[10px] text-gray-400">
                          <span>To: {Array.isArray(item.to) ? item.to.join(', ') : item.to}</span>
                          <span>{new Date(item.sentAt).toLocaleString()}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Action Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-800/80 bg-gray-900/80 backdrop-blur">
          <div className="flex items-center gap-3">
            {dispatchSuccess ? (
              <span className="flex items-center gap-2 text-xs font-semibold text-emerald-400 animate-in fade-in">
                <CheckCircle2 className="w-4 h-4" />
                {dispatchMessage}
              </span>
            ) : (
              <span className="text-xs text-gray-400">
                Ready to dispatch <span className="text-gray-200 font-medium">{template}</span> template.
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={dispatchLoading}
              className="px-4 py-2 text-xs font-medium text-gray-300 hover:text-[var(--text-primary)] bg-gray-800/70 hover:bg-gray-800 rounded-xl border border-gray-700/60 transition"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleSendEmail}
              disabled={dispatchLoading || dispatchSuccess}
              className="flex items-center gap-2 px-6 py-2 text-xs font-medium text-[#141415] bg-[#EDEDED] hover:bg-white disabled:opacity-50 rounded-lg transition-colors"
            >
              {dispatchLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" strokeWidth={1.5} />
                  Send email
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

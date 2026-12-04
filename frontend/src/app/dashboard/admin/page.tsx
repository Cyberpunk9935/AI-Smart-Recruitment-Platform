'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ShieldCheck,
  Users,
  UserCheck,
  Activity,
  Server,
  Lock,
  Database,
  FileText,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Search,
  RefreshCw,
  MailPlus,
  Copy,
  Check,
  Clock,
  Trash2,
  Building2,
  Eye,
  X,
  TrendingUp,
  Send,
} from 'lucide-react';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { normalizeSkills } from '@/lib/formatters';
import {
  AdminOverviewData,
  AuditLogRecord,
  Candidate,
  IssuedRoleInvitation,
  RoleInvitationRecord,
  User,
  UserRole,
} from '@/types';

const ASSIGNABLE_ROLES: UserRole[] = [
  'CANDIDATE',
  'HR',
  'RECRUITER',
  'INTERVIEWER',
  'ADMIN',
];

type AdminTab =
  | 'overview'
  | 'users'
  | 'requests'
  | 'invitations'
  | 'organizations'
  | 'permissions'
  | 'audit'
  | 'settings';

export default function AdminDashboardPage() {
  return (
    <ProtectedRoute allowedRoles={['ADMIN']}>
      <AppShell>
        <Suspense
          fallback={
            <div className="py-16 text-center text-xs text-slate-400">
              Loading Administrator Console...
            </div>
          }
        >
          <AdminDashboardContent />
        </Suspense>
      </AppShell>
    </ProtectedRoute>
  );
}

function AdminDashboardContent() {
  const { user: currentUser } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();

  const tabParam = (searchParams.get('tab') as AdminTab) || 'overview';
  const [activeTab, setActiveTab] = useState<AdminTab>(tabParam);

  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [usersList, setUsersList] = useState<User[]>([]);
  const [accessRequests, setAccessRequests] = useState<User[]>([]);
  const [invitations, setInvitations] = useState<RoleInvitationRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [organizations, setOrganizations] = useState<any[]>([]);
  const [permissionMatrix, setPermissionMatrix] = useState<any[]>([]);

  const [loading, setLoading] = useState(true);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [inspectUser, setInspectUser] = useState<User | null>(null);
  const [inspectCandidate, setInspectCandidate] = useState<Candidate | null>(null);
  const [loadingInspectCandidate, setLoadingInspectCandidate] = useState(false);
  const [requestRoleOverrides, setRequestRoleOverrides] = useState<
    Record<string, 'HR' | 'RECRUITER' | 'INTERVIEWER'>
  >({});

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'HR' | 'RECRUITER' | 'INTERVIEWER'>('RECRUITER');
  const [inviteMessage, setInviteMessage] = useState('');
  const [issuingInvite, setIssuingInvite] = useState(false);
  const [lastIssuedInvite, setLastIssuedInvite] = useState<IssuedRoleInvitation | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    const nextTab = (searchParams.get('tab') as AdminTab) || 'overview';
    setActiveTab(nextTab);
  }, [searchParams]);

  useEffect(() => {
    if (!inspectUser?.candidateId) {
      setInspectCandidate(null);
      return;
    }
    let cancelled = false;
    setLoadingInspectCandidate(true);
    api
      .getCandidateById(inspectUser.candidateId)
      .then((cand) => {
        if (!cancelled) setInspectCandidate(cand);
      })
      .catch(() => {
        if (!cancelled) setInspectCandidate(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingInspectCandidate(false);
      });
    return () => {
      cancelled = true;
    };
  }, [inspectUser]);

  const selectTab = (tab: AdminTab) => {
    setActiveTab(tab);
    router.replace(tab === 'overview' ? '/dashboard/admin' : `/dashboard/admin?tab=${tab}`);
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4500);
  };

  const fetchAdminData = async () => {
    try {
      setLoading(true);
      const [overviewRes, usersRes, requestsRes, invitesRes, logsRes, orgsRes, permsRes] =
        await Promise.all([
          api.getAdminOverview(),
          api.getAdminUsers(),
          api.getAdminAccessRequests(),
          api.getAdminInvitations(),
          api.getAdminAuditLogs(40),
          api.get('/admin/organizations').then((r) => r.data?.data || []).catch(() => []),
          api.get('/admin/permissions').then((r) => r.data?.data || []).catch(() => []),
        ]);
      setOverview(overviewRes);
      setUsersList(Array.isArray(usersRes) ? usersRes : []);
      setAccessRequests(Array.isArray(requestsRes) ? requestsRes : []);
      setInvitations(Array.isArray(invitesRes) ? invitesRes : []);
      setAuditLogs(Array.isArray(logsRes) ? logsRes : []);
      setOrganizations(Array.isArray(orgsRes) ? orgsRes : []);
      setPermissionMatrix(Array.isArray(permsRes) ? permsRes : []);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to load administrator data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminData();
  }, []);

  const handleRoleChange = async (userId: string, nextRole: UserRole) => {
    try {
      setActionBusyId(userId);
      await api.updateAdminUserRole(userId, nextRole);
      showToast(`Updated user role to ${nextRole}`);
      await fetchAdminData();
    } catch (err: any) {
      setError(err.message || 'Failed to update role');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleToggleUserStatus = async (target: User) => {
    try {
      setActionBusyId(target.id);
      const nextActive = !target.isActive;
      await api.updateAdminUserStatus(
        target.id,
        nextActive,
        nextActive ? 'ACTIVE' : 'SUSPENDED'
      );
      showToast(`${target.email} ${nextActive ? 'activated' : 'deactivated'} successfully`);
      await fetchAdminData();
    } catch (err: any) {
      setError(err.message || 'Failed to update account status');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleApproveRequest = async (reqUser: User) => {
    const chosenRole =
      requestRoleOverrides[reqUser.id] ||
      (['HR', 'RECRUITER', 'INTERVIEWER'].includes(reqUser.requestedRole || '')
        ? (reqUser.requestedRole as 'HR' | 'RECRUITER' | 'INTERVIEWER')
        : 'RECRUITER');

    try {
      setActionBusyId(reqUser.id);
      await api.approveAccessRequest(reqUser.id, chosenRole);
      showToast(`Approved ${reqUser.email} as ${chosenRole}`);
      await fetchAdminData();
    } catch (err: any) {
      setError(err.message || 'Failed to approve access request');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleRejectRequest = async (reqUser: User) => {
    try {
      setActionBusyId(reqUser.id);
      await api.rejectAccessRequest(reqUser.id);
      showToast(`Declined access request for ${reqUser.email}`);
      await fetchAdminData();
    } catch (err: any) {
      setError(err.message || 'Failed to reject access request');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleIssueInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    try {
      setError(null);
      setIssuingInvite(true);
      const created = await api.createAdminInvitation({
        email: inviteEmail.trim(),
        role: inviteRole,
        expiresInDays: 7,
        customMessage: inviteMessage.trim() || undefined,
      });
      setLastIssuedInvite(created);
      setInviteEmail('');
      setInviteMessage('');
      if (created.emailDelivery?.status === 'DELIVERED') {
        showToast(`Issued ${created.role} invitation and emailed ${created.email}`);
      } else if (created.emailDelivery?.status === 'FAILED') {
        setError(
          `Invitation code generated for ${created.email}, but email delivery failed: ${created.emailDelivery.error || 'Check Brevo configuration.'}`
        );
      } else {
        showToast(`Issued ${created.role} invitation for ${created.email}`);
      }
      await fetchAdminData();
    } catch (err: any) {
      setError(err.message || 'Failed to issue invitation');
    } finally {
      setIssuingInvite(false);
    }
  };

  const handleResendInvitation = async (inv: RoleInvitationRecord) => {
    try {
      setError(null);
      setActionBusyId(inv.id);
      const resent = await api.resendAdminInvitation(inv.id, {
        expiresInDays: 7,
        customMessage: inviteMessage.trim() || undefined,
      });
      setLastIssuedInvite(resent);
      if (resent.emailDelivery?.status === 'DELIVERED') {
        showToast(`Re-issued code and emailed invitation to ${resent.email}`);
      } else if (resent.emailDelivery?.status === 'FAILED') {
        setError(
          `Invitation refreshed for ${resent.email}, but email delivery failed: ${resent.emailDelivery.error || 'Check Brevo configuration.'}`
        );
      } else {
        showToast(`Re-issued and queued invitation email for ${resent.email}`);
      }
      await fetchAdminData();
    } catch (err: any) {
      setError(err.message || 'Failed to resend invitation');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleRevokeInvitation = async (id: string) => {
    try {
      setActionBusyId(id);
      await api.revokeAdminInvitation(id);
      showToast('Invitation revoked');
      await fetchAdminData();
    } catch (err: any) {
      setError(err.message || 'Failed to revoke invitation');
    } finally {
      setActionBusyId(null);
    }
  };

  const pendingRequests = accessRequests.filter(
    (u) => u.accountStatus === 'PENDING_APPROVAL'
  );

  const filteredUsers = usersList.filter((u) => {
    const matchesRole = roleFilter === 'ALL' || u.role === roleFilter;
    const q = searchTerm.trim().toLowerCase();
    const matchesQuery =
      !q ||
      u.email.toLowerCase().includes(q) ||
      u.firstName.toLowerCase().includes(q) ||
      u.lastName.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q);
    return matchesRole && matchesQuery;
  });

  const showAll = activeTab === 'overview';

  return (
    <div className="space-y-6 pb-12">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-red-950/40 via-slate-900/60 to-purple-950/40 p-6 rounded-2xl border border-red-900/30">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/30 uppercase font-semibold">
              Administrator Portal
            </span>
            <span className="text-xs text-slate-400">• Enterprise Security &amp; RBAC Governance</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            System Administration &amp; Audit Console
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Manage users, approve access requests, issue expiring invitations, govern organizations, and audit platform activity.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/analytics"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 text-xs font-medium border border-indigo-500/30 transition-colors"
          >
            <TrendingUp className="w-3.5 h-3.5" />
            Platform Analytics
          </Link>
          <button
            type="button"
            onClick={fetchAdminData}
            disabled={loading}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Sync System State
          </button>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'overview', label: 'All Overview' },
            { id: 'users', label: `Users (${usersList.length})` },
            { id: 'requests', label: `Approval Requests (${pendingRequests.length})` },
            { id: 'invitations', label: `Invitations (${invitations.length})` },
            { id: 'organizations', label: `Organizations (${organizations.length})` },
            { id: 'permissions', label: 'Roles & Permissions' },
            { id: 'audit', label: `Audit Logs (${auditLogs.length})` },
            { id: 'settings', label: 'System Settings' },
          ] as Array<{ id: AdminTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => selectTab(tab.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
              activeTab === tab.id
                ? 'bg-blue-600/20 border-blue-500/40 text-blue-300'
                : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={() => setError(null)} className="text-red-200 hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {toast && (
        <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* KPI Cards */}
      {showAll && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
          <div className="glass-card p-4 rounded-xl border border-slate-800">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-medium">Total Users</span>
              <Users className="w-4 h-4 text-blue-400" />
            </div>
            <p className="text-2xl font-bold text-white">{overview?.totalUsers ?? '—'}</p>
            <p className="text-[11px] text-slate-400 mt-1">All accounts</p>
          </div>

          <div className="glass-card p-4 rounded-xl border border-slate-800">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-medium">Candidates</span>
              <Users className="w-4 h-4 text-cyan-400" />
            </div>
            <p className="text-2xl font-bold text-cyan-300">{overview?.roles.CANDIDATE ?? '—'}</p>
            <p className="text-[11px] text-slate-400 mt-1">Active applicants</p>
          </div>

          <div className="glass-card p-4 rounded-xl border border-slate-800">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-medium">HR Accounts</span>
              <ShieldCheck className="w-4 h-4 text-indigo-400" />
            </div>
            <p className="text-2xl font-bold text-indigo-300">{overview?.roles.HR ?? '—'}</p>
            <p className="text-[11px] text-slate-400 mt-1">HR managers</p>
          </div>

          <div className="glass-card p-4 rounded-xl border border-slate-800">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-medium">Recruiters</span>
              <UserCheck className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-2xl font-bold text-emerald-300">{overview?.roles.RECRUITER ?? '—'}</p>
            <p className="text-[11px] text-slate-400 mt-1">Active recruiters</p>
          </div>

          <div className="glass-card p-4 rounded-xl border border-slate-800">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-medium">Interviewers</span>
              <Activity className="w-4 h-4 text-purple-400" />
            </div>
            <p className="text-2xl font-bold text-purple-300">{overview?.roles.INTERVIEWER ?? '—'}</p>
            <p className="text-[11px] text-slate-400 mt-1">Evaluation panel</p>
          </div>

          <div className="glass-card p-4 rounded-xl border border-slate-800">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-medium">Pending Queue</span>
              <Clock className="w-4 h-4 text-amber-400" />
            </div>
            <p className="text-2xl font-bold text-amber-300">{overview?.pendingRequestsCount ?? '—'}</p>
            <p className="text-[11px] text-slate-400 mt-1">Approval requests</p>
          </div>

          <div className="glass-card p-4 rounded-xl border border-slate-800">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-medium">Invitations</span>
              <MailPlus className="w-4 h-4 text-blue-400" />
            </div>
            <p className="text-2xl font-bold text-blue-300">{overview?.activeInvitationsCount ?? '—'}</p>
            <p className="text-[11px] text-slate-400 mt-1">Active invites</p>
          </div>
        </div>
      )}

      {/* Pending Access Requests + Staff Invitations */}
      {(showAll || activeTab === 'requests' || activeTab === 'invitations') && (
        <div className={`grid grid-cols-1 ${showAll ? 'lg:grid-cols-2' : ''} gap-6`}>
          {(showAll || activeTab === 'requests') && (
            <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-white flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-400" />
                    Account Approval Requests
                  </h2>
                  <p className="text-xs text-slate-400">
                    Review prospective HR, Recruiter, and Interviewer access requests
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  {pendingRequests.length} Pending
                </span>
              </div>

              {pendingRequests.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-800 rounded-xl">
                  No pending staff access requests right now.
                </div>
              ) : (
                <div className="space-y-3">
                  {pendingRequests.map((reqUser) => {
                    const selectedGrant =
                      requestRoleOverrides[reqUser.id] ||
                      (['HR', 'RECRUITER', 'INTERVIEWER'].includes(reqUser.requestedRole || '')
                        ? (reqUser.requestedRole as 'HR' | 'RECRUITER' | 'INTERVIEWER')
                        : 'RECRUITER');

                    return (
                      <div
                        key={reqUser.id}
                        className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-3 text-xs"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-semibold text-white">
                              {reqUser.firstName} {reqUser.lastName}
                            </p>
                            <p className="text-slate-400 font-mono text-[11px]">{reqUser.email}</p>
                            {reqUser.approvalNotes && (
                              <p className="text-slate-300 mt-1 text-[11px]">
                                Note: {reqUser.approvalNotes}
                              </p>
                            )}
                          </div>
                          <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono text-[10px]">
                            Requested: {reqUser.requestedRole || 'RECRUITER'}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                          <select
                            aria-label={`Assign role for ${reqUser.email}`}
                            value={selectedGrant}
                            onChange={(e) =>
                              setRequestRoleOverrides((prev) => ({
                                ...prev,
                                [reqUser.id]: e.target.value as 'HR' | 'RECRUITER' | 'INTERVIEWER',
                              }))
                            }
                            className="rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                          >
                            <option value="RECRUITER">Approve as RECRUITER</option>
                            <option value="HR">Approve as HR</option>
                            <option value="INTERVIEWER">Approve as INTERVIEWER</option>
                          </select>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={actionBusyId === reqUser.id}
                              onClick={() => handleRejectRequest(reqUser)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-red-950/70 text-red-300 border border-slate-700 hover:border-red-700/60 transition-colors disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Reject
                            </button>
                            <button
                              type="button"
                              disabled={actionBusyId === reqUser.id}
                              onClick={() => handleApproveRequest(reqUser)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium transition-colors disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Approve
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {(showAll || activeTab === 'invitations') && (
            <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-white flex items-center gap-2">
                  <MailPlus className="w-4 h-4 text-blue-400" />
                  Role Invitation Generator
                </h2>
                <p className="text-xs text-slate-400">
                  Issue single-use registration codes for HR, Recruiters, and Interviewers
                </p>
              </div>

              <form onSubmit={handleIssueInvitation} className="space-y-2.5 text-xs">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="staff.member@company.com"
                    className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2 text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                  />
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as 'HR' | 'RECRUITER' | 'INTERVIEWER')}
                    className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-slate-200 focus:outline-none focus:border-blue-500"
                  >
                    <option value="RECRUITER">RECRUITER</option>
                    <option value="HR">HR</option>
                    <option value="INTERVIEWER">INTERVIEWER</option>
                  </select>
                  <button
                    type="submit"
                    disabled={issuingInvite}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold transition-colors disabled:opacity-60"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {issuingInvite ? 'Sending...' : 'Issue & Email Invite'}
                  </button>
                </div>
                <input
                  type="text"
                  value={inviteMessage}
                  onChange={(e) => setInviteMessage(e.target.value)}
                  maxLength={500}
                  placeholder="Optional personal message to include in the invitation email..."
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2 text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </form>

              {lastIssuedInvite && (
                <div className="p-3.5 rounded-xl bg-blue-950/40 border border-blue-800/50 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-blue-200">
                        Invitation Ready ({lastIssuedInvite.role})
                      </span>
                      {lastIssuedInvite.emailDelivery && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                            lastIssuedInvite.emailDelivery.status === 'DELIVERED'
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : lastIssuedInvite.emailDelivery.status === 'FAILED'
                                ? 'bg-red-500/15 text-red-300 border-red-500/30'
                                : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                          }`}
                        >
                          {lastIssuedInvite.emailDelivery.status === 'DELIVERED'
                            ? `Email Sent to ${lastIssuedInvite.email}`
                            : lastIssuedInvite.emailDelivery.status === 'FAILED'
                              ? 'Email Delivery Failed'
                              : 'Email Simulated'}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(lastIssuedInvite.invitationCode);
                          setCopiedCode(true);
                          setTimeout(() => setCopiedCode(false), 2000);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] text-blue-300 hover:text-white"
                      >
                        {copiedCode ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {copiedCode ? 'Copied Code' : 'Copy Code'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(lastIssuedInvite.inviteUrl);
                          setCopiedLink(true);
                          setTimeout(() => setCopiedLink(false), 2000);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] text-blue-300 hover:text-white"
                      >
                        {copiedLink ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {copiedLink ? 'Copied Link' : 'Copy Link'}
                      </button>
                    </div>
                  </div>
                  <p className="font-mono text-emerald-300">{lastIssuedInvite.invitationCode}</p>
                  <p className="text-[11px] text-slate-400 break-all">{lastIssuedInvite.inviteUrl}</p>
                </div>
              )}

              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {invitations.map((inv) => {
                  const isUsed = Boolean(inv.acceptedAt);
                  const isRevoked = Boolean(inv.revokedAt);
                  return (
                    <div
                      key={inv.id}
                      className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/80 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="text-slate-200 font-mono truncate">{inv.email}</p>
                        <p className="text-[10px] text-slate-400">
                          Role: {inv.role} • Expires {new Date(inv.expiresAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                            isUsed
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : isRevoked
                                ? 'bg-red-500/20 text-red-300'
                                : 'bg-blue-500/20 text-blue-300'
                          }`}
                        >
                          {isUsed ? 'ACCEPTED' : isRevoked ? 'REVOKED' : 'ACTIVE'}
                        </span>
                        {!isUsed && !isRevoked && (
                          <>
                            <button
                              type="button"
                              disabled={actionBusyId === inv.id}
                              onClick={() => handleResendInvitation(inv)}
                              title="Re-issue code & send invitation email"
                              className="p-1 text-slate-400 hover:text-blue-300 transition-colors disabled:opacity-50"
                            >
                              <Send className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={actionBusyId === inv.id}
                              onClick={() => handleRevokeInvitation(inv.id)}
                              title="Revoke invitation"
                              className="p-1 text-slate-400 hover:text-red-300 transition-colors disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Real User Directory & Role Assignment Table */}
      {(showAll || activeTab === 'users') && (
        <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-400" />
                Enterprise User Directory &amp; Role Assignment
              </h2>
              <p className="text-xs text-slate-400">
                Manage live Prisma user accounts, assign roles, inspect details, and toggle activation status
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
              >
                <option value="ALL">All Roles</option>
                {ASSIGNABLE_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <div className="relative">
                <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search users..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9 pr-4 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 font-medium">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Assigned Role</th>
                  <th className="py-3 px-4">Account Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredUsers.map((usr) => {
                  const isSelf = currentUser?.id === usr.id;
                  return (
                    <tr key={usr.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-3 px-4 font-medium text-white">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-300 font-bold text-[10px]">
                            {(usr.firstName?.[0] || usr.email[0]).toUpperCase()}
                          </div>
                          <span>
                            {usr.firstName} {usr.lastName}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-300 font-mono">{usr.email}</td>
                      <td className="py-3 px-4">
                        <select
                          aria-label={`Role for ${usr.email}`}
                          disabled={isSelf || actionBusyId === usr.id}
                          value={usr.role}
                          onChange={(e) => handleRoleChange(usr.id, e.target.value as UserRole)}
                          className="rounded-lg bg-slate-900 border border-slate-700 px-2 py-1 text-[11px] font-mono text-purple-300 focus:outline-none focus:border-blue-500 disabled:opacity-60"
                        >
                          {!ASSIGNABLE_ROLES.includes(usr.role) && (
                            <option value={usr.role}>{usr.role}</option>
                          )}
                          {ASSIGNABLE_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 ${
                            usr.isActive ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              usr.isActive ? 'bg-emerald-500' : 'bg-amber-500'
                            }`}
                          />
                          {usr.accountStatus || (usr.isActive ? 'ACTIVE' : 'INACTIVE')}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setInspectUser(usr)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px]"
                          >
                            <Eye className="w-3 h-3" />
                            Details
                          </button>
                          <button
                            type="button"
                            disabled={isSelf || actionBusyId === usr.id}
                            onClick={() => handleToggleUserStatus(usr)}
                            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] transition-colors disabled:opacity-50"
                          >
                            {isSelf ? 'Current Admin' : usr.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Organizations View */}
      {(showAll || activeTab === 'organizations') && (
        <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <Building2 className="w-4 h-4 text-cyan-400" />
                Organizations &amp; Departments Overview
              </h2>
              <p className="text-xs text-slate-400">
                Active organizations derived from job postings and recruiter accounts
              </p>
            </div>
            <Link
              href="/jobs?action=create"
              className="px-3 py-1.5 rounded-lg bg-blue-600/20 border border-blue-500/30 text-blue-300 text-xs hover:bg-blue-600/30"
            >
              + Post for Organization
            </Link>
          </div>
          {organizations.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No organizations found.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              {organizations.map((org) => (
                <div key={org.name} className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
                  <p className="font-semibold text-white text-sm">{org.name}</p>
                  <p className="text-slate-400">
                    {org.openJobs} Open / {org.jobs} Total Jobs • {org.users} Staff Accounts
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {(org.departments || []).map((d: string) => (
                      <span
                        key={d}
                        className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300 text-[10px]"
                      >
                        {d}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Role & Permission Matrix */}
      {(showAll || activeTab === 'permissions') && (
        <div className="glass-panel p-6 rounded-2xl border border-slate-800 space-y-4">
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-400" />
            Role-Based Permission Matrix
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {permissionMatrix.map((entry) => (
              <div key={entry.role} className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-indigo-300">{entry.role}</span>
                  <span className="text-[11px] text-slate-400">{entry.scope}</span>
                </div>
                <ul className="space-y-1 text-slate-300">
                  {(entry.permissions || []).map((p: string) => (
                    <li key={p} className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Audit Logs & System Monitoring / Settings */}
      {(showAll || activeTab === 'audit' || activeTab === 'settings') && (
        <div className={`grid grid-cols-1 ${showAll ? 'lg:grid-cols-2' : ''} gap-6`}>
          {(showAll || activeTab === 'audit') && (
            <div className="glass-panel p-6 rounded-2xl border border-slate-800">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <FileText className="w-4 h-4 text-purple-400" />
                  Security Audit Logs
                </h3>
                <span className="text-[11px] text-slate-400 font-mono">
                  {auditLogs.length} Recent Events
                </span>
              </div>
              <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                {auditLogs.length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">
                    No security audit events recorded yet.
                  </p>
                ) : (
                  auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-purple-300 font-semibold">{log.event}</span>
                        <span className="text-[10px] text-slate-400">
                          {new Date(log.timestamp).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-slate-300">
                        User: <span className="text-slate-200 font-mono">{log.userEmail || 'Anonymous'}</span> • Role:{' '}
                        <span className="text-slate-200">{log.role || '—'}</span>
                      </p>
                      {log.reason && <p className="text-[11px] text-slate-400">{log.reason}</p>}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {(showAll || activeTab === 'settings') && (
            <div className="glass-panel p-6 rounded-2xl border border-slate-800">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Server className="w-4 h-4 text-emerald-400" />
                  System Settings &amp; Security Health
                </h3>
                <span className="text-[11px] text-emerald-400 font-mono">All systems nominal</span>
              </div>
              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between">
                  <span className="text-slate-300 flex items-center gap-2">
                    <Database className="w-4 h-4 text-blue-400" />
                    Prisma ORM &amp; SQLite Database (dev.db)
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono">
                    Connected
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between">
                  <span className="text-slate-300 flex items-center gap-2">
                    <Lock className="w-4 h-4 text-amber-400" />
                    HTTP-Only Cookie Auth + Role Match Enforcement
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono">
                    Active
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between">
                  <span className="text-slate-300 flex items-center gap-2">
                    <Activity className="w-4 h-4 text-purple-400" />
                    Platform Activity Totals
                  </span>
                  <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 font-mono">
                    {overview?.platform.totalJobs ?? 0} Jobs • {overview?.platform.totalApplications ?? 0} Apps • {overview?.platform.totalInterviews ?? 0} Interviews
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* User Details Modal */}
      {inspectUser && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="glass-panel w-full max-w-lg bg-slate-900 border border-slate-700 rounded-2xl p-6 relative space-y-4 text-xs my-6">
            <button
              type="button"
              onClick={() => setInspectUser(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-lg font-bold text-white">User Account Details</h3>
            <div className="space-y-2 text-slate-300">
              <p><strong>Name:</strong> {inspectUser.firstName} {inspectUser.lastName}</p>
              <p><strong>Email:</strong> {inspectUser.email}</p>
              <p><strong>Phone:</strong> {inspectUser.phone || '—'}</p>
              <p><strong>Role:</strong> {inspectUser.role}</p>
              <p><strong>Account Status:</strong> {inspectUser.accountStatus || 'ACTIVE'}</p>
              <p><strong>Approved By:</strong> {inspectUser.approvedBy || 'Self / Seeded'}</p>
              <p><strong>Candidate Profile ID:</strong> {inspectUser.candidateId || '—'}</p>
            </div>

            {inspectUser.candidateId && (
              <div className="pt-3 border-t border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold text-cyan-300 uppercase tracking-wider">
                    Linked Candidate Profile
                  </h4>
                  <Link
                    href="/candidates"
                    onClick={() => setInspectUser(null)}
                    className="text-[11px] text-blue-400 hover:underline"
                  >
                    Open Candidate Directory
                  </Link>
                </div>
                {loadingInspectCandidate ? (
                  <p className="text-slate-400">Loading candidate profile...</p>
                ) : inspectCandidate ? (
                  <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2 text-slate-300">
                    <div className="grid grid-cols-2 gap-2">
                      <p><strong>Pipeline Status:</strong> {inspectCandidate.status}</p>
                      <p><strong>Experience:</strong> {inspectCandidate.experience ?? 0} yrs</p>
                      <p><strong>Location:</strong> {inspectCandidate.location || 'Remote'}</p>
                      <p><strong>AI Fit Score:</strong> {inspectCandidate.score ?? 0}/100</p>
                    </div>
                    <div>
                      <strong className="block mb-1">Skills:</strong>
                      <div className="flex flex-wrap gap-1">
                        {normalizeSkills(inspectCandidate.skills).length > 0 ? (
                          normalizeSkills(inspectCandidate.skills).map((s, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 border border-blue-500/30 text-[10px]"
                            >
                              {s}
                            </span>
                          ))
                        ) : (
                          <span className="text-slate-400">No skills recorded</span>
                        )}
                      </div>
                    </div>
                    {inspectCandidate.applications && inspectCandidate.applications.length > 0 && (
                      <div>
                        <strong className="block mb-1">
                          Applications ({inspectCandidate.applications.length}):
                        </strong>
                        <ul className="space-y-1">
                          {inspectCandidate.applications.map((a) => (
                            <li key={a.id} className="flex items-center justify-between text-[11px]">
                              <span>{a.job?.title || 'Job Opening'}</span>
                              <span className="font-mono text-cyan-300">{a.status}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {inspectCandidate.resumeText && (
                      <div>
                        <strong className="block mb-1">Resume Extract:</strong>
                        <p className="text-[11px] text-slate-400 max-h-28 overflow-y-auto whitespace-pre-wrap">
                          {inspectCandidate.resumeText}
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-amber-300">Unable to load linked candidate record.</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

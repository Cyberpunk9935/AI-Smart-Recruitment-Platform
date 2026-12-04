'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  Clock,
  KeyRound,
  Mail,
  Phone,
  ShieldAlert,
  User,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { SelectableRole } from '@/types';
import AuthLayout from './AuthLayout';
import FormError from './FormError';
import LoadingButton from './LoadingButton';
import PasswordInput from './PasswordInput';
import PasswordStrengthIndicator from './PasswordStrengthIndicator';
import RoleSelector from './RoleSelector';
import {
  evaluatePasswordStrength,
  getDashboardRouteForRole,
  parseSelectableRole,
} from './authUtils';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface RegisterFieldErrors {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  password?: string;
  confirmPassword?: string;
  invitationCode?: string;
  verificationCode?: string;
  acceptTerms?: string;
}

export function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoading: authLoading, register } = useAuth();

  const [selectedRole, setSelectedRole] = useState<SelectableRole>(
    parseSelectableRole(searchParams.get('role'))
  );
  const [staffRegMode, setStaffRegMode] = useState<'REQUEST' | 'INVITE'>(
    searchParams.get('invite') ? 'INVITE' : 'REQUEST'
  );
  const [requestedSubRole, setRequestedSubRole] = useState<'RECRUITER' | 'HR'>('RECRUITER');
  const [invitationCode, setInvitationCode] = useState(searchParams.get('invite') || '');
  const [invitationStatus, setInvitationStatus] = useState<{
    checked: boolean;
    valid: boolean;
    role?: string;
  }>({ checked: false, valid: false });
  const [approvalNotes, setApprovalNotes] = useState('');

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [verificationCode, setVerificationCode] = useState('');
  const [verificationSent, setVerificationSent] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [verificationNotice, setVerificationNotice] = useState<string | null>(null);

  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [pendingSubmitted, setPendingSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const inviteParam = searchParams.get('invite');
    const roleParam = searchParams.get('role');
    const emailParam = searchParams.get('email');

    if (roleParam) setSelectedRole(parseSelectableRole(roleParam));
    if (emailParam) setEmail(emailParam);
    if (inviteParam) {
      setInvitationCode(inviteParam);
      setStaffRegMode('INVITE');
      api
        .validateInvitation(inviteParam, emailParam || undefined)
        .then((res) => {
          setInvitationStatus({ checked: true, valid: res.valid, role: res.role });
        })
        .catch(() => setInvitationStatus({ checked: true, valid: false }));
    }
  }, [searchParams]);

  useEffect(() => {
    if (!authLoading && user && !successMessage && !pendingSubmitted) {
      router.replace(getDashboardRouteForRole(user.role));
    }
  }, [authLoading, user, successMessage, pendingSubmitted, router]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const handleSendVerificationCode = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
      setFieldErrors((prev) => ({
        ...prev,
        email: 'Please enter a valid email address before requesting a verification code.',
      }));
      return false;
    }

    try {
      setSendingCode(true);
      setFormError(null);
      setVerificationNotice(null);
      const res = await api.sendCandidateVerificationCode({
        email: trimmedEmail,
        firstName: firstName.trim() || undefined,
      });

      setVerificationSent(true);
      setResendCooldown(30);
      setFieldErrors((prev) => ({ ...prev, email: undefined, verificationCode: undefined }));

      if (res.emailDelivery?.status === 'FAILED') {
        setFormError(
          `Could not deliver verification email via Brevo: ${res.emailDelivery.error || 'Please verify sender configuration.'}`
        );
        return false;
      }

      setVerificationNotice(
        `A 6-digit verification code has been sent to ${trimmedEmail}. Enter it below to verify your email and complete registration.`
      );
      return true;
    } catch (err: any) {
      setFormError(err?.message || 'Failed to send verification code. Please try again.');
      return false;
    } finally {
      setSendingCode(false);
    }
  };

  const isStaffRole = selectedRole === 'HR_RECRUITER' || selectedRole === 'INTERVIEWER';

  const handleVerifyInvite = async () => {
    if (!invitationCode.trim()) return;
    try {
      const res = await api.validateInvitation(
        invitationCode.trim(),
        email.trim() || undefined
      );
      setInvitationStatus({ checked: true, valid: res.valid, role: res.role });
      if (!res.valid) {
        setFieldErrors((prev) => ({
          ...prev,
          invitationCode: 'Invalid, expired, or email-mismatched invitation code.',
        }));
      } else {
        setFieldErrors((prev) => ({ ...prev, invitationCode: undefined }));
      }
    } catch {
      setInvitationStatus({ checked: true, valid: false });
    }
  };

  const validate = (): boolean => {
    const errors: RegisterFieldErrors = {};
    const trimmedFirst = firstName.trim();
    const trimmedLast = lastName.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedFirst) {
      errors.firstName = 'First name is required.';
    }
    if (!trimmedLast) {
      errors.lastName = 'Last name is required.';
    }
    if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.';
    }
    if (trimmedPhone && !/^[+\d\s().-]{7,20}$/.test(trimmedPhone)) {
      errors.phone = 'Please enter a valid mobile number.';
    }

    if (isStaffRole && staffRegMode === 'INVITE' && !invitationCode.trim()) {
      errors.invitationCode = 'Please enter your administrator-issued invitation code.';
    }

    const strength = evaluatePasswordStrength(password, trimmedEmail);
    if (!strength.isValid) {
      errors.password = 'Your password does not meet the security requirements.';
    }

    if (password !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    if (!acceptTerms) {
      errors.acceptTerms = 'You must accept the Terms of Service and Privacy Policy.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccessMessage(null);

    if (selectedRole === 'ADMIN') {
      setFormError(
        'Administrator accounts are managed by authorized system administrators. Please contact your administrator to request access.'
      );
      return;
    }

    if (!validate()) {
      return;
    }

    if (selectedRole === 'CANDIDATE') {
      if (!verificationSent) {
        await handleSendVerificationCode();
        return;
      }
      if (!/^\d{6}$/.test(verificationCode.trim())) {
        setFieldErrors((prev) => ({
          ...prev,
          verificationCode: 'Please enter the 6-digit verification code sent to your email.',
        }));
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const result = await register({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        password,
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        selectedRole,
        ...(selectedRole === 'CANDIDATE'
          ? { verificationCode: verificationCode.trim() }
          : {}),
        ...(selectedRole === 'HR_RECRUITER' ? { requestedSubRole } : {}),
        ...(isStaffRole && staffRegMode === 'INVITE'
          ? { invitationCode: invitationCode.trim() }
          : {}),
        ...(isStaffRole && staffRegMode === 'REQUEST' && approvalNotes.trim()
          ? { approvalNotes: approvalNotes.trim() }
          : {}),
      });

      if (result.pendingApproval) {
        setPendingSubmitted(true);
        setSuccessMessage(
          result.message ||
            'Your access request has been submitted and is pending administrator approval.'
        );
        return;
      }

      setSuccessMessage('Account created successfully.');
      setTimeout(() => {
        router.push(getDashboardRouteForRole(result.user.role));
      }, 700);
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Unable to create your account. Please verify your details and try again.';
      setFormError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitButtonLabel =
    selectedRole === 'CANDIDATE'
      ? verificationSent
        ? 'Verify Code & Create Account'
        : 'Send Verification Code & Continue'
      : staffRegMode === 'INVITE'
        ? `Activate ${selectedRole === 'HR_RECRUITER' ? 'HR / Recruiter' : 'Interviewer'} Account`
        : `Request ${selectedRole === 'HR_RECRUITER' ? 'HR / Recruiter' : 'Interviewer'} Access`;

  return (
    <AuthLayout mode="register" selectedRole={selectedRole}>
      <div className="w-full mx-auto">
        <div className="relative overflow-hidden rounded-3xl bg-[#FFFDF7]/70 backdrop-blur-xl border border-[#D4AF37]/45 ring-1 ring-inset ring-white/80 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.16),0_0_28px_-6px_rgba(212,175,55,0.2)] p-5 sm:p-7">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-10 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#D4AF37]/80 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-14 bottom-0 h-px bg-gradient-to-r from-transparent via-[#D4AF37]/45 to-transparent"
          />
          <div className="mb-4">
            <h2 className="text-2xl font-bold tracking-tight text-[#0F172A]">
              Create Your Account
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#64748B]">
              Get started with your recruitment journey.
            </p>
          </div>

          <div className="mb-4">
            <RoleSelector
              value={selectedRole}
              onChange={(role) => {
                setSelectedRole(role);
                setFormError(null);
                setSuccessMessage(null);
                setPendingSubmitted(false);
              }}
              disabled={isSubmitting}
            />
          </div>

          {selectedRole === 'ADMIN' ? (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 sm:p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0F172A] text-white">
                  <ShieldAlert className="h-4.5 w-4.5" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-sm font-semibold text-[#0F172A]">
                    Restricted Administrator Access
                  </h3>
                  <p className="text-xs leading-relaxed text-[#334155]">
                    Administrator accounts are managed by authorized system administrators. Please contact your administrator to request access.
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <Link
                  href="/login?role=ADMIN"
                  className="flex-1 inline-flex items-center justify-center rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-[#1D4ED8] transition-colors"
                >
                  Sign In as Administrator
                </Link>
                <button
                  type="button"
                  onClick={() => setSelectedRole('CANDIDATE')}
                  className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-medium text-[#1E293B] hover:bg-slate-50 transition-colors"
                >
                  Register as Candidate
                </button>
              </div>
            </div>
          ) : pendingSubmitted ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 space-y-3"
            >
              <div className="flex items-start gap-3">
                <Clock className="h-5 w-5 text-[#10B981] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-[#065F46]">
                    Access Request Pending Administrator Approval
                  </h3>
                  <p className="text-xs leading-relaxed text-[#047857]">
                    {successMessage} Once approved by an administrator, you can sign in using your selected role.
                  </p>
                </div>
              </div>
              <div className="pt-2 flex items-center gap-2.5">
                <Link
                  href={`/login?role=${selectedRole}`}
                  className="inline-flex items-center justify-center rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
                >
                  Go to Sign In
                </Link>
              </div>
            </div>
          ) : (
            <>
              {isStaffRole && (
                <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2.5">
                  <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-200/70 p-1">
                    <button
                      type="button"
                      onClick={() => setStaffRegMode('REQUEST')}
                      className={`rounded-md py-1.5 px-2 text-[11px] font-semibold transition-all ${
                        staffRegMode === 'REQUEST'
                          ? 'bg-white text-[#0F172A] shadow-xs'
                          : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      Request Access
                    </button>
                    <button
                      type="button"
                      onClick={() => setStaffRegMode('INVITE')}
                      className={`rounded-md py-1.5 px-2 text-[11px] font-semibold transition-all ${
                        staffRegMode === 'INVITE'
                          ? 'bg-white text-[#0F172A] shadow-xs'
                          : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      Use Invitation Code
                    </button>
                  </div>

                  {staffRegMode === 'REQUEST' ? (
                    <div className="space-y-2">
                      <p className="text-[11px] text-[#475569] leading-snug">
                        Submitting creates a pending request. An administrator must approve your account before dashboard access is enabled.
                      </p>
                      {selectedRole === 'HR_RECRUITER' && (
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-medium text-[#475569]">Team role:</span>
                          {(['RECRUITER', 'HR'] as const).map((sub) => (
                            <button
                              key={sub}
                              type="button"
                              onClick={() => setRequestedSubRole(sub)}
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                                requestedSubRole === sub
                                  ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]'
                                  : 'border-slate-200 bg-white text-[#64748B]'
                              }`}
                            >
                              {sub === 'RECRUITER' ? 'Recruiter' : 'HR Manager'}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <label
                        htmlFor="register-invite-code"
                        className="block text-[11px] font-semibold text-[#1E293B]"
                      >
                        Administrator Invitation Code
                      </label>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <KeyRound className="h-3.5 w-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="register-invite-code"
                            type="text"
                            value={invitationCode}
                            onChange={(e) => {
                              setInvitationCode(e.target.value);
                              setInvitationStatus({ checked: false, valid: false });
                              if (fieldErrors.invitationCode) {
                                setFieldErrors((p) => ({ ...p, invitationCode: undefined }));
                              }
                            }}
                            placeholder="INV-XXXXXXXXXXXXXXXX"
                            className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleVerifyInvite}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-[#1E293B] hover:bg-slate-100"
                        >
                          Verify
                        </button>
                      </div>
                      {invitationStatus.checked && invitationStatus.valid && (
                        <p className="text-[11px] text-[#10B981] font-medium flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3" />
                          Verified invitation for {invitationStatus.role}
                        </p>
                      )}
                      {fieldErrors.invitationCode && (
                        <p className="text-[11px] text-[#EF4444] font-medium">
                          {fieldErrors.invitationCode}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              <FormError message={formError} variant="error" id="register-form-error" />
              <FormError message={successMessage} variant="success" id="register-form-success" />

              <form onSubmit={handleSubmit} noValidate className="mt-3 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="register-first-name"
                      className="block text-xs font-semibold text-[#1E293B] mb-1"
                    >
                      First Name
                    </label>
                    <div className="relative">
                      <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-[#64748B]">
                        <User className="h-3.5 w-3.5" aria-hidden="true" />
                      </div>
                      <input
                        id="register-first-name"
                        name="firstName"
                        type="text"
                        autoComplete="given-name"
                        required
                        disabled={isSubmitting}
                        value={firstName}
                        onChange={(e) => {
                          setFirstName(e.target.value);
                          if (fieldErrors.firstName) {
                            setFieldErrors((prev) => ({ ...prev, firstName: undefined }));
                          }
                        }}
                        placeholder="Alex"
                        aria-invalid={Boolean(fieldErrors.firstName)}
                        aria-describedby={fieldErrors.firstName ? 'register-first-name-error' : undefined}
                        className={`w-full rounded-xl border bg-white pl-9 pr-3 py-2 text-sm text-[#1E293B] placeholder:text-slate-400 shadow-xs transition-all focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] disabled:bg-slate-50 ${
                          fieldErrors.firstName
                            ? 'border-[#EF4444] focus:border-[#EF4444] focus:ring-[#EF4444]/20'
                            : 'border-slate-300 hover:border-slate-400'
                        }`}
                      />
                    </div>
                    {fieldErrors.firstName && (
                      <p id="register-first-name-error" className="mt-1 text-[11px] font-medium text-[#EF4444]" role="alert">
                        {fieldErrors.firstName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="register-last-name"
                      className="block text-xs font-semibold text-[#1E293B] mb-1"
                    >
                      Last Name
                    </label>
                    <div className="relative">
                      <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-[#64748B]">
                        <User className="h-3.5 w-3.5" aria-hidden="true" />
                      </div>
                      <input
                        id="register-last-name"
                        name="lastName"
                        type="text"
                        autoComplete="family-name"
                        required
                        disabled={isSubmitting}
                        value={lastName}
                        onChange={(e) => {
                          setLastName(e.target.value);
                          if (fieldErrors.lastName) {
                            setFieldErrors((prev) => ({ ...prev, lastName: undefined }));
                          }
                        }}
                        placeholder="Morgan"
                        aria-invalid={Boolean(fieldErrors.lastName)}
                        aria-describedby={fieldErrors.lastName ? 'register-last-name-error' : undefined}
                        className={`w-full rounded-xl border bg-white pl-9 pr-3 py-2 text-sm text-[#1E293B] placeholder:text-slate-400 shadow-xs transition-all focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] disabled:bg-slate-50 ${
                          fieldErrors.lastName
                            ? 'border-[#EF4444] focus:border-[#EF4444] focus:ring-[#EF4444]/20'
                            : 'border-slate-300 hover:border-slate-400'
                        }`}
                      />
                    </div>
                    {fieldErrors.lastName && (
                      <p id="register-last-name-error" className="mt-1 text-[11px] font-medium text-[#EF4444]" role="alert">
                        {fieldErrors.lastName}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="register-email"
                      className="block text-xs font-semibold text-[#1E293B] mb-1"
                    >
                      Email Address
                    </label>
                    <div className="relative">
                      <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-[#64748B]">
                        <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                      </div>
                      <input
                        id="register-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        required
                        disabled={isSubmitting}
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (verificationSent) {
                            setVerificationSent(false);
                            setVerificationCode('');
                            setVerificationNotice(null);
                          }
                          if (fieldErrors.email) {
                            setFieldErrors((prev) => ({ ...prev, email: undefined }));
                          }
                        }}
                        placeholder="alex@company.com"
                        aria-invalid={Boolean(fieldErrors.email)}
                        aria-describedby={fieldErrors.email ? 'register-email-error' : undefined}
                        className={`w-full rounded-xl border bg-white pl-9 pr-3 py-2 text-sm text-[#1E293B] placeholder:text-slate-400 shadow-xs transition-all focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] disabled:bg-slate-50 ${
                          fieldErrors.email
                            ? 'border-[#EF4444] focus:border-[#EF4444] focus:ring-[#EF4444]/20'
                            : 'border-slate-300 hover:border-slate-400'
                        }`}
                      />
                    </div>
                    {fieldErrors.email && (
                      <p id="register-email-error" className="mt-1 text-[11px] font-medium text-[#EF4444]" role="alert">
                        {fieldErrors.email}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="register-phone"
                      className="flex items-center justify-between text-xs font-semibold text-[#1E293B] mb-1"
                    >
                      <span>Mobile Number</span>
                      <span className="text-[10px] font-normal text-[#64748B]">Optional</span>
                    </label>
                    <div className="relative">
                      <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-[#64748B]">
                        <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                      </div>
                      <input
                        id="register-phone"
                        name="phone"
                        type="tel"
                        autoComplete="tel"
                        disabled={isSubmitting}
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value);
                          if (fieldErrors.phone) {
                            setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                          }
                        }}
                        placeholder="+1 555 234 5678"
                        aria-invalid={Boolean(fieldErrors.phone)}
                        aria-describedby={fieldErrors.phone ? 'register-phone-error' : undefined}
                        className={`w-full rounded-xl border bg-white pl-9 pr-3 py-2 text-sm text-[#1E293B] placeholder:text-slate-400 shadow-xs transition-all focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] disabled:bg-slate-50 ${
                          fieldErrors.phone
                            ? 'border-[#EF4444] focus:border-[#EF4444] focus:ring-[#EF4444]/20'
                            : 'border-slate-300 hover:border-slate-400'
                        }`}
                      />
                    </div>
                    {fieldErrors.phone && (
                      <p id="register-phone-error" className="mt-1 text-[11px] font-medium text-[#EF4444]" role="alert">
                        {fieldErrors.phone}
                      </p>
                    )}
                  </div>
                </div>

                {isStaffRole && staffRegMode === 'REQUEST' && (
                  <div>
                    <label
                      htmlFor="register-notes"
                      className="flex items-center justify-between text-xs font-semibold text-[#1E293B] mb-1"
                    >
                      <span>Department / Reason for Access</span>
                      <span className="text-[10px] font-normal text-[#64748B]">Optional</span>
                    </label>
                    <input
                      id="register-notes"
                      name="approvalNotes"
                      type="text"
                      value={approvalNotes}
                      onChange={(e) => setApprovalNotes(e.target.value)}
                      placeholder="e.g., Talent Acquisition Team / Technical Panelist"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#1E293B] placeholder:text-slate-400 shadow-xs focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                    />
                  </div>
                )}

                <div>
                  <PasswordInput
                    id="register-password"
                    name="password"
                    label="Password"
                    value={password}
                    onFocus={() => setPasswordFocused(true)}
                    onBlur={() => setPasswordFocused(false)}
                    onChange={(val) => {
                      setPassword(val);
                      if (fieldErrors.password) {
                        setFieldErrors((prev) => ({ ...prev, password: undefined }));
                      }
                    }}
                    placeholder="Create a strong password"
                    autoComplete="new-password"
                    required
                    disabled={isSubmitting}
                    error={fieldErrors.password}
                    ariaDescribedBy="register-password-strength"
                  />
                  <div id="register-password-strength">
                    <PasswordStrengthIndicator
                      password={password}
                      email={email}
                      expanded={passwordFocused}
                    />
                  </div>
                </div>

                <PasswordInput
                  id="register-confirm-password"
                  name="confirmPassword"
                  label="Confirm Password"
                  value={confirmPassword}
                  onChange={(val) => {
                    setConfirmPassword(val);
                    if (fieldErrors.confirmPassword) {
                      setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                    }
                  }}
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  required
                  disabled={isSubmitting}
                  error={
                    fieldErrors.confirmPassword ||
                    (confirmPassword && password !== confirmPassword
                      ? 'Passwords do not match.'
                      : undefined)
                  }
                />

                <div className="pt-0.5">
                  <label
                    htmlFor="register-terms"
                    className="flex items-start gap-2.5 cursor-pointer select-none"
                  >
                    <input
                      id="register-terms"
                      name="acceptTerms"
                      type="checkbox"
                      checked={acceptTerms}
                      disabled={isSubmitting}
                      onChange={(e) => {
                        setAcceptTerms(e.target.checked);
                        if (fieldErrors.acceptTerms) {
                          setFieldErrors((prev) => ({ ...prev, acceptTerms: undefined }));
                        }
                      }}
                      aria-invalid={Boolean(fieldErrors.acceptTerms)}
                      aria-describedby={fieldErrors.acceptTerms ? 'register-terms-error' : undefined}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/30 cursor-pointer accent-[#2563EB]"
                    />
                    <span className="text-xs leading-relaxed text-[#475569]">
                      I agree to the{' '}
                      <Link
                        href="/terms"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-[#2563EB] hover:underline"
                      >
                        Terms and Conditions
                      </Link>{' '}
                      and{' '}
                      <Link
                        href="/privacy"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-[#2563EB] hover:underline"
                      >
                        Privacy Policy
                      </Link>
                      .
                    </span>
                  </label>
                  {fieldErrors.acceptTerms && (
                    <p id="register-terms-error" className="mt-1 text-[11px] font-medium text-[#EF4444]" role="alert">
                      {fieldErrors.acceptTerms}
                    </p>
                  )}
                </div>

                {selectedRole === 'CANDIDATE' && (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#0F172A] flex items-center gap-1.5">
                          <KeyRound className="h-3.5 w-3.5 text-[#4F46E5]" aria-hidden="true" />
                          Email Verification Required
                        </p>
                        <p className="text-[11px] text-[#475569]">
                          We send a 6-digit code to verify your email address before activating your account.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={sendingCode || isSubmitting || resendCooldown > 0}
                        onClick={handleSendVerificationCode}
                        className="shrink-0 rounded-lg border border-indigo-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-[#4338CA] hover:bg-indigo-50 disabled:opacity-50 transition-colors"
                      >
                        {sendingCode
                          ? 'Sending...'
                          : resendCooldown > 0
                            ? `Resend (${resendCooldown}s)`
                            : verificationSent
                              ? 'Resend Code'
                              : 'Send Verification Code'}
                      </button>
                    </div>

                    {verificationNotice && (
                      <p className="text-[11px] font-medium text-[#047857] bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                        {verificationNotice}
                      </p>
                    )}

                    {verificationSent && (
                      <div>
                        <label
                          htmlFor="register-verification-code"
                          className="block text-xs font-semibold text-[#1E293B] mb-1"
                        >
                          6-Digit Verification Code
                        </label>
                        <input
                          id="register-verification-code"
                          name="verificationCode"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          disabled={isSubmitting}
                          value={verificationCode}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                            setVerificationCode(digits);
                            if (fieldErrors.verificationCode) {
                              setFieldErrors((prev) => ({ ...prev, verificationCode: undefined }));
                            }
                          }}
                          placeholder="Enter 6-digit code"
                          aria-invalid={Boolean(fieldErrors.verificationCode)}
                          className={`w-full rounded-xl border bg-white px-3.5 py-2 text-center font-mono text-base font-bold tracking-[0.35em] text-[#0F172A] placeholder:text-slate-400 placeholder:text-xs placeholder:tracking-normal placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] ${
                            fieldErrors.verificationCode
                              ? 'border-[#EF4444] focus:border-[#EF4444]'
                              : 'border-slate-300'
                          }`}
                        />
                        {fieldErrors.verificationCode && (
                          <p className="mt-1 text-[11px] font-medium text-[#EF4444]" role="alert">
                            {fieldErrors.verificationCode}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <LoadingButton
                  type="submit"
                  isLoading={isSubmitting || sendingCode}
                  loadingText={
                    sendingCode
                      ? 'Sending verification code...'
                      : isStaffRole && staffRegMode === 'REQUEST'
                        ? 'Submitting request...'
                        : 'Creating account...'
                  }
                  className="mt-1"
                >
                  {submitButtonLabel}
                </LoadingButton>
              </form>
            </>
          )}

          <div className="mt-5 pt-4 border-t border-slate-100 text-center">
            <p className="text-xs sm:text-sm text-[#64748B]">
              Already have an account?{' '}
              <Link
                href={`/login?role=${selectedRole}`}
                className="font-semibold text-[#2563EB] hover:text-[#1D4ED8] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded px-0.5"
              >
                Sign In
              </Link>
            </p>
          </div>
        </div>
      </div>
    </AuthLayout>
  );
}

'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AlertTriangle, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { api } from '@/lib/api';
import FormError from './FormError';
import LoadingButton from './LoadingButton';
import PasswordInput from './PasswordInput';
import PasswordStrengthIndicator from './PasswordStrengthIndicator';
import { evaluatePasswordStrength } from './authUtils';

type TokenState = 'checking' | 'valid' | 'invalid';

export function ResetPasswordForm({ surface = 'light' }: { surface?: 'light' | 'dark-glass' }) {
  const isDark = surface === 'dark-glass';
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [tokenState, setTokenState] = useState<TokenState>('checking');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    password?: string;
    confirmPassword?: string;
  }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    let active = true;

    async function verifyToken() {
      if (!token) {
        if (active) setTokenState('invalid');
        return;
      }

      try {
        const res = await api.validateResetToken(token);
        if (active) {
          setTokenState(res.valid ? 'valid' : 'invalid');
        }
      } catch {
        if (active) {
          setTokenState('invalid');
        }
      }
    }

    verifyToken();
    return () => {
      active = false;
    };
  }, [token]);

  const validate = (): boolean => {
    const errors: { password?: string; confirmPassword?: string } = {};
    const strength = evaluatePasswordStrength(password);

    if (!strength.isValid) {
      errors.password = 'Your password does not meet the security requirements.';
    }
    if (password !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!validate()) {
      return;
    }

    setIsSubmitting(true);
    try {
      await api.resetPassword(token, password);
      setIsSuccess(true);
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'This password reset link is invalid or has expired.';
      setFormError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-[440px] mx-auto auth-fade-up">
      <div
        className={
          isDark
            ? 'video-glass-panel rounded-2xl p-6 sm:p-8'
            : 'bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-8'
        }
      >
        {tokenState === 'checking' && (
          <div className="py-10 flex flex-col items-center justify-center text-center space-y-3">
            <Loader2
              className={`h-8 w-8 animate-spin ${isDark ? 'text-[#C89B3C]' : 'text-[#2563EB]'}`}
              aria-hidden="true"
            />
            <p className={`text-sm font-medium ${isDark ? 'text-[#F4F4F5]' : 'text-[#1E293B]'}`}>
              Verifying your password reset link...
            </p>
          </div>
        )}

        {tokenState === 'invalid' && (
          <div className="text-center py-4 space-y-4">
            <div
              className={`mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl border ${
                isDark
                  ? 'bg-[#2A1014]/90 text-[#FCA5A5] border-[#F87171]/35'
                  : 'bg-red-50 text-[#EF4444] border-red-100'
              }`}
            >
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h2 className={`text-xl font-bold tracking-tight ${isDark ? 'text-[#F8FAFC]' : 'text-[#0F172A]'}`}>
                Invalid or Expired Reset Link
              </h2>
              <p className={`mt-2 text-sm leading-relaxed ${isDark ? 'text-[#D4D4D8]' : 'text-[#64748B]'}`}>
                This password reset link has expired, was already used, or is invalid. Please request a new reset link.
              </p>
            </div>
            <div className="pt-2 flex flex-col gap-2.5">
              <Link
                href="/forgot-password"
                className={`w-full inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
                  isDark
                    ? 'bg-[#EDEDED] text-[#111318] hover:bg-white focus-visible:ring-[#C89B3C] focus-visible:ring-offset-[#0E1116]'
                    : 'bg-[#2563EB] text-white hover:bg-[#1D4ED8] focus-visible:ring-[#2563EB] focus-visible:ring-offset-2'
                }`}
              >
                Request a New Reset Link
              </Link>
              <Link
                href="/login"
                className={`w-full inline-flex items-center justify-center rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors ${
                  isDark
                    ? 'border-white/15 bg-[#12161C]/90 text-[#F4F4F5] hover:bg-[#1B2028]'
                    : 'border-slate-300 bg-white text-[#1E293B] hover:bg-slate-50'
                }`}
              >
                Back to Sign In
              </Link>
            </div>
          </div>
        )}

        {tokenState === 'valid' && isSuccess && (
          <div className="text-center py-4 space-y-4" role="status" aria-live="polite">
            <div
              className={`mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl border ${
                isDark
                  ? 'bg-[#0C2119]/90 text-[#4CC38A] border-[#4CC38A]/35'
                  : 'bg-emerald-50 text-[#10B981] border-emerald-100'
              }`}
            >
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h2 className={`text-xl font-bold tracking-tight ${isDark ? 'text-[#F8FAFC]' : 'text-[#0F172A]'}`}>
                Password Reset Complete
              </h2>
              <p className={`mt-2 text-sm leading-relaxed ${isDark ? 'text-[#D4D4D8]' : 'text-[#64748B]'}`}>
                Password reset successfully. All active sessions have been signed out for your security.
              </p>
            </div>
            <div className="pt-2">
              <Link
                href="/login"
                className={`w-full inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
                  isDark
                    ? 'bg-[#EDEDED] text-[#111318] hover:bg-white focus-visible:ring-[#C89B3C] focus-visible:ring-offset-[#0E1116]'
                    : 'bg-[#2563EB] text-white hover:bg-[#1D4ED8] focus-visible:ring-[#2563EB] focus-visible:ring-offset-2'
                }`}
              >
                Return to Sign In
              </Link>
            </div>
          </div>
        )}

        {tokenState === 'valid' && !isSuccess && (
          <>
            <div className="mb-6">
              <div
                className={`mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl border ${
                  isDark
                    ? 'bg-[#090B0E]/90 text-[#C89B3C] border-white/15'
                    : 'bg-blue-50 text-[#2563EB] border-blue-100'
                }`}
              >
                <ShieldCheck className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className={`text-2xl font-bold tracking-tight ${isDark ? 'text-[#F8FAFC]' : 'text-[#0F172A]'}`}>
                Set a New Password
              </h2>
              <p className={`mt-1.5 text-sm ${isDark ? 'text-[#D4D4D8]' : 'text-[#64748B]'}`}>
                Choose a strong password to secure your recruitment account.
              </p>
            </div>

            <FormError
              message={formError}
              variant="error"
              id="reset-password-error"
              surface={surface}
            />

            <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
              <div>
                <PasswordInput
                  id="reset-new-password"
                  name="password"
                  label="New Password"
                  value={password}
                  onChange={(val) => {
                    setPassword(val);
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({ ...prev, password: undefined }));
                    }
                  }}
                  placeholder="Enter new password"
                  autoComplete="new-password"
                  required
                  disabled={isSubmitting}
                  error={fieldErrors.password}
                  ariaDescribedBy="reset-password-strength"
                  surface={surface}
                />
                <div id="reset-password-strength">
                  <PasswordStrengthIndicator password={password} surface={surface} />
                </div>
              </div>

              <PasswordInput
                id="reset-confirm-password"
                name="confirmPassword"
                label="Confirm New Password"
                value={confirmPassword}
                onChange={(val) => {
                  setConfirmPassword(val);
                  if (fieldErrors.confirmPassword) {
                    setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                  }
                }}
                placeholder="Re-enter new password"
                autoComplete="new-password"
                required
                disabled={isSubmitting}
                surface={surface}
                error={
                  fieldErrors.confirmPassword ||
                  (confirmPassword && password !== confirmPassword
                    ? 'Passwords do not match.'
                    : undefined)
                }
              />

              <LoadingButton
                type="submit"
                isLoading={isSubmitting}
                loadingText="Resetting password..."
                className="mt-2"
                surface={surface}
              >
                Reset Password
              </LoadingButton>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

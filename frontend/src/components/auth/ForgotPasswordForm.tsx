'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, KeyRound, Mail } from 'lucide-react';
import { api } from '@/lib/api';
import FormError from './FormError';
import LoadingButton from './LoadingButton';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setEmailError(undefined);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
      setEmailError('Please enter a valid email address.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await api.forgotPassword(trimmedEmail);
      setSubmittedMessage(
        response.message ||
          'If an account exists with this email address, password reset instructions have been sent.'
      );
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Unable to process your request right now. Please try again shortly.';
      setFormError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-[440px] mx-auto auth-fade-up">
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-8">
        <div className="mb-6">
          <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB] border border-blue-100">
            <KeyRound className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Forgot Your Password?
          </h2>
          <p className="mt-1.5 text-sm text-[#64748B]">
            Enter your registered email address to receive password reset instructions.
          </p>
        </div>

        <FormError message={formError} variant="error" id="forgot-password-error" />

        {submittedMessage ? (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-[#10B981]/30 bg-emerald-50/70 p-4 text-sm text-[#065F46]"
          >
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-[#10B981] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-2">
                <p className="font-medium leading-relaxed">{submittedMessage}</p>
                <p className="text-xs text-[#047857]">
                  Please check your inbox and spam folder. Reset links expire after 30 minutes for security.
                </p>
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-emerald-200/70 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setSubmittedMessage(null);
                  setEmail('');
                }}
                className="text-xs font-medium text-[#047857] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981] rounded"
              >
                Try another email
              </button>
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] hover:text-[#2563EB]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to Sign In
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-5">
            <div>
              <label
                htmlFor="forgot-email"
                className="block text-sm font-medium text-[#1E293B] mb-1.5"
              >
                Email Address
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-[#64748B]">
                  <Mail className="h-4 w-4" aria-hidden="true" />
                </div>
                <input
                  id="forgot-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  disabled={isSubmitting}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (emailError) setEmailError(undefined);
                  }}
                  placeholder="name@company.com"
                  aria-invalid={Boolean(emailError)}
                  aria-describedby={emailError ? 'forgot-email-error' : undefined}
                  className={`w-full rounded-xl border bg-white pl-10 pr-4 py-2.5 text-sm text-[#1E293B] placeholder:text-slate-400 shadow-xs transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] disabled:bg-slate-50 ${
                    emailError
                      ? 'border-[#EF4444] focus:border-[#EF4444] focus:ring-[#EF4444]/20'
                      : 'border-slate-300 hover:border-slate-400'
                  }`}
                />
              </div>
              {emailError && (
                <p id="forgot-email-error" className="mt-1.5 text-xs font-medium text-[#EF4444]" role="alert">
                  {emailError}
                </p>
              )}
            </div>

            <LoadingButton
              type="submit"
              isLoading={isSubmitting}
              loadingText="Sending reset link..."
            >
              Send Reset Link
            </LoadingButton>
          </form>
        )}

        <div className="mt-6 pt-5 border-t border-slate-100 text-center">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded px-1"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}

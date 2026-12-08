'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, KeyRound, Mail } from 'lucide-react';
import { api } from '@/lib/api';
import { EMAIL_MAX_LENGTH, sanitizeEmailInput, validateEmail } from '@/lib/validation';
import FormError from './FormError';
import LoadingButton from './LoadingButton';

export function ForgotPasswordForm({ surface = 'light' }: { surface?: 'light' | 'dark-glass' }) {
  const isDark = surface === 'dark-glass';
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
    const nextEmailErr = validateEmail(trimmedEmail, { required: true });
    if (nextEmailErr) {
      setEmailError(nextEmailErr);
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
      <div
        className={
          isDark
            ? 'video-glass-panel rounded-2xl p-6 sm:p-8'
            : 'bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-8'
        }
      >
        <div className="mb-6">
          <div
            className={`mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl border ${
              isDark
                ? 'bg-[#090B0E]/90 text-[#C89B3C] border-white/15'
                : 'bg-blue-50 text-[#2563EB] border-blue-100'
            }`}
          >
            <KeyRound className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2
            className={`text-2xl font-bold tracking-tight ${
              isDark ? 'text-[#F8FAFC]' : 'text-[#0F172A]'
            }`}
          >
            Forgot Your Password?
          </h2>
          <p className={`mt-1.5 text-sm ${isDark ? 'text-[#D4D4D8]' : 'text-[#64748B]'}`}>
            Enter your registered email address to receive password reset instructions.
          </p>
        </div>

        <FormError
          message={formError}
          variant="error"
          id="forgot-password-error"
          surface={surface}
        />

        {submittedMessage ? (
          <div
            role="status"
            aria-live="polite"
            className={`rounded-xl border p-4 text-sm ${
              isDark
                ? 'border-[#4CC38A]/35 bg-[#0C2119]/90 text-[#ECFDF5]'
                : 'border-[#10B981]/30 bg-emerald-50/70 text-[#065F46]'
            }`}
          >
            <div className="flex items-start gap-3">
              <CheckCircle2
                className={`h-5 w-5 shrink-0 mt-0.5 ${isDark ? 'text-[#4CC38A]' : 'text-[#10B981]'}`}
                aria-hidden="true"
              />
              <div className="space-y-2">
                <p className="font-medium leading-relaxed">{submittedMessage}</p>
                <p className={`text-xs ${isDark ? 'text-[#D1FAE5]' : 'text-[#047857]'}`}>
                  Please check your inbox and spam folder. Reset links expire after 30 minutes for security.
                </p>
              </div>
            </div>
            <div
              className={`mt-4 pt-3 border-t flex flex-wrap items-center justify-between gap-2 ${
                isDark ? 'border-white/15' : 'border-emerald-200/70'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setSubmittedMessage(null);
                  setEmail('');
                }}
                className={`text-xs font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 rounded ${
                  isDark
                    ? 'text-[#6EE7B7] focus-visible:ring-[#4CC38A]'
                    : 'text-[#047857] focus-visible:ring-[#10B981]'
                }`}
              >
                Try another email
              </button>
              <Link
                href="/login"
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  isDark
                    ? 'text-[#F8FAFC] hover:text-[#E8C574]'
                    : 'text-[#0F172A] hover:text-[#2563EB]'
                }`}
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
                className={`block text-sm font-medium mb-1.5 ${
                  isDark ? 'text-[#F4F4F5]' : 'text-[#1E293B]'
                }`}
              >
                Email Address
              </label>
              <div className="relative">
                <div
                  className={`pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 ${
                    isDark ? 'text-[#A1A1AA]' : 'text-[#64748B]'
                  }`}
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                </div>
                <input
                  id="forgot-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  maxLength={EMAIL_MAX_LENGTH}
                  required
                  disabled={isSubmitting}
                  value={email}
                  onChange={(e) => {
                    setEmail(sanitizeEmailInput(e.target.value));
                    if (emailError) setEmailError(undefined);
                  }}
                  placeholder="name@company.com"
                  aria-invalid={Boolean(emailError)}
                  aria-describedby={emailError ? 'forgot-email-error' : undefined}
                  className={`w-full rounded-xl border pl-10 pr-4 py-2.5 text-sm shadow-xs transition-all duration-150 focus:outline-none focus:ring-2 ${
                    isDark
                      ? `bg-[#090B0E]/95 text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:ring-[#C89B3C]/25 focus:border-[#C89B3C] disabled:bg-[#090B0E]/60 ${
                          emailError
                            ? 'border-[#F87171] focus:border-[#F87171] focus:ring-[#F87171]/25'
                            : 'border-white/15 hover:border-white/25'
                        }`
                      : `bg-white text-[#1E293B] placeholder:text-slate-400 focus:ring-[#2563EB]/20 focus:border-[#2563EB] disabled:bg-slate-50 ${
                          emailError
                            ? 'border-[#EF4444] focus:border-[#EF4444] focus:ring-[#EF4444]/20'
                            : 'border-slate-300 hover:border-slate-400'
                        }`
                  }`}
                />
              </div>
              {emailError && (
                <p
                  id="forgot-email-error"
                  className={`mt-1.5 text-xs font-medium ${
                    isDark ? 'text-[#FCA5A5]' : 'text-[#EF4444]'
                  }`}
                  role="alert"
                >
                  {emailError}
                </p>
              )}
            </div>

            <LoadingButton
              type="submit"
              isLoading={isSubmitting}
              loadingText="Sending reset link..."
              surface={surface}
            >
              Send Reset Link
            </LoadingButton>
          </form>
        )}

        <div
          className={`mt-6 pt-5 border-t text-center ${
            isDark ? 'border-white/10' : 'border-slate-100'
          }`}
        >
          <Link
            href="/login"
            className={`inline-flex items-center gap-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 rounded px-1 ${
              isDark
                ? 'text-[#E8C574] hover:text-[#F3D792] focus-visible:ring-[#C89B3C]'
                : 'text-[#64748B] hover:text-[#0F172A] focus-visible:ring-[#2563EB]'
            }`}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}

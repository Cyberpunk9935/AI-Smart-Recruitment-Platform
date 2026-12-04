import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, HelpCircle, KeyRound, Mail, ShieldAlert } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Support | AI Smart Recruitment',
  description: 'Account access and recruitment platform support.',
};

export default function SupportPage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B] relative z-10 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        <div className="mb-6 flex items-center justify-between">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A] transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Sign In
          </Link>
          <Link
            href="/forgot-password"
            className="text-sm font-medium text-[#2563EB] hover:underline"
          >
            Reset Password
          </Link>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-10 space-y-8">
          <header className="border-b border-slate-100 pb-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#2563EB] mb-3">
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Account &amp; Access Assistance
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-[#0F172A]">
              Platform Support
            </h1>
            <p className="mt-2 text-sm text-[#64748B]">
              Guidance for sign-in issues, password recovery, and role provisioning.
            </p>
          </header>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 p-5 space-y-2">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              </div>
              <h2 className="text-base font-semibold text-[#0F172A]">Forgot Your Password?</h2>
              <p className="text-sm text-[#64748B]">
                Use the self-service recovery flow to request a time-limited password reset link.
              </p>
              <Link
                href="/forgot-password"
                className="inline-block pt-1 text-sm font-medium text-[#2563EB] hover:underline"
              >
                Go to Password Recovery →
              </Link>
            </div>

            <div className="rounded-xl border border-slate-200 p-5 space-y-2">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-[#6366F1]">
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              </div>
              <h2 className="text-base font-semibold text-[#0F172A]">Staff &amp; Role Access</h2>
              <p className="text-sm text-[#64748B]">
                HR, Recruiter, Interviewer, and Admin permissions are managed centrally by your platform administrator.
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-5 flex items-start gap-3">
            <Mail className="h-5 w-5 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-sm text-[#334155]">
              <p className="font-semibold text-[#0F172A]">Need Further Assistance?</p>
              <p className="mt-1">
                If your account is deactivated or you require role updates, contact your organization&apos;s HR Operations administrator.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

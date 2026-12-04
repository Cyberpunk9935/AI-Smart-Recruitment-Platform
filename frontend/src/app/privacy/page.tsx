import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Privacy Policy | AI Smart Recruitment',
  description: 'Privacy policy for AI Smart Recruitment & HR Automation Platform.',
};

export default function PrivacyPage() {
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
            href="/register"
            className="text-sm font-medium text-[#2563EB] hover:underline"
          >
            Create Account
          </Link>
        </div>

        <article className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-10 space-y-6">
          <header className="border-b border-slate-100 pb-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#2563EB] mb-3">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Enterprise Data Protection
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-[#0F172A]">
              Privacy Policy
            </h1>
            <p className="mt-2 text-sm text-[#64748B]">
              AI Smart Recruitment &amp; HR Automation Platform
            </p>
          </header>

          <section className="space-y-3 text-sm leading-relaxed text-[#334155]">
            <h2 className="text-base font-semibold text-[#0F172A]">1. Information We Collect</h2>
            <p>
              We collect account registration details (name, email address, and optional mobile contact number), candidate application materials (resumes, skill profiles, interview schedules, and onboarding records), and audit logs required to secure access to the platform.
            </p>
          </section>

          <section className="space-y-3 text-sm leading-relaxed text-[#334155]">
            <h2 className="text-base font-semibold text-[#0F172A]">2. How Information Is Used</h2>
            <p>
              Your data is used strictly to manage job applications, evaluate candidate-role alignment, coordinate interviews, facilitate onboarding workflows, and maintain role-based access security across your organization.
            </p>
          </section>

          <section className="space-y-3 text-sm leading-relaxed text-[#334155]">
            <h2 className="text-base font-semibold text-[#0F172A]">3. Session &amp; Credential Security</h2>
            <p>
              Passwords are stored using cryptographic hashing. Authentication sessions use HTTP-only cookies to reduce exposure to client-side script access, and password reset tokens expire automatically after 30 minutes or upon single use.
            </p>
          </section>

          <section className="space-y-3 text-sm leading-relaxed text-[#334155]">
            <h2 className="text-base font-semibold text-[#0F172A]">4. Contact &amp; Data Requests</h2>
            <p>
              For access, correction, or deletion inquiries regarding recruitment records, please contact your organization&apos;s HR administrator or visit our{' '}
              <Link href="/support" className="text-[#2563EB] font-medium hover:underline">
                Support Center
              </Link>
              .
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}

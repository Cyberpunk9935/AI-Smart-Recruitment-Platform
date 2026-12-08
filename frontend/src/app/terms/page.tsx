import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, FileText } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Terms & Conditions | AI Smart Recruitment',
  description: 'Terms of service for AI Smart Recruitment & HR Automation Platform.',
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-transparent text-[var(--text-primary)] relative z-10 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        <div className="mb-6 flex items-center justify-between">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Sign In
          </Link>
          <Link
            href="/register"
            className="text-sm font-medium text-[var(--accent-text)] hover:underline"
          >
            Create Account
          </Link>
        </div>

        <article className="glass-panel rounded-2xl border border-[var(--border-subtle)] p-6 sm:p-10 space-y-6">
          <header className="border-b border-[var(--border-subtle)] pb-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-[var(--accent-soft)] border border-[var(--accent-border)] px-3 py-1 text-xs font-semibold text-[var(--accent-text)] mb-3">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Platform Usage Terms
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)]">
              Terms &amp; Conditions
            </h1>
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              AI Smart Recruitment &amp; HR Automation Platform
            </p>
          </header>

          <section className="space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">1. Account Eligibility &amp; Roles</h2>
            <p>
              Public registration provisions candidate accounts for job discovery, application tracking, and onboarding. Internal roles (HR, Recruiter, Interviewer, and Administrator) are provisioned exclusively by authorized administrators.
            </p>
          </section>

          <section className="space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">2. Acceptable Use</h2>
            <p>
              Users agree to provide accurate identity and application details, safeguard account credentials, and refrain from unauthorized access attempts, automated scraping, or interference with platform workflows.
            </p>
          </section>

          <section className="space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">3. Recruitment Workflow Integrity</h2>
            <p>
              AI matching insights assist human reviewers in evaluating applications; final hiring, shortlisting, and offer decisions remain governed by authorized HR personnel and hiring teams.
            </p>
          </section>

          <section className="space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">4. Questions</h2>
            <p>
              Need help with your account or permissions? Visit the{' '}
              <Link href="/support" className="text-[var(--accent-text)] font-medium hover:underline">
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

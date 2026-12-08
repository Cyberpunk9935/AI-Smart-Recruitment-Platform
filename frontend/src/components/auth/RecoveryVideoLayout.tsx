import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Layers, ShieldCheck } from 'lucide-react';
import { VideoBackgroundToggle } from '@/components/VideoBackground';

interface RecoveryVideoLayoutProps {
  children: React.ReactNode;
}

export default function RecoveryVideoLayout({ children }: RecoveryVideoLayoutProps) {
  return (
    <div
      className="relative min-h-screen w-full bg-transparent text-[var(--text-primary,#F4F4F5)] flex flex-col justify-between overflow-x-hidden"
      style={{
        fontFamily:
          "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      }}
    >
      {/* Top Navigation Bar (Opaque Stable Chrome) */}
      <header className="relative z-10 w-full border-b border-[var(--border-subtle)] bg-[var(--chrome-surface,#090B0F)]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-border)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-text)]"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#C89B3C]" strokeWidth={1.75} aria-hidden="true" />
              <span>Back to sign in</span>
            </Link>
            <div className="hidden sm:flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4 text-[#C89B3C]" strokeWidth={1.5} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--text-primary)] leading-tight truncate">
                  AI Smart Recruitment
                </p>
                <p className="text-[11px] text-[var(--text-muted)] truncate">Account recovery</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <VideoBackgroundToggle />
            <Link
              href="/careers"
              className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-text)] rounded px-1.5 py-1"
            >
              Browse open roles
            </Link>
          </div>
        </div>
      </header>

      {/* Centered Glass Recovery Form */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-[460px]">{children}</div>
      </main>

      {/* Accessible Footer */}
      <footer className="relative z-10 w-full border-t border-[var(--border-subtle)] bg-[var(--chrome-surface,#090B0F)]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#4CC38A] shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span>Encrypted account recovery · Links expire automatically after 30 minutes</span>
          </div>
          <Link
            href="/register"
            className="font-medium text-[var(--accent-text)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-text)] rounded px-1"
          >
            Need an account? Sign up
          </Link>
        </div>
      </footer>
    </div>
  );
}

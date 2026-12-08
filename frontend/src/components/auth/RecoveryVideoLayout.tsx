import React from 'react';
import Link from 'next/link';
import { ArrowLeft, BrainCircuit, ShieldCheck } from 'lucide-react';
import VideoBackground from '@/components/VideoBackground';

interface RecoveryVideoLayoutProps {
  children: React.ReactNode;
}

export default function RecoveryVideoLayout({ children }: RecoveryVideoLayoutProps) {
  return (
    <div
      className="relative min-h-screen w-full bg-[#050507] text-[#F4F4F5] flex flex-col justify-between overflow-x-hidden"
      style={{
        fontFamily:
          "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      }}
    >
      <VideoBackground />

      {/* Top Navigation Bar */}
      <header className="relative z-10 w-full border-b border-white/[0.09] bg-[#07080B]/80 backdrop-blur-xl">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#12161C]/90 px-3 py-1.5 text-xs font-medium text-[#F4F4F5] transition-colors hover:bg-[#1B2028] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C89B3C]"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#C89B3C]" strokeWidth={1.75} aria-hidden="true" />
              <span>Back to sign in</span>
            </Link>
            <div className="hidden sm:flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#12161C]/90 border border-white/10 flex items-center justify-center shrink-0">
                <BrainCircuit className="w-4 h-4 text-[#C89B3C]" strokeWidth={1.5} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#F4F4F5] leading-tight truncate">
                  AI Smart Recruitment
                </p>
                <p className="text-[11px] text-[#D4D4D8] truncate">Account recovery</p>
              </div>
            </div>
          </div>

          <Link
            href="/careers"
            className="text-xs font-medium text-[#E4E4E7] hover:text-white underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C89B3C] rounded px-1.5 py-1"
          >
            Browse open roles
          </Link>
        </div>
      </header>

      {/* Centered Glass Recovery Form */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-[460px]">{children}</div>
      </main>

      {/* Accessible Footer */}
      <footer className="relative z-10 w-full border-t border-white/[0.08] bg-[#07080B]/75 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#D4D4D8]">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#4CC38A] shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <span>Encrypted account recovery · Links expire automatically after 30 minutes</span>
          </div>
          <Link
            href="/register"
            className="font-medium text-[#E8C574] hover:text-[#F3D792] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C89B3C] rounded px-1"
          >
            Need an account? Sign up
          </Link>
        </div>
      </footer>
    </div>
  );
}

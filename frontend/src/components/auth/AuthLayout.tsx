import React from 'react';
import { BrainCircuit } from 'lucide-react';
import { SelectableRole } from '@/types';
import AuthBrandingPanel from './AuthBrandingPanel';
import AuthFooter from './AuthFooter';

interface AuthLayoutProps {
  mode: 'login' | 'register' | 'recovery';
  selectedRole?: SelectableRole;
  children: React.ReactNode;
}

export default function AuthLayout({ mode, selectedRole, children }: AuthLayoutProps) {
  return (
    <div
      className="relative min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-[#F8FAFC] lg:bg-gradient-to-br lg:from-[#0B1120] lg:via-[#1E1B4B] lg:to-[#312E81] text-[#1E293B] overflow-x-hidden"
      style={{
        fontFamily:
          "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      }}
    >
      {/* Left Panel (Desktop / Large Tablet) */}
      <div className="hidden lg:flex lg:col-span-6 relative">
        <AuthBrandingPanel mode={mode} selectedRole={selectedRole} />
      </div>

      {/* Right Panel (Curved Cream Canvas with Subtle Gold Trim) */}
      <div className="relative lg:col-span-6 flex flex-col justify-between min-h-screen px-4 py-5 sm:px-8 md:px-10 lg:px-12 bg-gradient-to-br from-[#FCF9F2] via-[#F8F3E8] to-[#F2EBD9] lg:rounded-l-[52px] xl:rounded-l-[64px] lg:shadow-[-28px_0_75px_-12px_rgba(2,6,23,0.65)] lg:border-l lg:border-[#D4AF37]/45 overflow-hidden">
        {/* Soft warm champagne & indigo ambient glows behind the glass card */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -right-24 w-80 h-80 rounded-full bg-[#FDE68A]/35 blur-3xl auth-orb-drift"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 -left-20 w-72 h-72 rounded-full bg-[#D4AF37]/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 right-12 w-72 h-72 rounded-full bg-indigo-200/35 blur-3xl"
        />
        {/* Fine gold hairline accent along the curved leading edge */}
        <div
          aria-hidden="true"
          className="hidden lg:block pointer-events-none absolute inset-y-12 left-0 w-[2px] rounded-full bg-gradient-to-b from-transparent via-[#D4AF37]/75 to-transparent"
        />
        {/* Subtle inset hairline arc along top-right */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-16 top-6 h-px bg-gradient-to-r from-transparent via-[#D4AF37]/30 to-transparent"
        />

        {/* Compact Mobile Branding Header */}
        <div className="relative z-10 lg:hidden flex items-center gap-3 pb-4 border-b border-slate-200/80">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#0F172A] via-[#2563EB] to-[#6366F1] flex items-center justify-center shadow-sm">
            <BrainCircuit className="w-5 h-5 text-white" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-bold text-[#0F172A] leading-tight">AI Smart Recruitment</p>
            <p className="text-[11px] text-[#64748B]">Intelligent Hiring. Simplified.</p>
          </div>
        </div>

        {/* Centered Form Canvas */}
        <main className="relative z-10 flex-1 flex items-center justify-center py-4 sm:py-6">
          <div className="w-full max-w-[500px] auth-fade-up">{children}</div>
        </main>

        <div className="relative z-10 w-full max-w-[500px] mx-auto">
          <AuthFooter />
        </div>
      </div>
    </div>
  );
}

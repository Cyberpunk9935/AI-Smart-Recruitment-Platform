import React from 'react';
import {
  BrainCircuit,
  FileSearch,
  Sparkles,
  CalendarCheck,
  Workflow,
  Briefcase,
  UserCheck,
  TrendingUp,
  Bell,
  ShieldCheck,
  KeyRound,
  Lock,
  CheckCircle2,
} from 'lucide-react';
import { SelectableRole } from '@/types';
import { ROLE_CONFIGS } from './authUtils';
import AuthIllustration from './AuthIllustration';

interface AuthBrandingPanelProps {
  mode: 'login' | 'register' | 'recovery';
  selectedRole?: SelectableRole;
}

export default function AuthBrandingPanel({ mode, selectedRole }: AuthBrandingPanelProps) {
  const defaultContent = {
    login: {
      heading: 'Smarter Hiring. Better Opportunities.',
      description:
        'Transform the recruitment experience with AI-powered resume screening, intelligent candidate matching and seamless hiring automation.',
      features: [
        { label: 'AI-Powered Resume Screening', icon: FileSearch },
        { label: 'Intelligent Candidate Matching', icon: Sparkles },
        { label: 'Smart Interview Management', icon: CalendarCheck },
        { label: 'Automated Recruitment Workflow', icon: Workflow },
      ],
    },
    register: {
      heading: 'Your Next Career Opportunity Starts Here.',
      description:
        'Build your professional profile, discover relevant opportunities and experience a smarter recruitment journey powered by AI.',
      features: [
        { label: 'Discover relevant job opportunities.', icon: Briefcase },
        { label: 'Showcase your skills and experience.', icon: UserCheck },
        { label: 'Receive AI-assisted job matching insights.', icon: Sparkles },
        { label: 'Track your application progress.', icon: TrendingUp },
        { label: 'Stay informed about interviews.', icon: Bell },
      ],
    },
    recovery: {
      heading: 'Secure Account Recovery.',
      description:
        'Enter your registered email address to verify ownership and reset your credentials with time-limited, single-use security tokens.',
      features: [
        { label: 'Cryptographically hashed one-time tokens', icon: KeyRound },
        { label: 'Automatic invalidation of active sessions', icon: Lock },
        { label: 'Server-side password policy enforcement', icon: ShieldCheck },
      ],
    },
  }[mode];

  const roleMeta = selectedRole ? ROLE_CONFIGS[selectedRole] : null;
  const content =
    mode !== 'recovery' && roleMeta
      ? {
          heading: roleMeta.brandingHeading,
          description: roleMeta.brandingDescription,
          features: roleMeta.brandingFeatures.map((label) => ({
            label,
            icon: CheckCircle2,
          })),
        }
      : defaultContent;

  return (
    <div className="relative w-full flex flex-col justify-between p-10 xl:p-14 text-white overflow-hidden">
      {/* Subtle Grid Pattern & Animated Ambient Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 w-80 h-80 rounded-full bg-[#2563EB]/30 blur-3xl auth-orb-drift"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/3 right-4 w-56 h-56 rounded-full bg-[#6366F1]/20 blur-3xl auth-orb-drift"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 right-0 w-96 h-96 rounded-full bg-[#8B5CF6]/25 blur-3xl"
      />

      {/* Top Brand Lockup */}
      <div className="relative z-10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-[#2563EB] via-[#6366F1] to-[#8B5CF6] flex items-center justify-center shadow-lg shadow-[#2563EB]/35 border border-white/20 transition-transform duration-300 hover:scale-105">
            <BrainCircuit className="w-6 h-6 text-white" aria-hidden="true" />
          </div>
          <div>
            <p className="text-base font-bold tracking-tight text-white">AI Smart Recruitment</p>
            <p className="text-xs text-indigo-200 font-medium">Intelligent Hiring. Simplified.</p>
          </div>
        </div>

        {roleMeta && mode !== 'recovery' && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 backdrop-blur-md border border-[#D4AF37]/40 px-3 py-1 text-[11px] font-medium text-amber-100 shadow-sm transition-all duration-300">
            <span className="h-1.5 w-1.5 rounded-full bg-[#FBBF24] animate-pulse" />
            {roleMeta.label} Portal
          </span>
        )}
      </div>

      {/* Main Branding Copy + Illustration */}
      <div className="relative z-10 space-y-6 my-8 max-w-lg">
        <div className="space-y-3 transition-all duration-300">
          <h1 className="text-3xl xl:text-4xl font-bold tracking-tight text-white leading-tight">
            {content.heading}
          </h1>
          <p className="text-sm text-slate-200 leading-relaxed">{content.description}</p>
        </div>

        <AuthIllustration mode={mode} />

        <ul className="space-y-2.5 pt-1">
          {content.features.map((feat) => {
            const Icon = feat.icon;
            return (
              <li
                key={feat.label}
                className="group flex items-center gap-3 text-xs sm:text-sm text-slate-100 transition-transform duration-200 hover:translate-x-1"
              >
                <span className="w-7 h-7 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center text-indigo-200 shrink-0 transition-colors group-hover:bg-[#6366F1]/30 group-hover:border-indigo-300/40">
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <span>{feat.label}</span>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Bottom Trust Note */}
      <div className="relative z-10 flex items-center justify-between text-xs text-slate-300 border-t border-[#D4AF37]/25 pt-5">
        <span>Enterprise HR Automation Platform</span>
        <span className="inline-flex items-center gap-1.5 text-emerald-300 font-medium">
          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
          Role-Based Access Control
        </span>
      </div>
    </div>
  );
}

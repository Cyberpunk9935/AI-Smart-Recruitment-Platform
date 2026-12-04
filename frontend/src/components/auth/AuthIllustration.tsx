import React from 'react';
import {
  Sparkles,
  FileCheck2,
  CalendarCheck,
  CheckCircle2,
  Briefcase,
  ShieldCheck,
  KeyRound,
  UserCheck,
  GitBranch,
} from 'lucide-react';

interface AuthIllustrationProps {
  mode: 'login' | 'register' | 'recovery';
}

export default function AuthIllustration({ mode }: AuthIllustrationProps) {
  if (mode === 'recovery') {
    return (
      <div className="relative rounded-2xl border border-white/15 bg-white/[0.06] backdrop-blur-md p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <span className="text-[11px] font-medium uppercase tracking-wider text-indigo-200">
            Security Architecture Preview
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#10B981]/20 border border-[#10B981]/40 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
            <ShieldCheck className="w-3 h-3" aria-hidden="true" />
            Protected
          </span>
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-3 rounded-xl bg-slate-900/70 border border-white/10 p-3.5">
            <div className="w-9 h-9 rounded-lg bg-[#2563EB]/20 border border-[#2563EB]/40 flex items-center justify-center text-blue-300 shrink-0">
              <KeyRound className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white">Single-Use SHA-256 Tokens</p>
              <p className="text-[11px] text-slate-300">
                Reset links expire automatically after 30 minutes.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl bg-slate-900/70 border border-white/10 p-3.5 auth-float-slow">
            <div className="w-9 h-9 rounded-lg bg-[#6366F1]/20 border border-[#6366F1]/40 flex items-center justify-center text-indigo-300 shrink-0">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white">Automatic Session Revocation</p>
              <p className="text-[11px] text-slate-300">
                Prior sessions are invalidated immediately upon reset.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'register') {
    return (
      <div className="relative rounded-2xl border border-white/20 bg-white/[0.07] backdrop-blur-xl p-5 shadow-2xl overflow-hidden transition-all duration-300 hover:border-indigo-300/35">
        <div className="flex items-center justify-between mb-3.5">
          <span className="text-[11px] font-medium uppercase tracking-wider text-indigo-200 flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 animate-pulse" />
            Candidate Journey Preview
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#6366F1]/25 border border-[#6366F1]/40 px-2.5 py-0.5 text-[10px] font-semibold text-indigo-200">
            <Sparkles className="w-3 h-3" aria-hidden="true" />
            AI Powered
          </span>
        </div>

        <div className="space-y-3">
          {/* Illustrative Job Match Card */}
          <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3.5 space-y-2.5 transition-all duration-300 hover:-translate-y-0.5 hover:border-indigo-400/35">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-[#2563EB]/25 border border-[#2563EB]/40 flex items-center justify-center text-blue-300 shrink-0">
                  <Briefcase className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">Software Engineering Role</p>
                  <p className="text-[11px] text-slate-300 truncate">Skills &amp; Career Match Preview</p>
                </div>
              </div>
              <span className="px-2 py-1 rounded-lg bg-[#10B981]/20 border border-[#10B981]/40 text-emerald-300 text-[10px] font-semibold shrink-0">
                Strong Fit
              </span>
            </div>
            <div className="relative h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div className="h-full w-[88%] rounded-full bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#10B981]" />
              <div className="auth-shimmer-bar absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent" />
            </div>
          </div>

          {/* Illustrative Application Stages */}
          <div className="grid grid-cols-3 gap-2 auth-float-slow">
            {[
              { label: 'Profile Ready', icon: UserCheck, active: true },
              { label: 'AI Screened', icon: FileCheck2, active: true },
              { label: 'Interview', icon: CalendarCheck, active: false },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.label}
                  className={`rounded-xl p-2.5 border text-center ${
                    step.active
                      ? 'bg-[#2563EB]/20 border-[#2563EB]/40 text-white'
                      : 'bg-slate-900/60 border-white/10 text-slate-300'
                  }`}
                >
                  <Icon className="w-4 h-4 mx-auto mb-1 text-blue-300" aria-hidden="true" />
                  <p className="text-[10px] font-medium">{step.label}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative rounded-2xl border border-white/20 bg-white/[0.07] backdrop-blur-xl p-5 shadow-2xl overflow-hidden transition-all duration-300 hover:border-indigo-300/35">
      <div className="flex items-center justify-between mb-3.5">
        <span className="text-[11px] font-medium uppercase tracking-wider text-indigo-200 flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
          Live Platform Preview
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#2563EB]/25 border border-[#2563EB]/40 px-2.5 py-0.5 text-[10px] font-semibold text-blue-200">
          <Sparkles className="w-3 h-3" aria-hidden="true" />
          AI Engine Active
        </span>
      </div>

      <div className="space-y-3">
        {/* Sample Candidate Evaluation Card */}
        <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3.5 space-y-2.5 transition-all duration-300 hover:-translate-y-0.5 hover:border-blue-400/35">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#2563EB] to-[#6366F1] flex items-center justify-center text-xs font-bold text-white shadow-md shadow-blue-500/30">
                AI
              </div>
              <div>
                <p className="text-xs font-semibold text-white">Candidate Resume Analysis</p>
                <p className="text-[10px] text-slate-300">Sample skill &amp; experience alignment</p>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-[#10B981]/20 border border-[#10B981]/35 text-emerald-300 text-[10px] font-semibold">
              Verified
            </span>
          </div>

          <div className="relative h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div className="h-full w-[92%] rounded-full bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#10B981]" />
            <div className="auth-shimmer-bar absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent" />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {['TypeScript', 'System Design', 'Cloud Architecture'].map((skill) => (
              <span
                key={skill}
                className="inline-flex items-center gap-1 rounded-md bg-white/10 border border-white/10 px-2 py-0.5 text-[10px] text-slate-200"
              >
                <CheckCircle2 className="w-2.5 h-2.5 text-[#10B981]" aria-hidden="true" />
                {skill}
              </span>
            ))}
          </div>
        </div>

        {/* Floating Workflow & Interview Preview Cards */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3 flex items-center gap-2.5 auth-float-slow transition-colors duration-300 hover:border-indigo-400/40">
            <div className="w-8 h-8 rounded-lg bg-[#6366F1]/25 border border-[#6366F1]/40 flex items-center justify-center text-indigo-300 shrink-0">
              <GitBranch className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-white truncate">Hiring Pipeline</p>
              <p className="text-[10px] text-slate-300 truncate">Screen &rarr; Interview &rarr; Offer</p>
            </div>
          </div>

          <div className="rounded-xl bg-slate-900/75 border border-white/10 p-3 flex items-center gap-2.5 auth-float-delayed transition-colors duration-300 hover:border-purple-400/40">
            <div className="w-8 h-8 rounded-lg bg-[#8B5CF6]/25 border border-[#8B5CF6]/40 flex items-center justify-center text-purple-300 shrink-0">
              <CalendarCheck className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-white truncate">Smart Scheduling</p>
              <p className="text-[10px] text-slate-300 truncate">Playbooks &amp; .ics invites</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

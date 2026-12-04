'use client';

import React from 'react';
import {
  BriefcaseBusiness,
  Check,
  ClipboardCheck,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { SelectableRole } from '@/types';
import { ROLE_CONFIGS, ROLE_ORDER } from './authUtils';

const ROLE_ICONS: Record<SelectableRole, React.ComponentType<{ className?: string }>> = {
  CANDIDATE: UserRound,
  HR_RECRUITER: BriefcaseBusiness,
  INTERVIEWER: ClipboardCheck,
  ADMIN: ShieldCheck,
};

interface RoleSelectorProps {
  value: SelectableRole;
  onChange: (role: SelectableRole) => void;
  disabled?: boolean;
}

export default function RoleSelector({ value, onChange, disabled = false }: RoleSelectorProps) {
  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (disabled) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = ROLE_ORDER[(idx + 1) % ROLE_ORDER.length];
      onChange(next);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = ROLE_ORDER[(idx - 1 + ROLE_ORDER.length) % ROLE_ORDER.length];
      onChange(prev);
    }
  };

  return (
    <div className="space-y-2">
      <div>
        <p id="role-selector-heading" className="text-xs font-semibold text-[#0F172A]">
          Select Your Role
        </p>
        <p className="text-[11px] text-[#64748B]">
          Choose how you want to access the recruitment platform.
        </p>
      </div>

      <div
        role="radiogroup"
        aria-labelledby="role-selector-heading"
        className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
      >
        {ROLE_ORDER.map((roleId, idx) => {
          const meta = ROLE_CONFIGS[roleId];
          const Icon = ROLE_ICONS[roleId];
          const selected = value === roleId;

          return (
            <button
              key={roleId}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(roleId)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={`group relative flex items-start gap-2.5 rounded-xl border p-2.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] disabled:opacity-60 disabled:cursor-not-allowed ${
                selected
                  ? 'border-[#6366F1] bg-[#EEF2FF]/75 ring-1 ring-[#6366F1]/40 shadow-xs'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
              }`}
            >
              <div
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                  selected
                    ? 'bg-[#2563EB] border-[#2563EB] text-white'
                    : 'bg-slate-100 border-slate-200 text-[#475569] group-hover:text-[#0F172A]'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </div>

              <div className="min-w-0 flex-1 pr-4">
                <p
                  className={`text-xs font-semibold leading-snug ${
                    selected ? 'text-[#0F172A]' : 'text-[#1E293B]'
                  }`}
                >
                  {meta.label}
                </p>
                <p className="mt-0.5 text-[11px] leading-tight text-[#64748B]">
                  {meta.cardDescription}
                </p>
              </div>

              <span
                aria-hidden="true"
                className={`absolute top-2.5 right-2.5 flex h-4 w-4 items-center justify-center rounded-full border transition-all ${
                  selected
                    ? 'border-[#2563EB] bg-[#2563EB] text-white scale-100'
                    : 'border-slate-300 bg-white text-transparent scale-90'
                }`}
              >
                <Check className="h-2.5 w-2.5 stroke-[3]" />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

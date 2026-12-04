'use client';

import React from 'react';
import { Check, Circle } from 'lucide-react';
import { evaluatePasswordStrength } from './authUtils';

interface PasswordStrengthIndicatorProps {
  password: string;
  email?: string;
  expanded?: boolean;
}

export default function PasswordStrengthIndicator({
  password,
  email,
  expanded = false,
}: PasswordStrengthIndicatorProps) {
  const result = evaluatePasswordStrength(password, email);
  const showChecklist = expanded || (password.length > 0 && !result.isValid);

  const levelStyles: Record<
    'Weak' | 'Fair' | 'Good' | 'Strong',
    { text: string; bar: string }
  > = {
    Weak: { text: 'text-[#EF4444]', bar: 'bg-[#EF4444]' },
    Fair: { text: 'text-orange-500', bar: 'bg-orange-500' },
    Good: { text: 'text-[#2563EB]', bar: 'bg-[#2563EB]' },
    Strong: { text: 'text-[#10B981]', bar: 'bg-[#10B981]' },
  };

  const activeStyle = levelStyles[result.label];

  const requirements = [
    { key: 'minLength', label: 'At least 8 characters', met: result.checks.minLength },
    {
      key: 'case',
      label: 'Uppercase & lowercase letters (A-Z, a-z)',
      met: result.checks.hasUpper && result.checks.hasLower,
    },
    { key: 'number', label: 'At least one number (0-9)', met: result.checks.hasNumber },
    {
      key: 'special',
      label: 'At least one special character (!@#$...)',
      met: result.checks.hasSpecial,
    },
    {
      key: 'personal',
      label: 'Not common or containing your email name',
      met: result.checks.noPersonalInfo,
    },
  ];

  return (
    <div className="mt-1.5 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 space-y-2">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-medium text-[#64748B]">Password strength</span>
        <span className={`font-semibold ${password ? activeStyle.text : 'text-[#64748B]'}`}>
          {password ? result.label : 'Min 8 characters'}
        </span>
      </div>

      {/* 4-segment indicator */}
      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((segment) => (
          <div
            key={segment}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              result.score >= segment ? activeStyle.bar : 'bg-slate-200'
            }`}
          />
        ))}
      </div>

      {showChecklist && (
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1 pt-1 text-[11px] border-t border-slate-200/70">
          {requirements.map((req) => (
            <li
              key={req.key}
              className={`flex items-center gap-1.5 transition-colors ${
                req.met ? 'text-[#065F46] font-medium' : 'text-[#64748B]'
              }`}
            >
              {req.met ? (
                <Check className="w-3 h-3 text-[#10B981] shrink-0" aria-hidden="true" />
              ) : (
                <Circle className="w-2.5 h-2.5 text-slate-300 shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">{req.label}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

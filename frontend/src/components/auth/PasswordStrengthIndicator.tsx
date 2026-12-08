'use client';

import React from 'react';
import { Check, Circle } from 'lucide-react';
import { evaluatePasswordStrength } from './authUtils';

interface PasswordStrengthIndicatorProps {
  password: string;
  email?: string;
  expanded?: boolean;
  surface?: 'light' | 'dark-glass';
}

export default function PasswordStrengthIndicator({
  password,
  email,
  expanded = false,
  surface = 'light',
}: PasswordStrengthIndicatorProps) {
  const isDark = surface === 'dark-glass';
  const result = evaluatePasswordStrength(password, email);
  const showChecklist = expanded || (password.length > 0 && !result.isValid);

  const levelStyles: Record<
    'Weak' | 'Fair' | 'Good' | 'Strong',
    { text: string; bar: string }
  > = {
    Weak: { text: isDark ? 'text-[#FCA5A5]' : 'text-[#EF4444]', bar: 'bg-[#EF4444]' },
    Fair: { text: isDark ? 'text-[#FCD34D]' : 'text-orange-500', bar: 'bg-orange-500' },
    Good: { text: isDark ? 'text-[#E8C574]' : 'text-[#2563EB]', bar: isDark ? 'bg-[#C89B3C]' : 'bg-[#2563EB]' },
    Strong: { text: isDark ? 'text-[#6EE7B7]' : 'text-[#10B981]', bar: 'bg-[#10B981]' },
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
    <div
      className={`mt-1.5 rounded-xl border px-3 py-2 space-y-2 ${
        isDark ? 'border-white/10 bg-[#090B0E]/90' : 'border-slate-200 bg-slate-50/80'
      }`}
    >
      <div className="flex items-center justify-between text-[11px]">
        <span className={`font-medium ${isDark ? 'text-[#D4D4D8]' : 'text-[#64748B]'}`}>
          Password strength
        </span>
        <span
          className={`font-semibold ${
            password ? activeStyle.text : isDark ? 'text-[#D4D4D8]' : 'text-[#64748B]'
          }`}
        >
          {password ? result.label : 'Min 8 characters'}
        </span>
      </div>

      {/* 4-segment indicator */}
      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((segment) => (
          <div
            key={segment}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              result.score >= segment ? activeStyle.bar : isDark ? 'bg-white/15' : 'bg-slate-200'
            }`}
          />
        ))}
      </div>

      {showChecklist && (
        <ul
          className={`grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1 pt-1 text-[11px] border-t ${
            isDark ? 'border-white/10' : 'border-slate-200/70'
          }`}
        >
          {requirements.map((req) => (
            <li
              key={req.key}
              className={`flex items-center gap-1.5 transition-colors ${
                req.met
                  ? isDark
                    ? 'text-[#6EE7B7] font-medium'
                    : 'text-[#065F46] font-medium'
                  : isDark
                    ? 'text-[#D4D4D8]'
                    : 'text-[#64748B]'
              }`}
            >
              {req.met ? (
                <Check
                  className={`w-3 h-3 shrink-0 ${isDark ? 'text-[#4CC38A]' : 'text-[#10B981]'}`}
                  aria-hidden="true"
                />
              ) : (
                <Circle
                  className={`w-2.5 h-2.5 shrink-0 ${isDark ? 'text-white/30' : 'text-slate-300'}`}
                  aria-hidden="true"
                />
              )}
              <span className="truncate">{req.label}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';

interface PasswordInputProps {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
  error?: string | null;
  rightLabelElement?: React.ReactNode;
  disabled?: boolean;
  ariaDescribedBy?: string;
  surface?: 'light' | 'dark-glass';
}

export default function PasswordInput({
  id,
  name,
  label,
  value,
  onChange,
  onFocus,
  onBlur,
  placeholder = '••••••••••••',
  autoComplete = 'current-password',
  required = true,
  error,
  rightLabelElement,
  disabled = false,
  ariaDescribedBy,
  surface = 'light',
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const isDark = surface === 'dark-glass';

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className={`block text-xs font-semibold ${isDark ? 'text-[#E4E4E7]' : 'text-[#1E293B]'}`}
        >
          {label}
          {required && <span className={`ml-0.5 ${isDark ? 'text-[#FCA5A5]' : 'text-[#EF4444]'}`}>*</span>}
        </label>
        {rightLabelElement}
      </div>

      <div className="relative">
        <Lock
          className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
            isDark ? 'text-[#A1A1AA]' : 'text-[#64748B]'
          }`}
          aria-hidden="true"
        />
        <input
          id={id}
          name={name}
          type={visible ? 'text' : 'password'}
          required={required}
          disabled={disabled}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={onFocus}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-invalid={Boolean(error)}
          aria-describedby={ariaDescribedBy || (error ? `${id}-error` : undefined)}
          className={`w-full rounded-xl border pl-10 pr-11 py-2.5 text-sm shadow-xs transition-all focus:outline-none focus:ring-2 ${
            isDark
              ? `bg-[#090B0E]/95 text-[#F8FAFC] placeholder-[#9CA3AF] ${
                  error
                    ? 'border-[#F87171] focus:border-[#F87171] focus:ring-[#F87171]/25'
                    : 'border-white/15 hover:border-white/25 focus:border-[#C89B3C] focus:ring-[#C89B3C]/25'
                } disabled:bg-[#090B0E]/60`
              : `bg-white text-[#1E293B] placeholder-[#64748B]/70 ${
                  error
                    ? 'border-[#EF4444] focus:border-[#EF4444] focus:ring-[#EF4444]/20'
                    : 'border-slate-300 hover:border-slate-400 focus:border-[#2563EB] focus:ring-[#2563EB]/20'
                } disabled:bg-slate-100`
          } disabled:cursor-not-allowed`}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 ${
            isDark
              ? 'text-[#D4D4D8] hover:text-white hover:bg-white/10 focus-visible:ring-[#C89B3C]'
              : 'text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100 focus-visible:ring-[#2563EB]'
          }`}
        >
          {visible ? (
            <EyeOff className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Eye className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {error && (
        <p
          id={`${id}-error`}
          className={`text-xs font-medium ${isDark ? 'text-[#FCA5A5]' : 'text-[#EF4444]'}`}
        >
          {error}
        </p>
      )}
    </div>
  );
}

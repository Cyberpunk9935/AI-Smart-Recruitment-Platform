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
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-xs font-semibold text-[#1E293B]">
          {label}
          {required && <span className="text-[#EF4444] ml-0.5">*</span>}
        </label>
        {rightLabelElement}
      </div>

      <div className="relative">
        <Lock
          className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
          className={`w-full rounded-xl border bg-white pl-10 pr-11 py-2.5 text-sm text-[#1E293B] placeholder-[#64748B]/70 shadow-xs transition-all focus:outline-none focus:ring-2 ${
            error
              ? 'border-[#EF4444] focus:border-[#EF4444] focus:ring-[#EF4444]/20'
              : 'border-slate-300 hover:border-slate-400 focus:border-[#2563EB] focus:ring-[#2563EB]/20'
          } disabled:bg-slate-100 disabled:cursor-not-allowed`}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
        >
          {visible ? (
            <EyeOff className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Eye className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {error && (
        <p id={`${id}-error`} className="text-xs text-[#EF4444] font-medium">
          {error}
        </p>
      )}
    </div>
  );
}

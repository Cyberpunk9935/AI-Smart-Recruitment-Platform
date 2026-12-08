'use client';

import React from 'react';
import { ChevronDown, Phone } from 'lucide-react';
import {
  COUNTRY_CODES,
  findCountryByIso,
  getPhoneInputMaxLength,
  sanitizePhoneInput,
} from '@/lib/validation';

interface PhoneInputWithCountryProps {
  id: string;
  label?: string;
  countryIso: string;
  nationalNumber: string;
  onCountryChange: (iso: string) => void;
  onNumberChange: (val: string) => void;
  onBlur?: () => void;
  required?: boolean;
  optionalTag?: boolean;
  disabled?: boolean;
  error?: string;
  surface?: 'light' | 'dark-glass';
}

export default function PhoneInputWithCountry({
  id,
  label = 'Phone Number',
  countryIso,
  nationalNumber,
  onCountryChange,
  onNumberChange,
  onBlur,
  required = false,
  optionalTag = false,
  disabled = false,
  error,
  surface = 'light',
}: PhoneInputWithCountryProps) {
  const isDark = surface === 'dark-glass';
  const activeCountry = findCountryByIso(countryIso);

  return (
    <div className="min-w-0">
      {label && (
        <label
          htmlFor={id}
          className={`flex items-center justify-between mb-1 text-xs font-semibold ${
            isDark ? 'text-[#E4E4E7]' : 'text-[#1E293B]'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            {isDark && <Phone className="w-3.5 h-3.5 text-[#C89B3C]" strokeWidth={1.5} aria-hidden="true" />}
            {label}
            {required && <span className={isDark ? 'text-[#FCA5A5]' : 'text-[#EF4444]'}>*</span>}
          </span>
          {optionalTag && !required && (
            <span className={`text-[10px] font-normal ${isDark ? 'text-[#B4B4BE]' : 'text-[#64748B]'}`}>
              Optional
            </span>
          )}
        </label>
      )}

      <div className="flex items-stretch gap-1.5 min-w-0 w-full">
        {/* Compact Country Code Selector (shows ISO + dial code when closed; full names when opened) */}
        <div
          className={`relative w-[84px] shrink-0 rounded-xl border flex items-center justify-between px-2.5 py-2 text-xs font-semibold shadow-xs transition-colors focus-within:ring-2 ${
            isDark
              ? `bg-[#090B0E]/95 text-[#F8FAFC] focus-within:border-[#C89B3C] focus-within:ring-[#C89B3C]/25 ${
                  disabled ? 'opacity-60 cursor-not-allowed' : ''
                } ${error ? 'border-[#F87171]' : 'border-white/15 hover:border-white/25'}`
              : `bg-white text-[#1E293B] focus-within:border-[#2563EB] focus-within:ring-[#2563EB]/20 ${
                  disabled ? 'bg-slate-50 opacity-70 cursor-not-allowed' : ''
                } ${error ? 'border-[#EF4444]' : 'border-slate-300 hover:border-slate-400'}`
          }`}
        >
          <span className="truncate font-mono text-[11px] tracking-tight pointer-events-none select-none">
            {activeCountry.iso} {activeCountry.dialCode}
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 shrink-0 pointer-events-none ${
              isDark ? 'text-[#B4B4BE]' : 'text-[#64748B]'
            }`}
            aria-hidden="true"
          />
          <select
            id={`${id}-country`}
            aria-label="Country code"
            disabled={disabled}
            value={countryIso}
            onChange={(e) => {
              const nextIso = e.target.value;
              onCountryChange(nextIso);
              if (nationalNumber) {
                const trimmedForNewCountry = sanitizePhoneInput(nationalNumber, nextIso);
                if (trimmedForNewCountry !== nationalNumber) {
                  onNumberChange(trimmedForNewCountry);
                }
              }
            }}
            className={`absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed ${
              isDark ? '' : 'light-select'
            }`}
          >
            {COUNTRY_CODES.map((c) => (
              <option
                key={c.iso}
                value={c.iso}
                className={isDark ? 'bg-[#0D0F13] text-[#F8FAFC]' : 'bg-white text-[#1E293B]'}
              >
                {c.iso} {c.dialCode} — {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* Local Phone Input */}
        <div className="relative flex-1 min-w-0">
          {!isDark && (
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-2.5 text-[#64748B]">
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
            </div>
          )}
          <input
            id={id}
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            maxLength={getPhoneInputMaxLength(countryIso)}
            required={required}
            disabled={disabled}
            value={nationalNumber}
            onChange={(e) => onNumberChange(sanitizePhoneInput(e.target.value, countryIso))}
            onBlur={onBlur}
            placeholder={activeCountry.placeholder}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : undefined}
            className={`w-full min-w-0 rounded-xl border py-2 text-sm shadow-xs transition-all focus:outline-none focus:ring-2 disabled:cursor-not-allowed ${
              isDark
                ? `bg-[#090B0E]/95 px-3 text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:ring-[#C89B3C]/25 focus:border-[#C89B3C] disabled:bg-[#090B0E]/60 ${
                    error
                      ? 'border-[#F87171] focus:border-[#F87171] focus:ring-[#F87171]/25'
                      : 'border-white/15 hover:border-white/25'
                  }`
                : `bg-white pl-8 pr-3 text-[#1E293B] placeholder:text-slate-400 focus:ring-[#2563EB]/20 focus:border-[#2563EB] disabled:bg-slate-50 ${
                    error
                      ? 'border-[#EF4444] focus:border-[#EF4444] focus:ring-[#EF4444]/20'
                      : 'border-slate-300 hover:border-slate-400'
                  }`
            }`}
          />
        </div>
      </div>

      {error && (
        <p
          id={`${id}-error`}
          className={`mt-1 text-[11px] font-medium ${isDark ? 'text-[#FCA5A5]' : 'text-[#EF4444]'}`}
          role="alert"
        >
          {error}
        </p>
      )}
    </div>
  );
}

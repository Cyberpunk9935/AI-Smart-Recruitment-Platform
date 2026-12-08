import React from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

interface FormErrorProps {
  message?: string | null;
  variant?: 'error' | 'success';
  id?: string;
  surface?: 'light' | 'dark-glass';
}

export default function FormError({
  message,
  variant = 'error',
  id,
  surface = 'light',
}: FormErrorProps) {
  if (!message) return null;

  const isSuccess = variant === 'success';
  const isDark = surface === 'dark-glass';

  return (
    <div
      id={id}
      role={isSuccess ? 'status' : 'alert'}
      aria-live={isSuccess ? 'polite' : 'assertive'}
      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs font-medium transition-all ${
        isDark
          ? isSuccess
            ? 'border-[#4CC38A]/35 bg-[#0E241B]/90 text-[#A7F3D0]'
            : 'border-[#F87171]/40 bg-[#2A1014]/90 text-[#FECACA]'
          : isSuccess
            ? 'border-[#10B981]/30 bg-[#10B981]/10 text-[#065F46]'
            : 'border-[#EF4444]/30 bg-[#EF4444]/10 text-[#991B1B]'
      }`}
    >
      {isSuccess ? (
        <CheckCircle2
          className={`w-4 h-4 shrink-0 mt-0.5 ${isDark ? 'text-[#4CC38A]' : 'text-[#10B981]'}`}
          aria-hidden="true"
        />
      ) : (
        <AlertCircle
          className={`w-4 h-4 shrink-0 mt-0.5 ${isDark ? 'text-[#F87171]' : 'text-[#EF4444]'}`}
          aria-hidden="true"
        />
      )}
      <span className="leading-relaxed">{message}</span>
    </div>
  );
}

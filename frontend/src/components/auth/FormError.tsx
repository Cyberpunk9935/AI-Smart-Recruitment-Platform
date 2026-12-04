import React from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

interface FormErrorProps {
  message?: string | null;
  variant?: 'error' | 'success';
  id?: string;
}

export default function FormError({ message, variant = 'error', id }: FormErrorProps) {
  if (!message) return null;

  const isSuccess = variant === 'success';

  return (
    <div
      id={id}
      role={isSuccess ? 'status' : 'alert'}
      aria-live={isSuccess ? 'polite' : 'assertive'}
      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs font-medium transition-all ${
        isSuccess
          ? 'border-[#10B981]/30 bg-[#10B981]/10 text-[#065F46]'
          : 'border-[#EF4444]/30 bg-[#EF4444]/10 text-[#991B1B]'
      }`}
    >
      {isSuccess ? (
        <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" aria-hidden="true" />
      ) : (
        <AlertCircle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" aria-hidden="true" />
      )}
      <span className="leading-relaxed">{message}</span>
    </div>
  );
}

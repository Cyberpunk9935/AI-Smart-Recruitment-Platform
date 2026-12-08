import React from 'react';
import { Loader2 } from 'lucide-react';

interface LoadingButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  isLoading?: boolean;
  loadingText?: string;
  children: React.ReactNode;
  surface?: 'light' | 'dark-glass';
}

export default function LoadingButton({
  isLoading = false,
  loadingText,
  disabled,
  children,
  className = '',
  type = 'submit',
  surface = 'light',
  ...props
}: LoadingButtonProps) {
  const buttonStyle =
    surface === 'dark-glass'
      ? 'bg-[#EDEDED] hover:bg-white text-[#111318] shadow-sm focus-visible:ring-[#C89B3C] focus-visible:ring-offset-[#0E1116]'
      : 'bg-gradient-to-r from-[#2563EB] to-[#6366F1] hover:from-[#1D4ED8] hover:to-[#4F46E5] text-white shadow-sm shadow-[#2563EB]/20 focus-visible:ring-[#2563EB] focus-visible:ring-offset-white';

  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading}
      className={`w-full inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.99] ${buttonStyle} ${className}`}
      {...props}
    >
      {isLoading ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          <span>{loadingText || 'Processing...'}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}

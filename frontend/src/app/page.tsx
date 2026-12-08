'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { Layers } from 'lucide-react';
import { getDashboardRouteForRole } from '@/components/auth/authUtils';

export default function RootRedirectPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading) {
      if (!user) {
        router.replace('/login');
      } else {
        router.replace(getDashboardRouteForRole(user.role));
      }
    }
  }, [user, isLoading, router]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-4 bg-transparent p-6">
      <div className="glass-panel rounded-2xl px-8 py-7 flex flex-col items-center gap-3 text-center">
        <div className="w-11 h-11 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] flex items-center justify-center">
          <Layers className="w-5 h-5 text-[#C89B3C]" strokeWidth={1.5} />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-[var(--text-primary)] tracking-tight">
            AI Smart Recruitment
          </h2>
          <p className="text-xs text-[var(--text-muted)]">Verifying workspace session...</p>
        </div>
        <div className="w-5 h-5 border-2 border-[#C89B3C] border-t-transparent rounded-full animate-spin mt-1" />
      </div>
    </div>
  );
}

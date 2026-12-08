'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { BrainCircuit } from 'lucide-react';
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
    <div
      className="flex flex-col items-center justify-center min-h-screen gap-4 bg-[#050507]"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 70% 50% at 50% 40%, rgba(28, 28, 34, 0.55) 0%, #050507 70%)',
      }}
    >
      <div className="w-12 h-12 rounded-xl bg-[#101014]/75 backdrop-blur-xl border border-white/[0.10] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_10px_28px_rgba(0,0,0,0.5)] flex items-center justify-center">
        <BrainCircuit className="w-6 h-6 text-[#C89B3C]" strokeWidth={1.5} />
      </div>
      <div className="text-center space-y-1">
        <h2 className="text-lg font-semibold text-[#EDEDED] tracking-tight">
          AI Smart Recruitment
        </h2>
        <p className="text-xs text-[#B4B4BE]">Verifying workspace session...</p>
      </div>
      <div className="w-5 h-5 border-2 border-[#C89B3C] border-t-transparent rounded-full animate-spin mt-2" />
    </div>
  );
}

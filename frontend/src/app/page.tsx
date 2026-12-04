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
    <div className="flex flex-col items-center justify-center min-h-screen gap-4 bg-[#090d16]">
      <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-purple-600 flex items-center justify-center shadow-xl shadow-blue-500/25 animate-pulse">
        <BrainCircuit className="w-8 h-8 text-white" />
      </div>
      <div className="text-center space-y-1">
        <h2 className="text-lg font-bold text-white tracking-tight">
          AI Smart Recruitment <span className="text-blue-400">PRO</span>
        </h2>
        <p className="text-xs text-slate-400">Verifying secure workspace session...</p>
      </div>
      <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mt-2" />
    </div>
  );
}

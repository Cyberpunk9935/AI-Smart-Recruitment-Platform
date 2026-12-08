import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import RecoveryVideoLayout from '@/components/auth/RecoveryVideoLayout';
import { ResetPasswordForm } from '@/components/auth/ResetPasswordForm';

export const metadata: Metadata = {
  title: 'Reset Password | AI Smart Recruitment',
  description: 'Set a new password for your AI Smart Recruitment account.',
};

function ResetSkeleton() {
  return (
    <div className="w-full max-w-[440px] mx-auto video-glass-panel rounded-2xl p-8 animate-pulse space-y-5">
      <div className="h-12 w-12 bg-white/10 rounded-xl" />
      <div className="h-7 w-44 bg-white/10 rounded" />
      <div className="h-10 bg-white/10 rounded-xl" />
      <div className="h-10 bg-white/10 rounded-xl" />
      <div className="h-11 bg-white/15 rounded-xl" />
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <RecoveryVideoLayout>
      <Suspense fallback={<ResetSkeleton />}>
        <ResetPasswordForm surface="dark-glass" />
      </Suspense>
    </RecoveryVideoLayout>
  );
}

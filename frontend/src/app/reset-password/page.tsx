import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import AuthLayout from '@/components/auth/AuthLayout';
import { ResetPasswordForm } from '@/components/auth/ResetPasswordForm';

export const metadata: Metadata = {
  title: 'Reset Password | AI Smart Recruitment',
  description: 'Set a new password for your AI Smart Recruitment account.',
};

function ResetSkeleton() {
  return (
    <div className="w-full max-w-[440px] mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm p-8 animate-pulse space-y-5">
      <div className="h-12 w-12 bg-slate-200 rounded-xl" />
      <div className="h-7 w-44 bg-slate-200 rounded" />
      <div className="h-10 bg-slate-100 rounded-xl" />
      <div className="h-10 bg-slate-100 rounded-xl" />
      <div className="h-11 bg-slate-200 rounded-xl" />
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthLayout mode="recovery">
      <Suspense fallback={<ResetSkeleton />}>
        <ResetPasswordForm />
      </Suspense>
    </AuthLayout>
  );
}

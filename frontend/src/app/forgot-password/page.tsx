import React from 'react';
import type { Metadata } from 'next';
import RecoveryVideoLayout from '@/components/auth/RecoveryVideoLayout';
import { ForgotPasswordForm } from '@/components/auth/ForgotPasswordForm';

export const metadata: Metadata = {
  title: 'Forgot Password | AI Smart Recruitment',
  description: 'Request password reset instructions for your AI Smart Recruitment account.',
};

export default function ForgotPasswordPage() {
  return (
    <RecoveryVideoLayout>
      <ForgotPasswordForm surface="dark-glass" />
    </RecoveryVideoLayout>
  );
}

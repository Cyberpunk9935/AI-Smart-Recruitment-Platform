import React from 'react';
import type { Metadata } from 'next';
import AuthLayout from '@/components/auth/AuthLayout';
import { ForgotPasswordForm } from '@/components/auth/ForgotPasswordForm';

export const metadata: Metadata = {
  title: 'Forgot Password | AI Smart Recruitment',
  description: 'Request password reset instructions for your AI Smart Recruitment account.',
};

export default function ForgotPasswordPage() {
  return (
    <AuthLayout mode="recovery">
      <ForgotPasswordForm />
    </AuthLayout>
  );
}

import type { Metadata } from 'next';
import ScrollLandingPage from '@/components/landing/ScrollLandingPage';

export const metadata: Metadata = {
  title: 'AI Smart Recruitment | Powering Next-Generation Hiring',
  description:
    'AI-powered resume screening, live coding & system design sandboxes, structured interview playbooks, offer analytics, and automated onboarding.',
};

export default function HomePage() {
  return <ScrollLandingPage />;
}

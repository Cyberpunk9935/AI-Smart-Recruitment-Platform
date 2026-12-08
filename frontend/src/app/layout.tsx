import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { MotionRoot } from '@/components/ui/MotionPrimitives';

export const metadata: Metadata = {
  title: 'AI Smart Recruitment | Enterprise HR Automation',
  description: 'AI-driven candidate sourcing, resume screening, and hiring pipeline automation platform.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="bg-[#050507] text-[#EDEDED] font-sans min-h-screen">
        <div className="video-overlay" />
        <AuthProvider>
          <MotionRoot>{children}</MotionRoot>
        </AuthProvider>
      </body>
    </html>
  );
}

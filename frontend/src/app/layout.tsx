import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { BackgroundProvider } from '@/context/BackgroundContext';
import VideoBackground from '@/components/VideoBackground';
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
    <html lang="en" className="dark" data-theme="dark">
      <body className="bg-[var(--app-bg,#050507)] text-[var(--text-primary,#EDEDED)] font-sans min-h-screen">
        <ThemeProvider>
          <BackgroundProvider>
            <VideoBackground />
            <div className="relative z-10 min-h-screen">
              <AuthProvider>
                <MotionRoot>{children}</MotionRoot>
              </AuthProvider>
            </div>
          </BackgroundProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

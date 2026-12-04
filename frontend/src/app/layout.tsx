import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';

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
      <body className="bg-[#090d16] text-slate-100 font-sans min-h-screen">
        <div className="video-bg-container">
          <video autoPlay loop muted playsInline>
            <source src="/background.mp4" type="video/mp4" />
          </video>
        </div>
        <div className="video-overlay" />
        <AuthProvider>
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}

'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import VideoBackground from '@/components/VideoBackground';

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="relative isolate flex min-h-screen bg-[#050507] text-[#EDEDED] antialiased selection:bg-[#C89B3C]/30 selection:text-white">
      <VideoBackground />
      <Sidebar />
      <div className="relative flex-1 flex flex-col min-w-0">
        <Navbar />
        <main className="flex-1 p-6 md:p-8 max-w-[1480px] w-full mx-auto overflow-x-hidden">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}

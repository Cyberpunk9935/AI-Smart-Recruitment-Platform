'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import CommandPalette from './CommandPalette';

interface AppShellProps {
  children: React.ReactNode;
}

export default function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();

  return (
    <div className="relative isolate flex h-screen overflow-hidden bg-transparent text-[var(--text-primary,#EDEDED)] antialiased selection:bg-[#C89B3C]/30 selection:text-white">
      <Sidebar />
      <div className="relative flex-1 flex flex-col min-w-0 h-screen overflow-hidden bg-transparent">
        <Navbar />
        <div className="relative flex-1 min-h-0 overflow-hidden bg-transparent">
          <main className="relative z-10 h-full overflow-y-auto overflow-x-hidden p-4 sm:p-6 md:p-8 bg-transparent">
            <div className="max-w-[1480px] w-full mx-auto">
              <motion.div
                key={pathname}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              >
                {children}
              </motion.div>
            </div>
          </main>
        </div>
      </div>
      <CommandPalette />
    </div>
  );
}

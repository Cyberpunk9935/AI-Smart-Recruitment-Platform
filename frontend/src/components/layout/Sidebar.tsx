'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { LogOut, LogIn, BrainCircuit, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { getNavItemsForRole } from '@/config/navigation';
import { motion } from 'motion/react';

function formatRoleLabel(role: string): string {
  switch (role) {
    case 'HR':
      return 'HR';
    case 'HIRING_MANAGER':
      return 'Hiring manager';
    case 'RECRUITER':
      return 'Recruiter';
    case 'INTERVIEWER':
      return 'Interviewer';
    case 'ADMIN':
      return 'Administrator';
    default:
      return 'Candidate';
  }
}

function SidebarContent() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user, logout } = useAuth();

  const role = user?.role || 'CANDIDATE';
  const navigation = getNavItemsForRole(role);
  const roleLabel = formatRoleLabel(role);

  const currentQuery = searchParams.toString();
  const fullCurrentPath = currentQuery ? `${pathname}?${currentQuery}` : pathname;

  return (
    <aside className="w-64 bg-[#08080A]/80 backdrop-blur-xl border-r border-white/[0.08] shadow-[inset_-1px_0_0_rgba(255,255,255,0.03)] flex flex-col h-screen sticky top-0 z-30 shrink-0">
      {/* Brand Header */}
      <div className="px-4 h-16 border-b border-white/[0.08] bg-[#050507]/60 flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-[#141418]/80 backdrop-blur-md border border-white/[0.10] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] flex items-center justify-center shrink-0">
          <BrainCircuit className="w-4 h-4 text-[#C89B3C]" strokeWidth={1.5} />
        </div>
        <div className="min-w-0">
          <h1 className="font-medium text-sm tracking-tight text-[#EDEDED] leading-tight truncate">
            AI Smart Recruitment
          </h1>
          <p className="text-xs text-[#B4B4BE] truncate">{roleLabel} workspace</p>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <div className="px-2.5 pb-2 text-xs font-medium text-[#B4B4BE] flex items-center justify-between">
          <span>Navigation</span>
          <span className="text-[11px] font-mono tabular-nums text-[#B4B4BE]">
            {navigation.length}
          </span>
        </div>
        {navigation.map((item) => {
          const isExactMatch = fullCurrentPath === item.href;
          const isPathOnlyMatch =
            !item.href.includes('?') &&
            pathname === item.href &&
            !currentQuery;
          const isActive = isExactMatch || isPathOnlyMatch;
          const Icon = item.icon;

          return (
            <motion.div
              key={item.id}
              whileHover={{ x: 2 }}
              transition={{ duration: 0.14 }}
            >
              <Link
                href={item.href}
                className={`relative flex items-center justify-between h-9 px-2.5 rounded-lg text-[13px] font-medium transition-all duration-150 border ${
                  isActive
                    ? 'bg-[#19191E]/90 backdrop-blur-md text-[#EDEDED] border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_4px_14px_rgba(0,0,0,0.35)]'
                    : 'text-[#A1A1A6] border-transparent hover:text-[#EDEDED] hover:bg-[#121216]/75'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-full bg-[#C89B3C] shadow-[0_0_8px_rgba(200,155,60,0.75)]"
                  />
                )}
                <div className="relative z-10 flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      isActive ? 'text-[#C89B3C]' : 'text-[#B4B4BE]'
                    }`}
                  />
                  <span className="truncate">{item.name}</span>
                </div>
                {item.badge && (
                  <span className="relative z-10 text-[11px] font-mono text-[#B4B4BE] shrink-0">
                    {item.badge}
                  </span>
                )}
              </Link>
            </motion.div>
          );
        })}
      </nav>

      {/* Operational System Details (Authorized Administrators Only) */}
      {role === 'ADMIN' && (
        <div className="p-3 mx-3 mb-3 rounded-xl bg-[#111115]/75 backdrop-blur-md border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
          <div className="flex items-center justify-between text-xs text-[#A1A1A6] mb-1">
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#4CC38A]" />
              Services online
            </span>
            <span className="text-[11px] font-mono tabular-nums text-[#B4B4BE]">:3001</span>
          </div>
          <p className="text-[11px] text-[#B4B4BE] leading-tight">
            Prisma ORM and role-verified auth active
          </p>
        </div>
      )}

      {/* User Section */}
      <div className="p-3 border-t border-white/[0.08] bg-[#050507]/85 backdrop-blur-md">
        {user ? (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#1A1A1F] border border-white/[0.10] flex items-center justify-center text-xs font-medium text-[#EDEDED] shrink-0">
                {(user.firstName?.[0] || user.email[0]).toUpperCase()}
                {(user.lastName?.[0] || '').toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-[#EDEDED] truncate">
                  {user.firstName} {user.lastName}
                </p>
                <p className="text-[11px] text-[#B4B4BE] truncate flex items-center gap-1 font-mono">
                  <ShieldCheck className="w-3 h-3 text-[#4CC38A] shrink-0" strokeWidth={1.5} />
                  {user.role}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Sign out"
              aria-label="Sign out"
              className="p-1.5 text-[#B4B4BE] hover:text-[#E5484D] hover:bg-[#232325] rounded-lg transition-colors duration-150"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        ) : (
          <Link
            href="/login"
            className="flex items-center justify-center gap-2 w-full h-9 px-3 rounded-lg bg-[#EDEDED] hover:bg-white text-[#141415] text-xs font-medium transition-colors duration-150"
          >
            <LogIn className="w-3.5 h-3.5" strokeWidth={1.5} />
            Sign in
          </Link>
        )}
      </div>
    </aside>
  );
}

export default function Sidebar() {
  return (
    <Suspense
      fallback={
        <aside className="w-64 bg-[#0F0F10] border-r border-white/[0.08] h-screen shrink-0" />
      }
    >
      <SidebarContent />
    </Suspense>
  );
}

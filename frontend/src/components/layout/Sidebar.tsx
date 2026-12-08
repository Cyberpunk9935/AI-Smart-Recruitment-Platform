'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { LogOut, LogIn, Layers, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { getNavItemsForRole } from '@/config/navigation';
import UserAvatar from '@/components/ui/UserAvatar';
import SidebarVideoBackground from '@/components/layout/SidebarVideoBackground';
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
  const [mobileOpen, setMobileOpen] = useState(false);

  const role = user?.role || 'CANDIDATE';
  const navigation = getNavItemsForRole(role);
  const roleLabel = formatRoleLabel(role);

  const currentQuery = searchParams.toString();
  const fullCurrentPath = currentQuery ? `${pathname}?${currentQuery}` : pathname;

  useEffect(() => {
    const onToggle = () => setMobileOpen((prev) => !prev);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('toggle-mobile-sidebar', onToggle);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('toggle-mobile-sidebar', onToggle);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  return (
    <>
      {mobileOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm md:hidden"
        />
      )}
      <aside
        className={`${
          mobileOpen ? 'fixed inset-y-0 left-0 flex z-40 shadow-2xl' : 'hidden md:flex sticky top-0 z-30'
        } overflow-hidden w-64 bg-[var(--chrome-surface,#090B0F)] border-r border-[var(--border-subtle)] flex-col h-screen shrink-0 transition-colors duration-200`}
      >
        <SidebarVideoBackground />

        {/* Brand Header */}
        <div className="relative z-10 px-4 h-16 border-b border-[var(--border-subtle)] bg-[var(--chrome-surface,#090B0F)]/30 backdrop-blur-[2px] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4 text-[#C89B3C]" strokeWidth={1.5} />
            </div>
            <div className="min-w-0">
              <h1 className="font-medium text-sm tracking-tight text-[var(--text-primary)] leading-tight truncate">
                AI Smart Recruitment
              </h1>
              <p className="text-xs text-[var(--text-muted)] truncate">{roleLabel} workspace</p>
            </div>
          </div>
          {mobileOpen && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="md:hidden p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

      {/* Navigation Links */}
      <nav className="relative z-10 flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <div className="px-2.5 pb-2 text-xs font-medium text-[var(--text-muted)] flex items-center justify-between">
          <span>Navigation</span>
          <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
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
            <div key={item.id}>
              <Link
                href={item.href}
                className={`relative flex items-center justify-between h-9 px-2.5 rounded-lg text-[13px] font-medium transition-colors duration-150 border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-text)] ${
                  isActive
                    ? 'bg-[var(--bg-surface-elevated)]/92 backdrop-blur-sm text-[var(--text-primary)] border-[var(--border-subtle)] shadow-sm'
                    : 'text-[var(--text-secondary)] border-transparent hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)]/75'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="sidebar-active-indicator"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    aria-hidden="true"
                    className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-full bg-[#C89B3C]"
                  />
                )}
                <div className="relative z-10 flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      isActive ? 'text-[#C89B3C]' : 'text-[var(--text-muted)]'
                    }`}
                  />
                  <span className="truncate">{item.name}</span>
                </div>
                {item.badge && (
                  <span className="relative z-10 text-[11px] font-mono text-[var(--text-muted)] shrink-0">
                    {item.badge}
                  </span>
                )}
              </Link>
            </div>
          );
        })}
      </nav>

      {/* Operational System Details (Authorized Administrators Only) */}
      {role === 'ADMIN' && (
        <div className="relative z-10 p-3 mx-3 mb-3 rounded-xl bg-[var(--bg-surface-elevated)]/85 backdrop-blur-sm border border-[var(--border-subtle)] shrink-0">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] mb-1">
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#4CC38A]" />
              Services online
            </span>
            <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">:3001</span>
          </div>
          <p className="text-[11px] text-[var(--text-muted)] leading-tight">
            Prisma ORM and role-verified auth active
          </p>
        </div>
      )}

      {/* User Section */}
      <div className="relative z-10 p-3 border-t border-[var(--border-subtle)] bg-[var(--chrome-surface,#090B0F)]/30 backdrop-blur-[2px] shrink-0">
        {user ? (
          <div className="flex items-center justify-between gap-2">
            <Link
              href={user.role === 'CANDIDATE' ? '/candidate/profile' : '/settings'}
              title="Manage profile & picture"
              className="flex items-center gap-2.5 min-w-0 flex-1 rounded-lg p-1 -m-1 hover:bg-[var(--bg-surface-elevated)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-text)]"
            >
              <UserAvatar user={user} size="sm" shape="circle" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                  {user.firstName} {user.lastName}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] truncate flex items-center gap-1 font-mono">
                  <ShieldCheck className="w-3 h-3 text-[#4CC38A] shrink-0" strokeWidth={1.5} />
                  {user.role}
                </p>
              </div>
            </Link>
            <button
              type="button"
              onClick={logout}
              title="Sign out"
              aria-label="Sign out"
              className="p-1.5 text-[var(--text-muted)] hover:text-[#E5484D] hover:bg-[var(--bg-surface-elevated)] rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-text)]"
            >
              <LogOut className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        ) : (
          <Link
            href="/login"
            className="flex items-center justify-center gap-2 w-full h-9 px-3 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white text-xs font-medium transition-colors duration-150"
          >
            <LogIn className="w-3.5 h-3.5" strokeWidth={1.5} />
            Sign in
          </Link>
        )}
      </div>
      </aside>
    </>
  );
}

export default function Sidebar() {
  return (
    <Suspense
      fallback={
        <aside className="hidden md:block w-64 bg-[var(--chrome-surface,#090B0F)] border-r border-[var(--border-subtle)] h-screen shrink-0" />
      }
    >
      <SidebarContent />
    </Suspense>
  );
}

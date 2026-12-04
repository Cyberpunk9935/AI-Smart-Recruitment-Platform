'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { LogOut, LogIn, BrainCircuit, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { getNavItemsForRole } from '@/config/navigation';

function SidebarContent() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user, logout } = useAuth();

  const role = user?.role || 'CANDIDATE';
  const navigation = getNavItemsForRole(role);

  const currentQuery = searchParams.toString();
  const fullCurrentPath = currentQuery ? `${pathname}?${currentQuery}` : pathname;

  return (
    <aside className="w-64 bg-slate-900/90 border-r border-slate-800 flex flex-col h-screen sticky top-0 backdrop-blur-md z-30 shrink-0">
      {/* Brand Header */}
      <div className="p-5 border-b border-slate-800/80 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-purple-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
          <BrainCircuit className="w-6 h-6 text-white" />
        </div>
        <div>
          <h1 className="font-bold text-sm tracking-tight text-white leading-snug">
            AI Smart Recruitment
          </h1>
          <p className="text-xs text-slate-400 capitalize">{role.toLowerCase()} Portal</p>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 p-3.5 space-y-1 overflow-y-auto">
        <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center justify-between">
          <span>{role} Menu</span>
          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
            {navigation.length} items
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
            <Link
              key={item.id}
              href={item.href}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all ${
                isActive
                  ? 'bg-blue-600/15 text-blue-400 border border-blue-500/30 shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-blue-400' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.name}</span>
              </div>
              {item.badge && (
                <span className="text-[10px] px-1.5 py-0.2 font-mono rounded bg-gradient-to-r from-purple-500 to-indigo-500 text-white font-semibold shadow-xs shrink-0">
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Operational System Details (Authorized Administrators Only) */}
      {role === 'ADMIN' && (
        <div className="p-3.5 mx-3 mb-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              System Services Online
            </span>
            <span className="text-[10px] font-mono text-slate-400">API :3001</span>
          </div>
          <p className="text-[11px] text-slate-400 leading-tight">
            Prisma ORM &amp; Role-Verified Auth active.
          </p>
        </div>
      )}

      {/* User Section */}
      <div className="p-4 border-t border-slate-800/80 bg-slate-900/40">
        {user ? (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-xs font-semibold text-indigo-300 shrink-0">
                {(user.firstName?.[0] || user.email[0]).toUpperCase()}
                {(user.lastName?.[0] || '').toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-slate-200 truncate">
                  {user.firstName} {user.lastName}
                </p>
                <p className="text-[11px] text-slate-400 truncate flex items-center gap-1 font-mono">
                  <ShieldCheck className="w-3 h-3 text-emerald-400 shrink-0" />
                  {user.role}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Logout"
              aria-label="Logout"
              className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors ml-1"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <Link
            href="/login"
            className="flex items-center justify-center gap-2 w-full py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors shadow-sm"
          >
            <LogIn className="w-3.5 h-3.5" />
            Sign In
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
        <aside className="w-64 bg-slate-900/90 border-r border-slate-800 h-screen shrink-0" />
      }
    >
      <SidebarContent />
    </Suspense>
  );
}

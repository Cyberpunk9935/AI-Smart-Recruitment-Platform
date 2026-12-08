'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { io } from 'socket.io-client';
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  CheckCheck,
  ChevronDown,
  HelpCircle,
  KeyRound,
  Loader2,
  LogOut,
  Menu,
  Moon,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { VideoBackgroundToggle } from '@/components/VideoBackground';
import UserAvatar from '@/components/ui/UserAvatar';
import { api } from '@/lib/api';
import { getDashboardRouteForRole } from '@/components/auth/authUtils';
import { triggerCommandPalette } from './CommandPalette';

interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: string;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
}

export default function Navbar() {
  const { user, logout, refreshUser } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifError, setNotifError] = useState<string | null>(null);
  const [socketConnected, setSocketConnected] = useState(false);

  const canUseAiScreening =
    user?.role === 'HR' ||
    user?.role === 'RECRUITER' ||
    user?.role === 'HIRING_MANAGER' ||
    user?.role === 'ADMIN';

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      setNotifLoading(true);
      setNotifError(null);
      const res = await api.getNotifications(25);
      setNotifications(Array.isArray(res?.notifications) ? res.notifications : []);
      setUnreadCount(typeof res?.unreadCount === 'number' ? res.unreadCount : 0);
    } catch (err: any) {
      setNotifError(err?.message || 'Unable to load notifications.');
    } finally {
      setNotifLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      loadNotifications();
    } else {
      setNotifications([]);
      setUnreadCount(0);
    }
  }, [user, loadNotifications]);

  // Real-time Socket.IO connection for live workspace & notification sync
  useEffect(() => {
    if (!user) {
      setSocketConnected(false);
      return;
    }
    const rawApi = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
    const socketBase = rawApi.replace(/\/api\/?$/, '');
    const socket = io(socketBase, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 3,
      timeout: 5000,
    });

    socket.on('connect', () => {
      setSocketConnected(true);
      socket.emit('subscribe', {
        userId: user.id,
        metrics: ['funnel', 'quality'],
      });
    });

    socket.on('metrics-update', (payload) => {
      loadNotifications();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('workspace-metrics-update', { detail: payload })
        );
      }
    });

    socket.on('disconnect', () => setSocketConnected(false));
    socket.on('connect_error', () => setSocketConnected(false));

    return () => {
      socket.disconnect();
    };
  }, [user, loadNotifications]);

  const handleToggleNotifications = () => {
    const nextOpen = !notifOpen;
    setNotifOpen(nextOpen);
    setMenuOpen(false);
    if (nextOpen) {
      loadNotifications();
    }
  };

  const handleNotificationClick = async (item: NotificationItem) => {
    if (!item.isRead) {
      try {
        await api.markNotificationRead(item.id);
        setNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // Ignore read update error and still allow navigation
      }
    }
    setNotifOpen(false);
    if (item.link) {
      router.push(item.link);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err: any) {
      setNotifError(err?.message || 'Failed to mark notifications as read.');
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshUser(), loadNotifications()]);
    router.refresh();
    setTimeout(() => setRefreshing(false), 500);
  };

  // Destination links verified per role (no misleading loops back to dashboards)
  const settingsHref =
    user?.role === 'CANDIDATE' ? '/candidate/settings' : '/settings';

  const notificationsPageHref =
    user?.role === 'CANDIDATE'
      ? '/candidate/notifications'
      : user?.role === 'ADMIN'
        ? '/dashboard/admin?tab=audit'
        : null;

  const handleBack = () => {
    const fallbackRoute = getDashboardRouteForRole(user?.role);
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push(fallbackRoute);
    }
  };

  return (
    <header className="h-16 border-b border-[var(--border-subtle)] bg-[var(--chrome-surface,#090B0F)] px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20 transition-colors duration-200">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent('toggle-mobile-sidebar'))}
          title="Open navigation"
          aria-label="Open navigation"
          className="md:hidden p-2 rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-text)]"
        >
          <Menu className="w-4 h-4" strokeWidth={1.5} />
        </button>
        <button
          type="button"
          onClick={handleBack}
          title="Go back"
          aria-label="Go back"
          className="h-8 px-2.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:border-[var(--accent-border)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-text)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
          <span>Back</span>
        </button>
        <Link
          href={getDashboardRouteForRole(user?.role)}
          className="text-xs font-medium px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] flex items-center gap-2 hover:text-[var(--text-primary)] hover:border-[var(--accent-border)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-text)]"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#C89B3C]" />
          RecruitAI workspace
        </Link>
      </div>

      <div className="flex items-center gap-2 relative">
        <button
          type="button"
          onClick={triggerCommandPalette}
          aria-label="Open quick search"
          data-testid="navbar-command-trigger"
          className="hidden md:flex items-center gap-2 h-9 px-3 rounded-lg bg-[var(--bg-surface-elevated)] hover:border-[var(--accent-border)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-text)]"
        >
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)]" strokeWidth={1.5} />
          <span>Search</span>
          <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[10px] font-mono text-[var(--text-muted)]">
            Ctrl K
          </kbd>
        </button>

        {socketConnected && (
          <span
            title="Real-time WebSocket stream active"
            className="hidden lg:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-[var(--success-bg)] border border-[var(--success-border)] text-[11px] font-mono text-[var(--success-text)]"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--success-text)]" />
            Live
          </span>
        )}

        {canUseAiScreening && (
          <Link
            href="/screening"
            className="hidden sm:flex items-center gap-2 h-9 px-3.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:border-[var(--accent-border)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] transition-colors duration-150"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#C89B3C]" strokeWidth={1.5} />
            <span>Screen candidates</span>
          </Link>
        )}

        <VideoBackgroundToggle />

        <button
          type="button"
          onClick={toggleTheme}
          title={isDark ? 'Switch to Light mode' : 'Switch to Dark mode'}
          aria-label={isDark ? 'Switch to Light mode' : 'Switch to Dark mode'}
          aria-pressed={!isDark}
          data-testid="navbar-theme-toggle"
          className="p-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:border-[var(--accent-border)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-text)]"
        >
          {isDark ? (
            <Sun className="w-4 h-4 text-[#FBBF24]" strokeWidth={1.5} />
          ) : (
            <Moon className="w-4 h-4 text-[#2563EB]" strokeWidth={1.5} />
          )}
        </button>

        <button
          type="button"
          onClick={handleRefresh}
          title="Refresh workspace"
          aria-label="Refresh workspace"
          className="p-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:border-[var(--accent-border)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-text)]"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} strokeWidth={1.5} />
        </button>

        {user && (
          <div className="relative">
            <button
              type="button"
              onClick={handleToggleNotifications}
              title="Notifications"
              aria-label="Notifications"
              aria-expanded={notifOpen}
              className="p-2 rounded-lg bg-[var(--bg-surface-elevated)] hover:border-[var(--accent-border)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-150 relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-text)]"
            >
              <Bell className="w-4 h-4" strokeWidth={1.5} />
              {unreadCount > 0 && (
                <span
                  data-testid="unread-badge"
                  className="min-w-[16px] h-4 px-1 rounded bg-[#C89B3C] text-[#141415] text-[10px] font-mono tabular-nums font-medium flex items-center justify-center absolute -top-1 -right-1"
                >
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div
                role="dialog"
                aria-label="Notifications panel"
                className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-2xl p-3 text-xs z-50 space-y-2.5"
              >
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-[var(--text-primary)]">Notifications</span>
                    {unreadCount > 0 && (
                      <span className="text-[11px] text-[#C89B3C] font-mono tabular-nums">
                        {unreadCount} unread
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      >
                        <CheckCheck className="w-3.5 h-3.5 text-[#4CC38A]" strokeWidth={1.5} />
                        Mark all read
                      </button>
                    )}
                    {notificationsPageHref && (
                      <Link
                        href={notificationsPageHref}
                        onClick={() => setNotifOpen(false)}
                        className="text-[#C89B3C] hover:underline text-[11px]"
                      >
                        View all
                      </Link>
                    )}
                  </div>
                </div>

                {notifLoading ? (
                  <div className="py-6 flex items-center justify-center gap-2 text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
                    <span>Loading notifications...</span>
                  </div>
                ) : notifError ? (
                  <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 space-y-2">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{notifError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={loadNotifications}
                      className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px]"
                    >
                      Retry
                    </button>
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="py-6 text-center text-slate-400">
                    <Bell className="w-6 h-6 text-slate-500 mx-auto mb-1.5" />
                    <p>No notifications yet.</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      New applications, interviews, and system updates will appear here.
                    </p>
                  </div>
                ) : (
                  <div className="max-h-72 overflow-y-auto space-y-1.5 pr-0.5">
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => handleNotificationClick(n)}
                        className={`w-full text-left p-2.5 rounded-lg border transition-colors ${
                          n.isRead
                            ? 'bg-slate-950/40 border-slate-800/70 text-slate-300 hover:bg-slate-800/60'
                            : 'bg-blue-500/10 border-blue-500/30 text-white hover:bg-blue-500/15'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold leading-snug">{n.title}</span>
                          {!n.isRead && (
                            <span className="w-2 h-2 rounded-full bg-blue-400 shrink-0 mt-1" />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">
                          {n.message}
                        </p>
                        <p className="text-[10px] text-slate-500 mt-1">
                          {new Date(n.createdAt).toLocaleString()}
                        </p>
                      </button>
                    ))}
                  </div>
                )}

                <div className="pt-1 border-t border-white/[0.08]">
                  <Link
                    href="/support"
                    onClick={() => setNotifOpen(false)}
                    className="block w-full text-center py-1.5 rounded-lg bg-[#1A1A20]/75 hover:bg-[#22222A]/85 border border-white/[0.08] text-[#EDEDED] transition-colors"
                  >
                    Help &amp; access support
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}

        {user ? (
          <div className="relative pl-2 border-l border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => {
                setMenuOpen((o) => !o);
                setNotifOpen(false);
              }}
              className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-[var(--bg-surface-elevated)] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-text)]"
            >
              <span className="text-xs text-[var(--text-secondary)] hidden md:inline">
                Role: <strong className="font-medium text-[var(--text-primary)]">{user.role}</strong>
              </span>
              <UserAvatar user={user} size="sm" shape="circle" />
              <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" strokeWidth={1.5} />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-60 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-2xl p-2 text-xs z-50 space-y-1">
                <div className="px-3 py-2 border-b border-[var(--border-subtle)] flex items-center gap-2.5">
                  <UserAvatar user={user} size="md" shape="circle" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-[var(--text-primary)] truncate">
                      {user.firstName} {user.lastName}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] truncate font-mono">{user.email}</p>
                    <span className="inline-block mt-0.5 text-[11px] font-mono text-[#C89B3C]">
                      {user.role}
                    </span>
                  </div>
                </div>

                {user.role === 'CANDIDATE' && (
                  <Link
                    href="/candidate/profile"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors duration-150"
                  >
                    <UserIcon className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                    My Profile
                  </Link>
                )}

                <Link
                  href={settingsHref}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors duration-150"
                >
                  <Settings className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                  Account Settings
                </Link>

                {user.role === 'ADMIN' && (
                  <Link
                    href="/dashboard/admin?tab=settings"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors duration-150"
                  >
                    <ShieldCheck className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                    System Settings
                  </Link>
                )}

                <Link
                  href="/settings#security"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors duration-150"
                >
                  <KeyRound className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                  Change Password
                </Link>
                <Link
                  href="/support"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors duration-150"
                >
                  <HelpCircle className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                  Help &amp; Support
                </Link>
                <div className="pt-1 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[#E5484D] hover:bg-[var(--bg-surface-elevated)] transition-colors duration-150"
                  >
                    <LogOut className="w-4 h-4" strokeWidth={1.5} />
                    Sign Out
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <Link
            href="/login"
            className="text-xs font-medium px-3 py-1.5 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white transition-colors duration-150"
          >
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}

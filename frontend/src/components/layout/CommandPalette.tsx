'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  Briefcase,
  CornerDownLeft,
  Search,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { getNavItemsForRole } from '@/config/navigation';
import { api } from '@/lib/api';

interface PaletteItem {
  id: string;
  section: 'Navigation' | 'Open Jobs' | 'Candidates';
  title: string;
  subtitle?: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const OPEN_COMMAND_PALETTE_EVENT = 'open-command-palette';

export function triggerCommandPalette() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OPEN_COMMAND_PALETTE_EVENT));
  }
}

export default function CommandPalette() {
  const { user } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [searchingRemote, setSearchingRemote] = useState(false);
  const [remoteJobs, setRemoteJobs] = useState<PaletteItem[]>([]);
  const [remoteCandidates, setRemoteCandidates] = useState<PaletteItem[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const role = user?.role || 'CANDIDATE';
  const isStaff =
    role === 'HR' ||
    role === 'RECRUITER' ||
    role === 'HIRING_MANAGER' ||
    role === 'ADMIN';

  const navItems: PaletteItem[] = useMemo(() => {
    return getNavItemsForRole(role).map((item) => ({
      id: `nav-${item.id}`,
      section: 'Navigation',
      title: item.name,
      subtitle: item.href,
      href: item.href,
      icon: item.icon,
    }));
  }, [role]);

  // Global keyboard shortcut (Ctrl+K / Cmd+K) and external trigger
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape' && open) {
        e.preventDefault();
        setOpen(false);
      }
    };

    const onOpenEvent = () => setOpen(true);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener(OPEN_COMMAND_PALETTE_EVENT, onOpenEvent);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener(OPEN_COMMAND_PALETTE_EVENT, onOpenEvent);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  // Live debounced backend lookup when user types >= 2 characters
  useEffect(() => {
    if (!open || !user) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setRemoteJobs([]);
      setRemoteCandidates([]);
      setSearchingRemote(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        setSearchingRemote(true);
        const jobsPromise = api
          .getJobs({ search: trimmed, limit: 5 })
          .catch(() => ({ jobs: [] }));
        const candsPromise = isStaff
          ? api.getCandidates({ search: trimmed, limit: 5 }).catch(() => ({ candidates: [] }))
          : Promise.resolve({ candidates: [] });

        const [jobsRes, candsRes] = await Promise.all([jobsPromise, candsPromise]);
        if (cancelled) return;

        const jobHrefBase = role === 'CANDIDATE' ? '/candidate/jobs' : '/jobs';
        setRemoteJobs(
          (jobsRes.jobs || []).map((job) => ({
            id: `job-${job.id}`,
            section: 'Open Jobs',
            title: job.title,
            subtitle: `${job.department} · ${job.location || 'Remote'}`,
            href:
              role === 'CANDIDATE'
                ? `${jobHrefBase}?jobId=${encodeURIComponent(job.id)}`
                : `${jobHrefBase}?search=${encodeURIComponent(job.title)}`,
            icon: Briefcase,
          }))
        );

        setRemoteCandidates(
          (candsRes.candidates || []).map((cand) => ({
            id: `cand-${cand.id}`,
            section: 'Candidates',
            title: `${cand.firstName} ${cand.lastName}`,
            subtitle: `${cand.email}${typeof cand.score === 'number' ? ` · Score ${Math.round(cand.score)}%` : ''}`,
            href: `/candidates?search=${encodeURIComponent(cand.email || `${cand.firstName} ${cand.lastName}`)}`,
            icon: User,
          }))
        );
      } finally {
        if (!cancelled) {
          setSearchingRemote(false);
        }
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, user, query, isStaff, role]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedNav = !q
      ? navItems.slice(0, 8)
      : navItems.filter(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            (item.subtitle || '').toLowerCase().includes(q)
        );
    return [...matchedNav, ...remoteJobs, ...remoteCandidates];
  }, [navItems, remoteJobs, remoteCandidates, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, filteredItems.length]);

  const navigateTo = useCallback(
    (item: PaletteItem) => {
      setOpen(false);
      router.push(item.href);
    },
    [router]
  );

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (filteredItems.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filteredItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
    } else if (e.key === 'Enter' && filteredItems[activeIndex]) {
      e.preventDefault();
      navigateTo(filteredItems[activeIndex]);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-start justify-center pt-[14vh] px-4"
          onClick={() => setOpen(false)}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Quick command palette"
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-2xl overflow-hidden"
          >
            {/* Search Input */}
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--border-subtle)]">
              <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder={
                  isStaff
                    ? 'Jump to a page, job posting, or candidate...'
                    : 'Jump to a page or search open jobs...'
                }
                aria-label="Quick jump search"
                data-testid="command-palette-input"
                className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear query"
                  className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[10px] font-mono text-[var(--text-muted)]">
                Esc
              </kbd>
            </div>

            {/* Results List */}
            <div className="max-h-80 overflow-y-auto p-2 space-y-1">
              {filteredItems.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--text-muted)]">
                  {searchingRemote ? 'Searching workspace...' : 'No matching pages or records found.'}
                </p>
              ) : (
                filteredItems.map((item, idx) => {
                  const Icon = item.icon;
                  const isActive = idx === activeIndex;
                  const prevSection = idx > 0 ? filteredItems[idx - 1].section : null;
                  const showSectionHeader = item.section !== prevSection;
                  return (
                    <React.Fragment key={item.id}>
                      {showSectionHeader && (
                        <div className="px-2.5 pt-2 pb-1 text-[11px] font-medium text-[var(--text-muted)]">
                          {item.section}
                        </div>
                      )}
                      <button
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => navigateTo(item)}
                        className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
                          isActive
                            ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-primary)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-elevated)]/60'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                              {item.title}
                            </p>
                            {item.subtitle && (
                              <p className="text-[11px] text-[var(--text-muted)] truncate font-mono">
                                {item.subtitle}
                              </p>
                            )}
                          </div>
                        </div>
                        {isActive && (
                          <CornerDownLeft className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                        )}
                      </button>
                    </React.Fragment>
                  );
                })
              )}
            </div>

            <div className="px-4 py-2 border-t border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-between text-[11px] text-[var(--text-muted)]">
              <span>Navigate with ↑ ↓ and Enter</span>
              {searchingRemote ? (
                <span className="font-mono">Searching records...</span>
              ) : (
                <span className="font-mono">Ctrl+K</span>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

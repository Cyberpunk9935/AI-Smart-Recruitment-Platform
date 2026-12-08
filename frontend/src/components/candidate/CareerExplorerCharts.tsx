'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { CareerEmploymentTypeCount, CareerRoleSuggestion } from '@/types';
import {
  BarChart3,
  Check,
  ChevronDown,
  PieChart as PieChartIcon,
  Search,
  X,
} from 'lucide-react';

export interface ChartPalette {
  blue: string;
  teal: string;
  violet: string;
  amber: string;
  pink: string;
  emerald: string;
}

const DARK_PALETTE: ChartPalette = {
  blue: '#60A5FA',
  teal: '#2DD4BF',
  violet: '#A78BFA',
  amber: '#FBBF24',
  pink: '#F472B6',
  emerald: '#34D399',
};

const LIGHT_PALETTE: ChartPalette = {
  blue: '#2563EB',
  teal: '#0D9488',
  violet: '#7C3AED',
  amber: '#D97706',
  pink: '#DB2777',
  emerald: '#059669',
};

export function useIsDarkTheme(): boolean {
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    const computeDark = () => {
      const root = document.documentElement;
      const dataTheme = root.getAttribute('data-theme');
      if (dataTheme === 'light' || root.classList.contains('light')) {
        return false;
      }
      if (dataTheme === 'dark' || root.classList.contains('dark')) {
        return true;
      }
      return true;
    };

    setIsDark(computeDark());

    const observer = new MutationObserver(() => {
      setIsDark(computeDark());
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme'],
    });
    return () => observer.disconnect();
  }, []);

  return isDark;
}

export function getEmploymentTypeColor(type: string, isDark: boolean): string {
  const palette = isDark ? DARK_PALETTE : LIGHT_PALETTE;
  switch (type.trim().toUpperCase()) {
    case 'FULL_TIME':
      return palette.blue;
    case 'PART_TIME':
      return palette.teal;
    case 'CONTRACT':
      return palette.violet;
    case 'INTERNSHIP':
      return palette.amber;
    default: {
      // Deterministic hash for any other employment types in data
      let hash = 0;
      for (let i = 0; i < type.length; i += 1) {
        hash = (hash * 31 + type.charCodeAt(i)) % 3;
      }
      if (hash === 0) return palette.pink;
      if (hash === 1) return palette.emerald;
      return palette.blue;
    }
  }
}

export function getBarSeriesColor(index: number, isDark: boolean): string {
  const palette = isDark ? DARK_PALETTE : LIGHT_PALETTE;
  const order = [palette.blue, palette.teal, palette.violet, palette.amber];
  return order[index % order.length];
}

interface AllCareerPathsSelectorProps {
  roles: CareerRoleSuggestion[];
  selectedRoleId: string;
  onSelectRole: (roleId: string) => void;
  idPrefix?: string;
}

export function AllCareerPathsSelector({
  roles,
  selectedRoleId,
  onSelectRole,
  idPrefix = 'career-selector',
}: AllCareerPathsSelectorProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const selectedRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) || roles[0] || null,
    [roles, selectedRoleId]
  );

  const filteredRoles = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return roles;
    return roles.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.matchedSkills.some((s) => s.toLowerCase().includes(q))
    );
  }, [roles, query]);

  useEffect(() => {
    setHighlightedIdx(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) =>
        filteredRoles.length === 0 ? 0 : (prev + 1) % filteredRoles.length
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) =>
        filteredRoles.length === 0
          ? 0
          : (prev - 1 + filteredRoles.length) % filteredRoles.length
      );
    } else if (e.key === 'Enter' && filteredRoles[highlightedIdx]) {
      e.preventDefault();
      onSelectRole(filteredRoles[highlightedIdx].id);
      setOpen(false);
      setQuery('');
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <label
        htmlFor={`${idPrefix}-trigger`}
        className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1"
      >
        All career paths ({roles.length})
      </label>
      <button
        id={`${idPrefix}-trigger`}
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        aria-haspopup="listbox"
        data-testid={`${idPrefix}-trigger`}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--bg-surface-elevated)] hover:border-[var(--accent-border)] border border-[var(--border-subtle)] text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--chart-blue)]"
      >
        <div className="min-w-0 flex items-center gap-2">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          <span className="text-xs font-medium text-[var(--text-primary)] truncate">
            {selectedRole ? selectedRole.title : 'Select a career path'}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {selectedRole && (
            <span className="text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]">
              {selectedRole.matchPercentage}% · {selectedRole.totalOpenJobsCount} open
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-[var(--text-muted)] transition-transform ${
              open ? 'rotate-180' : ''
            }`}
          />
        </div>
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 z-40 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-2xl p-2 space-y-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="Search career path or skill..."
              aria-label="Search all career paths"
              data-testid={`${idPrefix}-search`}
              className="w-full rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)] pl-8 pr-7 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-border)]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear career search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div
            role="listbox"
            aria-label="All career paths"
            className="max-h-60 overflow-y-auto space-y-1 pr-0.5"
          >
            {filteredRoles.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] text-center py-3">
                No career paths match &ldquo;{query}&rdquo;.
              </p>
            ) : (
              filteredRoles.map((role, idx) => {
                const isSelected = role.id === selectedRoleId;
                const isHighlighted = idx === highlightedIdx;
                return (
                  <button
                    key={role.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onSelectRole(role.id);
                      setOpen(false);
                      setQuery('');
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors ${
                      isSelected
                        ? 'bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--text-primary)]'
                        : isHighlighted
                        ? 'bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)]'
                        : 'hover:bg-[var(--bg-surface-elevated)] border border-transparent text-[var(--text-secondary)]'
                    }`}
                  >
                    <div className="min-w-0 flex items-center gap-1.5">
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
                      )}
                      <span className="font-medium text-[var(--text-primary)] truncate">
                        {role.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 font-mono text-[11px] tabular-nums">
                      <span className="text-[var(--accent-text)] font-semibold">
                        {role.matchPercentage}%
                      </span>
                      <span className="text-[var(--text-muted)]">
                        · {role.totalOpenJobsCount}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface SkillMatchBarChartProps {
  roles: CareerRoleSuggestion[];
  selectedRoleId: string;
  onSelectRole: (roleId: string) => void;
  showAllSelector?: boolean;
}

export function SkillMatchBarChart({
  roles,
  selectedRoleId,
  onSelectRole,
  showAllSelector = true,
}: SkillMatchBarChartProps) {
  const isDark = useIsDarkTheme();
  const rowRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Show top 5 recommended paths initially; if user picks one outside top 5, pin it at the bottom
  const topFive = useMemo(() => roles.slice(0, 5), [roles]);
  const selectedOutsideTopFive = useMemo(() => {
    const inTop = topFive.some((r) => r.id === selectedRoleId);
    if (inTop) return null;
    return roles.find((r) => r.id === selectedRoleId) || null;
  }, [topFive, roles, selectedRoleId]);

  const displayedRows = useMemo(
    () => (selectedOutsideTopFive ? [...topFive, selectedOutsideTopFive] : topFive),
    [topFive, selectedOutsideTopFive]
  );

  const handleRowKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (displayedRows.length === 0) return;
    let nextIdx: number | null = null;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      nextIdx = (idx + 1) % displayedRows.length;
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      nextIdx = (idx - 1 + displayedRows.length) % displayedRows.length;
    } else if (e.key === 'Home') {
      e.preventDefault();
      nextIdx = 0;
    } else if (e.key === 'End') {
      e.preventDefault();
      nextIdx = displayedRows.length - 1;
    }

    if (nextIdx !== null) {
      rowRefs.current[nextIdx]?.focus();
      onSelectRole(displayedRows[nextIdx].id);
    }
  };

  return (
    <section
      aria-label="Skill match by career"
      className="glass-panel rounded-2xl border border-[var(--border-subtle)] p-4 space-y-3.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4 text-[var(--chart-blue)] shrink-0" />
            Skill Match by Career
          </h2>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
            Top {Math.min(5, roles.length)} paths on a 0–100% scale. Click or use arrow keys.
          </p>
        </div>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)] shrink-0">
          0–100%
        </span>
      </div>

      {/* Horizontal Bar Rows */}
      <div
        role="listbox"
        aria-label="Skill match horizontal bar chart"
        className="space-y-2"
      >
        {displayedRows.map((role, index) => {
          const isSelected = role.id === selectedRoleId;
          const barColor = getBarSeriesColor(index, isDark);
          const pct = Math.max(0, Math.min(100, role.matchPercentage));
          const isPinnedExtra =
            Boolean(selectedOutsideTopFive) && role.id === selectedOutsideTopFive?.id;

          return (
            <React.Fragment key={role.id}>
              {isPinnedExtra && (
                <div className="pt-1 border-t border-dashed border-[var(--border-subtle)] flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)]">
                  <span>Selected from all paths</span>
                </div>
              )}
              <button
                ref={(el) => {
                  rowRefs.current[index] = el;
                }}
                type="button"
                role="option"
                aria-selected={isSelected}
                data-testid={`career-bar-${role.id}`}
                onClick={() => onSelectRole(role.id)}
                onKeyDown={(e) => handleRowKeyDown(e, index)}
                className={`w-full text-left rounded-xl p-2.5 border transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--chart-blue)] ${
                  isSelected
                    ? 'bg-[var(--bg-surface-elevated)] shadow-sm'
                    : 'bg-[var(--bg-surface)]/50 border-[var(--border-subtle)] hover:bg-[var(--bg-surface-elevated)]/80'
                }`}
                style={
                  isSelected
                    ? {
                        borderColor: barColor,
                        boxShadow: `inset 3px 0 0 ${barColor}`,
                      }
                    : undefined
                }
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="min-w-0 flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: barColor }}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                      {role.title}
                    </span>
                    {isSelected && (
                      <span
                        className="text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded font-semibold shrink-0"
                        style={{
                          backgroundColor: `${barColor}22`,
                          color: barColor,
                        }}
                      >
                        Selected
                      </span>
                    )}
                  </div>

                  {/* Separate Open-Job Count */}
                  <span
                    data-testid={`career-open-count-${role.id}`}
                    className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded border shrink-0 ${
                      role.totalOpenJobsCount > 0
                        ? 'bg-[var(--bg-surface-elevated)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                        : 'bg-[var(--bg-surface-elevated)]/60 border-[var(--border-subtle)] text-[var(--text-muted)]'
                    }`}
                  >
                    {role.totalOpenJobsCount}{' '}
                    {role.totalOpenJobsCount === 1 ? 'job' : 'jobs'}
                  </span>
                </div>

                {/* 0-100% Track + Exact Score on Every Bar */}
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 h-4 rounded-md bg-[var(--bg-input)] border border-[var(--border-subtle)] overflow-hidden">
                    {/* Subtle 25/50/75 scale tick marks */}
                    <span
                      aria-hidden="true"
                      className="absolute left-1/4 top-0 bottom-0 w-px bg-[var(--border-subtle)] opacity-60 pointer-events-none"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute left-1/2 top-0 bottom-0 w-px bg-[var(--border-subtle)] opacity-60 pointer-events-none"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute left-3/4 top-0 bottom-0 w-px bg-[var(--border-subtle)] opacity-60 pointer-events-none"
                    />
                    <div
                      className="h-full rounded-l-md transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: barColor,
                        opacity: isSelected ? 1 : 0.85,
                      }}
                    />
                  </div>
                  <span
                    data-testid={`career-match-score-${role.id}`}
                    className="w-10 text-right text-xs font-mono tabular-nums font-bold shrink-0"
                    style={{ color: barColor }}
                  >
                    {pct}%
                  </span>
                </div>
              </button>
            </React.Fragment>
          );
        })}

        {/* 0-100% Scale Footer */}
        <div
          aria-hidden="true"
          className="flex items-center justify-between pr-12 pl-1 text-[10px] font-mono tabular-nums text-[var(--text-muted)] pt-0.5"
        >
          <span>0%</span>
          <span>25%</span>
          <span>50%</span>
          <span>75%</span>
          <span>100%</span>
        </div>
      </div>

      {showAllSelector && roles.length > 0 && (
        <div className="pt-2 border-t border-[var(--border-subtle)]">
          <AllCareerPathsSelector
            roles={roles}
            selectedRoleId={selectedRoleId}
            onSelectRole={onSelectRole}
            idPrefix="desktop-career-selector"
          />
        </div>
      )}
    </section>
  );
}

interface EmploymentTypeDonutChartProps {
  roleTitle: string;
  totalOpenJobs: number;
  breakdown: CareerEmploymentTypeCount[];
  activeEmploymentType: string;
  onToggleEmploymentType: (type: string) => void;
  loading?: boolean;
  compactMobile?: boolean;
}

const FALLBACK_BREAKDOWN: CareerEmploymentTypeCount[] = [
  { type: 'FULL_TIME', label: 'Full-time', count: 0 },
  { type: 'PART_TIME', label: 'Part-time', count: 0 },
  { type: 'CONTRACT', label: 'Contract', count: 0 },
  { type: 'INTERNSHIP', label: 'Internship', count: 0 },
];

export function EmploymentTypeDonutChart({
  roleTitle,
  totalOpenJobs,
  breakdown,
  activeEmploymentType,
  onToggleEmploymentType,
  loading = false,
  compactMobile = false,
}: EmploymentTypeDonutChartProps) {
  const isDark = useIsDarkTheme();

  const items = breakdown.length > 0 ? breakdown : FALLBACK_BREAKDOWN;
  const nonZeroSlices = useMemo(
    () =>
      items
        .filter((item) => item.count > 0)
        .map((item) => ({
          ...item,
          color: getEmploymentTypeColor(item.type, isDark),
        })),
    [items, isDark]
  );

  const hasFilter = activeEmploymentType !== 'ALL';

  return (
    <section
      aria-label="Open jobs by employment type"
      className="glass-panel rounded-2xl border border-[var(--border-subtle)] p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
            <PieChartIcon className="w-4 h-4 text-[var(--chart-teal)] shrink-0" />
            <span className="truncate">Open Jobs by Employment Type</span>
          </h2>
          <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
            {roleTitle || 'Selected career'} · Click a slice or label to filter
          </p>
        </div>

        {hasFilter && (
          <button
            type="button"
            onClick={() => onToggleEmploymentType('ALL')}
            className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)] hover:opacity-90 shrink-0"
          >
            Reset
          </button>
        )}
      </div>

      {loading && nonZeroSlices.length === 0 ? (
        <div className="py-6 text-center text-xs text-[var(--text-muted)]">
          Loading employment breakdown...
        </div>
      ) : totalOpenJobs === 0 ? (
        <div
          data-testid={compactMobile ? 'donut-empty-mobile' : 'donut-empty'}
          className="rounded-xl bg-[var(--bg-surface-elevated)]/70 border border-[var(--border-subtle)] p-4 flex items-center gap-3.5"
        >
          <div className="relative w-20 h-20 rounded-full border-[6px] border-dashed border-[var(--border-subtle)] flex flex-col items-center justify-center shrink-0">
            <span className="text-base font-bold font-mono tabular-nums text-[var(--text-primary)]">
              0
            </span>
            <span className="text-[9px] text-[var(--text-muted)] uppercase">open</span>
          </div>
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-medium text-[var(--text-primary)]">
              No open jobs for this career right now.
            </p>
            <p className="text-[11px] text-[var(--text-muted)]">
              Try another career path or adjust skills to explore live vacancies.
            </p>
          </div>
        </div>
      ) : (
        <div
          className={`flex ${
            compactMobile
              ? 'flex-row items-center gap-3'
              : 'flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-3.5'
          }`}
        >
          {/* Recharts Donut Chart */}
          <div
            className={`relative shrink-0 ${
              compactMobile ? 'w-[108px] h-[108px]' : 'w-[144px] h-[144px]'
            }`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={nonZeroSlices}
                  dataKey="count"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius={compactMobile ? 33 : 45}
                  outerRadius={compactMobile ? 48 : 64}
                  paddingAngle={nonZeroSlices.length > 1 ? 3 : 0}
                  stroke="transparent"
                  isAnimationActive={false}
                  onClick={(entry: any) => {
                    if (entry?.type) {
                      onToggleEmploymentType(entry.type);
                    }
                  }}
                >
                  {nonZeroSlices.map((slice) => {
                    const isActive = activeEmploymentType === slice.type;
                    const isDimmed = hasFilter && !isActive;
                    return (
                      <Cell
                        key={slice.type}
                        fill={slice.color}
                        fillOpacity={isDimmed ? 0.32 : 1}
                        stroke={isActive ? 'var(--text-primary)' : 'transparent'}
                        strokeWidth={isActive ? 2 : 0}
                        style={{ cursor: 'pointer', outline: 'none' }}
                      />
                    );
                  })}
                </Pie>
                <Tooltip
                  formatter={(value: any, name: any) => [`${value} open`, `${name}`]}
                  contentStyle={{
                    backgroundColor: isDark ? '#0e1116' : '#ffffff',
                    borderColor: isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.15)',
                    borderRadius: '10px',
                    fontSize: '11px',
                    color: isDark ? '#ededed' : '#0f172a',
                    padding: '6px 10px',
                  }}
                  itemStyle={{
                    color: isDark ? '#ededed' : '#0f172a',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* Center Total Open Jobs */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span
                data-testid={compactMobile ? 'donut-total-mobile' : 'donut-total'}
                className={`${
                  compactMobile ? 'text-lg' : 'text-xl'
                } font-bold font-mono tabular-nums text-[var(--text-primary)] leading-none`}
              >
                {totalOpenJobs}
              </span>
              <span className="text-[10px] text-[var(--text-muted)] mt-0.5">
                {totalOpenJobs === 1 ? 'open job' : 'open jobs'}
              </span>
            </div>
          </div>

          {/* Clickable Legend with Full Breakdown */}
          <div
            className={`flex-1 w-full min-w-0 ${
              compactMobile ? 'grid grid-cols-2 gap-1.5' : 'space-y-1.5'
            }`}
          >
            {items.map((item) => {
              const color = getEmploymentTypeColor(item.type, isDark);
              const isSelected = activeEmploymentType === item.type;
              const isEmpty = item.count === 0;
              return (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => onToggleEmploymentType(item.type)}
                  aria-pressed={isSelected}
                  data-testid={`${compactMobile ? 'donut-legend-mobile' : 'donut-legend'}-${item.type}`}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--chart-blue)] ${
                    isSelected
                      ? 'bg-[var(--bg-surface-elevated)] font-semibold'
                      : isEmpty
                      ? 'bg-[var(--bg-surface)]/40 border-[var(--border-subtle)] opacity-60 hover:opacity-90'
                      : 'bg-[var(--bg-surface)]/70 border-[var(--border-subtle)] hover:bg-[var(--bg-surface-elevated)]'
                  }`}
                  style={
                    isSelected
                      ? {
                          borderColor: color,
                          boxShadow: `inset 2.5px 0 0 ${color}`,
                        }
                      : undefined
                  }
                >
                  <span className="min-w-0 flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: color }}
                      aria-hidden="true"
                    />
                    <span className="text-[11px] text-[var(--text-primary)] truncate">
                      {item.label}
                    </span>
                  </span>
                  <span className="text-[11px] font-mono tabular-nums font-semibold text-[var(--text-secondary)] shrink-0">
                    {item.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

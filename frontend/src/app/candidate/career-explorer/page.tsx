'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import { formatEmploymentTypeLabel } from '@/components/candidate/CareerRoleCard';
import {
  AllCareerPathsSelector,
  EmploymentTypeDonutChart,
  SkillMatchBarChart,
  getEmploymentTypeColor,
  useIsDarkTheme,
} from '@/components/candidate/CareerExplorerCharts';
import { GlassSkeleton } from '@/components/ui/MotionPrimitives';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { formatSalaryRange } from '@/lib/formatters';
import { api } from '@/lib/api';
import {
  CareerExplorerData,
  CareerRoleJobsData,
} from '@/types';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  FileText,
  HelpCircle,
  Layers,
  MapPin,
  Moon,
  Search,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';

const DEFAULT_EMPLOYMENT_OPTIONS = [
  { value: 'FULL_TIME', label: 'Full-time' },
  { value: 'PART_TIME', label: 'Part-time' },
  { value: 'CONTRACT', label: 'Contract' },
  { value: 'INTERNSHIP', label: 'Internship' },
];

const WORK_MODE_OPTIONS = [
  { value: 'ALL', label: 'Any work mode' },
  { value: 'REMOTE', label: 'Remote' },
  { value: 'HYBRID', label: 'Hybrid' },
  { value: 'ON_SITE', label: 'On-site' },
];

const PAGE_SIZE = 6;

function formatPluralEmploymentLabel(type: string, count: number): string {
  const normalized = type.trim().toUpperCase();
  if (normalized === 'INTERNSHIP') return count === 1 ? 'internship' : 'internships';
  if (normalized === 'CONTRACT') return count === 1 ? 'contract' : 'contracts';
  if (normalized === 'FULL_TIME') return count === 1 ? 'full-time job' : 'full-time jobs';
  if (normalized === 'PART_TIME') return count === 1 ? 'part-time job' : 'part-time jobs';
  const base = formatEmploymentTypeLabel(normalized).toLowerCase();
  return count === 1 ? `${base} job` : `${base} jobs`;
}

export default function CandidateCareerExplorerPage() {
  return (
    <ProtectedRoute allowedRoles={['CANDIDATE', 'ADMIN']}>
      <AppShell>
        <Suspense
          fallback={
            <div className="space-y-4 pb-12">
              <GlassSkeleton className="h-24 rounded-2xl" />
              <div className="grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] gap-5">
                <div className="space-y-4">
                  <GlassSkeleton className="h-72 rounded-2xl" />
                  <GlassSkeleton className="h-56 rounded-2xl" />
                </div>
                <GlassSkeleton className="h-[520px] rounded-2xl" />
              </div>
            </div>
          }
        >
          <CareerExplorerBrowser />
        </Suspense>
      </AppShell>
    </ProtectedRoute>
  );
}

function CareerExplorerBrowser() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  // Initial URL query parameters
  const initialRole = searchParams.get('role') || '';
  const initialSearch = searchParams.get('q') || '';
  const initialEmploymentType = (searchParams.get('employmentType') || 'ALL').toUpperCase();
  const initialWorkMode = (searchParams.get('workMode') || 'ALL').toUpperCase();
  const initialLocation = searchParams.get('location') || '';
  const initialPageRaw = parseInt(searchParams.get('page') || '1', 10);
  const initialPage = !Number.isNaN(initialPageRaw) && initialPageRaw > 0 ? initialPageRaw : 1;

  // Career summaries & selection
  const [explorer, setExplorer] = useState<CareerExplorerData | null>(null);
  const [selectedRoleId, setSelectedRoleId] = useState<string>(initialRole);
  const [summariesLoading, setSummariesLoading] = useState(true);
  const [summariesError, setSummariesError] = useState<string | null>(null);

  // Mobile expandable full bar chart
  const [mobileBarExpanded, setMobileBarExpanded] = useState(false);

  // Right-pane filters, pagination, and fetched jobs
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);
  const [employmentType, setEmploymentType] = useState(
    initialEmploymentType && initialEmploymentType !== 'ALL' ? initialEmploymentType : 'ALL'
  );
  const [workMode, setWorkMode] = useState(
    ['REMOTE', 'HYBRID', 'ON_SITE'].includes(initialWorkMode) ? initialWorkMode : 'ALL'
  );
  const [locationInput, setLocationInput] = useState(initialLocation);
  const [debouncedLocation, setDebouncedLocation] = useState(initialLocation);
  const [page, setPage] = useState<number>(initialPage);

  const [roleJobsData, setRoleJobsData] = useState<CareerRoleJobsData | null>(null);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [jobsError, setJobsError] = useState<string | null>(null);
  const [whyOpen, setWhyOpen] = useState(false);

  const [appliedJobIds, setAppliedJobIds] = useState<Set<string>>(new Set());
  const [applyingJobId, setApplyingJobId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Refs for race-condition protection & independent scroll reset
  const jobsAbortRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);
  const rightPaneScrollRef = useRef<HTMLDivElement | null>(null);

  // Theme switcher persisted via ThemeContext
  const handleToggleColorTheme = () => {
    toggleTheme();
  };

  // Debounce text inputs smoothly
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 220);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedLocation(locationInput.trim());
    }, 220);
    return () => clearTimeout(timer);
  }, [locationInput]);

  // Build current URL query string for deep-link preservation
  const currentExplorerQuery = useMemo(() => {
    const params = new URLSearchParams();
    if (selectedRoleId) params.set('role', selectedRoleId);
    if (debouncedSearch) params.set('q', debouncedSearch);
    if (employmentType !== 'ALL') params.set('employmentType', employmentType);
    if (workMode !== 'ALL') params.set('workMode', workMode);
    if (debouncedLocation) params.set('location', debouncedLocation);
    if (page > 1) params.set('page', String(page));
    return params.toString();
  }, [selectedRoleId, debouncedSearch, employmentType, workMode, debouncedLocation, page]);

  // Sync URL query params cleanly without resetting outer window scroll
  useEffect(() => {
    if (summariesLoading) return;
    const targetUrl = currentExplorerQuery
      ? `/candidate/career-explorer?${currentExplorerQuery}`
      : '/candidate/career-explorer';
    router.replace(targetUrl, { scroll: false });
  }, [currentExplorerQuery, summariesLoading, router]);

  // Load career path summaries once on mount (lightweight includeJobs=false)
  const loadCareerSummaries = useCallback(async () => {
    try {
      setSummariesLoading(true);
      setSummariesError(null);
      const [expData, appsRes] = await Promise.all([
        api.getMyCareerExplorer({ includeJobs: false }),
        api.getApplications({ limit: 100 }).catch(() => ({ applications: [] })),
      ]);
      const apps = Array.isArray(appsRes) ? appsRes : (appsRes as any)?.applications || [];
      setAppliedJobIds(new Set(apps.map((a: any) => a.jobId)));
      setExplorer(expData);

      if (expData.roles.length > 0) {
        setSelectedRoleId((prevRole) => {
          if (prevRole && expData.roles.some((r) => r.id === prevRole)) {
            return prevRole;
          }
          if (initialRole && expData.roles.some((r) => r.id === initialRole)) {
            return initialRole;
          }
          return expData.suggestedDefaultRoleId || expData.roles[0].id;
        });
      } else {
        setSelectedRoleId('');
      }
    } catch (err: any) {
      setSummariesError(err?.message || 'Unable to load Career Explorer paths.');
    } finally {
      setSummariesLoading(false);
    }
  }, [initialRole]);

  useEffect(() => {
    loadCareerSummaries();
  }, [loadCareerSummaries]);

  // Load detailed postings ONLY for the selected career role
  const fetchSelectedRoleJobs = useCallback(
    async (roleIdToLoad: string) => {
      if (!roleIdToLoad) {
        setRoleJobsData(null);
        return;
      }

      if (jobsAbortRef.current) {
        jobsAbortRef.current.abort();
      }
      const controller = new AbortController();
      jobsAbortRef.current = controller;
      const seq = ++requestSeqRef.current;

      try {
        setJobsLoading(true);
        setJobsError(null);

        const data = await api.getCareerRoleJobs(roleIdToLoad, {
          search: debouncedSearch || undefined,
          employmentType,
          workMode,
          location: debouncedLocation || undefined,
          page,
          limit: PAGE_SIZE,
          signal: controller.signal,
        });

        // Prevent stale responses from overwriting newer selections
        if (requestSeqRef.current !== seq) return;
        setRoleJobsData(data);
        if (data.page !== page) {
          setPage(data.page);
        }
      } catch (err: any) {
        if (err?.name === 'AbortError' || controller.signal.aborted) {
          return;
        }
        if (requestSeqRef.current !== seq) return;
        setJobsError(err?.message || 'Failed to load open jobs for this career path.');
      } finally {
        if (requestSeqRef.current === seq) {
          setJobsLoading(false);
        }
      }
    },
    [debouncedSearch, employmentType, workMode, debouncedLocation, page]
  );

  useEffect(() => {
    if (!selectedRoleId) return;
    fetchSelectedRoleJobs(selectedRoleId);
    return () => {
      if (jobsAbortRef.current) {
        jobsAbortRef.current.abort();
      }
    };
  }, [selectedRoleId, fetchSelectedRoleJobs]);

  const handleSelectRole = (nextRoleId: string) => {
    if (nextRoleId === selectedRoleId) return;
    setSelectedRoleId(nextRoleId);
    setPage(1);
    setWhyOpen(false);
    // Reset right pane scroll in place without jumping outer page
    if (rightPaneScrollRef.current) {
      rightPaneScrollRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const handleToggleEmploymentType = (type: string) => {
    const normalized = type.trim().toUpperCase();
    setEmploymentType((prev) =>
      normalized === 'ALL' || prev === normalized ? 'ALL' : normalized
    );
    setPage(1);
    if (rightPaneScrollRef.current) {
      rightPaneScrollRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const handleQuickApply = async (jobId: string, jobTitle: string) => {
    if (!user?.candidateId) {
      setFeedback({
        type: 'error',
        text: 'Please complete your candidate profile before applying.',
      });
      return;
    }
    try {
      setApplyingJobId(jobId);
      await api.createApplication({ candidateId: user.candidateId, jobId });
      setAppliedJobIds((prev) => new Set([...Array.from(prev), jobId]));
      setFeedback({ type: 'success', text: `Application submitted for "${jobTitle}".` });
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Unable to submit application.' });
    } finally {
      setApplyingJobId(null);
    }
  };

  const resetJobFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setEmploymentType('ALL');
    setWorkMode('ALL');
    setLocationInput('');
    setDebouncedLocation('');
    setPage(1);
  };

  const roles = useMemo(() => explorer?.roles || [], [explorer]);
  const selectedRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) || null,
    [roles, selectedRoleId]
  );

  const employmentSelectOptions = useMemo(() => {
    const source = roleJobsData?.employmentTypeCounts?.length
      ? roleJobsData.employmentTypeCounts.map((item) => ({
          value: item.type,
          label: `${item.label} (${item.count})`,
        }))
      : DEFAULT_EMPLOYMENT_OPTIONS;
    return [{ value: 'ALL', label: 'All employment types' }, ...source];
  }, [roleJobsData]);

  const hasActiveJobFilters =
    Boolean(debouncedSearch) ||
    employmentType !== 'ALL' ||
    workMode !== 'ALL' ||
    Boolean(debouncedLocation);

  const returnToPath = currentExplorerQuery
    ? `/candidate/career-explorer?${currentExplorerQuery}`
    : '/candidate/career-explorer';

  const resultRangeLabel = useMemo(() => {
    if (!roleJobsData) return '';
    const {
      totalMatchedForRole,
      totalFilteredCount,
      page: curPage,
      limit,
      totalPages,
    } = roleJobsData;

    if (totalMatchedForRole === 0) {
      return '0 open jobs';
    }

    if (employmentType !== 'ALL') {
      const typePhrase = formatPluralEmploymentLabel(employmentType, totalFilteredCount);
      const base = `${totalFilteredCount} ${typePhrase} · ${totalMatchedForRole} total open ${
        totalMatchedForRole === 1 ? 'job' : 'jobs'
      }`;
      return totalPages > 1 && totalFilteredCount > 0
        ? `${base} (Page ${curPage} of ${totalPages})`
        : base;
    }

    if (hasActiveJobFilters) {
      const base = `${totalFilteredCount} filtered ${
        totalFilteredCount === 1 ? 'result' : 'results'
      } · ${totalMatchedForRole} total open ${totalMatchedForRole === 1 ? 'job' : 'jobs'}`;
      return totalPages > 1 && totalFilteredCount > 0
        ? `${base} (Page ${curPage} of ${totalPages})`
        : base;
    }

    const start = (curPage - 1) * limit + 1;
    const end = Math.min(totalFilteredCount, curPage * limit);
    return `Showing ${start}–${end} of ${totalMatchedForRole} open ${
      totalMatchedForRole === 1 ? 'job' : 'jobs'
    }`;
  }, [roleJobsData, employmentType, hasActiveJobFilters]);

  const currentRoleBreakdown = useMemo(
    () => roleJobsData?.employmentTypeCounts || [],
    [roleJobsData]
  );

  return (
    <div className="space-y-5 pb-12">
      {/* Compact Header */}
      <div className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]">
              Career Explorer
            </span>
            {explorer?.experienceGuidance && (
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                Suggested level: {explorer.experienceGuidance.levelLabel}
              </span>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)] flex items-center gap-2">
            <Compass className="w-5 h-5 text-[var(--accent-text)] shrink-0" strokeWidth={1.7} />
            Interactive Career Match &amp; Vacancies
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Explore career match scores and open job types on the left, then browse matching postings side by side.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs">
          <button
            type="button"
            onClick={handleToggleColorTheme}
            aria-label="Switch color theme"
            data-testid="theme-toggle-btn"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-surface-elevated)] hover:border-[var(--accent-border)] border border-[var(--border-subtle)] font-medium text-[var(--text-primary)] transition-colors"
          >
            {isDark ? (
              <>
                <Sun className="w-3.5 h-3.5 text-[#FBBF24]" />
                Light mode
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-[#2563EB]" />
                Dark mode
              </>
            )}
          </button>
          <Link
            href="/candidate/profile"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-surface-elevated)] hover:border-[var(--accent-border)] border border-[var(--border-subtle)] font-medium text-[var(--text-primary)] transition-colors"
          >
            <UserCheck className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            Edit Skills ({explorer?.candidateSkills.length || 0})
          </Link>
          <Link
            href="/candidate/resumes"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-surface-elevated)] hover:border-[var(--accent-border)] border border-[var(--border-subtle)] font-medium text-[var(--text-primary)] transition-colors"
          >
            <FileText className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            Resume Skills
          </Link>
          <Link
            href="/candidate/jobs"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white font-medium transition-colors"
          >
            <Briefcase className="w-3.5 h-3.5" />
            Browse All Jobs
          </Link>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-[var(--success-bg)] border-[var(--success-border)] text-[var(--success-text)]'
              : 'bg-[var(--error-bg)] border-[var(--error-border)] text-[var(--error-text)]'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {summariesLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] xl:grid-cols-[400px_minmax(0,1fr)] gap-5">
          <div className="space-y-4">
            <GlassSkeleton className="h-72 rounded-2xl" />
            <GlassSkeleton className="h-56 rounded-2xl" />
          </div>
          <GlassSkeleton className="h-[540px] rounded-2xl" />
        </div>
      ) : summariesError ? (
        <div className="glass-panel p-8 rounded-2xl border border-[var(--error-border)] text-center space-y-3 text-xs">
          <AlertCircle className="w-8 h-8 text-[var(--error-text)] mx-auto" />
          <p className="text-[var(--error-text)] font-medium">{summariesError}</p>
          <button
            type="button"
            onClick={loadCareerSummaries}
            className="px-4 py-2 rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-medium"
          >
            Retry
          </button>
        </div>
      ) : !explorer?.hasSavedSkills ? (
        <div className="glass-panel p-10 rounded-2xl border border-dashed border-[var(--border-subtle)] text-center space-y-3 text-xs">
          <Compass className="w-10 h-10 text-[var(--accent-text)] mx-auto" />
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Add skills to get career suggestions
          </h2>
          <p className="text-[var(--text-secondary)] max-w-md mx-auto">
            Save skills in your profile (or parse your resume and confirm extracted skills) to unlock matched career options and related openings.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              href="/candidate/profile"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white font-medium"
            >
              Go to Profile Editor <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/candidate/jobs"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-medium"
            >
              Browse All Open Jobs
            </Link>
          </div>
        </div>
      ) : roles.length === 0 ? (
        <div className="glass-panel p-10 rounded-2xl border border-[var(--border-subtle)] text-center space-y-3 text-xs">
          <Compass className="w-9 h-9 text-[var(--text-muted)] mx-auto" />
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            No matching career paths found for your saved skills
          </h2>
          <p className="text-[var(--text-secondary)] max-w-md mx-auto">
            Add more technical or functional skills in your profile, or browse every open posting directly on the job board.
          </p>
          <Link
            href="/candidate/jobs"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent-bg)] text-white font-medium"
          >
            Browse Job Board <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] xl:grid-cols-[400px_minmax(0,1fr)] gap-5 items-start">
          {/* MOBILE (< lg): Career Selector + Compact Donut Summary + Expandable Bar Chart */}
          <div className="lg:hidden space-y-3">
            <div className="glass-panel p-3.5 rounded-2xl border border-[var(--border-subtle)]">
              <AllCareerPathsSelector
                roles={roles}
                selectedRoleId={selectedRoleId}
                onSelectRole={handleSelectRole}
                idPrefix="mobile-career-selector"
              />
            </div>

            <EmploymentTypeDonutChart
              roleTitle={selectedRole?.title || ''}
              totalOpenJobs={
                roleJobsData?.totalMatchedForRole ?? selectedRole?.totalOpenJobsCount ?? 0
              }
              breakdown={currentRoleBreakdown}
              activeEmploymentType={employmentType}
              onToggleEmploymentType={handleToggleEmploymentType}
              loading={jobsLoading && !roleJobsData}
              compactMobile
            />

            <button
              type="button"
              aria-expanded={mobileBarExpanded}
              data-testid="mobile-bar-expand-toggle"
              onClick={() => setMobileBarExpanded((prev) => !prev)}
              className="w-full glass-panel px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] flex items-center justify-between text-xs font-medium text-[var(--text-primary)]"
            >
              <span className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[var(--chart-blue)]" />
                {mobileBarExpanded
                  ? 'Hide Skill Match Bar Chart'
                  : 'Compare Top Career Skill Matches (Bar Chart)'}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-[var(--text-muted)] transition-transform ${
                  mobileBarExpanded ? 'rotate-180' : ''
                }`}
              />
            </button>

            {mobileBarExpanded && (
              <SkillMatchBarChart
                roles={roles}
                selectedRoleId={selectedRoleId}
                onSelectRole={handleSelectRole}
                showAllSelector={false}
              />
            )}
          </div>

          {/* DESKTOP LEFT PANE (~1/3): Interactive Horizontal Bar Chart + Employment Type Donut */}
          <aside className="hidden lg:flex flex-col gap-4 sticky top-2">
            <SkillMatchBarChart
              roles={roles}
              selectedRoleId={selectedRoleId}
              onSelectRole={handleSelectRole}
              showAllSelector
            />

            <EmploymentTypeDonutChart
              roleTitle={selectedRole?.title || ''}
              totalOpenJobs={
                roleJobsData?.totalMatchedForRole ?? selectedRole?.totalOpenJobsCount ?? 0
              }
              breakdown={currentRoleBreakdown}
              activeEmploymentType={employmentType}
              onToggleEmploymentType={handleToggleEmploymentType}
              loading={jobsLoading && !roleJobsData}
            />
          </aside>

          {/* RIGHT PANE (~2/3): Selected Role Overview, Pinned Job Filters & Paginated Openings */}
          <section
            aria-label="Open postings for selected career path"
            className="min-w-0 glass-panel rounded-2xl border border-[var(--border-subtle)] flex flex-col lg:max-h-[calc(100vh-6.5rem)] overflow-hidden"
          >
            {/* Selected Role Header + "Why this role?" Disclosure */}
            {selectedRole && (
              <div className="p-5 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] space-y-3 shrink-0">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]">
                        {selectedRole.category}
                      </span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[var(--success-bg)] text-[var(--success-text)] border border-[var(--success-border)]">
                        {selectedRole.matchPercentage}% skill match
                      </span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                        {selectedRole.suggestedLevel?.levelCode
                          ? `Suggested: ${selectedRole.suggestedLevel.levelLabel}`
                          : selectedRole.suggestedLevel?.levelLabel || 'All experience levels'}
                      </span>
                    </div>
                    <h2
                      data-testid="selected-role-heading"
                      className="text-lg font-semibold text-[var(--text-primary)]"
                    >
                      {selectedRole.title}
                    </h2>
                  </div>

                  <button
                    type="button"
                    aria-expanded={whyOpen}
                    aria-controls="why-this-role-panel"
                    onClick={() => setWhyOpen((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors shrink-0 ${
                      whyOpen
                        ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-text)]'
                        : 'bg-[var(--bg-surface-elevated)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>Why this role?</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        whyOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>

                {whyOpen && (
                  <div
                    id="why-this-role-panel"
                    className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3 text-xs"
                  >
                    <p className="text-[var(--text-secondary)] leading-relaxed">
                      {selectedRole.description}
                    </p>
                    <p className="text-[11px] text-[var(--text-primary)] bg-[var(--bg-surface-elevated)] px-3 py-2 rounded-lg border border-[var(--border-subtle)]">
                      {selectedRole.explanation}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                      <div className="space-y-1.5">
                        <span className="font-medium text-[var(--success-text)] flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Matching skills ({selectedRole.matchedSkills.length})
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {selectedRole.matchedSkills.map((s) => (
                            <span
                              key={s}
                              className="px-2 py-0.5 rounded bg-[var(--success-bg)] text-[var(--success-text)] border border-[var(--success-border)] font-mono text-[10px]"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <span
                          className="font-medium flex items-center gap-1"
                          style={{ color: 'var(--chart-amber)' }}
                        >
                          <Layers className="w-3.5 h-3.5" />
                          Key skill gaps ({selectedRole.missingSkills.length})
                        </span>
                        {selectedRole.missingSkills.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {selectedRole.missingSkills.map((s) => (
                              <span
                                key={s}
                                className="px-2 py-0.5 rounded bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)] font-mono text-[10px]"
                              >
                                {s}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[var(--success-text)]">All listed role skills covered.</p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Pinned Job Filters near Results */}
                <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2.5 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchInput}
                        onChange={(e) => {
                          setSearchInput(e.target.value);
                          setPage(1);
                        }}
                        placeholder="Search jobs or skills..."
                        aria-label="Search open jobs"
                        className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg pl-8 pr-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-border)]"
                      />
                    </div>

                    <select
                      aria-label="Filter by employment type"
                      value={employmentType}
                      onChange={(e) => {
                        setEmploymentType(e.target.value);
                        setPage(1);
                      }}
                      className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-border)]"
                    >
                      {employmentSelectOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Filter by work mode"
                      value={workMode}
                      onChange={(e) => {
                        setWorkMode(e.target.value);
                        setPage(1);
                      }}
                      className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-border)]"
                    >
                      {WORK_MODE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>

                    <div className="relative">
                      <MapPin className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={locationInput}
                        onChange={(e) => {
                          setLocationInput(e.target.value);
                          setPage(1);
                        }}
                        placeholder="Filter location..."
                        aria-label="Filter by location"
                        className="w-full bg-[var(--bg-input)] border border-[var(--border-subtle)] rounded-lg pl-8 pr-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-border)]"
                      />
                    </div>
                  </div>

                  {/* Pre-pagination Result Counts */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span
                      data-testid="jobs-result-count"
                      className="font-mono text-[var(--text-secondary)]"
                    >
                      {jobsLoading ? 'Updating open postings...' : resultRangeLabel}
                    </span>
                    {hasActiveJobFilters && (
                      <button
                        type="button"
                        onClick={resetJobFilters}
                        className="inline-flex items-center gap-1 text-[var(--accent-text)] hover:underline font-medium"
                      >
                        <X className="w-3 h-3" />
                        Reset filters
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Right-Pane Scrollable Results Body */}
            <div
              ref={rightPaneScrollRef}
              className="p-5 overflow-y-auto flex-1 space-y-3"
            >
              {jobsLoading ? (
                <div className="space-y-3">
                  <GlassSkeleton className="h-28 rounded-xl" />
                  <GlassSkeleton className="h-28 rounded-xl" />
                  <GlassSkeleton className="h-28 rounded-xl" />
                </div>
              ) : jobsError ? (
                <div className="p-6 rounded-xl bg-[var(--error-bg)] border border-[var(--error-border)] text-center space-y-2.5 text-xs">
                  <AlertCircle className="w-6 h-6 text-[var(--error-text)] mx-auto" />
                  <p className="text-[var(--error-text)]">{jobsError}</p>
                  <button
                    type="button"
                    onClick={() => fetchSelectedRoleJobs(selectedRoleId)}
                    className="px-3.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-medium"
                  >
                    Retry
                  </button>
                </div>
              ) : !roleJobsData || roleJobsData.totalMatchedForRole === 0 ? (
                <div className="p-8 rounded-xl bg-[var(--bg-chrome)] border border-dashed border-[var(--border-subtle)] text-center space-y-2.5 text-xs">
                  <Compass className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
                  <p className="font-semibold text-[var(--text-primary)]">
                    No open jobs for this career right now.
                  </p>
                  <p className="text-[var(--text-secondary)] max-w-md mx-auto">
                    {selectedRole?.missingSkills.length
                      ? `You can keep building ${selectedRole.missingSkills.slice(0, 3).join(', ')} or browse all published positions on the job board.`
                      : 'Browse all published openings across departments on the job board.'}
                  </p>
                  <Link
                    href="/candidate/jobs"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white font-medium"
                  >
                    Browse All Open Jobs <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ) : roleJobsData.totalFilteredCount === 0 ? (
                <div className="p-8 rounded-xl bg-[var(--bg-chrome)] border border-dashed border-[var(--border-subtle)] text-center space-y-2.5 text-xs">
                  <Search className="w-7 h-7 text-[var(--text-muted)] mx-auto" />
                  <p className="font-semibold text-[var(--text-primary)]">
                    No openings match your current filters
                  </p>
                  <p className="text-[var(--text-secondary)]">
                    {roleJobsData.totalMatchedForRole} open{' '}
                    {roleJobsData.totalMatchedForRole === 1 ? 'posting is' : 'postings are'}{' '}
                    available for {roleJobsData.roleTitle} when filters are cleared.
                  </p>
                  <button
                    type="button"
                    onClick={resetJobFilters}
                    className="px-4 py-2 rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] font-medium"
                  >
                    Clear job filters
                  </button>
                </div>
              ) : (
                <>
                  {roleJobsData.jobs.map((job) => {
                    const isApplied = appliedJobIds.has(job.id);
                    const typeColor = getEmploymentTypeColor(job.employmentType, isDark);
                    const jobDetailsHref = `/candidate/jobs?jobId=${encodeURIComponent(
                      job.id
                    )}&returnTo=${encodeURIComponent(returnToPath)}`;

                    return (
                      <article
                        key={job.id}
                        className="p-4 rounded-xl bg-[var(--bg-chrome)] hover:bg-[var(--bg-surface-elevated)]/80 border border-[var(--border-subtle)] hover:border-[var(--accent-border)] transition-colors space-y-2.5 text-xs"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                href={jobDetailsHref}
                                className="text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--accent-text)] transition-colors"
                              >
                                {job.title}
                              </Link>
                              <span
                                className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded border font-medium"
                                style={{
                                  backgroundColor: `${typeColor}1F`,
                                  borderColor: `${typeColor}55`,
                                  color: typeColor,
                                }}
                              >
                                <span
                                  className="w-1.5 h-1.5 rounded-full"
                                  style={{ backgroundColor: typeColor }}
                                  aria-hidden="true"
                                />
                                {formatEmploymentTypeLabel(job.employmentType)}
                              </span>
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                                {job.level}
                              </span>
                            </div>

                            <p className="text-[11px] text-[var(--text-muted)] flex flex-wrap items-center gap-1.5">
                              <span>{job.company || 'AI Smart Recruitment'}</span>
                              <span>·</span>
                              <span>{job.department}</span>
                              <span>·</span>
                              <span className="inline-flex items-center gap-0.5">
                                <MapPin className="w-3 h-3" />
                                {job.location}
                              </span>
                              <span>·</span>
                              <span>{job.workMode}</span>
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <Link
                              href={jobDetailsHref}
                              className="px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:border-[var(--accent-border)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1 transition-colors"
                            >
                              View job <ExternalLink className="w-3 h-3" />
                            </Link>
                            <button
                              type="button"
                              disabled={isApplied || applyingJobId === job.id}
                              onClick={() => handleQuickApply(job.id, job.title)}
                              className={`px-3 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                                isApplied
                                  ? 'bg-[var(--success-bg)] text-[var(--success-text)] border border-[var(--success-border)] cursor-default'
                                  : 'bg-[var(--accent-bg)] hover:bg-[var(--accent-bg-hover)] text-white'
                              }`}
                            >
                              {isApplied
                                ? 'Applied'
                                : applyingJobId === job.id
                                  ? 'Applying...'
                                  : 'Apply'}
                            </button>
                          </div>
                        </div>

                        {/* Actual Job Requirements Row (separate from Career Explorer role guidance) */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span className="text-[10px] font-mono uppercase text-[var(--text-muted)] mr-0.5">
                              Job skills:
                            </span>
                            {job.requiredSkills.slice(0, 5).map((reqSkill, i) => (
                              <span
                                key={i}
                                className="text-[10px] px-2 py-0.5 rounded bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[var(--text-secondary)] font-mono"
                              >
                                {reqSkill}
                              </span>
                            ))}
                            {job.requiredSkills.length > 5 && (
                              <span className="text-[10px] font-mono text-[var(--text-muted)]">
                                +{job.requiredSkills.length - 5}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-medium text-[var(--success-text)] shrink-0">
                            {formatSalaryRange(
                              job.salary_min,
                              job.salary_max,
                              job.currency,
                              'Competitive'
                            )}
                          </span>
                        </div>
                      </article>
                    );
                  })}

                  {/* Compact Pagination */}
                  {roleJobsData.totalPages > 1 && (
                    <nav
                      aria-label="Jobs pagination"
                      className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <span className="text-[11px] font-mono text-[var(--text-muted)]">
                        Page {roleJobsData.page} of {roleJobsData.totalPages} ({roleJobsData.totalFilteredCount} results)
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={roleJobsData.page <= 1}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-chrome)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                          Prev
                        </button>
                        {Array.from(
                          { length: roleJobsData.totalPages },
                          (_, i) => i + 1
                        ).map((pageNum) => {
                          const isCurrent = pageNum === roleJobsData.page;
                          return (
                            <button
                              key={pageNum}
                              type="button"
                              aria-current={isCurrent ? 'page' : undefined}
                              onClick={() => setPage(pageNum)}
                              className={`w-7 h-7 rounded-lg font-mono text-[11px] border transition-colors ${
                                isCurrent
                                  ? 'bg-[var(--accent-bg)] text-white border-[var(--accent-bg)] font-bold'
                                  : 'bg-[var(--bg-chrome)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                              }`}
                            >
                              {pageNum}
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          disabled={roleJobsData.page >= roleJobsData.totalPages}
                          onClick={() =>
                            setPage((p) => Math.min(roleJobsData.totalPages, p + 1))
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-chrome)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40"
                        >
                          Next
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </nav>
                  )}
                </>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

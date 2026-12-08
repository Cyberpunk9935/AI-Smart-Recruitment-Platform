'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Briefcase,
  CheckCircle2,
  ChevronDown,
  Compass,
  ExternalLink,
  Layers,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { formatSalaryRange } from '@/lib/formatters';
import { CareerRoleSuggestion } from '@/types';
import { CountUpNumber, SpotlightCard } from '@/components/ui/MotionPrimitives';

export function formatEmploymentTypeLabel(type?: string | null): string {
  const normalized = (type || 'FULL_TIME').trim().toUpperCase();
  switch (normalized) {
    case 'INTERNSHIP':
      return 'Internship';
    case 'PART_TIME':
      return 'Part-time';
    case 'CONTRACT':
      return 'Contract';
    case 'FULL_TIME':
      return 'Full-time';
    default:
      return normalized
        .split(/[_\s-]+/)
        .filter(Boolean)
        .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
        .join(' ');
  }
}

interface CareerRoleCardProps {
  role: CareerRoleSuggestion;
  appliedJobIds?: Set<string>;
  employmentFilter?: string;
  defaultShowJobs?: boolean;
  onQuickApply?: (jobId: string, jobTitle: string) => void;
  applyingJobId?: string | null;
}

export default function CareerRoleCard({
  role,
  appliedJobIds,
  employmentFilter = 'ALL',
  defaultShowJobs = false,
  onQuickApply,
  applyingJobId = null,
}: CareerRoleCardProps) {
  const [jobsExpanded, setJobsExpanded] = useState(defaultShowJobs);
  const filterLabel =
    employmentFilter && employmentFilter !== 'ALL'
      ? formatEmploymentTypeLabel(employmentFilter)
      : null;

  return (
    <SpotlightCard className="glass-panel p-5 rounded-2xl border border-[var(--border-subtle)] flex flex-col justify-between gap-4">
      <div className="space-y-3.5">
        {/* Role Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]">
                {role.category}
              </span>
              <span
                className="text-[10px] font-mono px-2 py-0.5 rounded bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]"
                title="Guidance based on your saved years of experience"
              >
                {role.suggestedLevel?.levelCode
                  ? `Level: ${role.suggestedLevel.levelLabel}`
                  : role.suggestedLevel?.levelLabel || 'All experience levels'}
              </span>
            </div>
            <h3 className="text-base font-semibold text-[var(--text-primary)] leading-snug">
              {role.title}
            </h3>
          </div>

          <div className="text-right shrink-0">
            <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--success-bg)] border border-[var(--success-border)] text-[var(--success-text)] font-mono text-xs font-semibold">
              <CountUpNumber value={role.matchPercentage} suffix="%" duration={0.55} />
            </div>
            <span className="block text-[10px] text-[var(--text-muted)] mt-1 font-mono">
              {role.filteredOpenJobsCount}{' '}
              {filterLabel ? `${filterLabel.toLowerCase()} ` : ''}open{' '}
              {role.filteredOpenJobsCount === 1 ? 'job' : 'jobs'}
              {filterLabel && role.totalOpenJobsCount !== role.filteredOpenJobsCount
                ? ` (${role.totalOpenJobsCount} total)`
                : ''}
            </span>
          </div>
        </div>

        {/* Short Role Description */}
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          {role.description}
        </p>

        {/* Transparent Explanation */}
        <p className="text-[11px] text-[var(--text-secondary)] bg-[var(--bg-surface-elevated)] px-3 py-2 rounded-lg border border-[var(--border-subtle)] leading-relaxed">
          {role.explanation}
        </p>

        {/* Matched Skills vs Skill Gaps */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
          <div className="p-2.5 rounded-xl bg-[var(--success-bg)] border border-[var(--success-border)] space-y-1.5">
            <span className="font-medium text-[var(--success-text)] flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" />
              Matching skills ({role.matchedSkills.length})
            </span>
            <div className="flex flex-wrap gap-1">
              {role.matchedSkills.slice(0, 6).map((skill) => {
                const isCore = role.matchedCoreSkills.includes(skill);
                return (
                  <span
                    key={skill}
                    className={`px-2 py-0.5 rounded font-mono text-[10px] border ${
                      isCore
                        ? 'bg-[var(--bg-surface)] text-[var(--success-text)] border-[var(--success-border)] font-semibold'
                        : 'bg-[var(--bg-input)] text-[var(--text-primary)] border-[var(--border-subtle)]'
                    }`}
                  >
                    {skill}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-[var(--bg-surface-elevated)] border border-[var(--border-subtle)] space-y-1.5">
            <span
              className="font-medium flex items-center gap-1"
              style={{ color: 'var(--chart-amber)' }}
            >
              <Layers className="w-3 h-3" />
              Key skill gaps ({role.missingSkills.length})
            </span>
            {role.missingSkills.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {role.missingSkills.slice(0, 5).map((skill) => {
                  const isCore = role.missingCoreSkills.includes(skill);
                  return (
                    <span
                      key={skill}
                      className={`px-2 py-0.5 rounded font-mono text-[10px] border ${
                        isCore
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--accent-border)] font-semibold'
                          : 'bg-[var(--bg-input)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                      }`}
                    >
                      {skill}
                    </span>
                  );
                })}
                {role.missingSkills.length > 5 && (
                  <span className="text-[10px] text-[var(--text-muted)] self-center font-mono">
                    +{role.missingSkills.length - 5}
                  </span>
                )}
              </div>
            ) : (
              <p className="text-[10px] text-[#6EE7B7]">All core &amp; preferred skills matched.</p>
            )}
          </div>
        </div>
      </div>

      {/* Related Open Jobs Section */}
      <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setJobsExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)] hover:text-[var(--accent-text)] transition-colors"
          >
            <Briefcase className="w-3.5 h-3.5 text-[var(--accent-text)]" />
            <span>
              Related open jobs ({role.filteredOpenJobsCount})
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-[var(--text-muted)] transition-transform ${
                jobsExpanded ? 'rotate-180' : ''
              }`}
            />
          </button>

          <Link
            href="/candidate/jobs"
            className="text-[11px] text-[var(--accent-text)] hover:underline inline-flex items-center gap-1"
          >
            Browse all jobs <ExternalLink className="w-3 h-3" />
          </Link>
        </div>

        {jobsExpanded && (
          <div className="space-y-2.5">
            {role.relatedJobs.length === 0 ? (
              <div className="p-3.5 rounded-xl bg-[var(--bg-chrome)] border border-dashed border-[var(--border-subtle)] text-center space-y-1.5">
                <Compass className="w-4 h-4 text-[var(--text-muted)] mx-auto" />
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {role.totalOpenJobsCount === 0
                    ? `No open jobs currently map to ${role.title}. Keep building ${role.missingSkills.slice(0, 2).join(' & ') || 'your skills'} or check the live job board.`
                    : `No ${filterLabel || 'matching'} openings available for ${role.title}. Try choosing "All types" or browse all jobs.`}
                </p>
                <Link
                  href="/candidate/jobs"
                  className="inline-block text-[11px] font-medium text-[var(--accent-text)] hover:underline"
                >
                  Open full job board →
                </Link>
              </div>
            ) : (
              role.relatedJobs.map((job) => {
                const isApplied = appliedJobIds?.has(job.id);
                return (
                  <div
                    key={job.id}
                    className="p-3.5 rounded-xl bg-[var(--bg-chrome)] border border-[var(--border-subtle)] space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/candidate/jobs?jobId=${encodeURIComponent(job.id)}`}
                          className="font-semibold text-[var(--text-primary)] hover:text-[var(--accent-text)] transition-colors block truncate"
                        >
                          {job.title}
                        </Link>
                        <p className="text-[11px] text-[var(--text-muted)] flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span>{job.company || 'AI Smart Recruitment'}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-0.5">
                            <MapPin className="w-3 h-3" />
                            {job.location}
                          </span>
                          <span>·</span>
                          <span>{job.workMode}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                          {formatEmploymentTypeLabel(job.employmentType)}
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[var(--bg-surface-elevated)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                          {job.level}
                        </span>
                      </div>
                    </div>

                    {/* Actual Job Requirements rendered distinctly from Career Explorer role suggestion */}
                    <div className="p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-1.5">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] block">
                        Actual job requirements ({job.department})
                      </span>
                      {job.requiredSkills.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {job.requiredSkills.slice(0, 6).map((reqSkill, i) => (
                            <span
                              key={i}
                              className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[var(--text-secondary)] font-mono"
                            >
                              {reqSkill}
                            </span>
                          ))}
                        </div>
                      )}
                      {job.requirements.length > 0 && (
                        <p className="text-[11px] text-[var(--text-secondary)] line-clamp-2">
                          {job.requirements.join(' · ')}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <span className="text-[11px] font-medium text-[var(--success-text)]">
                        {formatSalaryRange(
                          job.salary_min,
                          job.salary_max,
                          job.currency,
                          'Competitive'
                        )}
                      </span>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/candidate/jobs?jobId=${encodeURIComponent(job.id)}`}
                          className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:border-[var(--accent-border)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1 transition-colors"
                        >
                          View details <ExternalLink className="w-3 h-3" />
                        </Link>
                        {onQuickApply && (
                          <button
                            type="button"
                            disabled={Boolean(isApplied) || applyingJobId === job.id}
                            onClick={() => onQuickApply(job.id, job.title)}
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
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </SpotlightCard>
  );
}

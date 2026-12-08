import prisma from '@config/prisma';
import {
  CAREER_ROLES_CATALOG,
  CareerRoleDefinition,
} from '../data/careerRolesCatalog';
import {
  normalizeSkillList,
  normalizeSkillName,
} from './parser.service';

export type SupportedEmploymentType =
  | 'FULL_TIME'
  | 'PART_TIME'
  | 'CONTRACT'
  | 'INTERNSHIP';

export const SUPPORTED_EMPLOYMENT_TYPES: {
  value: SupportedEmploymentType;
  label: string;
}[] = [
  { value: 'FULL_TIME', label: 'Full-time' },
  { value: 'PART_TIME', label: 'Part-time' },
  { value: 'CONTRACT', label: 'Contract' },
  { value: 'INTERNSHIP', label: 'Internship' },
];

export interface ExperienceGuidance {
  years: number | null;
  levelCode: string | null;
  levelLabel: string;
}

export interface CareerRelatedJob {
  id: string;
  title: string;
  company?: string | null;
  department: string;
  level: string;
  employmentType: string;
  workMode: string;
  location: string;
  salary_min?: number | null;
  salary_max?: number | null;
  currency: string;
  requirements: string[];
  requiredSkills: string[];
  preferredSkills: string[];
  description: string;
  postedDate?: string;
}

export interface CareerRoleSuggestion {
  id: string;
  title: string;
  category: string;
  description: string;
  matchPercentage: number;
  coreSkills: string[];
  preferredSkills: string[];
  matchedSkills: string[];
  matchedCoreSkills: string[];
  matchedPreferredSkills: string[];
  missingCoreSkills: string[];
  missingPreferredSkills: string[];
  missingSkills: string[];
  explanation: string;
  suggestedLevel: ExperienceGuidance;
  totalOpenJobsCount: number;
  filteredOpenJobsCount: number;
  availableEmploymentTypes: string[];
  relatedJobs: CareerRelatedJob[];
}

export interface CareerExplorerResponse {
  hasSavedSkills: boolean;
  candidateSkills: string[];
  skillsLocked: boolean;
  experienceGuidance: ExperienceGuidance;
  appliedEmploymentType: string;
  supportedEmploymentTypes: typeof SUPPORTED_EMPLOYMENT_TYPES;
  totalOpenJobsAvailable: number;
  suggestedDefaultRoleId: string | null;
  roles: CareerRoleSuggestion[];
}

export interface CareerRoleJobsFilterOptions {
  search?: string;
  employmentType?: string;
  workMode?: string;
  location?: string;
  page?: number;
  limit?: number;
}

export interface CareerEmploymentTypeCount {
  type: string;
  label: string;
  count: number;
}

export interface CareerRoleJobsResponse {
  roleId: string;
  roleTitle: string;
  totalMatchedForRole: number;
  totalFilteredCount: number;
  page: number;
  limit: number;
  totalPages: number;
  appliedFilters: {
    search: string;
    employmentType: string;
    workMode: string;
    location: string;
  };
  employmentTypeCounts: CareerEmploymentTypeCount[];
  availableEmploymentTypes: string[];
  availableWorkModes: string[];
  jobs: CareerRelatedJob[];
}

function formatEmploymentTypeLabel(type: string): string {
  const normalized = type.trim().toUpperCase();
  const known = SUPPORTED_EMPLOYMENT_TYPES.find((item) => item.value === normalized);
  if (known) return known.label;
  return normalized
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
    .join(' ');
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasWholePhrase(text: string, phrase: string): boolean {
  const clean = phrase.trim();
  if (!clean) return false;
  const rx = new RegExp(`(?:^|[^a-zA-Z0-9+#])${escapeRegex(clean)}(?:$|[^a-zA-Z0-9+#])`, 'i');
  return rx.test(text);
}

export function deriveExperienceGuidance(years?: number | null): ExperienceGuidance {
  if (years === null || years === undefined || Number.isNaN(Number(years))) {
    return {
      years: null,
      levelCode: null,
      levelLabel: 'All experience levels',
    };
  }
  const numYears = Math.max(0, Number(years));
  if (numYears === 0) {
    return {
      years: 0,
      levelCode: 'INTERN',
      levelLabel: 'Intern / Entry-Level',
    };
  }
  if (numYears <= 2) {
    return {
      years: numYears,
      levelCode: 'JUNIOR',
      levelLabel: 'Junior',
    };
  }
  if (numYears <= 5) {
    return {
      years: numYears,
      levelCode: 'MID',
      levelLabel: 'Mid-Level',
    };
  }
  if (numYears <= 9) {
    return {
      years: numYears,
      levelCode: 'SENIOR',
      levelLabel: 'Senior',
    };
  }
  return {
    years: numYears,
    levelCode: 'LEAD',
    levelLabel: 'Lead / Principal',
  };
}

function parseJsonStringArray(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map((x) => String(x || '').trim()).filter(Boolean);
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((x) => String(x || '').trim()).filter(Boolean);
      }
    } catch {
      return trimmed.split(',').map((s) => s.trim()).filter(Boolean);
    }
  }
  return [];
}

function doesJobMatchCareerRole(
  job: {
    title: string;
    department: string;
    normalizedJobSkills: string[];
  },
  role: CareerRoleDefinition,
  catalog: CareerRoleDefinition[] = CAREER_ROLES_CATALOG
): boolean {
  const jobDept = (job.department || '').trim().toLowerCase();
  const deptMatch = role.departments.some((d) => d.toLowerCase() === jobDept);
  const keywordMatch = role.roleKeywords.some((kw) => hasWholePhrase(job.title, kw));

  // Cross-discipline guard: if the job title explicitly names one or more roles
  // in the catalog (e.g. "hr" -> HR Specialist, "aiml" -> AI/ML Engineer),
  // do not place that job under an unrelated role (e.g. Full Stack Engineer)
  // solely because of shared department or copied template skills.
  const titleMatchedRoles = catalog.filter((r) =>
    r.roleKeywords.some((kw) => hasWholePhrase(job.title, kw))
  );
  if (titleMatchedRoles.length > 0 && !titleMatchedRoles.some((r) => r.id === role.id)) {
    return false;
  }

  // If the job title explicitly names this role cleanly (e.g. title: "hr"), allow it
  if (keywordMatch && titleMatchedRoles.some((r) => r.id === role.id)) {
    return true;
  }

  const roleSkillKeys = new Set(
    [...role.coreSkills, ...role.preferredSkills].map((s) =>
      normalizeSkillName(s).toLowerCase()
    )
  );
  const jobSkillOverlap = job.normalizedJobSkills.filter((s) =>
    roleSkillKeys.has(s.toLowerCase())
  ).length;

  if (deptMatch && (keywordMatch || jobSkillOverlap >= 1)) {
    return true;
  }
  if (keywordMatch && jobSkillOverlap >= 1) {
    return true;
  }
  if (jobSkillOverlap >= Math.max(2, Math.min(3, role.coreSkills.length))) {
    return true;
  }
  return false;
}

export class CareerExplorerService {
  private readonly catalog: CareerRoleDefinition[];

  constructor(catalog: CareerRoleDefinition[] = CAREER_ROLES_CATALOG) {
    this.catalog = catalog;
  }

  async getRecommendationsForCandidate(
    candidateId: string,
    options: { employmentType?: string; limit?: number; includeJobs?: boolean } = {}
  ): Promise<CareerExplorerResponse> {
    const candidate = await prisma.candidate.findUnique({
      where: { id: candidateId },
      select: {
        id: true,
        skills: true,
        experience: true,
        skillsLocked: true,
      },
    });

    if (!candidate) {
      throw new Error('Candidate profile not found');
    }

    const candidateSkills = normalizeSkillList(candidate.skills);
    const candidateSkillSet = new Set(candidateSkills.map((s) => s.toLowerCase()));
    const experienceGuidance = deriveExperienceGuidance(candidate.experience);

    const rawFilter = (options.employmentType || 'ALL').trim().toUpperCase();
    const appliedEmploymentType = ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP'].includes(
      rawFilter
    )
      ? rawFilter
      : 'ALL';

    // Always inspect only published, currently OPEN jobs
    const openJobsRaw = await prisma.job.findMany({
      where: { status: 'OPEN' },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        title: true,
        company: true,
        department: true,
        level: true,
        employmentType: true,
        workMode: true,
        location: true,
        salary_min: true,
        salary_max: true,
        currency: true,
        skills: true,
        preferredSkills: true,
        requirements: true,
        description: true,
        postedDate: true,
        createdAt: true,
      },
    });

    if (candidateSkills.length === 0) {
      return {
        hasSavedSkills: false,
        candidateSkills: [],
        skillsLocked: Boolean(candidate.skillsLocked),
        experienceGuidance,
        appliedEmploymentType,
        supportedEmploymentTypes: SUPPORTED_EMPLOYMENT_TYPES,
        totalOpenJobsAvailable: openJobsRaw.length,
        suggestedDefaultRoleId: null,
        roles: [],
      };
    }

    const dedupedJobMap = new Map<string, typeof openJobsRaw[number]>();
    for (const job of openJobsRaw) {
      if (job?.id && !dedupedJobMap.has(job.id)) {
        dedupedJobMap.set(job.id, job);
      }
    }

    const preparedJobs = Array.from(dedupedJobMap.values()).map((job) => {
      const requiredSkills = parseJsonStringArray(job.skills);
      const preferredSkills = parseJsonStringArray(job.preferredSkills);
      const requirements = parseJsonStringArray(job.requirements);
      const normalizedJobSkills = normalizeSkillList([
        ...requiredSkills,
        ...preferredSkills,
      ]);
      const normalizedEmploymentType = (job.employmentType || 'FULL_TIME')
        .trim()
        .toUpperCase();

      return {
        id: job.id,
        title: job.title,
        company: job.company,
        department: job.department,
        level: job.level,
        employmentType: normalizedEmploymentType,
        workMode: (job.workMode || 'REMOTE').trim().toUpperCase(),
        location: job.location || 'Remote',
        salary_min: job.salary_min,
        salary_max: job.salary_max,
        currency: job.currency || 'USD',
        requirements,
        requiredSkills,
        preferredSkills,
        description: job.description,
        postedDate: (job.postedDate || job.createdAt).toISOString(),
        normalizedJobSkills,
      };
    });

    const CORE_WEIGHT = 2;
    const PREFERRED_WEIGHT = 1;

    const scoredRoles: CareerRoleSuggestion[] = [];

    for (const role of this.catalog) {
      const canonicalCore = role.coreSkills.map(normalizeSkillName);
      const canonicalPreferred = role.preferredSkills.map(normalizeSkillName);

      const matchedCoreSkills = canonicalCore.filter((s) =>
        candidateSkillSet.has(s.toLowerCase())
      );
      const matchedPreferredSkills = canonicalPreferred.filter((s) =>
        candidateSkillSet.has(s.toLowerCase())
      );
      const missingCoreSkills = canonicalCore.filter(
        (s) => !candidateSkillSet.has(s.toLowerCase())
      );
      const missingPreferredSkills = canonicalPreferred.filter(
        (s) => !candidateSkillSet.has(s.toLowerCase())
      );

      const matchedSkills = [...matchedCoreSkills, ...matchedPreferredSkills];
      if (matchedSkills.length === 0) {
        continue;
      }

      const earnedWeight =
        matchedCoreSkills.length * CORE_WEIGHT +
        matchedPreferredSkills.length * PREFERRED_WEIGHT;
      const totalWeight =
        canonicalCore.length * CORE_WEIGHT +
        canonicalPreferred.length * PREFERRED_WEIGHT;
      const matchPercentage =
        totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;

      const missingSkills = [...missingCoreSkills, ...missingPreferredSkills];

      const matchedSummary = matchedCoreSkills.length
        ? `Matched core skills: ${matchedCoreSkills.join(', ')}` +
          (matchedPreferredSkills.length
            ? ` and preferred: ${matchedPreferredSkills.join(', ')}`
            : '')
        : `Matched preferred skills: ${matchedPreferredSkills.join(', ')}`;

      const gapSummary =
        missingCoreSkills.length > 0
          ? `Build core skills next: ${missingCoreSkills.slice(0, 3).join(', ')}.`
          : missingPreferredSkills.length > 0
            ? `Build preferred skills next: ${missingPreferredSkills.slice(0, 3).join(', ')}.`
            : 'All listed role skills are already on your profile.';

      const matchingOpenJobs = preparedJobs.filter((job) =>
        doesJobMatchCareerRole(job, role, this.catalog)
      );
      const availableEmploymentTypes = Array.from(
        new Set(matchingOpenJobs.map((j) => j.employmentType))
      );

      const filteredJobs =
        appliedEmploymentType === 'ALL'
          ? matchingOpenJobs
          : matchingOpenJobs.filter(
              (j) => j.employmentType === appliedEmploymentType
            );

      const includeJobs = options.includeJobs !== false;

      scoredRoles.push({
        id: role.id,
        title: role.title,
        category: role.category,
        description: role.description,
        matchPercentage,
        coreSkills: canonicalCore,
        preferredSkills: canonicalPreferred,
        matchedSkills,
        matchedCoreSkills,
        matchedPreferredSkills,
        missingCoreSkills,
        missingPreferredSkills,
        missingSkills,
        explanation: `${matchedSummary}. ${gapSummary}`,
        suggestedLevel: experienceGuidance,
        totalOpenJobsCount: matchingOpenJobs.length,
        filteredOpenJobsCount: filteredJobs.length,
        availableEmploymentTypes,
        relatedJobs: includeJobs
          ? filteredJobs.map(
              ({ normalizedJobSkills: _norm, ...publicJob }) => publicJob
            )
          : [],
      });
    }

    scoredRoles.sort((a, b) => {
      if (b.matchPercentage !== a.matchPercentage) {
        return b.matchPercentage - a.matchPercentage;
      }
      if (b.matchedCoreSkills.length !== a.matchedCoreSkills.length) {
        return b.matchedCoreSkills.length - a.matchedCoreSkills.length;
      }
      return b.matchedSkills.length - a.matchedSkills.length;
    });

    const maxRoles =
      options.limit && options.limit > 0 ? options.limit : scoredRoles.length;
    const returnedRoles = scoredRoles.slice(0, maxRoles);
    const firstWithOpenings = returnedRoles.find((r) => r.totalOpenJobsCount > 0);
    const suggestedDefaultRoleId =
      firstWithOpenings?.id || returnedRoles[0]?.id || null;

    return {
      hasSavedSkills: true,
      candidateSkills,
      skillsLocked: Boolean(candidate.skillsLocked),
      experienceGuidance,
      appliedEmploymentType,
      supportedEmploymentTypes: SUPPORTED_EMPLOYMENT_TYPES,
      totalOpenJobsAvailable: preparedJobs.length,
      suggestedDefaultRoleId,
      roles: returnedRoles,
    };
  }

  async getJobsForCareerRole(
    candidateId: string,
    roleId: string,
    options: CareerRoleJobsFilterOptions = {}
  ): Promise<CareerRoleJobsResponse> {
    const candidate = await prisma.candidate.findUnique({
      where: { id: candidateId },
      select: { id: true },
    });
    if (!candidate) {
      throw new Error('Candidate profile not found');
    }

    const role = this.catalog.find((r) => r.id === roleId);
    if (!role) {
      throw new Error('Career role not found');
    }

    const openJobsRaw = await prisma.job.findMany({
      where: { status: 'OPEN' },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        title: true,
        company: true,
        department: true,
        level: true,
        employmentType: true,
        workMode: true,
        location: true,
        salary_min: true,
        salary_max: true,
        currency: true,
        skills: true,
        preferredSkills: true,
        requirements: true,
        description: true,
        postedDate: true,
        createdAt: true,
      },
    });

    const dedupedJobMap = new Map<string, typeof openJobsRaw[number]>();
    for (const job of openJobsRaw) {
      if (job?.id && !dedupedJobMap.has(job.id)) {
        dedupedJobMap.set(job.id, job);
      }
    }

    const preparedJobs = Array.from(dedupedJobMap.values()).map((job) => {
      const requiredSkills = parseJsonStringArray(job.skills);
      const preferredSkills = parseJsonStringArray(job.preferredSkills);
      const requirements = parseJsonStringArray(job.requirements);
      return {
        id: job.id,
        title: job.title,
        company: job.company,
        department: job.department,
        level: job.level,
        employmentType: (job.employmentType || 'FULL_TIME').trim().toUpperCase(),
        workMode: (job.workMode || 'REMOTE').trim().toUpperCase(),
        location: job.location || 'Remote',
        salary_min: job.salary_min,
        salary_max: job.salary_max,
        currency: job.currency || 'USD',
        requirements,
        requiredSkills,
        preferredSkills,
        description: job.description,
        postedDate: (job.postedDate || job.createdAt).toISOString(),
        normalizedJobSkills: normalizeSkillList([...requiredSkills, ...preferredSkills]),
      };
    });

    const roleJobs = preparedJobs.filter((job) =>
      doesJobMatchCareerRole(job, role, this.catalog)
    );

    const typeCountMap = new Map<string, number>();
    for (const job of roleJobs) {
      const empType = (job.employmentType || 'FULL_TIME').trim().toUpperCase();
      typeCountMap.set(empType, (typeCountMap.get(empType) || 0) + 1);
    }

    const canonicalOrder = SUPPORTED_EMPLOYMENT_TYPES.map((t) => t.value);
    const employmentTypeCounts: CareerEmploymentTypeCount[] = SUPPORTED_EMPLOYMENT_TYPES.map(
      (item) => ({
        type: item.value,
        label: item.label,
        count: typeCountMap.get(item.value) || 0,
      })
    );

    const extraTypes = Array.from(typeCountMap.entries())
      .filter(([type, count]) => !canonicalOrder.includes(type as SupportedEmploymentType) && count > 0)
      .sort(([a], [b]) => formatEmploymentTypeLabel(a).localeCompare(formatEmploymentTypeLabel(b)))
      .map(([type, count]) => ({
        type,
        label: formatEmploymentTypeLabel(type),
        count,
      }));
    employmentTypeCounts.push(...extraTypes);

    const availableEmploymentTypes = employmentTypeCounts
      .filter((item) => item.count > 0)
      .map((item) => item.type);
    const availableWorkModes = Array.from(
      new Set(roleJobs.map((j) => j.workMode))
    );

    const rawEmp = (options.employmentType || 'ALL').trim().toUpperCase();
    const employmentTypeFilter = rawEmp && rawEmp !== 'ALL' ? rawEmp : 'ALL';

    const rawWorkMode = (options.workMode || 'ALL').trim().toUpperCase();
    const workModeFilter = ['REMOTE', 'HYBRID', 'ON_SITE'].includes(rawWorkMode)
      ? rawWorkMode
      : 'ALL';

    const locationQuery = (options.location || '').trim().toLowerCase();
    const searchQuery = (options.search || '').trim().toLowerCase();

    const filteredJobs = roleJobs.filter((job) => {
      if (employmentTypeFilter !== 'ALL' && job.employmentType !== employmentTypeFilter) {
        return false;
      }
      if (workModeFilter !== 'ALL' && job.workMode !== workModeFilter) {
        return false;
      }
      if (locationQuery && !job.location.toLowerCase().includes(locationQuery)) {
        return false;
      }
      if (searchQuery) {
        const haystack = [
          job.title,
          job.company || '',
          job.department,
          job.location,
          job.description,
          ...job.requiredSkills,
          ...job.preferredSkills,
          ...job.requirements,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(searchQuery)) {
          return false;
        }
      }
      return true;
    });

    const totalMatchedForRole = roleJobs.length;
    const totalFilteredCount = filteredJobs.length;
    const limit = Math.min(25, Math.max(1, Number(options.limit) || 6));
    const totalPages = Math.max(1, Math.ceil(totalFilteredCount / limit));
    const page = Math.min(totalPages, Math.max(1, Number(options.page) || 1));
    const startIdx = (page - 1) * limit;
    const paginatedJobs = filteredJobs
      .slice(startIdx, startIdx + limit)
      .map(({ normalizedJobSkills: _norm, ...publicJob }) => publicJob);

    return {
      roleId: role.id,
      roleTitle: role.title,
      totalMatchedForRole,
      totalFilteredCount,
      page,
      limit,
      totalPages,
      appliedFilters: {
        search: options.search?.trim() || '',
        employmentType: employmentTypeFilter,
        workMode: workModeFilter,
        location: options.location?.trim() || '',
      },
      employmentTypeCounts,
      availableEmploymentTypes,
      availableWorkModes,
      jobs: paginatedJobs,
    };
  }
}

export default new CareerExplorerService();

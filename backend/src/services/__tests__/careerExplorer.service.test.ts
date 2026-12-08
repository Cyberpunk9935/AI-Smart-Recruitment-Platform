import prisma from '@config/prisma';
import { CareerExplorerService } from '../careerExplorer.service';
import { normalizeSkillList, normalizeSkillName } from '../parser.service';

jest.mock('@config/prisma', () => ({
  __esModule: true,
  default: {
    candidate: { findUnique: jest.fn() },
    job: { findMany: jest.fn() },
  },
}));

describe('CareerExplorerService', () => {
  const service = new CareerExplorerService();
  const mockPrisma = prisma as any;

  const sampleOpenJobs = [
    {
      id: 'job-da-intern',
      title: 'Data Analyst Intern',
      company: 'MetricLabs',
      department: 'Data & AI',
      level: 'ENTRY',
      employmentType: 'INTERNSHIP',
      workMode: 'REMOTE',
      location: 'Remote',
      salary_min: 2000,
      salary_max: 2500,
      currency: 'USD',
      skills: JSON.stringify(['SQL', 'Excel', 'Python']),
      preferredSkills: JSON.stringify(['Tableau']),
      requirements: JSON.stringify(['Currently enrolled or recent graduate', 'SQL querying experience']),
      description: 'Assist analytics team with SQL queries and Excel reporting.',
      postedDate: new Date('2026-12-01T00:00:00Z'),
      createdAt: new Date('2026-12-01T00:00:00Z'),
    },
    {
      id: 'job-da-ft',
      title: 'Business Intelligence & Data Analyst',
      company: 'MetricLabs',
      department: 'Data & AI',
      level: 'JUNIOR',
      employmentType: 'FULL_TIME',
      workMode: 'HYBRID',
      location: 'New York, NY',
      salary_min: 75000,
      salary_max: 95000,
      currency: 'USD',
      skills: JSON.stringify(['SQL', 'Excel', 'Tableau']),
      preferredSkills: JSON.stringify(['Python']),
      requirements: JSON.stringify(['1+ year BI & SQL experience']),
      description: 'Own product KPIs and BI dashboards.',
      postedDate: new Date('2026-12-02T00:00:00Z'),
      createdAt: new Date('2026-12-02T00:00:00Z'),
    },
    {
      id: 'job-fs-ft',
      title: 'Full Stack Engineer',
      company: 'CloudStack',
      department: 'Engineering',
      level: 'MID',
      employmentType: 'FULL_TIME',
      workMode: 'REMOTE',
      location: 'Remote',
      salary_min: 110000,
      salary_max: 140000,
      currency: 'USD',
      skills: JSON.stringify(['TypeScript', 'React', 'Node.js', 'PostgreSQL']),
      preferredSkills: null,
      requirements: JSON.stringify(['3+ years TypeScript & React']),
      description: 'Build full stack web applications.',
      postedDate: new Date('2026-12-03T00:00:00Z'),
      createdAt: new Date('2026-12-03T00:00:00Z'),
    },
    {
      id: 'job-noisy-java',
      title: 'Senior JavaScript Platform Developer',
      company: 'CloudStack',
      department: 'Engineering',
      level: 'SENIOR',
      employmentType: 'CONTRACT',
      workMode: 'REMOTE',
      location: 'Remote',
      skills: JSON.stringify(['JavaScript', 'React', 'Node.js']),
      preferredSkills: null,
      requirements: JSON.stringify(['JavaScript runtime experience']),
      description: 'Frontend & Node platform.',
      postedDate: new Date('2026-12-04T00:00:00Z'),
      createdAt: new Date('2026-12-04T00:00:00Z'),
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    mockPrisma.job.findMany.mockResolvedValue(sampleOpenJobs);
  });

  it('normalizes common skill aliases like JS, py, ts, and ms excel consistently', () => {
    expect(normalizeSkillName('JS')).toBe('JavaScript');
    expect(normalizeSkillName('py')).toBe('Python');
    expect(normalizeSkillName('ts')).toBe('TypeScript');
    expect(normalizeSkillName('ms excel')).toBe('Excel');
    expect(normalizeSkillList(['JS', 'JavaScript', 'py', 'ms excel'])).toEqual([
      'JavaScript',
      'Python',
      'Excel',
    ]);
  });

  it('returns Data Analyst with accurate matched/missing skill explanation for Excel, SQL, Python', async () => {
    mockPrisma.candidate.findUnique.mockResolvedValue({
      id: 'cand-data',
      skills: JSON.stringify(['Excel', 'SQL', 'Python']),
      experience: 1,
      skillsLocked: false,
    });

    const result = await service.getRecommendationsForCandidate('cand-data', { limit: 3 });

    expect(result.hasSavedSkills).toBe(true);
    expect(result.experienceGuidance.levelCode).toBe('JUNIOR');
    expect(result.roles.length).toBeGreaterThan(0);

    const topRole = result.roles[0];
    expect(topRole.id).toBe('data-analyst');
    expect(topRole.matchedCoreSkills).toEqual(['SQL', 'Excel', 'Python']);
    expect(topRole.missingPreferredSkills).toEqual([
      'Tableau',
      'Power BI',
      'Pandas',
      'Statistics',
      'Data Analysis',
    ]);
    expect(topRole.explanation).toContain('SQL');
    expect(topRole.explanation).toContain('Excel');
    expect(topRole.explanation).toContain('Python');
    expect(topRole.totalOpenJobsCount).toBe(2);
    expect(topRole.relatedJobs.map((j) => j.id)).toEqual(['job-da-intern', 'job-da-ft']);
  });

  it('updates career suggestions when the candidate changes saved skills', async () => {
    mockPrisma.candidate.findUnique.mockResolvedValueOnce({
      id: 'cand-1',
      skills: JSON.stringify(['Excel', 'SQL', 'Python']),
      experience: 0,
      skillsLocked: false,
    });
    const first = await service.getRecommendationsForCandidate('cand-1', { limit: 3 });
    expect(first.roles[0].id).toBe('data-analyst');
    expect(first.experienceGuidance.levelCode).toBe('INTERN');

    // Candidate updates saved skills to full-stack JS/React/TS/Node
    mockPrisma.candidate.findUnique.mockResolvedValueOnce({
      id: 'cand-1',
      skills: JSON.stringify(['JS', 'ts', 'React', 'Node.js']),
      experience: 3,
      skillsLocked: false,
    });
    const updated = await service.getRecommendationsForCandidate('cand-1', { limit: 3 });
    expect(updated.roles[0].id).toBe('full-stack-engineer');
    expect(updated.roles[0].matchedCoreSkills).toEqual([
      'TypeScript',
      'JavaScript',
      'React',
      'Node.js',
    ]);
    expect(updated.experienceGuidance.levelCode).toBe('MID');
  });

  it('handles a profile with zero saved skills and leaves experience level open when experience is null', async () => {
    mockPrisma.candidate.findUnique.mockResolvedValue({
      id: 'cand-empty',
      skills: null,
      experience: null,
      skillsLocked: false,
    });

    const result = await service.getRecommendationsForCandidate('cand-empty');
    expect(result.hasSavedSkills).toBe(false);
    expect(result.roles).toEqual([]);
    expect(result.experienceGuidance.levelCode).toBeNull();
    expect(result.experienceGuidance.levelLabel).toBe('All experience levels');
  });

  it('keeps suggested roles visible even when there are zero matching open jobs and excludes closed jobs', async () => {
    mockPrisma.candidate.findUnique.mockResolvedValue({
      id: 'cand-data',
      skills: JSON.stringify(['Excel', 'SQL', 'Python']),
      experience: null,
      skillsLocked: false,
    });
    // Return only Engineering jobs (zero Data Analyst openings, Closed jobs already filtered by status='OPEN')
    mockPrisma.job.findMany.mockResolvedValue([sampleOpenJobs[2]]);

    const result = await service.getRecommendationsForCandidate('cand-data');

    expect(mockPrisma.job.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: 'OPEN' },
      })
    );
    const dataAnalyst = result.roles.find((r) => r.id === 'data-analyst');
    expect(dataAnalyst).toBeDefined();
    expect(dataAnalyst?.totalOpenJobsCount).toBe(0);
    expect(dataAnalyst?.relatedJobs).toEqual([]);
    expect(dataAnalyst?.suggestedLevel.levelCode).toBeNull();
  });

  it('filters related jobs by employmentType separately without altering career role ranking', async () => {
    mockPrisma.candidate.findUnique.mockResolvedValue({
      id: 'cand-data',
      skills: JSON.stringify(['Excel', 'SQL', 'Python']),
      experience: 1,
      skillsLocked: false,
    });

    const result = await service.getRecommendationsForCandidate('cand-data', {
      employmentType: 'INTERNSHIP',
    });

    const dataAnalyst = result.roles.find((r) => r.id === 'data-analyst');
    expect(dataAnalyst).toBeDefined();
    expect(dataAnalyst?.totalOpenJobsCount).toBe(2);
    expect(dataAnalyst?.filteredOpenJobsCount).toBe(1);
    expect(dataAnalyst?.relatedJobs).toHaveLength(1);
    expect(dataAnalyst?.relatedJobs[0].id).toBe('job-da-intern');
    expect(dataAnalyst?.relatedJobs[0].employmentType).toBe('INTERNSHIP');
  });

  it('excludes the cross-discipline "hr" and "aiml" postings from Full Stack Software Engineer while switching cleanly to AI/ML', async () => {
    const realisticBoardJobs = [
      {
        id: 'job-fs-ai',
        title: 'Senior Full Stack AI Engineer',
        company: 'RecruitAI',
        department: 'Engineering',
        level: 'Senior',
        employmentType: 'FULL_TIME',
        workMode: 'REMOTE',
        location: 'Remote',
        salary_min: 140000,
        salary_max: 180000,
        currency: 'USD',
        skills: JSON.stringify(['TypeScript', 'Node.js', 'React', 'Next.js', 'Python']),
        preferredSkills: null,
        requirements: JSON.stringify(['5+ yrs TypeScript']),
        description: 'Build full stack AI systems.',
        postedDate: new Date('2026-12-03T00:00:00Z'),
        createdAt: new Date('2026-12-03T00:00:00Z'),
      },
      {
        id: 'job-aiml-only',
        title: 'aiml',
        company: 'Anudip',
        department: 'Engineering',
        level: 'SENIOR',
        employmentType: 'FULL_TIME',
        workMode: 'REMOTE',
        location: 'Remote, mumbai',
        salary_min: 120000,
        salary_max: 165000,
        currency: 'USD',
        skills: JSON.stringify(['TypeScript', 'React', 'Next.js', 'Node.js', 'SQL']),
        preferredSkills: JSON.stringify(['Docker', 'Kubernetes', 'GraphQL']),
        requirements: JSON.stringify(['5+ yrs experience']),
        description: 'AI/ML engineering',
        postedDate: new Date('2026-12-03T00:00:00Z'),
        createdAt: new Date('2026-12-03T00:00:00Z'),
      },
      {
        id: 'job-hr-in-eng',
        title: 'hr',
        company: 'RecruitAI Technologies',
        department: 'Engineering',
        level: 'SENIOR',
        employmentType: 'FULL_TIME',
        workMode: 'REMOTE',
        location: 'Remote, US',
        salary_min: 120000,
        salary_max: 165000,
        currency: 'USD',
        skills: JSON.stringify(['TypeScript', 'React', 'Next.js', 'Node.js', 'SQL']),
        preferredSkills: JSON.stringify(['Docker', 'Kubernetes', 'GraphQL']),
        requirements: JSON.stringify(['HR in Engineering']),
        description: 'We are hiring a hr to join our Engineering team.',
        postedDate: new Date('2026-12-03T00:00:00Z'),
        createdAt: new Date('2026-12-03T00:00:00Z'),
      },
    ];

    mockPrisma.candidate.findUnique.mockResolvedValue({
      id: 'cand-eng',
      skills: JSON.stringify(['TypeScript', 'React', 'Node.js', 'Python', 'SQL']),
      experience: 4,
      skillsLocked: false,
    });
    mockPrisma.job.findMany.mockResolvedValue(realisticBoardJobs);

    const fullStackPage = await service.getJobsForCareerRole(
      'cand-eng',
      'full-stack-engineer',
      { page: 1, limit: 6 }
    );
    expect(fullStackPage.totalMatchedForRole).toBe(1);
    expect(fullStackPage.jobs.map((j) => j.id)).toEqual(['job-fs-ai']);

    const aiMlPage = await service.getJobsForCareerRole(
      'cand-eng',
      'ai-ml-engineer',
      { page: 1, limit: 6 }
    );
    expect(aiMlPage.totalMatchedForRole).toBe(2);
    expect(aiMlPage.jobs.map((j) => j.id)).toEqual(['job-fs-ai', 'job-aiml-only']);

    const hrPage = await service.getJobsForCareerRole(
      'cand-eng',
      'hr-talent-operations',
      { page: 1, limit: 6 }
    );
    expect(hrPage.totalMatchedForRole).toBe(1);
    expect(hrPage.jobs.map((j) => j.id)).toEqual(['job-hr-in-eng']);
  });

  it('deduplicates postings, reports pre-pagination totals, and reaches all paginated pages', async () => {
    const nineJobsPlusDuplicate = [
      ...Array.from({ length: 9 }, (_, idx) => ({
        id: `job-fs-${idx + 1}`,
        title: `Full Stack Engineer #${idx + 1}`,
        company: 'TechCorp',
        department: 'Engineering',
        level: 'MID',
        employmentType: idx % 2 === 0 ? 'FULL_TIME' : 'CONTRACT',
        workMode: idx < 5 ? 'REMOTE' : 'HYBRID',
        location: idx < 5 ? 'Remote' : 'Austin, TX',
        salary_min: 100000,
        salary_max: 130000,
        currency: 'USD',
        skills: JSON.stringify(['TypeScript', 'React', 'Node.js']),
        preferredSkills: null,
        requirements: JSON.stringify(['3+ years experience']),
        description: `Role ${idx + 1}`,
        postedDate: new Date('2026-12-01T00:00:00Z'),
        createdAt: new Date('2026-12-01T00:00:00Z'),
      })),
      // Duplicate posting ID should be deduplicated
      {
        id: 'job-fs-1',
        title: 'Full Stack Engineer #1',
        company: 'TechCorp',
        department: 'Engineering',
        level: 'MID',
        employmentType: 'FULL_TIME',
        workMode: 'REMOTE',
        location: 'Remote',
        salary_min: 100000,
        salary_max: 130000,
        currency: 'USD',
        skills: JSON.stringify(['TypeScript', 'React', 'Node.js']),
        preferredSkills: null,
        requirements: JSON.stringify(['3+ years experience']),
        description: 'Duplicate entry',
        postedDate: new Date('2026-12-01T00:00:00Z'),
        createdAt: new Date('2026-12-01T00:00:00Z'),
      },
    ];

    mockPrisma.candidate.findUnique.mockResolvedValue({
      id: 'cand-1',
      skills: JSON.stringify(['TypeScript', 'React', 'Node.js']),
      experience: 3,
      skillsLocked: false,
    });
    mockPrisma.job.findMany.mockResolvedValue(nineJobsPlusDuplicate);

    const page1 = await service.getJobsForCareerRole('cand-1', 'full-stack-engineer', {
      page: 1,
      limit: 6,
    });
    expect(page1.totalMatchedForRole).toBe(9);
    expect(page1.totalFilteredCount).toBe(9);
    expect(page1.totalPages).toBe(2);
    expect(page1.jobs).toHaveLength(6);

    const page2 = await service.getJobsForCareerRole('cand-1', 'full-stack-engineer', {
      page: 2,
      limit: 6,
    });
    expect(page2.page).toBe(2);
    expect(page2.jobs).toHaveLength(3);

    const allIds = [...page1.jobs, ...page2.jobs].map((j) => j.id);
    expect(new Set(allIds).size).toBe(9);

    // Filter by workMode + location while keeping pre-filter totalMatchedForRole intact
    const hybridAustin = await service.getJobsForCareerRole('cand-1', 'full-stack-engineer', {
      workMode: 'HYBRID',
      location: 'austin',
      page: 1,
      limit: 6,
    });
    expect(hybridAustin.totalMatchedForRole).toBe(9);
    expect(hybridAustin.totalFilteredCount).toBe(4);
    expect(hybridAustin.jobs).toHaveLength(4);
  });

  it('selects the highest-ranked career path that has openings as suggestedDefaultRoleId', async () => {
    mockPrisma.candidate.findUnique.mockResolvedValue({
      id: 'cand-default',
      skills: JSON.stringify(['Excel', 'SQL', 'Python', 'React', 'TypeScript']),
      experience: 2,
      skillsLocked: false,
    });
    // Only Full Stack Engineer has open jobs (Data Analyst has 0 open jobs)
    mockPrisma.job.findMany.mockResolvedValue([sampleOpenJobs[2]]);

    const summary = await service.getRecommendationsForCandidate('cand-default', {
      includeJobs: false,
    });
    expect(summary.roles[0].totalOpenJobsCount).toBe(0);
    expect(summary.suggestedDefaultRoleId).toBe('full-stack-engineer');
    expect(summary.roles.every((r) => r.relatedJobs.length === 0)).toBe(true);
  });

  it('computes full employmentTypeCounts including custom types and preserves breakdown when filtered', async () => {
    const mixedTypeJobs = [
      {
        id: 'emp-1',
        title: 'Full Stack Software Engineer',
        company: 'Acme',
        department: 'Engineering',
        level: 'MID',
        employmentType: 'FULL_TIME',
        workMode: 'REMOTE',
        location: 'Remote',
        salary_min: 110000,
        salary_max: 140000,
        currency: 'USD',
        skills: JSON.stringify(['TypeScript', 'React', 'Node.js']),
        preferredSkills: null,
        requirements: JSON.stringify(['TypeScript']),
        description: 'Full-time role',
        postedDate: new Date('2026-12-03T00:00:00Z'),
        createdAt: new Date('2026-12-03T00:00:00Z'),
      },
      {
        id: 'emp-2',
        title: 'Full Stack Intern',
        company: 'Acme',
        department: 'Engineering',
        level: 'INTERN',
        employmentType: 'INTERNSHIP',
        workMode: 'HYBRID',
        location: 'Remote',
        salary_min: 30000,
        salary_max: 40000,
        currency: 'USD',
        skills: JSON.stringify(['TypeScript', 'React']),
        preferredSkills: null,
        requirements: JSON.stringify(['React']),
        description: 'Internship role',
        postedDate: new Date('2026-12-02T00:00:00Z'),
        createdAt: new Date('2026-12-02T00:00:00Z'),
      },
      {
        id: 'emp-3',
        title: 'Full Stack Freelance Developer',
        company: 'Acme',
        department: 'Engineering',
        level: 'MID',
        employmentType: 'FREELANCE',
        workMode: 'REMOTE',
        location: 'Remote',
        salary_min: 70,
        salary_max: 95,
        currency: 'USD',
        skills: JSON.stringify(['TypeScript', 'React', 'Node.js']),
        preferredSkills: null,
        requirements: JSON.stringify(['Node.js']),
        description: 'Freelance consultant role',
        postedDate: new Date('2026-12-01T00:00:00Z'),
        createdAt: new Date('2026-12-01T00:00:00Z'),
      },
    ];

    mockPrisma.candidate.findUnique.mockResolvedValue({
      id: 'cand-emp',
      skills: JSON.stringify(['TypeScript', 'React', 'Node.js']),
      experience: 3,
      skillsLocked: false,
    });
    mockPrisma.job.findMany.mockResolvedValue(mixedTypeJobs);

    const internFiltered = await service.getJobsForCareerRole(
      'cand-emp',
      'full-stack-engineer',
      { employmentType: 'INTERNSHIP', page: 1, limit: 6 }
    );

    expect(internFiltered.totalMatchedForRole).toBe(3);
    expect(internFiltered.totalFilteredCount).toBe(1);
    expect(internFiltered.jobs.map((j) => j.id)).toEqual(['emp-2']);
    expect(internFiltered.employmentTypeCounts).toEqual([
      { type: 'FULL_TIME', label: 'Full-time', count: 1 },
      { type: 'PART_TIME', label: 'Part-time', count: 0 },
      { type: 'CONTRACT', label: 'Contract', count: 0 },
      { type: 'INTERNSHIP', label: 'Internship', count: 1 },
      { type: 'FREELANCE', label: 'Freelance', count: 1 },
    ]);

    // Selecting the custom employment type also filters accurately
    const freelanceFiltered = await service.getJobsForCareerRole(
      'cand-emp',
      'full-stack-engineer',
      { employmentType: 'FREELANCE', page: 1, limit: 6 }
    );
    expect(freelanceFiltered.totalFilteredCount).toBe(1);
    expect(freelanceFiltered.jobs.map((j) => j.id)).toEqual(['emp-3']);
    expect(freelanceFiltered.totalMatchedForRole).toBe(3);

    // Zero vacancies for DevOps returns all 4 canonical types with 0 counts
    const zeroJobsRole = await service.getJobsForCareerRole(
      'cand-emp',
      'devops-cloud-engineer',
      { page: 1, limit: 6 }
    );
    expect(zeroJobsRole.totalMatchedForRole).toBe(0);
    expect(zeroJobsRole.employmentTypeCounts).toEqual([
      { type: 'FULL_TIME', label: 'Full-time', count: 0 },
      { type: 'PART_TIME', label: 'Part-time', count: 0 },
      { type: 'CONTRACT', label: 'Contract', count: 0 },
      { type: 'INTERNSHIP', label: 'Internship', count: 0 },
    ]);
  });
});

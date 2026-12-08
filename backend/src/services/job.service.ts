import prisma from '@config/prisma';
import config from '@config/index';
import auditService from '@services/audit.service';

export interface CreateJobInput {
  title: string;
  company?: string | null;
  description: string;
  requirements?: string[];
  skills?: string[];
  preferredSkills?: string[];
  location?: string | null;
  workMode?: string | null;
  employmentType?: string | null;
  experienceRequired?: string | null;
  education?: string | null;
  vacancies?: number;
  responsibilities?: string | null;
  eligibility?: string | null;
  recruitmentProcess?: string | null;
  department: string;
  level: string;
  salary_min?: number | null;
  salary_max?: number | null;
  currency?: string;
  status?: string;
  closingDate?: Date | string | null;
}

export interface UpdateJobInput extends Partial<CreateJobInput> {}

export interface JobFilterParams {
  page?: number;
  limit?: number;
  status?: string;
  department?: string;
  level?: string;
  location?: string;
  search?: string;
}

export interface GenerateJobDraftInput {
  title: string;
  department?: string;
  level?: string;
  workMode?: string;
  employmentType?: string;
  location?: string;
  currency?: string;
  skills?: string[];
  currentMinSalary?: number | null;
  currentMaxSalary?: number | null;
}

export interface GeneratedJobDraftResult {
  description: string;
  responsibilities: string;
  requirements: string[];
  skills: string[];
  preferredSkills: string[];
  experienceRequired: string;
  education: string;
  eligibility: string;
  recruitmentProcess: string;
  salaryBand: {
    currency: string;
    salary_min: number;
    salary_max: number;
    midpoint: number;
    currentStatus: 'UNSPECIFIED' | 'BELOW_MARKET' | 'COMPETITIVE' | 'ABOVE_MARKET';
    recommendation: string;
  };
}

function parseJsonArray(val: any): string[] {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  try {
    const parsed = JSON.parse(val);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function formatJob(job: any) {
  if (!job) return null;
  return {
    ...job,
    requirements: parseJsonArray(job.requirements),
    skills: parseJsonArray(job.skills),
    preferredSkills: parseJsonArray(job.preferredSkills),
  };
}

export class JobService {
  async createJob(input: CreateJobInput, createdBy: string) {
    const allowedStatus = ['DRAFT', 'OPEN', 'ON_HOLD'].includes(input.status || 'OPEN')
      ? input.status || 'OPEN'
      : 'OPEN';

    const creator = await prisma.user.findUnique({
      where: { id: createdBy },
      select: { id: true, company: true, recruiter: { select: { id: true } } },
    });

    const job = await prisma.$transaction(async (tx) => {
      const created = await tx.job.create({
        data: {
          title: input.title.trim(),
          company: input.company?.trim() || creator?.company || 'AI Smart Recruitment',
          description: input.description.trim(),
          requirements: input.requirements ? JSON.stringify(input.requirements) : null,
          skills: input.skills ? JSON.stringify(input.skills) : null,
          preferredSkills: input.preferredSkills
            ? JSON.stringify(input.preferredSkills)
            : null,
          location: input.location?.trim() || 'Remote',
          workMode: input.workMode || 'REMOTE',
          employmentType: input.employmentType || 'FULL_TIME',
          experienceRequired: input.experienceRequired?.trim() || null,
          education: input.education?.trim() || null,
          vacancies: input.vacancies && input.vacancies > 0 ? input.vacancies : 1,
          responsibilities: input.responsibilities?.trim() || null,
          eligibility: input.eligibility?.trim() || null,
          recruitmentProcess: input.recruitmentProcess?.trim() || null,
          department: input.department.trim(),
          level: input.level.trim(),
          salary_min:
            input.salary_min !== undefined && input.salary_min !== null
              ? Number(input.salary_min)
              : null,
          salary_max:
            input.salary_max !== undefined && input.salary_max !== null
              ? Number(input.salary_max)
              : null,
          currency: input.currency || 'USD',
          status: allowedStatus,
          closingDate: input.closingDate ? new Date(input.closingDate) : null,
          createdBy,
        },
        include: {
          creator: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
          _count: {
            select: { applications: true, screenings: true },
          },
        },
      });

      if (creator?.recruiter?.id) {
        await tx.recruiterJobAssignment
          .upsert({
            where: {
              recruiterId_jobId: {
                recruiterId: creator.recruiter.id,
                jobId: created.id,
              },
            },
            update: {},
            create: {
              recruiterId: creator.recruiter.id,
              jobId: created.id,
            },
          })
          .catch(() => {});
      }

      return created;
    });

    await auditService.log({
      userId: createdBy,
      event: allowedStatus === 'DRAFT' ? 'JOB_DRAFT_CREATED' : 'JOB_PUBLISHED',
      endpoint: '/api/jobs',
      method: 'POST',
      statusCode: 201,
      reason: `Created job "${job.title}" (${allowedStatus})`,
    });

    return formatJob(job);
  }

  async getJobs(params: JobFilterParams = {}) {
    const page = params.page || 1;
    const limit = params.limit || 50;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (params.status) where.status = params.status;
    if (params.department) where.department = params.department;
    if (params.level) where.level = params.level;
    if (params.location) where.location = { contains: params.location };
    if (params.search) {
      where.OR = [
        { title: { contains: params.search } },
        { company: { contains: params.search } },
        { department: { contains: params.search } },
        { skills: { contains: params.search } },
        { location: { contains: params.search } },
      ];
    }

    const [jobs, total] = await Promise.all([
      prisma.job.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          creator: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
          _count: {
            select: { applications: true, screenings: true },
          },
        },
      }),
      prisma.job.count({ where }),
    ]);

    return {
      jobs: jobs.map(formatJob),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  async getJobById(id: string) {
    const job = await prisma.job.findUnique({
      where: { id },
      include: {
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        applications: {
          include: {
            candidate: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                skills: true,
                status: true,
                score: true,
              },
            },
          },
          orderBy: { appliedAt: 'desc' },
        },
        screenings: {
          include: {
            candidate: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
          orderBy: { score: 'desc' },
        },
        _count: {
          select: { applications: true, screenings: true },
        },
      },
    });

    if (!job) {
      throw new Error('Job not found');
    }

    return formatJob(job);
  }

  async updateJob(id: string, input: UpdateJobInput) {
    const existingJob = await prisma.job.findUnique({
      where: { id },
    });

    if (!existingJob) {
      throw new Error('Job not found');
    }

    const effectiveMin =
      input.salary_min !== undefined ? input.salary_min : existingJob.salary_min;
    const effectiveMax =
      input.salary_max !== undefined ? input.salary_max : existingJob.salary_max;
    if (
      effectiveMin !== null &&
      effectiveMin !== undefined &&
      effectiveMax !== null &&
      effectiveMax !== undefined &&
      Number(effectiveMax) < Number(effectiveMin)
    ) {
      throw new Error('Maximum salary must be greater than or equal to minimum salary');
    }

    const { requirements, skills, preferredSkills, closingDate, ...rest } = input;
    const data: any = { ...rest };

    if (input.currency !== undefined) {
      data.currency = input.currency || existingJob.currency || 'USD';
    }

    if (requirements !== undefined) {
      data.requirements = requirements ? JSON.stringify(requirements) : null;
    }

    if (skills !== undefined) {
      data.skills = skills ? JSON.stringify(skills) : null;
    }

    if (preferredSkills !== undefined) {
      data.preferredSkills = preferredSkills ? JSON.stringify(preferredSkills) : null;
    }

    if (closingDate !== undefined) {
      data.closingDate = closingDate ? new Date(closingDate) : null;
    }

    const updated = await prisma.job.update({
      where: { id },
      data,
      include: {
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        _count: {
          select: { applications: true, screenings: true },
        },
      },
    });

    return formatJob(updated);
  }

  async updateJobStatus(id: string, status: string) {
    const existingJob = await prisma.job.findUnique({
      where: { id },
    });

    if (!existingJob) {
      throw new Error('Job not found');
    }

    const updated = await prisma.job.update({
      where: { id },
      data: { status },
      include: {
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        _count: {
          select: { applications: true, screenings: true },
        },
      },
    });

    return formatJob(updated);
  }

  async deleteJob(id: string) {
    const existingJob = await prisma.job.findUnique({
      where: { id },
    });

    if (!existingJob) {
      throw new Error('Job not found');
    }

    await prisma.job.delete({
      where: { id },
    });

    return { message: 'Job deleted successfully' };
  }

  async searchJobs(query: string, limit: number = 20, statusFilter?: string) {
    const jobs = await prisma.job.findMany({
      where: {
        ...(statusFilter ? { status: statusFilter } : {}),
        OR: [
          { title: { contains: query } },
          { company: { contains: query } },
          { description: { contains: query } },
          { department: { contains: query } },
          { skills: { contains: query } },
        ],
      },
      take: limit,
      include: {
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        _count: {
          select: { applications: true, screenings: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return jobs.map(formatJob);
  }

  /**
   * Generate a structured job description and check/recommend market salary bands.
   */
  async generateJobDraftAndSalaryBand(
    input: GenerateJobDraftInput
  ): Promise<GeneratedJobDraftResult> {
    const title = input.title.trim();
    const department = (input.department || 'Engineering').trim() || 'Engineering';
    const level = (input.level || 'MID').toUpperCase();
    const workMode = (input.workMode || 'REMOTE').toUpperCase();
    const employmentType = (input.employmentType || 'FULL_TIME').toUpperCase();
    const currency = (input.currency || 'USD').toUpperCase();
    const titleLower = title.toLowerCase();
    const deptLower = department.toLowerCase();

    // Baseline USD bands aligned with OfferService benchmark levels
    const usdLevelBands: Record<string, { min: number; max: number; exp: string }> = {
      ENTRY: { min: 65000, max: 90000, exp: '0-2 years' },
      JUNIOR: { min: 70000, max: 95000, exp: '1-2 years' },
      MID: { min: 100000, max: 140000, exp: '2-5 years' },
      SENIOR: { min: 145000, max: 195000, exp: '5-8 years' },
      LEAD: { min: 180000, max: 240000, exp: '8+ years' },
      EXECUTIVE: { min: 235000, max: 350000, exp: '10+ years' },
    };
    const baseBand = usdLevelBands[level] || usdLevelBands.MID;

    // Department & work-model multipliers
    let roleMultiplier = 1.0;
    if (
      deptLower.includes('data') ||
      deptLower.includes('ai') ||
      titleLower.includes('machine learning') ||
      titleLower.includes('ai ')
    ) {
      roleMultiplier = 1.12;
    } else if (deptLower.includes('engineering') || titleLower.includes('engineer')) {
      roleMultiplier = 1.05;
    } else if (deptLower.includes('product')) {
      roleMultiplier = 1.02;
    } else if (deptLower.includes('design')) {
      roleMultiplier = 0.94;
    } else if (deptLower.includes('human') || deptLower.includes('operations')) {
      roleMultiplier = 0.82;
    } else if (deptLower.includes('marketing') || deptLower.includes('sales')) {
      roleMultiplier = 0.88;
    }

    if (employmentType === 'INTERNSHIP') roleMultiplier *= 0.38;
    else if (employmentType === 'PART_TIME') roleMultiplier *= 0.6;
    else if (employmentType === 'CONTRACT') roleMultiplier *= 1.1;

    const currencyRates: Record<string, { rate: number; step: number }> = {
      USD: { rate: 1, step: 5000 },
      EUR: { rate: 0.92, step: 5000 },
      GBP: { rate: 0.79, step: 2500 },
      CAD: { rate: 1.35, step: 5000 },
      AUD: { rate: 1.5, step: 5000 },
      SGD: { rate: 1.34, step: 5000 },
      AED: { rate: 3.67, step: 10000 },
      INR: { rate: 20, step: 100000 }, // Localized India tech PPP scale (e.g. Senior ~$150k -> ~30L INR)
    };
    const fx = currencyRates[currency] || currencyRates.USD;
    const roundStep = (val: number) => Math.max(fx.step, Math.round(val / fx.step) * fx.step);

    const salary_min = roundStep(baseBand.min * roleMultiplier * fx.rate);
    const salary_max = roundStep(baseBand.max * roleMultiplier * fx.rate);
    const midpoint = Math.round((salary_min + salary_max) / 2);

    let currentStatus: GeneratedJobDraftResult['salaryBand']['currentStatus'] = 'UNSPECIFIED';
    let recommendation = `Recommended ${currency} market range for a ${level} ${title} (${department}, ${workMode.replace('_', ' ')}): ${salary_min.toLocaleString()} – ${salary_max.toLocaleString()} ${currency}.`;

    const curMin = typeof input.currentMinSalary === 'number' && !Number.isNaN(input.currentMinSalary)
      ? input.currentMinSalary
      : null;
    const curMax = typeof input.currentMaxSalary === 'number' && !Number.isNaN(input.currentMaxSalary)
      ? input.currentMaxSalary
      : null;

    if (curMin !== null || curMax !== null) {
      const enteredMid =
        curMin !== null && curMax !== null
          ? (curMin + curMax) / 2
          : (curMax ?? curMin ?? midpoint);
      if (enteredMid < salary_min * 0.92) {
        currentStatus = 'BELOW_MARKET';
        recommendation = `Entered compensation averages below market benchmark (${salary_min.toLocaleString()} – ${salary_max.toLocaleString()} ${currency}); expect higher offer drop-off risk.`;
      } else if (enteredMid > salary_max * 1.12) {
        currentStatus = 'ABOVE_MARKET';
        recommendation = `Entered range sits above typical ${level} bands (${salary_min.toLocaleString()} – ${salary_max.toLocaleString()} ${currency}); strong attraction power with higher budget commitment.`;
      } else {
        currentStatus = 'COMPETITIVE';
        recommendation = `Entered range is well-aligned with the competitive ${level} benchmark (${salary_min.toLocaleString()} – ${salary_max.toLocaleString()} ${currency}).`;
      }
    }

    // Skill inference based on role title & department when user leaves skills blank
    const inferredSkills = new Set<string>(
      (input.skills || []).map((s) => s.trim()).filter(Boolean)
    );
    if (inferredSkills.size === 0) {
      if (titleLower.includes('full stack') || titleLower.includes('frontend')) {
        ['TypeScript', 'React', 'Next.js', 'Node.js', 'REST APIs', 'SQL'].forEach((s) =>
          inferredSkills.add(s)
        );
      } else if (titleLower.includes('backend') || titleLower.includes('node')) {
        ['Node.js', 'TypeScript', 'PostgreSQL', 'Docker', 'System Design', 'Redis'].forEach((s) =>
          inferredSkills.add(s)
        );
      } else if (titleLower.includes('ml') || titleLower.includes('ai') || titleLower.includes('data')) {
        ['Python', 'SQL', 'Machine Learning', 'PyTorch', 'Data Modeling', 'FastAPI'].forEach((s) =>
          inferredSkills.add(s)
        );
      } else if (titleLower.includes('product')) {
        ['Product Strategy', 'SQL', 'A/B Testing', 'Roadmapping', 'Stakeholder Management'].forEach(
          (s) => inferredSkills.add(s)
        );
      } else if (titleLower.includes('design') || titleLower.includes('ux')) {
        ['Figma', 'Design Systems', 'User Research', 'Prototyping', 'Accessibility'].forEach((s) =>
          inferredSkills.add(s)
        );
      } else if (deptLower.includes('human') || titleLower.includes('hr') || titleLower.includes('recruit')) {
        ['Talent Acquisition', 'HRIS', 'Interview Calibration', 'Employer Branding', 'Compliance'].forEach(
          (s) => inferredSkills.add(s)
        );
      } else {
        ['Cross-Functional Leadership', 'Analytics', 'Communication', 'Execution Strategy'].forEach((s) =>
          inferredSkills.add(s)
        );
      }
    }
    const coreSkills = Array.from(inferredSkills);
    const preferredSkills = ['Observability', 'Agile Delivery', 'Technical Documentation'].filter(
      (s) => !coreSkills.some((c) => c.toLowerCase() === s.toLowerCase())
    );

    let draft: Omit<GeneratedJobDraftResult, 'salaryBand'> = {
      description: `We are seeking a ${level.toLowerCase()} ${title} to join our ${department} organization (${workMode.replace('_', ' ').toLowerCase()}${
        input.location ? ` · ${input.location}` : ''
      }). In this role, you will own high-leverage initiatives using ${coreSkills.slice(0, 4).join(', ')}, collaborate closely across product and leadership, and establish scalable engineering and operational quality standards.`,
      responsibilities: [
        `• Design, deliver, and continuously optimize core ${department.toLowerCase()} initiatives using ${coreSkills.slice(0, 3).join(', ')}.`,
        `• Partner with cross-functional stakeholders to translate roadmap priorities into measurable milestones.`,
        `• Uphold high quality, reliability, peer review, and documentation standards across the team.`,
        `• Mentor peers and share architectural or process improvements that elevate execution velocity.`,
      ].join('\n'),
      requirements: [
        `${baseBand.exp} of proven experience as a ${title} or similar ${department} role`,
        ...coreSkills.slice(0, 4).map((sk) => `Demonstrated production proficiency in ${sk}`),
        `Strong analytical problem-solving and clear written/verbal communication skills`,
      ],
      skills: coreSkills,
      preferredSkills,
      experienceRequired: baseBand.exp,
      education: deptLower.includes('engineering') || deptLower.includes('data')
        ? "Bachelor's degree in Computer Science, Engineering, or equivalent practical experience"
        : "Bachelor's degree in relevant discipline or equivalent proven industry experience",
      eligibility: `Authorized to work in ${input.location || 'primary operating regions'} (${workMode.replace('_', ' ')}).`,
      recruitmentProcess:
        '1. AI ATS Screening → 2. Skill & Sandbox Assessment → 3. Technical / Role Deep-Dive → 4. Hiring Manager & Final Offer',
    };

    if (config.OPENAI_API_KEY) {
      try {
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${config.OPENAI_API_KEY}`,
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            temperature: 0.45,
            response_format: { type: 'json_object' },
            messages: [
              {
                role: 'system',
                content:
                  'Generate a structured job posting draft as JSON with keys: description (string), responsibilities (bullet-separated string), requirements (string[]), skills (string[]), preferredSkills (string[]), experienceRequired (string), education (string), eligibility (string), recruitmentProcess (string).',
              },
              {
                role: 'user',
                content: JSON.stringify({
                  title,
                  department,
                  level,
                  workMode,
                  employmentType,
                  location: input.location,
                  seedSkills: coreSkills,
                }),
              },
            ],
          }),
        });
        if (res.ok) {
          const payload: any = await res.json();
          const parsed = JSON.parse(payload?.choices?.[0]?.message?.content || '{}');
          if (typeof parsed?.description === 'string' && parsed.description.trim().length >= 30) {
            draft = {
              description: parsed.description.trim(),
              responsibilities:
                typeof parsed.responsibilities === 'string' && parsed.responsibilities.trim()
                  ? parsed.responsibilities.trim()
                  : draft.responsibilities,
              requirements:
                Array.isArray(parsed.requirements) && parsed.requirements.length > 0
                  ? parsed.requirements.map(String)
                  : draft.requirements,
              skills:
                Array.isArray(parsed.skills) && parsed.skills.length > 0
                  ? parsed.skills.map(String)
                  : draft.skills,
              preferredSkills:
                Array.isArray(parsed.preferredSkills) && parsed.preferredSkills.length > 0
                  ? parsed.preferredSkills.map(String)
                  : draft.preferredSkills,
              experienceRequired:
                typeof parsed.experienceRequired === 'string' && parsed.experienceRequired.trim()
                  ? parsed.experienceRequired.trim()
                  : draft.experienceRequired,
              education:
                typeof parsed.education === 'string' && parsed.education.trim()
                  ? parsed.education.trim()
                  : draft.education,
              eligibility:
                typeof parsed.eligibility === 'string' && parsed.eligibility.trim()
                  ? parsed.eligibility.trim()
                  : draft.eligibility,
              recruitmentProcess:
                typeof parsed.recruitmentProcess === 'string' && parsed.recruitmentProcess.trim()
                  ? parsed.recruitmentProcess.trim()
                  : draft.recruitmentProcess,
            };
          }
        }
      } catch {
        // Keep structured deterministic draft above
      }
    }

    return {
      ...draft,
      salaryBand: {
        currency,
        salary_min,
        salary_max,
        midpoint,
        currentStatus,
        recommendation,
      },
    };
  }
}

export default new JobService();

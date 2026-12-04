import prisma from '@config/prisma';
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
}

export default new JobService();

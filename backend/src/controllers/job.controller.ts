import { Response } from 'express';
import { AuthRequest } from '@middleware/auth';
import jobService from '@services/job.service';
import { z } from 'zod';

const jobStatusEnum = z.enum(['DRAFT', 'OPEN', 'CLOSED', 'ON_HOLD', 'ARCHIVED']);
const currencyEnum = z.enum(['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD', 'SGD', 'AED']);

const baseJobFields = {
  title: z.string().trim().min(2, 'Job title must be at least 2 characters'),
  company: z.string().trim().max(150).nullable().optional(),
  description: z.string().trim().min(10, 'Job description must be at least 10 characters'),
  requirements: z.array(z.string()).optional(),
  skills: z.array(z.string()).optional(),
  preferredSkills: z.array(z.string()).optional(),
  location: z.string().trim().nullable().optional(),
  workMode: z.enum(['REMOTE', 'HYBRID', 'ON_SITE']).nullable().optional(),
  employmentType: z
    .enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP'])
    .nullable()
    .optional(),
  experienceRequired: z.string().trim().nullable().optional(),
  education: z.string().trim().nullable().optional(),
  vacancies: z.number().int().min(1, 'Vacancies must be at least 1').optional(),
  responsibilities: z.string().trim().nullable().optional(),
  eligibility: z.string().trim().nullable().optional(),
  recruitmentProcess: z.string().trim().nullable().optional(),
  department: z.string().trim().min(2, 'Department is required'),
  level: z.string().trim().min(2, 'Experience level is required'),
  salary_min: z.number().nonnegative('Minimum salary cannot be negative').nullable().optional(),
  salary_max: z.number().nonnegative('Maximum salary cannot be negative').nullable().optional(),
  currency: z
    .string()
    .trim()
    .transform((val) => val.toUpperCase())
    .pipe(currencyEnum)
    .optional(),
  status: jobStatusEnum.optional(),
  closingDate: z
    .union([z.string().trim(), z.date()])
    .nullable()
    .optional()
    .transform((val) => (val === '' ? null : val))
    .refine((val) => !val || !Number.isNaN(new Date(val).getTime()), {
      message: 'Please provide a valid application deadline date',
    }),
};

const createJobSchema = z
  .object(baseJobFields)
  .refine(
    (data) =>
      data.salary_min === undefined ||
      data.salary_min === null ||
      data.salary_max === undefined ||
      data.salary_max === null ||
      data.salary_max >= data.salary_min,
    {
      message: 'Maximum salary must be greater than or equal to minimum salary',
      path: ['salary_max'],
    }
  );

const updateJobSchema = z
  .object({
    title: baseJobFields.title.optional(),
    company: baseJobFields.company,
    description: baseJobFields.description.optional(),
    requirements: baseJobFields.requirements,
    skills: baseJobFields.skills,
    preferredSkills: baseJobFields.preferredSkills,
    location: baseJobFields.location,
    workMode: baseJobFields.workMode,
    employmentType: baseJobFields.employmentType,
    experienceRequired: baseJobFields.experienceRequired,
    education: baseJobFields.education,
    vacancies: baseJobFields.vacancies,
    responsibilities: baseJobFields.responsibilities,
    eligibility: baseJobFields.eligibility,
    recruitmentProcess: baseJobFields.recruitmentProcess,
    department: baseJobFields.department.optional(),
    level: baseJobFields.level.optional(),
    salary_min: baseJobFields.salary_min,
    salary_max: baseJobFields.salary_max,
    currency: baseJobFields.currency,
    status: jobStatusEnum.optional(),
    closingDate: baseJobFields.closingDate,
  })
  .refine(
    (data) =>
      data.salary_min === undefined ||
      data.salary_min === null ||
      data.salary_max === undefined ||
      data.salary_max === null ||
      data.salary_max >= data.salary_min,
    {
      message: 'Maximum salary must be greater than or equal to minimum salary',
      path: ['salary_max'],
    }
  );

const updateStatusSchema = z.object({
  status: jobStatusEnum,
});

export class JobController {
  async createJob(req: AuthRequest, res: Response) {
    try {
      if (!req.userId) {
        return res.status(401).json({
          success: false,
          error: 'Unauthorized',
        });
      }

      const validated = createJobSchema.parse(req.body);
      const job = await jobService.createJob(validated, req.userId);

      res.status(201).json({
        success: true,
        message:
          job.status === 'DRAFT'
            ? 'Job saved as draft successfully.'
            : 'Job published successfully.',
        data: job,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: error.errors[0]?.message || 'Validation error',
          details: error.errors,
        });
      }

      res.status(400).json({
        success: false,
        error: error.message || 'Failed to create job',
      });
    }
  }

  async getJobs(req: AuthRequest, res: Response) {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;
      const { status, department, level, location, search } = req.query;

      // Candidates may only view published (OPEN) jobs
      const enforcedStatus =
        req.user?.role === 'CANDIDATE' ? 'OPEN' : (status as string | undefined);

      const result = await jobService.getJobs({
        page,
        limit,
        status: enforcedStatus,
        department: department as string,
        level: level as string,
        location: location as string,
        search: search as string,
      });

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to fetch jobs',
      });
    }
  }

  async getJobById(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const job = await jobService.getJobById(id);

      if (req.user?.role === 'CANDIDATE' && job.status !== 'OPEN') {
        return res.status(403).json({
          success: false,
          error: 'This job posting is not currently open to candidates.',
        });
      }

      if (req.user?.role === 'CANDIDATE') {
        const { applications: _apps, screenings: _screens, ...publicJob } = job;
        return res.status(200).json({
          success: true,
          data: publicJob,
        });
      }

      res.status(200).json({
        success: true,
        data: job,
      });
    } catch (error: any) {
      if (
        error.message?.includes('Maximum salary must be greater than or equal to minimum salary')
      ) {
        return res.status(400).json({
          success: false,
          error: error.message,
          details: [{ path: ['salary_max'], message: error.message }],
        });
      }

      if (error.message === 'Job not found') {
        return res.status(404).json({
          success: false,
          error: 'Job not found',
        });
      }

      res.status(500).json({
        success: false,
        error: error.message || 'Failed to fetch job',
      });
    }
  }

  async updateJob(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const validated = updateJobSchema.parse(req.body);
      const job = await jobService.updateJob(id, validated);

      res.status(200).json({
        success: true,
        data: job,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: error.errors[0]?.message || 'Validation error',
          details: error.errors,
        });
      }

      if (
        error.message?.includes('Maximum salary must be greater than or equal to minimum salary')
      ) {
        return res.status(400).json({
          success: false,
          error: error.message,
          details: [{ path: ['salary_max'], message: error.message }],
        });
      }

      if (error.message === 'Job not found') {
        return res.status(404).json({
          success: false,
          error: 'Job not found',
        });
      }

      res.status(500).json({
        success: false,
        error: error.message || 'Failed to update job',
      });
    }
  }

  async updateJobStatus(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const { status } = updateStatusSchema.parse(req.body);
      const job = await jobService.updateJobStatus(id, status);

      res.status(200).json({
        success: true,
        data: job,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: error.errors[0]?.message || 'Validation error',
          details: error.errors,
        });
      }

      if (
        error.message?.includes('Maximum salary must be greater than or equal to minimum salary')
      ) {
        return res.status(400).json({
          success: false,
          error: error.message,
          details: [{ path: ['salary_max'], message: error.message }],
        });
      }

      if (error.message === 'Job not found') {
        return res.status(404).json({
          success: false,
          error: 'Job not found',
        });
      }

      res.status(500).json({
        success: false,
        error: error.message || 'Failed to update job status',
      });
    }
  }

  async deleteJob(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const result = await jobService.deleteJob(id);

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error: any) {
      if (
        error.message?.includes('Maximum salary must be greater than or equal to minimum salary')
      ) {
        return res.status(400).json({
          success: false,
          error: error.message,
          details: [{ path: ['salary_max'], message: error.message }],
        });
      }

      if (error.message === 'Job not found') {
        return res.status(404).json({
          success: false,
          error: 'Job not found',
        });
      }

      res.status(500).json({
        success: false,
        error: error.message || 'Failed to delete job',
      });
    }
  }

  async searchJobs(req: AuthRequest, res: Response) {
    try {
      const { q, limit } = req.query;

      if (!q) {
        return res.status(400).json({
          success: false,
          error: 'Search query is required',
        });
      }

      const statusFilter = req.user?.role === 'CANDIDATE' ? 'OPEN' : undefined;
      const jobs = await jobService.searchJobs(
        q as string,
        parseInt(limit as string) || 20,
        statusFilter
      );

      res.status(200).json({
        success: true,
        data: jobs,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Search failed',
      });
    }
  }

  async generateAiDraft(req: AuthRequest, res: Response) {
    try {
      const schema = z.object({
        title: z.string().trim().min(2, 'Enter a job title of at least 2 characters to draft'),
        department: z.string().trim().optional(),
        level: z.string().trim().optional(),
        workMode: z.enum(['REMOTE', 'HYBRID', 'ON_SITE']).optional(),
        employmentType: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP']).optional(),
        location: z.string().trim().optional(),
        currency: z
          .string()
          .trim()
          .transform((v) => v.toUpperCase())
          .pipe(currencyEnum)
          .optional(),
        skills: z.array(z.string()).optional(),
        currentMinSalary: z.number().nonnegative().nullable().optional(),
        currentMaxSalary: z.number().nonnegative().nullable().optional(),
      });

      const payload = schema.parse(req.body || {});
      const draft = await jobService.generateJobDraftAndSalaryBand(payload);

      res.status(200).json({
        success: true,
        data: draft,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: error.errors[0]?.message || 'Validation error',
        });
      }
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to generate job draft & salary benchmark',
      });
    }
  }
}

export default new JobController();

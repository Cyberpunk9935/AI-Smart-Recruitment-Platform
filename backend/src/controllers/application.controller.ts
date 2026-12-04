import { Response } from 'express';
import { AuthRequest } from '@middleware/auth';
import prisma from '@config/prisma';
import applicationService from '@services/application.service';
import {
  getAssignedCandidateIdsForInterviewer,
  isInterviewerAssignedToCandidate,
} from '../utils/accessControl';
import { z } from 'zod';

const createApplicationSchema = z.object({
  candidateId: z.string().min(1, 'Candidate ID is required'),
  jobId: z.string().min(1, 'Job ID is required'),
  notes: z.string().optional(),
});

const updateApplicationSchema = z.object({
  status: z.enum(['APPLIED', 'SCREENING', 'INTERVIEWING', 'SHORTLISTED', 'OFFERED', 'HIRED', 'REJECTED']).optional(),
  notes: z.string().optional(),
});

export class ApplicationController {
  async createApplication(req: AuthRequest, res: Response) {
    try {
      const validated = createApplicationSchema.parse(req.body);
      if (req.user?.role === 'CANDIDATE') {
        if (!req.user.candidateId || validated.candidateId !== req.user.candidateId) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden - Candidates can only submit applications for their own profile',
          });
        }
      }
      const application = await applicationService.createApplication(validated);

      res.status(201).json({
        success: true,
        data: application,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: 'Validation error',
          details: error.errors,
        });
      }

      res.status(400).json({
        success: false,
        error: error.message || 'Failed to create application',
      });
    }
  }

  async getApplications(req: AuthRequest, res: Response) {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const { jobId, candidateId, status } = req.query;

      if (req.user?.role === 'INTERVIEWER') {
        const assignedCandidateIds = await getAssignedCandidateIdsForInterviewer(req.user.id);
        const applications =
          assignedCandidateIds.length === 0
            ? []
            : await prisma.application.findMany({
                where: {
                  candidateId: { in: assignedCandidateIds },
                  ...(status ? { status: status as string } : {}),
                },
                skip: (page - 1) * limit,
                take: limit,
                orderBy: { appliedAt: 'desc' },
              });
        return res.status(200).json({
          success: true,
          data: {
            applications,
            pagination: {
              page,
              limit,
              total: assignedCandidateIds.length,
              pages: Math.ceil(assignedCandidateIds.length / limit),
            },
          },
        });
      }

      const enforcedCandidateId =
        req.user?.role === 'CANDIDATE'
          ? req.user.candidateId || '__unassigned_candidate__'
          : (candidateId as string);

      const result = await applicationService.getApplications({
        page,
        limit,
        jobId: jobId as string,
        candidateId: enforcedCandidateId,
        status: status as string,
      });

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to fetch applications',
      });
    }
  }

  async getApplicationById(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const application = await applicationService.getApplicationById(id);

      if (
        req.user?.role === 'CANDIDATE' &&
        application.candidateId !== req.user.candidateId
      ) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden - You can only access your own applications',
        });
      }

      if (req.user?.role === 'INTERVIEWER') {
        const allowed = await isInterviewerAssignedToCandidate(
          req.user.id,
          application.candidateId
        );
        if (!allowed) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden - Application is not associated with your assigned interviews',
          });
        }
      }

      res.status(200).json({
        success: true,
        data: application,
      });
    } catch (error: any) {
      if (error.message === 'Application not found') {
        return res.status(404).json({
          success: false,
          error: 'Application not found',
        });
      }

      res.status(500).json({
        success: false,
        error: error.message || 'Failed to fetch application',
      });
    }
  }

  async updateApplication(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const validated = updateApplicationSchema.parse(req.body);
      const application = await applicationService.updateApplication(id, validated);

      res.status(200).json({
        success: true,
        data: application,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: 'Validation error',
          details: error.errors,
        });
      }

      if (error.message === 'Application not found') {
        return res.status(404).json({
          success: false,
          error: 'Application not found',
        });
      }

      res.status(500).json({
        success: false,
        error: error.message || 'Failed to update application',
      });
    }
  }

  async deleteApplication(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const result = await applicationService.deleteApplication(id);

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error: any) {
      if (error.message === 'Application not found') {
        return res.status(404).json({
          success: false,
          error: 'Application not found',
        });
      }

      res.status(500).json({
        success: false,
        error: error.message || 'Failed to delete application',
      });
    }
  }
}

export default new ApplicationController();

import { Request, Response } from 'express';
import { z } from 'zod';
import { AuthRequest } from '@middleware/auth';
import assessmentService from '@services/assessment.service';

const assignAssessmentSchema = z.object({
  candidateId: z.string().min(1, 'Candidate is required'),
  jobId: z.string().min(1, 'Job is required'),
  applicationId: z.string().optional(),
  title: z.string().trim().max(150).optional(),
  durationMinutes: z.number().int().min(5).max(120).optional(),
  questionCount: z.number().int().min(3).max(12).optional(),
  expiresInDays: z.number().int().min(1).max(30).optional(),
});

const submitAssessmentSchema = z.object({
  answers: z.record(z.string(), z.number().int().min(0).max(10)),
});

export class AssessmentController {
  async assignAssessment(req: AuthRequest, res: Response) {
    try {
      const payload = assignAssessmentSchema.parse(req.body);
      const result = await assessmentService.assignAssessment({
        ...payload,
        invitedBy: req.user?.email || req.user?.id || 'Recruiter',
      });
      res.status(201).json({ success: true, data: result });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: error.errors[0]?.message || 'Validation error',
        });
      }
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to assign skill assessment',
      });
    }
  }

  async listAssessments(req: AuthRequest, res: Response) {
    try {
      const { jobId, candidateId, status } = req.query;
      const items = await assessmentService.listAssessmentsForStaff({
        jobId: typeof jobId === 'string' ? jobId : undefined,
        candidateId: typeof candidateId === 'string' ? candidateId : undefined,
        status: typeof status === 'string' ? status : undefined,
      });
      res.status(200).json({ success: true, data: items });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to list assessments',
      });
    }
  }

  async listMyAssessments(req: AuthRequest, res: Response) {
    try {
      const items = await assessmentService.listAssessmentsForCandidate(req.user?.candidateId);
      res.status(200).json({ success: true, data: items });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to load your assessments',
      });
    }
  }

  async getPortalSession(req: Request, res: Response) {
    try {
      const { token } = req.params;
      const session = await assessmentService.getPortalSession(token);
      res.status(200).json({ success: true, data: session });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        error: error.message || 'Unable to load assessment session',
      });
    }
  }

  async submitPortalAssessment(req: Request, res: Response) {
    try {
      const { token } = req.params;
      const { answers } = submitAssessmentSchema.parse(req.body || {});
      const result = await assessmentService.submitPortalAssessment(token, answers);
      res.status(200).json({ success: true, data: result });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: error.errors[0]?.message || 'Invalid answers format',
        });
      }
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to submit assessment',
      });
    }
  }
}

export default new AssessmentController();

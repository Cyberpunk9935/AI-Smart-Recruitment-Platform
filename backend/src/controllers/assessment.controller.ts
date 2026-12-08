import { Request, Response } from 'express';
import { z } from 'zod';
import { AuthRequest } from '@middleware/auth';
import assessmentService from '@services/assessment.service';

const assignAssessmentSchema = z.object({
  candidateId: z.string().min(1, 'Candidate is required'),
  jobId: z.string().min(1, 'Job is required'),
  applicationId: z.string().optional(),
  title: z.string().trim().max(150).optional(),
  durationMinutes: z.number().int().min(15).max(120).optional(),
  questionCount: z.number().int().min(18).max(20).optional(),
  expiresInDays: z.number().int().min(1).max(30).optional(),
});

const submitAssessmentSchema = z.object({
  answers: z.record(z.string(), z.number().int().min(-1).max(10)).default({}),
  voiceResponses: z
    .record(
      z.string(),
      z.object({
        transcript: z.string().max(4000).optional(),
        durationSeconds: z.number().min(0).max(600).optional(),
        audioCaptured: z.boolean().optional(),
      })
    )
    .optional(),
  codingResponses: z
    .record(
      z.string(),
      z.object({
        code: z.string().max(25000).optional(),
        notes: z.string().max(8000).optional(),
        language: z.string().max(40).optional(),
        clientPassedCount: z.number().int().min(0).max(50).optional(),
        clientTotalCount: z.number().int().min(0).max(50).optional(),
      })
    )
    .optional(),
  proctoring: z
    .object({
      cameraGranted: z.boolean().optional(),
      microphoneGranted: z.boolean().optional(),
      fullscreenUsed: z.boolean().optional(),
      tabSwitchCount: z.number().int().min(0).optional(),
      fullscreenExitCount: z.number().int().min(0).optional(),
      autoSubmitted: z.boolean().optional(),
    })
    .optional(),
});

const startSelfTestSchema = z.object({
  skills: z.array(z.string().trim().min(1).max(60)).min(1, 'Select at least one skill'),
  questionCount: z.number().int().min(15).max(20).optional(),
});

const submitSelfTestSchema = z.object({
  sessionId: z.string().min(4),
  skills: z.array(z.string().trim().min(1).max(60)).min(1),
  questionIds: z.array(z.string().min(1)).min(1),
  answers: z.record(z.string(), z.number().int().min(-1).max(10)),
  proctoring: z
    .object({
      cameraGranted: z.boolean().optional(),
      fullscreenUsed: z.boolean().optional(),
      tabSwitchCount: z.number().int().min(0).optional(),
      fullscreenExitCount: z.number().int().min(0).optional(),
      autoSubmitted: z.boolean().optional(),
    })
    .optional(),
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

  async startSelfSkillTest(req: AuthRequest, res: Response) {
    try {
      const payload = startSelfTestSchema.parse(req.body || {});
      const session = await assessmentService.startSelfSkillTest({
        candidateId: req.user?.candidateId,
        userEmail: req.user?.email,
        skills: payload.skills,
        questionCount: payload.questionCount,
      });
      res.status(200).json({ success: true, data: session });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: error.errors[0]?.message || 'Invalid skill test request',
        });
      }
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to start skill test',
      });
    }
  }

  async submitSelfSkillTest(req: AuthRequest, res: Response) {
    try {
      const payload = submitSelfTestSchema.parse(req.body || {});
      const result = await assessmentService.submitSelfSkillTest({
        candidateId: req.user?.candidateId,
        userEmail: req.user?.email,
        sessionId: payload.sessionId,
        skills: payload.skills,
        questionIds: payload.questionIds,
        answers: payload.answers,
        proctoring: payload.proctoring,
      });
      res.status(200).json({ success: true, data: result });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: error.errors[0]?.message || 'Invalid test submission',
        });
      }
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to submit skill test',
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
      const { answers, voiceResponses, codingResponses, proctoring } =
        submitAssessmentSchema.parse(req.body || {});
      const result = await assessmentService.submitPortalAssessment(
        token,
        answers,
        voiceResponses,
        proctoring,
        codingResponses
      );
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

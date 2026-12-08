import { Response } from 'express';
import { AuthRequest } from '@middleware/auth';
import interviewService from '@services/interview.service';
import { isInterviewerAssignedToCandidate } from '../utils/accessControl';
import { z } from 'zod';

const scheduleInterviewSchema = z
  .object({
    candidateId: z.string().optional(),
    jobId: z.string().optional(),
    assessmentId: z.string().optional(),
    applicationId: z.string().optional(),
    interviewerId: z.string().optional(),
    type: z.enum(['PHONE_SCREEN', 'TECHNICAL', 'HR', 'BEHAVIORAL', 'FINAL']).optional(),
    scheduledDate: z.string().or(z.date()),
    duration: z.number().positive().optional(),
    meetingLink: z.string().optional(),
    sendInviteEmail: z.boolean().optional(),
    notifyCandidate: z.boolean().optional(),
    notifyInterviewer: z.boolean().optional(),
  })
  .refine(
    (d) => Boolean(d.applicationId || d.assessmentId || (d.candidateId && d.jobId)),
    {
      message: 'Either applicationId, assessmentId, or candidateId and jobId is required',
      path: ['applicationId'],
    }
  );

const updateInterviewSchema = z.object({
  interviewerId: z.string().optional(),
  type: z.enum(['PHONE_SCREEN', 'TECHNICAL', 'HR', 'BEHAVIORAL', 'FINAL']).optional(),
  scheduledDate: z.string().or(z.date()).optional(),
  duration: z.number().positive().optional(),
  meetingLink: z.string().optional(),
  status: z.enum(['SCHEDULED', 'COMPLETED', 'CANCELLED', 'RESCHEDULED']).optional(),
});

const submitFeedbackSchema = z.object({
  feedbackScore: z.number().min(1).max(10, 'Feedback score must be between 1 and 10'),
  technicalScore: z.number().min(1).max(10).optional(),
  communicationScore: z.number().min(1).max(10).optional(),
  problemSolvingScore: z.number().min(1).max(10).optional(),
  recommendation: z.enum(['STRONG_HIRE', 'HIRE', 'HOLD', 'NO_HIRE']).optional(),
  feedbackNotes: z.string().min(5, 'Feedback notes must be at least 5 characters'),
});

const generatePlaybookSchema = z.object({
  candidateId: z.string().min(1, 'Candidate ID is required'),
  jobId: z.string().optional(),
  applicationId: z.string().optional(),
  interviewId: z.string().optional(),
});

export class InterviewController {
  async getAvailableInterviewers(req: AuthRequest, res: Response) {
    try {
      const interviewers = await interviewService.getAvailableInterviewers();
      res.status(200).json({
        success: true,
        data: interviewers,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to load interviewer accounts',
      });
    }
  }

  async scheduleInterview(req: AuthRequest, res: Response) {
    try {
      const validated = scheduleInterviewSchema.parse(req.body);
      const sendInviteEmail =
        validated.sendInviteEmail ?? validated.notifyCandidate ?? true;
      const interviewerId = validated.interviewerId?.trim() || req.user?.id;
      const interview = await interviewService.scheduleInterview({
        ...validated,
        interviewerId,
        sendInviteEmail,
      } as any);

      res.status(201).json({
        success: true,
        data: interview,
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
        error: error.message || 'Failed to schedule interview',
      });
    }
  }

  async getInterviews(req: AuthRequest, res: Response) {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const { interviewerId, candidateId, applicationId, status } = req.query;

      let enforcedInterviewerId = interviewerId as string | undefined;
      let enforcedCandidateId = candidateId as string | undefined;

      if (req.user?.role === 'INTERVIEWER') {
        enforcedInterviewerId = req.user.id;
      } else if (req.user?.role === 'CANDIDATE') {
        enforcedCandidateId = req.user.candidateId || '__unassigned_candidate__';
      }

      const result = await interviewService.getInterviews({
        page,
        limit,
        interviewerId: enforcedInterviewerId,
        candidateId: enforcedCandidateId,
        applicationId: applicationId as string,
        status: status as string,
      });

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to fetch interviews',
      });
    }
  }

  async getInterviewById(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const interview = await interviewService.getInterviewById(id);

      if (req.user?.role === 'INTERVIEWER' && interview.interviewerId !== req.user.id) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden - You can only access interviews assigned to you',
        });
      }

      if (req.user?.role === 'CANDIDATE' && interview.candidateId !== req.user.candidateId) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden - You can only access your own scheduled interviews',
        });
      }

      res.status(200).json({
        success: true,
        data: interview,
      });
    } catch (error: any) {
      if (error.message === 'Interview not found') {
        return res.status(404).json({
          success: false,
          error: 'Interview not found',
        });
      }

      res.status(500).json({
        success: false,
        error: error.message || 'Failed to fetch interview',
      });
    }
  }

  async updateInterview(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const validated = updateInterviewSchema.parse(req.body);
      const interview = await interviewService.updateInterview(id, validated);

      res.status(200).json({
        success: true,
        data: interview,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: 'Validation error',
          details: error.errors,
        });
      }

      if (error.message === 'Interview not found') {
        return res.status(404).json({
          success: false,
          error: 'Interview not found',
        });
      }

      res.status(500).json({
        success: false,
        error: error.message || 'Failed to update interview',
      });
    }
  }

  async submitFeedback(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      if (req.user?.role !== 'INTERVIEWER') {
        return res.status(403).json({
          success: false,
          error: 'Forbidden - Only assigned Interviewers can evaluate candidates.',
        });
      }

      const existing = await interviewService.getInterviewById(id);
      if (existing.interviewerId !== req.user.id) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden - You can only submit feedback for your assigned interviews',
        });
      }
      const validated = submitFeedbackSchema.parse(req.body);
      const interview = await interviewService.submitFeedback(id, validated);

      res.status(200).json({
        success: true,
        data: interview,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: 'Validation error',
          details: error.errors,
        });
      }

      if (error.message === 'Interview not found') {
        return res.status(404).json({
          success: false,
          error: 'Interview not found',
        });
      }

      res.status(500).json({
        success: false,
        error: error.message || 'Failed to submit feedback',
      });
    }
  }

  async deleteInterview(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const result = await interviewService.deleteInterview(id);

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error: any) {
      if (error.message === 'Interview not found') {
        return res.status(404).json({
          success: false,
          error: 'Interview not found',
        });
      }

      res.status(500).json({
        success: false,
        error: error.message || 'Failed to delete interview',
      });
    }
  }

  async generatePlaybook(req: AuthRequest, res: Response) {
    try {
      const validated = generatePlaybookSchema.parse(req.body);
      if (req.user?.role === 'INTERVIEWER') {
        const allowed = await isInterviewerAssignedToCandidate(req.user.id, validated.candidateId);
        if (!allowed) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden - You can only generate playbooks for candidates assigned to your interviews',
          });
        }
      }
      const playbook = await interviewService.generateInterviewPlaybook(validated);

      res.status(200).json({
        success: true,
        data: playbook,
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
        error: error.message || 'Failed to generate interview playbook',
      });
    }
  }
}

export default new InterviewController();

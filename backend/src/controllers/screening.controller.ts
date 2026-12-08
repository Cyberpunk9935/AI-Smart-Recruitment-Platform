import { Response } from 'express';
import { AuthRequest } from '@middleware/auth';
import screeningService from '@services/screening.service';
import {
  getAssignedCandidateIdsForInterviewer,
  isInterviewerAssignedToCandidate,
} from '../utils/accessControl';
import { z } from 'zod';

const screenCandidateSchema = z.object({
  candidateId: z.string().min(1, 'Candidate ID is required'),
  jobId: z.string().min(1, 'Job ID is required'),
});

const compareCandidatesSchema = z.object({
  jobId: z.string().min(1, 'Job ID is required'),
  candidateIds: z.array(z.string()).min(2, 'At least 2 candidates are required for comparison').max(5, 'Maximum 5 candidates can be compared at once'),
});

export class ScreeningController {
  async screenCandidate(req: AuthRequest, res: Response) {
    try {
      const validated = screenCandidateSchema.parse(req.body);
      if (req.user?.role === 'INTERVIEWER') {
        const allowed = await isInterviewerAssignedToCandidate(req.user.id, validated.candidateId);
        if (!allowed) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden - Candidate is not assigned to your interviews',
          });
        }
      }
      const result = await screeningService.screenCandidate(validated);

      res.status(200).json({
        success: true,
        data: result,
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
        error: error.message || 'Failed to screen candidate',
      });
    }
  }

  async compareCandidates(req: AuthRequest, res: Response) {
    try {
      const validated = compareCandidatesSchema.parse(req.body);
      if (req.user?.role === 'INTERVIEWER') {
        const assignedSet = new Set(await getAssignedCandidateIdsForInterviewer(req.user.id));
        const hasUnassigned = validated.candidateIds.some((cid) => !assignedSet.has(cid));
        if (hasUnassigned) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden - You can only compare candidates assigned to your interviews',
          });
        }
      }
      const result = await screeningService.compareCandidates(validated);

      res.status(200).json({
        success: true,
        data: result,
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
        error: error.message || 'Failed to compare candidates',
      });
    }
  }

  async screenAllApplicantsForJob(req: AuthRequest, res: Response) {
    try {
      const { jobId } = req.params;
      const results = await screeningService.screenAllApplicantsForJob(jobId);

      res.status(200).json({
        success: true,
        data: results,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to screen applicants',
      });
    }
  }

  async getScreeningsByJob(req: AuthRequest, res: Response) {
    try {
      const { jobId } = req.params;
      if (req.user?.role === 'INTERVIEWER') {
        const assignedIds = await getAssignedCandidateIdsForInterviewer(req.user.id);
        if (assignedIds.length === 0) {
          return res.status(200).json({ success: true, data: [] });
        }
        const screenings = await screeningService.getScreeningsByJob(jobId, assignedIds);
        return res.status(200).json({ success: true, data: screenings });
      }
      const screenings = await screeningService.getScreeningsByJob(jobId);

      res.status(200).json({
        success: true,
        data: screenings,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to fetch job screening results',
      });
    }
  }

  async getScreeningsByCandidate(req: AuthRequest, res: Response) {
    try {
      const { candidateId } = req.params;

      if (req.user?.role === 'CANDIDATE' && req.user.candidateId !== candidateId) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden - You can only access your own screening results',
        });
      }

      if (req.user?.role === 'INTERVIEWER') {
        const allowed = await isInterviewerAssignedToCandidate(req.user.id, candidateId);
        if (!allowed) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden - Candidate is not assigned to your interviews',
          });
        }
      }

      const screenings = await screeningService.getScreeningsByCandidate(candidateId);

      res.status(200).json({
        success: true,
        data: screenings,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to fetch candidate screening results',
      });
    }
  }

  async getAllScreenings(req: AuthRequest, res: Response) {
    try {
      if (req.user?.role === 'INTERVIEWER') {
        const assignedIds = await getAssignedCandidateIdsForInterviewer(req.user.id);
        if (assignedIds.length === 0) {
          return res.status(200).json({ success: true, data: [] });
        }
        const screenings = await screeningService.getAllScreenings(assignedIds);
        return res.status(200).json({ success: true, data: screenings });
      }
      const screenings = await screeningService.getAllScreenings();
      res.status(200).json({
        success: true,
        data: screenings,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to fetch screenings',
      });
    }
  }

  async getScreeningById(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const screening = await screeningService.getScreeningById(id);

      if (
        req.user?.role === 'CANDIDATE' &&
        screening.candidateId !== req.user.candidateId
      ) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden - You can only access your own screening result',
        });
      }

      if (req.user?.role === 'INTERVIEWER') {
        const allowed = await isInterviewerAssignedToCandidate(
          req.user.id,
          screening.candidateId
        );
        if (!allowed) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden - Screening is not associated with your assigned interviews',
          });
        }
      }

      res.status(200).json({
        success: true,
        data: screening,
      });
    } catch (error: any) {
      if (error.message === 'Screening result not found') {
        return res.status(404).json({
          success: false,
          error: 'Screening result not found',
        });
      }

      res.status(500).json({
        success: false,
        error: error.message || 'Failed to fetch screening result',
      });
    }
  }
}

export default new ScreeningController();

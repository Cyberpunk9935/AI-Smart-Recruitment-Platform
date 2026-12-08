import { requireRole } from '@middleware/authorization';
import { CandidateController } from '@controllers/candidate.controller';
import { InterviewController } from '@controllers/interview.controller';
import { ScreeningController } from '@controllers/screening.controller';
import interviewService from '@services/interview.service';
import screeningService from '@services/screening.service';
import careerExplorerService from '@services/careerExplorer.service';
import {
  getAssignedCandidateIdsForInterviewer,
  isInterviewerAssignedToCandidate,
} from '../../utils/accessControl';

jest.mock('../../utils/accessControl', () => ({
  getAssignedCandidateIdsForInterviewer: jest.fn(),
  isInterviewerAssignedToCandidate: jest.fn(),
  isStaffRole: jest.fn((r) => ['HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN'].includes(r)),
}));

jest.mock('@services/interview.service', () => ({
  __esModule: true,
  default: {
    getInterviewById: jest.fn(),
    submitFeedback: jest.fn(),
    getInterviews: jest.fn(),
  },
}));

jest.mock('@services/screening.service', () => ({
  __esModule: true,
  default: {
    getAllScreenings: jest.fn(),
    screenCandidate: jest.fn(),
    compareCandidates: jest.fn(),
    getScreeningsByJob: jest.fn(),
  },
}));

jest.mock('@services/careerExplorer.service', () => ({
  __esModule: true,
  default: {
    getRecommendationsForCandidate: jest.fn(),
    getJobsForCareerRole: jest.fn(),
  },
}));

describe('RBAC & Record-Level Ownership Enforcement', () => {
  let mockRes: any;

  beforeEach(() => {
    jest.clearAllMocks();
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
  });

  describe('requireRole middleware', () => {
    it('should reject unauthenticated requests with 401', () => {
      const next = jest.fn();
      requireRole('ADMIN')({} as any, mockRes, next);
      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(next).not.toHaveBeenCalled();
    });

    it.each(['CANDIDATE', 'HR', 'RECRUITER', 'INTERVIEWER'])(
      'should block %s from ADMIN-only endpoints with 403',
      (role) => {
        const next = jest.fn();
        requireRole('ADMIN')({ user: { id: 'u1', role } } as any, mockRes, next);
        expect(mockRes.status).toHaveBeenCalledWith(403);
        expect(next).not.toHaveBeenCalled();
      }
    );

    it('should block CANDIDATE from HR/RECRUITER endpoints with 403', () => {
      const next = jest.fn();
      requireRole('HR', 'RECRUITER', 'ADMIN')(
        { user: { id: 'u1', role: 'CANDIDATE' } } as any,
        mockRes,
        next
      );
      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(next).not.toHaveBeenCalled();
    });

    it('should permit ADMIN on ADMIN-only endpoints', () => {
      const next = jest.fn();
      requireRole('ADMIN')({ user: { id: 'a1', role: 'ADMIN' } } as any, mockRes, next);
      expect(next).toHaveBeenCalled();
    });
  });

  describe('CandidateController isolation', () => {
    const controller = new CandidateController();

    it('should block CANDIDATE from listing all candidates (403)', async () => {
      await controller.getCandidates(
        { user: { id: 'u-cand', role: 'CANDIDATE', candidateId: 'c1' }, query: {} } as any,
        mockRes
      );
      expect(mockRes.status).toHaveBeenCalledWith(403);
    });

    it('should block CANDIDATE from accessing another candidate record (403)', async () => {
      await controller.getCandidateById(
        {
          user: { id: 'u-cand', role: 'CANDIDATE', candidateId: 'c1' },
          params: { id: 'c2' },
        } as any,
        mockRes
      );
      expect(mockRes.status).toHaveBeenCalledWith(403);
    });

    it('should block INTERVIEWER from viewing unassigned candidate details (403)', async () => {
      (isInterviewerAssignedToCandidate as jest.Mock).mockResolvedValueOnce(false);
      await controller.getCandidateById(
        {
          user: { id: 'int-1', role: 'INTERVIEWER' },
          params: { id: 'cand-unassigned' },
        } as any,
        mockRes
      );
      expect(mockRes.status).toHaveBeenCalledWith(403);
    });

    it('should scope getMyCareerExplorer strictly to req.user.candidateId', async () => {
      (careerExplorerService.getRecommendationsForCandidate as jest.Mock).mockResolvedValueOnce({
        hasSavedSkills: true,
        roles: [],
      });

      await controller.getMyCareerExplorer(
        {
          user: { id: 'u-cand', role: 'CANDIDATE', candidateId: 'cand-own-1', email: 'own@example.com' },
          query: { employmentType: 'INTERNSHIP', limit: '3' },
        } as any,
        mockRes
      );

      expect(careerExplorerService.getRecommendationsForCandidate).toHaveBeenCalledWith(
        'cand-own-1',
        { employmentType: 'INTERNSHIP', includeJobs: true, limit: 3 }
      );
      expect(mockRes.status).toHaveBeenCalledWith(200);
    });

    it('should scope getMyCareerRoleJobs strictly to req.user.candidateId', async () => {
      (careerExplorerService.getJobsForCareerRole as jest.Mock).mockResolvedValueOnce({
        roleId: 'full-stack-engineer',
        jobs: [],
      });

      await controller.getMyCareerRoleJobs(
        {
          user: { id: 'u-cand', role: 'CANDIDATE', candidateId: 'cand-own-1', email: 'own@example.com' },
          params: { roleId: 'full-stack-engineer' },
          query: { employmentType: 'FULL_TIME', workMode: 'REMOTE', page: '2', limit: '6' },
        } as any,
        mockRes
      );

      expect(careerExplorerService.getJobsForCareerRole).toHaveBeenCalledWith(
        'cand-own-1',
        'full-stack-engineer',
        expect.objectContaining({
          employmentType: 'FULL_TIME',
          workMode: 'REMOTE',
          page: 2,
          limit: 6,
        })
      );
      expect(mockRes.status).toHaveBeenCalledWith(200);
    });
  });

  describe('InterviewController isolation', () => {
    const controller = new InterviewController();

    it('should block INTERVIEWER from submitting feedback on another interviewer session (403)', async () => {
      (interviewService.getInterviewById as jest.Mock).mockResolvedValueOnce({
        id: 'i-1',
        interviewerId: 'other-interviewer',
        candidateId: 'c-1',
      });

      await controller.submitFeedback(
        {
          user: { id: 'int-1', role: 'INTERVIEWER' },
          params: { id: 'i-1' },
          body: { feedbackScore: 8, feedbackNotes: 'Good technical depth.' },
        } as any,
        mockRes
      );

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(interviewService.submitFeedback).not.toHaveBeenCalled();
    });

    it('should force INTERVIEWER filter on getInterviews to req.user.id', async () => {
      (interviewService.getInterviews as jest.Mock).mockResolvedValueOnce({
        interviews: [],
        pagination: { page: 1, limit: 10, total: 0, pages: 0 },
      });

      await controller.getInterviews(
        {
          user: { id: 'int-actual', role: 'INTERVIEWER' },
          query: { interviewerId: 'someone-else' },
        } as any,
        mockRes
      );

      expect(interviewService.getInterviews).toHaveBeenCalledWith(
        expect.objectContaining({ interviewerId: 'int-actual' })
      );
      expect(mockRes.status).toHaveBeenCalledWith(200);
    });

    it('should block HR, RECRUITER, HIRING_MANAGER, and ADMIN from submitting interview evaluations (403)', async () => {
      for (const nonInterviewerRole of ['HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN']) {
        jest.clearAllMocks();
        await controller.submitFeedback(
          {
            user: { id: 'staff-1', role: nonInterviewerRole },
            params: { id: 'i-1' },
            body: { feedbackScore: 9, feedbackNotes: 'Looks great from HR side.' },
          } as any,
          mockRes
        );

        expect(mockRes.status).toHaveBeenCalledWith(403);
        expect(interviewService.submitFeedback).not.toHaveBeenCalled();
      }
    });
  });

  describe('ScreeningController isolation for INTERVIEWER', () => {
    const controller = new ScreeningController();

    it('should return empty screenings array when INTERVIEWER has no assigned candidates', async () => {
      (getAssignedCandidateIdsForInterviewer as jest.Mock).mockResolvedValueOnce([]);

      await controller.getAllScreenings(
        { user: { id: 'int-1', role: 'INTERVIEWER' } } as any,
        mockRes
      );

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({ success: true, data: [] });
      expect(screeningService.getAllScreenings).not.toHaveBeenCalled();
    });

    it('should scope getAllScreenings to assigned candidates for INTERVIEWER', async () => {
      (getAssignedCandidateIdsForInterviewer as jest.Mock).mockResolvedValueOnce(['c-1', 'c-2']);
      (screeningService.getAllScreenings as jest.Mock).mockResolvedValueOnce([{ id: 'scr-1' }]);

      await controller.getAllScreenings(
        { user: { id: 'int-1', role: 'INTERVIEWER' } } as any,
        mockRes
      );

      expect(screeningService.getAllScreenings).toHaveBeenCalledWith(['c-1', 'c-2']);
      expect(mockRes.status).toHaveBeenCalledWith(200);
    });

    it('should allow INTERVIEWER to screen an assigned candidate and block unassigned ones', async () => {
      (isInterviewerAssignedToCandidate as jest.Mock).mockResolvedValueOnce(false);
      await controller.screenCandidate(
        {
          user: { id: 'int-1', role: 'INTERVIEWER' },
          body: { candidateId: 'cand-unassigned', jobId: 'job-1' },
        } as any,
        mockRes
      );
      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(screeningService.screenCandidate).not.toHaveBeenCalled();

      jest.clearAllMocks();
      (isInterviewerAssignedToCandidate as jest.Mock).mockResolvedValueOnce(true);
      (screeningService.screenCandidate as jest.Mock).mockResolvedValueOnce({ id: 'scr-ok' });

      await controller.screenCandidate(
        {
          user: { id: 'int-1', role: 'INTERVIEWER' },
          body: { candidateId: 'cand-assigned', jobId: 'job-1' },
        } as any,
        mockRes
      );
      expect(screeningService.screenCandidate).toHaveBeenCalledWith({
        candidateId: 'cand-assigned',
        jobId: 'job-1',
      });
      expect(mockRes.status).toHaveBeenCalledWith(200);
    });

    it('should block INTERVIEWER from comparing unassigned candidates (403)', async () => {
      (getAssignedCandidateIdsForInterviewer as jest.Mock).mockResolvedValueOnce(['c-1']);

      await controller.compareCandidates(
        {
          user: { id: 'int-1', role: 'INTERVIEWER' },
          body: { jobId: 'job-1', candidateIds: ['c-1', 'c-unassigned'] },
        } as any,
        mockRes
      );

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(screeningService.compareCandidates).not.toHaveBeenCalled();
    });
  });
});

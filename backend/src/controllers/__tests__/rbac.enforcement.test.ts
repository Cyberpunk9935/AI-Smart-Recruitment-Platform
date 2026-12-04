import { requireRole } from '@middleware/authorization';
import { CandidateController } from '@controllers/candidate.controller';
import { InterviewController } from '@controllers/interview.controller';
import interviewService from '@services/interview.service';
import { isInterviewerAssignedToCandidate } from '../../utils/accessControl';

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
  });
});

import { JobController } from '../job.controller';
import { NotificationController } from '../notification.controller';
import { AuthController } from '../auth.controller';
import { InterviewController } from '../interview.controller';
import { OfferController } from '../offer.controller';
import jobService from '@services/job.service';
import notificationService from '@services/notification.service';
import authService from '@services/auth.service';
import interviewService from '@services/interview.service';
import offerService from '@services/offer.service';
import { AUTH_COOKIE_NAME } from '@middleware/auth';

jest.mock('@services/job.service', () => ({
  __esModule: true,
  default: {
    createJob: jest.fn(),
    updateJob: jest.fn(),
    updateJobStatus: jest.fn(),
    getJobs: jest.fn(),
    getJobById: jest.fn(),
    deleteJob: jest.fn(),
    searchJobs: jest.fn(),
  },
}));

jest.mock('@services/notification.service', () => ({
  __esModule: true,
  default: {
    getNotificationsForUser: jest.fn(),
    markAsRead: jest.fn(),
    markAllAsRead: jest.fn(),
  },
}));

jest.mock('@services/auth.service', () => ({
  __esModule: true,
  default: {
    register: jest.fn(),
    login: jest.fn(),
    getCurrentUser: jest.fn(),
    updateProfile: jest.fn(),
    changePassword: jest.fn(),
    requestPasswordReset: jest.fn(),
    validateResetToken: jest.fn(),
    resetPassword: jest.fn(),
  },
}));

jest.mock('@services/interview.service', () => ({
  __esModule: true,
  default: {
    getAvailableInterviewers: jest.fn(),
    scheduleInterview: jest.fn(),
    getInterviews: jest.fn(),
    getInterviewById: jest.fn(),
    updateInterview: jest.fn(),
    submitFeedback: jest.fn(),
    deleteInterview: jest.fn(),
    generateInterviewPlaybook: jest.fn(),
  },
}));

jest.mock('@services/offer.service', () => ({
  __esModule: true,
  default: {
    calculateCompensationBenchmark: jest.fn(),
    generateOfferLetter: jest.fn(),
    extendOffer: jest.fn(),
    analyzeAcceptanceRisk: jest.fn(),
    getOfferByToken: jest.fn(),
    processOfferResponse: jest.fn(),
  },
}));

function createMockRes() {
  const res: any = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
    cookie: jest.fn().mockReturnThis(),
    clearCookie: jest.fn().mockReturnThis(),
  };
  return res;
}

describe('Workflow Regression Tests (Phase 1-3)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('JobController validation & currency', () => {
    const controller = new JobController();

    it('rejects job creation when salary_max < salary_min with field details', async () => {
      const req: any = {
        userId: 'rec-1',
        body: {
          title: 'Backend Engineer',
          description: 'Build distributed APIs and data pipelines.',
          department: 'Engineering',
          level: 'MID',
          salary_min: 150000,
          salary_max: 100000,
          currency: 'USD',
        },
      };
      const res = createMockRes();

      await controller.createJob(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          details: expect.arrayContaining([
            expect.objectContaining({ path: ['salary_max'] }),
          ]),
        })
      );
      expect(jobService.createJob).not.toHaveBeenCalled();
    });

    it('rejects unsupported salary currency codes', async () => {
      const req: any = {
        userId: 'rec-1',
        body: {
          title: 'Backend Engineer',
          description: 'Build distributed APIs and data pipelines.',
          department: 'Engineering',
          level: 'MID',
          currency: 'INVALID',
        },
      };
      const res = createMockRes();

      await controller.createJob(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(jobService.createJob).not.toHaveBeenCalled();
    });

    it('passes valid currency and draft status cleanly to JobService', async () => {
      (jobService.createJob as jest.Mock).mockResolvedValueOnce({
        id: 'job-1',
        title: 'Product Designer',
        currency: 'INR',
        status: 'DRAFT',
      });

      const req: any = {
        userId: 'rec-1',
        body: {
          title: 'Product Designer',
          description: 'Design intuitive enterprise hiring workflows.',
          department: 'Design',
          level: 'SENIOR',
          salary_min: 1800000,
          salary_max: 2400000,
          currency: 'inr',
          status: 'DRAFT',
        },
      };
      const res = createMockRes();

      await controller.createJob(req, res);

      expect(jobService.createJob).toHaveBeenCalledWith(
        expect.objectContaining({
          currency: 'INR',
          status: 'DRAFT',
          salary_min: 1800000,
          salary_max: 2400000,
        }),
        'rec-1'
      );
      expect(res.status).toHaveBeenCalledWith(201);
    });
  });

  describe('NotificationController', () => {
    const controller = new NotificationController();

    it('lists notifications and unreadCount for authenticated user', async () => {
      (notificationService.getNotificationsForUser as jest.Mock).mockResolvedValueOnce({
        notifications: [{ id: 'n1', title: 'New Application', isRead: false }],
        unreadCount: 1,
      });

      const req: any = { userId: 'u-1', query: {} };
      const res = createMockRes();

      await controller.list(req, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: {
          notifications: [{ id: 'n1', title: 'New Application', isRead: false }],
          unreadCount: 1,
        },
      });
    });

    it('returns 404 when marking another user or missing notification read', async () => {
      (notificationService.markAsRead as jest.Mock).mockRejectedValueOnce(
        new Error('Notification not found')
      );

      const req: any = { userId: 'u-1', params: { id: 'missing' } };
      const res = createMockRes();

      await controller.markAsRead(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
    });
  });

  describe('AuthController profile, password & Candidate-only enforcement', () => {
    const controller = new AuthController();

    it('blocks direct non-CANDIDATE role in public register payload', async () => {
      const req: any = {
        body: {
          email: 'staff@example.com',
          password: 'StrongPassword123!',
          firstName: 'Test',
          lastName: 'User',
          role: 'RECRUITER',
        },
      };
      const res = createMockRes();

      await controller.register(req, res);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(authService.register).not.toHaveBeenCalled();
    });

    it('sets refreshed auth cookie when changing password', async () => {
      (authService.changePassword as jest.Mock).mockResolvedValueOnce({
        message: 'Password updated successfully.',
        token: 'new-jwt-token',
      });

      const req: any = {
        userId: 'u-1',
        body: {
          currentPassword: 'OldPassword123!',
          newPassword: 'NewStrongPassword123!',
        },
      };
      const res = createMockRes();

      await controller.changePassword(req, res);

      expect(res.cookie).toHaveBeenCalledWith(
        AUTH_COOKIE_NAME,
        'new-jwt-token',
        expect.objectContaining({ httpOnly: true })
      );
      expect(res.status).toHaveBeenCalledWith(200);
    });
  });

  describe('InterviewController interviewer assignment', () => {
    const controller = new InterviewController();

    it('returns available interviewer accounts from getAvailableInterviewers', async () => {
      (interviewService.getAvailableInterviewers as jest.Mock).mockResolvedValueOnce([
        { id: 'int-1', firstName: 'Maya', lastName: 'Patel', email: 'maya@corp.com', role: 'INTERVIEWER' },
      ]);

      const res = createMockRes();
      await controller.getAvailableInterviewers({ userId: 'rec-1' } as any, res);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        data: [
          { id: 'int-1', firstName: 'Maya', lastName: 'Patel', email: 'maya@corp.com', role: 'INTERVIEWER' },
        ],
      });
    });

    it('passes explicit selected interviewerId when scheduling an interview', async () => {
      (interviewService.scheduleInterview as jest.Mock).mockResolvedValueOnce({
        id: 'iv-1',
        interviewerId: 'int-1',
      });

      const req: any = {
        user: { id: 'rec-1', role: 'RECRUITER' },
        body: {
          applicationId: 'app-1',
          interviewerId: 'int-1',
          type: 'TECHNICAL',
          scheduledDate: '2026-12-05T10:00:00.000Z',
          duration: 45,
        },
      };
      const res = createMockRes();

      await controller.scheduleInterview(req, res);

      expect(interviewService.scheduleInterview).toHaveBeenCalledWith(
        expect.objectContaining({
          applicationId: 'app-1',
          interviewerId: 'int-1',
        })
      );
      expect(res.status).toHaveBeenCalledWith(201);
    });
  });

  describe('OfferController recruiter direct offer flow', () => {
    const controller = new OfferController();

    it('extends an offer using candidateId and jobId when applicationId is omitted', async () => {
      (offerService.extendOffer as jest.Mock).mockResolvedValueOnce({
        success: true,
        application: { id: 'app-created', status: 'OFFERED' },
      });

      const req: any = {
        user: { id: 'rec-1', role: 'RECRUITER' },
        body: {
          candidateId: 'cand-1',
          jobId: 'job-1',
          offerDetails: { compensation: { baseSalary: 120000, currency: 'USD' } },
        },
      };
      const res = createMockRes();

      await controller.extendOffer(req, res);

      expect(offerService.extendOffer).toHaveBeenCalledWith(
        expect.objectContaining({
          candidateId: 'cand-1',
          jobId: 'job-1',
        })
      );
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('rejects extendOffer when neither applicationId nor candidateId+jobId is provided', async () => {
      const req: any = {
        user: { id: 'rec-1', role: 'RECRUITER' },
        body: {
          offerDetails: { compensation: { baseSalary: 120000 } },
        },
      };
      const res = createMockRes();

      await controller.extendOffer(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(offerService.extendOffer).not.toHaveBeenCalled();
    });
  });
});

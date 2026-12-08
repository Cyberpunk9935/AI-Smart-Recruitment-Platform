import { InterviewService } from '../interview.service';
import { PrismaClient } from '@prisma/client';

jest.mock('@prisma/client', () => {
  const mPrisma = {
    application: { findUnique: jest.fn(), findFirst: jest.fn(), create: jest.fn(), update: jest.fn() },
    candidate: { findUnique: jest.fn(), update: jest.fn() },
    user: { findFirst: jest.fn(), findUnique: jest.fn() },
    skillAssessment: { findMany: jest.fn(), findUnique: jest.fn() },
    interview: { create: jest.fn() },
  };
  return { PrismaClient: jest.fn(() => mPrisma) };
});

jest.mock('../email.service', () => ({
  __esModule: true,
  default: { sendInterviewInvitation: jest.fn().mockResolvedValue({ success: true }) },
}));

jest.mock('../notification.service', () => ({
  __esModule: true,
  default: { createNotification: jest.fn().mockResolvedValue({}) },
}));

describe('InterviewService Pre-Interview Skill Assessment Gate', () => {
  const service = new InterviewService();
  const mockPrisma = (new PrismaClient() as any);

  beforeEach(() => {
    jest.clearAllMocks();
    mockPrisma.application.findUnique.mockResolvedValue({
      id: 'app-1',
      candidateId: 'cand-1',
      jobId: 'job-1',
    });
    mockPrisma.candidate.findUnique.mockResolvedValue({
      id: 'cand-1',
      firstName: 'Maya',
      lastName: 'Lin',
      email: 'maya@example.com',
    });
    mockPrisma.user.findFirst.mockResolvedValue(null);
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'int-1',
      firstName: 'Owen',
      lastName: 'Grant',
      email: 'owen@corp.com',
      role: 'INTERVIEWER',
      isActive: true,
    });
    mockPrisma.application.update.mockResolvedValue({ id: 'app-1', status: 'INTERVIEWING' });
    mockPrisma.candidate.update.mockResolvedValue({ id: 'cand-1', status: 'INTERVIEWED' });
  });

  it('blocks scheduling an interview if candidate has not completed any Pre-Interview Skill Assessment', async () => {
    mockPrisma.skillAssessment.findMany.mockResolvedValue([]);

    await expect(
      service.scheduleInterview({
        applicationId: 'app-1',
        interviewerId: 'int-1',
        scheduledDate: '2026-12-10T14:00:00.000Z',
      })
    ).rejects.toThrow(/not completed a Pre-Interview Skill Assessment/i);
    expect(mockPrisma.interview.create).not.toHaveBeenCalled();
  });

  it('blocks scheduling an interview if candidate scored below 60% on Pre-Interview Assessment', async () => {
    mockPrisma.skillAssessment.findMany.mockResolvedValue([
      { id: 'sa-1', jobId: 'job-1', status: 'COMPLETED', scorePercentage: 45 },
    ]);

    await expect(
      service.scheduleInterview({
        applicationId: 'app-1',
        interviewerId: 'int-1',
        scheduledDate: '2026-12-10T14:00:00.000Z',
      })
    ).rejects.toThrow(/minimum 60% required/i);
    expect(mockPrisma.interview.create).not.toHaveBeenCalled();
  });

  it('permits scheduling an interview when candidate completed Pre-Interview Assessment with >= 60%', async () => {
    mockPrisma.skillAssessment.findMany.mockResolvedValue([
      { id: 'sa-1', jobId: 'job-1', status: 'COMPLETED', scorePercentage: 80 },
    ]);
    mockPrisma.interview.create.mockResolvedValue({
      id: 'iv-99',
      candidateId: 'cand-1',
      applicationId: 'app-1',
      interviewerId: 'int-1',
      type: 'PHONE_SCREEN',
      scheduledDate: new Date('2026-12-10T14:00:00.000Z'),
      duration: 45,
      status: 'SCHEDULED',
      candidate: { firstName: 'Maya', lastName: 'Lin', email: 'maya@example.com' },
      interviewer: { id: 'int-1', firstName: 'Owen', lastName: 'Grant', email: 'owen@corp.com', role: 'INTERVIEWER' },
      application: { job: { id: 'job-1', title: 'Backend Engineer', department: 'Engineering', level: 'MID' } },
    });

    const created = await service.scheduleInterview({
      applicationId: 'app-1',
      interviewerId: 'int-1',
      scheduledDate: '2026-12-10T14:00:00.000Z',
    });

    expect(created.id).toBe('iv-99');
    expect(mockPrisma.interview.create).toHaveBeenCalledTimes(1);
  });

  it('locks candidate and job role when scheduling directly from an eligible assessmentId', async () => {
    mockPrisma.skillAssessment.findUnique.mockResolvedValue({
      id: 'sa-eligible-1',
      candidateId: 'cand-1',
      jobId: 'job-1',
      status: 'COMPLETED',
      scorePercentage: 85,
    });
    mockPrisma.skillAssessment.findMany.mockResolvedValue([
      { id: 'sa-eligible-1', jobId: 'job-1', status: 'COMPLETED', scorePercentage: 85 },
    ]);
    mockPrisma.application.findUnique.mockResolvedValue({
      id: 'app-different-job',
      candidateId: 'cand-1',
      jobId: 'job-different',
    });

    await expect(
      service.scheduleInterview({
        assessmentId: 'sa-eligible-1',
        applicationId: 'app-different-job',
        interviewerId: 'int-1',
        scheduledDate: '2026-12-10T14:00:00.000Z',
      })
    ).rejects.toThrow(/Cannot change the target job role/i);
  });

  it('permits scheduling via assessmentId (>= 60%) even if candidate has a separate < 60% assessment', async () => {
    mockPrisma.skillAssessment.findUnique.mockResolvedValue({
      id: 'sa-eligible-63',
      candidateId: 'cand-1',
      jobId: 'job-1',
      applicationId: 'app-1',
      status: 'COMPLETED',
      scorePercentage: 63,
    });
    mockPrisma.skillAssessment.findMany.mockResolvedValue([
      { id: 'sa-low-20', jobId: 'job-1', status: 'COMPLETED', scorePercentage: 20 },
      { id: 'sa-eligible-63', jobId: 'job-1', status: 'COMPLETED', scorePercentage: 63 },
    ]);
    mockPrisma.interview.create.mockResolvedValue({
      id: 'iv-100',
      candidateId: 'cand-1',
      applicationId: 'app-1',
      interviewerId: 'int-1',
      type: 'TECHNICAL',
      scheduledDate: new Date('2026-12-10T14:00:00.000Z'),
      duration: 45,
      status: 'SCHEDULED',
      candidate: { firstName: 'Maya', lastName: 'Lin', email: 'maya@example.com' },
      interviewer: { id: 'int-1', firstName: 'Owen', lastName: 'Grant', email: 'owen@corp.com', role: 'INTERVIEWER' },
      application: { job: { id: 'job-1', title: 'Backend Engineer', department: 'Engineering', level: 'MID' } },
    });

    const created = await service.scheduleInterview({
      assessmentId: 'sa-eligible-63',
      interviewerId: 'int-1',
      type: 'TECHNICAL',
      scheduledDate: '2026-12-10T14:00:00.000Z',
    });

    expect(created.id).toBe('iv-100');
    expect(mockPrisma.interview.create).toHaveBeenCalledTimes(1);
  });

  it('permits scheduling via applicationId when an eligible >= 60% assessment exists alongside a < 60% one', async () => {
    mockPrisma.skillAssessment.findMany.mockResolvedValue([
      { id: 'sa-low-20', jobId: 'job-1', status: 'COMPLETED', scorePercentage: 20 },
      { id: 'sa-eligible-63', jobId: 'job-1', status: 'COMPLETED', scorePercentage: 63 },
    ]);
    mockPrisma.interview.create.mockResolvedValue({
      id: 'iv-101',
      candidateId: 'cand-1',
      applicationId: 'app-1',
      interviewerId: 'int-1',
      type: 'PHONE_SCREEN',
      scheduledDate: new Date('2026-12-10T14:00:00.000Z'),
      duration: 45,
      status: 'SCHEDULED',
      candidate: { firstName: 'Maya', lastName: 'Lin', email: 'maya@example.com' },
      interviewer: { id: 'int-1', firstName: 'Owen', lastName: 'Grant', email: 'owen@corp.com', role: 'INTERVIEWER' },
      application: { job: { id: 'job-1', title: 'Backend Engineer', department: 'Engineering', level: 'MID' } },
    });

    const created = await service.scheduleInterview({
      applicationId: 'app-1',
      interviewerId: 'int-1',
      scheduledDate: '2026-12-10T14:00:00.000Z',
    });

    expect(created.id).toBe('iv-101');
    expect(mockPrisma.interview.create).toHaveBeenCalledTimes(1);
  });
});

import { AssessmentService } from '../assessment.service';
import prisma from '@config/prisma';
import emailService from '@services/email.service';
import notificationService from '@services/notification.service';
import auditService from '@services/audit.service';

jest.mock('@config/prisma', () => ({
  __esModule: true,
  default: {
    candidate: { findUnique: jest.fn() },
    job: { findUnique: jest.fn() },
    skillAssessment: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
  },
}));

jest.mock('@services/email.service', () => ({
  __esModule: true,
  default: {
    sendEmail: jest.fn().mockResolvedValue({ success: true, status: 'DELIVERED' }),
  },
}));

jest.mock('@services/notification.service', () => ({
  __esModule: true,
  default: {
    createNotification: jest.fn().mockResolvedValue({}),
    notifyRoles: jest.fn().mockResolvedValue([]),
  },
}));

jest.mock('@services/audit.service', () => ({
  __esModule: true,
  default: {
    log: jest.fn().mockResolvedValue(undefined),
  },
}));

describe('AssessmentService (Pre-Interview Skill Challenges)', () => {
  const service = new AssessmentService();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('selects skill-calibrated questions prioritizing job required skills', () => {
    const questions = service.buildQuestionsForJob(
      {
        title: 'Senior Python & PostgreSQL Engineer',
        skills: JSON.stringify(['Python', 'PostgreSQL', 'Docker']),
        level: 'SENIOR',
      },
      4
    );

    expect(questions).toHaveLength(4);
    const skills = questions.map((q) => q.skill);
    expect(skills).toEqual(expect.arrayContaining(['Python', 'PostgreSQL', 'Docker']));
  });

  it('assigns an assessment with hashed token, sends email, and notifies linked candidate', async () => {
    (prisma.candidate.findUnique as jest.Mock).mockResolvedValue({
      id: 'cand-1',
      firstName: 'Alex',
      lastName: 'Rivera',
      email: 'alex@example.com',
      linkedUser: { id: 'user-cand-1' },
    });
    (prisma.job.findUnique as jest.Mock).mockResolvedValue({
      id: 'job-1',
      title: 'Backend Engineer',
      department: 'Engineering',
      level: 'MID',
      skills: JSON.stringify(['Node.js', 'TypeScript', 'PostgreSQL']),
    });
    (prisma.skillAssessment.create as jest.Mock).mockImplementation(async ({ data }: any) => ({
      id: 'assess-1',
      ...data,
      candidate: { id: 'cand-1', firstName: 'Alex', lastName: 'Rivera', email: 'alex@example.com' },
      job: { id: 'job-1', title: 'Backend Engineer', department: 'Engineering' },
    }));

    const res = await service.assignAssessment({
      candidateId: 'cand-1',
      jobId: 'job-1',
      questionCount: 4,
      durationMinutes: 20,
      invitedBy: 'recruiter@company.com',
    });

    expect(res.token).toMatch(/^ASSESS-[A-F0-9]{24}$/);
    expect(res.assessmentUrl).toContain(`/assessment/${res.token}`);
    expect((res.assessment as any).tokenHash).toBeUndefined();
    expect((res.assessment as any).questionsJson).toBeUndefined();
    expect(emailService.sendEmail).toHaveBeenCalledTimes(1);
    expect(notificationService.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'user-cand-1' })
    );
    expect(auditService.log).toHaveBeenCalledWith(
      expect.objectContaining({ event: 'SKILL_ASSESSMENT_ASSIGNED' })
    );
  });

  it('strips answer keys during active portal session and grades accurately on submit', async () => {
    const sampleQuestions = service.buildQuestionsForJob(
      { title: 'Frontend Developer', skills: JSON.stringify(['React', 'TypeScript']), level: 'MID' },
      3
    );

    (prisma.skillAssessment.findUnique as jest.Mock).mockResolvedValue({
      id: 'assess-2',
      title: 'Frontend Technical Challenge',
      difficulty: 'MID',
      durationMinutes: 25,
      totalQuestions: 3,
      status: 'PENDING',
      expiresAt: new Date(Date.now() + 86400000),
      questionsJson: JSON.stringify(sampleQuestions),
      candidate: { id: 'cand-1', firstName: 'Alex', lastName: 'Rivera', email: 'alex@example.com' },
      job: { id: 'job-1', title: 'Frontend Developer', department: 'Engineering', level: 'MID' },
    });
    (prisma.skillAssessment.update as jest.Mock).mockImplementation(async ({ data }: any) => ({
      id: 'assess-2',
      title: 'Frontend Technical Challenge',
      difficulty: 'MID',
      durationMinutes: 25,
      totalQuestions: 3,
      expiresAt: new Date(Date.now() + 86400000),
      questionsJson: JSON.stringify(sampleQuestions),
      candidate: { id: 'cand-1', firstName: 'Alex', lastName: 'Rivera', email: 'alex@example.com' },
      job: { id: 'job-1', title: 'Frontend Developer', department: 'Engineering', level: 'MID' },
      ...data,
    }));

    const session = await service.getPortalSession('ASSESS-SAMPLETOKEN123456');
    expect(session.status).toBe('IN_PROGRESS');
    expect(session.questions[0].correctIndex).toBeUndefined();

    // Answer 2 of 3 correctly
    const answers: Record<string, number> = {
      [sampleQuestions[0].id]: sampleQuestions[0].correctIndex,
      [sampleQuestions[1].id]: sampleQuestions[1].correctIndex,
      [sampleQuestions[2].id]: (sampleQuestions[2].correctIndex + 1) % sampleQuestions[2].options.length,
    };

    (prisma.skillAssessment.findUnique as jest.Mock).mockResolvedValue({
      id: 'assess-2',
      title: 'Frontend Technical Challenge',
      status: 'IN_PROGRESS',
      expiresAt: new Date(Date.now() + 86400000),
      questionsJson: JSON.stringify(sampleQuestions),
      candidate: { id: 'cand-1', firstName: 'Alex', lastName: 'Rivera', email: 'alex@example.com' },
      job: { id: 'job-1', title: 'Frontend Developer', department: 'Engineering' },
    });

    const submission = await service.submitPortalAssessment('ASSESS-SAMPLETOKEN123456', answers);
    expect(submission.correctCount).toBe(2);
    expect(submission.totalQuestions).toBe(3);
    expect(submission.scorePercentage).toBe(67);
    expect(notificationService.notifyRoles).toHaveBeenCalledTimes(1);
  });
});

import { PublicController } from '../public.controller';
import prisma from '@config/prisma';
import screeningService from '@services/screening.service';
import emailService from '@services/email.service';
import notificationService from '@services/notification.service';
import auditService from '@services/audit.service';

jest.mock('@config/prisma', () => ({
  __esModule: true,
  default: {
    job: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    candidate: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    application: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  },
}));

jest.mock('@services/screening.service', () => ({
  __esModule: true,
  default: {
    screenCandidate: jest.fn().mockResolvedValue({ matchPercentage: 84 }),
  },
}));

jest.mock('@services/email.service', () => ({
  __esModule: true,
  default: {
    renderTemplate: jest.fn().mockReturnValue({
      subject: 'Application Received',
      html: '<p>Thanks</p>',
      text: 'Thanks',
    }),
    sendEmail: jest.fn().mockResolvedValue({ success: true, status: 'DELIVERED' }),
  },
}));

jest.mock('@services/notification.service', () => ({
  __esModule: true,
  default: {
    notifyRoles: jest.fn().mockResolvedValue([]),
  },
}));

jest.mock('@services/audit.service', () => ({
  __esModule: true,
  default: {
    log: jest.fn().mockResolvedValue(undefined),
  },
}));

function mockRes() {
  const res: any = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('PublicController (/careers API)', () => {
  const controller = new PublicController();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('lists OPEN jobs with search filtering', async () => {
    (prisma.job.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'j1',
        title: 'Senior React Engineer',
        company: 'RecruitAI',
        department: 'Engineering',
        location: 'Remote',
        workMode: 'REMOTE',
        level: 'SENIOR',
        skills: JSON.stringify(['React', 'TypeScript']),
        requirements: JSON.stringify(['5+ years React']),
        preferredSkills: JSON.stringify(['Next.js']),
        postedDate: new Date(),
        _count: { applications: 4 },
      },
      {
        id: 'j2',
        title: 'Product Designer',
        company: 'RecruitAI',
        department: 'Design',
        location: 'New York, NY',
        workMode: 'HYBRID',
        level: 'MID',
        skills: JSON.stringify(['Figma']),
        requirements: null,
        preferredSkills: null,
        postedDate: new Date(),
        _count: { applications: 2 },
      },
    ]);

    const req: any = { query: { search: 'react' } };
    const res = mockRes();

    await controller.listOpenJobs(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    const payload = res.json.mock.calls[0][0];
    expect(payload.data.jobs).toHaveLength(1);
    expect(payload.data.jobs[0].title).toBe('Senior React Engineer');
  });

  it('creates candidate and application on public Quick Apply and dispatches notifications', async () => {
    (prisma.job.findFirst as jest.Mock).mockResolvedValue({
      id: 'j1',
      title: 'Senior React Engineer',
      department: 'Engineering',
      level: 'SENIOR',
      company: 'RecruitAI',
      status: 'OPEN',
      createdBy: 'recruiter-1',
    });
    (prisma.candidate.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.candidate.create as jest.Mock).mockResolvedValue({
      id: 'cand-new',
      firstName: 'Taylor',
      lastName: 'Reed',
      email: 'taylor@example.com',
    });
    (prisma.application.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.application.create as jest.Mock).mockResolvedValue({
      id: 'app-new',
      candidateId: 'cand-new',
      jobId: 'j1',
      status: 'APPLIED',
    });

    const req: any = {
      params: { id: 'j1' },
      body: {
        firstName: 'Taylor',
        lastName: 'Reed',
        email: 'Taylor@Example.com',
        experience: '5',
        skills: 'React, TypeScript, GraphQL',
      },
    };
    const res = mockRes();

    await controller.applyToOpenJob(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    const payload = res.json.mock.calls[0][0];
    expect(payload.data.aiMatchScore).toBe(84);
    expect(screeningService.screenCandidate).toHaveBeenCalledTimes(1);
    expect(emailService.sendEmail).toHaveBeenCalledTimes(1);
    expect(notificationService.notifyRoles).toHaveBeenCalledTimes(1);
    expect(auditService.log).toHaveBeenCalledWith(
      expect.objectContaining({ event: 'PUBLIC_CAREERS_APPLICATION' })
    );
  });
});

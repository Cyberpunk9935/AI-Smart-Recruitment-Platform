import { AssessmentService, calculateSkillBadgeTier } from '../assessment.service';
import prisma from '@config/prisma';
import emailService from '@services/email.service';
import notificationService from '@services/notification.service';
import auditService from '@services/audit.service';

jest.mock('@config/prisma', () => ({
  __esModule: true,
  default: {
    candidate: { findUnique: jest.fn(), update: jest.fn() },
    job: { findUnique: jest.fn(), findFirst: jest.fn() },
    skillAssessment: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
    skillTestSession: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
    },
    skillUpdateRequest: {
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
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

  it('maps skill test scores accurately to Quality Tiers A, B, C, and D', () => {
    expect(calculateSkillBadgeTier(95)).toBe('TIER_A');
    expect(calculateSkillBadgeTier(85)).toBe('TIER_A');
    expect(calculateSkillBadgeTier(76)).toBe('TIER_B');
    expect(calculateSkillBadgeTier(55)).toBe('TIER_C');
    expect(calculateSkillBadgeTier(32)).toBe('TIER_D');
  });

  it('generates 15-20 varied 60-min MCQs, locks skills, and enforces Admin approval before retakes', async () => {
    (prisma.candidate.findUnique as jest.Mock).mockResolvedValue({
      id: 'cand-self-1',
      skills: JSON.stringify(['TypeScript', 'React', 'SQL']),
      skillsLocked: false,
      skillTestCompleted: false,
      canRetakeSkillTest: false,
      linkedUser: { id: 'user-self-1' },
    });
    (prisma.candidate.update as jest.Mock).mockResolvedValue({ id: 'cand-self-1' });

    let savedQuestions: any[] = [];
    ((prisma as any).skillTestSession.create as jest.Mock).mockImplementation(async ({ data }: any) => {
      savedQuestions = JSON.parse(data.questionsJson);
      return { id: 'session-self-1', ...data };
    });

    const started = await service.startSelfSkillTest({
      candidateId: 'cand-self-1',
      userEmail: 'cand@example.com',
      skills: ['TypeScript', 'React', 'SQL'],
    });

    expect(started.durationMinutes).toBe(60);
    expect(started.totalQuestions).toBeGreaterThanOrEqual(15);
    expect(started.totalQuestions).toBeLessThanOrEqual(20);
    expect((started.questions[0] as any).correctIndex).toBeUndefined();
    expect(prisma.candidate.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ skillsLocked: true }),
      })
    );

    // Grade all answers correctly -> should yield TIER_A (100%) and lock retake
    const perfectAnswers: Record<string, number> = {};
    for (const q of savedQuestions) {
      perfectAnswers[q.id] = q.correctIndex;
    }

    ((prisma as any).skillTestSession.findUnique as jest.Mock).mockResolvedValue({
      id: 'session-self-1',
      status: 'IN_PROGRESS',
      questionsJson: JSON.stringify(savedQuestions),
      startedAt: new Date(),
    });
    ((prisma as any).skillTestSession.update as jest.Mock).mockResolvedValue({ id: 'session-self-1' });
    (prisma.job.findFirst as jest.Mock).mockResolvedValue(null);

    const submitted = await service.submitSelfSkillTest({
      candidateId: 'cand-self-1',
      userEmail: 'cand@example.com',
      sessionId: 'session-self-1',
      skills: ['TypeScript', 'React', 'SQL'],
      questionIds: savedQuestions.map((q) => q.id),
      answers: perfectAnswers,
      proctoring: { cameraGranted: true, fullscreenUsed: true, tabSwitchCount: 0 },
    });

    expect(submitted.scorePercentage).toBe(100);
    expect(submitted.badgeTier).toBe('TIER_A');
    expect(submitted.skillsLocked).toBe(true);
    expect(submitted.canRetakeSkillTest).toBe(false);

    // Attempt unapproved retake -> must be rejected
    (prisma.candidate.findUnique as jest.Mock).mockResolvedValue({
      id: 'cand-self-1',
      skills: JSON.stringify(['TypeScript', 'React', 'SQL']),
      skillsLocked: true,
      skillTestCompleted: true,
      canRetakeSkillTest: false,
    });

    await expect(
      service.startSelfSkillTest({
        candidateId: 'cand-self-1',
        userEmail: 'cand@example.com',
        skills: ['TypeScript', 'React', 'SQL'],
      })
    ).rejects.toThrow(/already completed/i);

    // Once Admin approves (canRetakeSkillTest = true), a fresh session with different Qs is allowed
    (prisma.candidate.findUnique as jest.Mock).mockResolvedValue({
      id: 'cand-self-1',
      skills: JSON.stringify(['Python', 'FastAPI']),
      skillsLocked: false,
      skillTestCompleted: true,
      canRetakeSkillTest: true,
    });

    const retakeSession = await service.startSelfSkillTest({
      candidateId: 'cand-self-1',
      userEmail: 'cand@example.com',
      skills: ['Python', 'FastAPI'],
    });
    expect(retakeSession.totalQuestions).toBeGreaterThanOrEqual(15);
    expect(retakeSession.durationMinutes).toBe(60);
    expect(retakeSession.questions.map((q) => q.prompt)).not.toEqual(
      started.questions.map((q) => q.prompt)
    );
  });

  it('assigns 18-20 job-skill MCQs with Assessment Key in email and evaluates interview eligibility at >= 60%', async () => {
    (prisma.candidate.findUnique as jest.Mock).mockResolvedValue({
      id: 'cand-job-1',
      firstName: 'Priya',
      lastName: 'Sharma',
      email: 'priya@example.com',
      linkedUser: { id: 'user-priya' },
    });
    (prisma.job.findUnique as jest.Mock).mockResolvedValue({
      id: 'job-99',
      title: 'Senior Node.js & PostgreSQL Engineer',
      department: 'Platform',
      level: 'SENIOR',
      skills: JSON.stringify(['Node.js', 'PostgreSQL', 'Docker']),
      preferredSkills: JSON.stringify(['TypeScript', 'Redis']),
      requirements: JSON.stringify(['REST APIs', 'System Design']),
    });
    (prisma.skillAssessment.findMany as jest.Mock).mockResolvedValue([]);

    let storedQuestionsJson = '[]';
    (prisma.skillAssessment.create as jest.Mock).mockImplementation(async ({ data }: any) => {
      storedQuestionsJson = data.questionsJson;
      return {
        id: 'assess-job-99',
        ...data,
        candidate: { id: 'cand-job-1', firstName: 'Priya', lastName: 'Sharma', email: 'priya@example.com' },
        job: { id: 'job-99', title: 'Senior Node.js & PostgreSQL Engineer', department: 'Platform' },
      };
    });

    const assigned = await service.assignAssessment({
      candidateId: 'cand-job-1',
      jobId: 'job-99',
    });

    const parsedQs = JSON.parse(storedQuestionsJson);
    const mcqQs = parsedQs.filter((q: any) => (q.type || 'MCQ') === 'MCQ');
    const voiceQs = parsedQs.filter((q: any) => q.type === 'VOICE');
    const codingQs = parsedQs.filter((q: any) => q.type === 'CODING');
    expect(mcqQs.length).toBeGreaterThanOrEqual(18);
    expect(mcqQs.length).toBeLessThanOrEqual(20);
    expect(voiceQs.length).toBe(2);
    expect(codingQs.length).toBe(2);
    expect(codingQs.some((q: any) => q.language === 'javascript' && Array.isArray(q.testCases) && q.testCases.length >= 2)).toBe(true);
    expect(codingQs.some((q: any) => q.language === 'system_design' && Array.isArray(q.rubricCriteria) && q.rubricCriteria.length >= 2)).toBe(true);
    expect(assigned.assessmentKey).toMatch(/^ASSESS-[A-F0-9]{24}$/);
    expect(emailService.sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'priya@example.com',
        html: expect.stringContaining(assigned.assessmentKey),
      })
    );

    // Submitting >= 60% with Voice + Coding Sandbox answers & Proctoring returns eligibleForInterview = true
    const passAnswers: Record<string, number> = {};
    mcqQs.forEach((q: any, idx: number) => {
      passAnswers[q.id] = idx < Math.ceil(mcqQs.length * 0.75) ? q.correctIndex : (q.correctIndex + 1) % 4;
    });
    const voiceAnswers: Record<string, any> = {};
    voiceQs.forEach((vq: any) => {
      voiceAnswers[vq.id] = {
        transcript: 'We scale Node.js with PostgreSQL indexing, Redis caching, retry backoff, and structured error latency metrics.',
        durationSeconds: 14,
        audioCaptured: true,
      };
    });
    const codingAnswers: Record<string, any> = {};
    codingQs.forEach((cq: any) => {
      if (cq.language === 'system_design') {
        codingAnswers[cq.id] = {
          language: 'system_design',
          code: `${cq.starterCode}\nUse API gateway, PostgreSQL read replicas with composite indexes, Redis write-through cache, and queue-based retry workers with latency SLO monitoring.`,
          notes: 'Handles high concurrency with horizontal worker scaling.',
        };
      } else {
        codingAnswers[cq.id] = {
          language: 'javascript',
          code: `function ${cq.functionName}(a, b, c) {\n  const out = [];\n  return out;\n}`,
          notes: 'O(n) linear pass',
          clientPassedCount: cq.testCases?.length || 3,
          clientTotalCount: cq.testCases?.length || 3,
        };
      }
    });

    (prisma.skillAssessment.findUnique as jest.Mock).mockResolvedValue({
      id: 'assess-job-99',
      candidateId: 'cand-job-1',
      jobId: 'job-99',
      title: 'Senior Node.js & PostgreSQL Engineer — Pre-Interview Skill Assessment',
      status: 'IN_PROGRESS',
      expiresAt: new Date(Date.now() + 86400000),
      questionsJson: storedQuestionsJson,
      candidate: { id: 'cand-job-1', firstName: 'Priya', lastName: 'Sharma', email: 'priya@example.com' },
      job: { id: 'job-99', title: 'Senior Node.js & PostgreSQL Engineer', department: 'Platform' },
    });

    const submitted = await service.submitPortalAssessment(
      assigned.assessmentKey,
      passAnswers,
      voiceAnswers,
      { cameraGranted: true, microphoneGranted: true, fullscreenUsed: true, tabSwitchCount: 0 },
      codingAnswers
    );
    expect(submitted.scorePercentage).toBeGreaterThanOrEqual(60);
    expect(submitted.eligibleForInterview).toBe(true);
    expect(submitted.proctoring?.cameraGranted).toBe(true);
    expect(submitted.proctoring?.microphoneGranted).toBe(true);
    expect(submitted.breakdown.some((b: any) => b.type === 'VOICE' && b.isCorrect)).toBe(true);
    expect(submitted.breakdown.some((b: any) => b.type === 'CODING' && b.isCorrect)).toBe(true);
  });
});

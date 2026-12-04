import { OnboardingService } from '../onboarding.service';

describe('OnboardingService', () => {
  let onboardingService: OnboardingService;
  let mockPrisma: any;

  const sampleTasks = [
    { id: 't1', planId: 'plan-1', category: 'IT_HARDWARE', title: 'Ship Laptop', assignee: 'IT Operations', status: 'PENDING' },
    { id: 't2', planId: 'plan-1', category: 'WORKSPACE_ACCESS', title: 'Create Email', assignee: 'IT Operations', status: 'PENDING' },
    { id: 't3', planId: 'plan-1', category: 'COMPLIANCE_DOCS', title: 'Verify I-9', assignee: 'HR Compliance', status: 'PENDING' },
    { id: 't4', planId: 'plan-1', category: 'PAYROLL_BENEFITS', title: 'Payroll Setup', assignee: 'Payroll & Finance', status: 'PENDING' },
  ];

  const samplePlan = {
    id: 'plan-1',
    candidateId: 'cand-1',
    applicationId: 'app-1',
    candidateName: 'Sarah Miller',
    candidateEmail: 'sarah.miller@example.com',
    roleTitle: 'Senior Full Stack Engineer',
    department: 'Engineering',
    workModel: 'REMOTE',
    startDate: new Date('2026-12-15T00:00:00Z'),
    status: 'NOT_STARTED',
    progress: 0,
    mentorName: null,
    mentorEmail: null,
    welcomeEmailSent: false,
    tasks: sampleTasks,
  };

  beforeEach(() => {
    mockPrisma = {
      onboardingPlan: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      onboardingTask: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
      },
      application: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
      },
    };
    onboardingService = new OnboardingService(mockPrisma);
  });

  describe('generateDefaultChecklist', () => {
    it('should generate 9 tasks spanning all 5 enterprise provisioning categories', () => {
      const tasks = onboardingService.generateDefaultChecklist({
        startDate: new Date('2026-12-15T00:00:00Z'),
        workModel: 'REMOTE',
        department: 'Engineering',
        roleTitle: 'Senior Engineer',
      });

      expect(tasks).toHaveLength(9);
      const categories = new Set(tasks.map((t) => t.category));
      expect(categories).toEqual(
        new Set([
          'IT_HARDWARE',
          'WORKSPACE_ACCESS',
          'COMPLIANCE_DOCS',
          'PAYROLL_BENEFITS',
          'TEAM_ORIENTATION',
        ])
      );
      expect(tasks[0].title).toContain('Laptop');
    });

    it('should tailor hardware task for ON_SITE work model', () => {
      const tasks = onboardingService.generateDefaultChecklist({
        startDate: new Date('2026-12-15T00:00:00Z'),
        workModel: 'ON_SITE',
        department: 'Product',
        roleTitle: 'Product Manager',
      });

      expect(tasks[0].title).toContain('Badge');
    });
  });

  describe('createOnboardingPlan', () => {
    it('should return existing plan when applicationId already provisioned', async () => {
      mockPrisma.onboardingPlan.findUnique.mockResolvedValue(samplePlan);

      const result = await onboardingService.createOnboardingPlan({
        applicationId: 'app-1',
        candidateName: 'Sarah Miller',
        candidateEmail: 'sarah.miller@example.com',
        roleTitle: 'Senior Full Stack Engineer',
      });

      expect(result).toEqual(samplePlan);
      expect(mockPrisma.onboardingPlan.create).not.toHaveBeenCalled();
    });

    it('should create plan with 9 default tasks when new', async () => {
      mockPrisma.onboardingPlan.findUnique.mockResolvedValue(null);
      mockPrisma.onboardingPlan.create.mockResolvedValue(samplePlan);

      const result = await onboardingService.createOnboardingPlan({
        candidateName: 'Sarah Miller',
        candidateEmail: 'sarah.miller@example.com',
        roleTitle: 'Senior Full Stack Engineer',
        department: 'Engineering',
      });

      expect(result.id).toBe('plan-1');
      expect(mockPrisma.onboardingPlan.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            candidateName: 'Sarah Miller',
            tasks: expect.objectContaining({
              create: expect.arrayContaining([
                expect.objectContaining({ category: 'IT_HARDWARE' }),
                expect.objectContaining({ category: 'COMPLIANCE_DOCS' }),
              ]),
            }),
          }),
        })
      );
    });
  });

  describe('updateTaskStatus & recalculatePlanProgress', () => {
    it('should mark status READY at 75% completion and COMPLETED at 100%', async () => {
      mockPrisma.onboardingTask.findUnique.mockResolvedValue(sampleTasks[0]);
      mockPrisma.onboardingTask.update.mockResolvedValue({ ...sampleTasks[0], status: 'COMPLETED' });

      // 3 of 4 completed => 75% => READY
      mockPrisma.onboardingTask.findMany.mockResolvedValueOnce([
        { ...sampleTasks[0], status: 'COMPLETED' },
        { ...sampleTasks[1], status: 'COMPLETED' },
        { ...sampleTasks[2], status: 'COMPLETED' },
        { ...sampleTasks[3], status: 'PENDING' },
      ]);
      mockPrisma.onboardingPlan.update.mockResolvedValueOnce({
        ...samplePlan,
        progress: 75,
        status: 'READY',
      });

      const readyPlan = await onboardingService.updateTaskStatus('t1', 'COMPLETED');
      expect(readyPlan.progress).toBe(75);
      expect(readyPlan.status).toBe('READY');

      // 4 of 4 completed => 100% => COMPLETED
      mockPrisma.onboardingTask.findMany.mockResolvedValueOnce(
        sampleTasks.map((t) => ({ ...t, status: 'COMPLETED' }))
      );
      mockPrisma.onboardingPlan.update.mockResolvedValueOnce({
        ...samplePlan,
        progress: 100,
        status: 'COMPLETED',
      });

      const completedPlan = await onboardingService.recalculatePlanProgress('plan-1');
      expect(completedPlan.progress).toBe(100);
      expect(completedPlan.status).toBe('COMPLETED');
    });
  });

  describe('assignMentor & sendWelcomePackage', () => {
    it('should assign mentor and dispatch welcome package', async () => {
      mockPrisma.onboardingPlan.findUnique.mockResolvedValue(samplePlan);
      mockPrisma.onboardingPlan.update.mockResolvedValue({
        ...samplePlan,
        mentorName: 'Alex Rivera',
        mentorEmail: 'alex@company.com',
        welcomeEmailSent: true,
      });

      const withMentor = await onboardingService.assignMentor('plan-1', {
        mentorName: 'Alex Rivera',
        mentorEmail: 'alex@company.com',
      });
      expect(withMentor.mentorName).toBe('Alex Rivera');

      const welcomeResult = await onboardingService.sendWelcomePackage('plan-1');
      expect(welcomeResult.plan.welcomeEmailSent).toBe(true);
      expect(welcomeResult.emailDispatch.success).toBe(true);
    });
  });
});

import { PrismaClient } from '@prisma/client';
import defaultPrisma from '@config/prisma';
import emailService from '@services/email.service';

export type OnboardingStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'READY' | 'COMPLETED';
export type OnboardingTaskStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';
export type OnboardingTaskCategory =
  | 'IT_HARDWARE'
  | 'WORKSPACE_ACCESS'
  | 'COMPLIANCE_DOCS'
  | 'PAYROLL_BENEFITS'
  | 'TEAM_ORIENTATION';

export interface CreateOnboardingPlanInput {
  candidateId?: string;
  applicationId?: string;
  candidateName: string;
  candidateEmail: string;
  roleTitle: string;
  department?: string;
  workModel?: string;
  startDate?: string | Date;
  mentorName?: string;
  mentorEmail?: string;
  notes?: string;
}

export class OnboardingService {
  private prisma: PrismaClient;

  constructor(prismaClient?: PrismaClient) {
    this.prisma = prismaClient || defaultPrisma;
  }

  /**
   * Generate standard enterprise onboarding checklist tasks calibrated by work model and department.
   */
  generateDefaultChecklist(params: {
    startDate: Date;
    workModel: string;
    department: string;
    roleTitle: string;
  }) {
    const { startDate, workModel, department } = params;
    const offsetDays = (days: number) => {
      const d = new Date(startDate);
      d.setDate(d.getDate() + days);
      return d;
    };

    const isOnSite = workModel === 'ON_SITE';

    return [
      {
        category: 'IT_HARDWARE',
        title: isOnSite
          ? 'Provision Workstation, Badge & Office Desk'
          : 'Ship Laptop & Remote Hardware Kit',
        description: isOnSite
          ? 'Prepare workstation, security access badge, and ergonomic desk setup.'
          : 'Order and ship pre-imaged developer laptop, monitor adapter, and welcome kit.',
        assignee: 'IT Operations',
        status: 'PENDING',
        dueDate: offsetDays(-5),
      },
      {
        category: 'IT_HARDWARE',
        title: 'Configure VPN, Hardware MFA & Endpoint Security',
        description: 'Enroll device in MDM, issue YubiKey/MFA credentials, and verify VPN profile.',
        assignee: 'IT Security',
        status: 'PENDING',
        dueDate: offsetDays(-2),
      },
      {
        category: 'WORKSPACE_ACCESS',
        title: 'Create Corporate Email & Workspace SSO Account',
        description: 'Provision company email address, Google/Microsoft SSO, and directory profile.',
        assignee: 'IT Operations',
        status: 'PENDING',
        dueDate: offsetDays(-3),
      },
      {
        category: 'WORKSPACE_ACCESS',
        title: `Grant ${department} Tooling, GitHub & Slack Access`,
        description: `Add new hire to ${department} Slack channels, code repositories, and project boards.`,
        assignee: `${department} Lead`,
        status: 'PENDING',
        dueDate: offsetDays(-1),
      },
      {
        category: 'COMPLIANCE_DOCS',
        title: 'Verify Work Authorization (I-9) & Background Check',
        description: 'Complete identity verification, eligibility documents, and background screening clearance.',
        assignee: 'HR Compliance',
        status: 'PENDING',
        dueDate: offsetDays(-3),
      },
      {
        category: 'COMPLIANCE_DOCS',
        title: 'Sign NDA, IP Assignment & Employee Handbook',
        description: 'Dispatch and countersign confidentiality, IP, and workplace policy agreements.',
        assignee: 'HR Operations',
        status: 'PENDING',
        dueDate: offsetDays(-1),
      },
      {
        category: 'PAYROLL_BENEFITS',
        title: 'Configure Payroll, Direct Deposit & Tax Withholding',
        description: 'Verify banking details, W-4 / tax forms, and first payroll cycle inclusion.',
        assignee: 'Payroll & Finance',
        status: 'PENDING',
        dueDate: offsetDays(0),
      },
      {
        category: 'PAYROLL_BENEFITS',
        title: 'Complete Health Insurance & 401(k) Enrollment',
        description: 'Guide new hire through medical, dental, vision, and retirement plan elections.',
        assignee: 'HR Benefits',
        status: 'PENDING',
        dueDate: offsetDays(7),
      },
      {
        category: 'TEAM_ORIENTATION',
        title: 'Schedule Day-1 Orientation & Mentor Intro Session',
        description: 'Book executive welcome briefing, team lunch/coffee chat, and 30-60-90 day kickoff.',
        assignee: `${department} Manager`,
        status: 'PENDING',
        dueDate: offsetDays(-1),
      },
    ];
  }

  /**
   * Create a new onboarding plan with auto-generated provisioning checklist.
   */
  async createOnboardingPlan(input: CreateOnboardingPlanInput) {
    if (input.applicationId) {
      const existing = await this.prisma.onboardingPlan.findUnique({
        where: { applicationId: input.applicationId },
        include: { tasks: { orderBy: { createdAt: 'asc' } } },
      });
      if (existing) {
        return existing;
      }
    }

    const parsedStart = input.startDate ? new Date(input.startDate) : new Date(Date.now() + 14 * 86400000);
    const startDate = Number.isNaN(parsedStart.getTime())
      ? new Date(Date.now() + 14 * 86400000)
      : parsedStart;
    const department = input.department || 'Engineering';
    const workModel = input.workModel || 'REMOTE';

    const defaultTasks = this.generateDefaultChecklist({
      startDate,
      workModel,
      department,
      roleTitle: input.roleTitle,
    });

    return this.prisma.onboardingPlan.create({
      data: {
        candidateId: input.candidateId,
        applicationId: input.applicationId,
        candidateName: input.candidateName,
        candidateEmail: input.candidateEmail,
        roleTitle: input.roleTitle,
        department,
        workModel,
        startDate,
        status: 'NOT_STARTED',
        progress: 0,
        mentorName: input.mentorName,
        mentorEmail: input.mentorEmail,
        notes: input.notes,
        tasks: {
          create: defaultTasks,
        },
      },
      include: {
        tasks: { orderBy: { createdAt: 'asc' } },
      },
    });
  }

  /**
   * Auto-create an onboarding plan from a hired application record.
   */
  async createFromHiredApplication(applicationId: string) {
    const existing = await this.prisma.onboardingPlan.findUnique({
      where: { applicationId },
      include: { tasks: { orderBy: { createdAt: 'asc' } } },
    });
    if (existing) {
      return existing;
    }

    const application = await this.prisma.application.findUnique({
      where: { id: applicationId },
      include: { candidate: true, job: true },
    });

    if (!application) {
      throw new Error('Application not found');
    }

    const candidateName = `${application.candidate.firstName} ${application.candidate.lastName}`.trim();
    return this.createOnboardingPlan({
      candidateId: application.candidateId,
      applicationId: application.id,
      candidateName,
      candidateEmail: application.candidate.email,
      roleTitle: application.job.title,
      department: application.job.department || 'Engineering',
      workModel: application.job.location?.toLowerCase().includes('remote') ? 'REMOTE' : 'HYBRID',
      startDate: new Date(Date.now() + 14 * 86400000),
      notes: 'Auto-provisioned upon offer acceptance.',
    });
  }

  /**
   * Sync any HIRED applications that do not yet have an onboarding plan, then list all plans.
   */
  async listOnboardingPlans(filters?: { status?: string; search?: string }) {
    const hiredApps = await this.prisma.application.findMany({
      where: { status: 'HIRED' },
      include: { candidate: true, job: true },
    });

    for (const app of hiredApps) {
      const exists = await this.prisma.onboardingPlan.findUnique({
        where: { applicationId: app.id },
      });
      if (!exists) {
        await this.createFromHiredApplication(app.id);
      }
    }

    const plans = await this.prisma.onboardingPlan.findMany({
      where: filters?.status && filters.status !== 'ALL' ? { status: filters.status } : undefined,
      include: {
        tasks: { orderBy: { createdAt: 'asc' } },
      },
      orderBy: [{ startDate: 'asc' }, { createdAt: 'desc' }],
    });

    const filteredPlans = filters?.search
      ? plans.filter((p) => {
          const q = filters.search!.toLowerCase();
          return (
            p.candidateName.toLowerCase().includes(q) ||
            p.candidateEmail.toLowerCase().includes(q) ||
            p.roleTitle.toLowerCase().includes(q) ||
            p.department.toLowerCase().includes(q)
          );
        })
      : plans;

    const total = plans.length;
    const completed = plans.filter((p) => p.status === 'COMPLETED').length;
    const ready = plans.filter((p) => p.status === 'READY' || p.status === 'COMPLETED').length;
    const avgProgress =
      total > 0 ? Math.round(plans.reduce((acc, p) => acc + p.progress, 0) / total) : 0;

    return {
      plans: filteredPlans,
      summary: {
        total,
        active: total - completed,
        readyForDayOne: ready,
        completed,
        avgProgress,
      },
    };
  }

  /**
   * Retrieve a single onboarding plan with checklist tasks.
   */
  async getOnboardingPlanById(id: string) {
    const plan = await this.prisma.onboardingPlan.findUnique({
      where: { id },
      include: { tasks: { orderBy: { createdAt: 'asc' } } },
    });
    if (!plan) {
      throw new Error('Onboarding plan not found');
    }
    return plan;
  }

  /**
   * Update a single checklist task status and recalculate overall plan progress.
   */
  async updateTaskStatus(taskId: string, status: OnboardingTaskStatus) {
    const task = await this.prisma.onboardingTask.findUnique({
      where: { id: taskId },
    });

    if (!task) {
      throw new Error('Onboarding task not found');
    }

    await this.prisma.onboardingTask.update({
      where: { id: taskId },
      data: {
        status,
        completedAt: status === 'COMPLETED' ? new Date() : null,
      },
    });

    return this.recalculatePlanProgress(task.planId);
  }

  /**
   * Recalculate progress % and status from child tasks.
   */
  async recalculatePlanProgress(planId: string) {
    const tasks = await this.prisma.onboardingTask.findMany({
      where: { planId },
    });

    const total = tasks.length;
    const completedCount = tasks.filter((t) => t.status === 'COMPLETED').length;
    const inProgressCount = tasks.filter((t) => t.status === 'IN_PROGRESS').length;
    const progress = total > 0 ? Math.round((completedCount / total) * 100) : 0;

    let status: OnboardingStatus = 'NOT_STARTED';
    if (total > 0 && completedCount === total) {
      status = 'COMPLETED';
    } else if (progress >= 75) {
      status = 'READY';
    } else if (completedCount > 0 || inProgressCount > 0) {
      status = 'IN_PROGRESS';
    }

    return this.prisma.onboardingPlan.update({
      where: { id: planId },
      data: { progress, status },
      include: { tasks: { orderBy: { createdAt: 'asc' } } },
    });
  }

  /**
   * Assign or update an onboarding mentor / buddy.
   */
  async assignMentor(planId: string, mentor: { mentorName: string; mentorEmail?: string }) {
    const plan = await this.prisma.onboardingPlan.findUnique({ where: { id: planId } });
    if (!plan) {
      throw new Error('Onboarding plan not found');
    }

    const updated = await this.prisma.onboardingPlan.update({
      where: { id: planId },
      data: {
        mentorName: mentor.mentorName.trim(),
        mentorEmail: mentor.mentorEmail?.trim() || null,
      },
      include: { tasks: { orderBy: { createdAt: 'asc' } } },
    });

    return updated;
  }

  /**
   * Dispatch or schedule the automated Day-1 welcome package email.
   */
  async sendWelcomePackage(
    planId: string,
    options?: { scheduledFor?: string; customMessage?: string }
  ) {
    const plan = await this.getOnboardingPlanById(planId);
    const formattedStart = new Date(plan.startDate).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    const mentorBlock = plan.mentorName
      ? `<p style="margin: 0 0 12px 0; color: #cbd5e1;">Your dedicated onboarding buddy is <strong>${plan.mentorName}</strong>${
          plan.mentorEmail ? ` (${plan.mentorEmail})` : ''
        }, who will meet with you on Day 1.</p>`
      : '';

    const taskListHtml = plan.tasks
      .slice(0, 5)
      .map(
        (t) =>
          `<li style="margin-bottom: 6px; color: #cbd5e1;"><strong>${t.title}</strong> (${t.assignee}) — <em>${t.status}</em></li>`
      )
      .join('');

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0f172a; color: #e2e8f0; padding: 32px; border-radius: 12px;">
        <h1 style="margin: 0 0 12px 0; color: #f8fafc; font-size: 22px;">Welcome to the Team, ${plan.candidateName}!</h1>
        <p style="margin: 0 0 16px 0; color: #cbd5e1;">
          We are excited for you to join as <strong>${plan.roleTitle}</strong> in our <strong>${plan.department}</strong> team (${plan.workModel}) starting <strong>${formattedStart}</strong>.
        </p>
        ${mentorBlock}
        ${options?.customMessage ? `<p style="margin: 0 0 16px 0; color: #cbd5e1;">${options.customMessage}</p>` : ''}
        <div style="background: #1e293b; border: 1px solid #334155; border-radius: 8px; padding: 16px; margin-top: 16px;">
          <h3 style="margin: 0 0 10px 0; color: #818cf8; font-size: 14px;">Pre-Boarding & Day-1 Provisioning Highlights</h3>
          <ul style="margin: 0; padding-left: 18px;">${taskListHtml}</ul>
        </div>
      </div>
    `;

    const dispatchResult = await emailService.sendEmail({
      to: plan.candidateEmail,
      subject: `Welcome to AI Smart Recruitment — Your Day-1 Onboarding Guide (${formattedStart})`,
      html,
      text: `Welcome ${plan.candidateName}! Start date: ${formattedStart} as ${plan.roleTitle} (${plan.department}).${
        plan.mentorName ? ` Onboarding Buddy: ${plan.mentorName}.` : ''
      }`,
      templateType: 'CUSTOM',
      candidateId: plan.candidateId || undefined,
      applicationId: plan.applicationId || undefined,
    });

    const scheduledAt = options?.scheduledFor ? new Date(options.scheduledFor) : new Date();
    const updatedPlan = await this.prisma.onboardingPlan.update({
      where: { id: planId },
      data: {
        welcomeEmailSent: true,
        welcomeEmailSentAt: new Date(),
        welcomeScheduledAt: Number.isNaN(scheduledAt.getTime()) ? new Date() : scheduledAt,
      },
      include: { tasks: { orderBy: { createdAt: 'asc' } } },
    });

    return {
      plan: updatedPlan,
      emailDispatch: dispatchResult,
    };
  }
}

export default new OnboardingService();

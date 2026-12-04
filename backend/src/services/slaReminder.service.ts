import prisma from '@config/prisma';
import emailService from '@services/email.service';
import notificationService from '@services/notification.service';

export interface SlaSummary {
  generatedAt: string;
  thresholds: {
    staleApplicationDays: number;
    overdueFeedbackHours: number;
  };
  counts: {
    staleApplications: number;
    overdueFeedbackInterviews: number;
    upcoming24hInterviews: number;
    upcoming1hInterviews: number;
  };
  staleApplications: Array<{
    id: string;
    status: string;
    daysWaiting: number;
    candidateName: string;
    jobTitle: string;
  }>;
  overdueInterviews: Array<{
    id: string;
    candidateName: string;
    interviewerName: string;
    jobTitle: string;
    scheduledDate: string;
  }>;
}

export class SlaReminderService {
  private timer: NodeJS.Timeout | null = null;
  private isRunningCycle = false;

  async getSlaSummary(now: Date = new Date()): Promise<SlaSummary> {
    const fiveDaysAgo = new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000);
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    const in1h = new Date(now.getTime() + 1 * 60 * 60 * 1000);
    const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const [staleApps, overdueInts, upcoming24h, upcoming1h] = await Promise.all([
      prisma.application.findMany({
        where: {
          status: { in: ['APPLIED', 'SCREENING', 'SCREENED'] },
          updatedAt: { lt: fiveDaysAgo },
        },
        include: {
          candidate: { select: { firstName: true, lastName: true } },
          job: { select: { title: true } },
        },
        orderBy: { updatedAt: 'asc' },
        take: 25,
      }),
      prisma.interview.findMany({
        where: {
          status: 'SCHEDULED',
          feedbackScore: null,
          scheduledDate: { lt: twoHoursAgo },
        },
        include: {
          candidate: { select: { firstName: true, lastName: true } },
          interviewer: { select: { firstName: true, lastName: true } },
          application: { include: { job: { select: { title: true } } } },
        },
        orderBy: { scheduledDate: 'asc' },
        take: 25,
      }),
      prisma.interview.count({
        where: {
          status: 'SCHEDULED',
          scheduledDate: { gte: now, lte: in24h },
        },
      }),
      prisma.interview.count({
        where: {
          status: 'SCHEDULED',
          scheduledDate: { gte: now, lte: in1h },
        },
      }),
    ]);

    return {
      generatedAt: now.toISOString(),
      thresholds: {
        staleApplicationDays: 5,
        overdueFeedbackHours: 2,
      },
      counts: {
        staleApplications: staleApps.length,
        overdueFeedbackInterviews: overdueInts.length,
        upcoming24hInterviews: upcoming24h,
        upcoming1hInterviews: upcoming1h,
      },
      staleApplications: staleApps.map((app) => ({
        id: app.id,
        status: app.status,
        daysWaiting: Math.max(
          1,
          Math.floor((now.getTime() - new Date(app.updatedAt).getTime()) / (24 * 60 * 60 * 1000))
        ),
        candidateName: `${app.candidate.firstName} ${app.candidate.lastName}`,
        jobTitle: app.job.title,
      })),
      overdueInterviews: overdueInts.map((i) => ({
        id: i.id,
        candidateName: `${i.candidate.firstName} ${i.candidate.lastName}`,
        interviewerName: `${i.interviewer.firstName} ${i.interviewer.lastName}`,
        jobTitle: i.application?.job?.title || 'Interview',
        scheduledDate: i.scheduledDate.toISOString(),
      })),
    };
  }

  private async hasRecentNotification(title: string, since: Date): Promise<boolean> {
    const existing = await prisma.inAppNotification.findFirst({
      where: {
        title,
        createdAt: { gte: since },
      },
      select: { id: true },
    });
    return Boolean(existing);
  }

  async runScanCycle(now: Date = new Date()) {
    if (this.isRunningCycle) {
      return { skipped: true, reminders24h: 0, reminders1h: 0, slaAlertsSent: 0 };
    }

    this.isRunningCycle = true;
    try {
      const in1h = new Date(now.getTime() + 1 * 60 * 60 * 1000);
      const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
      const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      let reminders1h = 0;
      let reminders24h = 0;
      let slaAlertsSent = 0;

      // 1. Dispatch 1-hour urgent reminders
      const urgentInterviews = await prisma.interview.findMany({
        where: {
          status: 'SCHEDULED',
          reminder1hSentAt: null,
          scheduledDate: { gte: now, lte: in1h },
        },
        include: {
          candidate: { include: { linkedUser: { select: { id: true } } } },
          interviewer: { select: { id: true, firstName: true, lastName: true, email: true } },
          application: { include: { job: { select: { id: true, title: true } } } },
        },
      });

      for (const interview of urgentInterviews) {
        const jobTitle = interview.application?.job?.title || 'Interview Session';
        const candidateName = `${interview.candidate.firstName} ${interview.candidate.lastName}`;
        const timeStr = new Date(interview.scheduledDate).toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
        });

        await emailService
          .sendEmail({
            to: interview.candidate.email,
            cc: interview.interviewer.email,
            subject: `Reminder (Starting Soon): ${interview.type} Interview for ${jobTitle} at ${timeStr}`,
            html: `<p>Hi ${interview.candidate.firstName},</p><p>This is a quick reminder that your <strong>${interview.type}</strong> interview for <strong>${jobTitle}</strong> starts in under 1 hour (<strong>${timeStr}</strong>).</p><p><strong>Interviewer:</strong> ${interview.interviewer.firstName} ${interview.interviewer.lastName}<br/><strong>Meeting Link:</strong> <a href="${interview.meetingLink || '#'}">${interview.meetingLink || 'Check candidate portal'}</a></p>`,
            text: `Reminder: Your ${interview.type} interview for ${jobTitle} starts at ${timeStr}. Link: ${interview.meetingLink || 'Portal'}`,
            templateType: 'INTERVIEW_REMINDER',
            candidateId: interview.candidateId,
            applicationId: interview.applicationId,
            jobId: interview.application?.jobId,
          })
          .catch(() => {});

        await notificationService
          .createNotification({
            userId: interview.interviewer.id,
            title: `Interview in <1h: ${candidateName}`,
            message: `${interview.type} for ${jobTitle} starts at ${timeStr}.`,
            type: 'ACTION',
            link: '/interviews',
          })
          .catch(() => {});

        if (interview.candidate.linkedUser?.id) {
          await notificationService
            .createNotification({
              userId: interview.candidate.linkedUser.id,
              title: `Upcoming Interview in <1h: ${jobTitle}`,
              message: `Your ${interview.type} starts at ${timeStr}.`,
              type: 'ACTION',
              link: '/candidate/interviews',
            })
            .catch(() => {});
        }

        await prisma.interview.update({
          where: { id: interview.id },
          data: {
            reminder1hSentAt: now,
            reminder24hSentAt: interview.reminder24hSentAt || now,
          },
        });
        reminders1h += 1;
      }

      // 2. Dispatch 24-hour reminders
      const dayAheadInterviews = await prisma.interview.findMany({
        where: {
          status: 'SCHEDULED',
          reminder24hSentAt: null,
          scheduledDate: { gt: in1h, lte: in24h },
        },
        include: {
          candidate: { include: { linkedUser: { select: { id: true } } } },
          interviewer: { select: { id: true, firstName: true, lastName: true, email: true } },
          application: { include: { job: { select: { id: true, title: true } } } },
        },
      });

      for (const interview of dayAheadInterviews) {
        const jobTitle = interview.application?.job?.title || 'Interview Session';
        const candidateName = `${interview.candidate.firstName} ${interview.candidate.lastName}`;
        const whenStr = new Date(interview.scheduledDate).toLocaleString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });

        await emailService
          .sendEmail({
            to: interview.candidate.email,
            cc: interview.interviewer.email,
            subject: `24h Interview Reminder: ${jobTitle} (${whenStr})`,
            html: `<p>Hi ${interview.candidate.firstName},</p><p>Friendly reminder about your upcoming <strong>${interview.type}</strong> interview for <strong>${jobTitle}</strong> scheduled for <strong>${whenStr}</strong>.</p><p><strong>Interviewer:</strong> ${interview.interviewer.firstName} ${interview.interviewer.lastName}<br/><strong>Meeting Link:</strong> <a href="${interview.meetingLink || '#'}">${interview.meetingLink || 'Check portal'}</a></p>`,
            text: `24h Reminder: Your ${interview.type} interview for ${jobTitle} is scheduled for ${whenStr}. Link: ${interview.meetingLink || 'Portal'}`,
            templateType: 'INTERVIEW_REMINDER',
            candidateId: interview.candidateId,
            applicationId: interview.applicationId,
            jobId: interview.application?.jobId,
          })
          .catch(() => {});

        await notificationService
          .createNotification({
            userId: interview.interviewer.id,
            title: `Interview Tomorrow: ${candidateName}`,
            message: `${interview.type} for ${jobTitle} on ${whenStr}.`,
            type: 'INFO',
            link: '/interviews',
          })
          .catch(() => {});

        await prisma.interview.update({
          where: { id: interview.id },
          data: { reminder24hSentAt: now },
        });
        reminders24h += 1;
      }

      // 3. Detect SLA bottlenecks & emit deduplicated HR/Recruiter notifications
      const summary = await this.getSlaSummary(now);

      if (summary.counts.staleApplications > 0) {
        const title = `SLA Alert: ${summary.counts.staleApplications} Stale Pipeline Application(s)`;
        const alreadySent = await this.hasRecentNotification(title, oneDayAgo);
        if (!alreadySent) {
          const sample = summary.staleApplications
            .slice(0, 3)
            .map((a) => `${a.candidateName} (${a.daysWaiting}d)`)
            .join(', ');
          await notificationService.notifyRoles(['HR', 'RECRUITER', 'ADMIN'], {
            title,
            message: `Applicants waiting >5 days in Applied/Screening: ${sample}.`,
            type: 'WARNING',
            link: '/pipeline',
          });
          slaAlertsSent += 1;
        }
      }

      if (summary.counts.overdueFeedbackInterviews > 0) {
        const title = `SLA Alert: ${summary.counts.overdueFeedbackInterviews} Overdue Interview Scorecard(s)`;
        const alreadySent = await this.hasRecentNotification(title, oneDayAgo);
        if (!alreadySent) {
          const sample = summary.overdueInterviews
            .slice(0, 3)
            .map((i) => `${i.candidateName} (${i.interviewerName})`)
            .join(', ');
          await notificationService.notifyRoles(['HR', 'RECRUITER', 'INTERVIEWER', 'ADMIN'], {
            title,
            message: `Completed interview time passed without feedback: ${sample}.`,
            type: 'WARNING',
            link: '/interviews',
          });
          slaAlertsSent += 1;
        }
      }

      return {
        skipped: false,
        reminders24h,
        reminders1h,
        slaAlertsSent,
        summary,
      };
    } finally {
      this.isRunningCycle = false;
    }
  }

  startScheduler(intervalMs: number = 5 * 60 * 1000) {
    if (this.timer || process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => {
      this.runScanCycle().catch((err) => {
        console.warn('[SlaReminderService] Scheduled scan error:', err?.message || err);
      });
    }, intervalMs);
    if (typeof this.timer.unref === 'function') {
      this.timer.unref();
    }
    console.log(`[SlaReminderService] Automated SLA & interview reminder scheduler started (${Math.round(intervalMs / 60000)}m interval).`);
  }

  stopScheduler() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

export default new SlaReminderService();

import { SlaReminderService } from '../slaReminder.service';
import prisma from '@config/prisma';
import emailService from '@services/email.service';
import notificationService from '@services/notification.service';

jest.mock('@config/prisma', () => ({
  __esModule: true,
  default: {
    application: { findMany: jest.fn() },
    interview: { findMany: jest.fn(), count: jest.fn(), update: jest.fn() },
    inAppNotification: { findFirst: jest.fn() },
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

describe('SlaReminderService (Automated Reminders & SLA Alerts)', () => {
  const service = new SlaReminderService();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('dispatches 1h and 24h interview reminders and triggers deduplicated SLA alerts', async () => {
    const now = new Date('2026-12-04T12:00:00Z');
    const in30m = new Date(now.getTime() + 30 * 60 * 1000);
    const in10h = new Date(now.getTime() + 10 * 60 * 60 * 1000);
    const sixDaysAgo = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000);
    const fourHoursAgo = new Date(now.getTime() - 4 * 60 * 60 * 1000);

    // Call sequence inside runScanCycle:
    // 1. urgentInterviews (1h), 2. dayAheadInterviews (24h), 3. getSlaSummary.overdueInts
    (prisma.interview.findMany as jest.Mock)
      .mockResolvedValueOnce([
        {
          id: 'int-1h',
          type: 'TECHNICAL',
          scheduledDate: in30m,
          meetingLink: 'https://meet.google.com/abc',
          reminder24hSentAt: null,
          candidateId: 'cand-1',
          applicationId: 'app-1',
          candidate: { firstName: 'Jane', lastName: 'Doe', email: 'jane@example.com', linkedUser: { id: 'u-cand-1' } },
          interviewer: { id: 'u-int-1', firstName: 'Sam', lastName: 'Lee', email: 'sam@example.com' },
          application: { jobId: 'job-1', job: { id: 'job-1', title: 'Backend Engineer' } },
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 'int-24h',
          type: 'HR',
          scheduledDate: in10h,
          meetingLink: 'https://meet.google.com/def',
          reminder24hSentAt: null,
          candidateId: 'cand-2',
          applicationId: 'app-2',
          candidate: { firstName: 'Arjun', lastName: 'Kumar', email: 'arjun@example.com', linkedUser: null },
          interviewer: { id: 'u-int-2', firstName: 'Maya', lastName: 'Lin', email: 'maya@example.com' },
          application: { jobId: 'job-2', job: { id: 'job-2', title: 'Frontend Engineer' } },
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 'int-overdue',
          scheduledDate: fourHoursAgo,
          candidate: { firstName: 'Chris', lastName: 'Park' },
          interviewer: { firstName: 'Maya', lastName: 'Lin' },
          application: { job: { title: 'DevOps Engineer' } },
        },
      ]);

    (prisma.application.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'app-stale',
        status: 'APPLIED',
        updatedAt: sixDaysAgo,
        candidate: { firstName: 'Priya', lastName: 'Shah' },
        job: { title: 'Product Manager' },
      },
    ]);
    (prisma.interview.count as jest.Mock).mockResolvedValue(2);
    (prisma.inAppNotification.findFirst as jest.Mock).mockResolvedValue(null);
    (prisma.interview.update as jest.Mock).mockResolvedValue({});

    const res = await service.runScanCycle(now);

    expect(res.skipped).toBe(false);
    expect(res.reminders1h).toBe(1);
    expect(res.reminders24h).toBe(1);
    expect(res.slaAlertsSent).toBe(2);
    expect(emailService.sendEmail).toHaveBeenCalledTimes(2);
    expect(prisma.interview.update).toHaveBeenCalledTimes(2);
    expect(notificationService.notifyRoles).toHaveBeenCalledTimes(2);
  });
});

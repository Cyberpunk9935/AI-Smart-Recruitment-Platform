import { AdminController } from '../admin.controller';
import prisma from '@config/prisma';
import auditService from '@services/audit.service';
import emailService from '@services/email.service';

jest.mock('@config/prisma', () => ({
  __esModule: true,
  default: {
    user: {
      findUnique: jest.fn(),
    },
    roleInvitation: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  },
}));

jest.mock('@services/audit.service', () => ({
  __esModule: true,
  default: {
    log: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock('@services/email.service', () => ({
  __esModule: true,
  default: {
    sendRoleInvitationEmail: jest.fn(),
  },
}));

function mockResponse() {
  const res: any = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe('AdminController Role Invitation Generator Email Flow', () => {
  const controller = new AdminController();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates an invitation code, sends a styled email via emailService, and returns emailDelivery status', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.roleInvitation.create as jest.Mock).mockResolvedValue({
      id: 'inv-1',
      email: 'staff@company.com',
      role: 'INTERVIEWER',
      expiresAt: new Date('2026-12-11T00:00:00Z'),
    });
    (emailService.sendRoleInvitationEmail as jest.Mock).mockResolvedValue({
      success: true,
      status: 'DELIVERED',
      messageId: '<brevo-invite-1>',
    });

    const req: any = {
      user: { id: 'admin-1', email: 'sawansahani2005@gmail.com', role: 'ADMIN' },
      body: {
        email: 'Staff@Company.com',
        role: 'INTERVIEWER',
        expiresInDays: 7,
        customMessage: 'Please join our technical interview panel.',
      },
    };
    const res = mockResponse();

    await controller.createInvitation(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    const payload = res.json.mock.calls[0][0];
    expect(payload.success).toBe(true);
    expect(payload.data.invitationCode).toMatch(/^INV-[A-F0-9]{24}$/);
    expect(payload.data.inviteUrl).toContain('/register?role=INTERVIEWER&invite=');
    expect(payload.data.emailDelivery).toEqual({
      sent: true,
      status: 'DELIVERED',
      messageId: '<brevo-invite-1>',
      error: undefined,
    });

    expect(emailService.sendRoleInvitationEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'staff@company.com',
        role: 'INTERVIEWER',
        invitationCode: payload.data.invitationCode,
        inviteUrl: payload.data.inviteUrl,
        invitedBy: 'sawansahani2005@gmail.com',
        customMessage: 'Please join our technical interview panel.',
      })
    );
    expect(auditService.log).toHaveBeenCalledWith(
      expect.objectContaining({ event: 'ROLE_INVITATION_CREATED' })
    );
  });

  it('reports FAILED emailDelivery cleanly without losing generated code when Brevo fails', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
    (prisma.roleInvitation.create as jest.Mock).mockResolvedValue({
      id: 'inv-2',
      email: 'hr@company.com',
      role: 'HR',
      expiresAt: new Date('2026-12-11T00:00:00Z'),
    });
    (emailService.sendRoleInvitationEmail as jest.Mock).mockResolvedValue({
      success: false,
      status: 'FAILED',
      error: 'Brevo API delivery failed (400): Unverified sender',
    });

    const req: any = {
      user: { id: 'admin-1', email: 'sawansahani2005@gmail.com', role: 'ADMIN' },
      body: { email: 'hr@company.com', role: 'HR' },
    };
    const res = mockResponse();

    await controller.createInvitation(req, res);

    expect(res.status).toHaveBeenCalledWith(201);
    const payload = res.json.mock.calls[0][0];
    expect(payload.data.invitationCode).toMatch(/^INV-/);
    expect(payload.data.emailDelivery).toEqual({
      sent: false,
      status: 'FAILED',
      messageId: undefined,
      error: 'Brevo API delivery failed (400): Unverified sender',
    });
    warnSpy.mockRestore();
  });

  it('rotates code and emails invitation when resending an active invitation', async () => {
    (prisma.roleInvitation.findUnique as jest.Mock).mockResolvedValue({
      id: 'inv-3',
      email: 'recruiter@company.com',
      role: 'RECRUITER',
      invitedBy: 'sawansahani2005@gmail.com',
      acceptedAt: null,
      revokedAt: null,
      expiresAt: new Date('2026-12-08T00:00:00Z'),
    });
    (prisma.roleInvitation.update as jest.Mock).mockResolvedValue({
      id: 'inv-3',
      email: 'recruiter@company.com',
      role: 'RECRUITER',
      expiresAt: new Date('2026-12-11T00:00:00Z'),
    });
    (emailService.sendRoleInvitationEmail as jest.Mock).mockResolvedValue({
      success: true,
      status: 'DELIVERED',
      messageId: '<brevo-resend-1>',
    });

    const req: any = {
      params: { id: 'inv-3' },
      user: { id: 'admin-1', email: 'sawansahani2005@gmail.com', role: 'ADMIN' },
      body: { customMessage: 'Reminder to complete your Recruiter onboarding.' },
    };
    const res = mockResponse();

    await controller.resendInvitation(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    const payload = res.json.mock.calls[0][0];
    expect(payload.data.invitationCode).toMatch(/^INV-/);
    expect(payload.data.emailDelivery.sent).toBe(true);
    expect(prisma.roleInvitation.update).toHaveBeenCalledTimes(1);
    expect(emailService.sendRoleInvitationEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'recruiter@company.com',
        role: 'RECRUITER',
        customMessage: 'Reminder to complete your Recruiter onboarding.',
      })
    );
  });
});

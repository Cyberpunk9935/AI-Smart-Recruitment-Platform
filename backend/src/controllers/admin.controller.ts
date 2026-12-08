import crypto from 'crypto';
import { Response } from 'express';
import { z } from 'zod';
import { AuthRequest } from '@middleware/auth';
import prisma from '@config/prisma';
import config from '@config/index';
import auditService from '@services/audit.service';
import emailService from '@services/email.service';
import notificationService from '@services/notification.service';
import { buildCsv, buildExecutivePdfBuffer } from '@utils/export.util';

const updateRoleSchema = z.object({
  role: z.enum(['CANDIDATE', 'HR', 'RECRUITER', 'INTERVIEWER', 'ADMIN']),
});

const updateStatusSchema = z.object({
  isActive: z.boolean(),
  accountStatus: z.enum(['ACTIVE', 'SUSPENDED', 'REJECTED']).optional(),
});

const approveRequestSchema = z.object({
  role: z.enum(['HR', 'RECRUITER', 'INTERVIEWER']).optional(),
});

const createInvitationSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  role: z.enum(['HR', 'RECRUITER', 'INTERVIEWER']),
  expiresInDays: z.number().int().min(1).max(30).optional(),
  customMessage: z.string().trim().max(1000).optional(),
});

const resendInvitationSchema = z.object({
  expiresInDays: z.number().int().min(1).max(30).optional(),
  customMessage: z.string().trim().max(1000).optional(),
});

const safeUserSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  avatar: true,
  role: true,
  accountStatus: true,
  requestedRole: true,
  approvalNotes: true,
  approvedBy: true,
  approvedAt: true,
  candidateId: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
};

export class AdminController {
  async getOverview(_req: AuthRequest, res: Response) {
    try {
      const [
        totalUsers,
        candidatesCount,
        hrCount,
        recruitersCount,
        interviewersCount,
        adminsCount,
        pendingRequestsCount,
        activeInvitationsCount,
        totalJobs,
        totalApplications,
        totalInterviews,
        totalAuditLogs,
      ] = await Promise.all([
        prisma.user.count(),
        prisma.user.count({ where: { role: 'CANDIDATE', accountStatus: 'ACTIVE' } }),
        prisma.user.count({ where: { role: { in: ['HR', 'HIRING_MANAGER'] }, accountStatus: 'ACTIVE' } }),
        prisma.user.count({ where: { role: 'RECRUITER', accountStatus: 'ACTIVE' } }),
        prisma.user.count({ where: { role: 'INTERVIEWER', accountStatus: 'ACTIVE' } }),
        prisma.user.count({ where: { role: 'ADMIN', accountStatus: 'ACTIVE' } }),
        prisma.user.count({ where: { accountStatus: 'PENDING_APPROVAL' } }),
        prisma.roleInvitation.count({
          where: {
            acceptedAt: null,
            revokedAt: null,
            expiresAt: { gt: new Date() },
          },
        }),
        prisma.job.count(),
        prisma.application.count(),
        prisma.interview.count(),
        prisma.auditLog.count(),
      ]);

      res.status(200).json({
        success: true,
        data: {
          totalUsers,
          roles: {
            CANDIDATE: candidatesCount,
            HR: hrCount,
            RECRUITER: recruitersCount,
            INTERVIEWER: interviewersCount,
            ADMIN: adminsCount,
          },
          pendingRequestsCount,
          activeInvitationsCount,
          platform: {
            totalJobs,
            totalApplications,
            totalInterviews,
            totalAuditLogs,
          },
        },
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to load admin overview',
      });
    }
  }

  async listUsers(req: AuthRequest, res: Response) {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
      const role = typeof req.query.role === 'string' ? req.query.role.trim() : '';
      const accountStatus =
        typeof req.query.status === 'string' ? req.query.status.trim() : '';

      const where: any = {};
      if (role && role !== 'ALL') where.role = role;
      if (accountStatus && accountStatus !== 'ALL') where.accountStatus = accountStatus;

      const users = await prisma.user.findMany({
        where,
        select: safeUserSelect,
        orderBy: { createdAt: 'desc' },
      });

      const filtered = search
        ? users.filter(
            (u) =>
              u.email.toLowerCase().includes(search) ||
              u.firstName.toLowerCase().includes(search) ||
              u.lastName.toLowerCase().includes(search) ||
              u.role.toLowerCase().includes(search)
          )
        : users;

      res.status(200).json({
        success: true,
        data: filtered,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to list users',
      });
    }
  }

  async updateUserRole(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const { role } = updateRoleSchema.parse(req.body);

      if (req.user?.id === id && role !== 'ADMIN') {
        return res.status(400).json({
          success: false,
          error: 'You cannot revoke your own Administrator role.',
        });
      }

      const target = await prisma.user.findUnique({ where: { id } });
      if (!target) {
        return res.status(404).json({ success: false, error: 'User not found' });
      }

      if (target.role === 'ADMIN' && role !== 'ADMIN') {
        const otherActiveAdmins = await prisma.user.count({
          where: {
            role: 'ADMIN',
            isActive: true,
            accountStatus: 'ACTIVE',
            id: { not: id },
          },
        });
        if (otherActiveAdmins === 0) {
          return res.status(400).json({
            success: false,
            error: 'Cannot remove the last active Administrator account.',
          });
        }
      }

      const updated = await prisma.$transaction(async (tx) => {
        const usr = await tx.user.update({
          where: { id },
          data: {
            role,
            roleVersion: { increment: 1 },
          },
          select: safeUserSelect,
        });

        if (role === 'RECRUITER') {
          await tx.recruiter.upsert({
            where: { userId: id },
            update: {},
            create: { userId: id },
          });
        }

        if (role === 'CANDIDATE' && !target.candidateId) {
          const existingCandidate = await tx.candidate.findUnique({
            where: { email: target.email },
          });
          const candId = existingCandidate
            ? existingCandidate.id
            : (
                await tx.candidate.create({
                  data: {
                    firstName: target.firstName,
                    lastName: target.lastName,
                    email: target.email,
                    phone: target.phone,
                    status: 'NEW',
                    createdBy: id,
                  },
                })
              ).id;

          await tx.user.update({
            where: { id },
            data: { candidateId: candId },
          });
        }

        return usr;
      });

      await auditService.log({
        userId: req.user?.id,
        userEmail: req.user?.email,
        role: req.user?.role,
        event: 'USER_ROLE_ASSIGNED',
        endpoint: `/api/admin/users/${id}/role`,
        method: 'PATCH',
        statusCode: 200,
        reason: `Changed ${target.email} from ${target.role} to ${role}`,
      });

      res.status(200).json({
        success: true,
        data: updated,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: error.errors[0]?.message || 'Validation error',
        });
      }
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to update user role',
      });
    }
  }

  async updateUserStatus(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const { isActive, accountStatus } = updateStatusSchema.parse(req.body);

      if (req.user?.id === id && !isActive) {
        return res.status(400).json({
          success: false,
          error: 'You cannot deactivate your own Administrator account.',
        });
      }

      const target = await prisma.user.findUnique({ where: { id } });
      if (!target) {
        return res.status(404).json({ success: false, error: 'User not found' });
      }

      if (target.role === 'ADMIN' && !isActive) {
        const otherActiveAdmins = await prisma.user.count({
          where: {
            role: 'ADMIN',
            isActive: true,
            accountStatus: 'ACTIVE',
            id: { not: id },
          },
        });
        if (otherActiveAdmins === 0) {
          return res.status(400).json({
            success: false,
            error: 'Cannot deactivate the last active Administrator account.',
          });
        }
      }

      const nextStatus = accountStatus || (isActive ? 'ACTIVE' : 'SUSPENDED');
      const updated = await prisma.user.update({
        where: { id },
        data: {
          isActive,
          accountStatus: nextStatus,
          roleVersion: { increment: 1 },
        },
        select: safeUserSelect,
      });

      await auditService.log({
        userId: req.user?.id,
        userEmail: req.user?.email,
        role: req.user?.role,
        event: isActive ? 'ACCOUNT_ACTIVATED' : 'ACCOUNT_SUSPENDED',
        endpoint: `/api/admin/users/${id}/status`,
        method: 'PATCH',
        statusCode: 200,
        reason: `Set ${target.email} isActive=${isActive} status=${nextStatus}`,
      });

      res.status(200).json({ success: true, data: updated });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to update user status',
      });
    }
  }

  async listAccessRequests(_req: AuthRequest, res: Response) {
    try {
      const requests = await prisma.user.findMany({
        where: {
          OR: [
            { accountStatus: 'PENDING_APPROVAL' },
            { requestedRole: { not: null } },
          ],
        },
        select: safeUserSelect,
        orderBy: { createdAt: 'desc' },
      });

      res.status(200).json({
        success: true,
        data: requests,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to fetch access requests',
      });
    }
  }

  async approveAccessRequest(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const body = approveRequestSchema.parse(req.body || {});

      const target = await prisma.user.findUnique({ where: { id } });
      if (!target) {
        return res.status(404).json({ success: false, error: 'Access request not found' });
      }

      const assignedRole =
        body.role ||
        (['HR', 'RECRUITER', 'INTERVIEWER'].includes(target.requestedRole || '')
          ? (target.requestedRole as 'HR' | 'RECRUITER' | 'INTERVIEWER')
          : 'RECRUITER');

      const approvedUser = await prisma.$transaction(async (tx) => {
        const usr = await tx.user.update({
          where: { id },
          data: {
            role: assignedRole,
            accountStatus: 'ACTIVE',
            isActive: true,
            approvedBy: req.user?.email || req.user?.id || 'ADMIN',
            approvedAt: new Date(),
            roleVersion: { increment: 1 },
          },
          select: safeUserSelect,
        });

        if (assignedRole === 'RECRUITER') {
          await tx.recruiter.upsert({
            where: { userId: id },
            update: {},
            create: { userId: id },
          });
        }

        return usr;
      });

      await auditService.log({
        userId: req.user?.id,
        userEmail: req.user?.email,
        role: req.user?.role,
        event: 'ACCESS_REQUEST_APPROVED',
        endpoint: `/api/admin/access-requests/${id}/approve`,
        method: 'POST',
        statusCode: 200,
        reason: `Approved ${target.email} as ${assignedRole}`,
      });

      await emailService
        .sendEmail({
          to: target.email,
          subject: 'Your AI Smart Recruitment account has been approved',
          html: `<p>Hello ${target.firstName},</p><p>Your request for <strong>${assignedRole}</strong> access has been approved by an administrator. You may now sign in at ${config.FRONTEND_URL}/login.</p>`,
          text: `Your ${assignedRole} account has been approved. Sign in at ${config.FRONTEND_URL}/login`,
          templateType: 'CUSTOM',
        })
        .catch(() => {});

      res.status(200).json({
        success: true,
        message: `Approved ${target.email} as ${assignedRole}.`,
        data: approvedUser,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to approve access request',
      });
    }
  }

  async rejectAccessRequest(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const target = await prisma.user.findUnique({ where: { id } });
      if (!target) {
        return res.status(404).json({ success: false, error: 'Access request not found' });
      }

      const updated = await prisma.user.update({
        where: { id },
        data: {
          accountStatus: 'REJECTED',
          isActive: false,
          roleVersion: { increment: 1 },
        },
        select: safeUserSelect,
      });

      await auditService.log({
        userId: req.user?.id,
        userEmail: req.user?.email,
        role: req.user?.role,
        event: 'ACCESS_REQUEST_REJECTED',
        endpoint: `/api/admin/access-requests/${id}/reject`,
        method: 'POST',
        statusCode: 200,
        reason: `Rejected ${target.email} request for ${target.requestedRole || target.role}`,
      });

      res.status(200).json({
        success: true,
        message: `Access request for ${target.email} rejected.`,
        data: updated,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to reject access request',
      });
    }
  }

  async listInvitations(_req: AuthRequest, res: Response) {
    try {
      const invitations = await prisma.roleInvitation.findMany({
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: {
          id: true,
          email: true,
          role: true,
          invitedBy: true,
          expiresAt: true,
          acceptedAt: true,
          revokedAt: true,
          createdAt: true,
        },
      });

      res.status(200).json({ success: true, data: invitations });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to list invitations',
      });
    }
  }

  private buildInvitationCredentials(
    normalizedEmail: string,
    role: string,
    expiresInDays: number
  ) {
    const rawCode = `INV-${crypto.randomBytes(12).toString('hex').toUpperCase()}`;
    const tokenHash = crypto.createHash('sha256').update(rawCode).digest('hex');
    const expiresAt = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);
    const selectedCard = role === 'INTERVIEWER' ? 'INTERVIEWER' : 'HR_RECRUITER';
    const appBaseUrl = (config.APP_URL || config.FRONTEND_URL || 'http://localhost:3000').replace(
      /\/$/,
      ''
    );
    const inviteUrl = `${appBaseUrl}/register?role=${selectedCard}&invite=${rawCode}&email=${encodeURIComponent(normalizedEmail)}`;

    return { rawCode, tokenHash, expiresAt, inviteUrl };
  }

  private async dispatchInvitationEmail(params: {
    email: string;
    role: string;
    invitationCode: string;
    inviteUrl: string;
    expiresAt: Date;
    invitedBy: string;
    customMessage?: string;
  }) {
    try {
      const result = await emailService.sendRoleInvitationEmail(params);
      if (!result.success || result.status === 'FAILED') {
        console.warn(
          `[AdminController] Invitation email dispatch reported ${result.status} for ${params.email}: ${result.error || 'Unknown error'}`
        );
      }
      return {
        sent: result.success && result.status !== 'FAILED',
        status: result.status,
        messageId: result.messageId,
        error: result.error,
      };
    } catch (err: any) {
      const message = err?.message || 'Email dispatch error';
      console.warn(`[AdminController] Invitation email exception for ${params.email}: ${message}`);
      return {
        sent: false,
        status: 'FAILED' as const,
        error: message,
      };
    }
  }

  async createInvitation(req: AuthRequest, res: Response) {
    try {
      const { email, role, expiresInDays = 7, customMessage } = createInvitationSchema.parse(
        req.body
      );
      const normalizedEmail = email.toLowerCase();

      const existingUser = await prisma.user.findUnique({
        where: { email: normalizedEmail },
      });
      if (existingUser) {
        return res.status(400).json({
          success: false,
          error: 'A user with this email address already exists.',
        });
      }

      const invitedBy = req.user?.email || req.user?.id || 'ADMIN';
      const { rawCode, tokenHash, expiresAt, inviteUrl } = this.buildInvitationCredentials(
        normalizedEmail,
        role,
        expiresInDays
      );

      const invitation = await prisma.roleInvitation.create({
        data: {
          email: normalizedEmail,
          role,
          tokenHash,
          invitedBy,
          expiresAt,
        },
      });

      await auditService.log({
        userId: req.user?.id,
        userEmail: req.user?.email,
        role: req.user?.role,
        event: 'ROLE_INVITATION_CREATED',
        endpoint: '/api/admin/invitations',
        method: 'POST',
        statusCode: 201,
        reason: `Invited ${normalizedEmail} as ${role}`,
      });

      const emailDelivery = await this.dispatchInvitationEmail({
        email: normalizedEmail,
        role,
        invitationCode: rawCode,
        inviteUrl,
        expiresAt,
        invitedBy,
        customMessage,
      });

      res.status(201).json({
        success: true,
        data: {
          id: invitation.id,
          email: invitation.email,
          role: invitation.role,
          expiresAt: invitation.expiresAt,
          invitationCode: rawCode,
          inviteUrl,
          emailDelivery,
        },
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: error.errors[0]?.message || 'Validation error',
        });
      }
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to create invitation',
      });
    }
  }

  async resendInvitation(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const { expiresInDays = 7, customMessage } = resendInvitationSchema.parse(req.body || {});

      const existing = await prisma.roleInvitation.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({
          success: false,
          error: 'Invitation not found.',
        });
      }
      if (existing.acceptedAt) {
        return res.status(400).json({
          success: false,
          error: 'This invitation has already been accepted.',
        });
      }
      if (existing.revokedAt) {
        return res.status(400).json({
          success: false,
          error: 'Cannot resend a revoked invitation. Issue a new invitation instead.',
        });
      }

      const invitedBy = req.user?.email || req.user?.id || existing.invitedBy || 'ADMIN';
      const { rawCode, tokenHash, expiresAt, inviteUrl } = this.buildInvitationCredentials(
        existing.email,
        existing.role,
        expiresInDays
      );

      const updated = await prisma.roleInvitation.update({
        where: { id },
        data: {
          tokenHash,
          expiresAt,
          invitedBy,
        },
      });

      await auditService.log({
        userId: req.user?.id,
        userEmail: req.user?.email,
        role: req.user?.role,
        event: 'ROLE_INVITATION_RESENT',
        endpoint: `/api/admin/invitations/${id}/resend`,
        method: 'POST',
        statusCode: 200,
        reason: `Re-issued and emailed ${existing.role} invitation to ${existing.email}`,
      });

      const emailDelivery = await this.dispatchInvitationEmail({
        email: updated.email,
        role: updated.role,
        invitationCode: rawCode,
        inviteUrl,
        expiresAt: updated.expiresAt,
        invitedBy,
        customMessage,
      });

      res.status(200).json({
        success: true,
        data: {
          id: updated.id,
          email: updated.email,
          role: updated.role,
          expiresAt: updated.expiresAt,
          invitationCode: rawCode,
          inviteUrl,
          emailDelivery,
        },
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: error.errors[0]?.message || 'Validation error',
        });
      }
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to resend invitation',
      });
    }
  }

  async revokeInvitation(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const invitation = await prisma.roleInvitation.update({
        where: { id },
        data: { revokedAt: new Date() },
      });

      await auditService.log({
        userId: req.user?.id,
        userEmail: req.user?.email,
        role: req.user?.role,
        event: 'ROLE_INVITATION_REVOKED',
        endpoint: `/api/admin/invitations/${id}`,
        method: 'DELETE',
        statusCode: 200,
        reason: `Revoked invitation for ${invitation.email}`,
      });

      res.status(200).json({ success: true, message: 'Invitation revoked.' });
    } catch (error: any) {
      res.status(404).json({
        success: false,
        error: error.message || 'Invitation not found',
      });
    }
  }

  async listAuditLogs(req: AuthRequest, res: Response) {
    try {
      const limit = Math.min(parseInt(req.query.limit as string) || 50, 200);
      const logs = await prisma.auditLog.findMany({
        orderBy: { timestamp: 'desc' },
        take: limit,
      });

      res.status(200).json({ success: true, data: logs });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to load audit logs',
      });
    }
  }

  async exportComplianceReport(req: AuthRequest, res: Response) {
    try {
      const { format = 'csv', event, limit = '200' } = req.query;
      const take = Math.min(500, Math.max(10, parseInt(String(limit), 10) || 200));

      const where: any = {};
      if (typeof event === 'string' && event && event !== 'ALL') {
        where.event = event;
      }

      const [logs, totalUsers, totalCandidates, totalApplications] = await Promise.all([
        prisma.auditLog.findMany({
          where,
          orderBy: { timestamp: 'desc' },
          take,
        }),
        prisma.user.count(),
        prisma.candidate.count(),
        prisma.application.count(),
      ]);

      const fmt = String(format).toLowerCase();

      if (fmt === 'pdf') {
        const pdfBuffer = buildExecutivePdfBuffer({
          title: 'AI Smart Recruitment - Compliance & Audit Trail Report',
          subtitle: `Exported by ${req.user?.email || 'Compliance Officer'} | Records Included: ${logs.length}`,
          sections: [
            {
              heading: 'Governance Summary',
              lines: [
                `Active Platform Users: ${totalUsers} | Candidate Profiles: ${totalCandidates} | Applications: ${totalApplications}`,
                `Audit Trail Entries Included: ${logs.length}${where.event ? ` (Filtered Event: ${where.event})` : ''}`,
              ],
            },
            {
              heading: 'Immutable System Audit Log Entries',
              lines:
                logs.length > 0
                  ? logs.map(
                      (log) =>
                        `[${new Date(log.timestamp).toISOString()}] ${log.event} | ${log.userEmail || 'SYSTEM'} (${log.role || 'N/A'}) | ${log.method} ${log.endpoint} -> ${log.statusCode}${log.reason ? ` | ${log.reason}` : ''}`
                    )
                  : ['No audit log entries matched the selected criteria.'],
            },
          ],
        });

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader(
          'Content-Disposition',
          'attachment; filename="compliance-audit-report.pdf"'
        );
        return res.send(pdfBuffer);
      }

      const csv = buildCsv([
        {
          title: 'COMPLIANCE & AUDIT LOG EXPORT',
          headers: ['ID', 'Timestamp', 'Event', 'User Email', 'Role', 'Method', 'Endpoint', 'Status Code', 'Reason'],
          rows: logs.map((log) => [
            log.id,
            new Date(log.timestamp).toISOString(),
            log.event,
            log.userEmail || 'SYSTEM',
            log.role || '',
            log.method,
            log.endpoint,
            log.statusCode,
            log.reason || '',
          ]),
        },
      ]);

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="compliance-audit-report.csv"'
      );
      return res.send(csv);
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to export compliance report',
      });
    }
  }

  async listOrganizations(_req: AuthRequest, res: Response) {
    try {
      const [jobs, users] = await Promise.all([
        prisma.job.findMany({
          select: { company: true, department: true, status: true },
        }),
        prisma.user.findMany({
          select: { company: true, role: true },
        }),
      ]);

      const orgMap: Record<
        string,
        { name: string; jobs: number; openJobs: number; users: number; departments: string[] }
      > = {};

      jobs.forEach((j) => {
        const name = j.company?.trim() || 'RecruitAI Partner';
        orgMap[name] = orgMap[name] || {
          name,
          jobs: 0,
          openJobs: 0,
          users: 0,
          departments: [],
        };
        orgMap[name].jobs += 1;
        if (j.status === 'OPEN') orgMap[name].openJobs += 1;
        if (j.department && !orgMap[name].departments.includes(j.department)) {
          orgMap[name].departments.push(j.department);
        }
      });

      users.forEach((u) => {
        const name = u.company?.trim();
        if (!name) return;
        orgMap[name] = orgMap[name] || {
          name,
          jobs: 0,
          openJobs: 0,
          users: 0,
          departments: [],
        };
        orgMap[name].users += 1;
      });

      res.status(200).json({
        success: true,
        data: Object.values(orgMap),
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to load organizations',
      });
    }
  }

  async getPermissionMatrix(_req: AuthRequest, res: Response) {
    const matrix = [
      {
        role: 'CANDIDATE',
        scope: 'Personal Records Only',
        permissions: [
          'Browse published (OPEN) jobs',
          'Apply to jobs & track own applications',
          'Upload & manage own resume',
          'View own scheduled interviews & offers',
          'Upload onboarding compliance documents',
        ],
      },
      {
        role: 'HR / RECRUITER',
        scope: 'Recruitment & Workforce Operations',
        permissions: [
          'Create, edit, draft, publish, close & archive jobs',
          'Review candidate applications & run AI screening',
          'Schedule interviews & manage hiring pipeline stages',
          'Generate offers & manage employee onboarding plans',
          'View recruitment analytics & export reports',
        ],
      },
      {
        role: 'INTERVIEWER',
        scope: 'Assigned Interviews Only',
        permissions: [
          'View assigned interview schedules & video links',
          'View authorized candidate briefs & job requirements',
          'Generate AI interview preparation playbooks',
          'Submit structured technical/communication/problem-solving feedback',
        ],
      },
      {
        role: 'ADMIN',
        scope: 'Full System & Security Governance',
        permissions: [
          'Manage all users, roles & account activation states',
          'Approve or decline HR / Recruiter / Interviewer access requests',
          'Approve or reject candidate skill update & test retake requests',
          'Issue & revoke single-use role invitations',
          'Inspect security audit logs & system health',
          'Access organization-wide analytics & compliance controls',
        ],
      },
    ];
    res.status(200).json({ success: true, data: matrix });
  }

  async listSkillUpdateRequests(req: AuthRequest, res: Response) {
    try {
      const status = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : 'ALL';
      const where: any = {};
      if (status && status !== 'ALL') {
        where.status = status;
      }

      const requests = await prisma.skillUpdateRequest.findMany({
        where,
        include: {
          candidate: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              skills: true,
              skillsLocked: true,
              skillTestCompleted: true,
              canRetakeSkillTest: true,
              skillBadgeTier: true,
              skillTestScore: true,
              skillTestTakenAt: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      const formatted = requests.map((item) => {
        let currentSkills: string[] = [];
        let requestedSkills: string[] = [];
        try {
          const parsed = item.candidate?.skills ? JSON.parse(item.candidate.skills) : [];
          if (Array.isArray(parsed)) currentSkills = parsed.map(String);
        } catch {
          currentSkills = [];
        }
        try {
          const parsedReq = item.requestedSkills ? JSON.parse(item.requestedSkills) : [];
          if (Array.isArray(parsedReq)) requestedSkills = parsedReq.map(String);
        } catch {
          requestedSkills = [];
        }
        return {
          ...item,
          requestedSkills,
          candidate: item.candidate
            ? {
                ...item.candidate,
                skills: currentSkills,
              }
            : null,
        };
      });

      res.status(200).json({ success: true, data: formatted });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to load skill update requests',
      });
    }
  }

  async approveSkillUpdateRequest(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const bodySchema = z.object({
        reviewNotes: z.string().trim().max(500).optional(),
      });
      const parsed = bodySchema.parse(req.body || {});

      const existing = await prisma.skillUpdateRequest.findUnique({
        where: { id },
        include: {
          candidate: {
            include: { linkedUser: { select: { id: true, email: true } } },
          },
        },
      });

      if (!existing) {
        return res.status(404).json({ success: false, error: 'Skill update request not found' });
      }
      if (existing.status !== 'PENDING') {
        return res.status(400).json({
          success: false,
          error: `Request is already ${existing.status.toLowerCase()}.`,
        });
      }

      const result = await prisma.$transaction(async (tx) => {
        const updatedRequest = await tx.skillUpdateRequest.update({
          where: { id },
          data: {
            status: 'APPROVED',
            reviewedBy: req.user?.email || 'admin',
            reviewedAt: new Date(),
            reviewNotes: parsed.reviewNotes || 'Approved by Admin: skills unlocked for one retake.',
          },
        });

        const updatedCandidate = await tx.candidate.update({
          where: { id: existing.candidateId },
          data: {
            skillsLocked: false,
            canRetakeSkillTest: true,
          },
        });

        return { updatedRequest, updatedCandidate };
      });

      if (existing.candidate?.linkedUser?.id) {
        await notificationService
          .createNotification({
            userId: existing.candidate.linkedUser.id,
            title: 'Skill Update & Test Retake Approved',
            message:
              'Admin approved your request. You can now update your skills once, confirm them, and retake the 60-minute verified skill test.',
            type: 'SUCCESS',
            link: '/dashboard/candidate',
          })
          .catch(() => {});
      }

      if (existing.candidate?.email) {
        await emailService
          .sendEmail({
            to: existing.candidate.email,
            subject: 'Skill Update & Retake Request Approved',
            text: `Hello ${existing.candidate.firstName}, an Administrator has approved your request to update your skills and retake the 60-minute verified skill test.`,
            html: `<p>Hello ${existing.candidate.firstName},</p><p>An Administrator has approved your request to update your skills and retake the 60-minute verified skill test. Visit your Candidate Dashboard to update &amp; confirm your skills before starting your retake.</p>`,
            templateType: 'CUSTOM',
            candidateId: existing.candidateId,
          })
          .catch(() => {});
      }

      await auditService.log({
        userId: req.user?.id,
        userEmail: req.user?.email,
        role: req.user?.role,
        event: 'SKILL_UPDATE_REQUEST_APPROVED',
        endpoint: `/api/admin/skill-update-requests/${id}/approve`,
        method: 'POST',
        statusCode: 200,
        reason: `Approved skill unlock & one-time retake for ${existing.candidate?.email || existing.candidateId}`,
      });

      res.status(200).json({
        success: true,
        message: 'Approved skill update & one-time test retake.',
        data: result,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to approve skill update request',
      });
    }
  }

  async rejectSkillUpdateRequest(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const bodySchema = z.object({
        reviewNotes: z.string().trim().max(500).optional(),
      });
      const parsed = bodySchema.parse(req.body || {});

      const existing = await prisma.skillUpdateRequest.findUnique({
        where: { id },
        include: {
          candidate: {
            include: { linkedUser: { select: { id: true } } },
          },
        },
      });

      if (!existing) {
        return res.status(404).json({ success: false, error: 'Skill update request not found' });
      }
      if (existing.status !== 'PENDING') {
        return res.status(400).json({
          success: false,
          error: `Request is already ${existing.status.toLowerCase()}.`,
        });
      }

      const updated = await prisma.skillUpdateRequest.update({
        where: { id },
        data: {
          status: 'REJECTED',
          reviewedBy: req.user?.email || 'admin',
          reviewedAt: new Date(),
          reviewNotes: parsed.reviewNotes || 'Request declined by Administrator.',
        },
      });

      if (existing.candidate?.linkedUser?.id) {
        await notificationService
          .createNotification({
            userId: existing.candidate.linkedUser.id,
            title: 'Skill Update Request Declined',
            message:
              parsed.reviewNotes ||
              'Your request to unlock confirmed skills and retake the skill test was declined.',
            type: 'WARNING',
            link: '/dashboard/candidate',
          })
          .catch(() => {});
      }

      await auditService.log({
        userId: req.user?.id,
        userEmail: req.user?.email,
        role: req.user?.role,
        event: 'SKILL_UPDATE_REQUEST_REJECTED',
        endpoint: `/api/admin/skill-update-requests/${id}/reject`,
        method: 'POST',
        statusCode: 200,
        reason: `Rejected skill update request for ${existing.candidate?.email || existing.candidateId}`,
      });

      res.status(200).json({
        success: true,
        message: 'Skill update request declined.',
        data: updated,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to reject skill update request',
      });
    }
  }
}

export default new AdminController();

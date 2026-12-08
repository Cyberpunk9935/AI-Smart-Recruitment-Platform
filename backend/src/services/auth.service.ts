import crypto from 'crypto';
import bcryptjs from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import defaultPrisma from '@config/prisma';
import config from '@config/index';
import emailService from '@services/email.service';
import auditService from '@services/audit.service';
import { generateToken } from '@middleware/auth';

export type SelectableRole =
  | 'CANDIDATE'
  | 'HR_RECRUITER'
  | 'HR'
  | 'RECRUITER'
  | 'INTERVIEWER'
  | 'ADMIN';

export interface RegisterInput {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role?: string;
  selectedRole?: SelectableRole;
  requestedSubRole?: 'HR' | 'RECRUITER';
  invitationCode?: string;
  approvalNotes?: string;
  verificationCode?: string;
}

export interface LoginInput {
  email: string;
  password: string;
  rememberMe?: boolean;
  selectedRole?: SelectableRole;
}

export function doesSelectedRoleMatchDatabaseRole(
  selectedRole: string,
  dbRole: string
): boolean {
  switch (selectedRole) {
    case 'CANDIDATE':
      return dbRole === 'CANDIDATE';
    case 'HR_RECRUITER':
      return dbRole === 'HR' || dbRole === 'RECRUITER' || dbRole === 'HIRING_MANAGER';
    case 'HR':
      return dbRole === 'HR' || dbRole === 'HIRING_MANAGER';
    case 'RECRUITER':
      return dbRole === 'RECRUITER';
    case 'INTERVIEWER':
      return dbRole === 'INTERVIEWER';
    case 'ADMIN':
      return dbRole === 'ADMIN';
    default:
      return false;
  }
}

function createAuthError(message: string, statusCode: number = 400): Error {
  const err = new Error(message) as Error & { statusCode?: number };
  err.statusCode = statusCode;
  return err;
}

const COMMON_WEAK_PASSWORDS = new Set([
  'password',
  'password1',
  'password123',
  '12345678',
  '123456789',
  'qwerty123',
  'admin123',
  'welcome1',
  'welcome123',
  'letmein123',
]);

export function validatePasswordStrength(password: string, email?: string): void {
  if (!password || password.length < 8) {
    throw new Error('Your password does not meet the security requirements.');
  }
  if (
    !/[A-Z]/.test(password) ||
    !/[a-z]/.test(password) ||
    !/[0-9]/.test(password) ||
    !/[^A-Za-z0-9]/.test(password)
  ) {
    throw new Error('Your password does not meet the security requirements.');
  }
  const lower = password.toLowerCase();
  if (COMMON_WEAK_PASSWORDS.has(lower)) {
    throw new Error('Your password does not meet the security requirements.');
  }
  if (email) {
    const localPart = email.split('@')[0]?.trim().toLowerCase();
    if (localPart && localPart.length >= 3 && lower.includes(localPart)) {
      throw new Error('Your password does not meet the security requirements.');
    }
  }
}

export class AuthService {
  private prisma: PrismaClient;

  constructor(prismaClient?: PrismaClient) {
    this.prisma = prismaClient || defaultPrisma;
  }

  private hashResetToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  private safeEscapeHtml(value: string): string {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  async sendCandidateVerificationCode(email: string, firstName?: string) {
    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      throw createAuthError('An account with this email address already exists.', 400);
    }

    const rawCode = String(crypto.randomInt(100000, 1000000));
    const codeHash = this.hashResetToken(rawCode);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    if ((this.prisma as any).emailVerificationCode) {
      await (this.prisma as any).emailVerificationCode.updateMany({
        where: {
          email: normalizedEmail,
          purpose: 'CANDIDATE_SIGNUP',
          usedAt: null,
        },
        data: { usedAt: new Date() },
      });

      await (this.prisma as any).emailVerificationCode.create({
        data: {
          email: normalizedEmail,
          codeHash,
          purpose: 'CANDIDATE_SIGNUP',
          expiresAt,
        },
      });
    }

    const safeName = firstName?.trim() ? ` ${this.safeEscapeHtml(firstName.trim())}` : '';
    const subject = 'Your AI Smart Recruitment Email Verification Code';
    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0f172a; color: #e2e8f0; padding: 32px; border-radius: 14px; border: 1px solid #334155;">
        <div style="font-size: 12px; font-weight: 700; color: #818cf8; text-transform: uppercase; letter-spacing: 0.8px; margin-bottom: 8px;">Candidate Account Verification</div>
        <h1 style="margin: 0 0 12px 0; color: #f8fafc; font-size: 20px;">Verify Your Email Address</h1>
        <p style="margin: 0 0 18px 0; color: #cbd5e1; font-size: 14px; line-height: 1.6;">
          Hello${safeName}, use the single-use 6-digit verification code below to verify your email and complete your Candidate registration on <strong>AI Smart Recruitment</strong>.
        </p>
        <div style="margin: 22px 0; padding: 20px; background: #1e293b; border: 1px solid #334155; border-radius: 12px; text-align: center;">
          <div style="font-size: 11px; color: #94a3b8; text-transform: uppercase; letter-spacing: 1.2px; margin-bottom: 8px;">Verification Code</div>
          <div style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 32px; font-weight: 800; letter-spacing: 6px; color: #34d399;">${rawCode}</div>
          <div style="font-size: 12px; color: #94a3b8; margin-top: 8px;">Expires in 10 minutes</div>
        </div>
        <p style="margin: 0; color: #94a3b8; font-size: 12px;">
          If you did not initiate this sign-up request, you can safely ignore this email.
        </p>
      </div>
    `;

    let emailDelivery: { sent: boolean; status: string; error?: string } = {
      sent: false,
      status: 'FAILED',
    };

    try {
      const dispatch = await emailService.sendEmail({
        to: normalizedEmail,
        subject,
        html,
        text: `Hello${firstName?.trim() ? ` ${firstName.trim()}` : ''}, your AI Smart Recruitment email verification code is: ${rawCode}. It expires in 10 minutes.`,
        templateType: 'CUSTOM',
      });
      emailDelivery = {
        sent: dispatch.success && dispatch.status !== 'FAILED',
        status: dispatch.status,
        error: dispatch.error,
      };
    } catch {
      console.warn('[AuthService] Candidate verification email delivery failed.');
    }

    await auditService.log({
      userEmail: normalizedEmail,
      role: 'CANDIDATE',
      event: 'CANDIDATE_VERIFICATION_CODE_SENT',
      endpoint: '/api/auth/send-verification-code',
      method: 'POST',
      statusCode: 200,
      reason: `Sent candidate signup verification code (status: ${emailDelivery.status})`,
    });

    return {
      success: true,
      message: 'A 6-digit verification code has been sent to your email address.',
      expiresInMinutes: 10,
      emailDelivery,
    };
  }

  private async verifyCandidateEmailCode(normalizedEmail: string, rawCode?: string): Promise<string> {
    const trimmed = (rawCode || '').trim();
    if (!/^\d{6}$/.test(trimmed)) {
      throw createAuthError(
        'Please verify your email address using the 6-digit code sent to your inbox.',
        400
      );
    }

    if (!(this.prisma as any).emailVerificationCode) {
      throw createAuthError('Email verification service is unavailable.', 500);
    }

    const record = await (this.prisma as any).emailVerificationCode.findFirst({
      where: {
        email: normalizedEmail,
        purpose: 'CANDIDATE_SIGNUP',
        usedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!record || record.expiresAt <= new Date()) {
      throw createAuthError(
        'Your verification code is invalid or has expired. Please request a new code.',
        400
      );
    }

    if ((record.attempts || 0) >= 5) {
      throw createAuthError(
        'Too many incorrect verification attempts. Please request a new verification code.',
        400
      );
    }

    const expectedBuf = Buffer.from(record.codeHash, 'hex');
    const providedBuf = Buffer.from(this.hashResetToken(trimmed), 'hex');
    const matched =
      expectedBuf.length === providedBuf.length &&
      crypto.timingSafeEqual(expectedBuf, providedBuf);

    if (!matched) {
      await (this.prisma as any).emailVerificationCode.update({
        where: { id: record.id },
        data: { attempts: (record.attempts || 0) + 1 },
      });
      throw createAuthError(
        'Incorrect verification code. Please check your email and try again.',
        400
      );
    }

    return record.id;
  }

  async register(input: RegisterInput) {
    const normalizedEmail = input.email.trim().toLowerCase();
    const firstName = input.firstName.trim();
    const lastName = input.lastName.trim();
    const phone = input.phone?.trim() || undefined;
    const requestedSelection = input.selectedRole || (input.role as SelectableRole) || 'CANDIDATE';

    // Public administrator registration is strictly forbidden
    if (requestedSelection === 'ADMIN' || input.role === 'ADMIN') {
      await auditService.log({
        userEmail: normalizedEmail,
        role: 'ADMIN',
        event: 'BLOCKED_ADMIN_REGISTER',
        endpoint: '/api/auth/register',
        method: 'POST',
        statusCode: 403,
        reason: 'Attempted public Administrator registration',
      });
      throw createAuthError(
        'Administrator accounts are managed by authorized system administrators. Please contact your administrator to request access.',
        403
      );
    }

    // Legacy explicit role field check for non-CANDIDATE when not using approval/invitation flow
    if (
      input.role &&
      input.role !== 'CANDIDATE' &&
      !input.selectedRole
    ) {
      throw createAuthError('Public registration is restricted to Candidate accounts only.', 403);
    }

    validatePasswordStrength(input.password, normalizedEmail);

    const existingUser = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      throw createAuthError('An account with this email address already exists.', 400);
    }

    const hashedPassword = await bcryptjs.hash(input.password, 10);

    // Handle HR / Recruiter / Interviewer registration (Invitation or Access Request)
    if (
      requestedSelection === 'HR_RECRUITER' ||
      requestedSelection === 'HR' ||
      requestedSelection === 'RECRUITER' ||
      requestedSelection === 'INTERVIEWER'
    ) {
      const targetRequestedRole =
        requestedSelection === 'INTERVIEWER'
          ? 'INTERVIEWER'
          : requestedSelection === 'HR'
            ? 'HR'
            : input.requestedSubRole || 'RECRUITER';

      const invitationCode = input.invitationCode?.trim();
      if (invitationCode) {
        const tokenHash = this.hashResetToken(invitationCode);
        const invitation = (this.prisma as any).roleInvitation
          ? await (this.prisma as any).roleInvitation.findUnique({
              where: { tokenHash },
            })
          : null;

        if (
          !invitation ||
          invitation.acceptedAt !== null ||
          invitation.revokedAt !== null ||
          invitation.expiresAt <= new Date() ||
          invitation.email.trim().toLowerCase() !== normalizedEmail ||
          !doesSelectedRoleMatchDatabaseRole(requestedSelection, invitation.role)
        ) {
          throw createAuthError(
            'Invalid, expired, or email-mismatched invitation code.',
            400
          );
        }

        const createInvitedStaff = async (tx: any) => {
          const createdUser = await tx.user.create({
            data: {
              email: normalizedEmail,
              password: hashedPassword,
              firstName,
              lastName,
              phone: phone || null,
              role: invitation.role,
              accountStatus: 'ACTIVE',
              isActive: true,
              approvedBy: invitation.invitedBy,
              approvedAt: new Date(),
            },
          });

          if (invitation.role === 'RECRUITER' && tx.recruiter) {
            await tx.recruiter.create({
              data: { userId: createdUser.id },
            });
          }

          if (tx.roleInvitation) {
            await tx.roleInvitation.update({
              where: { id: invitation.id },
              data: { acceptedAt: new Date() },
            });
          }

          return createdUser;
        };

        const staffUser =
          typeof (this.prisma as any).$transaction === 'function'
            ? await (this.prisma as any).$transaction(createInvitedStaff)
            : await createInvitedStaff(this.prisma);

        await auditService.log({
          userId: staffUser.id,
          userEmail: staffUser.email,
          role: staffUser.role,
          event: 'INVITATION_REGISTERED',
          endpoint: '/api/auth/register',
          method: 'POST',
          statusCode: 201,
          reason: `Activated ${staffUser.role} via admin invitation`,
        });

        const token = generateToken(staffUser.id, staffUser.email, staffUser.roleVersion ?? 1, false);
        return {
          pendingApproval: false,
          user: {
            id: staffUser.id,
            email: staffUser.email,
            firstName: staffUser.firstName,
            lastName: staffUser.lastName,
            phone: staffUser.phone || null,
            avatar: (staffUser as any).avatar || null,
            role: staffUser.role,
            accountStatus: staffUser.accountStatus || 'ACTIVE',
            candidateId: null,
            isActive: true,
            createdAt: staffUser.createdAt,
          },
          token,
        };
      }

      // No invitation code -> Create pending access request (least-privilege placeholder role + inactive)
      const pendingUser = await this.prisma.user.create({
        data: {
          email: normalizedEmail,
          password: hashedPassword,
          firstName,
          lastName,
          phone: phone || null,
          role: 'CANDIDATE', // Never assign privileged role until admin approval
          accountStatus: 'PENDING_APPROVAL',
          requestedRole: targetRequestedRole,
          approvalNotes: input.approvalNotes?.trim() || null,
          isActive: false,
        },
      });

      await auditService.log({
        userId: pendingUser.id,
        userEmail: pendingUser.email,
        role: targetRequestedRole,
        event: 'ACCESS_REQUEST_SUBMITTED',
        endpoint: '/api/auth/register',
        method: 'POST',
        statusCode: 201,
        reason: `Requested ${targetRequestedRole} portal access`,
      });

      return {
        pendingApproval: true,
        message:
          'Your access request has been submitted and is pending administrator approval.',
        user: {
          id: pendingUser.id,
          email: pendingUser.email,
          firstName: pendingUser.firstName,
          lastName: pendingUser.lastName,
          phone: pendingUser.phone || null,
          role: pendingUser.role,
          requestedRole: pendingUser.requestedRole,
          accountStatus: pendingUser.accountStatus,
          candidateId: null,
          isActive: false,
          createdAt: pendingUser.createdAt,
        },
      };
    }

    // Candidate registration requires verified email OTP + immediate activation + Candidate profile
    const verificationRecordId = await this.verifyCandidateEmailCode(
      normalizedEmail,
      input.verificationCode
    );

    const createUserWithCandidate = async (tx: any) => {
      if (tx.emailVerificationCode && verificationRecordId) {
        await tx.emailVerificationCode.update({
          where: { id: verificationRecordId },
          data: { usedAt: new Date() },
        });
      }

      let linkedCandidateId: string | undefined;

      if (tx.candidate) {
        const existingCandidate = await tx.candidate.findUnique({
          where: { email: normalizedEmail },
        });

        if (existingCandidate) {
          linkedCandidateId = existingCandidate.id;
        }
      }

      const createdUser = await tx.user.create({
        data: {
          email: normalizedEmail,
          password: hashedPassword,
          firstName,
          lastName,
          phone: phone || null,
          role: 'CANDIDATE', // Hardcoded server-side for public sign-up
          accountStatus: 'ACTIVE',
          isActive: true,
          ...(linkedCandidateId ? { candidateId: linkedCandidateId } : {}),
        },
      });

      if (tx.candidate && !linkedCandidateId) {
        const createdCandidate = await tx.candidate.create({
          data: {
            firstName,
            lastName,
            email: normalizedEmail,
            phone: phone || null,
            status: 'NEW',
            createdBy: createdUser.id,
          },
        });

        await tx.user.update({
          where: { id: createdUser.id },
          data: { candidateId: createdCandidate.id },
        });

        return { ...createdUser, candidateId: createdCandidate.id };
      }

      return createdUser;
    };

    const user =
      typeof (this.prisma as any).$transaction === 'function'
        ? await (this.prisma as any).$transaction(createUserWithCandidate)
        : await createUserWithCandidate(this.prisma);

    await auditService.log({
      userId: user.id,
      userEmail: user.email,
      role: user.role,
      event: 'CANDIDATE_EMAIL_VERIFIED_SIGNUP',
      endpoint: '/api/auth/register',
      method: 'POST',
      statusCode: 201,
      reason: 'Candidate verified email OTP and created account',
    });

    const token = generateToken(user.id, user.email, user.roleVersion ?? 1, false);

    return {
      pendingApproval: false,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone || null,
        avatar: (user as any).avatar || null,
        role: user.role,
        accountStatus: user.accountStatus || 'ACTIVE',
        candidateId: user.candidateId || null,
        isActive: user.isActive ?? true,
        createdAt: user.createdAt,
      },
      token,
    };
  }

  async validateInvitation(rawCode: string, email?: string) {
    if (!rawCode || rawCode.trim().length < 8) {
      return { valid: false };
    }
    if (!(this.prisma as any).roleInvitation) {
      return { valid: false };
    }
    const tokenHash = this.hashResetToken(rawCode.trim());
    const invitation = await (this.prisma as any).roleInvitation.findUnique({
      where: { tokenHash },
    });
    if (
      !invitation ||
      invitation.acceptedAt !== null ||
      invitation.revokedAt !== null ||
      invitation.expiresAt <= new Date()
    ) {
      return { valid: false };
    }
    if (email && invitation.email.trim().toLowerCase() !== email.trim().toLowerCase()) {
      return { valid: false };
    }
    return {
      valid: true,
      email: invitation.email,
      role: invitation.role,
      expiresAt: invitation.expiresAt,
    };
  }

  async login(input: LoginInput) {
    const normalizedEmail = input.email.trim().toLowerCase();
    const { password, rememberMe = false, selectedRole } = input;

    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user) {
      throw createAuthError('Invalid login credentials. Please try again.', 401);
    }

    const isPasswordValid = await bcryptjs.compare(password, user.password);

    if (!isPasswordValid) {
      throw createAuthError('Invalid login credentials. Please try again.', 401);
    }

    if ((user as any).accountStatus === 'PENDING_APPROVAL') {
      throw createAuthError(
        'Your account request is pending administrator approval.',
        403
      );
    }

    if ((user as any).accountStatus === 'REJECTED') {
      throw createAuthError(
        'Your account request was declined. Please contact an administrator.',
        403
      );
    }

    if (user.isActive === false || (user as any).accountStatus === 'SUSPENDED') {
      throw createAuthError('Your account is inactive. Please contact an administrator.', 403);
    }

    if (selectedRole && !doesSelectedRoleMatchDatabaseRole(selectedRole, user.role)) {
      await auditService.log({
        userId: user.id,
        userEmail: user.email,
        role: user.role,
        event: 'ROLE_MISMATCH_LOGIN',
        endpoint: '/api/auth/login',
        method: 'POST',
        statusCode: 403,
        reason: `Attempted login as ${selectedRole} using ${user.role} account`,
      });
      throw createAuthError(
        'Unable to sign in with the selected role. Please verify your credentials and role.',
        403
      );
    }

    const token = generateToken(user.id, user.email, user.roleVersion ?? 1, rememberMe);

    await auditService.log({
      userId: user.id,
      userEmail: user.email,
      role: user.role,
      event: 'LOGIN_SUCCESS',
      endpoint: '/api/auth/login',
      method: 'POST',
      statusCode: 200,
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: (user as any).phone || null,
        avatar: (user as any).avatar || null,
        role: user.role,
        accountStatus: (user as any).accountStatus || 'ACTIVE',
        candidateId: user.candidateId || null,
        isActive: user.isActive ?? true,
        createdAt: user.createdAt,
      },
      token,
    };
  }

  async getCurrentUser(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        avatar: true,
        role: true,
        accountStatus: true,
        candidateId: true,
        isActive: true,
        company: true,
        createdAt: true,
      },
    });

    if (!user || user.isActive === false || ((user as any).accountStatus && (user as any).accountStatus !== 'ACTIVE')) {
      throw new Error('User not found');
    }

    return user;
  }

  async updateProfile(
    userId: string,
    input: {
      firstName?: string;
      lastName?: string;
      phone?: string | null;
      company?: string | null;
      avatar?: string | null;
    }
  ) {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!existing || existing.isActive === false) {
      throw new Error('User not found');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(input.firstName !== undefined ? { firstName: input.firstName.trim() } : {}),
        ...(input.lastName !== undefined ? { lastName: input.lastName.trim() } : {}),
        ...(input.phone !== undefined ? { phone: input.phone?.trim() || null } : {}),
        ...(input.company !== undefined ? { company: input.company?.trim() || null } : {}),
        ...(input.avatar !== undefined ? { avatar: input.avatar?.trim() || null } : {}),
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        avatar: true,
        role: true,
        accountStatus: true,
        candidateId: true,
        isActive: true,
        company: true,
        createdAt: true,
      },
    });

    const candidateSyncData: Record<string, any> = {};
    if (input.firstName !== undefined && input.firstName.trim()) {
      candidateSyncData.firstName = input.firstName.trim();
    }
    if (input.lastName !== undefined && input.lastName.trim()) {
      candidateSyncData.lastName = input.lastName.trim();
    }
    if (input.phone !== undefined) {
      candidateSyncData.phone = input.phone?.trim() || null;
    }

    if (
      Object.keys(candidateSyncData).length > 0 &&
      (existing.candidateId || existing.role === 'CANDIDATE') &&
      typeof (this.prisma.candidate as any)?.updateMany === 'function'
    ) {
      await (this.prisma.candidate as any).updateMany({
        where: existing.candidateId
          ? { id: existing.candidateId }
          : { email: existing.email },
        data: candidateSyncData,
      });
    }

    return updated;
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || user.isActive === false) {
      throw new Error('User not found');
    }

    const isValid = await bcryptjs.compare(currentPassword, user.password);
    if (!isValid) {
      throw new Error('Current password is incorrect.');
    }

    validatePasswordStrength(newPassword, user.email);
    const hashedPassword = await bcryptjs.hash(newPassword, 10);

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        password: hashedPassword,
        roleVersion: { increment: 1 },
      },
    });

    const token = generateToken(
      updated.id,
      updated.email,
      updated.roleVersion ?? 1,
      false
    );

    await auditService.log({
      userId: updated.id,
      userEmail: updated.email,
      role: updated.role,
      event: 'PASSWORD_CHANGED',
      endpoint: '/api/auth/change-password',
      method: 'POST',
      statusCode: 200,
    });

    return {
      message: 'Password updated successfully.',
      token,
    };
  }

  async requestPasswordReset(email: string) {
    const normalizedEmail = email.trim().toLowerCase();
    const genericResponse = {
      success: true,
      message:
        'If an account exists for that email address, password reset instructions have been sent.',
    };

    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user || user.isActive === false) {
      return genericResponse;
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = this.hashResetToken(rawToken);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

    // Invalidate any prior unused reset tokens for this user
    await this.prisma.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    });

    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    const appBaseUrl = (config.APP_URL || config.FRONTEND_URL || 'http://localhost:3000').replace(
      /\/$/,
      ''
    );
    const resetUrl = `${appBaseUrl}/reset-password?token=${rawToken}`;

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0f172a; color: #e2e8f0; padding: 32px; border-radius: 12px;">
        <h1 style="margin: 0 0 12px 0; color: #f8fafc; font-size: 20px;">Password Reset Request</h1>
        <p style="margin: 0 0 16px 0; color: #cbd5e1;">
          Hello ${user.firstName}, we received a request to reset the password for your AI Smart Recruitment account.
        </p>
        <p style="margin: 24px 0;">
          <a href="${resetUrl}" style="display: inline-block; background: #2563eb; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 600;">
            Reset Password
          </a>
        </p>
        <p style="margin: 0; font-size: 12px; color: #94a3b8;">
          This link expires in 30 minutes and can only be used once. If you did not request a password reset, you can safely ignore this email.
        </p>
      </div>
    `;

    try {
      const dispatch = await emailService.sendEmail({
        to: user.email,
        subject: 'Reset your AI Smart Recruitment password',
        html,
        text: `Reset your password using this link (valid for 30 minutes): ${resetUrl}`,
        templateType: 'CUSTOM',
      });

      if (!dispatch.success) {
        console.warn('[AuthService] Password reset email delivery reported failure.');
      }
    } catch {
      console.warn('[AuthService] Password reset email delivery encountered an error.');
    }

    return genericResponse;
  }

  async validateResetToken(rawToken: string): Promise<{ valid: boolean }> {
    if (!rawToken || rawToken.trim().length < 16) {
      return { valid: false };
    }
    const tokenHash = this.hashResetToken(rawToken.trim());
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!record || record.usedAt !== null || record.expiresAt <= new Date()) {
      return { valid: false };
    }

    return { valid: true };
  }

  async resetPassword(rawToken: string, newPassword: string) {
    if (!rawToken || rawToken.trim().length < 16) {
      throw new Error('This password reset link is invalid or has expired.');
    }

    const tokenHash = this.hashResetToken(rawToken.trim());
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!record || record.usedAt !== null || record.expiresAt <= new Date()) {
      throw new Error('This password reset link is invalid or has expired.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: record.userId },
    });

    if (!user || user.isActive === false) {
      throw new Error('This password reset link is invalid or has expired.');
    }

    validatePasswordStrength(newPassword, user.email);
    const hashedPassword = await bcryptjs.hash(newPassword, 10);

    const applyReset = async (tx: any) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          password: hashedPassword,
          roleVersion: { increment: 1 },
        },
      });

      await tx.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      });
    };

    if (typeof (this.prisma as any).$transaction === 'function') {
      await (this.prisma as any).$transaction(applyReset);
    } else {
      await applyReset(this.prisma);
    }

    return {
      success: true,
      message: 'Password reset successfully.',
    };
  }
}

export default new AuthService(defaultPrisma);

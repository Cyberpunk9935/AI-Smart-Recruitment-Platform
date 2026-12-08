import crypto from 'crypto';
import { AuthService, RegisterInput, LoginInput } from '../auth.service';

// Mock bcryptjs
jest.mock('bcryptjs', () => ({
  hash: jest.fn(async (password: string, rounds: number) => {
    return `$2a$${rounds}$mockedhash${password.length}`;
  }),
  compare: jest.fn(async (password: string) => {
    return password === 'CorrectPass123!';
  }),
}));

// Mock auth middleware
jest.mock('../../middleware/auth', () => ({
  generateToken: jest.fn(
    (userId: string, _email: string, _roleVersion?: number, rememberMe?: boolean) =>
      `token-${userId}-${rememberMe ? '30d' : '1d'}`
  ),
}));

// Mock email service so no real SMTP is triggered
jest.mock('../../services/email.service', () => ({
  __esModule: true,
  default: {
    sendEmail: jest.fn(async () => ({
      success: true,
      status: 'SIMULATED',
      messageId: 'sim-123',
    })),
  },
}));

const mockBcrypt = require('bcryptjs');
const { generateToken: mockGenerateToken } = require('../../middleware/auth');
const mockEmailService = require('../../services/email.service').default;

describe('AuthService', () => {
  let authService: AuthService;
  let mockPrisma: any;

  beforeEach(() => {
    jest.clearAllMocks();

    mockPrisma = {
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      candidate: {
        findUnique: jest.fn(),
        create: jest.fn(),
        updateMany: jest.fn(),
      },
      recruiter: {
        create: jest.fn(),
      },
      roleInvitation: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      passwordResetToken: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      emailVerificationCode: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
    };

    authService = new AuthService(mockPrisma);
  });

  describe('register', () => {
    it('should create a CANDIDATE user with hashed password, consumed OTP, and linked Candidate profile', async () => {
      const otpCode = '482913';
      const otpHash = crypto.createHash('sha256').update(otpCode).digest('hex');

      const input: RegisterInput = {
        email: 'Test@Example.com',
        password: 'SecurePassword123!',
        firstName: 'John',
        lastName: 'Doe',
        phone: '+1 555 0100',
        verificationCode: otpCode,
      };

      const hashedPassword = '$2a$10$mocked';
      mockPrisma.user.findUnique.mockResolvedValueOnce(null);
      mockPrisma.emailVerificationCode.findFirst.mockResolvedValueOnce({
        id: 'otp-1',
        email: 'test@example.com',
        codeHash: otpHash,
        expiresAt: new Date(Date.now() + 600000),
        usedAt: null,
        attempts: 0,
      });
      mockPrisma.emailVerificationCode.update.mockResolvedValueOnce({});
      mockPrisma.candidate.findUnique.mockResolvedValueOnce(null);
      mockBcrypt.hash.mockResolvedValueOnce(hashedPassword);
      mockPrisma.user.create.mockResolvedValueOnce({
        id: 'user-123',
        email: 'test@example.com',
        password: hashedPassword,
        firstName: 'John',
        lastName: 'Doe',
        role: 'CANDIDATE',
        isActive: true,
        roleVersion: 1,
      });
      mockPrisma.candidate.create.mockResolvedValueOnce({
        id: 'cand-123',
        email: 'test@example.com',
      });
      mockPrisma.user.update.mockResolvedValueOnce({});
      mockGenerateToken.mockReturnValueOnce('mock-token-jwt');

      const result = await authService.register(input);

      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'test@example.com' },
      });
      expect(mockPrisma.emailVerificationCode.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'otp-1' } })
      );
      expect(mockBcrypt.hash).toHaveBeenCalledWith(input.password, 10);
      expect(result.user.role).toBe('CANDIDATE');
      expect(result.user.candidateId).toBe('cand-123');
      expect(result.token).toBe('mock-token-jwt');
    });

    it('should reuse an existing Candidate profile without duplicating', async () => {
      const otpCode = '771204';
      const otpHash = crypto.createHash('sha256').update(otpCode).digest('hex');

      mockPrisma.user.findUnique.mockResolvedValueOnce(null);
      mockPrisma.emailVerificationCode.findFirst.mockResolvedValueOnce({
        id: 'otp-2',
        email: 'reuse@example.com',
        codeHash: otpHash,
        expiresAt: new Date(Date.now() + 600000),
        usedAt: null,
        attempts: 0,
      });
      mockPrisma.emailVerificationCode.update.mockResolvedValueOnce({});
      mockPrisma.candidate.findUnique.mockResolvedValueOnce({ id: 'existing-cand-99' });
      mockPrisma.user.create.mockResolvedValueOnce({
        id: 'user-99',
        email: 'reuse@example.com',
        firstName: 'Jane',
        lastName: 'Doe',
        role: 'CANDIDATE',
        candidateId: 'existing-cand-99',
        isActive: true,
      });

      const result = await authService.register({
        email: 'reuse@example.com',
        password: 'SecurePassword123!',
        firstName: 'Jane',
        lastName: 'Doe',
        verificationCode: otpCode,
      });

      expect(mockPrisma.candidate.create).not.toHaveBeenCalled();
      expect(result.user.candidateId).toBe('existing-cand-99');
    });

    it('should send a random 6-digit verification code via email and store only its hash', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce(null);
      mockPrisma.emailVerificationCode.updateMany.mockResolvedValueOnce({ count: 0 });
      mockPrisma.emailVerificationCode.create.mockResolvedValueOnce({ id: 'otp-created' });

      const res = await authService.sendCandidateVerificationCode('NewCand@Example.com', 'Taylor');

      expect(res.success).toBe(true);
      expect(res.expiresInMinutes).toBe(10);
      expect(mockPrisma.emailVerificationCode.create).toHaveBeenCalledTimes(1);
      const createArg = mockPrisma.emailVerificationCode.create.mock.calls[0][0].data;
      expect(createArg.email).toBe('newcand@example.com');
      expect(createArg.codeHash).toMatch(/^[a-f0-9]{64}$/);
      expect(mockEmailService.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'newcand@example.com' })
      );
      const sentText = mockEmailService.sendEmail.mock.calls[0][0].text;
      expect(sentText).toMatch(/\b\d{6}\b/);
    });

    it('should reject candidate registration when OTP code is missing or wrong and increment attempts', async () => {
      await expect(
        authService.register({
          email: 'missingotp@example.com',
          password: 'SecurePassword123!',
          firstName: 'No',
          lastName: 'Code',
        })
      ).rejects.toThrow('Please verify your email address using the 6-digit code sent to your inbox.');

      const realCodeHash = crypto.createHash('sha256').update('654321').digest('hex');
      mockPrisma.user.findUnique.mockResolvedValueOnce(null);
      mockPrisma.emailVerificationCode.findFirst.mockResolvedValueOnce({
        id: 'otp-wrong',
        email: 'wrongotp@example.com',
        codeHash: realCodeHash,
        expiresAt: new Date(Date.now() + 600000),
        usedAt: null,
        attempts: 1,
      });
      mockPrisma.emailVerificationCode.update.mockResolvedValueOnce({});

      await expect(
        authService.register({
          email: 'wrongotp@example.com',
          password: 'SecurePassword123!',
          firstName: 'Wrong',
          lastName: 'Code',
          verificationCode: '111111',
        })
      ).rejects.toThrow('Incorrect verification code. Please check your email and try again.');

      expect(mockPrisma.emailVerificationCode.update).toHaveBeenCalledWith({
        where: { id: 'otp-wrong' },
        data: { attempts: 2 },
      });
    });

    it('should block public ADMIN registration attempts', async () => {
      await expect(
        authService.register({
          email: 'hacker@example.com',
          password: 'SecurePassword123!',
          firstName: 'Eve',
          lastName: 'Attacker',
          selectedRole: 'ADMIN',
        })
      ).rejects.toThrow(
        'Administrator accounts are managed by authorized system administrators. Please contact your administrator to request access.'
      );

      expect(mockPrisma.user.create).not.toHaveBeenCalled();
    });

    it('should create a PENDING_APPROVAL request without token for HR/Recruiter without invitation', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce(null);
      mockPrisma.user.create.mockResolvedValueOnce({
        id: 'pending-1',
        email: 'rec.req@example.com',
        firstName: 'Sam',
        lastName: 'Rec',
        role: 'CANDIDATE',
        requestedRole: 'RECRUITER',
        accountStatus: 'PENDING_APPROVAL',
        isActive: false,
      });

      const result = await authService.register({
        email: 'rec.req@example.com',
        password: 'SecurePassword123!',
        firstName: 'Sam',
        lastName: 'Rec',
        selectedRole: 'HR_RECRUITER',
      });

      expect(result.pendingApproval).toBe(true);
      expect(result.token).toBeUndefined();
      expect(mockGenerateToken).not.toHaveBeenCalled();
      expect(mockPrisma.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            role: 'CANDIDATE',
            requestedRole: 'RECRUITER',
            accountStatus: 'PENDING_APPROVAL',
            isActive: false,
          }),
        })
      );
    });

    it('should activate INTERVIEWER account immediately with valid invitation code', async () => {
      const code = 'INV-VALID12345';
      const tokenHash = crypto.createHash('sha256').update(code).digest('hex');
      mockPrisma.user.findUnique.mockResolvedValueOnce(null);
      mockPrisma.roleInvitation.findUnique.mockResolvedValueOnce({
        id: 'inv-1',
        email: 'panel@example.com',
        role: 'INTERVIEWER',
        tokenHash,
        invitedBy: 'admin@example.com',
        expiresAt: new Date(Date.now() + 86400000),
        acceptedAt: null,
        revokedAt: null,
      });
      mockPrisma.user.create.mockResolvedValueOnce({
        id: 'int-1',
        email: 'panel@example.com',
        firstName: 'Priya',
        lastName: 'Lead',
        role: 'INTERVIEWER',
        accountStatus: 'ACTIVE',
        isActive: true,
        roleVersion: 1,
      });
      mockPrisma.roleInvitation.update.mockResolvedValueOnce({});

      const result = await authService.register({
        email: 'panel@example.com',
        password: 'SecurePassword123!',
        firstName: 'Priya',
        lastName: 'Lead',
        selectedRole: 'INTERVIEWER',
        invitationCode: code,
      });

      expect(result.pendingApproval).toBe(false);
      expect(result.user.role).toBe('INTERVIEWER');
      expect(result.token).toBe('token-int-1-1d');
    });

    it('should reject weak passwords', async () => {
      await expect(
        authService.register({
          email: 'weak@example.com',
          password: 'password123',
          firstName: 'Weak',
          lastName: 'Pass',
        })
      ).rejects.toThrow('Your password does not meet the security requirements.');
    });

    it('should reject duplicate email', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'existing-user',
        email: 'duplicate@example.com',
      });

      await expect(
        authService.register({
          email: 'duplicate@example.com',
          password: 'SecurePassword123!',
          firstName: 'Jane',
          lastName: 'Smith',
        })
      ).rejects.toThrow('An account with this email address already exists.');

      expect(mockBcrypt.hash).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it.each(['CANDIDATE', 'HR', 'RECRUITER', 'INTERVIEWER', 'ADMIN'])(
      'should authenticate active %s users and return database role',
      async (role) => {
        const input: LoginInput = {
          email: `${role.toLowerCase()}@example.com`,
          password: 'CorrectPass123!',
          rememberMe: true,
        };

        mockPrisma.user.findUnique.mockResolvedValueOnce({
          id: `user-${role}`,
          email: input.email,
          password: '$2a$10$hashedpassword',
          firstName: 'Test',
          lastName: role,
          role,
          isActive: true,
          roleVersion: 2,
        });
        mockBcrypt.compare.mockResolvedValueOnce(true);

        const result = await authService.login(input);

        expect(result.user.role).toBe(role);
        expect(mockGenerateToken).toHaveBeenCalledWith(`user-${role}`, input.email, 2, true);
      }
    );

    it('should reject invalid password', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'user-999',
        email: 'user@example.com',
        password: '$2a$10$hashedpassword',
        isActive: true,
      });
      mockBcrypt.compare.mockResolvedValueOnce(false);

      await expect(
        authService.login({ email: 'user@example.com', password: 'wrongpassword' })
      ).rejects.toThrow('Invalid login credentials. Please try again.');

      expect(mockGenerateToken).not.toHaveBeenCalled();
    });

    it('should reject inactive user login', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'user-inactive',
        email: 'inactive@example.com',
        password: '$2a$10$hashedpassword',
        role: 'CANDIDATE',
        isActive: false,
      });
      mockBcrypt.compare.mockResolvedValueOnce(true);

      await expect(
        authService.login({ email: 'inactive@example.com', password: 'CorrectPass123!' })
      ).rejects.toThrow('Your account is inactive. Please contact an administrator.');
    });

    it('should reject role mismatch when Candidate tries to sign in as Administrator', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'cand-user-1',
        email: 'cand@example.com',
        password: '$2a$10$hashedpassword',
        role: 'CANDIDATE',
        accountStatus: 'ACTIVE',
        isActive: true,
        roleVersion: 1,
      });
      mockBcrypt.compare.mockResolvedValueOnce(true);

      await expect(
        authService.login({
          email: 'cand@example.com',
          password: 'CorrectPass123!',
          selectedRole: 'ADMIN',
        })
      ).rejects.toThrow(
        'Unable to sign in with the selected role. Please verify your credentials and role.'
      );
      expect(mockGenerateToken).not.toHaveBeenCalled();
    });

    it('should reject PENDING_APPROVAL user login without issuing session', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'pending-user-1',
        email: 'pending@example.com',
        password: '$2a$10$hashedpassword',
        role: 'CANDIDATE',
        accountStatus: 'PENDING_APPROVAL',
        isActive: false,
      });
      mockBcrypt.compare.mockResolvedValueOnce(true);

      await expect(
        authService.login({
          email: 'pending@example.com',
          password: 'CorrectPass123!',
          selectedRole: 'HR_RECRUITER',
        })
      ).rejects.toThrow('Your account request is pending administrator approval.');
      expect(mockGenerateToken).not.toHaveBeenCalled();
    });

    it('should never reveal which field failed (auth enumeration protection)', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce(null);
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'user',
        password: 'hashed',
        isActive: true,
      });
      mockBcrypt.compare.mockResolvedValue(false);

      const error1 = await authService
        .login({ email: 'notfound@example.com', password: 'CorrectPass123!' })
        .catch((e) => e.message);
      const error2 = await authService
        .login({ email: 'user@example.com', password: 'wrongpassword' })
        .catch((e) => e.message);

      expect(error1).toBe(error2);
    });
  });

  describe('forgotPassword & resetPassword', () => {
    it('should return generic message for unregistered emails without sending email', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce(null);

      const res = await authService.requestPasswordReset('nobody@example.com');
      expect(res.success).toBe(true);
      expect(mockPrisma.passwordResetToken.create).not.toHaveBeenCalled();
      expect(mockEmailService.sendEmail).not.toHaveBeenCalled();
    });

    it('should store only hashed reset token and send email for active users', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'user-1',
        email: 'user@example.com',
        firstName: 'Alice',
        isActive: true,
      });

      const res = await authService.requestPasswordReset('user@example.com');
      expect(res.success).toBe(true);
      expect(mockPrisma.passwordResetToken.updateMany).toHaveBeenCalled();
      expect(mockPrisma.passwordResetToken.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'user-1',
            tokenHash: expect.stringMatching(/^[a-f0-9]{64}$/),
          }),
        })
      );
      expect(mockEmailService.sendEmail).toHaveBeenCalled();
    });

    it('should reset password, increment roleVersion, and mark token used', async () => {
      const rawToken = 'a'.repeat(64);
      const expectedHash = crypto.createHash('sha256').update(rawToken).digest('hex');

      mockPrisma.passwordResetToken.findUnique.mockResolvedValueOnce({
        id: 'prt-1',
        userId: 'user-1',
        tokenHash: expectedHash,
        expiresAt: new Date(Date.now() + 600000),
        usedAt: null,
      });
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'user-1',
        email: 'user@example.com',
        isActive: true,
      });

      const res = await authService.resetPassword(rawToken, 'NewStrongPass123!');
      expect(res.success).toBe(true);
      expect(mockPrisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'user-1' },
          data: expect.objectContaining({
            roleVersion: { increment: 1 },
          }),
        })
      );
      expect(mockPrisma.passwordResetToken.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'prt-1' },
          data: expect.objectContaining({ usedAt: expect.any(Date) }),
        })
      );
    });

    it('should reject expired or already-used reset tokens', async () => {
      const rawToken = 'b'.repeat(64);

      // Expired token
      mockPrisma.passwordResetToken.findUnique.mockResolvedValueOnce({
        id: 'prt-exp',
        userId: 'user-1',
        expiresAt: new Date(Date.now() - 1000),
        usedAt: null,
      });

      await expect(
        authService.resetPassword(rawToken, 'NewStrongPass123!')
      ).rejects.toThrow('This password reset link is invalid or has expired.');

      // Already-used token
      mockPrisma.passwordResetToken.findUnique.mockResolvedValueOnce({
        id: 'prt-used',
        userId: 'user-1',
        expiresAt: new Date(Date.now() + 600000),
        usedAt: new Date(),
      });

      await expect(
        authService.resetPassword(rawToken, 'NewStrongPass123!')
      ).rejects.toThrow('This password reset link is invalid or has expired.');
    });
  });

  describe('getCurrentUser', () => {
    it('should return active user without password', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'user-111',
        email: 'user@example.com',
        firstName: 'John',
        lastName: 'Doe',
        role: 'RECRUITER',
        isActive: true,
      });

      const result = await authService.getCurrentUser('user-111');
      expect(result.email).toBe('user@example.com');
      expect(result.isActive).toBe(true);
    });

    it('should throw if user not found or inactive', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce(null);
      await expect(authService.getCurrentUser('nonexistent-user')).rejects.toThrow('User not found');

      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'inactive-1',
        isActive: false,
      });
      await expect(authService.getCurrentUser('inactive-1')).rejects.toThrow('User not found');
    });
  });

  describe('updateProfile (avatar & profile fields)', () => {
    it('updates user avatar data URL and allows clearing it cleanly', async () => {
      const sampleAvatar = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-ava-1',
        isActive: true,
      });
      mockPrisma.user.update.mockResolvedValueOnce({
        id: 'user-ava-1',
        email: 'user@example.com',
        firstName: 'Ava',
        lastName: 'Recruiter',
        role: 'RECRUITER',
        avatar: sampleAvatar,
        isActive: true,
      });

      const saved = await authService.updateProfile('user-ava-1', { avatar: sampleAvatar });
      expect(mockPrisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'user-ava-1' },
          data: expect.objectContaining({ avatar: sampleAvatar }),
        })
      );
      expect(saved.avatar).toBe(sampleAvatar);

      mockPrisma.user.update.mockResolvedValueOnce({
        id: 'user-ava-1',
        email: 'user@example.com',
        firstName: 'Ava',
        lastName: 'Recruiter',
        role: 'RECRUITER',
        avatar: null,
        isActive: true,
      });
      const cleared = await authService.updateProfile('user-ava-1', { avatar: null });
      expect(cleared.avatar).toBeNull();
    });

    it('syncs updated firstName, lastName, and phone to linked Candidate record', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'user-cand-1',
        email: 'cand@example.com',
        role: 'CANDIDATE',
        candidateId: 'cand-profile-1',
        isActive: true,
      });
      mockPrisma.user.update.mockResolvedValueOnce({
        id: 'user-cand-1',
        email: 'cand@example.com',
        firstName: 'Maya',
        lastName: 'Lin',
        phone: '+1 555 234 5678',
        role: 'CANDIDATE',
        candidateId: 'cand-profile-1',
        isActive: true,
      });
      mockPrisma.candidate.updateMany.mockResolvedValueOnce({ count: 1 });

      const updated = await authService.updateProfile('user-cand-1', {
        firstName: '  Maya  ',
        lastName: ' Lin ',
        phone: '+1 555 234 5678',
      });

      expect(updated.firstName).toBe('Maya');
      expect(updated.lastName).toBe('Lin');
      expect(mockPrisma.candidate.updateMany).toHaveBeenCalledWith({
        where: { id: 'cand-profile-1' },
        data: {
          firstName: 'Maya',
          lastName: 'Lin',
          phone: '+1 555 234 5678',
        },
      });
    });
  });
});

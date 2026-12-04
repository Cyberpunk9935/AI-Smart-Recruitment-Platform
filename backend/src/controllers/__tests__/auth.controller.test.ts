import { AuthController } from '../auth.controller';
import authService from '@services/auth.service';
import { AUTH_COOKIE_NAME } from '@middleware/auth';

jest.mock('@services/auth.service', () => ({
  __esModule: true,
  default: {
    register: jest.fn(),
    login: jest.fn(),
    getCurrentUser: jest.fn(),
    requestPasswordReset: jest.fn(),
    validateResetToken: jest.fn(),
    resetPassword: jest.fn(),
  },
}));

describe('AuthController', () => {
  let controller: AuthController;
  let mockRes: any;

  beforeEach(() => {
    jest.clearAllMocks();
    controller = new AuthController();
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
      cookie: jest.fn().mockReturnThis(),
      clearCookie: jest.fn().mockReturnThis(),
    };
  });

  it('should reject public registration attempts specifying privileged role (403)', async () => {
    const req: any = {
      body: {
        email: 'escalate@example.com',
        password: 'StrongPassword123!',
        firstName: 'Eve',
        lastName: 'Escalator',
        role: 'ADMIN',
      },
    };

    await controller.register(req, mockRes);

    expect(mockRes.status).toHaveBeenCalledWith(403);
    expect(authService.register).not.toHaveBeenCalled();
  });

  it('should set httpOnly auth cookie on login with rememberMe', async () => {
    (authService.login as jest.Mock).mockResolvedValueOnce({
      user: { id: 'u1', email: 'a@b.com', role: 'HR' },
      token: 'jwt-123',
    });

    const req: any = {
      body: {
        email: 'a@b.com',
        password: 'StrongPassword123!',
        rememberMe: true,
      },
    };

    await controller.login(req, mockRes);

    expect(mockRes.cookie).toHaveBeenCalledWith(
      AUTH_COOKIE_NAME,
      'jwt-123',
      expect.objectContaining({
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 30 * 24 * 60 * 60 * 1000,
      })
    );
    expect(mockRes.status).toHaveBeenCalledWith(200);
  });

  it('should not set auth cookie when registration creates a pending approval request', async () => {
    (authService.register as jest.Mock).mockResolvedValueOnce({
      pendingApproval: true,
      message: 'Your access request has been submitted and is pending administrator approval.',
      user: { id: 'p1', email: 'rec@example.com', role: 'CANDIDATE', accountStatus: 'PENDING_APPROVAL' },
    });

    const req: any = {
      body: {
        email: 'rec@example.com',
        password: 'StrongPassword123!',
        firstName: 'Sam',
        lastName: 'Recruiter',
        selectedRole: 'HR_RECRUITER',
      },
    };

    await controller.register(req, mockRes);

    expect(mockRes.cookie).not.toHaveBeenCalled();
    expect(mockRes.status).toHaveBeenCalledWith(201);
  });

  it('should clear httpOnly auth cookie on logout', async () => {
    await controller.logout({} as any, mockRes);

    expect(mockRes.clearCookie).toHaveBeenCalledWith(
      AUTH_COOKIE_NAME,
      expect.objectContaining({ httpOnly: true, path: '/' })
    );
    expect(mockRes.status).toHaveBeenCalledWith(200);
  });
});

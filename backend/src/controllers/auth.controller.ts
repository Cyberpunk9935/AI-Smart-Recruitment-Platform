import { Request, Response } from 'express';
import { AuthRequest, clearAuthCookie, setAuthCookie } from '@middleware/auth';
import authService from '@services/auth.service';
import {
  forgotPasswordSchema,
  loginSchema,
  optionalPhoneSchema,
  registerSchema,
  resetPasswordSchema,
  sendVerificationCodeSchema,
} from '../validators';
import { z } from 'zod';

export class AuthController {
  async register(req: AuthRequest, res: Response) {
    try {
      const rawRole = req.body?.selectedRole || req.body?.role;
      const hasInvitationCode =
        typeof req.body?.invitationCode === 'string' && req.body.invitationCode.trim().length > 0;

      if (rawRole === 'ADMIN') {
        return res.status(403).json({
          success: false,
          error:
            'Administrator accounts are managed by authorized system administrators. Please contact your administrator to request access.',
        });
      }

      if (req.body?.role && req.body.role !== 'CANDIDATE' && !req.body?.selectedRole) {
        return res.status(403).json({
          success: false,
          error: 'Public registration is restricted to Candidate accounts only.',
        });
      }

      const validated = registerSchema.parse(req.body);
      const result = await authService.register({
        ...validated,
        role: req.body?.selectedRole ? undefined : 'CANDIDATE',
        ...(hasInvitationCode ? { invitationCode: req.body.invitationCode } : {}),
      });

      if (result.token && !result.pendingApproval) {
        setAuthCookie(res, result.token, false);
      }

      res.status(201).json({
        success: true,
        message:
          result.message ||
          (result.pendingApproval
            ? 'Your access request has been submitted and is pending administrator approval.'
            : 'Account created successfully.'),
        data: result,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: error.errors[0]?.message || 'Validation error',
          details: error.errors,
        });
      }

      const statusCode = error?.statusCode || 400;
      res.status(statusCode).json({
        success: false,
        error: error.message || 'Registration failed',
      });
    }
  }

  async sendVerificationCode(req: Request, res: Response) {
    try {
      const { email, firstName } = sendVerificationCodeSchema.parse(req.body || {});
      const result = await authService.sendCandidateVerificationCode(email, firstName);
      res.status(200).json({ success: true, data: result });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: error.errors[0]?.message || 'Please enter a valid email address.',
        });
      }
      const statusCode = error?.statusCode || 400;
      res.status(statusCode).json({
        success: false,
        error: error.message || 'Failed to send verification code.',
      });
    }
  }

  async validateInvitation(req: Request, res: Response) {
    try {
      const code = typeof req.query.code === 'string' ? req.query.code : '';
      const email = typeof req.query.email === 'string' ? req.query.email : undefined;
      const result = await authService.validateInvitation(code, email);
      res.status(200).json({ success: true, data: result });
    } catch {
      res.status(200).json({ success: true, data: { valid: false } });
    }
  }

  async login(req: AuthRequest, res: Response) {
    try {
      const validated = loginSchema.parse(req.body);
      const result = await authService.login(validated);

      setAuthCookie(res, result.token, Boolean(validated.rememberMe));

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: error.errors[0]?.message || 'Validation error',
          details: error.errors,
        });
      }

      const statusCode = error?.statusCode || 401;
      res.status(statusCode).json({
        success: false,
        error: error.message || 'Invalid login credentials. Please try again.',
      });
    }
  }

  async logout(_req: Request, res: Response) {
    clearAuthCookie(res);
    res.status(200).json({
      success: true,
      message: 'Signed out successfully.',
    });
  }

  async getCurrentUser(req: AuthRequest, res: Response) {
    try {
      if (!req.userId) {
        return res.status(401).json({
          success: false,
          error: 'Your session has expired. Please sign in again.',
        });
      }

      const user = await authService.getCurrentUser(req.userId);

      res.status(200).json({
        success: true,
        data: user,
      });
    } catch (error: any) {
      res.status(404).json({
        success: false,
        error: error.message || 'User not found',
      });
    }
  }

  async updateProfile(req: AuthRequest, res: Response) {
    try {
      if (!req.userId) {
        return res.status(401).json({
          success: false,
          error: 'Unauthorized',
        });
      }

      const avatarSchema = z
        .string()
        .trim()
        .max(350_000, 'Profile picture exceeds maximum allowed size')
        .refine(
          (val) =>
            val === '' ||
            /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(val) ||
            /^https?:\/\/.+/i.test(val),
          'Profile picture must be a valid PNG, JPEG, WEBP, or GIF image'
        )
        .nullable()
        .optional();

      const schema = z.object({
        firstName: z.string().trim().min(1, 'First name is required').max(100).optional(),
        lastName: z.string().trim().min(1, 'Last name is required').max(100).optional(),
        phone: optionalPhoneSchema.nullable(),
        company: z.string().trim().max(150).nullable().optional(),
        avatar: avatarSchema,
      });

      const validated = schema.parse(req.body);
      const user = await authService.updateProfile(req.userId, validated);

      res.status(200).json({
        success: true,
        message: 'Profile updated successfully.',
        data: user,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: error.errors[0]?.message || 'Validation error',
          details: error.errors,
        });
      }
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to update profile',
      });
    }
  }

  async changePassword(req: AuthRequest, res: Response) {
    try {
      if (!req.userId) {
        return res.status(401).json({
          success: false,
          error: 'Unauthorized',
        });
      }

      const schema = z.object({
        currentPassword: z.string().min(1, 'Current password is required'),
        newPassword: z.string().min(8, 'New password must be at least 8 characters'),
      });

      const validated = schema.parse(req.body);
      const result = await authService.changePassword(
        req.userId,
        validated.currentPassword,
        validated.newPassword
      );

      setAuthCookie(res, result.token, false);

      res.status(200).json({
        success: true,
        message: result.message,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: error.errors[0]?.message || 'Invalid password input',
          details: error.errors,
        });
      }
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to update password',
      });
    }
  }

  async forgotPassword(req: Request, res: Response) {
    try {
      const validated = forgotPasswordSchema.parse(req.body);
      const result = await authService.requestPasswordReset(validated.email);
      res.status(200).json(result);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: error.errors[0]?.message || 'Please enter a valid email address.',
        });
      }

      res.status(400).json({
        success: false,
        error: 'Unable to process password reset request right now.',
      });
    }
  }

  async validateResetToken(req: Request, res: Response) {
    try {
      const token = typeof req.query.token === 'string' ? req.query.token : '';
      const result = await authService.validateResetToken(token);
      res.status(200).json({ success: true, data: result });
    } catch {
      res.status(200).json({ success: true, data: { valid: false } });
    }
  }

  async resetPassword(req: Request, res: Response) {
    try {
      const validated = resetPasswordSchema.parse(req.body);
      const result = await authService.resetPassword(validated.token, validated.password);
      clearAuthCookie(res);
      res.status(200).json(result);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: error.errors[0]?.message || 'Your password does not meet the security requirements.',
        });
      }

      res.status(400).json({
        success: false,
        error: error.message || 'This password reset link is invalid or has expired.',
      });
    }
  }
}

export default new AuthController();

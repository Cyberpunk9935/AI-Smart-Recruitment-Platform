import { Router } from 'express';
import authController from '@controllers/auth.controller';
import { authMiddleware } from '@middleware/auth';
import { authRateLimit, passwordResetRateLimit } from '@middleware/rateLimit';

const router = Router();

// Public routes (rate-limited)
router.post('/send-verification-code', authRateLimit, (req, res) =>
  authController.sendVerificationCode(req, res)
);
router.post('/register', authRateLimit, (req, res) => authController.register(req, res));
router.post('/login', authRateLimit, (req, res) => authController.login(req, res));
router.post('/logout', (req, res) => authController.logout(req, res));
router.post('/forgot-password', passwordResetRateLimit, (req, res) =>
  authController.forgotPassword(req, res)
);
router.get('/reset-password/validate', (req, res) =>
  authController.validateResetToken(req, res)
);
router.get('/invitations/validate', (req, res) =>
  authController.validateInvitation(req, res)
);
router.post('/reset-password', passwordResetRateLimit, (req, res) =>
  authController.resetPassword(req, res)
);

// Protected routes
router.get('/me', authMiddleware, (req, res) => authController.getCurrentUser(req, res));
router.put('/me', authMiddleware, (req, res) => authController.updateProfile(req, res));
router.post('/change-password', authMiddleware, (req, res) =>
  authController.changePassword(req, res)
);

export default router;

import { Router } from 'express';
import communicationController from '@controllers/communication.controller';
import { authMiddleware } from '@middleware/auth';

const router = Router();

// All communication routes require authentication
router.use(authMiddleware);

// Communication routes
router.post('/send', (req, res) => communicationController.sendEmail(req, res));
router.post('/preview', (req, res) => communicationController.previewEmail(req, res));
router.get('/templates', (req, res) => communicationController.getTemplates(req, res));
router.get('/calendar/:interviewId/ics', (req, res) => communicationController.downloadCalendarInvite(req, res));
router.get('/calendar/:interviewId/links', (req, res) => communicationController.getCalendarLinks(req, res));
router.get('/history', (req, res) => communicationController.getHistory(req, res));

export default router;

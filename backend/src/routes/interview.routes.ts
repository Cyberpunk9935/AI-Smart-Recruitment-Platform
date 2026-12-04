import { Router } from 'express';
import interviewController from '@controllers/interview.controller';
import { authMiddleware } from '@middleware/auth';
import { requireRole } from '@middleware/authorization';

const router = Router();
const staffRoles = requireRole('HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN');

// All interview routes require authentication
router.use(authMiddleware);

// Interview routes
router.post(
  '/generate-playbook',
  requireRole('HR', 'RECRUITER', 'HIRING_MANAGER', 'INTERVIEWER', 'ADMIN'),
  (req, res) => interviewController.generatePlaybook(req, res)
);
router.post('/', staffRoles, (req, res) => interviewController.scheduleInterview(req, res));
router.get(
  '/interviewers',
  requireRole('HR', 'RECRUITER', 'HIRING_MANAGER', 'INTERVIEWER', 'ADMIN'),
  (req, res) => interviewController.getAvailableInterviewers(req, res)
);
router.get('/', (req, res) => interviewController.getInterviews(req, res));
router.get('/:id', (req, res) => interviewController.getInterviewById(req, res));
router.put('/:id', staffRoles, (req, res) => interviewController.updateInterview(req, res));
router.post(
  '/:id/feedback',
  requireRole('INTERVIEWER', 'HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN'),
  (req, res) => interviewController.submitFeedback(req, res)
);
router.delete('/:id', staffRoles, (req, res) => interviewController.deleteInterview(req, res));

export default router;

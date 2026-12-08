import { Router } from 'express';
import onboardingController from '@controllers/onboarding.controller';
import { authMiddleware } from '@middleware/auth';
import { requireRole } from '@middleware/authorization';
import uploadResume from '@middleware/upload';

const router = Router();
const staffRoles = requireRole('HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN');

router.use(authMiddleware);

// Onboarding document compliance endpoints (placed before /:id route)
router.get(
  '/documents',
  requireRole('CANDIDATE', 'HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN'),
  (req, res) => onboardingController.listDocuments(req, res)
);
router.post(
  '/documents',
  requireRole('CANDIDATE', 'ADMIN'),
  uploadResume.single('file'),
  (req, res) => onboardingController.uploadDocument(req, res)
);
router.get(
  '/documents/:id/download',
  requireRole('CANDIDATE', 'HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN'),
  (req, res) => onboardingController.downloadDocument(req, res)
);
router.patch('/documents/:id', staffRoles, (req, res) =>
  onboardingController.reviewDocument(req, res)
);

router.get('/', requireRole('CANDIDATE', 'HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN'), (req, res) =>
  onboardingController.listPlans(req, res)
);
router.post('/', staffRoles, (req, res) => onboardingController.createPlan(req, res));
router.post('/from-application/:applicationId', staffRoles, (req, res) =>
  onboardingController.createFromApplication(req, res)
);
router.get('/:id', requireRole('CANDIDATE', 'HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN'), (req, res) =>
  onboardingController.getPlanById(req, res)
);
router.patch('/tasks/:taskId', staffRoles, (req, res) =>
  onboardingController.updateTaskStatus(req, res)
);
router.post('/:id/mentor', staffRoles, (req, res) => onboardingController.assignMentor(req, res));
router.post('/:id/welcome', staffRoles, (req, res) =>
  onboardingController.sendWelcomePackage(req, res)
);

export default router;

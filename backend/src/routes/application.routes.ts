import { Router } from 'express';
import applicationController from '@controllers/application.controller';
import { authMiddleware } from '@middleware/auth';
import { requireRole } from '@middleware/authorization';

const router = Router();
const staffRoles = requireRole('HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN');

// All application routes require authentication
router.use(authMiddleware);

// Application routes
router.post(
  '/',
  requireRole('CANDIDATE', 'HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN'),
  (req, res) => applicationController.createApplication(req, res)
);
router.get('/', (req, res) => applicationController.getApplications(req, res));
router.get('/:id', (req, res) => applicationController.getApplicationById(req, res));
router.put('/:id', staffRoles, (req, res) => applicationController.updateApplication(req, res));
router.delete('/:id', staffRoles, (req, res) => applicationController.deleteApplication(req, res));

export default router;

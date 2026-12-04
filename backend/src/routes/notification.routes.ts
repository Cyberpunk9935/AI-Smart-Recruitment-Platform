import { Router } from 'express';
import notificationController from '@controllers/notification.controller';
import { authMiddleware } from '@middleware/auth';
import { requireRole } from '@middleware/authorization';

const router = Router();
const staffRoles = requireRole('HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN');

router.use(authMiddleware);

router.get('/', (req, res) => notificationController.list(req, res));
router.get('/sla-summary', staffRoles, (req, res) =>
  notificationController.getSlaSummary(req, res)
);
router.post('/sla-scan', staffRoles, (req, res) =>
  notificationController.runSlaScan(req, res)
);
router.patch('/read-all', (req, res) => notificationController.markAllAsRead(req, res));
router.patch('/:id/read', (req, res) => notificationController.markAsRead(req, res));

export default router;

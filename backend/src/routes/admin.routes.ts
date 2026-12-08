import { Router } from 'express';
import adminController from '@controllers/admin.controller';
import { authMiddleware } from '@middleware/auth';
import { requireRole } from '@middleware/authorization';

const router = Router();

// Authenticated routes
router.use(authMiddleware);

// HR + Admin compliance & audit read/export access
router.get('/compliance-logs', requireRole('HR', 'ADMIN'), (req, res) =>
  adminController.listAuditLogs(req, res)
);
router.get('/compliance-export', requireRole('HR', 'ADMIN'), (req, res) =>
  adminController.exportComplianceReport(req, res)
);

// All remaining admin routes strictly require ADMIN role
router.use(requireRole('ADMIN'));

router.get('/overview', (req, res) => adminController.getOverview(req, res));
router.get('/users', (req, res) => adminController.listUsers(req, res));
router.patch('/users/:id/role', (req, res) => adminController.updateUserRole(req, res));
router.patch('/users/:id/status', (req, res) => adminController.updateUserStatus(req, res));

router.get('/access-requests', (req, res) => adminController.listAccessRequests(req, res));
router.post('/access-requests/:id/approve', (req, res) =>
  adminController.approveAccessRequest(req, res)
);
router.post('/access-requests/:id/reject', (req, res) =>
  adminController.rejectAccessRequest(req, res)
);

router.get('/invitations', (req, res) => adminController.listInvitations(req, res));
router.post('/invitations', (req, res) => adminController.createInvitation(req, res));
router.post('/invitations/:id/resend', (req, res) => adminController.resendInvitation(req, res));
router.delete('/invitations/:id', (req, res) => adminController.revokeInvitation(req, res));

router.get('/audit-logs', (req, res) => adminController.listAuditLogs(req, res));
router.get('/organizations', (req, res) => adminController.listOrganizations(req, res));
router.get('/permissions', (req, res) => adminController.getPermissionMatrix(req, res));

router.get('/skill-update-requests', (req, res) => adminController.listSkillUpdateRequests(req, res));
router.post('/skill-update-requests/:id/approve', (req, res) =>
  adminController.approveSkillUpdateRequest(req, res)
);
router.post('/skill-update-requests/:id/reject', (req, res) =>
  adminController.rejectSkillUpdateRequest(req, res)
);

export default router;

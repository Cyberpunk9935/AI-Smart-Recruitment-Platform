import { Router } from 'express';
import assessmentController from '@controllers/assessment.controller';
import { authMiddleware } from '@middleware/auth';
import { requireRole } from '@middleware/authorization';

const router = Router();
const staffRoles = requireRole('HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN');

// Public tokenized candidate assessment runner endpoints
router.get('/portal/:token', (req, res) => assessmentController.getPortalSession(req, res));
router.post('/portal/:token/submit', (req, res) =>
  assessmentController.submitPortalAssessment(req, res)
);

// Authenticated endpoints
router.use(authMiddleware);

router.get('/my', requireRole('CANDIDATE', 'ADMIN'), (req, res) =>
  assessmentController.listMyAssessments(req, res)
);
router.post('/self-test/start', requireRole('CANDIDATE', 'ADMIN'), (req, res) =>
  assessmentController.startSelfSkillTest(req, res)
);
router.post('/self-test/submit', requireRole('CANDIDATE', 'ADMIN'), (req, res) =>
  assessmentController.submitSelfSkillTest(req, res)
);
router.get('/', staffRoles, (req, res) => assessmentController.listAssessments(req, res));
router.post('/assign', staffRoles, (req, res) => assessmentController.assignAssessment(req, res));

export default router;

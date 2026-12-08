import { Router } from 'express';
import screeningController from '@controllers/screening.controller';
import { authMiddleware } from '@middleware/auth';
import { requireRole } from '@middleware/authorization';

const router = Router();
const staffRoles = requireRole('HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN');
const staffOrInterviewerRoles = requireRole(
  'HR',
  'RECRUITER',
  'HIRING_MANAGER',
  'INTERVIEWER',
  'ADMIN'
);

// All screening routes require authentication
router.use(authMiddleware);

// Screening routes
router.get('/', staffOrInterviewerRoles, (req, res) =>
  screeningController.getAllScreenings(req, res)
);
router.post('/screen', staffOrInterviewerRoles, (req, res) =>
  screeningController.screenCandidate(req, res)
);
router.post('/compare', staffOrInterviewerRoles, (req, res) =>
  screeningController.compareCandidates(req, res)
);
router.post('/job/:jobId/screen-all', staffRoles, (req, res) =>
  screeningController.screenAllApplicantsForJob(req, res)
);
router.get('/job/:jobId', staffOrInterviewerRoles, (req, res) =>
  screeningController.getScreeningsByJob(req, res)
);
router.get('/candidate/:candidateId', (req, res) =>
  screeningController.getScreeningsByCandidate(req, res)
);
router.get('/:id', (req, res) => screeningController.getScreeningById(req, res));

export default router;

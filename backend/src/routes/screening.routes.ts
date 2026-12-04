import { Router } from 'express';
import screeningController from '@controllers/screening.controller';
import { authMiddleware } from '@middleware/auth';
import { requireRole } from '@middleware/authorization';

const router = Router();
const staffRoles = requireRole('HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN');

// All screening routes require authentication
router.use(authMiddleware);

// Screening routes
router.get('/', staffRoles, (req, res) => screeningController.getAllScreenings(req, res));
router.post('/screen', staffRoles, (req, res) => screeningController.screenCandidate(req, res));
router.post('/compare', staffRoles, (req, res) => screeningController.compareCandidates(req, res));
router.post('/job/:jobId/screen-all', staffRoles, (req, res) =>
  screeningController.screenAllApplicantsForJob(req, res)
);
router.get('/job/:jobId', staffRoles, (req, res) => screeningController.getScreeningsByJob(req, res));
router.get('/candidate/:candidateId', (req, res) =>
  screeningController.getScreeningsByCandidate(req, res)
);
router.get('/:id', (req, res) => screeningController.getScreeningById(req, res));

export default router;

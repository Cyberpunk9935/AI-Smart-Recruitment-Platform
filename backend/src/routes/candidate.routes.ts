import { Router } from 'express';
import candidateController from '@controllers/candidate.controller';
import { authMiddleware } from '@middleware/auth';
import { requireRole } from '@middleware/authorization';
import uploadResume from '@middleware/upload';

const router = Router();
const staffRoles = requireRole('HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN');

// All candidate routes require authentication
router.use(authMiddleware);

// Candidate self-service profile routes
router.get('/me', (req, res) => candidateController.getMyCandidateProfile(req, res));
router.put('/me', (req, res) => candidateController.updateMyCandidateProfile(req, res));
router.get(
  '/me/career-explorer',
  requireRole('CANDIDATE', 'ADMIN'),
  (req, res) => candidateController.getMyCareerExplorer(req, res)
);
router.get(
  '/me/career-explorer/roles/:roleId/jobs',
  requireRole('CANDIDATE', 'ADMIN'),
  (req, res) => candidateController.getMyCareerRoleJobs(req, res)
);
router.get(
  '/me/ats-fit/:jobId',
  requireRole('CANDIDATE', 'ADMIN'),
  (req, res) => candidateController.getMyAtsFitCheck(req, res)
);
router.get('/me/skill-status', (req, res) => candidateController.getMySkillStatus(req, res));
router.post('/me/confirm-skills', (req, res) => candidateController.confirmMySkills(req, res));
router.post('/me/request-skill-update', (req, res) => candidateController.requestSkillUpdate(req, res));
router.get('/me/saved-jobs', (req, res) => candidateController.getMySavedJobs(req, res));
router.post('/me/saved-jobs/:jobId', (req, res) => candidateController.toggleSavedJob(req, res));

// Resume upload & AI parsing routes
router.post(
  '/parse-resume',
  requireRole('CANDIDATE', 'HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN'),
  uploadResume.single('resume'),
  (req, res) => candidateController.parseResume(req, res)
);
router.post(
  '/upload-resume',
  requireRole('CANDIDATE', 'HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN'),
  uploadResume.single('resume'),
  (req, res) => candidateController.uploadAndCreateCandidate(req, res)
);

// Candidate CRUD routes
router.post('/', staffRoles, (req, res) => candidateController.createCandidate(req, res));
router.get(
  '/',
  requireRole('HR', 'RECRUITER', 'HIRING_MANAGER', 'INTERVIEWER', 'ADMIN'),
  (req, res) => candidateController.getCandidates(req, res)
);
router.get('/search', staffRoles, (req, res) => candidateController.searchCandidates(req, res));
router.get('/:id', (req, res) => candidateController.getCandidateById(req, res));
router.put(
  '/:id',
  requireRole('CANDIDATE', 'HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN'),
  (req, res) => candidateController.updateCandidate(req, res)
);
router.delete('/:id', staffRoles, (req, res) => candidateController.deleteCandidate(req, res));

export default router;

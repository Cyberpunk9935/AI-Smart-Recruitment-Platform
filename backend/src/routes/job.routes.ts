import { Router } from 'express';
import jobController from '@controllers/job.controller';
import { authMiddleware } from '@middleware/auth';
import { requireRole } from '@middleware/authorization';

const router = Router();

// All job routes require authentication
router.use(authMiddleware);

// Job routes
router.post('/ai-draft', requireRole('HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN'), (req, res) =>
  jobController.generateAiDraft(req, res)
);
router.post('/', requireRole('HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN'), (req, res) =>
  jobController.createJob(req, res)
);
router.get('/', (req, res) => jobController.getJobs(req, res));
router.get('/search', (req, res) => jobController.searchJobs(req, res));
router.get('/:id', (req, res) => jobController.getJobById(req, res));
router.put('/:id', requireRole('HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN'), (req, res) =>
  jobController.updateJob(req, res)
);
router.patch('/:id/status', requireRole('HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN'), (req, res) =>
  jobController.updateJobStatus(req, res)
);
router.delete('/:id', requireRole('HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN'), (req, res) =>
  jobController.deleteJob(req, res)
);

export default router;

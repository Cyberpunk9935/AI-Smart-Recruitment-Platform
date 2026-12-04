import { Router } from 'express';
import publicController from '@controllers/public.controller';
import { uploadResume } from '@middleware/upload';

const router = Router();

// Public unauthenticated career board endpoints
router.get('/jobs', (req, res) => publicController.listOpenJobs(req, res));
router.get('/jobs/:id', (req, res) => publicController.getOpenJobById(req, res));
router.post('/jobs/:id/parse-resume', uploadResume.single('resume'), (req, res) =>
  publicController.parsePublicResume(req, res)
);
router.post('/jobs/:id/apply', uploadResume.single('resume'), (req, res) =>
  publicController.applyToOpenJob(req, res)
);

export default router;

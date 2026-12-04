import { Router } from 'express';
import analyticsController from '@controllers/analytics.controller';
import { authMiddleware } from '@middleware/auth';
import { requireRole } from '@middleware/authorization';

const router = Router();
const staffRoles = requireRole('HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN');

router.use(authMiddleware);

// Role-scoped analytics for Candidate and Interviewer
router.get('/candidate', requireRole('CANDIDATE', 'ADMIN'), (req, res) =>
  analyticsController.getCandidateAnalytics(req, res)
);
router.get('/interviewer', requireRole('INTERVIEWER', 'ADMIN'), (req, res) =>
  analyticsController.getInterviewerAnalytics(req, res)
);

// System / Recruitment Analytics (HR, Recruiter, Admin)
router.get('/dashboard', staffRoles, (req, res) =>
  analyticsController.getDashboardSummary(req, res)
);
router.get('/summary', staffRoles, (req, res) =>
  analyticsController.getDashboardSummary(req, res)
);
router.get('/funnel', staffRoles, (req, res) => analyticsController.getFunnelMetrics(req, res));
router.get('/time-to-hire', staffRoles, (req, res) =>
  analyticsController.getTimeToHireMetrics(req, res)
);
router.get('/cost-per-hire', staffRoles, (req, res) =>
  analyticsController.getCostPerHireMetrics(req, res)
);
router.get('/quality', staffRoles, (req, res) => analyticsController.getQualityMetrics(req, res));
router.get('/diversity', staffRoles, (req, res) =>
  analyticsController.getDiversityMetrics(req, res)
);
router.get('/pipeline', staffRoles, (req, res) =>
  analyticsController.getPipelineMetrics(req, res)
);
router.get('/funnel-timeline', staffRoles, (req, res) =>
  analyticsController.getFunnelTimeSeries(req, res)
);
router.get('/export', staffRoles, (req, res) => analyticsController.exportAnalytics(req, res));

export default router;

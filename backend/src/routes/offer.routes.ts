import { Router } from 'express';
import offerController from '@controllers/offer.controller';
import { authMiddleware } from '@middleware/auth';
import { requireRole } from '@middleware/authorization';

const router = Router();
const staffRoles = requireRole('HR', 'RECRUITER', 'HIRING_MANAGER', 'ADMIN');

// Offer & Compensation Routes (authenticated staff only)
router.post('/benchmark', authMiddleware, staffRoles, (req, res) =>
  offerController.calculateBenchmark(req, res)
);
router.post('/generate', authMiddleware, staffRoles, (req, res) =>
  offerController.generateOffer(req, res)
);
router.post('/extend', authMiddleware, staffRoles, (req, res) =>
  offerController.extendOffer(req, res)
);
router.post('/risk-analysis', authMiddleware, staffRoles, (req, res) =>
  offerController.analyzeRisk(req, res)
);

// Public Candidate Offer Portal Routes (token-based, no auth required)
router.get('/portal/:token', (req, res) => offerController.getOfferPortal(req, res));
router.post('/portal/:token/respond', (req, res) => offerController.respondToOffer(req, res));

export default router;

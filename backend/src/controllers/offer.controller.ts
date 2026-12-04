import { Response } from 'express';
import { AuthRequest } from '@middleware/auth';
import offerService from '@services/offer.service';
import { z } from 'zod';

const calculateBenchmarkSchema = z.object({
  candidateId: z.string().min(1, 'Candidate ID is required'),
  jobId: z.string().optional(),
  applicationId: z.string().optional(),
});

const generateOfferSchema = z.object({
  candidateId: z.string().min(1, 'Candidate ID is required'),
  jobId: z.string().optional(),
  applicationId: z.string().optional(),
  tier: z.enum(['CONSERVATIVE', 'COMPETITIVE', 'AGGRESSIVE', 'CUSTOM']).optional(),
  customCompensation: z
    .object({
      baseSalary: z.number().positive().optional(),
      signingBonus: z.number().min(0).optional(),
      bonusPercentage: z.number().min(0).max(100).optional(),
      equityValue: z.number().min(0).optional(),
      equitySharesOrUnits: z.string().optional(),
      equityVestingSchedule: z.string().optional(),
    })
    .optional(),
  startDate: z.string().optional(),
  expirationDate: z.string().optional(),
  reportingManager: z.string().optional(),
  managerTitle: z.string().optional(),
  workModel: z.enum(['REMOTE', 'HYBRID', 'ON_SITE']).optional(),
  officeLocation: z.string().optional(),
  additionalClauses: z.array(z.string()).optional(),
});

const extendOfferSchema = z
  .object({
    applicationId: z.string().optional(),
    candidateId: z.string().optional(),
    jobId: z.string().optional(),
    offerDetails: z.any(),
    notes: z.string().optional(),
    sendEmail: z.boolean().optional(),
    recruiterName: z.string().optional(),
  })
  .refine(
    (d) => Boolean(d.applicationId || (d.candidateId && d.jobId)),
    {
      message: 'Either applicationId or candidateId and jobId are required to extend an offer',
      path: ['applicationId'],
    }
  );

const offerResponseSchema = z.object({
  action: z.enum(['ACCEPT', 'DECLINE']),
  candidateName: z.string().optional(),
  signatureDataUrl: z.string().optional(),
  feedback: z.string().optional(),
});

const analyzeRiskSchema = z.object({
  candidateId: z.string().min(1, 'Candidate ID is required'),
  jobId: z.string().optional(),
  applicationId: z.string().optional(),
  tier: z.enum(['CONSERVATIVE', 'COMPETITIVE', 'AGGRESSIVE', 'CUSTOM']).optional(),
  customCompensation: z
    .object({
      baseSalary: z.number().positive().optional(),
      signingBonus: z.number().min(0).optional(),
      bonusPercentage: z.number().min(0).max(100).optional(),
      equityValue: z.number().min(0).optional(),
      equitySharesOrUnits: z.string().optional(),
      equityVestingSchedule: z.string().optional(),
    })
    .optional(),
  workModel: z.enum(['REMOTE', 'HYBRID', 'ON_SITE']).optional(),
  expirationDate: z.string().optional(),
});

export class OfferController {
  /**
   * Calculate dynamic multi-tier compensation benchmarks
   */
  async calculateBenchmark(req: AuthRequest, res: Response) {
    try {
      const validated = calculateBenchmarkSchema.parse(req.body);
      const benchmark = await offerService.calculateCompensationBenchmark(validated);

      res.status(200).json({
        success: true,
        data: benchmark,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: 'Validation error',
          details: error.errors,
        });
      }

      res.status(400).json({
        success: false,
        error: error.message || 'Failed to calculate compensation benchmark',
      });
    }
  }

  /**
   * Generate formal employment offer letter and package
   */
  async generateOffer(req: AuthRequest, res: Response) {
    try {
      const validated = generateOfferSchema.parse(req.body);
      const offerPackage = await offerService.generateOfferLetter(validated as any);

      res.status(200).json({
        success: true,
        data: offerPackage,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: 'Validation error',
          details: error.errors,
        });
      }

      res.status(400).json({
        success: false,
        error: error.message || 'Failed to generate offer package',
      });
    }
  }

  /**
   * Extend offer to candidate and advance pipeline status
   */
  async extendOffer(req: AuthRequest, res: Response) {
    try {
      const validated = extendOfferSchema.parse(req.body);
      const user = req.user;
      const derivedName = user
        ? [user.firstName, user.lastName].filter(Boolean).join(' ').trim()
        : '';
      const result = await offerService.extendOffer({
        applicationId: validated.applicationId,
        candidateId: validated.candidateId,
        jobId: validated.jobId,
        offerDetails: validated.offerDetails,
        notes: validated.notes,
        sendEmail: validated.sendEmail,
        recruiterName: validated.recruiterName || derivedName || undefined,
      });

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: 'Validation error',
          details: error.errors,
        });
      }

      res.status(400).json({
        success: false,
        error: error.message || 'Failed to extend offer',
      });
    }
  }

  /**
   * Public endpoint: Retrieve offer details via token (no auth required)
   */
  async getOfferPortal(req: any, res: Response) {
    try {
      const { token } = req.params;

      if (!token || typeof token !== 'string') {
        return res.status(400).json({
          success: false,
          error: 'Invalid token provided',
        });
      }

      const offerPortal = await offerService.getOfferByToken(token);

      res.status(200).json({
        success: true,
        data: offerPortal,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to retrieve offer',
      });
    }
  }

  /**
   * Public endpoint: Process candidate response to offer (accept/decline)
   */
  async respondToOffer(req: any, res: Response) {
    try {
      const { token } = req.params;
      const validated = offerResponseSchema.parse(req.body);

      if (!token || typeof token !== 'string') {
        return res.status(400).json({
          success: false,
          error: 'Invalid token provided',
        });
      }

      const result = await offerService.processOfferResponse(token, validated);

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: 'Validation error',
          details: error.errors,
        });
      }

      res.status(400).json({
        success: false,
        error: error.message || 'Failed to process offer response',
      });
    }
  }

  /**
   * 5-Pillar Predictive Acceptance & Counter-Offer Risk Analysis
   */
  async analyzeRisk(req: AuthRequest, res: Response) {
    try {
      const validated = analyzeRiskSchema.parse(req.body);
      const report = await offerService.analyzeAcceptanceRisk(validated as any);

      res.status(200).json({
        success: true,
        data: report,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: 'Validation error',
          details: error.errors,
        });
      }

      res.status(400).json({
        success: false,
        error: error.message || 'Failed to analyze offer risk',
      });
    }
  }
}

export default new OfferController();

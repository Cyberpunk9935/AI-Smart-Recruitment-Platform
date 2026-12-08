import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Response } from 'express';
import { z } from 'zod';
import { AuthRequest } from '@middleware/auth';
import prisma from '@config/prisma';
import onboardingService from '@services/onboarding.service';

const ONBOARDING_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'onboarding');

const uploadDocumentSchema = z.object({
  docType: z.enum([
    'ID_PROOF',
    'TAX_FORM',
    'NDA',
    'EDUCATION_CERT',
    'BACKGROUND_CHECK',
    'BANK_DETAILS',
    'OTHER',
  ]),
  fileName: z.string().trim().min(1, 'Document name is required'),
  fileUrl: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  planId: z.string().optional(),
});

const reviewDocumentSchema = z.object({
  status: z.enum(['PENDING_REVIEW', 'APPROVED', 'REJECTED']),
  notes: z.string().trim().optional(),
});

const createPlanSchema = z.object({
  candidateId: z.string().optional(),
  applicationId: z.string().optional(),
  candidateName: z.string().min(1, 'Candidate name is required'),
  candidateEmail: z.string().email('Valid email is required'),
  roleTitle: z.string().min(1, 'Role title is required'),
  department: z.string().optional(),
  workModel: z.enum(['REMOTE', 'HYBRID', 'ON_SITE']).optional(),
  startDate: z.string().optional(),
  mentorName: z.string().optional(),
  mentorEmail: z.string().email().optional().or(z.literal('')),
  notes: z.string().optional(),
});

const updateTaskSchema = z.object({
  status: z.enum(['PENDING', 'IN_PROGRESS', 'COMPLETED']),
});

const assignMentorSchema = z.object({
  mentorName: z.string().min(1, 'Mentor name is required'),
  mentorEmail: z.string().email().optional().or(z.literal('')),
});

const welcomePackageSchema = z.object({
  scheduledFor: z.string().optional(),
  customMessage: z.string().optional(),
});

export class OnboardingController {
  async listPlans(req: AuthRequest, res: Response) {
    try {
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const result = await onboardingService.listOnboardingPlans({ status, search });

      if (req.user?.role === 'CANDIDATE') {
        const userEmail = req.user.email.toLowerCase();
        const candidateId = req.user.candidateId;
        const ownPlans = (result.plans || []).filter(
          (p: any) =>
            (candidateId && p.candidateId === candidateId) ||
            p.candidateEmail?.toLowerCase() === userEmail
        );
        return res.status(200).json({
          success: true,
          data: { ...result, plans: ownPlans },
        });
      }

      res.status(200).json({ success: true, data: result });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to load onboarding plans',
      });
    }
  }

  async getPlanById(req: AuthRequest, res: Response) {
    try {
      const plan = await onboardingService.getOnboardingPlanById(req.params.id);
      if (req.user?.role === 'CANDIDATE') {
        const isOwn =
          (req.user.candidateId && plan.candidateId === req.user.candidateId) ||
          plan.candidateEmail?.toLowerCase() === req.user.email.toLowerCase();
        if (!isOwn) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden - You can only access your own onboarding plan',
          });
        }
      }
      res.status(200).json({ success: true, data: plan });
    } catch (error: any) {
      res.status(404).json({
        success: false,
        error: error.message || 'Onboarding plan not found',
      });
    }
  }

  async createPlan(req: AuthRequest, res: Response) {
    try {
      const validated = createPlanSchema.parse(req.body);
      const plan = await onboardingService.createOnboardingPlan({
        ...validated,
        mentorEmail: validated.mentorEmail || undefined,
      });
      res.status(201).json({ success: true, data: plan });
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
        error: error.message || 'Failed to create onboarding plan',
      });
    }
  }

  async createFromApplication(req: AuthRequest, res: Response) {
    try {
      const plan = await onboardingService.createFromHiredApplication(req.params.applicationId);
      res.status(201).json({ success: true, data: plan });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to provision onboarding from application',
      });
    }
  }

  async updateTaskStatus(req: AuthRequest, res: Response) {
    try {
      const validated = updateTaskSchema.parse(req.body);
      const updatedPlan = await onboardingService.updateTaskStatus(
        req.params.taskId,
        validated.status
      );
      res.status(200).json({ success: true, data: updatedPlan });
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
        error: error.message || 'Failed to update onboarding task',
      });
    }
  }

  async assignMentor(req: AuthRequest, res: Response) {
    try {
      const validated = assignMentorSchema.parse(req.body);
      const updatedPlan = await onboardingService.assignMentor(req.params.id, {
        mentorName: validated.mentorName,
        mentorEmail: validated.mentorEmail || undefined,
      });
      res.status(200).json({ success: true, data: updatedPlan });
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
        error: error.message || 'Failed to assign mentor',
      });
    }
  }

  async sendWelcomePackage(req: AuthRequest, res: Response) {
    try {
      const validated = welcomePackageSchema.parse(req.body || {});
      const result = await onboardingService.sendWelcomePackage(req.params.id, validated);
      res.status(200).json({ success: true, data: result });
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
        error: error.message || 'Failed to send welcome package',
      });
    }
  }

  async listDocuments(req: AuthRequest, res: Response) {
    try {
      const where: any = {};
      if (req.user?.role === 'CANDIDATE') {
        where.candidateId = req.user.candidateId || '__unassigned__';
      } else if (typeof req.query.candidateId === 'string' && req.query.candidateId) {
        where.candidateId = req.query.candidateId;
      }

      const docs = await prisma.onboardingDocument.findMany({
        where,
        orderBy: { createdAt: 'desc' },
      });
      res.status(200).json({ success: true, data: docs });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to fetch onboarding documents',
      });
    }
  }

  async uploadDocument(req: AuthRequest, res: Response) {
    try {
      const candidateId = req.user?.candidateId;
      if (!candidateId) {
        return res.status(400).json({
          success: false,
          error: 'Candidate profile is required to upload onboarding documents.',
        });
      }

      const uploadedFile = req.file;
      const bodyPayload = {
        ...req.body,
        fileName:
          (typeof req.body?.fileName === 'string' && req.body.fileName.trim()) ||
          uploadedFile?.originalname ||
          '',
      };

      const validated = uploadDocumentSchema.parse(bodyPayload);

      let storedFileUrl = validated.fileUrl || `uploads/onboarding/${validated.fileName}`;
      if (uploadedFile) {
        fs.mkdirSync(ONBOARDING_UPLOAD_DIR, { recursive: true });
        const safeBaseName = path
          .basename(uploadedFile.originalname)
          .replace(/[^a-zA-Z0-9._-]/g, '_');
        const uniqueName = `${candidateId}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}_${safeBaseName}`;
        const destPath = path.join(ONBOARDING_UPLOAD_DIR, uniqueName);
        fs.writeFileSync(destPath, uploadedFile.buffer);
        storedFileUrl = `uploads/onboarding/${uniqueName}`;
      }

      const doc = await prisma.onboardingDocument.create({
        data: {
          candidateId,
          planId: validated.planId || null,
          docType: validated.docType,
          fileName: validated.fileName,
          fileUrl: storedFileUrl,
          notes: validated.notes || null,
          status: 'PENDING_REVIEW',
        },
      });
      res.status(201).json({ success: true, data: doc });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: error.errors[0]?.message || 'Validation error',
        });
      }
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to upload onboarding document',
      });
    }
  }

  async downloadDocument(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const doc = await prisma.onboardingDocument.findUnique({ where: { id } });
      if (!doc) {
        return res.status(404).json({ success: false, error: 'Document not found' });
      }
      if (req.user?.role === 'CANDIDATE' && doc.candidateId !== req.user.candidateId) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden - You can only download your own onboarding documents',
        });
      }

      const safeFileName = path.basename(doc.fileUrl || doc.fileName);
      const targetPath = path.join(ONBOARDING_UPLOAD_DIR, safeFileName);
      if (!targetPath.startsWith(ONBOARDING_UPLOAD_DIR) || !fs.existsSync(targetPath)) {
        return res.status(404).json({
          success: false,
          error: 'Uploaded file binary is not stored on disk for this record.',
        });
      }

      res.download(targetPath, doc.fileName);
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to download onboarding document',
      });
    }
  }

  async reviewDocument(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const validated = reviewDocumentSchema.parse(req.body);
      const updated = await prisma.onboardingDocument.update({
        where: { id },
        data: {
          status: validated.status,
          notes: validated.notes,
          reviewedBy: req.user?.email || req.user?.id || 'HR',
          reviewedAt: new Date(),
        },
      });
      res.status(200).json({ success: true, data: updated });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to review onboarding document',
      });
    }
  }
}

export default new OnboardingController();

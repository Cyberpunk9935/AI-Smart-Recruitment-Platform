import { Response } from 'express';
import { AuthRequest } from '@middleware/auth';
import prisma from '@config/prisma';
import candidateService from '@services/candidate.service';
import parserService from '@services/parser.service';
import screeningService from '@services/screening.service';
import applicationService from '@services/application.service';
import notificationService from '@services/notification.service';
import auditService from '@services/audit.service';
import careerExplorerService from '@services/careerExplorer.service';
import {
  getAssignedCandidateIdsForInterviewer,
  isInterviewerAssignedToCandidate,
} from '../utils/accessControl';
import { z } from 'zod';
import { optionalPhoneSchema, strictEmailSchema } from '../validators';

// Validation schemas
const createCandidateSchema = z.object({
  firstName: z.string().min(2, 'First name is required'),
  lastName: z.string().min(2, 'Last name is required'),
  email: strictEmailSchema,
  phone: optionalPhoneSchema,
  location: z.string().optional(),
  linkedIn: z.string().optional(),
  portfolio: z.string().optional(),
  skills: z.array(z.string()).optional(),
  experience: z.number().optional(),
});

const updateCandidateSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(100).optional(),
  lastName: z.string().trim().min(1, 'Last name is required').max(100).optional(),
  phone: optionalPhoneSchema.or(z.literal('')),
  location: z.string().optional(),
  linkedIn: z.string().optional(),
  portfolio: z.string().optional(),
  github: z.string().optional(),
  bio: z.string().optional(),
  education: z.string().optional(),
  notificationPrefs: z.string().optional(),
  skills: z.array(z.string()).optional(),
  experience: z.number().optional(),
  status: z.string().optional(),
  notes: z.string().optional(),
});

export class CandidateController {
  async getMyCandidateProfile(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, error: 'Unauthorized' });
      }
      let candidateId = req.user.candidateId;
      if (!candidateId) {
        const byEmail = await prisma.candidate.findUnique({
          where: { email: req.user.email },
          select: { id: true },
        });
        candidateId = byEmail?.id || null;
      }
      if (!candidateId) {
        return res.status(404).json({
          success: false,
          error: 'Candidate profile not found for your account',
        });
      }
      const candidate = await candidateService.getCandidateById(candidateId);
      res.status(200).json({ success: true, data: candidate });
    } catch (error: any) {
      res.status(404).json({
        success: false,
        error: error.message || 'Candidate profile not found',
      });
    }
  }

  async getMyCareerExplorer(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, error: 'Unauthorized' });
      }
      let candidateId = req.user.candidateId;
      if (!candidateId) {
        const byEmail = await prisma.candidate.findUnique({
          where: { email: req.user.email },
          select: { id: true },
        });
        candidateId = byEmail?.id || null;
      }
      if (!candidateId) {
        return res.status(404).json({
          success: false,
          error: 'Candidate profile not found for your account',
        });
      }

      const employmentType =
        typeof req.query.employmentType === 'string'
          ? req.query.employmentType
          : undefined;
      const limitParam =
        typeof req.query.limit === 'string'
          ? parseInt(req.query.limit, 10)
          : undefined;
      const includeJobs =
        req.query.includeJobs === 'false' ? false : true;

      const data = await careerExplorerService.getRecommendationsForCandidate(
        candidateId,
        {
          employmentType,
          includeJobs,
          limit:
            limitParam && !Number.isNaN(limitParam) && limitParam > 0
              ? limitParam
              : undefined,
        }
      );

      res.status(200).json({ success: true, data });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to load Career Explorer suggestions',
      });
    }
  }

  async getMyCareerRoleJobs(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, error: 'Unauthorized' });
      }
      let candidateId = req.user.candidateId;
      if (!candidateId) {
        const byEmail = await prisma.candidate.findUnique({
          where: { email: req.user.email },
          select: { id: true },
        });
        candidateId = byEmail?.id || null;
      }
      if (!candidateId) {
        return res.status(404).json({
          success: false,
          error: 'Candidate profile not found for your account',
        });
      }

      const { roleId } = req.params;
      const pageNum =
        typeof req.query.page === 'string' ? parseInt(req.query.page, 10) : undefined;
      const limitNum =
        typeof req.query.limit === 'string' ? parseInt(req.query.limit, 10) : undefined;

      const data = await careerExplorerService.getJobsForCareerRole(
        candidateId,
        roleId,
        {
          search: typeof req.query.search === 'string' ? req.query.search : undefined,
          employmentType:
            typeof req.query.employmentType === 'string'
              ? req.query.employmentType
              : undefined,
          workMode:
            typeof req.query.workMode === 'string' ? req.query.workMode : undefined,
          location:
            typeof req.query.location === 'string' ? req.query.location : undefined,
          page: pageNum && !Number.isNaN(pageNum) ? pageNum : undefined,
          limit: limitNum && !Number.isNaN(limitNum) ? limitNum : undefined,
        }
      );

      res.status(200).json({ success: true, data });
    } catch (error: any) {
      const status = error.message === 'Career role not found' ? 404 : 400;
      res.status(status).json({
        success: false,
        error: error.message || 'Failed to load jobs for career role',
      });
    }
  }

  async getMyAtsFitCheck(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, error: 'Unauthorized' });
      }
      let candidateId = req.user.candidateId;
      if (!candidateId) {
        const byEmail = await prisma.candidate.findUnique({
          where: { email: req.user.email },
          select: { id: true },
        });
        candidateId = byEmail?.id || null;
      }
      if (!candidateId) {
        return res.status(404).json({
          success: false,
          error: 'Candidate profile not found for your account',
        });
      }

      const { jobId } = req.params;
      if (!jobId) {
        return res.status(400).json({ success: false, error: 'Job ID is required' });
      }

      const report = await screeningService.analyzeCandidateAtsFit(candidateId, jobId);
      res.status(200).json({ success: true, data: report });
    } catch (error: any) {
      const status =
        error.message?.includes('not found') ? 404 : 400;
      res.status(status).json({
        success: false,
        error: error.message || 'Failed to run ATS Fit Check',
      });
    }
  }

  async updateMyCandidateProfile(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, error: 'Unauthorized' });
      }
      let candidateId = req.user.candidateId;
      if (!candidateId) {
        const byEmail = await prisma.candidate.findUnique({
          where: { email: req.user.email },
          select: { id: true },
        });
        candidateId = byEmail?.id || null;
      }
      if (!candidateId) {
        return res.status(404).json({
          success: false,
          error: 'Candidate profile not found',
        });
      }
      const validated = updateCandidateSchema.parse(req.body);
      // Candidates cannot alter workflow status or internal recruiter notes
      const { status: _ignoredStatus, notes: _ignoredNotes, ...safeFields } = validated;

      if (safeFields.skills !== undefined) {
        const current = await candidateService.getCandidateById(candidateId);
        if (current?.skillsLocked && !current?.canRetakeSkillTest) {
          const prevSet = Array.isArray(current.skills)
            ? current.skills.map((s: string) => s.trim().toLowerCase()).sort().join('|')
            : '';
          const nextSet = safeFields.skills.map((s) => s.trim().toLowerCase()).filter(Boolean).sort().join('|');
          if (prevSet !== nextSet) {
            return res.status(403).json({
              success: false,
              error:
                'Your skills are confirmed and locked. Submit a skill update request for Admin approval to unlock changes and retake the test.',
            });
          }
          delete safeFields.skills;
        }
      }

      const candidate = await candidateService.updateCandidate(candidateId, safeFields);

      const userSyncData: Record<string, any> = {};
      if (safeFields.firstName !== undefined && safeFields.firstName.trim()) {
        userSyncData.firstName = safeFields.firstName.trim();
      }
      if (safeFields.lastName !== undefined && safeFields.lastName.trim()) {
        userSyncData.lastName = safeFields.lastName.trim();
      }
      if (safeFields.phone !== undefined) {
        userSyncData.phone = safeFields.phone.trim() || null;
      }
      if (!req.user.candidateId) {
        userSyncData.candidateId = candidateId;
      }
      if (Object.keys(userSyncData).length > 0) {
        await prisma.user.update({
          where: { id: req.user.id },
          data: userSyncData,
        });
      }

      res.status(200).json({ success: true, data: candidate });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to update profile',
      });
    }
  }

  async getMySkillStatus(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, error: 'Unauthorized' });
      }
      const candidateId = req.user.candidateId;
      if (!candidateId) {
        return res.status(404).json({ success: false, error: 'Candidate profile not found' });
      }

      const [candidate, latestRequest, latestSession] = await Promise.all([
        candidateService.getCandidateById(candidateId),
        prisma.skillUpdateRequest.findFirst({
          where: { candidateId },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.skillTestSession.findFirst({
          where: { candidateId, status: 'COMPLETED' },
          orderBy: { completedAt: 'desc' },
          select: {
            id: true,
            scorePercentage: true,
            correctCount: true,
            totalQuestions: true,
            badgeTier: true,
            completedAt: true,
          },
        }),
      ]);

      let parsedRequestedSkills: string[] = [];
      if (latestRequest?.requestedSkills) {
        try {
          const parsed = JSON.parse(latestRequest.requestedSkills);
          if (Array.isArray(parsed)) parsedRequestedSkills = parsed.map(String);
        } catch {
          parsedRequestedSkills = [];
        }
      }

      res.status(200).json({
        success: true,
        data: {
          skills: candidate.skills || [],
          skillsLocked: Boolean(candidate.skillsLocked),
          skillsLockedAt: candidate.skillsLockedAt || null,
          skillTestCompleted: Boolean(candidate.skillTestCompleted),
          canRetakeSkillTest: Boolean(candidate.canRetakeSkillTest),
          skillBadgeTier: candidate.skillBadgeTier || null,
          skillTestScore: candidate.skillTestScore ?? null,
          skillTestTakenAt: candidate.skillTestTakenAt || null,
          latestSkillUpdateRequest: latestRequest
            ? {
                ...latestRequest,
                requestedSkills: parsedRequestedSkills,
              }
            : null,
          latestSession,
        },
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to fetch skill verification status',
      });
    }
  }

  async confirmMySkills(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, error: 'Unauthorized' });
      }
      const candidateId = req.user.candidateId;
      if (!candidateId) {
        return res.status(404).json({ success: false, error: 'Candidate profile not found' });
      }

      const current = await candidateService.getCandidateById(candidateId);
      if (current.skillsLocked && !current.canRetakeSkillTest) {
        return res.status(400).json({
          success: false,
          error: 'Your skills are already confirmed and locked.',
        });
      }

      const bodySchema = z.object({
        skills: z.array(z.string().trim().min(1)).optional(),
      });
      const parsed = bodySchema.parse(req.body || {});
      const incoming = parsed.skills && parsed.skills.length > 0 ? parsed.skills : current.skills || [];
      const cleanSkills = Array.from(new Set(incoming.map((s: string) => s.trim()).filter(Boolean)));

      if (cleanSkills.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'Select or write at least one skill before confirming.',
        });
      }

      const updated = await prisma.candidate.update({
        where: { id: candidateId },
        data: {
          skills: JSON.stringify(cleanSkills),
          skillsLocked: true,
          skillsLockedAt: new Date(),
        },
      });

      await auditService.log({
        userId: req.user.id,
        userEmail: req.user.email,
        role: 'CANDIDATE',
        event: 'CANDIDATE_SKILLS_CONFIRMED',
        endpoint: '/api/candidates/me/confirm-skills',
        method: 'POST',
        statusCode: 200,
        reason: `Candidate confirmed & locked ${cleanSkills.length} skills: ${cleanSkills.join(', ')}`,
      });

      res.status(200).json({
        success: true,
        message: 'Skills confirmed and locked. You may now start your 60-minute skill verification test.',
        data: {
          ...updated,
          skills: cleanSkills,
        },
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to confirm skills',
      });
    }
  }

  async requestSkillUpdate(req: AuthRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, error: 'Unauthorized' });
      }
      const candidateId = req.user.candidateId;
      if (!candidateId) {
        return res.status(404).json({ success: false, error: 'Candidate profile not found' });
      }

      const candidate = await candidateService.getCandidateById(candidateId);
      if (!candidate.skillsLocked && !candidate.skillTestCompleted) {
        return res.status(400).json({
          success: false,
          error: 'Your skills are currently unlocked — you can edit them directly before confirming.',
        });
      }

      const existingPending = await prisma.skillUpdateRequest.findFirst({
        where: { candidateId, status: 'PENDING' },
      });
      if (existingPending) {
        return res.status(400).json({
          success: false,
          error: 'You already have a pending request awaiting Admin approval.',
        });
      }

      const bodySchema = z.object({
        reason: z.string().trim().min(5, 'Please provide a brief reason for requesting a skill update (min 5 characters).').max(500),
        requestedSkills: z.array(z.string().trim().min(1)).optional(),
      });
      const parsed = bodySchema.parse(req.body || {});
      const cleanRequested = parsed.requestedSkills
        ? Array.from(new Set(parsed.requestedSkills.map((s) => s.trim()).filter(Boolean)))
        : [];

      const created = await prisma.skillUpdateRequest.create({
        data: {
          candidateId,
          reason: parsed.reason,
          requestedSkills: cleanRequested.length > 0 ? JSON.stringify(cleanRequested) : null,
          status: 'PENDING',
        },
      });

      await notificationService
        .notifyRoles(
          ['ADMIN'],
          {
            title: 'Candidate Skill Update & Retake Request',
            message: `${candidate.firstName} ${candidate.lastName} (${candidate.email}) requested Admin approval to update locked skills & retake the skill test.`,
            type: 'ACTION',
            link: '/dashboard/admin?tab=skill-requests',
          }
        )
        .catch(() => {});

      await auditService.log({
        userId: req.user.id,
        userEmail: req.user.email,
        role: 'CANDIDATE',
        event: 'SKILL_UPDATE_REQUEST_SUBMITTED',
        endpoint: '/api/candidates/me/request-skill-update',
        method: 'POST',
        statusCode: 201,
        reason: `Requested Admin approval to unlock skills & retake test. Reason: ${parsed.reason}`,
      });

      res.status(201).json({
        success: true,
        message: 'Skill update & retake request sent to Admin for approval.',
        data: {
          ...created,
          requestedSkills: cleanRequested,
        },
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to submit skill update request',
      });
    }
  }

  async getMySavedJobs(req: AuthRequest, res: Response) {
    try {
      if (!req.user?.candidateId) {
        return res.status(200).json({ success: true, data: [] });
      }
      const cand = await prisma.candidate.findUnique({
        where: { id: req.user.candidateId },
        select: { savedJobIds: true },
      });
      let ids: string[] = [];
      try {
        ids = cand?.savedJobIds ? JSON.parse(cand.savedJobIds) : [];
      } catch {
        ids = [];
      }
      if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(200).json({ success: true, data: [] });
      }
      const jobs = await prisma.job.findMany({
        where: { id: { in: ids }, status: 'OPEN' },
        orderBy: { createdAt: 'desc' },
      });
      res.status(200).json({ success: true, data: jobs });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to load saved jobs',
      });
    }
  }

  async toggleSavedJob(req: AuthRequest, res: Response) {
    try {
      const candidateId = req.user?.candidateId;
      const { jobId } = req.params;
      if (!candidateId) {
        return res.status(404).json({ success: false, error: 'Candidate profile not found' });
      }
      const cand = await prisma.candidate.findUnique({
        where: { id: candidateId },
        select: { savedJobIds: true },
      });
      let ids: string[] = [];
      try {
        ids = cand?.savedJobIds ? JSON.parse(cand.savedJobIds) : [];
        if (!Array.isArray(ids)) ids = [];
      } catch {
        ids = [];
      }
      const exists = ids.includes(jobId);
      const nextIds = exists ? ids.filter((id) => id !== jobId) : [...ids, jobId];
      await prisma.candidate.update({
        where: { id: candidateId },
        data: { savedJobIds: JSON.stringify(nextIds) },
      });
      res.status(200).json({
        success: true,
        data: { saved: !exists, savedJobIds: nextIds },
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to update saved job',
      });
    }
  }

  /**
   * Parse a resume document and return extracted candidate metadata without saving
   */
  async parseResume(req: AuthRequest, res: Response) {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: 'No resume file uploaded. Please provide a PDF, DOCX, TXT, or scanned image file.',
        });
      }

      const extraction = await parserService.extractDetailedFromBuffer(
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype
      );

      const parsedData = parserService.parseResumeText(
        extraction.text,
        req.file.originalname,
        extraction
      );

      res.status(200).json({
        success: true,
        data: {
          ...parsedData,
          fileName: req.file.originalname,
          fileSize: req.file.size,
          mimeType: req.file.mimetype,
        },
      });
    } catch (error: any) {
      console.error('[CandidateController] parseResume error:', error);
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to parse resume document',
      });
    }
  }

  /**
   * Parse resume, create candidate in database, and optionally apply + AI screen for a job
   */
  async uploadAndCreateCandidate(req: AuthRequest, res: Response) {
    try {
      if (!req.userId) {
        return res.status(401).json({ success: false, error: 'Unauthorized' });
      }

      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: 'No resume file uploaded',
        });
      }

      // 1. Extract text (native PDF text layer or Tesseract OCR) and parse
      const extraction = await parserService.extractDetailedFromBuffer(
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype
      );
      const rawText = extraction.text;
      const parsedData = parserService.parseResumeText(rawText, req.file.originalname, extraction);

      // Form body may override parsed properties if user customized them in the preview UI
      const body = req.body || {};
      const isCandidateUser = req.user?.role === 'CANDIDATE';
      const firstName = (
        (isCandidateUser ? req.user?.firstName : body.firstName) ||
        parsedData.firstName ||
        'Candidate'
      ).trim();
      const lastName = (
        (isCandidateUser ? req.user?.lastName : body.lastName) ||
        parsedData.lastName ||
        'Profile'
      ).trim();
      const email = (
        isCandidateUser ? req.user!.email : body.email || parsedData.email
      )
        .trim()
        .toLowerCase();
      const phone = body.phone || parsedData.phone;
      const location = body.location || parsedData.location;
      const experience = body.experience !== undefined ? Number(body.experience) : parsedData.experience;

      let skills: string[] = parsedData.skills;
      if (body.skills) {
        try {
          skills = typeof body.skills === 'string' ? JSON.parse(body.skills) : body.skills;
        } catch {
          skills = parsedData.skills;
        }
      }

      // 2. Create or find existing Candidate
      let candidate;
      try {
        candidate = await candidateService.createCandidate(
          {
            firstName,
            lastName,
            email,
            phone,
            location,
            skills,
            experience,
            linkedIn: body.linkedIn || undefined,
            portfolio: body.portfolio || undefined,
          },
          req.userId
        );
      } catch (err: any) {
        if (err.message?.includes('already exists')) {
          // If candidate already exists, retrieve and update resume text
          const existing = await candidateService.searchCandidates(email, 1);
          if (existing && existing.length > 0) {
            const existingRecord = existing[0];
            const shouldPreserveLockedSkills =
              Boolean(existingRecord.skillsLocked) && !Boolean(existingRecord.canRetakeSkillTest);
            candidate = await candidateService.updateCandidate(existingRecord.id, {
              firstName,
              lastName,
              phone,
              location,
              ...(shouldPreserveLockedSkills ? {} : { skills }),
              experience,
            });
          } else {
            throw err;
          }
        } else {
          throw err;
        }
      }

      // 3. Attach resume metadata and extracted text
      await candidateService.uploadResume(
        candidate.id,
        `uploads/${req.file.originalname}`,
        rawText
      );

      // 4. If jobId is supplied, auto-create application and run AI screening
      let screening = null;
      let application = null;
      const jobId = body.jobId;

      if (jobId) {
        try {
          application = await applicationService.createApplication({
            candidateId: candidate.id,
            jobId,
            notes: `Auto-submitted via AI Resume Upload (${req.file.originalname})`,
          });
        } catch (appErr: any) {
          console.warn('[CandidateController] Application creation note:', appErr.message);
        }

        try {
          screening = await screeningService.screenCandidate({
            candidateId: candidate.id,
            jobId,
          });
        } catch (screenErr: any) {
          console.error('[CandidateController] AI Screening error:', screenErr);
        }
      }

      res.status(201).json({
        success: true,
        data: {
          candidate,
          application,
          screening,
          parsedMetadata: parsedData,
        },
      });
    } catch (error: any) {
      console.error('[CandidateController] uploadAndCreateCandidate error:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to upload and create candidate from resume',
      });
    }
  }

  async createCandidate(req: AuthRequest, res: Response) {
    try {
      if (!req.userId) {
        return res.status(401).json({
          success: false,
          error: 'Unauthorized',
        });
      }

      const validated = createCandidateSchema.parse(req.body);
      const candidate = await candidateService.createCandidate(validated, req.userId);

      res.status(201).json({
        success: true,
        data: candidate,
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
        error: error.message || 'Failed to create candidate',
      });
    }
  }

  async getCandidates(req: AuthRequest, res: Response) {
    try {
      if (req.user?.role === 'CANDIDATE') {
        return res.status(403).json({
          success: false,
          error: 'Forbidden - Candidates can only access their own profile',
        });
      }

      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const status = req.query.status as string | undefined;

      if (req.user?.role === 'INTERVIEWER') {
        const assignedIds = await getAssignedCandidateIdsForInterviewer(req.user.id);
        const candidates =
          assignedIds.length === 0
            ? []
            : await prisma.candidate.findMany({
                where: {
                  id: { in: assignedIds },
                  ...(status ? { status } : {}),
                },
                skip: (page - 1) * limit,
                take: limit,
                orderBy: { createdAt: 'desc' },
              });
        return res.status(200).json({
          success: true,
          data: {
            candidates: candidates.map((c: any) => ({
              ...c,
              skills:
                typeof c.skills === 'string'
                  ? (() => {
                      try {
                        const p = JSON.parse(c.skills);
                        return Array.isArray(p) ? p : [];
                      } catch {
                        return c.skills ? [c.skills] : [];
                      }
                    })()
                  : c.skills || [],
            })),
            pagination: {
              page,
              limit,
              total: assignedIds.length,
              pages: Math.ceil(assignedIds.length / limit),
            },
          },
        });
      }

      const result = await candidateService.getCandidates(page, limit, status);

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to fetch candidates',
      });
    }
  }

  async getCandidateById(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;

      if (req.user?.role === 'CANDIDATE' && req.user.candidateId !== id) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden - You can only access your own candidate record',
        });
      }

      if (req.user?.role === 'INTERVIEWER') {
        const allowed = await isInterviewerAssignedToCandidate(req.user.id, id);
        if (!allowed) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden - You can only view candidates assigned to your interviews',
          });
        }
      }

      const candidate = await candidateService.getCandidateById(id);

      res.status(200).json({
        success: true,
        data: candidate,
      });
    } catch (error: any) {
      if (error.message === 'Candidate not found') {
        return res.status(404).json({
          success: false,
          error: 'Candidate not found',
        });
      }

      res.status(500).json({
        success: false,
        error: error.message || 'Failed to fetch candidate',
      });
    }
  }

  async updateCandidate(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;

      if (req.user?.role === 'CANDIDATE' && req.user.candidateId !== id) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden - You can only update your own candidate profile',
        });
      }

      const validated = updateCandidateSchema.parse(req.body);
      const safePayload: any =
        req.user?.role === 'CANDIDATE'
          ? (({ status: _s, notes: _n, ...rest }) => rest)(validated)
          : validated;

      if (req.user?.role === 'CANDIDATE' && safePayload.skills !== undefined) {
        const current = await candidateService.getCandidateById(id);
        if (current?.skillsLocked && !current?.canRetakeSkillTest) {
          const prevSet = Array.isArray(current.skills)
            ? current.skills.map((s: string) => s.trim().toLowerCase()).sort().join('|')
            : '';
          const nextSet = safePayload.skills
            .map((s: string) => s.trim().toLowerCase())
            .filter(Boolean)
            .sort()
            .join('|');
          if (prevSet !== nextSet) {
            return res.status(403).json({
              success: false,
              error:
                'Your skills are confirmed and locked. Submit a skill update request for Admin approval to unlock changes and retake the test.',
            });
          }
          delete safePayload.skills;
        }
      }

      const candidate = await candidateService.updateCandidate(id, safePayload);

      const userSyncData: Record<string, any> = {};
      if (safePayload.firstName !== undefined && safePayload.firstName.trim()) {
        userSyncData.firstName = safePayload.firstName.trim();
      }
      if (safePayload.lastName !== undefined && safePayload.lastName.trim()) {
        userSyncData.lastName = safePayload.lastName.trim();
      }
      if (safePayload.phone !== undefined) {
        userSyncData.phone = safePayload.phone.trim() || null;
      }
      if (Object.keys(userSyncData).length > 0) {
        await prisma.user.updateMany({
          where: { candidateId: id },
          data: userSyncData,
        });
      }

      res.status(200).json({
        success: true,
        data: candidate,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: 'Validation error',
          details: error.errors,
        });
      }

      if (error.message === 'Candidate not found') {
        return res.status(404).json({
          success: false,
          error: 'Candidate not found',
        });
      }

      res.status(500).json({
        success: false,
        error: error.message || 'Failed to update candidate',
      });
    }
  }

  async deleteCandidate(req: AuthRequest, res: Response) {
    try {
      const { id } = req.params;
      const result = await candidateService.deleteCandidate(id);

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error: any) {
      if (error.message === 'Candidate not found') {
        return res.status(404).json({
          success: false,
          error: 'Candidate not found',
        });
      }

      res.status(500).json({
        success: false,
        error: error.message || 'Failed to delete candidate',
      });
    }
  }

  async searchCandidates(req: AuthRequest, res: Response) {
    try {
      const { q, limit } = req.query;

      if (!q) {
        return res.status(400).json({
          success: false,
          error: 'Search query is required',
        });
      }

      const candidates = await candidateService.searchCandidates(
        q as string,
        parseInt(limit as string) || 10
      );

      res.status(200).json({
        success: true,
        data: candidates,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Search failed',
      });
    }
  }
}

export default new CandidateController();

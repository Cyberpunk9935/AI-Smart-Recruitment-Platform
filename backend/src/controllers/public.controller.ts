import { Request, Response } from 'express';
import prisma from '@config/prisma';
import parserService from '@services/parser.service';
import screeningService from '@services/screening.service';
import emailService from '@services/email.service';
import notificationService from '@services/notification.service';
import auditService from '@services/audit.service';

const publicJobSelect = {
  id: true,
  title: true,
  company: true,
  description: true,
  requirements: true,
  skills: true,
  preferredSkills: true,
  location: true,
  workMode: true,
  employmentType: true,
  experienceRequired: true,
  education: true,
  vacancies: true,
  responsibilities: true,
  eligibility: true,
  recruitmentProcess: true,
  department: true,
  level: true,
  salary_min: true,
  salary_max: true,
  currency: true,
  status: true,
  postedDate: true,
  closingDate: true,
  createdAt: true,
  _count: {
    select: { applications: true },
  },
};

function safeParseList(raw?: string | null): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return String(raw)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
}

export class PublicController {
  /**
   * List public OPEN jobs with filters
   */
  async listOpenJobs(req: Request, res: Response) {
    try {
      const { search, department, workMode, employmentType, level } = req.query;

      const where: any = { status: 'OPEN' };
      if (typeof department === 'string' && department && department !== 'ALL') {
        where.department = department;
      }
      if (typeof workMode === 'string' && workMode && workMode !== 'ALL') {
        where.workMode = workMode;
      }
      if (typeof employmentType === 'string' && employmentType && employmentType !== 'ALL') {
        where.employmentType = employmentType;
      }
      if (typeof level === 'string' && level && level !== 'ALL') {
        where.level = level;
      }

      const jobs = await prisma.job.findMany({
        where,
        select: publicJobSelect,
        orderBy: { postedDate: 'desc' },
      });

      const query = typeof search === 'string' ? search.trim().toLowerCase() : '';
      const filtered = query
        ? jobs.filter((job) => {
            const title = (job.title || '').toLowerCase();
            const dept = (job.department || '').toLowerCase();
            const company = (job.company || '').toLowerCase();
            const location = (job.location || '').toLowerCase();
            const skills = safeParseList(job.skills).join(' ').toLowerCase();
            return (
              title.includes(query) ||
              dept.includes(query) ||
              company.includes(query) ||
              location.includes(query) ||
              skills.includes(query)
            );
          })
        : jobs;

      const departments = Array.from(new Set(jobs.map((j) => j.department).filter(Boolean))).sort();

      res.status(200).json({
        success: true,
        data: {
          jobs: filtered.map((j) => ({
            ...j,
            skillsList: safeParseList(j.skills),
            preferredSkillsList: safeParseList(j.preferredSkills),
            requirementsList: safeParseList(j.requirements),
            applicantsCount: j._count?.applications || 0,
          })),
          departments,
          totalOpen: filtered.length,
        },
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to load public career listings',
      });
    }
  }

  /**
   * Get single public OPEN job details
   */
  async getOpenJobById(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const job = await prisma.job.findFirst({
        where: { id, status: 'OPEN' },
        select: publicJobSelect,
      });

      if (!job) {
        return res.status(404).json({
          success: false,
          error: 'Open job listing not found.',
        });
      }

      res.status(200).json({
        success: true,
        data: {
          ...job,
          skillsList: safeParseList(job.skills),
          preferredSkillsList: safeParseList(job.preferredSkills),
          requirementsList: safeParseList(job.requirements),
          applicantsCount: job._count?.applications || 0,
        },
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to load job details',
      });
    }
  }

  /**
   * Parse uploaded resume on the public careers portal for auto-fill before submit
   */
  async parsePublicResume(req: Request, res: Response) {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: 'Please upload a PDF, DOCX, TXT, or image resume.',
        });
      }

      const extraction = await parserService.extractDetailedFromBuffer(
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype
      );
      const parsed = parserService.parseResumeText(
        extraction.text,
        req.file.originalname,
        extraction
      );

      res.status(200).json({
        success: true,
        data: {
          ...parsed,
          fileName: req.file.originalname,
          fileSize: req.file.size,
        },
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to extract details from resume',
      });
    }
  }

  /**
   * Submit a public job application directly from /careers
   */
  async applyToOpenJob(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const job = await prisma.job.findFirst({
        where: { id, status: 'OPEN' },
      });

      if (!job) {
        return res.status(404).json({
          success: false,
          error: 'This position is closed or no longer accepting applications.',
        });
      }

      let parsedResumeText: string | undefined;
      let parsedSkills: string[] = [];
      let parsedExperience: number | undefined;
      let parsedFirstName: string | undefined;
      let parsedLastName: string | undefined;
      let parsedEmail: string | undefined;
      let parsedPhone: string | undefined;
      let parsedLocation: string | undefined;

      if (req.file) {
        const extraction = await parserService.extractDetailedFromBuffer(
          req.file.buffer,
          req.file.originalname,
          req.file.mimetype
        );
        const parsed = parserService.parseResumeText(
          extraction.text,
          req.file.originalname,
          extraction
        );
        parsedResumeText = extraction.text;
        parsedSkills = parsed.skills || [];
        parsedExperience = parsed.experience;
        parsedFirstName = parsed.firstName;
        parsedLastName = parsed.lastName;
        parsedEmail = parsed.email;
        parsedPhone = parsed.phone;
        parsedLocation = parsed.location;
      }

      const body = req.body || {};
      const email = String(body.email || parsedEmail || '')
        .trim()
        .toLowerCase();
      const firstName = String(body.firstName || parsedFirstName || '').trim();
      const lastName = String(body.lastName || parsedLastName || '').trim();

      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({
          success: false,
          error: 'A valid email address is required to apply.',
        });
      }

      if (!firstName || !lastName) {
        return res.status(400).json({
          success: false,
          error: 'First name and last name are required.',
        });
      }

      let customSkills: string[] = parsedSkills;
      if (body.skills) {
        try {
          customSkills =
            typeof body.skills === 'string'
              ? body.skills.trim().startsWith('[')
                ? JSON.parse(body.skills)
                : body.skills
                    .split(',')
                    .map((s: string) => s.trim())
                    .filter(Boolean)
              : Array.isArray(body.skills)
              ? body.skills
              : parsedSkills;
        } catch {
          customSkills = parsedSkills;
        }
      }

      const experienceVal =
        body.experience !== undefined && body.experience !== ''
          ? Math.max(0, Number(body.experience) || 0)
          : parsedExperience ?? 0;

      // Reuse existing Candidate profile if email already exists, or create a new one
      let candidate = await prisma.candidate.findUnique({ where: { email } });
      if (candidate) {
        candidate = await prisma.candidate.update({
          where: { id: candidate.id },
          data: {
            firstName: firstName || candidate.firstName,
            lastName: lastName || candidate.lastName,
            phone: body.phone?.trim() || parsedPhone || candidate.phone,
            location: body.location?.trim() || parsedLocation || candidate.location,
            linkedIn: body.linkedIn?.trim() || candidate.linkedIn,
            portfolio: body.portfolio?.trim() || candidate.portfolio,
            experience: experienceVal > 0 ? experienceVal : candidate.experience,
            skills: customSkills.length > 0 ? JSON.stringify(customSkills) : candidate.skills,
            resumeText: parsedResumeText || candidate.resumeText,
            resume: req.file?.originalname || candidate.resume,
          },
        });
      } else {
        candidate = await prisma.candidate.create({
          data: {
            firstName,
            lastName,
            email,
            phone: body.phone?.trim() || parsedPhone || null,
            location: body.location?.trim() || parsedLocation || null,
            linkedIn: body.linkedIn?.trim() || null,
            portfolio: body.portfolio?.trim() || null,
            experience: experienceVal,
            skills: JSON.stringify(customSkills),
            resumeText: parsedResumeText || null,
            resume: req.file?.originalname || null,
            status: 'NEW',
            notes: body.notes?.trim() || 'Applied via Public Careers Portal',
            createdBy: job.createdBy,
          },
        });
      }

      const existingApp = await prisma.application.findUnique({
        where: {
          candidateId_jobId: {
            candidateId: candidate.id,
            jobId: job.id,
          },
        },
      });

      if (existingApp) {
        return res.status(409).json({
          success: false,
          error: 'You have already submitted an application for this role.',
        });
      }

      const application = await prisma.application.create({
        data: {
          candidateId: candidate.id,
          jobId: job.id,
          status: 'APPLIED',
          notes: body.notes?.trim() || 'Submitted via Public Careers Portal',
        },
      });

      // Run non-blocking initial AI fit screening
      let aiScore: number | undefined;
      try {
        const screening = await screeningService.screenCandidate({
          candidateId: candidate.id,
          jobId: job.id,
        });
        aiScore = screening?.matchPercentage;
      } catch (screenErr: any) {
        console.warn('[PublicController] Auto-screening skipped:', screenErr?.message);
      }

      // Send application confirmation email via Brevo / EmailService
      const rendered = emailService.renderTemplate('APPLICATION_RECEIVED', {
        candidateName: `${firstName} ${lastName}`,
        firstName,
        candidateEmail: email,
        jobTitle: job.title,
        jobLevel: job.level,
        department: job.department,
        companyName: job.company || 'AI Smart Recruitment',
      });

      const emailResult = await emailService
        .sendEmail({
          to: email,
          subject: rendered.subject,
          html: rendered.html,
          text: rendered.text,
          templateType: 'APPLICATION_RECEIVED',
          candidateId: candidate.id,
          applicationId: application.id,
          jobId: job.id,
        })
        .catch(() => ({ success: false, status: 'FAILED' as const }));

      await notificationService
        .notifyRoles(['HR', 'RECRUITER', 'ADMIN'], {
          title: `New Careers Application: ${job.title}`,
          message: `${firstName} ${lastName} (${email}) applied via the Public Careers Portal${aiScore !== undefined ? ` (${Math.round(aiScore)}% initial AI fit)` : ''}.`,
          type: 'ACTION',
          link: '/pipeline',
        })
        .catch(() => {});

      await auditService.log({
        userId: null,
        userEmail: email,
        role: 'CANDIDATE',
        event: 'PUBLIC_CAREERS_APPLICATION',
        endpoint: `/api/public/jobs/${id}/apply`,
        method: 'POST',
        statusCode: 201,
        reason: `Public application submitted for ${job.title}`,
      });

      res.status(201).json({
        success: true,
        data: {
          applicationId: application.id,
          candidateId: candidate.id,
          jobTitle: job.title,
          aiMatchScore: aiScore,
          confirmationEmailStatus: emailResult.status,
          message: `Your application for ${job.title} has been received!`,
        },
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        error: error.message || 'Failed to submit application',
      });
    }
  }
}

export default new PublicController();

import { Response } from 'express';
import { AuthRequest } from '@middleware/auth';
import emailService, { EmailTemplateType, TemplateContext } from '@services/email.service';
import { PrismaClient } from '@prisma/client';
import { generateIcsCalendarInvite, generateWebCalendarLinks } from '@utils/calendar.util';
import { z } from 'zod';

const prisma = new PrismaClient();

const sendCommunicationSchema = z.object({
  templateType: z.enum([
    'APPLICATION_RECEIVED',
    'INTERVIEW_INVITATION',
    'INTERVIEW_RESCHEDULED',
    'INTERVIEW_REMINDER',
    'OFFER_LETTER',
    'STAGE_ADVANCEMENT',
    'REJECTION',
    'CUSTOM',
  ]),
  to: z.string().email('Valid recipient email is required'),
  cc: z.string().email().optional().or(z.literal('')),
  subject: z.string().min(1, 'Subject is required'),
  html: z.string().optional(),
  text: z.string().optional(),
  context: z.record(z.any()).optional(),
  candidateId: z.string().optional(),
  applicationId: z.string().optional(),
  jobId: z.string().optional(),
  interviewId: z.string().optional(),
  attachCalendar: z.boolean().optional(),
});

const previewCommunicationSchema = z.object({
  templateType: z.enum([
    'APPLICATION_RECEIVED',
    'INTERVIEW_INVITATION',
    'INTERVIEW_RESCHEDULED',
    'INTERVIEW_REMINDER',
    'OFFER_LETTER',
    'STAGE_ADVANCEMENT',
    'REJECTION',
    'CUSTOM',
  ]),
  context: z.record(z.any()),
});

export class CommunicationController {
  /**
   * POST /api/communications/send
   * Dispatch an email to candidate / interviewer with full audit recording
   */
  async sendEmail(req: AuthRequest, res: Response) {
    try {
      const validated = sendCommunicationSchema.parse(req.body);
      const user = req.user;

      let htmlContent = validated.html;
      let textContent = validated.text;
      let subject = validated.subject;
      const attachments: Array<{ filename: string; content: string; contentType?: string }> = [];

      // If user supplied context or used raw template
      if (!htmlContent) {
        const rendered = emailService.renderTemplate(
          validated.templateType as EmailTemplateType,
          {
            ...(validated.context || {}),
            recruiterName: user ? `${user.firstName} ${user.lastName}` : undefined,
            recruiterEmail: user?.email,
          } as TemplateContext
        );
        htmlContent = rendered.html;
        textContent = textContent || rendered.text;
        subject = subject || rendered.subject;
      }

      // Check if calendar attachment is requested or template is INTERVIEW_INVITATION
      if ((validated.attachCalendar || validated.templateType === 'INTERVIEW_INVITATION') && validated.interviewId) {
        const interview = await prisma.interview.findUnique({
          where: { id: validated.interviewId },
          include: {
            candidate: true,
            interviewer: true,
            application: { include: { job: true } },
          },
        });

        if (interview) {
          const icsContent = generateIcsCalendarInvite({
            uid: `interview-${interview.id}@smart-recruitment.ai`,
            title: `${interview.type.replace(/_/g, ' ')}: ${interview.candidate.firstName} ${interview.candidate.lastName} - ${interview.application.job.title}`,
            description: `Interview for ${interview.application.job.title}\nCandidate: ${interview.candidate.firstName} ${interview.candidate.lastName} (${interview.candidate.email})\nInterviewer: ${interview.interviewer.firstName} ${interview.interviewer.lastName} (${interview.interviewer.email})\nMeeting Link: ${interview.meetingLink || 'TBD'}`,
            location: interview.meetingLink || 'Online Video Meeting',
            startDate: new Date(interview.scheduledDate),
            durationMinutes: interview.duration || 45,
            organizer: {
              name: user ? `${user.firstName} ${user.lastName}` : 'AI Smart Recruitment',
              email: user?.email || 'recruitment@platform.ai',
            },
            attendees: [
              { name: `${interview.candidate.firstName} ${interview.candidate.lastName}`, email: interview.candidate.email },
              { name: `${interview.interviewer.firstName} ${interview.interviewer.lastName}`, email: interview.interviewer.email },
            ],
          });

          attachments.push({
            filename: 'invite.ics',
            content: icsContent,
            contentType: 'text/calendar; charset=utf-8; method=REQUEST',
          });
        }
      }

      const dispatchResult = await emailService.sendEmail({
        to: validated.to,
        cc: validated.cc ? validated.cc : undefined,
        subject,
        html: htmlContent,
        text: textContent,
        templateType: validated.templateType as EmailTemplateType,
        attachments,
        candidateId: validated.candidateId,
        applicationId: validated.applicationId,
        jobId: validated.jobId,
      });

      res.status(200).json({
        success: dispatchResult.success,
        data: dispatchResult,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: error.errors,
        });
      }

      res.status(500).json({
        success: false,
        error: error.message || 'Failed to dispatch communication',
      });
    }
  }

  /**
   * POST /api/communications/preview
   * Render HTML and text preview of a template with provided context
   */
  async previewEmail(req: AuthRequest, res: Response) {
    try {
      const validated = previewCommunicationSchema.parse(req.body);
      const user = req.user;

      const rendered = emailService.renderTemplate(
        validated.templateType as EmailTemplateType,
        {
          ...validated.context,
          recruiterName: user ? `${user.firstName} ${user.lastName}` : (validated.context.recruiterName || 'Talent Acquisition Team'),
          recruiterEmail: user?.email || validated.context.recruiterEmail,
        } as TemplateContext
      );

      res.status(200).json({
        success: true,
        data: rendered,
      });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: error.errors,
        });
      }

      res.status(500).json({
        success: false,
        error: error.message || 'Failed to preview email template',
      });
    }
  }

  /**
   * GET /api/communications/templates
   * List available communication template identifiers and variable schema
   */
  async getTemplates(req: AuthRequest, res: Response) {
    try {
      const templates = [
        {
          id: 'APPLICATION_RECEIVED',
          name: 'Application Received Confirmation',
          category: 'Applicant Journey',
          description: 'Instant notification sent upon receiving a new candidate application with role details and review timeline.',
          variables: ['candidate_name', 'first_name', 'job_title', 'job_level', 'department', 'company_name', 'recruiter_name'],
        },
        {
          id: 'INTERVIEW_INVITATION',
          name: 'Formal Interview Invitation & Calendar Dispatch',
          category: 'Interview Scheduling',
          description: 'Calendar invite with date, time, duration, video meeting URL, preparation guidelines, and attached .ics file.',
          variables: ['candidate_name', 'first_name', 'job_title', 'interview_type', 'interview_date', 'interview_time', 'duration', 'meeting_link', 'interviewer_name', 'interviewer_role', 'recruiter_name'],
        },
        {
          id: 'OFFER_LETTER',
          name: 'Executive Offer & Compensation Package',
          category: 'Offer Management',
          description: 'Formal employment offer letter featuring base salary, bonus, equity, start date, contingencies, and deadline.',
          variables: ['candidate_name', 'first_name', 'job_title', 'job_level', 'department', 'base_salary', 'bonus_percentage', 'signing_bonus', 'equity_units', 'start_date', 'expiration_date', 'reporting_manager', 'recruiter_name'],
        },
        {
          id: 'STAGE_ADVANCEMENT',
          name: 'Pipeline Stage Advancement Notice',
          category: 'Pipeline',
          description: 'Notification to candidate that their application has moved forward to the next stage.',
          variables: ['candidate_name', 'first_name', 'job_title', 'stage_name', 'custom_message', 'recruiter_name'],
        },
        {
          id: 'REJECTION',
          name: 'Empathetic Disposition & Rejection Notice',
          category: 'Applicant Journey',
          description: 'Warm, respectful closing notification with optional recruiter feedback and future talent pool consideration.',
          variables: ['candidate_name', 'first_name', 'job_title', 'company_name', 'rejection_feedback', 'recruiter_name'],
        },
        {
          id: 'CUSTOM',
          name: 'Custom Recruiter Communication',
          category: 'Direct Messaging',
          description: 'Freeform communication tailored for ad-hoc candidate updates and outreach.',
          variables: ['candidate_name', 'first_name', 'job_title', 'company_name', 'custom_message', 'recruiter_name'],
        },
      ];

      res.status(200).json({
        success: true,
        data: templates,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to retrieve templates',
      });
    }
  }

  /**
   * GET /api/communications/calendar/:interviewId/ics
   * Download RFC 5545 .ics calendar file for an interview
   */
  async downloadCalendarInvite(req: AuthRequest, res: Response) {
    try {
      const { interviewId } = req.params;

      const interview = await prisma.interview.findUnique({
        where: { id: interviewId },
        include: {
          candidate: true,
          interviewer: true,
          application: { include: { job: true } },
        },
      });

      if (!interview) {
        return res.status(404).json({
          success: false,
          error: 'Interview not found',
        });
      }

      const candidateName = `${interview.candidate.firstName} ${interview.candidate.lastName}`;
      const interviewerName = `${interview.interviewer.firstName} ${interview.interviewer.lastName}`;
      const jobTitle = interview.application.job.title;

      const icsContent = generateIcsCalendarInvite({
        uid: `interview-${interview.id}@smart-recruitment.ai`,
        title: `${interview.type.replace(/_/g, ' ')}: ${candidateName} - ${jobTitle}`,
        description: `Interview for ${jobTitle}\nCandidate: ${candidateName} (${interview.candidate.email})\nInterviewer: ${interviewerName} (${interview.interviewer.email})\nVideo Link: ${interview.meetingLink || 'TBD'}`,
        location: interview.meetingLink || 'Video Meeting',
        startDate: new Date(interview.scheduledDate),
        durationMinutes: interview.duration || 45,
        organizer: {
          name: 'AI Smart Recruitment',
          email: 'recruitment@platform.ai',
        },
        attendees: [
          { name: candidateName, email: interview.candidate.email },
          { name: interviewerName, email: interview.interviewer.email },
        ],
      });

      res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="interview_${interview.id}.ics"`);
      return res.status(200).send(icsContent);
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to generate calendar file',
      });
    }
  }

  /**
   * GET /api/communications/calendar/:interviewId/links
   * Get 1-click web calendar URLs (Google, Outlook, Yahoo)
   */
  async getCalendarLinks(req: AuthRequest, res: Response) {
    try {
      const { interviewId } = req.params;

      const interview = await prisma.interview.findUnique({
        where: { id: interviewId },
        include: {
          candidate: true,
          interviewer: true,
          application: { include: { job: true } },
        },
      });

      if (!interview) {
        return res.status(404).json({
          success: false,
          error: 'Interview not found',
        });
      }

      const candidateName = `${interview.candidate.firstName} ${interview.candidate.lastName}`;
      const jobTitle = interview.application.job.title;

      const links = generateWebCalendarLinks({
        title: `${interview.type.replace(/_/g, ' ')}: ${candidateName} - ${jobTitle}`,
        description: `Interview for ${jobTitle}\nCandidate: ${candidateName} (${interview.candidate.email})\nVideo Link: ${interview.meetingLink || ''}`,
        location: interview.meetingLink || undefined,
        startDate: new Date(interview.scheduledDate),
        durationMinutes: interview.duration || 45,
      });

      res.status(200).json({
        success: true,
        data: links,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to generate calendar links',
      });
    }
  }

  /**
   * GET /api/communications/history
   * Retrieve communication audit logs
   */
  async getHistory(req: AuthRequest, res: Response) {
    try {
      const candidateId = req.query.candidateId as string | undefined;
      const applicationId = req.query.applicationId as string | undefined;

      const history = emailService.getAuditHistory(candidateId, applicationId);

      res.status(200).json({
        success: true,
        data: history,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to fetch communication history',
      });
    }
  }
}

export default new CommunicationController();

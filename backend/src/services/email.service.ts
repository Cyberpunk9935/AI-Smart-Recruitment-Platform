import nodemailer, { Transporter } from 'nodemailer';
import { generateIcsCalendarInvite, generateWebCalendarLinks, WebCalendarLinks } from '@utils/calendar.util';

export type EmailTemplateType =
  | 'APPLICATION_RECEIVED'
  | 'INTERVIEW_INVITATION'
  | 'INTERVIEW_RESCHEDULED'
  | 'INTERVIEW_REMINDER'
  | 'OFFER_LETTER'
  | 'STAGE_ADVANCEMENT'
  | 'REJECTION'
  | 'ROLE_INVITATION'
  | 'CUSTOM';

export interface EmailAttachment {
  filename: string;
  content: string | Buffer;
  contentType?: string;
}

export interface SendEmailOptions {
  to: string | string[];
  cc?: string | string[];
  subject: string;
  html: string;
  text?: string;
  templateType?: EmailTemplateType;
  attachments?: EmailAttachment[];
  candidateId?: string;
  applicationId?: string;
  jobId?: string;
}

export interface EmailAuditRecord {
  id: string;
  to: string[];
  cc?: string[];
  subject: string;
  templateType: EmailTemplateType;
  candidateId?: string;
  applicationId?: string;
  jobId?: string;
  sentAt: string;
  status: 'DELIVERED' | 'SIMULATED' | 'FAILED';
  previewSnippet: string;
  messageId?: string;
}

export interface EmailDispatchResult {
  success: boolean;
  messageId?: string;
  status: 'DELIVERED' | 'SIMULATED' | 'FAILED';
  previewUrl?: string;
  error?: string;
  auditRecord?: EmailAuditRecord;
}

export interface TemplateContext {
  candidateName?: string;
  firstName?: string;
  candidateEmail?: string;
  jobTitle?: string;
  jobLevel?: string;
  department?: string;
  companyName?: string;
  stageName?: string;
  interviewType?: string;
  interviewDate?: string;
  interviewTime?: string;
  durationMinutes?: number;
  meetingLink?: string;
  interviewerName?: string;
  interviewerRole?: string;
  interviewerEmail?: string;
  baseSalary?: string | number;
  bonusPercentage?: string | number;
  signingBonus?: string | number;
  equityUnits?: string;
  startDate?: string;
  expirationDate?: string;
  reportingManager?: string;
  offerMarkdown?: string;
  customMessage?: string;
  rejectionFeedback?: string;
  recruiterName?: string;
  recruiterEmail?: string;
  portalUrl?: string;
}

function redactSensitive(input: string): string {
  return String(input || '')
    .replace(/(token=)[^\s&"'<>]+/gi, '$1[REDACTED]')
    .replace(/xkeysib-[A-Za-z0-9-]+/gi, '[REDACTED_API_KEY]');
}

function parseEmailRecipient(raw: string): { email: string; name?: string } {
  const trimmed = String(raw || '').trim();
  const match = trimmed.match(/^(.*)<([^>]+)>$/);
  if (match) {
    const name = match[1].trim().replace(/^["']|["']$/g, '');
    const email = match[2].trim();
    return name ? { email, name } : { email };
  }
  return { email: trimmed };
}

export interface EmailServiceOptions {
  brevoApiKey?: string;
  brevoFromEmail?: string;
  brevoFromName?: string;
  forceSimulated?: boolean;
}

export class EmailService {
  private transporter: Transporter | null = null;
  private isSimulatedMode: boolean = true;
  private useBrevo: boolean = false;
  private brevoApiKey: string = '';
  private brevoFromEmail: string = 'sawansahani2005@gmail.com';
  private brevoFromName: string = 'AI Smart Recruitment';
  private auditHistory: EmailAuditRecord[] = [];

  constructor(options?: EmailServiceOptions) {
    this.initTransporter(options);
  }

  private initTransporter(options?: EmailServiceOptions) {
    const isTestEnv = process.env.NODE_ENV === 'test' && !options?.brevoApiKey;
    const rawBrevoKey = options?.brevoApiKey ?? (isTestEnv ? '' : process.env.BREVO_API_KEY || '');
    const cleanedKey = rawBrevoKey.trim().replace(/^["']|["']$/g, '');

    this.brevoFromEmail = (
      options?.brevoFromEmail ??
      process.env.BREVO_FROM_EMAIL ??
      process.env.SMTP_FROM ??
      'sawansahani2005@gmail.com'
    )
      .trim()
      .replace(/^["']|["']$/g, '');

    this.brevoFromName = (
      options?.brevoFromName ??
      process.env.BREVO_FROM_NAME ??
      'AI Smart Recruitment'
    )
      .trim()
      .replace(/^["']|["']$/g, '');

    if (
      !options?.forceSimulated &&
      cleanedKey &&
      cleanedKey !== 'your_brevo_api_key_here' &&
      cleanedKey.length >= 10
    ) {
      this.brevoApiKey = cleanedKey;
      this.useBrevo = true;
      this.isSimulatedMode = false;
      console.log(`[EmailService] Brevo Transactional Email API initialized (sender: ${this.brevoFromEmail})`);
      return;
    }

    this.useBrevo = false;
    const smtpHost = process.env.SMTP_HOST;
    const smtpPort = parseInt(process.env.SMTP_PORT || '587', 10);
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASSWORD || process.env.SMTP_PASS;

    if (!options?.forceSimulated && !isTestEnv && smtpHost && smtpUser && smtpPass) {
      try {
        this.transporter = nodemailer.createTransport({
          host: smtpHost,
          port: smtpPort,
          secure: smtpPort === 465,
          auth: {
            user: smtpUser,
            pass: smtpPass,
          },
        });
        this.isSimulatedMode = false;
        console.log(`[EmailService] Production SMTP transporter initialized (${smtpHost}:${smtpPort})`);
      } catch (err) {
        console.warn('[EmailService] Failed to initialize SMTP transporter. Falling back to simulated mode.');
        this.isSimulatedMode = true;
      }
    } else {
      this.isSimulatedMode = true;
      console.log('[EmailService] Running in Development Simulated Mode. Outbound emails will be logged and audited in-memory.');
    }
  }

  /**
   * Safe string placeholder interpolation: {{variable_name}} -> value
   */
  private interpolate(template: string, context: Record<string, any>): string {
    return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
      if (context[key] !== undefined && context[key] !== null) {
        return String(context[key]);
      }
      return '';
    });
  }

  /**
   * Wrap content in the unified executive-styled HTML email wrapper
   */
  private wrapInEmailTemplate(params: {
    title: string;
    preheader: string;
    contentHtml: string;
    primaryAction?: { label: string; url: string };
    companyName?: string;
  }): string {
    const { title, preheader, contentHtml, primaryAction, companyName = 'AI Smart Recruitment' } = params;

    const actionButtonHtml = primaryAction
      ? `
        <div style="margin: 32px 0 24px 0; text-align: center;">
          <a href="${primaryAction.url}" target="_blank" style="display: inline-block; background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%); color: #ffffff; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 15px; font-weight: 600; text-decoration: none; padding: 14px 32px; border-radius: 8px; box-shadow: 0 4px 14px rgba(79, 70, 229, 0.35); letter-spacing: 0.2px;">
            ${primaryAction.label} &rarr;
          </a>
        </div>
      `
      : '';

    return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <!--[if mso]>
  <style type="text/css">
    body, table, td, a { font-family: Arial, Helvetica, sans-serif !important; }
  </style>
  <![endif]-->
</head>
<body style="margin: 0; padding: 0; background-color: #0f172a; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #e2e8f0; line-height: 1.6;">
  <div style="display: none; font-size: 1px; color: #0f172a; line-height: 1px; max-height: 0px; max-width: 0px; opacity: 0; overflow: hidden;">
    ${preheader}
  </div>

  <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #0f172a; padding: 40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 620px; background-color: #1e293b; border-radius: 16px; border: 1px solid #334155; overflow: hidden; box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5);">

          <!-- Brand Header Banner -->
          <tr>
            <td style="background: linear-gradient(135deg, #312e81 0%, #1e1b4b 100%); padding: 32px 36px; border-bottom: 1px solid #4338ca; text-align: left;">
              <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0">
                <tr>
                  <td>
                    <div style="font-size: 20px; font-weight: 800; color: #ffffff; letter-spacing: -0.5px; display: inline-block;">
                      <span style="background: linear-gradient(to right, #818cf8, #c084fc); -webkit-background-clip: text; color: #818cf8;">✦</span> ${companyName}
                    </div>
                    <div style="font-size: 12px; font-weight: 500; color: #94a3b8; text-transform: uppercase; letter-spacing: 1px; margin-top: 4px;">
                      Talent Acquisition & Candidate Portal
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Content Body -->
          <tr>
            <td style="padding: 36px 36px 28px 36px;">
              ${contentHtml}
              ${actionButtonHtml}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #0f172a; padding: 24px 36px; border-top: 1px solid #334155; text-align: center;">
              <p style="margin: 0 0 8px 0; font-size: 12px; color: #64748b; line-height: 1.5;">
                This is an automated notification from the <strong>${companyName}</strong> Recruitment Platform.
              </p>
              <p style="margin: 0; font-size: 11px; color: #475569;">
                &copy; ${new Date().getFullYear()} ${companyName}. All rights reserved. &bull; Enterprise HR Automation & AI Intelligence
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `.trim();
  }

  /**
   * Render Subject and HTML/Text templates for any given event
   */
  renderTemplate(
    templateType: EmailTemplateType,
    rawContext: TemplateContext
  ): { subject: string; html: string; text: string; primaryAction?: { label: string; url: string } } {
    const candidateName = rawContext.candidateName || `${rawContext.firstName || 'Candidate'}`;
    const firstName = rawContext.firstName || candidateName.split(' ')[0] || 'Candidate';
    const companyName = rawContext.companyName || 'AI Smart Recruitment';
    const jobTitle = rawContext.jobTitle || 'Software Engineer';
    const jobLevel = rawContext.jobLevel || '';
    const department = rawContext.department || 'Engineering';
    const recruiterName = rawContext.recruiterName || 'Talent Acquisition Team';

    const ctx = {
      ...rawContext,
      candidateName,
      firstName,
      companyName,
      jobTitle,
      jobLevel,
      department,
      recruiterName,
    };

    let subject = '';
    let bodyHtml = '';
    let bodyText = '';
    let primaryAction: { label: string; url: string } | undefined;

    switch (templateType) {
      case 'APPLICATION_RECEIVED': {
        subject = `Application Received: ${jobTitle} at ${companyName}`;
        bodyHtml = `
          <h1 style="margin: 0 0 16px 0; font-size: 22px; font-weight: 700; color: #f8fafc;">
            Thank you for applying, ${firstName}!
          </h1>
          <p style="margin: 0 0 16px 0; font-size: 15px; color: #cbd5e1; line-height: 1.6;">
            We have successfully received your application for the <strong>${jobLevel ? `${jobLevel} ` : ''}${jobTitle}</strong> position within our <strong>${department}</strong> team at <strong>${companyName}</strong>.
          </p>

          <div style="background-color: #0f172a; border-radius: 12px; border: 1px solid #334155; padding: 20px; margin: 24px 0;">
            <div style="font-size: 13px; font-weight: 600; color: #818cf8; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 12px;">
              Application Summary
            </div>
            <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="font-size: 14px; color: #cbd5e1;">
              <tr>
                <td style="padding: 6px 0; color: #94a3b8; width: 130px;">Position:</td>
                <td style="padding: 6px 0; font-weight: 600; color: #f1f5f9;">${jobLevel ? `${jobLevel} ` : ''}${jobTitle}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #94a3b8;">Department:</td>
                <td style="padding: 6px 0; color: #f1f5f9;">${department}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #94a3b8;">Submission Date:</td>
                <td style="padding: 6px 0; color: #f1f5f9;">${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</td>
              </tr>
            </table>
          </div>

          <p style="margin: 0 0 16px 0; font-size: 15px; color: #cbd5e1; line-height: 1.6;">
            Our hiring team and AI screening systems are currently reviewing your background and verified technical proficiencies. If your profile aligns with our current requirements, a recruiter will reach out with next steps regarding an interview.
          </p>

          <p style="margin: 24px 0 0 0; font-size: 14px; color: #94a3b8;">
            Best regards,<br>
            <strong style="color: #f1f5f9;">${recruiterName}</strong><br>
            ${companyName}
          </p>
        `;

        bodyText = `Hello ${firstName},\n\nThank you for applying for the ${jobTitle} position at ${companyName}. We have received your application and will review it shortly.\n\nBest regards,\n${recruiterName}`;
        break;
      }

      case 'INTERVIEW_INVITATION': {
        const interviewType = ctx.interviewType || 'Technical Interview';
        const interviewDate = ctx.interviewDate || 'To be scheduled';
        const interviewTime = ctx.interviewTime || 'TBD';
        const duration = ctx.durationMinutes || 45;
        const meetingLink = ctx.meetingLink || 'https://meet.google.com';
        const interviewerName = ctx.interviewerName || 'Engineering Hiring Manager';
        const interviewerRole = ctx.interviewerRole || 'Lead Interviewer';

        subject = `Interview Invitation: ${interviewType} - ${jobTitle}`;
        primaryAction = {
          label: 'Join Video Meeting',
          url: meetingLink,
        };

        bodyHtml = `
          <div style="display: inline-block; background-color: #312e81; color: #a5b4fc; font-size: 12px; font-weight: 600; padding: 4px 12px; border-radius: 9999px; margin-bottom: 16px; border: 1px solid #4338ca;">
            ✦ INTERVIEW SCHEDULED
          </div>
          <h1 style="margin: 0 0 16px 0; font-size: 22px; font-weight: 700; color: #f8fafc;">
            You're invited to interview for ${jobTitle}!
          </h1>
          <p style="margin: 0 0 16px 0; font-size: 15px; color: #cbd5e1; line-height: 1.6;">
            Hi ${firstName}, we were very impressed by your qualifications and would love to invite you to a <strong>${interviewType}</strong> with our team.
          </p>

          <!-- Key Details Card -->
          <div style="background-color: #0f172a; border-radius: 12px; border: 1px solid #334155; padding: 22px; margin: 24px 0;">
            <div style="font-size: 13px; font-weight: 600; color: #818cf8; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 14px;">
              Session Logistics & Calendar Details
            </div>
            <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="font-size: 14px; color: #cbd5e1;">
              <tr>
                <td style="padding: 7px 0; color: #94a3b8; width: 140px;">📅 Date:</td>
                <td style="padding: 7px 0; font-weight: 600; color: #f1f5f9;">${interviewDate}</td>
              </tr>
              <tr>
                <td style="padding: 7px 0; color: #94a3b8;">⏰ Time / Duration:</td>
                <td style="padding: 7px 0; color: #f1f5f9;">${interviewTime} (${duration} minutes)</td>
              </tr>
              <tr>
                <td style="padding: 7px 0; color: #94a3b8;">👤 Interviewer:</td>
                <td style="padding: 7px 0; color: #f1f5f9;">${interviewerName} <span style="color: #94a3b8; font-size: 12px;">(${interviewerRole})</span></td>
              </tr>
              <tr>
                <td style="padding: 7px 0; color: #94a3b8;">🔗 Video Link:</td>
                <td style="padding: 7px 0;"><a href="${meetingLink}" style="color: #818cf8; text-decoration: underline; font-weight: 600;">${meetingLink}</a></td>
              </tr>
            </table>
          </div>

          <div style="background-color: #1e1b4b; border-left: 4px solid #6366f1; border-radius: 0 8px 8px 0; padding: 14px 18px; margin: 20px 0;">
            <div style="font-weight: 600; color: #e0e7ff; font-size: 14px; margin-bottom: 4px;">📎 Calendar Invitation Attached</div>
            <div style="font-size: 13px; color: #c7d2fe;">
              An <code>.ics</code> calendar invite has been attached to this email. You can also add it to your calendar with 1-click using the attached event.
            </div>
          </div>

          <h3 style="margin: 24px 0 12px 0; font-size: 16px; font-weight: 600; color: #f8fafc;">
            What to Expect & How to Prepare:
          </h3>
          <ul style="margin: 0 0 20px 0; padding-left: 20px; font-size: 14px; color: #cbd5e1; line-height: 1.7;">
            <li>Ensure you have a quiet environment with a working webcam and microphone.</li>
            <li>We'll discuss your technical background, past projects, and deep-dive into system scenarios.</li>
            <li>There will be dedicated time at the end for any questions you have about the team, culture, or roadmap.</li>
          </ul>

          <p style="margin: 24px 0 0 0; font-size: 14px; color: #94a3b8;">
            Best regards,<br>
            <strong style="color: #f1f5f9;">${recruiterName}</strong><br>
            ${companyName}
          </p>
        `;

        bodyText = `Hi ${firstName},\n\nYou are invited to a ${interviewType} for the ${jobTitle} position.\n\nDate: ${interviewDate}\nTime: ${interviewTime} (${duration} min)\nInterviewer: ${interviewerName}\nLink: ${meetingLink}\n\nBest regards,\n${recruiterName}`;
        break;
      }

      case 'OFFER_LETTER': {
        const baseSalary = ctx.baseSalary ? `$${Number(ctx.baseSalary).toLocaleString()}` : '$150,000';
        const bonusPercentage = ctx.bonusPercentage || '15';
        const signingBonus = ctx.signingBonus ? `$${Number(ctx.signingBonus).toLocaleString()}` : '$10,000';
        const equityUnits = ctx.equityUnits || 'Standard Equity Grant';
        const startDate = ctx.startDate || 'Two weeks from acceptance';
        const expirationDate = ctx.expirationDate || '7 days from today';
        const reportingManager = ctx.reportingManager || 'Engineering Director';

        subject = `Formal Offer of Employment: ${jobLevel ? `${jobLevel} ` : ''}${jobTitle} - ${companyName}`;
        primaryAction = ctx.portalUrl
          ? { label: 'Review & Sign Offer', url: ctx.portalUrl }
          : undefined;

        bodyHtml = `
          <div style="display: inline-block; background-color: #064e3b; color: #6ee7b7; font-size: 12px; font-weight: 600; padding: 4px 12px; border-radius: 9999px; margin-bottom: 16px; border: 1px solid #059669;">
            ✦ OFFICIAL OFFER EXTENDED
          </div>
          <h1 style="margin: 0 0 16px 0; font-size: 22px; font-weight: 700; color: #f8fafc;">
            Congratulations, ${firstName}! We're thrilled to extend an offer!
          </h1>
          <p style="margin: 0 0 16px 0; font-size: 15px; color: #cbd5e1; line-height: 1.6;">
            On behalf of the hiring committee and executive leadership at <strong>${companyName}</strong>, we are delighted to offer you the position of <strong>${jobLevel ? `${jobLevel} ` : ''}${jobTitle}</strong> on our <strong>${department}</strong> team.
          </p>

          <!-- Compensation Card -->
          <div style="background-color: #0f172a; border-radius: 12px; border: 1px solid #334155; padding: 22px; margin: 24px 0;">
            <div style="font-size: 13px; font-weight: 600; color: #34d399; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 14px;">
              Key Compensation & Package Highlights
            </div>
            <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="font-size: 14px; color: #cbd5e1;">
              <tr>
                <td style="padding: 7px 0; color: #94a3b8; width: 170px;">💵 Annual Base Salary:</td>
                <td style="padding: 7px 0; font-weight: 700; color: #34d399; font-size: 16px;">${baseSalary} / year</td>
              </tr>
              <tr>
                <td style="padding: 7px 0; color: #94a3b8;">🎯 Target Annual Bonus:</td>
                <td style="padding: 7px 0; color: #f1f5f9; font-weight: 600;">${bonusPercentage}%</td>
              </tr>
              <tr>
                <td style="padding: 7px 0; color: #94a3b8;">🎁 Signing Bonus:</td>
                <td style="padding: 7px 0; color: #f1f5f9;">${signingBonus}</td>
              </tr>
              <tr>
                <td style="padding: 7px 0; color: #94a3b8;">📈 Equity Package:</td>
                <td style="padding: 7px 0; color: #f1f5f9;">${equityUnits}</td>
              </tr>
              <tr>
                <td style="padding: 7px 0; color: #94a3b8;">🚀 Target Start Date:</td>
                <td style="padding: 7px 0; color: #f1f5f9;">${startDate}</td>
              </tr>
              <tr>
                <td style="padding: 7px 0; color: #94a3b8;">⏳ Response Deadline:</td>
                <td style="padding: 7px 0; font-weight: 600; color: #fbbf24;">${expirationDate}</td>
              </tr>
              <tr>
                <td style="padding: 7px 0; color: #94a3b8;">👔 Reporting Manager:</td>
                <td style="padding: 7px 0; color: #f1f5f9;">${reportingManager}</td>
              </tr>
            </table>
          </div>

          <p style="margin: 0 0 16px 0; font-size: 15px; color: #cbd5e1; line-height: 1.6;">
            The complete formal offer document with full terms, contingencies, standard 4-year equity vesting schedules, and comprehensive benefits has been generated in your candidate profile.
          </p>

          <p style="margin: 24px 0 0 0; font-size: 14px; color: #94a3b8;">
            Warmest regards,<br>
            <strong style="color: #f1f5f9;">${recruiterName}</strong> & The Executive Team<br>
            ${companyName}
          </p>
        `;

        bodyText = `Congratulations ${firstName}!\n\nWe are delighted to offer you the position of ${jobTitle} at ${companyName}.\nBase Salary: ${baseSalary}\nBonus: ${bonusPercentage}%\nStart Date: ${startDate}\nDeadline: ${expirationDate}\n\nBest regards,\n${recruiterName}`;
        break;
      }

      case 'STAGE_ADVANCEMENT': {
        const stageName = ctx.stageName || 'Next Interview Stage';
        subject = `Application Update: ${stageName} - ${jobTitle}`;
        bodyHtml = `
          <h1 style="margin: 0 0 16px 0; font-size: 22px; font-weight: 700; color: #f8fafc;">
            Great news, ${firstName}!
          </h1>
          <p style="margin: 0 0 16px 0; font-size: 15px; color: #cbd5e1; line-height: 1.6;">
            We have advanced your application for <strong>${jobTitle}</strong> to the <strong>${stageName}</strong> stage.
          </p>
          <div style="background-color: #0f172a; border-radius: 12px; border: 1px solid #334155; padding: 20px; margin: 24px 0;">
            <p style="margin: 0; font-size: 14px; color: #cbd5e1; line-height: 1.6;">
              ${ctx.customMessage || 'Our recruitment team will be in touch shortly with further details and coordination.'}
            </p>
          </div>
          <p style="margin: 24px 0 0 0; font-size: 14px; color: #94a3b8;">
            Best regards,<br>
            <strong style="color: #f1f5f9;">${recruiterName}</strong><br>
            ${companyName}
          </p>
        `;
        bodyText = `Hi ${firstName},\n\nYour application for ${jobTitle} has advanced to: ${stageName}.\n\nBest regards,\n${recruiterName}`;
        break;
      }

      case 'REJECTION': {
        subject = `Update regarding your application for ${jobTitle} at ${companyName}`;
        bodyHtml = `
          <h1 style="margin: 0 0 16px 0; font-size: 20px; font-weight: 700; color: #f8fafc;">
            Application Status Update
          </h1>
          <p style="margin: 0 0 16px 0; font-size: 15px; color: #cbd5e1; line-height: 1.6;">
            Dear ${firstName},
          </p>
          <p style="margin: 0 0 16px 0; font-size: 15px; color: #cbd5e1; line-height: 1.6;">
            Thank you for taking the time to speak with our team and consider opportunities with <strong>${companyName}</strong> for the <strong>${jobTitle}</strong> role.
          </p>
          <p style="margin: 0 0 16px 0; font-size: 15px; color: #cbd5e1; line-height: 1.6;">
            While we were impressed with your background and experience, after careful consideration, we have decided to move forward with other candidates whose skillsets more closely match our immediate needs for this position.
          </p>
          ${
            ctx.rejectionFeedback
              ? `
            <div style="background-color: #0f172a; border-radius: 10px; border: 1px solid #334155; padding: 18px; margin: 20px 0;">
              <div style="font-size: 13px; font-weight: 600; color: #94a3b8; margin-bottom: 8px;">Recruiter Notes:</div>
              <div style="font-size: 14px; color: #cbd5e1; line-height: 1.5;">${ctx.rejectionFeedback}</div>
            </div>
          `
              : ''
          }
          <p style="margin: 0 0 16px 0; font-size: 15px; color: #cbd5e1; line-height: 1.6;">
            We will keep your profile in our talent pool for future openings that match your background. We sincerely wish you the best in your career pursuits.
          </p>
          <p style="margin: 24px 0 0 0; font-size: 14px; color: #94a3b8;">
            Sincerely,<br>
            <strong style="color: #f1f5f9;">${recruiterName}</strong><br>
            ${companyName}
          </p>
        `;
        bodyText = `Dear ${firstName},\n\nThank you for your interest in ${companyName} for the ${jobTitle} position. We have decided to proceed with other candidates at this time.\n\nSincerely,\n${recruiterName}`;
        break;
      }

      case 'CUSTOM':
      default: {
        subject = ctx.customMessage ? this.interpolate('Message from {{companyName}}: {{jobTitle}}', ctx) : `Update from ${companyName}`;
        bodyHtml = `
          <h1 style="margin: 0 0 16px 0; font-size: 20px; font-weight: 700; color: #f8fafc;">
            Hello ${firstName},
          </h1>
          <div style="font-size: 15px; color: #cbd5e1; line-height: 1.7;">
            ${ctx.customMessage ? ctx.customMessage.replace(/\n/g, '<br>') : 'Thank you for connecting with us.'}
          </div>
          <p style="margin: 24px 0 0 0; font-size: 14px; color: #94a3b8;">
            Best regards,<br>
            <strong style="color: #f1f5f9;">${recruiterName}</strong><br>
            ${companyName}
          </p>
        `;
        bodyText = `${ctx.customMessage || 'Message from recruiter'}\n\nBest regards,\n${recruiterName}`;
        break;
      }
    }

    const wrappedHtml = this.wrapInEmailTemplate({
      title: subject,
      preheader: subject,
      contentHtml: bodyHtml,
      primaryAction,
      companyName,
    });

    return {
      subject,
      html: wrappedHtml,
      text: bodyText,
      primaryAction,
    };
  }

  private async sendViaBrevo(
    toArray: string[],
    ccArray: string[] | undefined,
    options: SendEmailOptions
  ): Promise<{ messageId?: string }> {
    const payload: Record<string, any> = {
      sender: {
        name: this.brevoFromName || 'AI Smart Recruitment',
        email: this.brevoFromEmail,
      },
      to: toArray.map(parseEmailRecipient),
      subject: options.subject,
      htmlContent: options.html,
    };

    if (ccArray && ccArray.length > 0) {
      payload.cc = ccArray.map(parseEmailRecipient);
    }

    if (options.text) {
      payload.textContent = options.text;
    }

    if (options.attachments && options.attachments.length > 0) {
      payload.attachment = options.attachments.map((att) => ({
        name: att.filename,
        content: Buffer.isBuffer(att.content)
          ? att.content.toString('base64')
          : Buffer.from(String(att.content), 'utf8').toString('base64'),
      }));
    }

    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': this.brevoApiKey,
      },
      body: JSON.stringify(payload),
    });

    const data: any = await response.json().catch(() => ({}));

    if (!response.ok) {
      const safeErrMsg = redactSensitive(
        data?.message || data?.error || `HTTP ${response.status}`
      );
      throw new Error(`Brevo API delivery failed (${response.status}): ${safeErrMsg}`);
    }

    return {
      messageId: data?.messageId ? String(data.messageId) : undefined,
    };
  }

  /**
   * Dispatch an email via Brevo Transactional Email API, SMTP fallback, or simulated audit log
   */
  async sendEmail(options: SendEmailOptions): Promise<EmailDispatchResult> {
    const toArray = Array.isArray(options.to) ? options.to : [options.to];
    const ccArray = options.cc ? (Array.isArray(options.cc) ? options.cc : [options.cc]) : undefined;
    const fromAddress = `${this.brevoFromName} <${this.brevoFromEmail}>`;
    const templateType = options.templateType || 'CUSTOM';

    const rawSnippet = options.text || options.html.replace(/<[^>]*>?/gm, '');
    const safeSnippet = redactSensitive(rawSnippet).substring(0, 160);

    const auditRecord: EmailAuditRecord = {
      id: `audit-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      to: toArray,
      cc: ccArray,
      subject: options.subject,
      templateType,
      candidateId: options.candidateId,
      applicationId: options.applicationId,
      jobId: options.jobId,
      sentAt: new Date().toISOString(),
      status: this.isSimulatedMode ? 'SIMULATED' : 'DELIVERED',
      previewSnippet: safeSnippet,
    };

    if (this.useBrevo) {
      try {
        const brevoRes = await this.sendViaBrevo(toArray, ccArray, options);
        auditRecord.status = 'DELIVERED';
        auditRecord.messageId = brevoRes.messageId || `brevo-${Date.now()}`;
        this.auditHistory.unshift(auditRecord);

        return {
          success: true,
          messageId: auditRecord.messageId,
          status: 'DELIVERED',
          auditRecord,
        };
      } catch (error: any) {
        const safeErr = redactSensitive(error?.message || 'Brevo delivery failed');
        console.error(`[EmailService] ${safeErr}`);
        auditRecord.status = 'FAILED';
        this.auditHistory.unshift(auditRecord);

        return {
          success: false,
          status: 'FAILED',
          error: safeErr,
          auditRecord,
        };
      }
    }

    if (this.isSimulatedMode || !this.transporter) {
      console.log(`\n================== [EMAIL DISPATCH SIMULATED] ==================`);
      console.log(`To: ${toArray.join(', ')}`);
      if (ccArray) console.log(`Cc: ${ccArray.join(', ')}`);
      console.log(`Subject: ${options.subject}`);
      console.log(`Template: ${templateType}`);
      console.log(`Attachments: ${options.attachments?.map((a) => a.filename).join(', ') || 'None'}`);
      console.log(`Snippet: ${auditRecord.previewSnippet}`);
      console.log(`=================================================================\n`);

      auditRecord.messageId = `sim-${Date.now()}`;
      this.auditHistory.unshift(auditRecord);

      return {
        success: true,
        messageId: auditRecord.messageId,
        status: 'SIMULATED',
        auditRecord,
      };
    }

    try {
      const mailOptions: any = {
        from: fromAddress,
        to: toArray.join(', '),
        cc: ccArray ? ccArray.join(', ') : undefined,
        subject: options.subject,
        html: options.html,
        text: options.text,
        attachments: options.attachments,
      };

      const info = await this.transporter.sendMail(mailOptions);
      auditRecord.status = 'DELIVERED';
      auditRecord.messageId = info.messageId;
      this.auditHistory.unshift(auditRecord);

      return {
        success: true,
        messageId: info.messageId,
        status: 'DELIVERED',
        previewUrl: nodemailer.getTestMessageUrl(info) || undefined,
        auditRecord,
      };
    } catch (error: any) {
      const safeErr = redactSensitive(error?.message || 'Failed to dispatch email');
      console.error(`[EmailService] Failed to send email via SMTP transporter: ${safeErr}`);
      auditRecord.status = 'FAILED';
      this.auditHistory.unshift(auditRecord);

      return {
        success: false,
        status: 'FAILED',
        error: safeErr,
        auditRecord,
      };
    }
  }

  /**
   * Helper to dispatch interview invitations with .ics calendar attachment
   */
  async sendInterviewInvitation(params: {
    candidate: { id: string; name: string; email: string };
    interviewer: { name: string; email: string; role?: string };
    job: { id: string; title: string; department?: string; level?: string };
    applicationId: string;
    interview: {
      id: string;
      type: string;
      scheduledDate: Date;
      durationMinutes: number;
      meetingLink?: string;
    };
    recruiterName?: string;
    ccInterviewer?: boolean;
  }): Promise<{ result: EmailDispatchResult; calendarLinks: WebCalendarLinks; icsContent: string }> {
    const { candidate, interviewer, job, applicationId, interview, recruiterName, ccInterviewer = true } = params;

    const startDate = new Date(interview.scheduledDate);
    const dateFormatted = startDate.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    const timeFormatted = startDate.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short',
    });

    const context: TemplateContext = {
      candidateName: candidate.name,
      candidateEmail: candidate.email,
      jobTitle: job.title,
      jobLevel: job.level,
      department: job.department,
      interviewType: interview.type.replace(/_/g, ' '),
      interviewDate: dateFormatted,
      interviewTime: timeFormatted,
      durationMinutes: interview.durationMinutes,
      meetingLink: interview.meetingLink || 'https://meet.google.com',
      interviewerName: interviewer.name,
      interviewerRole: interviewer.role || 'Interviewer',
      interviewerEmail: interviewer.email,
      recruiterName: recruiterName || 'Recruitment Operations',
    };

    const rendered = this.renderTemplate('INTERVIEW_INVITATION', context);

    // Generate .ics calendar content
    const icsContent = generateIcsCalendarInvite({
      uid: `interview-${interview.id}@smart-recruitment.ai`,
      title: `${interview.type.replace(/_/g, ' ')}: ${candidate.name} - ${job.title}`,
      description: `Interview for ${job.title} (${job.department || 'Engineering'})\nCandidate: ${candidate.name} (${candidate.email})\nInterviewer: ${interviewer.name} (${interviewer.email})\nVideo Link: ${interview.meetingLink || 'TBD'}`,
      location: interview.meetingLink || 'Video Meeting',
      startDate,
      durationMinutes: interview.durationMinutes,
      organizer: {
        name: recruiterName || this.brevoFromName || 'AI Smart Recruitment',
        email: this.brevoFromEmail,
      },
      attendees: [
        { name: candidate.name, email: candidate.email },
        { name: interviewer.name, email: interviewer.email },
      ],
    });

    // Generate 1-click web calendar links
    const calendarLinks = generateWebCalendarLinks({
      title: `${interview.type.replace(/_/g, ' ')}: ${candidate.name} - ${job.title}`,
      description: `Interview Session for ${job.title}\nCandidate: ${candidate.name}\nMeeting Link: ${interview.meetingLink || ''}`,
      location: interview.meetingLink,
      startDate,
      durationMinutes: interview.durationMinutes,
    });

    const attachments: EmailAttachment[] = [
      {
        filename: 'invite.ics',
        content: icsContent,
        contentType: 'text/calendar; charset=utf-8; method=REQUEST',
      },
    ];

    const result = await this.sendEmail({
      to: candidate.email,
      cc: ccInterviewer ? interviewer.email : undefined,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      templateType: 'INTERVIEW_INVITATION',
      attachments,
      candidateId: candidate.id,
      applicationId,
      jobId: job.id,
    });

    return {
      result,
      calendarLinks,
      icsContent,
    };
  }

  /**
   * Helper to dispatch offer letters and compensation packages
   */
  async sendOfferDispatch(params: {
    candidate: { id: string; name: string; email: string };
    job: { id: string; title: string; department?: string; level?: string };
    applicationId: string;
    offerDetails: {
      compensation: {
        baseSalary: number;
        bonusPercentage: number;
        signingBonus: number;
        equitySharesOrUnits: string;
      };
      startDate: string;
      expirationDate: string;
      reportingManager?: string;
      letterMarkdown?: string;
    };
    recruiterName?: string;
    portalToken?: string;
  }): Promise<EmailDispatchResult> {
    const { candidate, job, applicationId, offerDetails, recruiterName, portalToken } = params;

    const appUrl = (
      process.env.APP_URL ||
      process.env.FRONTEND_URL ||
      'http://localhost:3000'
    ).replace(/\/$/, '');
    const portalUrl = portalToken
      ? `${appUrl}/offers/${portalToken}`
      : undefined;

    const context: TemplateContext = {
      candidateName: candidate.name,
      candidateEmail: candidate.email,
      jobTitle: job.title,
      jobLevel: job.level,
      department: job.department,
      baseSalary: offerDetails.compensation.baseSalary,
      bonusPercentage: offerDetails.compensation.bonusPercentage,
      signingBonus: offerDetails.compensation.signingBonus,
      equityUnits: offerDetails.compensation.equitySharesOrUnits,
      startDate: offerDetails.startDate,
      expirationDate: offerDetails.expirationDate,
      reportingManager: offerDetails.reportingManager,
      offerMarkdown: offerDetails.letterMarkdown,
      recruiterName: recruiterName || 'Talent Acquisition Team',
      portalUrl,
    };

    const rendered = this.renderTemplate('OFFER_LETTER', context);

    const attachments: EmailAttachment[] = [];
    if (offerDetails.letterMarkdown) {
      attachments.push({
        filename: `Offer_Letter_${candidate.name.replace(/\s+/g, '_')}.md`,
        content: offerDetails.letterMarkdown,
        contentType: 'text/markdown; charset=utf-8',
      });
    }

    return await this.sendEmail({
      to: candidate.email,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      templateType: 'OFFER_LETTER',
      attachments,
      candidateId: candidate.id,
      applicationId,
      jobId: job.id,
    });
  }

  /**
   * Escape HTML special characters for safe interpolation in email templates
   */
  private escapeHtml(value: string): string {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Dispatch a styled role invitation email with single-use registration code and direct sign-up link
   */
  async sendRoleInvitationEmail(params: {
    email: string;
    role: 'HR' | 'RECRUITER' | 'INTERVIEWER' | string;
    invitationCode: string;
    inviteUrl: string;
    expiresAt: Date;
    invitedBy?: string;
    customMessage?: string;
  }): Promise<EmailDispatchResult> {
    const roleLabels: Record<string, string> = {
      HR: 'HR Specialist',
      RECRUITER: 'Recruiter',
      INTERVIEWER: 'Interviewer',
    };
    const roleDisplay = roleLabels[params.role] || params.role;
    const companyName = this.brevoFromName || 'AI Smart Recruitment';
    const expiryDisplay = new Date(params.expiresAt).toLocaleDateString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });

    const safeRoleDisplay = this.escapeHtml(roleDisplay);
    const safeRoleCode = this.escapeHtml(params.role);
    const safeCode = this.escapeHtml(params.invitationCode);
    const safeInvitedBy = params.invitedBy ? this.escapeHtml(params.invitedBy) : 'Platform Administrator';
    const trimmedMessage = params.customMessage?.trim();

    const customNoteHtml = trimmedMessage
      ? `
        <div style="margin: 20px 0; padding: 14px 18px; background-color: #0f172a; border-left: 3px solid #818cf8; border-radius: 6px;">
          <div style="font-size: 11px; font-weight: 700; color: #a5b4fc; text-transform: uppercase; letter-spacing: 0.7px; margin-bottom: 6px;">
            Message from Administrator
          </div>
          <p style="margin: 0; font-size: 14px; color: #e2e8f0; white-space: pre-line;">${this.escapeHtml(trimmedMessage)}</p>
        </div>
      `
      : '';

    const subject = `You're Invited to Join ${companyName} as ${roleDisplay}`;
    const contentHtml = `
      <p style="margin: 0 0 16px 0; font-size: 16px; color: #f8fafc; font-weight: 600;">
        Hello,
      </p>
      <p style="margin: 0 0 18px 0; font-size: 15px; color: #cbd5e1;">
        <strong style="color: #f8fafc;">${safeInvitedBy}</strong> has invited you to join <strong style="color: #f8fafc;">${this.escapeHtml(companyName)}</strong> with the <strong style="color: #93c5fd;">${safeRoleDisplay}</strong> (${safeRoleCode}) role.
      </p>
      ${customNoteHtml}
      <div style="margin: 22px 0; padding: 18px 20px; background-color: #0f172a; border: 1px solid #334155; border-radius: 10px; text-align: center;">
        <div style="font-size: 11px; font-weight: 700; color: #94a3b8; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px;">
          Your Single-Use Invitation Code
        </div>
        <div style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 18px; font-weight: 700; color: #34d399; letter-spacing: 1px; word-break: break-all;">
          ${safeCode}
        </div>
        <div style="font-size: 12px; color: #94a3b8; margin-top: 8px;">
          Expires on <strong style="color: #e2e8f0;">${this.escapeHtml(expiryDisplay)}</strong>
        </div>
      </div>
      <p style="margin: 0 0 8px 0; font-size: 13px; color: #94a3b8;">
        Click the button below to pre-fill your role and invitation code on the registration page, or copy the code above during sign up.
      </p>
    `;

    const html = this.wrapInEmailTemplate({
      title: subject,
      preheader: `Invitation to join ${companyName} as ${roleDisplay} (Code: ${params.invitationCode})`,
      contentHtml,
      primaryAction: {
        label: 'Accept Invitation & Create Account',
        url: params.inviteUrl,
      },
      companyName,
    });

    const textLines = [
      `You have been invited to join ${companyName} as ${roleDisplay} (${params.role}).`,
      `Invited by: ${params.invitedBy || 'Platform Administrator'}`,
      ...(trimmedMessage ? ['', `Message: ${trimmedMessage}`] : []),
      '',
      `Single-Use Invitation Code: ${params.invitationCode}`,
      `Expires: ${expiryDisplay}`,
      `Accept & Register: ${params.inviteUrl}`,
    ];

    return this.sendEmail({
      to: params.email,
      subject,
      html,
      text: textLines.join('\n'),
      templateType: 'ROLE_INVITATION',
    });
  }

  /**
   * Retrieve communication dispatch audit records
   */
  getAuditHistory(candidateId?: string, applicationId?: string): EmailAuditRecord[] {
    if (candidateId) {
      return this.auditHistory.filter((a) => a.candidateId === candidateId);
    }
    if (applicationId) {
      return this.auditHistory.filter((a) => a.applicationId === applicationId);
    }
    return this.auditHistory;
  }
}

export default new EmailService();

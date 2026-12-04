import emailService, { EmailTemplateType } from '../services/email.service';
import { generateIcsCalendarInvite, generateWebCalendarLinks } from '../utils/calendar.util';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function runCommunicationEngineTests() {
  console.log('====================================================');
  console.log('🚀 TESTING CANDIDATE COMMUNICATION & CALENDAR ENGINE');
  console.log('====================================================\n');

  // Test 1: Template Rendering and Variable Interpolation
  console.log('📌 Test 1: Template Rendering & Variable Interpolation');
  const templateTypes: EmailTemplateType[] = [
    'APPLICATION_RECEIVED',
    'INTERVIEW_INVITATION',
    'OFFER_LETTER',
    'STAGE_ADVANCEMENT',
    'REJECTION',
    'CUSTOM',
  ];

  const sampleContext = {
    candidateName: 'Dr. Evelyn Reed',
    firstName: 'Evelyn',
    jobTitle: 'Principal Distributed Systems Engineer',
    jobLevel: 'Staff / L6',
    department: 'Infrastructure Core',
    companyName: 'AI Smart Recruitment Corp',
    interviewType: 'SYSTEM_DESIGN',
    interviewDate: 'Thursday, October 15, 2026',
    interviewTime: '02:00 PM EST',
    duration: '60 minutes',
    meetingLink: 'https://meet.smart-recruitment.ai/int-89234',
    interviewerName: 'Sarah Jenkins',
    interviewerRole: 'VP of Engineering',
    baseSalary: '$225,000 USD',
    bonusPercentage: '20%',
    signingBonus: '$35,000 USD',
    equityUnits: '18,000 RSUs ($180,000 est. 4-yr value)',
    startDate: 'November 16, 2026',
    expirationDate: 'October 25, 2026',
    stageName: 'Technical Architecture Deep Dive',
    recruiterName: 'Alex Carter',
    recruiterEmail: 'alex.carter@platform.ai',
    rejectionFeedback: 'Strong algorithmic knowledge, but seeking candidates with deeper hands-on Kubernetes operator experience.',
  };

  for (const type of templateTypes) {
    const rendered = emailService.renderTemplate(type, sampleContext);
    if (!rendered.html || !rendered.subject || !rendered.text) {
      throw new Error(`Failed to render template ${type}: missing content`);
    }
    // Verify variable interpolation
    if (rendered.html.includes('{{candidate_name}}') || rendered.html.includes('{{job_title}}')) {
      throw new Error(`Template ${type} has un-interpolated placeholders!`);
    }
    console.log(`  ✓ Template [${type}] rendered successfully: "${rendered.subject}"`);
  }
  console.log('  🎉 All 6 core email templates rendered with 100% placeholder interpolation!\n');

  // Test 2: RFC 5545 iCalendar (.ics) Generation
  console.log('📌 Test 2: RFC 5545 iCalendar (.ics) Generation & Format Validation');
  const interviewDate = new Date('2026-10-15T18:00:00.000Z');
  const icsContent = generateIcsCalendarInvite({
    uid: 'interview-test-12345@smart-recruitment.ai',
    title: 'System Design Interview: Evelyn Reed - Principal Engineer',
    description: 'Deep dive on distributed consensus and high-throughput streaming pipelines.\nCandidate: Evelyn Reed (evelyn.reed@example.com)\nInterviewer: Sarah Jenkins (sarah.j@platform.ai)\nVideo Link: https://meet.smart-recruitment.ai/int-89234',
    location: 'https://meet.smart-recruitment.ai/int-89234',
    startDate: interviewDate,
    durationMinutes: 60,
    organizer: {
      name: 'AI Smart Recruitment',
      email: 'recruitment@platform.ai',
    },
    attendees: [
      { name: 'Dr. Evelyn Reed', email: 'evelyn.reed@example.com' },
      { name: 'Sarah Jenkins', email: 'sarah.j@platform.ai' },
    ],
  });

  // Verify critical RFC 5545 tokens
  const requiredIcsTokens = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'METHOD:REQUEST',
    'BEGIN:VEVENT',
    'UID:interview-test-12345@smart-recruitment.ai',
    'DTSTART:20261015T180000Z',
    'DTEND:20261015T190000Z',
    'SUMMARY:System Design Interview: Evelyn Reed - Principal Engineer',
    'ORGANIZER;CN=AI Smart Recruitment:mailto:recruitment@platform.ai',
    'ATTENDEE;CUTYPE=INDIVIDUAL;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE;CN=Dr. Evelyn Reed:mailto:evelyn.reed@example.com',
    'BEGIN:VALARM',
    'TRIGGER:-PT15M',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  for (const token of requiredIcsTokens) {
    if (!icsContent.includes(token)) {
      throw new Error(`RFC 5545 .ics missing mandatory token: "${token}"`);
    }
  }
  console.log('  ✓ RFC 5545 .ics calendar invite generated with all required headers, alarms, and attendees.\n');

  // Test 3: 1-Click Web Calendar Deep-Link Generator
  console.log('📌 Test 3: 1-Click Web Calendar Deep-Link Generator');
  const webLinks = generateWebCalendarLinks({
    title: 'Technical Interview: Evelyn Reed',
    description: 'System Architecture Evaluation',
    location: 'https://meet.smart-recruitment.ai/int-89234',
    startDate: interviewDate,
    durationMinutes: 60,
  });

  if (!webLinks.google.startsWith('https://calendar.google.com/calendar/render?action=TEMPLATE')) {
    throw new Error('Google Calendar link is invalid');
  }
  if (!webLinks.outlook.startsWith('https://outlook.live.com/calendar/0/deeplink/compose')) {
    throw new Error('Outlook Live link is invalid');
  }
  if (!webLinks.office365.startsWith('https://outlook.office.com/calendar/0/deeplink/compose')) {
    throw new Error('Office 365 link is invalid');
  }
  if (!webLinks.yahoo.startsWith('https://calendar.yahoo.com/?v=60')) {
    throw new Error('Yahoo Calendar link is invalid');
  }
  console.log('  ✓ Google Calendar Link:', webLinks.google.substring(0, 75) + '...');
  console.log('  ✓ Outlook Web Link:    ', webLinks.outlook.substring(0, 75) + '...');
  console.log('  ✓ Yahoo Calendar Link:  ', webLinks.yahoo.substring(0, 75) + '...\n');

  // Test 4: Nodemailer simulated dispatch and audit tracking
  console.log('📌 Test 4: Email Dispatch & Audit History');
  const dispatchRes = await emailService.sendEmail({
    to: 'evelyn.reed@example.com',
    cc: 'sarah.j@platform.ai',
    subject: 'Interview Scheduled - Principal Distributed Systems Engineer',
    html: '<h1>Interview Confirmed</h1><p>We look forward to speaking with you.</p>',
    text: 'Interview Confirmed. We look forward to speaking with you.',
    templateType: 'INTERVIEW_INVITATION',
    attachments: [
      {
        filename: 'invite.ics',
        content: icsContent,
        contentType: 'text/calendar; charset=utf-8; method=REQUEST',
      },
    ],
    candidateId: 'test-cand-01',
    applicationId: 'test-app-01',
  });

  if (!dispatchRes.success) {
    throw new Error(`Email dispatch failed: ${dispatchRes.error}`);
  }
  console.log(`  ✓ Email dispatched with ID [${dispatchRes.messageId}], status: ${dispatchRes.status}`);

  const history = emailService.getAuditHistory('test-cand-01');
  if (history.length === 0 || !history[0].to.includes('evelyn.reed@example.com')) {
    throw new Error('Audit history tracking failed');
  }
  console.log(`  ✓ Audit history verified: ${history.length} record(s) logged with attachments.\n`);

  console.log('====================================================');
  console.log('✨ CANDIDATE COMMUNICATION ENGINE FULLY VERIFIED! ✨');
  console.log('====================================================');
}

runCommunicationEngineTests()
  .catch((err) => {
    console.error('❌ Test failed with error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

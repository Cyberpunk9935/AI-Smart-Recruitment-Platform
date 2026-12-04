export interface IcsCalendarParams {
  uid: string;
  title: string;
  description: string;
  location?: string;
  startDate: Date;
  durationMinutes: number;
  organizer?: {
    name: string;
    email: string;
  };
  attendees?: Array<{
    name: string;
    email: string;
  }>;
  status?: 'CONFIRMED' | 'TENTATIVE' | 'CANCELLED';
  sequence?: number;
}

export interface WebCalendarLinkParams {
  title: string;
  description: string;
  location?: string;
  startDate: Date;
  durationMinutes: number;
}

export interface WebCalendarLinks {
  google: string;
  outlook: string;
  office365: string;
  yahoo: string;
}

/**
 * Format a JavaScript Date to UTC iCalendar format: YYYYMMDDTHHMMSSZ
 */
function formatUtcIcsDate(date: Date): string {
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
  const year = date.getUTCFullYear();
  const month = pad(date.getUTCMonth() + 1);
  const day = pad(date.getUTCDate());
  const hours = pad(date.getUTCHours());
  const minutes = pad(date.getUTCMinutes());
  const seconds = pad(date.getUTCSeconds());
  return `${year}${month}${day}T${hours}${minutes}${seconds}Z`;
}

/**
 * Escape text for iCalendar RFC 5545 format
 */
function escapeIcsText(text: string): string {
  if (!text) return '';
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\n|\r/g, '\\n');
}

/**
 * Generate RFC 5545 compliant .ics iCalendar file content
 */
export function generateIcsCalendarInvite(params: IcsCalendarParams): string {
  const {
    uid,
    title,
    description,
    location = '',
    startDate,
    durationMinutes = 45,
    organizer = { name: 'AI Smart Recruitment', email: 'recruitment@platform.ai' },
    attendees = [],
    status = 'CONFIRMED',
    sequence = 0,
  } = params;

  const now = new Date();
  const dtStamp = formatUtcIcsDate(now);
  const dtStart = formatUtcIcsDate(startDate);
  const endDate = new Date(startDate.getTime() + durationMinutes * 60 * 1000);
  const dtEnd = formatUtcIcsDate(endDate);

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'PRODID:-//AI Smart Recruitment//Interview Scheduling Platform//EN',
    'VERSION:2.0',
    'CALSCALE:GREGORIAN',
    'METHOD:REQUEST',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(title)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    location ? `LOCATION:${escapeIcsText(location)}` : '',
    `ORGANIZER;CN=${escapeIcsText(organizer.name)}:mailto:${organizer.email}`,
  ];

  // Add Attendees
  attendees.forEach((att) => {
    lines.push(
      `ATTENDEE;CUTYPE=INDIVIDUAL;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE;CN=${escapeIcsText(
        att.name
      )}:mailto:${att.email}`
    );
  });

  lines.push(`STATUS:${status}`);
  lines.push(`SEQUENCE:${sequence}`);
  lines.push('TRANSP:OPAQUE');
  lines.push('BEGIN:VALARM');
  lines.push('ACTION:DISPLAY');
  lines.push('DESCRIPTION:Interview Reminder - 15 Minutes Before');
  lines.push('TRIGGER:-PT15M');
  lines.push('END:VALARM');
  lines.push('END:VEVENT');
  lines.push('END:VCALENDAR');

  return lines.filter(Boolean).join('\r\n');
}

/**
 * Generate 1-click web calendar URLs (Google, Outlook, Office 365, Yahoo)
 */
export function generateWebCalendarLinks(params: WebCalendarLinkParams): WebCalendarLinks {
  const { title, description, location = '', startDate, durationMinutes = 45 } = params;

  const endDate = new Date(startDate.getTime() + durationMinutes * 60 * 1000);
  const startUtc = formatUtcIcsDate(startDate);
  const endUtc = formatUtcIcsDate(endDate);

  // Google Calendar URL
  const googleParams = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${startUtc}/${endUtc}`,
    details: description,
    location: location,
  });
  const google = `https://calendar.google.com/calendar/render?${googleParams.toString()}`;

  // Outlook Live URL
  const outlookParams = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: title,
    body: description,
    location: location,
    startdt: startDate.toISOString(),
    enddt: endDate.toISOString(),
  });
  const outlook = `https://outlook.live.com/calendar/0/deeplink/compose?${outlookParams.toString()}`;

  // Office 365 Outlook URL
  const office365 = `https://outlook.office.com/calendar/0/deeplink/compose?${outlookParams.toString()}`;

  // Yahoo Calendar URL
  const yahooStart = formatUtcIcsDate(startDate).replace('Z', '');
  const yahooDuration = `${Math.floor(durationMinutes / 60)
    .toString()
    .padStart(2, '0')}${(durationMinutes % 60).toString().padStart(2, '0')}`;
  const yahooParams = new URLSearchParams({
    v: '60',
    title: title,
    st: yahooStart,
    dur: yahooDuration,
    desc: description,
    in_loc: location,
  });
  const yahoo = `https://calendar.yahoo.com/?${yahooParams.toString()}`;

  return {
    google,
    outlook,
    office365,
    yahoo,
  };
}

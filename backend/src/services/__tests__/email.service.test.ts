import { EmailService } from '../email.service';

describe('EmailService (Brevo Transactional Integration)', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('dispatches email via POST https://api.brevo.com/v3/smtp/email with api-key header and attachments', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ messageId: '<brevo-msg-123@brevo.com>' }),
    });
    global.fetch = fetchMock as any;

    const svc = new EmailService({
      brevoApiKey: 'xkeysib-test-secret-key-value-123456',
      brevoFromEmail: 'sawansahani2005@gmail.com',
      brevoFromName: 'AI Smart Recruitment',
    });

    const res = await svc.sendEmail({
      to: 'candidate@example.com',
      cc: 'interviewer@example.com',
      subject: 'Interview Invitation',
      html: '<p>Hello Candidate</p>',
      text: 'Reset link https://app/reset-password?token=secret123token456',
      attachments: [
        {
          filename: 'invite.ics',
          content: 'BEGIN:VCALENDAR\nEND:VCALENDAR',
          contentType: 'text/calendar',
        },
      ],
    });

    expect(res.success).toBe(true);
    expect(res.status).toBe('DELIVERED');
    expect(res.messageId).toBe('<brevo-msg-123@brevo.com>');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(init.method).toBe('POST');
    expect(init.headers['api-key']).toBe('xkeysib-test-secret-key-value-123456');

    const body = JSON.parse(init.body);
    expect(body.sender).toEqual({
      name: 'AI Smart Recruitment',
      email: 'sawansahani2005@gmail.com',
    });
    expect(body.to).toEqual([{ email: 'candidate@example.com' }]);
    expect(body.cc).toEqual([{ email: 'interviewer@example.com' }]);
    expect(body.attachment[0].name).toBe('invite.ics');
    expect(res.auditRecord?.previewSnippet).not.toContain('secret123token456');
  });

  it('handles Brevo HTTP errors safely without leaking api-key or reset tokens', async () => {
    const errSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const fetchMock = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({
        message: 'Unauthorized for key xkeysib-leak-should-not-appear and token=rawtoken999',
      }),
    });
    global.fetch = fetchMock as any;

    const svc = new EmailService({
      brevoApiKey: 'xkeysib-test-secret-key-value-123456',
      brevoFromEmail: 'sawansahani2005@gmail.com',
      brevoFromName: 'AI Smart Recruitment',
    });

    const res = await svc.sendEmail({
      to: 'user@example.com',
      subject: 'Password Reset',
      html: '<p>Reset</p>',
      text: 'Reset link http://localhost:3000/reset-password?token=rawtoken999',
    });

    expect(res.success).toBe(false);
    expect(res.status).toBe('FAILED');
    expect(res.error).not.toContain('xkeysib-');
    expect(res.error).not.toContain('rawtoken999');
    const loggedText = errSpy.mock.calls.flat().join(' ');
    expect(loggedText).not.toContain('xkeysib-');
    expect(loggedText).not.toContain('rawtoken999');
  });

  it('sends a styled role invitation email via Brevo containing the code, invite link, and escaped custom message', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ messageId: '<invite-msg-1@brevo.com>' }),
    });
    global.fetch = fetchMock as any;

    const svc = new EmailService({
      brevoApiKey: 'xkeysib-test-secret-key-value-123456',
      brevoFromEmail: 'sawansahani2005@gmail.com',
      brevoFromName: 'AI Smart Recruitment',
    });

    const res = await svc.sendRoleInvitationEmail({
      email: 'new.recruiter@example.com',
      role: 'RECRUITER',
      invitationCode: 'INV-ABCDEF123456',
      inviteUrl: 'http://localhost:3000/register?role=HR_RECRUITER&invite=INV-ABCDEF123456',
      expiresAt: new Date('2026-12-11T00:00:00Z'),
      invitedBy: 'admin@example.com',
      customMessage: 'Welcome <team> & engineering hiring!',
    });

    expect(res.success).toBe(true);
    expect(res.status).toBe('DELIVERED');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [, init] = fetchMock.mock.calls[0];
    const body = JSON.parse(init.body);
    expect(body.to).toEqual([{ email: 'new.recruiter@example.com' }]);
    expect(body.subject).toContain('Recruiter');
    expect(body.htmlContent).toContain('INV-ABCDEF123456');
    expect(body.htmlContent).toContain('http://localhost:3000/register?role=HR_RECRUITER&invite=INV-ABCDEF123456');
    expect(body.htmlContent).toContain('Welcome &lt;team&gt; &amp; engineering hiring!');
    expect(body.textContent).toContain('INV-ABCDEF123456');
  });
});

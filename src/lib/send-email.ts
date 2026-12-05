// One place that sends email for the whole app. Uses Resend when RESEND_API_KEY
// is set, otherwise SendGrid (SENDGRID_API_KEY). The From address is EMAIL_FROM,
// falling back to SENDGRID_FROM_EMAIL; with Resend it must be on a domain verified in Resend.

export interface EmailAttachment { filename: string; content: string /* base64 */; type?: string }
export interface EmailMessage {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  fromName?: string;
  /** Overrides EMAIL_FROM for this message */
  fromEmail?: string;
  replyTo?: string;
  attachments?: EmailAttachment[];
}

const clean = (v: string | undefined) => v?.trim().replace(/^["']|["']$/g, '') || undefined;

export function emailProvider(): 'resend' | 'sendgrid' | null {
  if (clean(process.env.RESEND_API_KEY)) return 'resend';
  if (clean(process.env.SENDGRID_API_KEY)) return 'sendgrid';
  return null;
}

export function defaultFromEmail(): string | undefined {
  return clean(process.env.EMAIL_FROM) ?? clean(process.env.SENDGRID_FROM_EMAIL);
}

/**
 * Sends one copy per recipient (nobody sees the other addresses).
 * Throws an Error with a readable message on failure.
 */
export async function sendEmail(msg: EmailMessage): Promise<void> {
  const recipients = (Array.isArray(msg.to) ? msg.to : [msg.to]).filter(Boolean);
  if (recipients.length === 0) throw new Error('No recipients.');
  const fromEmail = msg.fromEmail ?? defaultFromEmail();
  if (!fromEmail) throw new Error('Email is not set up: set EMAIL_FROM in Vercel.');
  const provider = emailProvider();
  if (!provider) throw new Error('Email is not set up: set RESEND_API_KEY in Vercel.');

  if (provider === 'resend') {
    const key = clean(process.env.RESEND_API_KEY)!;
    const from = msg.fromName ? `${msg.fromName.replace(/[<>"]/g, '')} <${fromEmail}>` : fromEmail;
    for (const to of recipients) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from,
          to: [to],
          subject: msg.subject,
          html: msg.html,
          text: msg.text,
          reply_to: msg.replyTo,
          attachments: msg.attachments?.map((a) => ({ filename: a.filename, content: a.content })),
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({} as { message?: string }));
        const detail = (body as { message?: string }).message ?? res.statusText;
        if (res.status === 401 || res.status === 403) {
          throw new Error(`Resend refused the send (${res.status}): ${detail}. Check RESEND_API_KEY, and that ${fromEmail} is on a domain verified in Resend.`);
        }
        throw new Error(`Resend error ${res.status}: ${detail}`);
      }
    }
    return;
  }

  const sgMail = (await import('@sendgrid/mail')).default;
  sgMail.setApiKey(clean(process.env.SENDGRID_API_KEY)!);
  try {
    await sgMail.send({
      to: recipients,
      from: msg.fromName ? { email: fromEmail, name: msg.fromName } : fromEmail,
      replyTo: msg.replyTo,
      subject: msg.subject,
      html: msg.html,
      text: msg.text,
      attachments: msg.attachments?.map((a) => ({ ...a, disposition: 'attachment' })),
      isMultiple: true,
    });
  } catch (err) {
    const e = err as { code?: number; response?: { body?: { errors?: { message?: string }[] } } };
    const detail = e.response?.body?.errors?.map((x) => x.message).filter(Boolean).join('; ');
    if (e.code === 401) throw new Error('SendGrid rejected the API key (SENDGRID_API_KEY).');
    if (e.code === 403) throw new Error(`SendGrid refused to send${detail ? `: ${detail}` : ''}. ${fromEmail} must be a verified sender.`);
    throw new Error(`SendGrid error${e.code ? ` ${e.code}` : ''}${detail ? `: ${detail}` : ''}`);
  }
}

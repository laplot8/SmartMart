import { BREVO_API_KEY, MAIL_FROM } from '../config/email';
import { IS_PRODUCTION } from '../config/constants';

export interface EmailOptions {
  to: string;
  subject: string;
  /** Plain-text version — always sent, and the only content in the dev console-log fallback. */
  body: string;
  /** Optional branded HTML version, built via utils/emailTemplate.ts. */
  html?: string;
}

const parseSender = (mailFrom: string): { name: string; email: string } => {
  const match = mailFrom.match(/^(.*?)\s*<(.+)>$/);
  if (match) {
    return { name: match[1].trim(), email: match[2].trim() };
  }
  return { name: 'SmartMart', email: mailFrom.trim() };
};

// Appended once here — rather than to every individual message string at
// each call site — so every transactional email (present and future) gets
// the disclaimer with no risk of a call site forgetting it.
const AUTOMATED_EMAIL_NOTICE = "This is an automated email — please don't reply to this message.";

export const sendEmail = async (options: EmailOptions): Promise<void> => {
  const body = `${options.body}\n\n${AUTOMATED_EMAIL_NOTICE}`;

  if (!BREVO_API_KEY) {
    // This fallback prints OTPs and password-reset links in plaintext to
    // stdout — fine for local development (no email provider configured
    // yet), but a real secret-leakage risk if it ever ran unnoticed in
    // production (server logs are frequently shipped to log aggregators,
    // crash reporters, or ops tooling with a much wider audience than "the
    // developer's terminal"). Refuse to run this path in production instead
    // of silently leaking credentials into logs.
    if (IS_PRODUCTION) {
      throw new Error('BREVO_API_KEY is not configured — cannot send email in production.');
    }
    console.log(`[EMAIL] To: ${options.to}`);
    console.log(`[EMAIL] Subject: ${options.subject}`);
    console.log(`[EMAIL] Body: ${body}`);
    console.log('[EMAIL] Note: BREVO_API_KEY not configured. Email is logged to console only.');
    return;
  }

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': BREVO_API_KEY,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sender: parseSender(MAIL_FROM),
      to: [{ email: options.to }],
      subject: options.subject,
      textContent: body,
      ...(options.html ? { htmlContent: options.html } : {}),
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Brevo API error (${response.status}): ${errorBody}`);
  }
};

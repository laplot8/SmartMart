import { BREVO_API_KEY, MAIL_FROM } from '../config/email';

export interface EmailOptions {
  to: string;
  subject: string;
  body: string;
}

const parseSender = (mailFrom: string): { name: string; email: string } => {
  const match = mailFrom.match(/^(.*?)\s*<(.+)>$/);
  if (match) {
    return { name: match[1].trim(), email: match[2].trim() };
  }
  return { name: 'SmartMart', email: mailFrom.trim() };
};

export const sendEmail = async (options: EmailOptions): Promise<void> => {
  if (!BREVO_API_KEY) {
    console.log(`[EMAIL] To: ${options.to}`);
    console.log(`[EMAIL] Subject: ${options.subject}`);
    console.log(`[EMAIL] Body: ${options.body}`);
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
      textContent: options.body,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Brevo API error (${response.status}): ${errorBody}`);
  }
};

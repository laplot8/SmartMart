// Brevo's SMTP relay — free tier sends to any recipient (not just your own
// verified address, unlike most transactional-email free tiers) once a
// single sender email is confirmed, with no custom domain/DNS setup needed.
export const SMTP_HOST = process.env.SMTP_HOST || 'smtp-relay.brevo.com';
export const SMTP_PORT = parseInt(process.env.SMTP_PORT || '587', 10);
export const SMTP_USER = process.env.SMTP_USER || '';
export const SMTP_PASS = process.env.SMTP_PASS || '';
export const MAIL_FROM = process.env.MAIL_FROM || 'SmartMart <no-reply@smartmart.app>';

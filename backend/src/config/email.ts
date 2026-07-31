export const SMTP_HOST = process.env.MAILTRAP_HOST || 'sandbox.smtp.mailtrap.io';
export const SMTP_PORT = parseInt(process.env.MAILTRAP_PORT || '2525', 10);
export const SMTP_USER = process.env.MAILTRAP_USER || '';
export const SMTP_PASS = process.env.MAILTRAP_PASS || '';
export const MAIL_FROM = process.env.MAIL_FROM || 'SmartMart <no-reply@demomailtrap.co>';

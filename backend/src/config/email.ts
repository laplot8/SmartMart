// Brevo's transactional email HTTP API — sends over plain HTTPS (443), which
// unlike Brevo's SMTP relay (port 587) isn't blocked by hosts such as
// Render's free tier that restrict outbound SMTP ports. Free tier sends to
// any recipient (not just your own verified address) once a single sender
// email is confirmed, with no custom domain/DNS setup needed.
export const BREVO_API_KEY = process.env.BREVO_API_KEY || '';
export const MAIL_FROM = process.env.MAIL_FROM || 'SmartMart <no-reply@smartmart.app>';

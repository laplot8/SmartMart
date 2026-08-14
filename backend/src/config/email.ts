// Brevo's transactional email HTTP API — sends over plain HTTPS (443), which
// unlike Brevo's SMTP relay (port 587) isn't blocked by hosts such as
// Render's free tier that restrict outbound SMTP ports. Free tier sends to
// any recipient (not just your own verified address) once a single sender
// email is confirmed, with no custom domain/DNS setup needed.
export const BREVO_API_KEY = process.env.BREVO_API_KEY || '';
export const MAIL_FROM = process.env.MAIL_FROM || 'SmartMart <no-reply@smartmart.app>';

// The branded logo shown in the header of every HTML email. Uploaded once
// via `npm run seed:email-logo` (src/scripts/uploadEmailLogo.ts) to a fixed
// Cloudinary public_id, then referenced here as a delivery URL — resolving
// it from CLOUDINARY_CLOUD_NAME (already required for product/avatar
// uploads) means it correctly points at each environment's own Cloudinary
// account with no extra required config. EMAIL_LOGO_URL can still override
// it outright (e.g. to point at a different CDN/asset).
const EMAIL_LOGO_PUBLIC_ID = 'smartmart/branding/email-logo';
export const EMAIL_LOGO_URL =
  process.env.EMAIL_LOGO_URL ||
  (process.env.CLOUDINARY_CLOUD_NAME
    ? `https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload/w_320,q_auto,f_png/${EMAIL_LOGO_PUBLIC_ID}`
    : '');

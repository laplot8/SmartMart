import { EMAIL_LOGO_URL } from '../config/email';

export interface EmailButton {
  label: string;
  url: string;
}

export interface EmailTemplateOptions {
  /** Short preview text shown next to the subject in inbox lists (hidden in the body). */
  preheader?: string;
  heading: string;
  /** Each entry renders as its own paragraph, in order. */
  paragraphs: string[];
  /** Renders as a large, letter-spaced code block — used for OTPs. */
  code?: string;
  button?: EmailButton;
}

const BRAND_NAVY = '#142850';
const BRAND_BLUE = '#4A90E2';
const BRAND_ORANGE = '#F5821F';
const TEXT_GRAY = '#51555C';
const MUTED_GRAY = '#9AA0A6';
const BORDER_GRAY = '#E5E8EC';
const BG_GRAY = '#F3F5F8';
const FONT_STACK = "Helvetica, Arial, 'Segoe UI', sans-serif";

// Every dynamic string reaching this template — user names, admin-typed
// suspension/rejection reasons, tokens — gets interpolated into raw HTML,
// so it all has to be escaped here. Left unescaped, a "<" in someone's name
// or a crafted reason string would corrupt the layout, or worse, inject
// markup into an email SmartMart sends on the recipient's behalf.
const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const renderLogo = (): string => {
  if (!EMAIL_LOGO_URL) {
    // No logo URL resolved (e.g. CLOUDINARY_CLOUD_NAME unset in this
    // environment) — fall back to a text wordmark instead of shipping a
    // broken-image icon in every email.
    return `<span style="font-family:${FONT_STACK};font-size:22px;font-weight:700;letter-spacing:0.3px;">
      <span style="color:${BRAND_NAVY};">Smart</span><span style="color:${BRAND_ORANGE};">Mart</span>
    </span>`;
  }
  return `<img src="${escapeHtml(EMAIL_LOGO_URL)}" alt="SmartMart" width="160" style="display:block;width:160px;max-width:60%;height:auto;border:0;outline:none;text-decoration:none;" />`;
};

const renderButton = (button: EmailButton): string => `
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px auto 4px;">
        <tr>
          <td style="border-radius:6px;background-color:${BRAND_BLUE};">
            <a href="${escapeHtml(button.url)}" target="_blank" style="display:inline-block;padding:14px 32px;font-family:${FONT_STACK};font-size:15px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:6px;">${escapeHtml(button.label)}</a>
          </td>
        </tr>
      </table>`;

const renderCode = (code: string): string => `
      <div style="margin:24px auto;text-align:center;">
        <span style="display:inline-block;padding:16px 28px;background-color:${BG_GRAY};border:1px solid ${BORDER_GRAY};border-left:4px solid ${BRAND_ORANGE};border-radius:6px;font-family:'Courier New',Courier,monospace;font-size:28px;font-weight:700;letter-spacing:8px;color:${BRAND_NAVY};">${escapeHtml(code)}</span>
      </div>`;

/**
 * Renders the shared SmartMart-branded HTML layout used for every
 * transactional email. Callers supply structured content (heading,
 * paragraphs, an optional OTP code, an optional CTA button) rather than
 * pre-built markup, so escaping and layout stay centralized in one place.
 */
export const renderEmailHtml = (options: EmailTemplateOptions): string => {
  const { preheader, heading, paragraphs, code, button } = options;
  const year = new Date().getFullYear();

  const preheaderHtml = preheader
    ? `<span style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">${escapeHtml(preheader)}</span>`
    : '';

  const paragraphsHtml = paragraphs
    .map(
      (paragraph) =>
        `<p style="margin:0 0 16px;font-family:${FONT_STACK};font-size:15px;line-height:1.6;color:${TEXT_GRAY};">${escapeHtml(paragraph)}</p>`,
    )
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta http-equiv="X-UA-Compatible" content="IE=edge" />
<title>${escapeHtml(heading)}</title>
<style>
  body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
  table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
  img { -ms-interpolation-mode: bicubic; }
  body { margin: 0; padding: 0; width: 100% !important; background-color: ${BG_GRAY}; }
  @media only screen and (max-width: 600px) {
    .sm-container { width: 100% !important; }
    .sm-padding { padding-left: 24px !important; padding-right: 24px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background-color:${BG_GRAY};">
${preheaderHtml}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${BG_GRAY};">
  <tr>
    <td align="center" style="padding:32px 16px;">
      <table role="presentation" class="sm-container" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;background-color:#FFFFFF;border-radius:8px;border:1px solid ${BORDER_GRAY};">
        <tr>
          <td align="center" class="sm-padding" style="padding:32px 40px 24px;border-bottom:1px solid ${BORDER_GRAY};">
            ${renderLogo()}
          </td>
        </tr>
        <tr>
          <td class="sm-padding" style="padding:36px 40px 8px;">
            <h1 style="margin:0 0 16px;font-family:${FONT_STACK};font-size:22px;line-height:1.35;color:${BRAND_NAVY};">${escapeHtml(heading)}</h1>
${paragraphsHtml}
${code ? renderCode(code) : ''}
${button ? renderButton(button) : ''}
          </td>
        </tr>
        <tr>
          <td align="center" style="padding:24px 40px 32px;">
            <p style="margin:0 0 6px;font-family:${FONT_STACK};font-size:12px;line-height:1.5;color:${MUTED_GRAY};">This is an automated email — please don't reply to this message.</p>
            <p style="margin:0;font-family:${FONT_STACK};font-size:12px;line-height:1.5;color:${MUTED_GRAY};">&copy; ${year} SmartMart. All rights reserved.</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
};

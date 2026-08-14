import { IUser } from '../models/User';
import { sendEmail } from './email';
import { renderEmailHtml } from './emailTemplate';

// Transactional emails for account-critical events — suspension/reinstatement,
// seller application outcomes, welcome, and a security-style alert on
// self-requested account deletion. These are the only events (besides the
// auth OTP/reset flows in utils/auth.ts) that get an email on top of the
// in-app/push notification: the rest of the app's ~35 notification types
// are deliberately in-app-only, either because they're high-frequency
// operational pings (a seller's own new-order alerts) or because the
// recipient is actively watching the dashboard already (admin-facing
// alerts) — email would just be noise there. These, by contrast, are all
// cases where the account holder might not be logged in to see an in-app
// notification (suspended/locked out) or is waiting on a one-time,
// consequential outcome worth a durable record in their inbox.
//
// Every function here is safe to `await` unconditionally and never throws —
// same idiom as notificationService's dispatch/sendPushToUser, which catch
// their own failures internally so a downed email/push provider can never
// fail the primary action (suspending a user, approving an application,
// etc.) that triggered it. Callers are still responsible for also firing
// the matching in-app notifyXxx.
const safeSendEmail = async (
  to: string,
  subject: string,
  body: string,
  html: string,
): Promise<void> => {
  try {
    await sendEmail({ to, subject, body, html });
  } catch (err) {
    console.error(`accountEmails: failed to send "${subject}" to ${to}`, err);
  }
};

// `message` is passed in pre-built (via suspensionService's own
// buildSuspensionMessage) rather than computed here from raw
// endsAt/reason — this file deliberately doesn't import from
// suspensionService, since suspensionService in turn calls into this file
// to send the email, and importing both directions would create a circular
// dependency between the two modules.
export const sendAccountSuspendedEmail = async (user: IUser, message: string): Promise<void> => {
  await safeSendEmail(
    user.email,
    'Your SmartMart account has been suspended',
    `Hi ${user.firstName},\n\n${message}\n\n— SmartMart Team`,
    renderEmailHtml({
      heading: 'Your account has been suspended',
      paragraphs: [`Hi ${user.firstName},`, message],
    }),
  );
};

export const sendSuspensionLiftedEmail = async (user: IUser): Promise<void> => {
  await safeSendEmail(
    user.email,
    'Your SmartMart account is active again',
    `Hi ${user.firstName},\n\nYour account suspension has ended — you have full access again.\n\n— SmartMart Team`,
    renderEmailHtml({
      heading: 'Your account is active again',
      paragraphs: [
        `Hi ${user.firstName},`,
        'Your account suspension has ended — you have full access again.',
      ],
    }),
  );
};

// Distinct from the two above: the seller's own login/shopping access was
// never affected, only their seller dashboard (product/order management),
// so the wording is scoped to that instead of implying the whole account
// was locked.
export const sendSellerDashboardSuspendedEmail = async (
  user: IUser,
  reason?: string,
): Promise<void> => {
  const reasonLine = reason ? ` Reason: ${reason}.` : '';
  await safeSendEmail(
    user.email,
    'Your SmartMart seller dashboard has been locked',
    `Hi ${user.firstName},\n\nYour seller dashboard has been locked pending review.${reasonLine} You can still log in and shop as a customer, and any orders/withdrawals already in progress will continue as normal.\n\nPlease contact support if you believe this is a mistake.\n\n— SmartMart Team`,
    renderEmailHtml({
      heading: 'Your seller dashboard has been locked',
      paragraphs: [
        `Hi ${user.firstName},`,
        `Your seller dashboard has been locked pending review.${reasonLine} You can still log in and shop as a customer, and any orders/withdrawals already in progress will continue as normal.`,
        'Please contact support if you believe this is a mistake.',
      ],
    }),
  );
};

export const sendSellerDashboardLiftedEmail = async (user: IUser): Promise<void> => {
  await safeSendEmail(
    user.email,
    'Your SmartMart seller dashboard has been unlocked',
    `Hi ${user.firstName},\n\nYour seller dashboard has been unlocked — you have full access to manage your products and orders again.\n\n— SmartMart Team`,
    renderEmailHtml({
      heading: 'Your seller dashboard has been unlocked',
      paragraphs: [
        `Hi ${user.firstName},`,
        'Your seller dashboard has been unlocked — you have full access to manage your products and orders again.',
      ],
    }),
  );
};

export const sendSellerApplicationApprovedEmail = async (user: IUser): Promise<void> => {
  await safeSendEmail(
    user.email,
    "You're approved — welcome to SmartMart Sellers!",
    `Hi ${user.firstName},\n\nCongrats — your seller application was approved! We're excited to have you on the platform. Log in any time to set up your shop and start listing products.\n\n— SmartMart Team`,
    renderEmailHtml({
      heading: "You're approved!",
      paragraphs: [
        `Hi ${user.firstName},`,
        "Congrats — your seller application was approved! We're excited to have you on the platform. Log in any time to set up your shop and start listing products.",
      ],
    }),
  );
};

export const sendSellerApplicationRejectedEmail = async (
  user: IUser,
  reason: string,
): Promise<void> => {
  await safeSendEmail(
    user.email,
    'An update on your SmartMart seller application',
    `Hi ${user.firstName},\n\nYour seller application was not approved this time.\n\nReason: ${reason}\n\nYou're welcome to submit another application any time — we're happy to take another look.\n\n— SmartMart Team`,
    renderEmailHtml({
      heading: 'An update on your seller application',
      paragraphs: [
        `Hi ${user.firstName},`,
        'Your seller application was not approved this time.',
        `Reason: ${reason}`,
        "You're welcome to submit another application any time — we're happy to take another look.",
      ],
    }),
  );
};

export const sendWelcomeEmail = async (user: IUser): Promise<void> => {
  await safeSendEmail(
    user.email,
    'Welcome to SmartMart!',
    `Hi ${user.firstName},\n\nWelcome to SmartMart! Your account is all set — start exploring products picked for you.\n\n— SmartMart Team`,
    renderEmailHtml({
      heading: 'Welcome to SmartMart!',
      paragraphs: [
        `Hi ${user.firstName},`,
        'Your account is all set — start exploring products picked for you.',
      ],
    }),
  );
};

// Fired the moment a user requests deletion of their own account (not an
// admin-initiated deletion) — the classic "was this you?" security notice,
// since a deletion request is exactly the kind of action someone would want
// to know about immediately if their account were compromised.
export const sendAccountDeletionRequestedEmail = async (
  user: IUser,
  purgeAt: Date,
): Promise<void> => {
  const purgeDate = purgeAt.toLocaleDateString();
  await safeSendEmail(
    user.email,
    'Your SmartMart account deletion request',
    `Hi ${user.firstName},\n\nWe've received a request to delete your SmartMart account. It's scheduled for permanent deletion on ${purgeDate}. Until then, you can cancel this any time by simply logging back in.\n\nIf you didn't request this, please contact support immediately and log in to cancel it — someone else may have access to your account.\n\n— SmartMart Team`,
    renderEmailHtml({
      heading: 'Your account deletion request',
      paragraphs: [
        `Hi ${user.firstName},`,
        `We've received a request to delete your SmartMart account. It's scheduled for permanent deletion on ${purgeDate}. Until then, you can cancel this any time by simply logging back in.`,
        "If you didn't request this, please contact support immediately and log in to cancel it — someone else may have access to your account.",
      ],
    }),
  );
};

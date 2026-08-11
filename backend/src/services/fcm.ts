import { initializeApp, getApps, cert, App, ServiceAccount } from 'firebase-admin/app';
import { getMessaging, MulticastMessage } from 'firebase-admin/messaging';
import fs from 'fs';
import path from 'path';

let firebaseApp: App | null = null;

interface RawServiceAccountJson {
  project_id?: string;
  projectId?: string;
  client_email?: string;
  clientEmail?: string;
  private_key?: string;
  privateKey?: string;
}

const getServiceAccount = (): RawServiceAccountJson | null => {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    try {
      return JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
    } catch {
      console.error('FCM: Invalid FIREBASE_SERVICE_ACCOUNT_JSON env var');
      return null;
    }
  }

  const candidates = [
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH,
    'config/firebase-service-account.json',
    'firebase-service-account.json',
  ]
    .filter(Boolean)
    .map((filePath) => path.resolve(process.cwd(), filePath as string));
  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      try {
        return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      } catch {
        console.error(`FCM: Failed to parse ${filePath}`);
        return null;
      }
    }
  }

  return null;
};

export const initializeFirebase = (): void => {
  if (firebaseApp) return;
  if (getApps().length > 0) {
    firebaseApp = getApps()[0];
    return;
  }

  const serviceAccount = getServiceAccount();
  if (!serviceAccount) {
    console.warn('FCM: No Firebase service account found. Push notifications disabled.');
    return;
  }

  try {
    const credential: ServiceAccount = {
      projectId: serviceAccount.project_id || serviceAccount.projectId,
      clientEmail: serviceAccount.client_email || serviceAccount.clientEmail,
      privateKey: serviceAccount.private_key || serviceAccount.privateKey,
    };
    firebaseApp = initializeApp({ credential: cert(credential) });
    console.log('FCM: Firebase initialized successfully');
  } catch (err) {
    console.error('FCM: Firebase initialization failed', err);
  }
};

// sendEachForMulticast hard-caps at 500 tokens per call and throws above
// that, which a broadcast to a large user base would eventually hit.
const FCM_BATCH_SIZE = 500;

const INVALID_TOKEN_ERROR_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
  'messaging/invalid-argument',
]);

/**
 * Sends to every token, returning the ones FCM reported as permanently dead
 * (app uninstalled, token rotated, etc.) so the caller can prune them from
 * the user's fcmTokens — otherwise the same dead token fails silently on
 * every future notification forever.
 */
export const sendPushNotification = async (
  tokens: string[],
  title: string,
  body: string,
  data?: Record<string, string>,
): Promise<{ invalidTokens: string[] }> => {
  if (!firebaseApp) {
    console.warn('FCM: Not initialized. Skipping push notification.');
    return { invalidTokens: [] };
  }

  if (!tokens.length) return { invalidTokens: [] };

  const invalidTokens: string[] = [];
  let successCount = 0;
  let failureCount = 0;

  for (let i = 0; i < tokens.length; i += FCM_BATCH_SIZE) {
    const batch = tokens.slice(i, i + FCM_BATCH_SIZE);
    const message: MulticastMessage = {
      tokens: batch,
      notification: { title, body },
      data: data || {},
      android: {
        priority: 'high',
        notification: { channelId: 'smartmart_default', sound: 'default' },
      },
      apns: {
        payload: {
          aps: {
            sound: 'default',
            badge: 1,
            alert: { title, body },
          },
        },
      },
    };

    try {
      const response = await getMessaging(firebaseApp).sendEachForMulticast(message);
      successCount += response.successCount;
      failureCount += response.failureCount;
      response.responses.forEach((r, idx) => {
        if (!r.success && r.error && INVALID_TOKEN_ERROR_CODES.has(r.error.code)) {
          invalidTokens.push(batch[idx]);
        }
      });
    } catch (err) {
      console.error('FCM: Failed to send push notification batch', err);
    }
  }

  console.log(
    `FCM: Sent to ${tokens.length} devices. Success: ${successCount}, Failure: ${failureCount}`,
  );
  return { invalidTokens };
};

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

export const sendPushNotification = async (
  tokens: string[],
  title: string,
  body: string,
  data?: Record<string, string>,
): Promise<void> => {
  if (!firebaseApp) {
    console.warn('FCM: Not initialized. Skipping push notification.');
    return;
  }

  if (!tokens.length) return;

  try {
    const message: MulticastMessage = {
      tokens,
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

    const response = await getMessaging(firebaseApp).sendEachForMulticast(message);
    console.log(
      `FCM: Sent to ${tokens.length} devices. Success: ${response.successCount}, Failure: ${response.failureCount}`,
    );
  } catch (err) {
    console.error('FCM: Failed to send push notification', err);
  }
};

import { useCallback, useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { showAlert } from '../components/dialogs/CustomAlert';
import { showToast } from '../utils/toast';
import { logger } from '../utils/logger';
import {
  getNotificationPreference,
  checkNotificationPermission,
  enableNotifications,
  disableNotifications,
} from '../services/notification/firebaseMessaging';

/**
 * Drives a Settings screen's "Notifications" switch against the real OS
 * permission + the backend device registration — not a decorative local
 * flag. Turning it on requests OS permission (only prompts the very first
 * time; the OS never asks twice once a choice has been made) and registers
 * this device for push. Turning it off unregisters the device so the
 * backend stops targeting it — an app can't revoke OS permission in code,
 * so this is the actual mechanism for "no more notifications on this phone."
 */
export const useNotificationToggle = () => {
  const [enabled, setEnabled] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [pref, osPermitted] = await Promise.all([
          getNotificationPreference(),
          checkNotificationPermission(),
        ]);
        if (!cancelled) setEnabled(pref && osPermitted);
      } catch (e) {
        logger.error('useNotificationToggle: init error', e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleToggle = useCallback(async (value: boolean) => {
    if (value) {
      const granted = await enableNotifications();
      setEnabled(granted);
      if (granted) {
        showToast.success('Notifications enabled');
      } else {
        showAlert({
          title: 'Notifications Blocked',
          message:
            'Notifications for SmartMart are turned off at the phone level. Enable them in your phone Settings to turn this on.',
          variant: 'warning',
          actions: [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings() },
          ],
        });
      }
    } else {
      await disableNotifications();
      setEnabled(false);
      showToast.success('Notifications turned off');
    }
  }, []);

  return { enabled, loading, handleToggle };
};

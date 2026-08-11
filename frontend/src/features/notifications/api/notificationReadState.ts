import AsyncStorage from '@react-native-async-storage/async-storage';
import { NotificationTarget } from './notificationApi';
import { logger } from '../../../utils/logger';

/**
 * Persistent read-flag store for role-scoped notification lists (seller,
 * admin). Mirrors the customer-side NotificationContext pattern: the user's
 * mark-as-read is authoritative locally and must never flip back to unread
 * when the list is refetched while the backend markRead request is still in
 * flight, failed silently, or got parked in the offline queue.
 */
const READ_KEY = (target: NotificationTarget) => `@notification_read_${target}`;

export const getReadIds = async (target: NotificationTarget): Promise<Set<string>> => {
  try {
    const raw = await AsyncStorage.getItem(READ_KEY(target));
    if (!raw) return new Set();
    const arr: unknown = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : []);
  } catch (e) {
    logger.error('notificationReadState: getReadIds error', e);
    return new Set();
  }
};

export const setReadId = async (target: NotificationTarget, id: string): Promise<void> => {
  try {
    const ids = await getReadIds(target);
    if (ids.has(id)) return;
    ids.add(id);
    await AsyncStorage.setItem(READ_KEY(target), JSON.stringify([...ids]));
  } catch (e) {
    logger.error('notificationReadState: setReadId error', e);
  }
};

export const setReadIds = async (target: NotificationTarget, ids: string[]): Promise<void> => {
  try {
    const existing = await getReadIds(target);
    for (const id of ids) existing.add(id);
    await AsyncStorage.setItem(READ_KEY(target), JSON.stringify([...existing]));
  } catch (e) {
    logger.error('notificationReadState: setReadIds error', e);
  }
};

export const removeReadId = async (target: NotificationTarget, id: string): Promise<void> => {
  try {
    const ids = await getReadIds(target);
    if (!ids.has(id)) return;
    ids.delete(id);
    await AsyncStorage.setItem(READ_KEY(target), JSON.stringify([...ids]));
  } catch (e) {
    logger.error('notificationReadState: removeReadId error', e);
  }
};

export const clearReadIds = async (target: NotificationTarget): Promise<void> => {
  try {
    await AsyncStorage.removeItem(READ_KEY(target));
  } catch (e) {
    logger.error('notificationReadState: clearReadIds error', e);
  }
};

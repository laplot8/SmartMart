import AsyncStorage from '@react-native-async-storage/async-storage';
import { logger } from './logger';

const photoKey = (userId: string) => `@profile_photo_${userId}`;


export const saveProfilePhoto = async (
  userId: string,
  uri: string,
): Promise<void> => {
  try {
    await AsyncStorage.setItem(photoKey(userId), uri);
    const allUsersJson = await AsyncStorage.getItem('@all_users');
    if (allUsersJson) {
      const allUsers = JSON.parse(allUsersJson);
      if (allUsers[userId]) {
        allUsers[userId].photo = uri;
        await AsyncStorage.setItem('@all_users', JSON.stringify(allUsers));
      }
    }
  } catch (e) {
    logger.log('saveProfilePhoto error:', e);
  }
};

export const loadProfilePhoto = async (
  userId: string,
): Promise<string | null> => {
  try {
    return await AsyncStorage.getItem(photoKey(userId));
  } catch (e) {
    logger.error('profilePhoto: loadProfilePhoto error', e);
    return null;
  }
};

export const getCurrentUserIdOrGuest = async (): Promise<string> => {
  const id = await AsyncStorage.getItem('@current_user_id');
  return id && id !== 'guest' ? id : 'guest';
};

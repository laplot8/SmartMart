import AsyncStorage from '@react-native-async-storage/async-storage';
import { logger } from './logger';

const GUEST_CART_KEY = '@cart_items_guest';
const GUEST_NOTIF_KEY = '@notifications_guest';
const GUEST_SEARCH_KEY = '@recent_searches_guest';
const PENDING_CHECKOUT_KEY = '@pending_checkout';


export const clearGuestData = async (): Promise<void> => {
  try {
    await AsyncStorage.removeItem('@current_user_id');
    await AsyncStorage.removeItem(GUEST_CART_KEY);
    await AsyncStorage.removeItem(GUEST_NOTIF_KEY);
    await AsyncStorage.removeItem(GUEST_SEARCH_KEY);
    await AsyncStorage.removeItem(PENDING_CHECKOUT_KEY);
  } catch (error) {
    logger.log('clearGuestData error:', error);
  }
};


export const mergeGuestDataIntoUser = async (
  userId: string,
): Promise<void> => {
  try {
    const userCartKey = `@cart_items_${userId}`;
    const userNotifKey = `@notifications_${userId}`;

    
    const guestCartJson = await AsyncStorage.getItem(GUEST_CART_KEY);
    const guestCart = guestCartJson ? JSON.parse(guestCartJson) : [];
    if (guestCart.length) {
      const userCartJson = await AsyncStorage.getItem(userCartKey);
      const userCart = userCartJson ? JSON.parse(userCartJson) : [];
      const merged = userCart.map((item: any) => ({ ...item }));

      for (const g of guestCart) {
        const existing = merged.find(
          (m: any) => m.product?.id === g.product?.id,
        );
        if (existing) {
          const stock = g.product?.stock ?? existing.product?.stock ?? 999;
          existing.quantity = Math.min(existing.quantity + g.quantity, stock);
        } else {
          merged.push(g);
        }
      }
      await AsyncStorage.setItem(userCartKey, JSON.stringify(merged));
    }

    
    
    
    
    const guestNotifJson = await AsyncStorage.getItem(GUEST_NOTIF_KEY);
    const rawGuestNotif = guestNotifJson ? JSON.parse(guestNotifJson) : [];
    const guestNotif = rawGuestNotif.filter((n: any) => !n.requiresLogin);
    if (guestNotif.length) {
      const userNotifJson = await AsyncStorage.getItem(userNotifKey);
      const userNotif = userNotifJson ? JSON.parse(userNotifJson) : [];
      await AsyncStorage.setItem(
        userNotifKey,
        JSON.stringify([...guestNotif, ...userNotif]),
      );
    }

    await AsyncStorage.removeItem(GUEST_CART_KEY);
    await AsyncStorage.removeItem(GUEST_NOTIF_KEY);

    
    const guestSearchJson = await AsyncStorage.getItem(GUEST_SEARCH_KEY);
    const guestSearch = guestSearchJson ? JSON.parse(guestSearchJson) : [];
    if (guestSearch.length) {
      const userSearchKey = `@recent_searches_${userId}`;
      const userSearchJson = await AsyncStorage.getItem(userSearchKey);
      const userSearch = userSearchJson ? JSON.parse(userSearchJson) : [];
      const merged = [...guestSearch];
      for (const term of userSearch) {
        if (!merged.includes(term)) merged.push(term);
      }
      await AsyncStorage.setItem(
        userSearchKey,
        JSON.stringify(merged.slice(0, 8)),
      );
    }
    await AsyncStorage.removeItem(GUEST_SEARCH_KEY);
  } catch (error) {
    logger.log('mergeGuestDataIntoUser error:', error);
  }
};

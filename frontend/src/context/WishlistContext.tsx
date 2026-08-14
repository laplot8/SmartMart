import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from './AuthContext';
import { logger } from '../utils/logger';
import { showAlert } from '../components/dialogs/CustomAlert';
import { navigate } from '../navigation/RootNavigation';
import {
  wishlistApi,
  mapWishlistProduct,
  MappedWishlistProduct,
} from '../features/wishlist/api/wishlistApi';

interface WishlistContextType {
  products: MappedWishlistProduct[];
  loading: boolean;
  isWishlisted: (productId: string) => boolean;
  toggleWishlist: (product: MappedWishlistProduct) => Promise<void>;
  refreshWishlist: () => Promise<void>;
  clearGuestWishlist: () => Promise<void>;
}

const WishlistContext = createContext<WishlistContextType | undefined>(undefined);

const GUEST_WISHLIST_KEY = '@wishlist_guest_items';

export const WishlistProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { isAuthenticated, currentUserId, ready } = useAuth();
  const [products, setProducts] = useState<MappedWishlistProduct[]>([]);
  const [loading, setLoading] = useState(true);

  const isRealAccount = isAuthenticated && !!currentUserId && currentUserId !== 'guest';

  const loadWishlist = useCallback(async () => {
    setLoading(true);
    try {
      if (isRealAccount) {
        const res = await wishlistApi.list();
        setProducts(res.data.products.map(mapWishlistProduct));
      } else {
        const stored = await AsyncStorage.getItem(GUEST_WISHLIST_KEY);
        setProducts(stored ? JSON.parse(stored) : []);
      }
    } catch (e) {
      logger.error('WishlistContext: loadWishlist error', e);
    } finally {
      setLoading(false);
    }
  }, [isRealAccount]);

  // Whatever a guest wishlisted shouldn't vanish the moment they log in —
  // fold it into their real account's wishlist, then clear the local copy.
  const mergeGuestWishlistIntoAccount = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(GUEST_WISHLIST_KEY);
      const guestProducts: MappedWishlistProduct[] = stored ? JSON.parse(stored) : [];
      if (guestProducts.length === 0) return;
      for (const product of guestProducts) {
        try {
          await wishlistApi.add(product.id);
        } catch (e) {
          logger.error('WishlistContext: mergeGuestWishlistIntoAccount item error', e);
        }
      }
      await AsyncStorage.removeItem(GUEST_WISHLIST_KEY);
    } catch (e) {
      logger.error('WishlistContext: mergeGuestWishlistIntoAccount error', e);
    }
  }, []);

  const wasRealAccountRef = useRef(false);

  useEffect(() => {
    if (!ready) return;
    setLoading(true);
    (async () => {
      if (isRealAccount && !wasRealAccountRef.current) {
        await mergeGuestWishlistIntoAccount();
      }
      await loadWishlist();
      wasRealAccountRef.current = isRealAccount;
    })();
  }, [ready, isRealAccount, loadWishlist, mergeGuestWishlistIntoAccount]);

  const isWishlisted = useCallback(
    (productId: string) => products.some(p => p.id === productId),
    [products],
  );

  const toggleWishlist = useCallback(
    async (product: MappedWishlistProduct) => {
      if (!isRealAccount) {
        showAlert({
          title: 'Login Required',
          message: 'Please login or create an account to add items to your wishlist.',
          variant: 'default',
          actions: [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Sign In',
              onPress: () => navigate('Login', { from: 'Wishlist', returnTo: 'Wishlist' }),
            },
          ],
        });
        return;
      }

      const already = products.some(p => p.id === product.id);
      try {
        const res = already
          ? await wishlistApi.remove(product.id)
          : await wishlistApi.add(product.id);
        setProducts(res.data.products.map(mapWishlistProduct));
      } catch (e) {
        logger.error('WishlistContext: toggleWishlist API error', e);
      }
    },
    [products, isRealAccount],
  );

  // Wipes any wishlist items a guest browsing session left behind — called
  // when a fresh guest session starts, so it never inherits a previous one's
  // data (guests can no longer add to it going forward, but this also clears
  // out anything stored before that gate existed).
  const clearGuestWishlist = useCallback(async () => {
    await AsyncStorage.removeItem(GUEST_WISHLIST_KEY).catch(e =>
      logger.error('WishlistContext: clearGuestWishlist error', e),
    );
    if (!isRealAccount) {
      setProducts([]);
    }
  }, [isRealAccount]);

  const value = useMemo(
    () => ({
      products,
      loading,
      isWishlisted,
      toggleWishlist,
      refreshWishlist: loadWishlist,
      clearGuestWishlist,
    }),
    [products, loading, isWishlisted, toggleWishlist, loadWishlist, clearGuestWishlist],
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
};

export const useWishlist = (): WishlistContextType => {
  const context = useContext(WishlistContext);
  if (!context) throw new Error('useWishlist must be used within a WishlistProvider');
  return context;
};

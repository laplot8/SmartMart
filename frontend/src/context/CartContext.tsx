import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from './AuthContext';
import { logger } from '../utils/logger';
import { orderApi, mapOrder } from '../features/orders/api/orderApi';

export interface CartItem {
  product: any;
  quantity: number;
}

interface CartContextType {
  items: CartItem[];
  loading: boolean;
  refreshCart: () => Promise<void>;
  addToCart: (product: any, quantity?: number) => Promise<void>;
  removeFromCart: (productId: string) => Promise<void>;
  updateQuantity: (productId: string, quantity: number) => Promise<void>;
  clearCart: () => Promise<void>;
  getTotalItems: () => number;
  getSubtotal: () => number;
  getGrandTotal: () => number;
  placeOrder: (
    items: CartItem[],
    totalBill: number,
    shippingAddress?: any,
    paymentMethod?: string,
    couponCode?: string,
  ) => Promise<string>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

// The cart lives entirely on-device for everyone — guest or a real signed-in
// account. There's no server round-trip on add/remove/update; the backend
// only ever gets involved once, at the moment `placeOrder` actually submits
// the order, where `orderApi.create` re-fetches every product fresh and
// re-derives price/stock from the live DB — nothing the client believed
// about the cart is trusted at that point. Each account gets its own
// on-device bucket so switching accounts on the same device never leaks one
// user's cart into another's.
const GUEST_CART_KEY = '@cart_guest_items';
const cartKeyFor = (userId: string) => (userId === 'guest' ? GUEST_CART_KEY : `@cart_${userId}`);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { currentUserId, isAuthenticated, ready } = useAuth();
  const [items, setItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);

  const userIdRef = useRef(currentUserId ?? 'guest');
  useEffect(() => {
    userIdRef.current = currentUserId ?? 'guest';
  }, [currentUserId]);

  const saveCart = useCallback(async (userId: string, newItems: CartItem[]) => {
    try {
      await AsyncStorage.setItem(cartKeyFor(userId), JSON.stringify(newItems));
    } catch (error) {
      logger.error('CartContext: saveCart error', error);
    }
  }, []);

  const loadCart = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(cartKeyFor(userIdRef.current));
      setItems(stored ? JSON.parse(stored) : []);
    } catch (e) {
      logger.error('CartContext: loadCart error', e);
      setItems([]);
    }
  }, []);

  // Whatever a guest added to their local cart shouldn't vanish the moment
  // they log in — fold it into their real account's own on-device bucket
  // (merging quantities for anything already in both), then clear the guest
  // bucket so it isn't merged again on a future login.
  const mergeGuestCartIntoAccount = useCallback(async (userId: string) => {
    try {
      const guestJson = await AsyncStorage.getItem(GUEST_CART_KEY);
      const guestItems: CartItem[] = guestJson ? JSON.parse(guestJson) : [];
      if (guestItems.length === 0) return;

      const ownJson = await AsyncStorage.getItem(cartKeyFor(userId));
      const ownItems: CartItem[] = ownJson ? JSON.parse(ownJson) : [];

      const merged = [...ownItems];
      for (const guestItem of guestItems) {
        const gid = guestItem.product?.id || guestItem.product?._id;
        const existing = merged.find((i) => (i.product?.id || i.product?._id) === gid);
        if (existing) {
          const stock = guestItem.product?.stock || 99;
          existing.quantity = Math.min(existing.quantity + guestItem.quantity, stock);
        } else {
          merged.push(guestItem);
        }
      }

      await saveCart(userId, merged);
      await AsyncStorage.removeItem(GUEST_CART_KEY);
    } catch (e) {
      logger.error('CartContext: mergeGuestCartIntoAccount error', e);
    }
  }, [saveCart]);

  const wasRealAccountRef = useRef(false);

  useEffect(() => {
    if (!ready) return;
    const isRealAccount = isAuthenticated && !!currentUserId && currentUserId !== 'guest';
    setLoading(true);
    (async () => {
      if (isRealAccount && !wasRealAccountRef.current) {
        await mergeGuestCartIntoAccount(currentUserId as string);
      }
      await loadCart();
      setLoading(false);
    })();
    wasRealAccountRef.current = isRealAccount;
  }, [ready, isAuthenticated, currentUserId, loadCart, mergeGuestCartIntoAccount]);

  const refreshCart = useCallback(async () => {
    await loadCart();
  }, [loadCart]);

  // Two cart lines for the same product but different colors are distinct
  // purchases (different stock pool, possibly different price) — the merge
  // key includes `selectedColor` so adding "Blue" then "Black" creates two
  // lines instead of silently bumping one line's quantity into the wrong
  // color.
  const cartLineKey = (p: any) => `${p.id || p._id}::${p.selectedColor ?? ''}`;

  const addToCart = useCallback(async (product: any, quantity: number = 1) => {
    const userId = userIdRef.current;
    const stock = product.stock || 99;
    setItems(prev => {
      const existing = prev.find(item => cartLineKey(item.product) === cartLineKey(product));
      let newItems: CartItem[];
      if (existing) {
        const newQty = Math.min(existing.quantity + quantity, stock);
        newItems = prev.map(item =>
          cartLineKey(item.product) === cartLineKey(product)
            ? { ...item, quantity: newQty }
            : item,
        );
      } else {
        const qty = Math.min(quantity, stock);
        newItems = [...prev, { product, quantity: qty }];
      }
      saveCart(userId, newItems);
      return newItems;
    });
  }, [saveCart]);

  const removeFromCart = useCallback(async (productId: string) => {
    const userId = userIdRef.current;
    setItems(prev => {
      const newItems = prev.filter(
        item => (item.product.id || item.product._id) !== productId,
      );
      saveCart(userId, newItems);
      return newItems;
    });
  }, [saveCart]);

  const updateQuantity = useCallback(async (productId: string, quantity: number) => {
    const userId = userIdRef.current;
    setItems(prev => {
      const newItems = prev.map(item => {
        if ((item.product.id || item.product._id) === productId) {
          const clampedQty = Math.max(1, Math.min(quantity, item.product.stock || 99));
          return { ...item, quantity: clampedQty };
        }
        return item;
      });
      saveCart(userId, newItems);
      return newItems;
    });
  }, [saveCart]);

  const clearCart = useCallback(async () => {
    const userId = userIdRef.current;
    setItems([]);
    await saveCart(userId, []);
  }, [saveCart]);

  const getTotalItems = useCallback(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items],
  );

  const getSubtotal = useCallback(
    () => items.reduce((sum, item) => sum + (item.product.priceNum || item.product.price || 0) * item.quantity, 0),
    [items],
  );

  const getGrandTotal = useCallback(() => getSubtotal(), [getSubtotal]);

  const placeOrder = useCallback(
    async (
      orderItems: CartItem[],
      totalBill: number,
      shippingAddress?: any,
      paymentMethod?: string,
      couponCode?: string,
    ): Promise<string> => {
      const userId = userIdRef.current;
      if (isAuthenticated && currentUserId && currentUserId !== 'guest') {
        if (!shippingAddress) {
          throw new Error('A shipping address is required to place this order.');
        }
        const payload = {
          items: orderItems.map(item => ({
            productId: item.product.id || item.product._id,
            quantity: item.quantity,
            color: item.product.selectedColor || undefined,
          })),
          shippingAddress,
          paymentMethod: paymentMethod || 'cod',
          couponCode: couponCode || undefined,
        };
        // This is the one and only point the backend gets involved — it
        // re-fetches every product fresh and re-derives price/stock from
        // the live DB, rejecting the order outright if anything no longer
        // checks out. The locally-held cart is never trusted as-is.
        const res = await orderApi.create(payload);
        const order = mapOrder(res.data.order);
        setItems([]);
        await saveCart(userId, []);
        return order.id;
      } else {
        const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
        const now = new Date();
        const order = {
          id: orderId,
          orderType: 'Checkout',
          products: orderItems.map(item => ({
            name: item.product.name,
            quantity: item.quantity,
            subtotal: (item.product.priceNum || item.product.price || 0) * item.quantity,
          })),
          totalQuantity: orderItems.reduce((sum, item) => sum + item.quantity, 0),
          totalBill,
          status: 'Order Placed',
          date: now.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
          time: now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }),
          paymentMethod: paymentMethod || 'cod',
        };

        const ordersKey = `@orders_${userId}`;
        const existingOrdersJson = await AsyncStorage.getItem(ordersKey);
        const existingOrders = existingOrdersJson ? JSON.parse(existingOrdersJson) : [];
        existingOrders.unshift(order);
        await AsyncStorage.setItem(ordersKey, JSON.stringify(existingOrders));

        setItems([]);
        await saveCart(userId, []);
        return orderId;
      }
    },
    [isAuthenticated, currentUserId, saveCart],
  );

  const value = useMemo(
    () => ({
      items,
      loading,
      refreshCart,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      getTotalItems,
      getSubtotal,
      getGrandTotal,
      placeOrder,
    }),
    [
      items, loading, refreshCart, addToCart, removeFromCart, updateQuantity,
      clearCart, getTotalItems, getSubtotal, getGrandTotal, placeOrder,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCart = (): CartContextType => {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within a CartProvider');
  return context;
};

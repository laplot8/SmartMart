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
import { cartApi, MappedCartItem, mapCartItem } from '../features/cart/api/cartApi';
import { orderApi, mapOrder, MappedOrder } from '../features/orders/api/orderApi';

export interface CartItem {
  product: any;
  quantity: number;
}

interface CartContextType {
  items: CartItem[];
  loading: boolean;
  addToCart: (product: any, quantity?: number) => Promise<void>;
  removeFromCart: (productId: string) => Promise<void>;
  updateQuantity: (productId: string, quantity: number) => Promise<void>;
  clearCart: () => Promise<void>;
  getTotalItems: () => number;
  getSubtotal: () => number;
  getGrandTotal: () => number;
  placeOrder: (items: CartItem[], totalBill: number, shippingAddress?: any, paymentMethod?: string) => Promise<string>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const CART_STORAGE_KEY = '@cart_guest_items';
const getCartKey = (userId: string) => `@cart_items_${userId}`;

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

  useEffect(() => {
    if (!ready) return;
    let active = true;

    const loadCart = async () => {
      try {
        if (isAuthenticated && currentUserId && currentUserId !== 'guest') {
          const res = await cartApi.get();
          if (active) {
            const mapped = (res.data.cart?.items || []).map(mapCartItem);
            setItems(mapped);
          }
        } else {
          const stored = await AsyncStorage.getItem(CART_STORAGE_KEY);
          if (active) {
            setItems(stored ? JSON.parse(stored) : []);
          }
        }
      } catch (e) {
        logger.error('CartContext: loadCart error', e);
        const stored = await AsyncStorage.getItem(CART_STORAGE_KEY);
        if (active) setItems(stored ? JSON.parse(stored) : []);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadCart();
    return () => { active = false; };
  }, [ready, isAuthenticated, currentUserId]);

  const saveGuestCart = async (newItems: CartItem[]) => {
    try {
      await AsyncStorage.setItem(CART_STORAGE_KEY, JSON.stringify(newItems));
    } catch (error) {
      console.error('Failed to save guest cart:', error);
    }
  };

  const addToCart = useCallback(async (product: any, quantity: number = 1) => {
    if (isAuthenticated && currentUserId && currentUserId !== 'guest') {
      try {
        const res = await cartApi.add(product.id || product._id, quantity);
        const mapped = (res.data.cart?.items || []).map(mapCartItem);
        setItems(mapped);
      } catch (e: any) {
        logger.error('CartContext: addToCart API error', e);
        const msg = e.response?.data?.message || 'Failed to add to cart';
        throw new Error(msg);
      }
    } else {
      const stock = product.stock || 99;
      setItems(prev => {
        const existing = prev.find(item => (item.product.id || item.product._id) === (product.id || product._id));
        let newItems: CartItem[];
        if (existing) {
          const newQty = Math.min(existing.quantity + quantity, stock);
          newItems = prev.map(item =>
            (item.product.id || item.product._id) === (product.id || product._id)
              ? { ...item, quantity: newQty }
              : item,
          );
        } else {
          const qty = Math.min(quantity, stock);
          newItems = [...prev, { product, quantity: qty }];
        }
        saveGuestCart(newItems);
        return newItems;
      });
    }
  }, [isAuthenticated, currentUserId]);

  const removeFromCart = useCallback(async (productId: string) => {
    if (isAuthenticated && currentUserId && currentUserId !== 'guest') {
      try {
        const item = items.find(i => (i.product.id || i.product._id) === productId) as MappedCartItem | undefined;
        if (item && (item as any)._id) {
          await cartApi.remove((item as any)._id);
        }
        const res = await cartApi.get();
        const mapped = (res.data.cart?.items || []).map(mapCartItem);
        setItems(mapped);
      } catch (e) {
        logger.error('CartContext: removeFromCart API error', e);
      }
    } else {
      setItems(prev => {
        const newItems = prev.filter(
          item => (item.product.id || item.product._id) !== productId,
        );
        saveGuestCart(newItems);
        return newItems;
      });
    }
  }, [isAuthenticated, currentUserId, items]);

  const updateQuantity = useCallback(async (productId: string, quantity: number) => {
    if (isAuthenticated && currentUserId && currentUserId !== 'guest') {
      try {
        const item = items.find(i => (i.product.id || i.product._id) === productId) as MappedCartItem | undefined;
        if (item && (item as any)._id) {
          await cartApi.update((item as any)._id, quantity);
        }
        const res = await cartApi.get();
        const mapped = (res.data.cart?.items || []).map(mapCartItem);
        setItems(mapped);
      } catch (e) {
        logger.error('CartContext: updateQuantity API error', e);
      }
    } else {
      setItems(prev => {
        const newItems = prev.map(item => {
          if ((item.product.id || item.product._id) === productId) {
            const clampedQty = Math.max(1, Math.min(quantity, item.product.stock || 99));
            return { ...item, quantity: clampedQty };
          }
          return item;
        });
        saveGuestCart(newItems);
        return newItems;
      });
    }
  }, [isAuthenticated, currentUserId, items]);

  const clearCart = useCallback(async () => {
    if (isAuthenticated && currentUserId && currentUserId !== 'guest') {
      try {
        await cartApi.clear();
        setItems([]);
      } catch (e) {
        logger.error('CartContext: clearCart API error', e);
      }
    } else {
      setItems([]);
      saveGuestCart([]);
    }
  }, [isAuthenticated, currentUserId]);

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
    async (orderItems: CartItem[], totalBill: number, shippingAddress?: any, paymentMethod?: string): Promise<string> => {
      if (isAuthenticated && currentUserId && currentUserId !== 'guest') {
        const payload = {
          items: orderItems.map(item => ({
            productId: item.product.id || item.product._id,
            quantity: item.quantity,
          })),
          shippingAddress: shippingAddress || {
            line1: '123 Main St',
            city: 'New York',
            state: 'NY',
            postalCode: '10001',
            country: 'US',
          },
          paymentMethod: paymentMethod || 'card',
        };
        const res = await orderApi.create(payload);
        const order = mapOrder(res.data.order);
        try {
          await cartApi.clear();
        } catch (_) {}
        setItems([]);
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
        };

        const ordersKey = `@orders_${userIdRef.current}`;
        const existingOrdersJson = await AsyncStorage.getItem(ordersKey);
        const existingOrders = existingOrdersJson ? JSON.parse(existingOrdersJson) : [];
        existingOrders.unshift(order);
        await AsyncStorage.setItem(ordersKey, JSON.stringify(existingOrders));

        setItems([]);
        saveGuestCart([]);
        return orderId;
      }
    },
    [isAuthenticated, currentUserId],
  );

  const value = useMemo(
    () => ({
      items,
      loading,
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
      items, loading, addToCart, removeFromCart, updateQuantity,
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
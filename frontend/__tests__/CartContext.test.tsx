import React from 'react';
import { renderHook, act } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CartProvider, useCart } from '../src/context/CartContext';
import { useAuth } from '../src/context/AuthContext';
import { orderApi } from '../src/features/orders/api/orderApi';

const mockAuthState = {
  currentUserId: null as string | null,
  isAuthenticated: false,
  ready: true,
};

jest.mock('../src/context/AuthContext', () => ({
  useAuth: jest.fn(() => mockAuthState),
}));

jest.mock('../src/features/orders/api/orderApi', () => ({
  orderApi: {
    create: jest.fn(),
  },
  mapOrder: (o: any) => ({ id: o._id || o.id }),
}));

jest.mock('../src/utils/logger', () => ({
  logger: {
    error: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
  },
}));

const mockUseAuth = useAuth as jest.MockedFunction<typeof useAuth>;
const mockOrderApi = orderApi as jest.Mocked<typeof orderApi>;

const flushPromises = async () => {
  await act(async () => {
    await new Promise(setImmediate);
  });
};

const makeProduct = (id: string, stock: number, price = 10) => ({
  id,
  name: `Product ${id}`,
  price: price.toString(),
  priceNum: price,
  stock,
});

const setAuthState = (state: { currentUserId: string | null; isAuthenticated: boolean; ready: boolean }) => {
  mockAuthState.currentUserId = state.currentUserId;
  mockAuthState.isAuthenticated = state.isAuthenticated;
  mockAuthState.ready = state.ready;
  mockUseAuth.mockImplementation(() => mockAuthState as any);
};

async function safeUnmount(unmount?: () => any) {
  if (unmount) {
    await act(async () => {
      await unmount();
    });
  }
  await flushPromises();
}

describe('CartContext (guest mode)', () => {
  let unmount: (() => void) | undefined;

  beforeEach(async () => {
    mockOrderApi.create.mockReset();
    setAuthState({ currentUserId: null, isAuthenticated: false, ready: true });
    await AsyncStorage.clear();
    unmount = undefined;
  });

  afterEach(async () => {
    await safeUnmount(unmount);
  });

  it('starts with loading false after async init', async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <CartProvider>{children}</CartProvider>
    );
    const { result, unmount: um } = await renderHook(() => useCart(), { wrapper });
    unmount = um;

    expect(result.current.loading).toBe(false);
    expect(result.current.items).toEqual([]);
    expect(result.current.getTotalItems()).toBe(0);
  });

  it('adds an item to the cart and persists it to AsyncStorage', async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <CartProvider>{children}</CartProvider>
    );
    const { result, unmount: um } = await renderHook(() => useCart(), { wrapper });
    unmount = um;

    await act(async () => {
      await result.current.addToCart(makeProduct('p1', 10));
    });
    await flushPromises();

    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].product.id).toBe('p1');
    expect(result.current.items[0].quantity).toBe(1);
    expect(result.current.getTotalItems()).toBe(1);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('@cart_guest_items', JSON.stringify(result.current.items));
  });

  it('increments quantity when adding the same item again', async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <CartProvider>{children}</CartProvider>
    );
    const { result, unmount: um } = await renderHook(() => useCart(), { wrapper });
    unmount = um;

    const product = makeProduct('p1', 10);
    await act(async () => {
      await result.current.addToCart(product);
    });
    await act(async () => {
      await result.current.addToCart(product);
    });
    await flushPromises();

    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].quantity).toBe(2);
    expect(result.current.getTotalItems()).toBe(2);
  });

  it('rejects quantity above available stock when adding (clamps to stock)', async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <CartProvider>{children}</CartProvider>
    );
    const { result, unmount: um } = await renderHook(() => useCart(), { wrapper });
    unmount = um;

    await act(async () => {
      await result.current.addToCart(makeProduct('p1', 5), 20);
    });
    await flushPromises();

    expect(result.current.items[0].quantity).toBe(5);
  });

  it('rejects quantity above available stock when updating quantity (clamps to stock)', async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <CartProvider>{children}</CartProvider>
    );
    const { result, unmount: um } = await renderHook(() => useCart(), { wrapper });
    unmount = um;

    await act(async () => {
      await result.current.addToCart(makeProduct('p1', 5), 2);
    });
    await act(async () => {
      await result.current.updateQuantity('p1', 99);
    });
    await flushPromises();

    expect(result.current.items[0].quantity).toBe(5);
  });

  it('keeps quantity at minimum 1 when updating to zero or negative', async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <CartProvider>{children}</CartProvider>
    );
    const { result, unmount: um } = await renderHook(() => useCart(), { wrapper });
    unmount = um;

    await act(async () => {
      await result.current.addToCart(makeProduct('p1', 5), 2);
    });
    await act(async () => {
      await result.current.updateQuantity('p1', 0);
    });
    await flushPromises();

    expect(result.current.items[0].quantity).toBe(1);
  });

  it('removes an item from the cart and persists the change', async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <CartProvider>{children}</CartProvider>
    );
    const { result, unmount: um } = await renderHook(() => useCart(), { wrapper });
    unmount = um;

    await act(async () => {
      await result.current.addToCart(makeProduct('p1', 10));
    });
    await act(async () => {
      await result.current.removeFromCart('p1');
    });
    await flushPromises();

    expect(result.current.items).toHaveLength(0);
    expect(result.current.getTotalItems()).toBe(0);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('@cart_guest_items', JSON.stringify([]));
  });

  it('calculates subtotal correctly', async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <CartProvider>{children}</CartProvider>
    );
    const { result, unmount: um } = await renderHook(() => useCart(), { wrapper });
    unmount = um;

    await act(async () => {
      await result.current.addToCart(makeProduct('p1', 10, 20), 2);
    });
    await act(async () => {
      await result.current.addToCart(makeProduct('p2', 10, 5), 3);
    });

    expect(result.current.getSubtotal()).toBe(55);
    expect(result.current.getGrandTotal()).toBe(55);
  });

  it('persists guest cart across remounts (loaded from AsyncStorage)', async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <CartProvider>{children}</CartProvider>
    );
    const { result, unmount: um } = await renderHook(() => useCart(), { wrapper });
    unmount = um;

    await act(async () => {
      await result.current.addToCart(makeProduct('p1', 10), 2);
    });
    await flushPromises();

    await safeUnmount(unmount);

    const secondWrapper = ({ children }: { children: React.ReactNode }) => (
      <CartProvider>{children}</CartProvider>
    );
    const { result: secondResult, unmount: secondUnmount } = await renderHook(() => useCart(), { wrapper: secondWrapper });
    unmount = secondUnmount;

    expect(secondResult.current.items).toHaveLength(1);
    expect(secondResult.current.items[0].product.id).toBe('p1');
    expect(secondResult.current.items[0].quantity).toBe(2);
  });

  it('clears the guest cart and its storage', async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <CartProvider>{children}</CartProvider>
    );
    const { result, unmount: um } = await renderHook(() => useCart(), { wrapper });
    unmount = um;

    await act(async () => {
      await result.current.addToCart(makeProduct('p1', 10));
    });
    await act(async () => {
      await result.current.clearCart();
    });
    await flushPromises();

    expect(result.current.items).toHaveLength(0);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('@cart_guest_items', JSON.stringify([]));
  });
});

describe('CartContext (authenticated user)', () => {
  let unmount: (() => void) | undefined;

  beforeEach(async () => {
    mockOrderApi.create.mockReset();
    setAuthState({ currentUserId: 'user1', isAuthenticated: true, ready: true });
    await AsyncStorage.clear();
    unmount = undefined;
  });

  afterEach(async () => {
    await safeUnmount(unmount);
  });

  it('loads the user cart from AsyncStorage under their own key on mount', async () => {
    await AsyncStorage.setItem(
      '@cart_user1',
      JSON.stringify([{ product: makeProduct('p1', 10), quantity: 2 }]),
    );

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <CartProvider>{children}</CartProvider>
    );
    const { result, unmount: um } = await renderHook(() => useCart(), { wrapper });
    unmount = um;

    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].product.id).toBe('p1');
    expect(result.current.items[0].quantity).toBe(2);
    expect(result.current.loading).toBe(false);
  });

  it('adds an item locally and persists it under the user-specific key', async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <CartProvider>{children}</CartProvider>
    );
    const { result, unmount: um } = await renderHook(() => useCart(), { wrapper });
    unmount = um;

    await act(async () => {
      await result.current.addToCart(makeProduct('p1', 10), 1);
    });
    await flushPromises();

    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].quantity).toBe(1);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('@cart_user1', JSON.stringify(result.current.items));
  });

  it('does not call any cart API on add/remove/update — cart stays fully local', async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <CartProvider>{children}</CartProvider>
    );
    const { result, unmount: um } = await renderHook(() => useCart(), { wrapper });
    unmount = um;

    await act(async () => {
      await result.current.addToCart(makeProduct('p1', 10), 1);
    });
    await act(async () => {
      await result.current.updateQuantity('p1', 3);
    });
    await act(async () => {
      await result.current.removeFromCart('p1');
    });

    expect(mockOrderApi.create).not.toHaveBeenCalled();
  });

  it('verifies the cart with the backend only at placeOrder time', async () => {
    mockOrderApi.create.mockResolvedValue({
      data: { order: { _id: 'order-1' } },
    } as any);

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <CartProvider>{children}</CartProvider>
    );
    const { result, unmount: um } = await renderHook(() => useCart(), { wrapper });
    unmount = um;

    await act(async () => {
      await result.current.addToCart(makeProduct('p1', 10, 20), 2);
    });

    let orderId = '';
    await act(async () => {
      orderId = await result.current.placeOrder(
        result.current.items,
        40,
        { fullName: 'Test', phone: '123', line1: 'A', city: 'B', state: 'C', postalCode: '1', country: 'D' },
        'cod',
      );
    });

    expect(mockOrderApi.create).toHaveBeenCalledWith(
      expect.objectContaining({
        items: [{ productId: 'p1', quantity: 2 }],
        paymentMethod: 'cod',
      }),
    );
    expect(orderId).toBe('order-1');
    expect(result.current.items).toHaveLength(0);
  });

  it('rejects placing an order with no shipping address', async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <CartProvider>{children}</CartProvider>
    );
    const { result, unmount: um } = await renderHook(() => useCart(), { wrapper });
    unmount = um;

    await act(async () => {
      await result.current.addToCart(makeProduct('p1', 10), 1);
    });

    await expect(
      act(async () => {
        await result.current.placeOrder(result.current.items, 10, undefined, 'cod');
      }),
    ).rejects.toThrow('A shipping address is required to place this order.');

    expect(mockOrderApi.create).not.toHaveBeenCalled();
  });
});

describe('CartContext (per-user persistence)', () => {
  let unmount: (() => void) | undefined;

  beforeEach(async () => {
    mockOrderApi.create.mockReset();
    setAuthState({ currentUserId: null, isAuthenticated: false, ready: true });
    await AsyncStorage.clear();
    unmount = undefined;
  });

  afterEach(async () => {
    await safeUnmount(unmount);
  });

  it('merges the guest cart into the account cart when switching from guest to logged-in', async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <CartProvider>{children}</CartProvider>
    );
    const { result, unmount: um } = await renderHook(() => useCart(), { wrapper });
    unmount = um;

    await act(async () => {
      await result.current.addToCart(makeProduct('p1', 10), 1);
    });
    await flushPromises();

    await safeUnmount(unmount);

    setAuthState({ currentUserId: 'user1', isAuthenticated: true, ready: true });

    const secondWrapper = ({ children }: { children: React.ReactNode }) => (
      <CartProvider>{children}</CartProvider>
    );
    const { result: secondResult, unmount: secondUnmount } = await renderHook(() => useCart(), { wrapper: secondWrapper });
    unmount = secondUnmount;

    await flushPromises();

    expect(secondResult.current.items).toHaveLength(1);
    expect(secondResult.current.items[0].product.id).toBe('p1');
    expect(secondResult.current.getTotalItems()).toBe(1);

    // The guest bucket is cleared once merged so it can't be merged again.
    const guestStored = await AsyncStorage.getItem('@cart_guest_items');
    expect(guestStored === null || JSON.parse(guestStored).length === 0).toBe(true);
  });

  it('keeps guest cart in AsyncStorage under the guest key, separate from user carts', async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <CartProvider>{children}</CartProvider>
    );
    const { result, unmount: um } = await renderHook(() => useCart(), { wrapper });
    unmount = um;

    await act(async () => {
      await result.current.addToCart(makeProduct('p1', 10), 2);
    });
    await flushPromises();

    const stored = await AsyncStorage.getItem('@cart_guest_items');
    expect(stored).not.toBeNull();
    const parsed = JSON.parse(stored!);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].product.id).toBe('p1');
    expect(parsed[0].quantity).toBe(2);
  });
});

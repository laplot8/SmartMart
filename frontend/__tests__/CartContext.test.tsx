import React from 'react';
import { renderHook, act } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CartProvider, useCart } from '../src/context/CartContext';
import { cartApi } from '../src/features/cart/api/cartApi';
import { useAuth } from '../src/context/AuthContext';

const mockAuthState = {
  currentUserId: null as string | null,
  isAuthenticated: false,
  ready: true,
};

jest.mock('../src/context/AuthContext', () => ({
  useAuth: jest.fn(() => mockAuthState),
}));

jest.mock('../src/features/cart/api/cartApi', () => {
  const mockApi = {
    get: jest.fn(),
    add: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    clear: jest.fn(),
  };
  return {
    cartApi: mockApi,
    mapCartItem: (item: any) => ({
      _id: item._id,
      product: {
        id: item.productId._id,
        name: item.productId.name,
        price: item.productId.price ? `$${item.productId.price}` : '$0',
        priceNum: item.productId.price || 0,
        image: item.productId.images?.[0] ? { uri: item.productId.images[0] } : null,
        images: item.productId.images || [],
        stock: item.productId.stock,
        category: '',
        description: '',
        rating: 0,
        brand: '',
      },
      quantity: item.quantity,
    }),
  };
});

jest.mock('../src/utils/logger', () => ({
  logger: {
    error: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
  },
}));

const mockUseAuth = useAuth as jest.MockedFunction<typeof useAuth>;
const mockCartApi = cartApi as jest.Mocked<typeof cartApi>;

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

const makeApiCartItem = (itemId: string, productId: string, quantity: number, stock = 10) => ({
  _id: itemId,
  productId: {
    _id: productId,
    name: `Product ${productId}`,
    price: 100,
    images: ['https://example.com/1.png'],
    stock,
    status: 'active',
    slug: `product-${productId}`,
  },
  quantity,
  addedAt: new Date().toISOString(),
});

const makeCartResponse = (items: any[]) => ({
  success: true,
  data: { cart: { _id: 'cart-1', items } },
});

const resetMocks = () => {
  mockCartApi.get.mockReset();
  mockCartApi.add.mockReset();
  mockCartApi.update.mockReset();
  mockCartApi.remove.mockReset();
  mockCartApi.clear.mockReset();
};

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
    resetMocks();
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
    resetMocks();
    setAuthState({ currentUserId: 'user1', isAuthenticated: true, ready: true });
    await AsyncStorage.clear();
    unmount = undefined;
  });

  afterEach(async () => {
    await safeUnmount(unmount);
  });

  it('loads the user cart from the API on mount', async () => {
    mockCartApi.get.mockResolvedValue(
      makeCartResponse([makeApiCartItem('item-1', 'p1', 2)]),
    );

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <CartProvider>{children}</CartProvider>
    );
    const { result, unmount: um } = await renderHook(() => useCart(), { wrapper });
    unmount = um;

    expect(mockCartApi.get).toHaveBeenCalled();
    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].product.id).toBe('p1');
    expect(result.current.items[0].quantity).toBe(2);
    expect(result.current.loading).toBe(false);
  });

  it('adds an item via the API and updates cart from the response', async () => {
    mockCartApi.get.mockResolvedValue(makeCartResponse([]));
    mockCartApi.add.mockResolvedValue(
      makeCartResponse([makeApiCartItem('item-1', 'p1', 3)]),
    );

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <CartProvider>{children}</CartProvider>
    );
    const { result, unmount: um } = await renderHook(() => useCart(), { wrapper });
    unmount = um;

    await act(async () => {
      await result.current.addToCart(makeProduct('p1', 10), 1);
    });

    expect(mockCartApi.add).toHaveBeenCalledWith('p1', 1);
    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].quantity).toBe(3);
  });

  it('removes an item via the API and refreshes the cart', async () => {
    mockCartApi.get
      .mockResolvedValueOnce(makeCartResponse([makeApiCartItem('item-1', 'p1', 2)]))
      .mockResolvedValueOnce(makeCartResponse([]));
    mockCartApi.remove.mockResolvedValue(makeCartResponse([]));

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <CartProvider>{children}</CartProvider>
    );
    const { result, unmount: um } = await renderHook(() => useCart(), { wrapper });
    unmount = um;

    await act(async () => {
      await result.current.removeFromCart('p1');
    });

    expect(mockCartApi.remove).toHaveBeenCalledWith('item-1');
    expect(result.current.items).toHaveLength(0);
  });

  it('updates item quantity via the API', async () => {
    mockCartApi.get
      .mockResolvedValueOnce(makeCartResponse([makeApiCartItem('item-1', 'p1', 2)]))
      .mockResolvedValueOnce(makeCartResponse([makeApiCartItem('item-1', 'p1', 4)]));
    mockCartApi.update.mockResolvedValue(makeCartResponse([makeApiCartItem('item-1', 'p1', 4)]));

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <CartProvider>{children}</CartProvider>
    );
    const { result, unmount: um } = await renderHook(() => useCart(), { wrapper });
    unmount = um;

    await act(async () => {
      await result.current.updateQuantity('p1', 4);
    });

    expect(mockCartApi.update).toHaveBeenCalledWith('item-1', 4);
    expect(result.current.items[0].quantity).toBe(4);
  });

  it('clears the cart via the API', async () => {
    mockCartApi.get.mockResolvedValue(makeCartResponse([makeApiCartItem('item-1', 'p1', 2)]));
    mockCartApi.clear.mockResolvedValue({ success: true, message: 'Cart cleared' });

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <CartProvider>{children}</CartProvider>
    );
    const { result, unmount: um } = await renderHook(() => useCart(), { wrapper });
    unmount = um;

    await act(async () => {
      await result.current.clearCart();
    });

    expect(mockCartApi.clear).toHaveBeenCalled();
    expect(result.current.items).toHaveLength(0);
  });
});

describe('CartContext (per-user persistence)', () => {
  let unmount: (() => void) | undefined;

  beforeEach(async () => {
    resetMocks();
    setAuthState({ currentUserId: null, isAuthenticated: false, ready: true });
    await AsyncStorage.clear();
    unmount = undefined;
  });

  afterEach(async () => {
    await safeUnmount(unmount);
  });

  it('reloads cart for the authenticated user when switching from guest to logged-in', async () => {
    mockCartApi.get.mockResolvedValue(makeCartResponse([makeApiCartItem('item-1', 'p1', 1)]));

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <CartProvider>{children}</CartProvider>
    );
    const { result, unmount: um } = await renderHook(() => useCart(), { wrapper });
    unmount = um;

    await act(async () => {
      await result.current.addToCart(makeProduct('guest-product', 10), 1);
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

    expect(mockCartApi.get).toHaveBeenCalled();
    expect(secondResult.current.items).toHaveLength(1);
    expect(secondResult.current.items[0].product.id).toBe('p1');
    expect(secondResult.current.getTotalItems()).toBe(1);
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
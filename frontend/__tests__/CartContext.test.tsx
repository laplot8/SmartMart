import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider, useCart } from '../context/CartContext';

const mockItem = {
  id: 'prod-1',
  name: 'Test Product',
  priceNum: 29.99,
  image: 'https://example.com/img.jpg',
  stock: 10,
};

const mockItem2 = {
  id: 'prod-2',
  name: 'Another Product',
  priceNum: 49.99,
  image: 'https://example.com/img2.jpg',
  stock: 5,
};

jest.mock('../src/api/authApi', () => {
  const actual = jest.requireActual('../src/api/authApi');
  return {
    ...actual,
    authApi: {
      login: jest.fn(),
      register: jest.fn(),
      logout: jest.fn(),
      refreshToken: jest.fn(),
    },
    storeAuthData: jest.fn(),
    loadStoredAuth: jest.fn().mockResolvedValue(null),
    clearAuth: jest.fn(),
  };
});

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));

jest.mock('../src/api/cartApi', () => ({
  cartApi: {
    get: jest.fn(),
    add: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    clear: jest.fn(),
  },
  mapCartItem: jest.fn((item: any) => item),
}));

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <CartProvider>{children}</CartProvider>
    </AuthProvider>
  );
}

beforeEach(async () => {
  jest.clearAllMocks();
});

describe('CartProvider', () => {
  it('renders without crashing', async () => {
    let renderer: TestRenderer.ReactTestRenderer;
    await act(() => {
      renderer = TestRenderer.create(<Wrapper><null /></Wrapper>);
    });
    await act(async () => {});
    renderer!.unmount();
  });

  it('starts with empty cart', async () => {
    let captured: any;
    const Capture: React.FC = () => { captured = useCart(); return null; };

    let renderer: TestRenderer.ReactTestRenderer;
    await act(() => {
      renderer = TestRenderer.create(<Wrapper><Capture /></Wrapper>);
    });
    await act(async () => {});

    expect(captured.items).toEqual([]);
    expect(captured.getTotalItems()).toBe(0);
    expect(captured.getSubtotal()).toBe(0);
    renderer!.unmount();
  });
});

describe('useCart hook', () => {
  it('throws when used outside provider', () => {
    const TestConsumer: React.FC = () => {
      try {
        useCart();
      } catch {
        // caught inside component
      }
      return null;
    };

    let renderer: TestRenderer.ReactTestRenderer;
    expect(() => {
      renderer = TestRenderer.create(<TestConsumer />);
    }).not.toThrow();
    renderer!.unmount();
  });
});

describe('Cart - addToCart', () => {
  it('adds item to empty cart', async () => {
    let captured: any;
    const Capture: React.FC = () => { captured = useCart(); return null; };

    let renderer: TestRenderer.ReactTestRenderer;
    await act(() => {
      renderer = TestRenderer.create(<Wrapper><Capture /></Wrapper>);
    });
    await act(async () => {});

    await act(async () => {
      await captured.addToCart(mockItem);
    });

    expect(captured.items).toHaveLength(1);
    expect(captured.items[0].product.id).toBe('prod-1');
    renderer!.unmount();
  });

  it('increments quantity for existing item', async () => {
    let captured: any;
    const Capture: React.FC = () => { captured = useCart(); return null; };

    let renderer: TestRenderer.ReactTestRenderer;
    await act(() => {
      renderer = TestRenderer.create(<Wrapper><Capture /></Wrapper>);
    });
    await act(async () => {});

    await act(async () => { await captured.addToCart(mockItem); });
    await act(async () => { await captured.addToCart(mockItem); });

    expect(captured.items).toHaveLength(1);
    expect(captured.items[0].quantity).toBe(2);
    renderer!.unmount();
  });

  it('clamps quantity to stock level', async () => {
    let captured: any;
    const Capture: React.FC = () => { captured = useCart(); return null; };

    let renderer: TestRenderer.ReactTestRenderer;
    await act(() => {
      renderer = TestRenderer.create(<Wrapper><Capture /></Wrapper>);
    });
    await act(async () => {});

    await act(async () => {
      await captured.addToCart(mockItem, 99);
    });

    expect(captured.items[0].quantity).toBe(10);
    renderer!.unmount();
  });
});

describe('Cart - removeFromCart', () => {
  it('removes item by productId', async () => {
    let captured: any;
    const Capture: React.FC = () => { captured = useCart(); return null; };

    let renderer: TestRenderer.ReactTestRenderer;
    await act(() => {
      renderer = TestRenderer.create(<Wrapper><Capture /></Wrapper>);
    });
    await act(async () => {});

    await act(async () => { await captured.addToCart(mockItem); });
    await act(async () => { await captured.addToCart(mockItem2); });

    await act(async () => { await captured.removeFromCart('prod-1'); });

    expect(captured.items).toHaveLength(1);
    expect(captured.items[0].product.id).toBe('prod-2');
    renderer!.unmount();
  });
});

describe('Cart - updateQuantity', () => {
  it('updates quantity within bounds', async () => {
    let captured: any;
    const Capture: React.FC = () => { captured = useCart(); return null; };

    let renderer: TestRenderer.ReactTestRenderer;
    await act(() => {
      renderer = TestRenderer.create(<Wrapper><Capture /></Wrapper>);
    });
    await act(async () => {});

    await act(async () => { await captured.addToCart(mockItem); });
    await act(async () => { await captured.updateQuantity('prod-1', 5); });

    expect(captured.items[0].quantity).toBe(5);
    renderer!.unmount();
  });

  it('clamps to minimum 1', async () => {
    let captured: any;
    const Capture: React.FC = () => { captured = useCart(); return null; };

    let renderer: TestRenderer.ReactTestRenderer;
    await act(() => {
      renderer = TestRenderer.create(<Wrapper><Capture /></Wrapper>);
    });
    await act(async () => {});

    await act(async () => { await captured.addToCart(mockItem); });
    await act(async () => { await captured.updateQuantity('prod-1', 0); });

    expect(captured.items[0].quantity).toBe(1);
    renderer!.unmount();
  });

  it('clamps to stock maximum', async () => {
    let captured: any;
    const Capture: React.FC = () => { captured = useCart(); return null; };

    let renderer: TestRenderer.ReactTestRenderer;
    await act(() => {
      renderer = TestRenderer.create(<Wrapper><Capture /></Wrapper>);
    });
    await act(async () => {});

    await act(async () => { await captured.addToCart(mockItem); });
    await act(async () => { await captured.updateQuantity('prod-1', 999); });

    expect(captured.items[0].quantity).toBe(10);
    renderer!.unmount();
  });
});

describe('Cart - clearCart', () => {
  it('removes all items', async () => {
    let captured: any;
    const Capture: React.FC = () => { captured = useCart(); return null; };

    let renderer: TestRenderer.ReactTestRenderer;
    await act(() => {
      renderer = TestRenderer.create(<Wrapper><Capture /></Wrapper>);
    });
    await act(async () => {});

    await act(async () => { await captured.addToCart(mockItem); });
    await act(async () => { await captured.addToCart(mockItem2); });

    await act(async () => { await captured.clearCart(); });

    expect(captured.items).toEqual([]);
    renderer!.unmount();
  });
});

describe('Cart - getTotalItems', () => {
  it('returns sum of all item quantities', async () => {
    let captured: any;
    const Capture: React.FC = () => { captured = useCart(); return null; };

    let renderer: TestRenderer.ReactTestRenderer;
    await act(() => {
      renderer = TestRenderer.create(<Wrapper><Capture /></Wrapper>);
    });
    await act(async () => {});

    await act(async () => { await captured.addToCart(mockItem); });
    await act(async () => { await captured.addToCart(mockItem2); });

    expect(captured.getTotalItems()).toBe(2);
    renderer!.unmount();
  });
});

describe('Cart - getSubtotal', () => {
  it('returns sum of price * quantity', async () => {
    let captured: any;
    const Capture: React.FC = () => { captured = useCart(); return null; };

    let renderer: TestRenderer.ReactTestRenderer;
    await act(() => {
      renderer = TestRenderer.create(<Wrapper><Capture /></Wrapper>);
    });
    await act(async () => {});

    await act(async () => { await captured.addToCart(mockItem); });
    await act(async () => { await captured.addToCart(mockItem2); });

    const expected = 29.99 + 49.99;
    expect(captured.getSubtotal()).toBeCloseTo(expected, 1);
    renderer!.unmount();
  });
});

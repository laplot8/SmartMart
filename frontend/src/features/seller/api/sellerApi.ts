import { api } from '../../../services/api/httpClient';

export interface UploadedImage {
  url: string;
  publicId: string;
}

export interface SellerProductData {
  _id: string;
  name: string;
  slug: string;
  description: string;
  brand: string;
  category: string;
  price: number;
  compareAtPrice?: number;
  stock: number;
  images: string[];
  sellerId: string;
  sku: string;
  status: string;
  isFeatured: boolean;
  tags: string[];
  rating: number;
  reviewCount: number;
  totalSold: number;
  totalRevenue: number;
  createdAt: string;
  updatedAt: string;
}

export interface SellerProductsResponse {
  success: boolean;
  data: {
    products: SellerProductData[];
    pagination: { page: number; limit: number; total: number; pages: number };
  };
}

export interface SellerProductInput {
  name: string;
  price: number;
  stock: number;
  category: string;
  description?: string;
  brand?: string;
  images?: string[];
  compareAtPrice?: number;
  isFeatured?: boolean;
  tags?: string[];
  status?: string;
}

export interface SellerOrderData {
  _id: string;
  orderNumber: string;
  userId: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  sellerId: string;
  items: Array<{
    _id: string;
    productId: string;
    name: string;
    price: number;
    quantity: number;
    total: number;
    image?: string;
  }>;
  subtotal: number;
  tax: number;
  shipping: number;
  total: number;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  shippingAddress: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  trackingNumber?: string;
  trackingUrl?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SellerOrdersResponse {
  success: boolean;
  data: {
    orders: SellerOrderData[];
    pagination: { page: number; limit: number; total: number; pages: number };
  };
}

export interface SellerEarningItem {
  _id: string;
  date: string;
  orderNumber: string;
  amount: number;
  earningStatus: 'paid' | 'pending' | 'withdrawn';
  paymentStatus: string;
}

export interface SellerEarningsResponse {
  success: boolean;
  data: {
    earnings: SellerEarningItem[];
    summary: {
      totalPaid: number;
      totalPending: number;
      totalWithdrawn: number;
      availableBalance: number;
    };
    pagination: { page: number; limit: number; total: number; pages: number };
  };
}

const STATUS_MAP: Record<string, string> = {
  placed: 'Order Placed',
  packed: 'Packed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export const mapOrderStatus = (status: string): string => {
  return STATUS_MAP[status] ?? status;
};

export const sellerApi = {
  getMyProducts: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
  }): Promise<SellerProductsResponse> => {
    const response = await api.get('/seller/products', { params });
    return response.data;
  },

  createProduct: async (
    data: SellerProductInput,
  ): Promise<{ success: boolean; data: { product: SellerProductData } }> => {
    const response = await api.post('/seller/products', data);
    return response.data;
  },

  updateProduct: async (
    id: string,
    data: Partial<SellerProductInput>,
  ): Promise<{ success: boolean; data: { product: SellerProductData } }> => {
    const response = await api.put(`/seller/products/${id}`, data);
    return response.data;
  },

  deleteProduct: async (
    id: string,
  ): Promise<{ success: boolean; message: string }> => {
    const response = await api.delete(`/seller/products/${id}`);
    return response.data;
  },

  getOrders: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
  }): Promise<SellerOrdersResponse> => {
    const response = await api.get('/seller/orders', { params });
    return response.data;
  },

  getOrderById: async (
    id: string,
  ): Promise<{ success: boolean; data: { order: SellerOrderData } }> => {
    const response = await api.get(`/seller/orders/${id}`);
    return response.data;
  },

  updateOrderStatus: async (
    id: string,
    status: string,
  ): Promise<{ success: boolean; data: { order: SellerOrderData } }> => {
    const response = await api.put(`/seller/orders/${id}/status`, { status });
    return response.data;
  },

  getEarnings: async (params?: {
    page?: number;
    limit?: number;
    status?: string;
  }): Promise<SellerEarningsResponse> => {
    const response = await api.get('/seller/earnings', { params });
    return response.data;
  },

  uploadProductImages: async (
    productId: string,
    formData: FormData,
    onProgress?: (progress: number) => void,
  ): Promise<{ success: boolean; data: { product: SellerProductData } }> => {
    const response = await api.post(
      `/seller/products/${productId}/images`,
      formData,
      {
        onUploadProgress: (event) => {
          if (event.total && onProgress) {
            onProgress(Math.round((event.loaded / event.total) * 100));
          }
        },
      },
    );
    return response.data;
  },
};

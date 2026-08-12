import { api } from '../../../services/api/httpClient';
import { ApiReport } from '../../reports/api/reportApi';
export { mapOrderStatus } from '../../../utils/orderStatus';

export interface UploadedImage {
  url: string;
  publicId: string;
}

export interface SellerProductVariant {
  color: string;
  priceOverride?: number;
  images: UploadedImage[];
  stock?: number;
}

export interface SellerProductData {
  _id: string;
  name: string;
  slug: string;
  description: string;
  brand: string;
  category: string;
  costPrice: number;
  retailPrice: number;
  discountPercent: number;
  price: number;
  unit: string;
  stock: number;
  images: UploadedImage[];
  sellerId: string;
  sku: string;
  status: string;
  isFeatured: boolean;
  tags: string[];
  rating: number;
  reviewCount: number;
  totalSold: number;
  totalRevenue: number;
  variants?: SellerProductVariant[];
  hasVariantPricing?: boolean;
  refundPeriodDays?: number;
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
  brand: string;
  description: string;
  costPrice: number;
  retailPrice: number;
  discountPercent?: number;
  unit?: string;
  stock: number;
  category: string;
  images?: UploadedImage[];
  isFeatured?: boolean;
  tags?: string[];
  status?: string;
  variants?: Array<{ color: string; priceOverride?: number; stock?: number }>;
  hasVariantPricing?: boolean;
  refundPeriodDays?: number;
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
  // Per-order delivery state — whether this order's revenue has been
  // realized yet. Deliberately distinct wording from `SellerWithdrawalItem`
  // above's `status` ('pending' | 'approved' | 'rejected' | 'paid'), which
  // is the real withdrawal-request status shown elsewhere in the seller
  // area; the two are unrelated concepts and must not share label words.
  deliveryStatus: 'delivered' | 'pending';
  paymentStatus: string;
}

export interface SellerEarningsResponse {
  success: boolean;
  data: {
    earnings: SellerEarningItem[];
    summary: {
      totalPaid: number;
      totalPending: number;
      totalHeld: number;
      totalWithdrawn: number;
      availableBalance: number;
    };
    pagination: { page: number; limit: number; total: number; pages: number };
  };
}

export interface SellerWithdrawalItem {
  _id: string;
  sellerId: string;
  amount: number;
  status: 'pending' | 'approved' | 'rejected' | 'paid';
  method?: string;
  note?: string;
  createdAt: string;
  processedAt?: string;
}

export interface SellerWithdrawalsResponse {
  success: boolean;
  data: {
    withdrawals: SellerWithdrawalItem[];
    pagination: { page: number; limit: number; total: number; pages: number };
  };
}

export interface SellerStatusData {
  suspended: boolean;
  reason: string | null;
  startedAt: string | null;
  deletionPending: boolean;
  deletionReason: string | null;
  deletionPurgeAt: string | null;
}

export interface ShopDeletionEligibility {
  canDelete: boolean;
  blockReason?: string;
}

export interface SellerDashboardData {
  totalRevenue: number;
  totalOrders: number;
  activeOrders: number;
  totalProducts: number;
  totalCustomers: number;
  revenueTrend: number;
  ordersTrend: number;
  customersTrend: number;
  productsTrend: number;
  honorScore: number;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    date: string;
    customerName: string;
    total: number;
    status: string;
  }>;
}

export interface SellerAnalyticsOrderStatusRow {
  status: string;
  count: number;
}

export interface SellerAnalyticsCategoryPerformanceRow {
  category: string;
  revenue: number;
  orderCount: number;
}

export interface SellerAnalyticsProductRow {
  productId: string;
  name: string;
  sold: number;
  revenue: number;
}

export interface SellerAnalyticsRefundData {
  refundRate: number;
  refundedCount: number;
  totalOrders: number;
  byCategory: Array<{ category: string; count: number }>;
}

export interface SellerAnalyticsQueryParams {
  period?: 'week' | 'month' | 'year';
  startDate?: string;
  endDate?: string;
}

export interface SellerAnalyticsData {
  revenue: number;
  orders: number;
  customers: number;
  products: number;
  revenueChartLabel: string;
  monthlyRevenue: Array<{ month: string; revenue: number }>;
  ordersChartLabel: string;
  ordersChart: Array<{ month: string; orders: number }>;
  orderStatusDistribution: SellerAnalyticsOrderStatusRow[];
  categoryPerformance: SellerAnalyticsCategoryPerformanceRow[];
  topProducts: SellerAnalyticsProductRow[];
  bottomProducts: SellerAnalyticsProductRow[];
  refundAnalytics: SellerAnalyticsRefundData;
}

export interface ShopProfileData {
  name: string;
  description?: string;
  location?: string;
  email?: string;
  phone?: string;
  website?: string;
}

export interface SellerCustomerData {
  id: string;
  name: string;
  email: string;
  phone: string;
  totalOrders: number;
  totalSpent: number;
  lastOrderDate: string;
  joinDate: string;
}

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
    formData: FormData,
    onProgress?: (progress: number) => void,
  ): Promise<{ success: boolean; data: { product: SellerProductData } }> => {
    const response = await api.post('/seller/products', formData, {
      onUploadProgress: (event) => {
        if (event.total && onProgress) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      },
    });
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

  createWithdrawal: async (data: {
    amount: number;
    method?: string;
    note?: string;
  }): Promise<{ success: boolean; data: { withdrawal: SellerWithdrawalItem } }> => {
    const response = await api.post('/seller/withdrawals', data);
    return response.data;
  },

  getWithdrawals: async (params?: {
    page?: number;
    limit?: number;
  }): Promise<SellerWithdrawalsResponse> => {
    const response = await api.get('/seller/withdrawals', { params });
    return response.data;
  },

  getDashboard: async (): Promise<{ success: boolean; data: SellerDashboardData }> => {
    const response = await api.get('/seller/dashboard');
    return response.data;
  },

  getStatus: async (): Promise<{ success: boolean; data: SellerStatusData }> => {
    const response = await api.get('/seller/status');
    return response.data;
  },

  getShopDeletionEligibility: async (): Promise<{
    success: boolean;
    data: ShopDeletionEligibility;
  }> => {
    const response = await api.get('/seller/shop-deletion-eligibility');
    return response.data;
  },

  getAnalytics: async (
    params: SellerAnalyticsQueryParams,
  ): Promise<{ success: boolean; data: SellerAnalyticsData }> => {
    const response = await api.get('/seller/analytics', { params });
    return response.data;
  },

  getCustomers: async (): Promise<{ success: boolean; data: { customers: SellerCustomerData[] } }> => {
    const response = await api.get('/seller/customers');
    return response.data;
  },

  getShopProfile: async (): Promise<{ success: boolean; data: { shopProfile: ShopProfileData } }> => {
    const response = await api.get('/seller/profile');
    return response.data;
  },

  updateShopProfile: async (
    data: ShopProfileData,
  ): Promise<{ success: boolean; data: { shopProfile: ShopProfileData } }> => {
    const response = await api.put('/seller/profile', data);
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

  removeProductImage: async (
    productId: string,
    imageUrl: string,
  ): Promise<{ success: boolean; data: { product: SellerProductData } }> => {
    const response = await api.delete(`/seller/products/${productId}/images`, {
      data: { imageUrl },
    });
    return response.data;
  },

  addVariantImages: async (
    productId: string,
    color: string,
    formData: FormData,
    onProgress?: (progress: number) => void,
  ): Promise<{ success: boolean; data: { product: SellerProductData } }> => {
    const response = await api.post(
      `/seller/products/${productId}/variants/${encodeURIComponent(color)}/images`,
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

  getMyReports: async (params?: {
    page?: number;
    limit?: number;
    status?: string;
    category?: string;
  }): Promise<{
    success: boolean;
    data: { reports: ApiReport[]; pagination: { page: number; limit: number; total: number; pages: number } };
  }> => {
    const response = await api.get('/seller/reports', { params });
    return response.data;
  },

  replyToReport: async (
    reportId: string,
    text: string,
  ): Promise<{ success: boolean; data: { report: ApiReport } }> => {
    const response = await api.post(`/seller/reports/${reportId}/reply`, { text });
    return response.data;
  },
};

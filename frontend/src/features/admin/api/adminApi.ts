import { api } from '../../../services/api/httpClient';
import { ApiReportMessage, ReportCategory } from '../../reports/api/reportApi';

export interface AdminReportData {
  _id: string;
  reporterId: string | { _id: string; firstName: string; lastName: string };
  productId: string | { _id: string; name: string; slug: string };
  sellerId: string | { _id: string; firstName: string; lastName: string; email: string };
  category: ReportCategory;
  reason: string;
  status: 'open' | 'resolved' | 'rejected';
  rejectionReason?: string;
  messages: ApiReportMessage[];
  sellerOpenReportCount: number;
  createdAt: string;
}

export interface AdminSellerApplicationData {
  _id: string;
  name: string;
  email: string;
  application: {
    status: 'pending' | 'approved' | 'rejected';
    shopName: string;
    phone: string;
    description?: string;
    location?: string;
    sellsFromHome: boolean;
    submittedAt: string;
  };
}

export interface AdminUserData {
  _id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  status: string;
  joinDate: string;
  lastLogin: string;
  isActive: boolean;
  totalOrders: number;
  totalSpent: number;
  isEmailVerified: boolean;
  suspension: { endsAt: string; reason?: string } | null;
  honorScore: number;
}

export interface ChurnCustomerData {
  _id: string;
  name: string;
  email: string;
  lastActiveAt: string;
  daysInactive: number;
}

export interface PendingDeletionData {
  _id: string;
  name: string;
  email: string;
  role: string;
  scope: 'account' | 'shop';
  shopName: string | null;
  reason: string | null;
  requestedAt: string;
  purgeAt: string;
  deletionInitiator: 'admin' | 'self';
}

export interface AdminSellerData {
  _id: string;
  name: string;
  email: string;
  phone: string;
  shopName: string;
  shopLocation: string | null;
  status: 'approved' | 'pending' | 'rejected';
  joinDate: string;
  totalProducts: number;
  totalRevenue: number;
  totalOrders: number;
  dashboardSuspension: { reason: string | null; startedAt: string } | null;
}

export interface AdminProductData {
  _id: string;
  name: string;
  seller: string;
  category: string;
  price: number;
  stock: number;
  status: string;
  images: { url: string; publicId: string }[];
  sold: number;
  revenue: number;
  createdAt: string;
}

export interface AdminOrderData {
  _id: string;
  orderNumber: string;
  userId?: { _id: string; firstName: string; lastName: string; email: string };
  sellerId?: { _id: string; firstName: string; lastName: string };
  items: Array<{ _id: string; name: string; price: number; quantity: number; total: number }>;
  subtotal: number;
  tax: number;
  shipping: number;
  discount?: number;
  couponCode?: string;
  total: number;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  shippingAddress: any;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCategoryData {
  _id: string;
  name: string;
  slug: string;
  description: string;
  isActive: boolean;
  sortOrder: number;
  productCount: number;
  image?: string;
  createdAt: string;
}

export interface AdminCouponData {
  _id: string;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minPurchase: number;
  maxDiscount?: number;
  usageLimit: number;
  usedCount: number;
  perUserLimit: number;
  startDate: string;
  endDate: string;
  status: 'active' | 'expired' | 'paused';
  appliesTo: string;
  eligibleUserIds?: string[];
}

export interface CreateCouponData {
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minPurchase?: number;
  maxDiscount?: number;
  usageLimit?: number;
  perUserLimit?: number;
  startDate?: string;
  endDate?: string;
}

export interface AdminRefundData {
  _id: string;
  orderId: string;
  customerName: string;
  category: string | null;
  categoryLabel: string;
  reason: string;
  amount: number;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface AdminCancelledOrderData {
  _id: string;
  orderId: string;
  customerName: string;
  customerEmail: string;
  sellerName: string;
  items: { name: string; quantity: number; total: number }[];
  amount: number;
  category: string | null;
  categoryLabel: string;
  reason: string;
  placedAt: string;
  cancelledAt: string;
}

export interface AdminWithdrawalData {
  _id: string;
  sellerName: string;
  sellerEmail: string;
  amount: number;
  status: 'pending' | 'approved' | 'rejected' | 'paid';
  method?: string;
  note?: string;
  createdAt: string;
  processedAt?: string;
}

export interface AdminDashboardData {
  totalRevenue: number;
  totalOrders: number;
  totalUsers: number;
  totalSellers: number;
  totalProducts: number;
  pendingRefunds: number;
  revenueTrend: number;
  ordersTrend: number;
  usersTrend: number;
  sellersTrend: number;
  productsTrend: number;
}

export interface AnalyticsOrderStatusRow {
  status: string;
  count: number;
}

export interface AnalyticsCategoryPerformanceRow {
  category: string;
  revenue: number;
  orderCount: number;
}

export interface AnalyticsProductRow {
  productId: string;
  name: string;
  sold: number;
  revenue: number;
}

export interface AnalyticsRefundData {
  refundRate: number;
  refundedCount: number;
  totalOrders: number;
  byCategory: Array<{ category: string; count: number }>;
}

export interface AnalyticsQueryParams {
  period?: 'week' | 'month' | 'year';
  startDate?: string;
  endDate?: string;
}

export interface UserInterestData {
  _id: string;
  name: string;
  email: string;
  role: string;
  interests: Array<{ category: string; score: number }>;
  strength: 'high' | 'medium' | 'low';
}

export interface AdminAnalyticsData {
  totalRevenue: number;
  totalOrders: number;
  totalUsers: number;
  avgOrderValue: number;
  periodRevenue: number;
  periodOrders: number;
  revenueChartLabel: string;
  monthlyRevenue: Array<{ month: string; revenue: number }>;
  ordersChartLabel: string;
  ordersChart: Array<{ month: string; orders: number }>;
  orderStatusDistribution: AnalyticsOrderStatusRow[];
  categoryPerformance: AnalyticsCategoryPerformanceRow[];
  topProducts: AnalyticsProductRow[];
  bottomProducts: AnalyticsProductRow[];
  refundAnalytics: AnalyticsRefundData;
  customerActivity: { newCustomers: number; returningCustomers: number };
}

export const adminApi = {
  getUsers: async (params?: {
    page?: number; limit?: number; search?: string; role?: string; status?: string;
  }) => {
    const response = await api.get('/admin/users', { params });
    return response.data;
  },
  getUserInterests: async (params?: {
    page?: number; limit?: number; search?: string; role?: string;
  }): Promise<{
    success: boolean;
    data: { users: UserInterestData[]; pagination: { page: number; limit: number; total: number; pages: number } };
  }> => {
    const response = await api.get('/admin/users-interests', { params });
    return response.data;
  },
  getUserById: async (id: string): Promise<{ success: boolean; data: { user: AdminUserData } }> => {
    const response = await api.get(`/admin/users/${id}`);
    return response.data;
  },
  updateUser: async (id: string, data: { role?: string; status?: string; firstName?: string; lastName?: string }) => {
    const response = await api.put(`/admin/users/${id}`, data);
    return response.data;
  },
  deleteUser: async (id: string) => {
    const response = await api.delete(`/admin/users/${id}`);
    return response.data;
  },
  suspendUser: async (id: string, data: { durationDays: number; reason?: string }) => {
    const response = await api.post(`/admin/users/${id}/suspend`, data);
    return response.data;
  },
  liftUserSuspension: async (id: string) => {
    const response = await api.post(`/admin/users/${id}/lift-suspension`);
    return response.data;
  },

  getChurnedCustomers: async (minDays: number): Promise<{
    success: boolean;
    data: { customers: ChurnCustomerData[] };
  }> => {
    const response = await api.get('/admin/customer-churn', { params: { minDays } });
    return response.data;
  },
  sendChurnCouponOffer: async (data: {
    userIds: string[];
    discountType: 'percentage' | 'fixed';
    discountValue: number;
    minPurchase?: number;
    validDays?: number;
    message?: string;
  }): Promise<{
    success: boolean;
    data: {
      coupon: { _id: string; code: string; discountType: string; discountValue: number; usageLimit: number; endDate: string };
      sent: number;
    };
  }> => {
    const response = await api.post('/admin/customer-churn/send-offer', data);
    return response.data;
  },

  getPendingDeletions: async (params?: { page?: number; limit?: number }) => {
    const response = await api.get('/admin/pending-deletions', { params });
    return response.data;
  },

  recoverPendingDeletion: async (id: string) => {
    const response = await api.post(`/admin/pending-deletions/${id}/recover`);
    return response.data;
  },

  getSellers: async (params?: { page?: number; limit?: number; search?: string; status?: string }) => {
    const response = await api.get('/admin/sellers', { params });
    return response.data;
  },
  updateSeller: async (id: string, data: { approvalStatus: string }) => {
    const response = await api.put(`/admin/sellers/${id}`, data);
    return response.data;
  },
  deleteSeller: async (id: string) => {
    const response = await api.delete(`/admin/sellers/${id}`);
    return response.data;
  },
  suspendSellerDashboard: async (id: string, data: { reason?: string; reportId?: string }) => {
    const response = await api.post(`/admin/sellers/${id}/suspend-dashboard`, data);
    return response.data;
  },
  liftSellerDashboardSuspension: async (id: string) => {
    const response = await api.post(`/admin/sellers/${id}/lift-dashboard-suspension`);
    return response.data;
  },

  getSellerApplications: async (params?: { page?: number; limit?: number }): Promise<{
    success: boolean;
    data: { applications: AdminSellerApplicationData[]; pagination: { page: number; limit: number; total: number; pages: number } };
  }> => {
    const response = await api.get('/admin/seller-applications', { params });
    return response.data;
  },
  approveSellerApplication: async (id: string) => {
    const response = await api.post(`/admin/seller-applications/${id}/approve`);
    return response.data;
  },
  rejectSellerApplication: async (id: string, reason?: string) => {
    const response = await api.post(`/admin/seller-applications/${id}/reject`, { reason });
    return response.data;
  },

  getProducts: async (params?: { page?: number; limit?: number; search?: string; status?: string; category?: string }) => {
    const response = await api.get('/admin/products', { params });
    return response.data;
  },
  updateProduct: async (id: string, data: any) => {
    const response = await api.put(`/admin/products/${id}`, data);
    return response.data;
  },
  deleteProduct: async (id: string) => {
    const response = await api.delete(`/admin/products/${id}`);
    return response.data;
  },

  // View-only by design: order fulfillment status is the seller's call, not
  // admin's — there is no updateOrder here on purpose.
  getOrders: async (params?: { page?: number; limit?: number; search?: string; status?: string; paymentStatus?: string }) => {
    const response = await api.get('/admin/orders', { params });
    return response.data;
  },

  getCategories: async (params?: { page?: number; limit?: number; search?: string }) => {
    const response = await api.get('/admin/categories', { params });
    return response.data;
  },
  createCategory: async (
    data: { name: string; slug: string; description?: string; isActive?: boolean; sortOrder?: number },
    image: { uri: string; name: string; type: string },
  ) => {
    const formData = new FormData();
    formData.append('name', data.name);
    formData.append('slug', data.slug);
    if (data.description !== undefined) formData.append('description', data.description);
    if (data.isActive !== undefined) formData.append('isActive', String(data.isActive));
    if (data.sortOrder !== undefined) formData.append('sortOrder', String(data.sortOrder));
    formData.append('image', image as any);
    const response = await api.post('/admin/categories', formData);
    return response.data;
  },
  updateCategory: async (
    id: string,
    data: { name?: string; slug?: string; description?: string; isActive?: boolean; sortOrder?: number },
    image?: { uri: string; name: string; type: string },
  ) => {
    const formData = new FormData();
    if (data.name !== undefined) formData.append('name', data.name);
    if (data.slug !== undefined) formData.append('slug', data.slug);
    if (data.description !== undefined) formData.append('description', data.description);
    if (data.isActive !== undefined) formData.append('isActive', String(data.isActive));
    if (data.sortOrder !== undefined) formData.append('sortOrder', String(data.sortOrder));
    if (image) formData.append('image', image as any);
    const response = await api.put(`/admin/categories/${id}`, formData);
    return response.data;
  },
  deleteCategory: async (id: string) => {
    const response = await api.delete(`/admin/categories/${id}`);
    return response.data;
  },

  getCoupons: async (params?: { page?: number; limit?: number; search?: string; status?: string }) => {
    const response = await api.get('/admin/coupons', { params });
    return response.data;
  },
  createCoupon: async (data: CreateCouponData) => {
    const response = await api.post('/admin/coupons', data);
    return response.data;
  },
  updateCoupon: async (id: string, data: Partial<AdminCouponData>) => {
    const response = await api.put(`/admin/coupons/${id}`, data);
    return response.data;
  },
  deleteCoupon: async (id: string) => {
    const response = await api.delete(`/admin/coupons/${id}`);
    return response.data;
  },

  getBanners: async (): Promise<{ success: boolean; data: { banners: { _id: string; imageUrl: string; createdAt: string }[] } }> => {
    const response = await api.get('/admin/banners');
    return response.data;
  },
  createBanner: async (image: { uri: string; name: string; type: string }) => {
    const formData = new FormData();
    formData.append('image', image as any);
    const response = await api.post('/admin/banners', formData);
    return response.data;
  },
  deleteBanner: async (id: string) => {
    const response = await api.delete(`/admin/banners/${id}`);
    return response.data;
  },

  sendBroadcastNotification: async (data: {
    title: string;
    body: string;
    type: 'promotion' | 'system';
    audience: 'all' | 'customer' | 'seller';
    navigateTo?: 'Main' | 'BestSellers' | 'Wishlist';
  }) => {
    const response = await api.post('/admin/notifications/broadcast', data);
    return response.data;
  },

  getRefundRequests: async (params?: { page?: number; limit?: number; status?: string }) => {
    const response = await api.get('/admin/refund-requests', { params });
    return response.data;
  },
  updateRefundRequest: async (id: string, action: 'approve' | 'reject') => {
    const response = await api.put(`/admin/refund-requests/${id}`, { action });
    return response.data;
  },
  getCancelledOrders: async (params?: { page?: number; limit?: number }) => {
    const response = await api.get('/admin/orders/cancelled', { params });
    return response.data;
  },
  getDashboard: async (): Promise<{ success: boolean; data: AdminDashboardData }> => {
    const response = await api.get('/admin/dashboard');
    return response.data;
  },
  getAnalytics: async (
    params?: AnalyticsQueryParams,
  ): Promise<{ success: boolean; data: AdminAnalyticsData }> => {
    const response = await api.get('/admin/analytics', { params });
    return response.data;
  },

  getWithdrawalRequests: async (params?: { page?: number; limit?: number; status?: string }): Promise<{
    success: boolean;
    data: { withdrawals: AdminWithdrawalData[]; pagination: { page: number; limit: number; total: number; pages: number } };
  }> => {
    const response = await api.get('/admin/withdrawals', { params });
    return response.data;
  },
  updateWithdrawalRequest: async (id: string, action: 'approve' | 'reject' | 'mark-paid') => {
    const response = await api.put(`/admin/withdrawals/${id}`, { action });
    return response.data;
  },

  getReports: async (params?: { page?: number; limit?: number; status?: string; category?: string }): Promise<{
    success: boolean;
    data: { reports: AdminReportData[]; pagination: { page: number; limit: number; total: number; pages: number } };
  }> => {
    const response = await api.get('/admin/reports', { params });
    return response.data;
  },
  replyToReport: async (id: string, text: string) => {
    const response = await api.post(`/admin/reports/${id}/reply`, { text });
    return response.data;
  },
  resolveReport: async (id: string) => {
    const response = await api.put(`/admin/reports/${id}/resolve`);
    return response.data;
  },
  rejectReport: async (id: string, reason: string) => {
    const response = await api.put(`/admin/reports/${id}/reject`, { reason });
    return response.data;
  },
  getReportCategorySummary: async (): Promise<{
    success: boolean;
    data: { categories: { category: ReportCategory; openCount: number }[] };
  }> => {
    const response = await api.get('/admin/reports/category-summary');
    return response.data;
  },
  sendSellerStrike: async (sellerId: string) => {
    const response = await api.post(`/admin/reports/seller/${sellerId}/strike`);
    return response.data;
  },
};

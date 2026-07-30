import { api } from '../../../services/api/httpClient';

export interface AdminUserData {
  _id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  status: string;
  joinDate: string;
  lastLogin: string;
  totalOrders: number;
  totalSpent: number;
  isEmailVerified: boolean;
}

export interface AdminSellerData {
  _id: string;
  name: string;
  email: string;
  phone: string;
  shopName: string;
  status: 'approved' | 'pending' | 'rejected';
  joinDate: string;
  totalProducts: number;
  totalRevenue: number;
  totalOrders: number;
}

export interface AdminProductData {
  _id: string;
  name: string;
  seller: string;
  category: string;
  price: number;
  stock: number;
  status: string;
  images: string[];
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
  discountType: string;
  discountValue: number;
  minPurchase: number;
  maxDiscount?: number;
  usageLimit: number;
  usedCount: number;
  startDate: string;
  endDate: string;
  status: string;
  appliesTo: string;
}

export interface AdminRefundData {
  _id: string;
  orderId: string;
  customerName: string;
  reason: string;
  amount: number;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export const adminApi = {
  getUsers: async (params?: {
    page?: number; limit?: number; search?: string; role?: string; status?: string;
  }) => {
    const response = await api.get('/admin/users', { params });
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

  getOrders: async (params?: { page?: number; limit?: number; search?: string; status?: string; paymentStatus?: string }) => {
    const response = await api.get('/admin/orders', { params });
    return response.data;
  },
  updateOrder: async (id: string, data: any) => {
    const response = await api.put(`/admin/orders/${id}`, data);
    return response.data;
  },

  getCategories: async (params?: { page?: number; limit?: number; search?: string }) => {
    const response = await api.get('/admin/categories', { params });
    return response.data;
  },
  createCategory: async (data: { name: string; slug: string; description?: string; isActive?: boolean; sortOrder?: number }) => {
    const response = await api.post('/admin/categories', data);
    return response.data;
  },
  updateCategory: async (id: string, data: any) => {
    const response = await api.put(`/admin/categories/${id}`, data);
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
  createCoupon: async (data: any) => {
    const response = await api.post('/admin/coupons', data);
    return response.data;
  },
  updateCoupon: async (id: string, data: any) => {
    const response = await api.put(`/admin/coupons/${id}`, data);
    return response.data;
  },
  deleteCoupon: async (id: string) => {
    const response = await api.delete(`/admin/coupons/${id}`);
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
};

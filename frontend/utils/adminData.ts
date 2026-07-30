export interface AdminUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'customer' | 'seller' | 'admin';
  status: 'active' | 'inactive' | 'suspended';
  joinDate: string;
  lastLogin: string;
  totalOrders: number;
  totalSpent: number;
}

export interface AdminSeller {
  id: string;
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

export interface AdminProduct {
  id: string;
  name: string;
  seller: string;
  category: string;
  price: number;
  stock: number;
  status: 'active' | 'inactive' | 'out_of_stock';
  image: any;
  sold: number;
  revenue: number;
  createdAt: string;
}

export interface AdminOrder {
  id: string;
  date: string;
  time: string;
  customerName: string;
  customerEmail: string;
  items: Array<{ name: string; quantity: number; price: number }>;
  total: number;
  status: 'Order Placed' | 'Confirmed' | 'Processing' | 'Packed' | 'Shipped' | 'Out for Delivery' | 'Delivered' | 'Received' | 'Cancelled';
  paymentMethod: string;
  shippingAddress: string;
  seller: string;
}

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  productCount: number;
  status: 'active' | 'inactive';
  createdAt: string;
}

export interface AdminRefund {
  id: string;
  orderId: string;
  customerName: string;
  reason: string;
  amount: number;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  reviewedBy?: string;
}

export interface AdminCoupon {
  id: string;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minPurchase: number;
  maxDiscount?: number;
  usageLimit: number;
  usedCount: number;
  startDate: string;
  endDate: string;
  status: 'active' | 'expired' | 'paused';
}

export interface DailyRevenue {
  date: string;
  revenue: number;
  orders: number;
}

export interface CategoryRevenue {
  category: string;
  revenue: number;
  orders: number;
}

export const DUMMY_ADMIN_USERS: AdminUser[] = [
  { id: 'u1', name: 'John Smith', email: 'john@example.com', phone: '+1 234-567-8901', role: 'customer', status: 'active', joinDate: '2026-01-15', lastLogin: '2026-07-28', totalOrders: 5, totalSpent: 2450 },
  { id: 'u2', name: 'Sarah Johnson', email: 'sarah@example.com', phone: '+1 345-678-9012', role: 'customer', status: 'active', joinDate: '2026-02-20', lastLogin: '2026-07-27', totalOrders: 3, totalSpent: 890 },
  { id: 'u3', name: 'Mike Chen', email: 'mike@example.com', phone: '+1 456-789-0123', role: 'customer', status: 'active', joinDate: '2025-11-10', lastLogin: '2026-07-27', totalOrders: 7, totalSpent: 4560 },
  { id: 'u4', name: 'Emily Davis', email: 'emily@example.com', phone: '+1 567-890-1234', role: 'customer', status: 'inactive', joinDate: '2026-03-05', lastLogin: '2026-06-15', totalOrders: 2, totalSpent: 340 },
  { id: 'u5', name: 'Alex Wilson', email: 'alex@example.com', phone: '+1 678-901-2345', role: 'customer', status: 'active', joinDate: '2026-05-18', lastLogin: '2026-07-25', totalOrders: 1, totalSpent: 849 },
  { id: 'u6', name: 'Lisa Brown', email: 'lisa@example.com', phone: '+1 789-012-3456', role: 'customer', status: 'active', joinDate: '2026-01-30', lastLogin: '2026-07-25', totalOrders: 4, totalSpent: 1560 },
  { id: 'u7', name: 'Tom Harris', email: 'tom@example.com', phone: '+1 890-123-4567', role: 'customer', status: 'suspended', joinDate: '2026-06-12', lastLogin: '2026-06-20', totalOrders: 2, totalSpent: 75 },
  { id: 'u8', name: 'Anna Lee', email: 'anna@example.com', phone: '+1 901-234-5678', role: 'seller', status: 'active', joinDate: '2025-09-22', lastLogin: '2026-07-24', totalOrders: 3, totalSpent: 2890 },
  { id: 'u9', name: 'David Kim', email: 'david@example.com', phone: '+1 012-345-6789', role: 'seller', status: 'active', joinDate: '2025-10-01', lastLogin: '2026-07-23', totalOrders: 8, totalSpent: 5600 },
  { id: 'u10', name: 'Rachel Green', email: 'rachel@example.com', phone: '+1 123-456-7890', role: 'customer', status: 'active', joinDate: '2026-04-10', lastLogin: '2026-07-23', totalOrders: 6, totalSpent: 1890 },
  { id: 'u11', name: 'Admin User', email: 'admin@smartmart.com', phone: '+1 000-000-0000', role: 'admin', status: 'active', joinDate: '2025-01-01', lastLogin: '2026-07-29', totalOrders: 0, totalSpent: 0 },
];

export const DUMMY_ADMIN_SELLERS: AdminSeller[] = [
  { id: 's1', name: 'Anna Lee', email: 'anna@example.com', phone: '+1 901-234-5678', shopName: 'Tech Haven', status: 'approved', joinDate: '2025-09-22', totalProducts: 8, totalRevenue: 12450, totalOrders: 34 },
  { id: 's2', name: 'David Kim', email: 'david@example.com', phone: '+1 012-345-6789', shopName: 'Fashion Forward', status: 'approved', joinDate: '2025-10-01', totalProducts: 15, totalRevenue: 28900, totalOrders: 67 },
  { id: 's3', name: 'Maria Gomez', email: 'maria@example.com', phone: '+1 234-567-8900', shopName: 'Home Essentials', status: 'pending', joinDate: '2026-06-15', totalProducts: 3, totalRevenue: 450, totalOrders: 8 },
  { id: 's4', name: 'James Park', email: 'james@example.com', phone: '+1 345-678-9011', shopName: 'Sports Zone', status: 'approved', joinDate: '2025-11-20', totalProducts: 22, totalRevenue: 15600, totalOrders: 45 },
  { id: 's5', name: 'Lena Muller', email: 'lena@example.com', phone: '+1 456-789-0122', shopName: 'Beauty Lounge', status: 'rejected', joinDate: '2026-02-28', totalProducts: 0, totalRevenue: 0, totalOrders: 0 },
  { id: 's6', name: 'Carlos Ruiz', email: 'carlos@example.com', phone: '+1 567-890-1233', shopName: 'Gadget World', status: 'pending', joinDate: '2026-07-01', totalProducts: 5, totalRevenue: 2300, totalOrders: 12 },
];

export const DUMMY_ADMIN_PRODUCTS: AdminProduct[] = [
  { id: 'p1', name: 'iPhone 16 Pro', seller: 'Tech Haven', category: 'Electronics', price: 999, stock: 16, status: 'active', image: null, sold: 124, revenue: 123876, createdAt: '2026-01-10' },
  { id: 'p2', name: 'Samsung Galaxy S24 Ultra', seller: 'Tech Haven', category: 'Electronics', price: 849, stock: 22, status: 'active', image: null, sold: 98, revenue: 83152, createdAt: '2026-01-12' },
  { id: 'p3', name: 'MacBook Air M3', seller: 'Tech Haven', category: 'Electronics', price: 1199, stock: 8, status: 'active', image: null, sold: 56, revenue: 67144, createdAt: '2026-01-15' },
  { id: 'p4', name: 'Nike Air Max 90', seller: 'Fashion Forward', category: 'Clothing', price: 130, stock: 40, status: 'active', image: null, sold: 210, revenue: 27300, createdAt: '2025-12-01' },
  { id: 'p5', name: "Levi's 501 Original Jeans", seller: 'Fashion Forward', category: 'Clothing', price: 69, stock: 50, status: 'active', image: null, sold: 180, revenue: 12420, createdAt: '2025-12-05' },
  { id: 'p6', name: 'Adidas Originals Hoodie', seller: 'Fashion Forward', category: 'Clothing', price: 85, stock: 42, status: 'active', image: null, sold: 145, revenue: 12325, createdAt: '2025-12-10' },
  { id: 'p7', name: 'AirPods Pro 2nd Gen', seller: 'Tech Haven', category: 'Accessories', price: 249, stock: 28, status: 'active', image: null, sold: 89, revenue: 22161, createdAt: '2026-02-01' },
  { id: 'p8', name: 'Apple Watch Ultra 2', seller: 'Tech Haven', category: 'Accessories', price: 799, stock: 10, status: 'out_of_stock', image: null, sold: 34, revenue: 27166, createdAt: '2026-02-10' },
  { id: 'p9', name: 'Ray-Ban Classic Aviator', seller: 'Tech Haven', category: 'Accessories', price: 159, stock: 18, status: 'active', image: null, sold: 67, revenue: 10653, createdAt: '2026-02-15' },
  { id: 'p10', name: 'Dyson V15 Detect Vacuum', seller: 'Home Essentials', category: 'Home', price: 749, stock: 5, status: 'active', image: null, sold: 23, revenue: 17227, createdAt: '2026-03-01' },
  { id: 'p11', name: 'Nespresso Vertuo Next', seller: 'Home Essentials', category: 'Home', price: 199, stock: 12, status: 'active', image: null, sold: 41, revenue: 8159, createdAt: '2026-03-05' },
  { id: 'p12', name: 'Premium Yoga Mat', seller: 'Sports Zone', category: 'Sports', price: 35, stock: 60, status: 'active', image: null, sold: 156, revenue: 5460, createdAt: '2026-03-10' },
];

export const DUMMY_ADMIN_ORDERS: AdminOrder[] = [
  { id: 'aord_001', date: '2026-07-28', time: '10:30 AM', customerName: 'John Smith', customerEmail: 'john@example.com', items: [{ name: 'iPhone 16 Pro', quantity: 1, price: 999 }], total: 999, status: 'Delivered', paymentMethod: 'Credit Card', shippingAddress: '123 Main St, New York, NY', seller: 'Tech Haven' },
  { id: 'aord_002', date: '2026-07-27', time: '2:15 PM', customerName: 'Sarah Johnson', customerEmail: 'sarah@example.com', items: [{ name: 'Nike Air Max 90', quantity: 2, price: 130 }], total: 260, status: 'Shipped', paymentMethod: 'PayPal', shippingAddress: '456 Oak Ave, Los Angeles, CA', seller: 'Fashion Forward' },
  { id: 'aord_003', date: '2026-07-27', time: '11:00 AM', customerName: 'Mike Chen', customerEmail: 'mike@example.com', items: [{ name: 'MacBook Air M3', quantity: 1, price: 1199 }, { name: 'AirPods Pro 2nd Gen', quantity: 1, price: 249 }], total: 1448, status: 'Processing', paymentMethod: 'Debit Card', shippingAddress: '789 Pine Rd, Chicago, IL', seller: 'Tech Haven' },
  { id: 'aord_004', date: '2026-07-26', time: '3:45 PM', customerName: 'Emily Davis', customerEmail: 'emily@example.com', items: [{ name: "Levi's 501 Original Jeans", quantity: 1, price: 69 }, { name: 'Adidas Originals Hoodie', quantity: 1, price: 85 }], total: 154, status: 'Confirmed', paymentMethod: 'Apple Pay', shippingAddress: '321 Elm St, Houston, TX', seller: 'Fashion Forward' },
  { id: 'aord_005', date: '2026-07-25', time: '9:20 AM', customerName: 'Alex Wilson', customerEmail: 'alex@example.com', items: [{ name: 'Samsung Galaxy S24 Ultra', quantity: 1, price: 849 }], total: 849, status: 'Order Placed', paymentMethod: 'Credit Card', shippingAddress: '654 Maple Dr, Seattle, WA', seller: 'Tech Haven' },
  { id: 'aord_006', date: '2026-07-25', time: '4:10 PM', customerName: 'Lisa Brown', customerEmail: 'lisa@example.com', items: [{ name: 'Ray-Ban Classic Aviator', quantity: 2, price: 159 }], total: 318, status: 'Packed', paymentMethod: 'Visa', shippingAddress: '987 Cedar Ln, Denver, CO', seller: 'Tech Haven' },
  { id: 'aord_007', date: '2026-07-24', time: '12:00 PM', customerName: 'Tom Harris', customerEmail: 'tom@example.com', items: [{ name: 'Premium Yoga Mat', quantity: 1, price: 35 }], total: 35, status: 'Cancelled', paymentMethod: 'Google Pay', shippingAddress: '147 Birch Rd, Miami, FL', seller: 'Sports Zone' },
  { id: 'aord_008', date: '2026-07-24', time: '8:30 AM', customerName: 'Anna Lee', customerEmail: 'anna@example.com', items: [{ name: 'Dyson V15 Detect Vacuum', quantity: 1, price: 749 }], total: 749, status: 'Out for Delivery', paymentMethod: 'Mastercard', shippingAddress: '258 Walnut St, Portland, OR', seller: 'Home Essentials' },
  { id: 'aord_009', date: '2026-07-23', time: '6:00 PM', customerName: 'David Kim', customerEmail: 'david@example.com', items: [{ name: 'Apple Watch Ultra 2', quantity: 1, price: 799 }], total: 799, status: 'Delivered', paymentMethod: 'Amex', shippingAddress: '369 Spruce Ave, Austin, TX', seller: 'Tech Haven' },
  { id: 'aord_010', date: '2026-07-23', time: '10:15 AM', customerName: 'Rachel Green', customerEmail: 'rachel@example.com', items: [{ name: 'Nespresso Vertuo Next', quantity: 1, price: 199 }, { name: 'Premium Yoga Mat', quantity: 2, price: 35 }], total: 269, status: 'Shipped', paymentMethod: 'Visa', shippingAddress: '741 Aspen Dr, Boston, MA', seller: 'Sports Zone' },
];

export const DUMMY_CATEGORIES: AdminCategory[] = [
  { id: 'cat1', name: 'Electronics', slug: 'electronics', description: 'Electronic devices and accessories', productCount: 12, status: 'active', createdAt: '2025-01-01' },
  { id: 'cat2', name: 'Clothing', slug: 'clothing', description: 'Apparel and fashion items', productCount: 8, status: 'active', createdAt: '2025-01-01' },
  { id: 'cat3', name: 'Accessories', slug: 'accessories', description: 'Watches, bags, and fashion accessories', productCount: 15, status: 'active', createdAt: '2025-01-01' },
  { id: 'cat4', name: 'Home', slug: 'home', description: 'Home appliances and decor', productCount: 6, status: 'active', createdAt: '2025-01-01' },
  { id: 'cat5', name: 'Sports', slug: 'sports', description: 'Sports equipment and gear', productCount: 4, status: 'active', createdAt: '2025-01-01' },
  { id: 'cat6', name: 'Books', slug: 'books', description: 'Books and stationery', productCount: 0, status: 'inactive', createdAt: '2025-06-01' },
];

export const DUMMY_REFUNDS: AdminRefund[] = [
  { id: 'ref_001', orderId: 'aord_007', customerName: 'Tom Harris', reason: 'Product damaged during shipping', amount: 35, status: 'pending', createdAt: '2026-07-25' },
  { id: 'ref_002', orderId: 'aord_005', customerName: 'Alex Wilson', reason: 'Received wrong item', amount: 849, status: 'pending', createdAt: '2026-07-26' },
  { id: 'ref_003', orderId: 'aord_003', customerName: 'Mike Chen', reason: 'Changed my mind', amount: 1448, status: 'approved', createdAt: '2026-07-24', reviewedBy: 'Admin' },
  { id: 'ref_004', orderId: 'aord_009', customerName: 'David Kim', reason: 'Defective product', amount: 799, status: 'rejected', createdAt: '2026-07-22', reviewedBy: 'Admin' },
];

export const DUMMY_COUPONS: AdminCoupon[] = [
  { id: 'coup_001', code: 'WELCOME20', discountType: 'percentage', discountValue: 20, minPurchase: 50, maxDiscount: 100, usageLimit: 1000, usedCount: 345, startDate: '2026-06-01', endDate: '2026-12-31', status: 'active' },
  { id: 'coup_002', code: 'SUMMER15', discountType: 'percentage', discountValue: 15, minPurchase: 100, maxDiscount: 200, usageLimit: 500, usedCount: 500, startDate: '2026-06-01', endDate: '2026-08-31', status: 'expired' },
  { id: 'coup_003', code: 'FLAT10', discountType: 'fixed', discountValue: 10, minPurchase: 50, usageLimit: 2000, usedCount: 890, startDate: '2026-07-01', endDate: '2026-09-30', status: 'active' },
  { id: 'coup_004', code: 'VIP25', discountType: 'percentage', discountValue: 25, minPurchase: 200, maxDiscount: 500, usageLimit: 100, usedCount: 42, startDate: '2026-07-15', endDate: '2026-10-15', status: 'paused' },
];

export const DUMMY_DAILY_REVENUE: DailyRevenue[] = [
  { date: 'Jul 22', revenue: 2450, orders: 12 },
  { date: 'Jul 23', revenue: 3100, orders: 15 },
  { date: 'Jul 24', revenue: 1890, orders: 8 },
  { date: 'Jul 25', revenue: 4200, orders: 18 },
  { date: 'Jul 26', revenue: 2750, orders: 11 },
  { date: 'Jul 27', revenue: 5100, orders: 22 },
  { date: 'Jul 28', revenue: 3800, orders: 16 },
];

export const DUMMY_CATEGORY_REVENUE: CategoryRevenue[] = [
  { category: 'Electronics', revenue: 45234, orders: 52 },
  { category: 'Clothing', revenue: 18450, orders: 45 },
  { category: 'Accessories', revenue: 12560, orders: 38 },
  { category: 'Home', revenue: 8930, orders: 18 },
  { category: 'Sports', revenue: 5460, orders: 12 },
];
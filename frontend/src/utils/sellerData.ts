export interface SellerOrder {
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
}

export interface SellerProduct {
  id: string;
  name: string;
  price: number;
  stock: number;
  category: string;
  rating: number;
  image: any;
  sold: number;
  revenue: number;
}

export interface SellerCustomer {
  id: string;
  name: string;
  email: string;
  phone: string;
  totalOrders: number;
  totalSpent: number;
  lastOrderDate: string;
  joinDate: string;
}

export interface SellerEarning {
  id: string;
  date: string;
  orderId: string;
  amount: number;
  status: 'pending' | 'paid' | 'withdrawn';
}

export const DUMMY_PRODUCTS: SellerProduct[] = [
  {
    id: 'sp1', name: 'iPhone 16 Pro', price: 999, stock: 16,
    category: 'Electronics', rating: 4.8, sold: 124, revenue: 123876,
    image: require('../../assets/images/iphone-16-pro.png'),
  },
  {
    id: 'sp2', name: 'Samsung Galaxy S24 Ultra', price: 849, stock: 22,
    category: 'Electronics', rating: 4.7, sold: 98, revenue: 83152,
    image: require('../../assets/images/samsung-galaxy-s24-ultra.png'),
  },
  {
    id: 'sp3', name: 'MacBook Air M3', price: 1199, stock: 8,
    category: 'Electronics', rating: 4.9, sold: 56, revenue: 67144,
    image: require('../../assets/images/macbook-air-m3.png'),
  },
  {
    id: 'sp4', name: 'Nike Air Max 90', price: 130, stock: 40,
    category: 'Clothing', rating: 4.5, sold: 210, revenue: 27300,
    image: require('../../assets/images/nike-air-max-90.png'),
  },
  {
    id: 'sp5', name: "Levi's 501 Original Jeans", price: 69, stock: 50,
    category: 'Clothing', rating: 4.4, sold: 180, revenue: 12420,
    image: require('../../assets/images/levis-501-original-jeans.png'),
  },
  {
    id: 'sp6', name: 'Adidas Originals Hoodie', price: 85, stock: 42,
    category: 'Clothing', rating: 4.3, sold: 145, revenue: 12325,
    image: require('../../assets/images/adidas-originals-hoodie.png'),
  },
  {
    id: 'sp7', name: 'AirPods Pro 2nd Gen', price: 249, stock: 28,
    category: 'Accessories', rating: 4.7, sold: 89, revenue: 22161,
    image: require('../../assets/images/airpods-pro-2nd-generation.png'),
  },
  {
    id: 'sp8', name: 'Apple Watch Ultra 2', price: 799, stock: 10,
    category: 'Accessories', rating: 4.8, sold: 34, revenue: 27166,
    image: require('../../assets/images/apple-watch-ultra-2.png'),
  },
  {
    id: 'sp9', name: 'Ray-Ban Classic Aviator', price: 159, stock: 18,
    category: 'Accessories', rating: 4.6, sold: 67, revenue: 10653,
    image: require('../../assets/images/ray-ban-classic-aviator-rb3025.png'),
  },
  {
    id: 'sp10', name: 'Dyson V15 Detect Vacuum', price: 749, stock: 5,
    category: 'Home', rating: 4.6, sold: 23, revenue: 17227,
    image: require('../../assets/images/dyson-v15-detect.png'),
  },
  {
    id: 'sp11', name: 'Nespresso Vertuo Next', price: 199, stock: 12,
    category: 'Home', rating: 4.3, sold: 41, revenue: 8159,
    image: require('../../assets/images/nespresso-vertuo-next.png'),
  },
  {
    id: 'sp12', name: 'Premium Yoga Mat', price: 35, stock: 60,
    category: 'Sports', rating: 4.2, sold: 156, revenue: 5460,
    image: require('../../assets/images/premium-yoga-mat.png'),
  },
];

export const DUMMY_ORDERS: SellerOrder[] = [
  {
    id: 'ord_001', date: '2026-07-28', time: '10:30 AM',
    customerName: 'John Smith', customerEmail: 'john@example.com',
    items: [{ name: 'iPhone 16 Pro', quantity: 1, price: 999 }],
    total: 999, status: 'Delivered', paymentMethod: 'Credit Card',
    shippingAddress: '123 Main St, New York, NY',
  },
  {
    id: 'ord_002', date: '2026-07-27', time: '2:15 PM',
    customerName: 'Sarah Johnson', customerEmail: 'sarah@example.com',
    items: [{ name: 'Nike Air Max 90', quantity: 2, price: 130 }],
    total: 260, status: 'Shipped', paymentMethod: 'PayPal',
    shippingAddress: '456 Oak Ave, Los Angeles, CA',
  },
  {
    id: 'ord_003', date: '2026-07-27', time: '11:00 AM',
    customerName: 'Mike Chen', customerEmail: 'mike@example.com',
    items: [{ name: 'MacBook Air M3', quantity: 1, price: 1199 }, { name: 'AirPods Pro 2nd Gen', quantity: 1, price: 249 }],
    total: 1448, status: 'Processing', paymentMethod: 'Debit Card',
    shippingAddress: '789 Pine Rd, Chicago, IL',
  },
  {
    id: 'ord_004', date: '2026-07-26', time: '3:45 PM',
    customerName: 'Emily Davis', customerEmail: 'emily@example.com',
    items: [{ name: "Levi's 501 Original Jeans", quantity: 1, price: 69 }, { name: 'Adidas Originals Hoodie', quantity: 1, price: 85 }],
    total: 154, status: 'Confirmed', paymentMethod: 'Apple Pay',
    shippingAddress: '321 Elm St, Houston, TX',
  },
  {
    id: 'ord_005', date: '2026-07-25', time: '9:20 AM',
    customerName: 'Alex Wilson', customerEmail: 'alex@example.com',
    items: [{ name: 'Samsung Galaxy S24 Ultra', quantity: 1, price: 849 }],
    total: 849, status: 'Order Placed', paymentMethod: 'Credit Card',
    shippingAddress: '654 Maple Dr, Seattle, WA',
  },
  {
    id: 'ord_006', date: '2026-07-25', time: '4:10 PM',
    customerName: 'Lisa Brown', customerEmail: 'lisa@example.com',
    items: [{ name: 'Ray-Ban Classic Aviator', quantity: 2, price: 159 }],
    total: 318, status: 'Packed', paymentMethod: 'Visa',
    shippingAddress: '987 Cedar Ln, Denver, CO',
  },
  {
    id: 'ord_007', date: '2026-07-24', time: '12:00 PM',
    customerName: 'Tom Harris', customerEmail: 'tom@example.com',
    items: [{ name: 'Premium Yoga Mat', quantity: 1, price: 35 }],
    total: 35, status: 'Cancelled', paymentMethod: 'Google Pay',
    shippingAddress: '147 Birch Rd, Miami, FL',
  },
  {
    id: 'ord_008', date: '2026-07-24', time: '8:30 AM',
    customerName: 'Anna Lee', customerEmail: 'anna@example.com',
    items: [{ name: 'Dyson V15 Detect Vacuum', quantity: 1, price: 749 }],
    total: 749, status: 'Out for Delivery', paymentMethod: 'Mastercard',
    shippingAddress: '258 Walnut St, Portland, OR',
  },
  {
    id: 'ord_009', date: '2026-07-23', time: '6:00 PM',
    customerName: 'David Kim', customerEmail: 'david@example.com',
    items: [{ name: 'Apple Watch Ultra 2', quantity: 1, price: 799 }],
    total: 799, status: 'Delivered', paymentMethod: 'Amex',
    shippingAddress: '369 Spruce Ave, Austin, TX',
  },
  {
    id: 'ord_010', date: '2026-07-23', time: '10:15 AM',
    customerName: 'Rachel Green', customerEmail: 'rachel@example.com',
    items: [{ name: 'Nespresso Vertuo Next', quantity: 1, price: 199 }, { name: 'Premium Yoga Mat', quantity: 2, price: 35 }],
    total: 269, status: 'Shipped', paymentMethod: 'Visa',
    shippingAddress: '741 Aspen Dr, Boston, MA',
  },
];

export const DUMMY_CUSTOMERS: SellerCustomer[] = [
  {
    id: 'c1', name: 'John Smith', email: 'john@example.com', phone: '+1 234-567-8901',
    totalOrders: 5, totalSpent: 2450, lastOrderDate: '2026-07-28', joinDate: '2026-01-15',
  },
  {
    id: 'c2', name: 'Sarah Johnson', email: 'sarah@example.com', phone: '+1 345-678-9012',
    totalOrders: 3, totalSpent: 890, lastOrderDate: '2026-07-27', joinDate: '2026-02-20',
  },
  {
    id: 'c3', name: 'Mike Chen', email: 'mike@example.com', phone: '+1 456-789-0123',
    totalOrders: 7, totalSpent: 4560, lastOrderDate: '2026-07-27', joinDate: '2025-11-10',
  },
  {
    id: 'c4', name: 'Emily Davis', email: 'emily@example.com', phone: '+1 567-890-1234',
    totalOrders: 2, totalSpent: 340, lastOrderDate: '2026-07-26', joinDate: '2026-03-05',
  },
  {
    id: 'c5', name: 'Alex Wilson', email: 'alex@example.com', phone: '+1 678-901-2345',
    totalOrders: 1, totalSpent: 849, lastOrderDate: '2026-07-25', joinDate: '2026-05-18',
  },
  {
    id: 'c6', name: 'Lisa Brown', email: 'lisa@example.com', phone: '+1 789-012-3456',
    totalOrders: 4, totalSpent: 1560, lastOrderDate: '2026-07-25', joinDate: '2026-01-30',
  },
  {
    id: 'c7', name: 'Tom Harris', email: 'tom@example.com', phone: '+1 890-123-4567',
    totalOrders: 2, totalSpent: 75, lastOrderDate: '2026-07-24', joinDate: '2026-06-12',
  },
  {
    id: 'c8', name: 'Anna Lee', email: 'anna@example.com', phone: '+1 901-234-5678',
    totalOrders: 3, totalSpent: 2890, lastOrderDate: '2026-07-24', joinDate: '2025-09-22',
  },
];

export const DUMMY_EARNINGS: SellerEarning[] = [
  { id: 'e1', date: '2026-07-28', orderId: 'ord_001', amount: 999, status: 'paid' },
  { id: 'e2', date: '2026-07-27', orderId: 'ord_002', amount: 260, status: 'paid' },
  { id: 'e3', date: '2026-07-27', orderId: 'ord_003', amount: 1448, status: 'pending' },
  { id: 'e4', date: '2026-07-26', orderId: 'ord_004', amount: 154, status: 'paid' },
  { id: 'e5', date: '2026-07-25', orderId: 'ord_005', amount: 849, status: 'pending' },
  { id: 'e6', date: '2026-07-25', orderId: 'ord_006', amount: 318, status: 'paid' },
  { id: 'e7', date: '2026-07-24', orderId: 'ord_008', amount: 749, status: 'paid' },
  { id: 'e8', date: '2026-07-23', orderId: 'ord_009', amount: 799, status: 'paid' },
  { id: 'e9', date: '2026-07-23', orderId: 'ord_010', amount: 269, status: 'pending' },
  { id: 'e10', date: '2026-07-22', orderId: 'ord_007', amount: 35, status: 'paid' },
];

export const DUMMY_ANALYTICS = {
  totalRevenue: 18789,
  totalOrders: 156,
  totalCustomers: 89,
  totalProducts: 12,
  avgOrderValue: 120.5,
  monthlyRevenue: [
    { month: 'Jan', revenue: 1200 },
    { month: 'Feb', revenue: 1500 },
    { month: 'Mar', revenue: 1800 },
    { month: 'Apr', revenue: 2100 },
    { month: 'May', revenue: 2400 },
    { month: 'Jun', revenue: 2800 },
    { month: 'Jul', revenue: 3200 },
  ],
  topProducts: [
    { name: 'iPhone 16 Pro', sold: 45, revenue: 44955 },
    { name: 'Samsung Galaxy S24 Ultra', sold: 32, revenue: 27168 },
    { name: 'Nike Air Max 90', sold: 28, revenue: 3640 },
    { name: 'MacBook Air M3', sold: 19, revenue: 22781 },
    { name: 'AirPods Pro 2nd Gen', sold: 15, revenue: 3735 },
  ],
  orderStatusDistribution: {
    delivered: 65,
    shipped: 25,
    processing: 15,
    cancelled: 8,
  },
};
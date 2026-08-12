import { z } from 'zod';

const addressSchema = z.object({
  fullName: z.string().min(1, 'Full name is required').max(150),
  phone: z.string().min(1, 'Phone number is required').max(30),
  line1: z.string().min(1, 'Address line1 is required').max(255),
  line2: z.string().max(255).optional(),
  city: z.string().min(1, 'City is required').max(100),
  state: z.string().min(1, 'State is required').max(100),
  postalCode: z.string().min(1, 'Postal code is required').max(20),
  country: z.string().min(1, 'Country is required').max(100),
});

const orderItemSchema = z.object({
  productId: z.string().min(1, 'Product ID is required'),
  quantity: z.number().int().min(1, 'Quantity must be at least 1'),
  color: z.string().max(60).optional(),
});

export const createOrderSchema = z.object({
  items: z.array(orderItemSchema).min(1, 'At least one item is required'),
  shippingAddress: addressSchema,
  paymentMethod: z.string().min(1, 'Payment method is required').max(50),
  couponCode: z.string().max(30).optional(),
});

export const validateCouponSchema = z.object({
  code: z.string().min(1, 'Coupon code is required').max(30),
  subtotal: z.number().positive('A valid order subtotal is required'),
});

export const requestRefundSchema = z.object({
  category: z.enum([
    'damaged',
    'wrong_item',
    'not_as_described',
    'missing_parts',
    'quality',
    'late_delivery',
    'other',
  ]),
  reason: z.string().min(1).max(1000),
});

export const cancelOrderSchema = z.object({
  category: z.enum([
    'changed_mind',
    'found_better_price',
    'ordered_by_mistake',
    'shipping_too_slow',
    'other',
  ]),
  reason: z.string().min(1).max(1000),
});

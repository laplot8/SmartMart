import { z } from 'zod';

export const updateRefundRequestSchema = z.object({
  action: z.enum(['approve', 'reject']),
});

export const updateUserSchema = z.object({
  role: z.enum(['customer', 'seller', 'admin']).optional(),
  status: z.enum(['active', 'inactive', 'suspended']).optional(),
  firstName: z.string().min(1).max(100).trim().optional(),
  lastName: z.string().min(1).max(100).trim().optional(),
  phone: z.string().max(20).optional(),
});

export const replyToReportSchema = z.object({
  text: z.string().min(1, 'Reply text is required').max(1000),
});

export const suspendUserSchema = z.object({
  durationDays: z.number().int().positive().max(3650),
  reason: z.string().max(500).optional(),
});

export const suspendSellerDashboardSchema = z.object({
  reason: z.string().max(500).optional(),
  reportId: z.string().optional(),
});

export const sendChurnCouponOfferSchema = z
  .object({
    userIds: z.array(z.string()).min(1, 'Select at least one customer'),
    discountType: z.enum(['percentage', 'fixed']),
    discountValue: z.number().positive('Discount value must be greater than 0'),
    minPurchase: z.number().min(0).optional(),
    validDays: z.number().int().positive().max(365).optional(),
    message: z.string().max(300).optional(),
  })
  .refine((data) => data.discountType !== 'percentage' || data.discountValue <= 100, {
    message: 'A percentage discount cannot exceed 100',
    path: ['discountValue'],
  });

export const createCategorySchema = z.object({
  name: z.string().min(1, 'Name is required').max(100).trim(),
  slug: z.string().min(1, 'Slug is required').max(100).trim(),
  description: z.string().max(1000).optional().default(''),
  parentId: z.string().optional(),
  // multipart/form-data (this route now takes an image file) sends every
  // non-file field as a string, so these must coerce rather than assume a
  // real boolean/number.
  isActive: z.coerce.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().optional().default(0),
});

export const broadcastNotificationSchema = z.object({
  title: z.string().min(1, 'Title is required').max(100).trim(),
  body: z.string().min(1, 'Message is required').max(500).trim(),
  type: z.enum(['promotion', 'system']).optional().default('promotion'),
  audience: z.enum(['all', 'customer', 'seller']).optional().default('all'),
});

export const createCouponSchema = z.object({
  code: z
    .string()
    .min(1, 'Code is required')
    .max(50)
    .transform((c) => c.toUpperCase()),
  discountType: z.enum(['percentage', 'fixed']),
  discountValue: z.number().min(0, 'Discount value must be non-negative'),
  minPurchase: z.number().min(0).optional().default(0),
  maxDiscount: z.number().min(0).optional(),
  usageLimit: z.number().int().min(1).optional().default(1000),
  // How many times ONE customer may redeem this code — separate from
  // usageLimit, which caps total redemptions across everyone.
  perUserLimit: z.number().int().min(1).optional().default(1),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  status: z.enum(['active', 'expired', 'paused']).optional().default('active'),
  appliesTo: z.enum(['all', 'category', 'product']).optional().default('all'),
  targetId: z.string().optional(),
});

export const updateCouponSchema = z.object({
  discountType: z.enum(['percentage', 'fixed']).optional(),
  discountValue: z.number().min(0).optional(),
  minPurchase: z.number().min(0).optional(),
  maxDiscount: z.number().min(0).optional(),
  usageLimit: z.number().int().min(1).optional(),
  perUserLimit: z.number().int().min(1).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  status: z.enum(['active', 'expired', 'paused']).optional(),
});

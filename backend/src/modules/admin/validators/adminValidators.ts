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

export const createCategorySchema = z.object({
  name: z.string().min(1, 'Name is required').max(100).trim(),
  slug: z.string().min(1, 'Slug is required').max(100).trim(),
  description: z.string().max(1000).optional().default(''),
  image: z.string().optional(),
  parentId: z.string().optional(),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.number().int().optional().default(0),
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
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  status: z.enum(['active', 'inactive', 'expired']).optional().default('active'),
  appliesTo: z.enum(['all', 'category', 'product']).optional().default('all'),
  targetId: z.string().optional(),
});

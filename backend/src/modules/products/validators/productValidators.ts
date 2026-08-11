import { z } from 'zod';
import { PRODUCT_UNITS } from '../../../models/Product';

// Submitted as multipart/form-data (images ride alongside it), so every
// non-string field arrives as a string — coerce rather than reject.
export const createProductSchema = z.object({
  name: z.string().min(1, 'Name is required').max(200).trim(),
  description: z.string().min(1, 'Description is required').max(5000).trim(),
  brand: z.string().min(1, 'Brand/company name is required').max(100),
  category: z.string().min(1, 'Category is required'),
  costPrice: z.coerce.number().min(0, 'Cost price must be non-negative'),
  retailPrice: z.coerce.number().min(0, 'Retail price must be non-negative'),
  discountPercent: z.coerce
    .number()
    .min(0, 'Discount cannot be negative')
    .max(100, 'Discount cannot exceed 100%')
    .optional()
    .default(0),
  unit: z.enum(PRODUCT_UNITS).optional().default('pcs'),
  stock: z.coerce.number().int().min(0).optional().default(0),
  images: z.array(z.string()).optional().default([]),
  isFeatured: z.coerce.boolean().optional().default(false),
  tags: z.array(z.string()).optional().default([]),
  status: z.enum(['active', 'inactive', 'out_of_stock']).optional(),
});

export const updateProductSchema = z.object({
  name: z.string().min(1).max(200).trim().optional(),
  description: z.string().min(1, 'Description is required').max(5000).trim().optional(),
  brand: z.string().min(1, 'Brand/company name is required').max(100).optional(),
  category: z.string().min(1).optional(),
  costPrice: z.number().min(0, 'Cost price must be non-negative').optional(),
  retailPrice: z.number().min(0, 'Retail price must be non-negative').optional(),
  discountPercent: z
    .number()
    .min(0, 'Discount cannot be negative')
    .max(100, 'Discount cannot exceed 100%')
    .optional(),
  unit: z.enum(PRODUCT_UNITS).optional(),
  stock: z.number().int().min(0).optional(),
  images: z.array(z.string()).optional(),
  isFeatured: z.boolean().optional(),
  tags: z.array(z.string()).optional(),
  status: z.enum(['active', 'inactive', 'out_of_stock']).optional(),
});

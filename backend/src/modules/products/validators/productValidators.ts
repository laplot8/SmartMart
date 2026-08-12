import { z } from 'zod';
import { PRODUCT_UNITS } from '../../../models/Product';

// Colors are created name-only (+ optional price) here; each color's
// images are uploaded separately after the product exists, via
// POST /seller/products/:id/variants/:color/images — mirrors how the
// product's own extra images already work as a post-creation sub-resource.
const variantSchema = z.object({
  color: z.string().min(1).max(60).trim(),
  priceOverride: z.coerce.number().min(0).optional(),
  stock: z.coerce.number().int().min(0).optional(),
});

// Arrives as a JSON string when submitted alongside multipart/form-data
// (create), or as a real array in a JSON body (update) — accept both.
const variantsField = z.preprocess((val) => {
  if (typeof val === 'string') {
    if (!val.trim()) return undefined;
    try {
      return JSON.parse(val);
    } catch {
      return val;
    }
  }
  return val;
}, z.array(variantSchema).optional());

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
  tags: z.array(z.string()).optional().default([]),
  status: z.enum(['active', 'inactive', 'out_of_stock']).optional(),
  variants: variantsField,
  hasVariantPricing: z.coerce.boolean().optional().default(false),
  refundPeriodDays: z.coerce.number().int().min(1).max(365).optional().default(7),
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
  tags: z.array(z.string()).optional(),
  status: z.enum(['active', 'inactive', 'out_of_stock']).optional(),
  variants: variantsField,
  hasVariantPricing: z.boolean().optional(),
  refundPeriodDays: z.number().int().min(1).max(365).optional(),
});

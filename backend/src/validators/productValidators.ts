import { z } from 'zod';

export const createProductSchema = z.object({
  name: z.string().min(1, 'Name is required').max(200).trim(),
  description: z.string().max(5000).optional().default(''),
  brand: z.string().max(100).optional().default(''),
  category: z.string().min(1, 'Category is required'),
  price: z.number().min(0, 'Price must be non-negative'),
  compareAtPrice: z.number().min(0).optional(),
  stock: z.number().int().min(0).optional().default(0),
  images: z.array(z.string()).optional().default([]),
  isFeatured: z.boolean().optional().default(false),
  tags: z.array(z.string()).optional().default([]),
  status: z.enum(['active', 'inactive', 'out_of_stock']).optional(),
});

export const updateProductSchema = z.object({
  name: z.string().min(1).max(200).trim().optional(),
  description: z.string().max(5000).optional(),
  brand: z.string().max(100).optional(),
  category: z.string().min(1).optional(),
  price: z.number().min(0).optional(),
  compareAtPrice: z.number().min(0).optional(),
  stock: z.number().int().min(0).optional(),
  images: z.array(z.string()).optional(),
  isFeatured: z.boolean().optional(),
  tags: z.array(z.string()).optional(),
  status: z.enum(['active', 'inactive', 'out_of_stock']).optional(),
});

import { z } from 'zod';

export const updateOrderStatusSchema = z.object({
  status: z.enum(['placed', 'packed', 'shipped', 'delivered', 'cancelled']),
});

export const uploadProductImagesSchema = z.object({
  images: z.array(z.any()).min(1, 'At least one image is required').max(5, 'Maximum 5 images'),
});

export const replyToReportSchema = z.object({
  text: z.string().min(1, 'Reply text is required').max(1000),
});

export const shopProfileSchema = z.object({
  name: z.string().min(1, 'Shop name is required').max(150),
  description: z.string().max(1000).optional(),
  location: z.string().max(255).optional(),
  email: z.string().email('Invalid email format').or(z.literal('')).optional(),
  phone: z.string().max(30).optional(),
  website: z.string().max(255).optional(),
});

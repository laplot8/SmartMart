import { z } from 'zod';

export const updateOrderStatusSchema = z.object({
  status: z.enum(['placed', 'packed', 'shipped', 'delivered', 'cancelled']),
});

export const uploadProductImagesSchema = z.object({
  images: z.array(z.any()).min(1, 'At least one image is required').max(5, 'Maximum 5 images'),
});

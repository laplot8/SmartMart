import { z } from 'zod';

export const createReportSchema = z.object({
  productId: z.string().min(1, 'Product ID is required'),
  category: z.enum([
    'misleading_listing',
    'counterfeit',
    'abusive_content',
    'product_quality',
    'other',
  ]),
  reason: z.string().min(1, 'A reason is required').max(1000),
});

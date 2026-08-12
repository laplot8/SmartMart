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

const MAX_ANALYTICS_RANGE_DAYS = 730; // ~2 years, mirrors utils/analyticsService.MAX_CUSTOM_RANGE_DAYS

export const analyticsQuerySchema = z
  .object({
    period: z.enum(['week', 'month', 'year']).optional(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
  })
  .refine((data) => Boolean(data.startDate) === Boolean(data.endDate), {
    message: 'Both startDate and endDate are required for a custom date range',
    path: ['endDate'],
  })
  .refine(
    (data) =>
      !data.startDate || !data.endDate || new Date(data.endDate) > new Date(data.startDate),
    { message: 'endDate must be after startDate', path: ['endDate'] },
  )
  .refine(
    (data) => {
      if (!data.startDate || !data.endDate) return true;
      const rangeDays =
        (new Date(data.endDate).getTime() - new Date(data.startDate).getTime()) /
        (24 * 60 * 60 * 1000);
      return rangeDays <= MAX_ANALYTICS_RANGE_DAYS;
    },
    { message: `Date range cannot exceed ${MAX_ANALYTICS_RANGE_DAYS} days`, path: ['endDate'] },
  );

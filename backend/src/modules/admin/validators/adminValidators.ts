import { z } from 'zod';

export const updateRefundRequestSchema = z.object({
  action: z.enum(['approve', 'reject']),
});

// Deliberately just `status` — see adminService.updateAdminProduct for why
// this stays a narrow moderation toggle instead of a general product-update
// endpoint.
export const updateAdminProductSchema = z.object({
  status: z.enum(['active', 'inactive', 'out_of_stock']),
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
  // Root-stack screen name to open when the notification is tapped — kept
  // to a small allow-list (rather than accepting an arbitrary string) since
  // it drives real navigation on the client.
  navigateTo: z.enum(['Main', 'BestSellers', 'Wishlist']).optional(),
});

export const createCouponSchema = z
  .object({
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
  })
  .refine(
    (data) => !data.startDate || !data.endDate || new Date(data.endDate) > new Date(data.startDate),
    {
      message: 'End date must be after the start date',
      path: ['endDate'],
    },
  );

export const updateCouponSchema = z
  .object({
    discountType: z.enum(['percentage', 'fixed']).optional(),
    discountValue: z.number().min(0).optional(),
    minPurchase: z.number().min(0).optional(),
    maxDiscount: z.number().min(0).optional(),
    usageLimit: z.number().int().min(1).optional(),
    perUserLimit: z.number().int().min(1).optional(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    status: z.enum(['active', 'expired', 'paused']).optional(),
  })
  // Only checks when BOTH are present in this payload — a partial update
  // sending just one of the two can't be validated in isolation here; see
  // adminService.updateCoupon, which merges against the stored coupon to
  // catch that case.
  .refine(
    (data) => !data.startDate || !data.endDate || new Date(data.endDate) > new Date(data.startDate),
    {
      message: 'End date must be after the start date',
      path: ['endDate'],
    },
  );

import { Types } from 'mongoose';
import { Order } from '../models/Order';
import { AppError } from '../errors';

// Shared Mongoose-aggregation building blocks for the admin and seller
// analytics endpoints, which previously hand-rolled near-identical
// revenue-sum / trend-% / bucket-by-date logic independently. Every helper
// here takes a `Scope` — `{}` for admin (platform-wide) or
// `{ sellerId: new Types.ObjectId(id) }` for a seller — so the two callers
// differ only in what they pass in, not in the aggregation itself.
export type Scope = Record<string, unknown>;

export type BucketUnit = 'day' | 'month' | 'year';

export interface ResolvedPeriod {
  from: Date;
  // Exclusive upper bound. Undefined = open-ended, through "now".
  to?: Date;
  bucketUnit: BucketUnit;
  // Human label for the resulting trend chart, matching the selected period
  // filter 1:1 ("Weekly" for week, "Monthly" for month, "Yearly" for year,
  // "Custom Range" for a custom date range).
  label: string;
  isCustomRange: boolean;
}

export interface AnalyticsPeriodQuery {
  period?: string;
  startDate?: string;
  endDate?: string;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const MAX_CUSTOM_RANGE_DAYS = 730; // ~2 years

export const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

// Resolves the `period` / `startDate`+`endDate` query params shared by both
// GET /admin/analytics and GET /seller/analytics into a concrete [from, to)
// window plus a suggested trend-chart bucket granularity. Centralizes the
// validation (both dates required together, endDate > startDate, range
// capped at MAX_CUSTOM_RANGE_DAYS) so both endpoints enforce identical
// rules instead of drifting apart. The corresponding Zod validators
// (adminValidators/sellerValidators) do the same checks at the request
// boundary — this is the defense-in-depth backstop for any other caller.
export const resolveAnalyticsPeriod = (query: AnalyticsPeriodQuery): ResolvedPeriod => {
  const { period, startDate, endDate } = query;

  if (startDate || endDate) {
    if (!startDate || !endDate) {
      throw new AppError('Both startDate and endDate are required for a custom date range', 400);
    }
    const from = new Date(startDate);
    const to = new Date(endDate);
    if (isNaN(from.getTime()) || isNaN(to.getTime())) {
      throw new AppError('Invalid startDate or endDate', 400);
    }
    if (to <= from) {
      throw new AppError('endDate must be after startDate', 400);
    }
    const rangeDays = (to.getTime() - from.getTime()) / MS_PER_DAY;
    if (rangeDays > MAX_CUSTOM_RANGE_DAYS) {
      throw new AppError(`Date range cannot exceed ${MAX_CUSTOM_RANGE_DAYS} days`, 400);
    }
    return {
      from,
      to,
      bucketUnit: rangeDays <= 62 ? 'day' : 'month',
      label: 'Custom Range',
      isCustomRange: true,
    };
  }

  const now = new Date();
  if (period === 'week') {
    return {
      from: new Date(now.getTime() - 7 * MS_PER_DAY),
      bucketUnit: 'day',
      label: 'Weekly',
      isCustomRange: false,
    };
  }
  if (period === 'year') {
    return {
      from: new Date(now.getFullYear(), 0, 1),
      bucketUnit: 'month',
      label: 'Yearly',
      isCustomRange: false,
    };
  }
  // Default: month.
  return {
    from: new Date(now.getFullYear(), now.getMonth(), 1),
    bucketUnit: 'day',
    label: 'Monthly',
    isCustomRange: false,
  };
};

export const trendPct = (current: number, previous: number): number => {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
};

const dateMatch = (from?: Date, to?: Date): Record<string, unknown> | undefined => {
  if (!from && !to) return undefined;
  const m: Record<string, unknown> = {};
  if (from) m.$gte = from;
  if (to) m.$lt = to;
  return m;
};

// Revenue is only ever "real" once an order is delivered/received — a
// placed/packed/shipped order can still be cancelled before then. Every
// revenue-flavored aggregate below matches on this same status set.
const REVENUE_STATUSES = ['delivered', 'received'];

export const sumRevenueAndCount = async (
  scope: Scope,
  from?: Date,
  to?: Date,
): Promise<{ revenue: number; count: number }> => {
  const match: Record<string, unknown> = { ...scope, status: { $in: REVENUE_STATUSES } };
  const dm = dateMatch(from, to);
  if (dm) match.createdAt = dm;
  const result = await Order.aggregate([
    { $match: match },
    { $group: { _id: null, revenue: { $sum: '$total' }, count: { $sum: 1 } } },
  ]);
  return result[0]
    ? { revenue: result[0].revenue, count: result[0].count }
    : { revenue: 0, count: 0 };
};

export interface RevenueBucketRow {
  _id: { year: number; month?: number; day?: number };
  revenue: number;
  orders: number;
  firstDate: Date;
}

// A bucket's identity as a plain string, independent of whether it came back
// from the $group stage (Mongo's 1-12 `$month`) or was synthesized locally
// (JS's 0-11 `getMonth()`, hence the +1 below) — the one place both have to
// agree on what "the same calendar day/month/year" means.
const bucketKey = (id: { year: number; month?: number; day?: number }, unit: BucketUnit): string =>
  unit === 'day'
    ? `${id.year}-${id.month}-${id.day}`
    : unit === 'month'
      ? `${id.year}-${id.month}`
      : `${id.year}`;

const dateBucketKey = (d: Date, unit: BucketUnit): string =>
  bucketKey({ year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() }, unit);

// Every calendar day/month/year in [from, to) (to defaults to now, mirroring
// dateMatch's open-ended-through-now semantics) — the skeleton that real
// aggregation rows get merged onto so no bucket is ever silently missing.
const bucketSkeleton = (from: Date, to: Date | undefined, unit: BucketUnit): Date[] => {
  const end = to ?? new Date();
  const dates: Date[] = [];
  if (unit === 'day') {
    const cursor = new Date(from.getFullYear(), from.getMonth(), from.getDate());
    while (cursor.getTime() < end.getTime()) {
      dates.push(new Date(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }
  } else if (unit === 'month') {
    const cursor = new Date(from.getFullYear(), from.getMonth(), 1);
    while (cursor.getTime() < end.getTime()) {
      dates.push(new Date(cursor));
      cursor.setMonth(cursor.getMonth() + 1);
    }
  } else {
    const cursor = new Date(from.getFullYear(), 0, 1);
    while (cursor.getTime() < end.getTime()) {
      dates.push(new Date(cursor));
      cursor.setFullYear(cursor.getFullYear() + 1);
    }
  }
  return dates;
};

// Buckets realized revenue + order count by day/month/year within
// [from, to) — the shared engine behind both dashboards' revenue/orders
// trend charts. Zero-fills every bucket in range (not just the ones with an
// order): the $group stage below only ever returns buckets that actually
// had revenue, so a trend line built straight from it would silently skip
// empty days/months and draw a straight line between two non-adjacent
// points as if they were consecutive — badly misleading, and for day
// buckets spanning more than a week, ambiguous too (see bucketLabel).
export const getRevenueBuckets = async (
  scope: Scope,
  from: Date,
  to: Date | undefined,
  unit: BucketUnit,
): Promise<RevenueBucketRow[]> => {
  const match: Record<string, unknown> = {
    ...scope,
    status: { $in: REVENUE_STATUSES },
    createdAt: dateMatch(from, to),
  };
  const idExpr =
    unit === 'day'
      ? {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
          day: { $dayOfMonth: '$createdAt' },
        }
      : unit === 'month'
        ? { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } }
        : { year: { $year: '$createdAt' } };

  const rows: RevenueBucketRow[] = await Order.aggregate([
    { $match: match },
    {
      $group: {
        _id: idExpr,
        revenue: { $sum: '$total' },
        orders: { $sum: 1 },
        firstDate: { $min: '$createdAt' },
      },
    },
  ]);
  const rowsByKey = new Map(rows.map((r) => [bucketKey(r._id, unit), r]));

  return bucketSkeleton(from, to, unit).map((date) => {
    const existing = rowsByKey.get(dateBucketKey(date, unit));
    if (existing) return existing;
    return {
      _id:
        unit === 'day'
          ? { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() }
          : unit === 'month'
            ? { year: date.getFullYear(), month: date.getMonth() + 1 }
            : { year: date.getFullYear() },
      revenue: 0,
      orders: 0,
      firstDate: date,
    };
  });
};

// Formats a getRevenueBuckets() row into a chart-axis label matching its
// bucketUnit. Day buckets include the date (not just a weekday name) — a
// "day" period can span well over a week (a full month, or up to 62 days
// for a custom range), and weekday names on their own repeat every 7 days,
// so two different Saturdays would otherwise render as identical, ambiguous
// "Sat" labels.
export const bucketLabel = (row: RevenueBucketRow, unit: BucketUnit): string => {
  if (unit === 'day') {
    const d = new Date(row.firstDate);
    return `${d.getDate()} ${MONTH_LABELS[d.getMonth()]}`;
  }
  if (unit === 'month') return MONTH_LABELS[(row._id.month ?? 1) - 1];
  return String(row._id.year);
};

// Count of orders per Order.status within [from, to) — ALL statuses (not
// just the revenue-realized ones), since this is meant to show the full
// fulfillment-pipeline breakdown.
export const getOrderStatusDistribution = async (scope: Scope, from?: Date, to?: Date) => {
  const match: Record<string, unknown> = { ...scope };
  const dm = dateMatch(from, to);
  if (dm) match.createdAt = dm;
  return Order.aggregate([{ $match: match }, { $group: { _id: '$status', count: { $sum: 1 } } }]);
};

// Realized revenue + order count grouped by product category, within
// [from, to). Scoping by seller naturally restricts this to categories
// that seller actually sells in (a category never appears unless one of
// their orders contains a product in it).
export const getCategoryPerformance = async (scope: Scope, from?: Date, to?: Date) => {
  const match: Record<string, unknown> = { ...scope, status: { $in: REVENUE_STATUSES } };
  const dm = dateMatch(from, to);
  if (dm) match.createdAt = dm;
  return Order.aggregate([
    { $match: match },
    { $unwind: '$items' },
    {
      $lookup: {
        from: 'products',
        localField: 'items.productId',
        foreignField: '_id',
        as: 'product',
      },
    },
    { $unwind: { path: '$product', preserveNullAndEmptyArrays: true } },
    {
      $group: {
        _id: { $ifNull: ['$product.category', 'Other'] },
        revenue: { $sum: '$items.total' },
        orderIds: { $addToSet: '$_id' },
      },
    },
    { $project: { _id: 1, revenue: 1, orderCount: { $size: '$orderIds' } } },
    { $sort: { revenue: -1 } },
  ]);
};

export interface ProductPerformanceRow {
  _id: Types.ObjectId;
  name: string;
  sold: number;
  revenue: number;
}

// Best/worst performing products by revenue (and units sold), within
// [from, to). `limit` applies to each end — callers get both the top N and
// bottom N back in one pass rather than running this twice with the sort
// direction flipped.
export const getTopBottomProducts = async (
  scope: Scope,
  from: Date | undefined,
  to: Date | undefined,
  limit: number,
): Promise<{ top: ProductPerformanceRow[]; bottom: ProductPerformanceRow[] }> => {
  const match: Record<string, unknown> = { ...scope, status: { $in: REVENUE_STATUSES } };
  const dm = dateMatch(from, to);
  if (dm) match.createdAt = dm;

  const grouped: ProductPerformanceRow[] = await Order.aggregate([
    { $match: match },
    { $unwind: '$items' },
    {
      $group: {
        _id: '$items.productId',
        name: { $first: '$items.name' },
        sold: { $sum: '$items.quantity' },
        revenue: { $sum: '$items.total' },
      },
    },
    { $sort: { revenue: -1 } },
  ]);

  const top = grouped.slice(0, limit);
  // Worst-first (ascending revenue). `grouped` is already sorted best-first
  // (descending), so the tail slice needs reversing; the `top` overlap
  // filter guards the case where there are fewer than 2*limit products.
  const bottom = grouped
    .slice(-limit)
    .reverse()
    .filter((p) => !top.includes(p));

  return { top, bottom };
};

// A refund is only "granted" (money actually reversed) once it reaches
// `approved` — see adminService.updateRefundRequest, which sets
// paymentStatus='refunded' and reverses the sale at that point.
// 'processed' is reserved for a possible future payout-settlement step but
// isn't set anywhere yet; included here so this stays correct once it is.
const REFUND_GRANTED_STATUSES = ['approved', 'processed'];

export interface RefundAnalytics {
  refundRate: number;
  refundedCount: number;
  totalOrders: number;
  byCategory: { category: string; count: number }[];
}

// Refund rate (granted refunds / total orders) + a breakdown by
// refundCategory, within [from, to). The category breakdown counts every
// order that ever had a refund *requested* (any refundStatus other than
// 'none'), not just granted ones — that captures why customers are asking,
// which is useful independent of the outcome.
export const getRefundAnalytics = async (
  scope: Scope,
  from?: Date,
  to?: Date,
): Promise<RefundAnalytics> => {
  const baseMatch: Record<string, unknown> = { ...scope };
  const dm = dateMatch(from, to);
  if (dm) baseMatch.createdAt = dm;

  const [totalOrders, refundedCount, byCategoryRaw] = await Promise.all([
    Order.countDocuments(baseMatch),
    Order.countDocuments({ ...baseMatch, refundStatus: { $in: REFUND_GRANTED_STATUSES } }),
    Order.aggregate([
      { $match: { ...baseMatch, refundStatus: { $ne: 'none' } } },
      { $group: { _id: { $ifNull: ['$refundCategory', 'other'] }, count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
  ]);

  return {
    refundRate: totalOrders > 0 ? Math.round((refundedCount / totalOrders) * 1000) / 10 : 0,
    refundedCount,
    totalOrders,
    byCategory: byCategoryRaw.map((c: { _id: string; count: number }) => ({
      category: c._id,
      count: c.count,
    })),
  };
};

export interface CustomerActivity {
  newCustomers: number;
  returningCustomers: number;
}

// New-vs-returning customer counts within [from, to) — platform-wide only
// (admin), since "returning" isn't a meaningful idea scoped to one seller's
// storefront. A customer is "new" if the window contains their very first
// order ever; "returning" if they ordered in the window but also had at
// least one order before it started.
export const getNewVsReturningCustomers = async (
  from: Date,
  to?: Date,
): Promise<CustomerActivity> => {
  const windowMatch: Record<string, unknown> = { createdAt: dateMatch(from, to) };

  const customerIdsInWindow: Types.ObjectId[] = await Order.distinct('userId', windowMatch);
  if (customerIdsInWindow.length === 0) return { newCustomers: 0, returningCustomers: 0 };

  const priorCustomerIds: Types.ObjectId[] = await Order.distinct('userId', {
    userId: { $in: customerIdsInWindow },
    createdAt: { $lt: from },
  });
  const priorSet = new Set(priorCustomerIds.map((id) => String(id)));
  const returningCustomers = customerIdsInWindow.filter((id) => priorSet.has(String(id))).length;
  return { newCustomers: customerIdsInWindow.length - returningCustomers, returningCustomers };
};

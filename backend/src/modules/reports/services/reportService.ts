import { Types } from 'mongoose';
import { AppError } from '../../../errors';
import * as reportRepository from '../repositories/reportRepository';
import * as productRepository from '../../products/repositories/productRepository';
import { findPurchasedProduct } from '../../orders/repositories/orderRepository';
import { ReportCategory, PURCHASE_REQUIRED_CATEGORIES } from '../../../models/Report';
import {
  notifySellerNewReport,
  notifyAdminReportThreshold,
  notifyAdminConsiderSuspension,
} from '../../../services/notificationService';

// Mirrors the Admin Reports UI's own thresholds
// (AdminReportCategoryScreen.tsx) — kept in sync so the "seller crossed a
// threshold" notification admin receives lines up with when the
// warning/suspend-consideration actions actually become available in that
// screen's modal.
const ADMIN_NOTICE_THRESHOLD = 20;
const SUSPEND_CONSIDERATION_THRESHOLD = 50;

const VALID_CATEGORIES: ReportCategory[] = [
  'misleading_listing',
  'counterfeit',
  'abusive_content',
  'product_quality',
  'other',
];

export const createReport = async (
  userId: string,
  body: { productId: string; category: string; reason: string },
) => {
  const { productId, category, reason } = body;
  if (!productId || !reason?.trim()) {
    throw new AppError('Product and a reason are required', 400);
  }
  if (!VALID_CATEGORIES.includes(category as ReportCategory)) {
    throw new AppError('A valid report category is required', 400);
  }

  const product = await productRepository.findProductById(productId);
  if (!product) throw new AppError('Product not found', 404);

  // Only "Product Quality" is about something you can only judge after
  // actually receiving the item — every other category (misleading photos,
  // counterfeit, abusive content, other) is judgable from the listing
  // itself, so anyone can file those without having bought anything.
  if (PURCHASE_REQUIRED_CATEGORIES.includes(category as ReportCategory)) {
    const purchased = await findPurchasedProduct(userId, productId);
    if (!purchased) {
      throw new AppError('You can only report the quality of products you have purchased', 403);
    }
  }

  const report = await reportRepository.createReport({
    reporterId: new Types.ObjectId(userId),
    productId: new Types.ObjectId(productId),
    sellerId: product.sellerId,
    category: category as ReportCategory,
    reason: reason.trim(),
    status: 'open',
    messages: [{ from: 'customer', text: reason.trim(), createdAt: new Date() }],
  });

  await notifySellerNewReport(report, { name: product.name });

  const openCount = await reportRepository.countOpenReportsForSeller(product.sellerId);
  if (openCount === ADMIN_NOTICE_THRESHOLD) {
    await notifyAdminReportThreshold(product.sellerId.toString(), openCount);
  } else if (openCount === SUSPEND_CONSIDERATION_THRESHOLD) {
    await notifyAdminConsiderSuspension(product.sellerId.toString(), openCount);
  }

  return { report };
};

export const getMyReports = async (userId: string, query: { page?: string; limit?: string }) => {
  const { page = '1', limit = '20' } = query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  // Counts are fetched for the reporter's *entire* history (not the current
  // page) so the My Reports stats bar always shows the true totals, even
  // while the list is still being paginated in.
  const [reports, total, openCount, resolvedCount] = await Promise.all([
    reportRepository.findReportsByReporter(userId, skip, limitNum),
    reportRepository.countReportsByReporter(userId),
    reportRepository.countReportsByStatus(userId, 'open'),
    reportRepository.countReportsByStatus(userId, 'resolved'),
  ]);

  return {
    reports,
    stats: { total, open: openCount, resolved: resolvedCount },
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
};

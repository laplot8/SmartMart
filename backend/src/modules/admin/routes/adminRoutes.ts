import { Router } from 'express';
import { authenticate, authorize } from '../../../permissions';
import { validate } from '../../../middlewares/validate';
import { strictLimiter } from '../../../middlewares/rateLimiter';
import upload from '../../../config/multer';
import {
  createCategorySchema,
  createCouponSchema,
  updateCouponSchema,
  broadcastNotificationSchema,
  updateRefundRequestSchema,
  updateUserSchema,
  updateAdminProductSchema,
  suspendUserSchema,
  suspendSellerDashboardSchema,
  sendChurnCouponOfferSchema,
  replyToReportSchema,
  analyticsQuerySchema,
} from '../validators/adminValidators';
import {
  getUsers,
  getUserById,
  getUserInterests,
  getUserHonorScoreHistory,
  updateUser,
  deleteUser,
  suspendUser,
  liftUserSuspension,
  getChurnedCustomers,
  sendChurnCouponOffer,
  getPendingDeletions,
  recoverPendingDeletion,
  getSellers,
  updateSeller,
  deleteSeller,
  suspendSellerDashboard,
  liftSellerDashboardSuspension,
  getAdminProducts,
  updateAdminProduct,
  deleteAdminProduct,
  getAdminOrders,
  getCancelledOrders,
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  getBanners,
  createBanner,
  deleteBanner,
  sendBroadcastNotification,
  getRefundRequests,
  updateRefundRequest,
  getDashboard,
  getAnalytics,
  getWithdrawalRequests,
  updateWithdrawalRequest,
  getReports,
  replyToReportAsAdmin,
  resolveReport,
  rejectReport,
  getReportCategorySummary,
  sendSellerStrike,
  getSellerApplications,
  approveSellerApplication,
  rejectSellerApplication,
} from '../controllers/adminController';

const router = Router();

router.use(authenticate, authorize('admin'), strictLimiter);

router.get('/users', getUsers);
router.get('/users-interests', getUserInterests);
router.get('/pending-deletions', getPendingDeletions);
router.post('/pending-deletions/:id/recover', recoverPendingDeletion);
router.get('/users/:id', getUserById);
router.get('/users/:id/honor-score', getUserHonorScoreHistory);
router.put('/users/:id', validate(updateUserSchema), updateUser);
router.delete('/users/:id', deleteUser);
router.post('/users/:id/suspend', validate(suspendUserSchema), suspendUser);
router.post('/users/:id/lift-suspension', liftUserSuspension);

router.get('/customer-churn', getChurnedCustomers);
router.post(
  '/customer-churn/send-offer',
  validate(sendChurnCouponOfferSchema),
  sendChurnCouponOffer,
);

router.get('/sellers', getSellers);
router.put('/sellers/:id', updateSeller);
router.delete('/sellers/:id', deleteSeller);
router.post(
  '/sellers/:id/suspend-dashboard',
  validate(suspendSellerDashboardSchema),
  suspendSellerDashboard,
);
router.post('/sellers/:id/lift-dashboard-suspension', liftSellerDashboardSuspension);

router.get('/seller-applications', getSellerApplications);
router.post('/seller-applications/:id/approve', approveSellerApplication);
router.post('/seller-applications/:id/reject', rejectSellerApplication);

router.get('/products', getAdminProducts);
router.put('/products/:id', validate(updateAdminProductSchema), updateAdminProduct);
router.delete('/products/:id', deleteAdminProduct);

// Admin can view every order but never edit it — order fulfillment status
// belongs to the seller who's actually packing/shipping it; admin's only
// order-level actions are the separate refund-approval flow below.
router.get('/orders', getAdminOrders);
router.get('/orders/cancelled', getCancelledOrders);

router.get('/categories', getCategories);
router.post('/categories', upload.single('image'), validate(createCategorySchema), createCategory);
router.put('/categories/:id', upload.single('image'), updateCategory);
router.delete('/categories/:id', deleteCategory);

router.get('/coupons', getCoupons);
router.post('/coupons', validate(createCouponSchema), createCoupon);
router.put('/coupons/:id', validate(updateCouponSchema), updateCoupon);
router.delete('/coupons/:id', deleteCoupon);

router.get('/banners', getBanners);
router.post('/banners', upload.single('image'), createBanner);
router.delete('/banners/:id', deleteBanner);

router.post(
  '/notifications/broadcast',
  validate(broadcastNotificationSchema),
  sendBroadcastNotification,
);

router.get('/refund-requests', getRefundRequests);
router.put('/refund-requests/:id', validate(updateRefundRequestSchema), updateRefundRequest);

router.get('/dashboard', getDashboard);
router.get('/analytics', validate(analyticsQuerySchema, 'query'), getAnalytics);

router.get('/withdrawals', getWithdrawalRequests);
router.put('/withdrawals/:id', updateWithdrawalRequest);

router.get('/reports', getReports);
router.get('/reports/category-summary', getReportCategorySummary);
router.post('/reports/:id/reply', validate(replyToReportSchema), replyToReportAsAdmin);
router.put('/reports/:id/resolve', resolveReport);
router.put('/reports/:id/reject', rejectReport);
router.post('/reports/seller/:sellerId/strike', sendSellerStrike);

export default router;

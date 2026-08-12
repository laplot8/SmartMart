import { Router } from 'express';
import { authenticate, authorize } from '../../../permissions';
import upload from '../../../config/multer';
import { validate } from '../../../middlewares/validate';
import {
  createProductSchema,
  updateProductSchema,
} from '../../products/validators/productValidators';
import {
  updateOrderStatusSchema,
  shopProfileSchema,
  replyToReportSchema,
  analyticsQuerySchema,
} from '../validators/sellerValidators';
import {
  getMyProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  getSellerOrders,
  getSellerOrderById,
  updateOrderStatus,
  getSellerEarnings,
  uploadProductImages,
  addVariantImages,
  getStatus,
  getDashboard,
  getAnalytics,
  getCustomers,
  getShopProfile,
  updateShopProfile,
  removeProductImage,
  createWithdrawal,
  getMyWithdrawals,
  getMyReports,
  replyToReport,
  getShopDeletionEligibility,
} from '../controllers/sellerController';

const router = Router();

router.use(authenticate, authorize('seller'));

router.get('/status', getStatus);
router.get('/shop-deletion-eligibility', getShopDeletionEligibility);

// No blanket dashboard-lock gate here — a locked/deletion-pending seller
// still needs orders/withdrawals/dashboard reachable to wind down their
// business. Product create/edit is blocked at the service layer instead
// (assertNotSuspended, called from createProduct/updateProduct/
// uploadProductImages/removeProductImage in sellerService.ts).

router.get('/products', getMyProducts);
router.post('/products', upload.array('images', 5), validate(createProductSchema), createProduct);
router.put('/products/:id', validate(updateProductSchema), updateProduct);
router.delete('/products/:id', deleteProduct);

router.get('/orders', getSellerOrders);
router.get('/orders/:id', getSellerOrderById);
router.put('/orders/:id/status', validate(updateOrderStatusSchema), updateOrderStatus);

router.get('/earnings', getSellerEarnings);

router.post('/withdrawals', createWithdrawal);
router.get('/withdrawals', getMyWithdrawals);

router.get('/dashboard', getDashboard);
router.get('/analytics', validate(analyticsQuerySchema, 'query'), getAnalytics);
router.get('/customers', getCustomers);

router.get('/profile', getShopProfile);
router.put('/profile', validate(shopProfileSchema), updateShopProfile);

router.post('/products/:id/images', upload.array('images', 5), uploadProductImages);
router.delete('/products/:id/images', removeProductImage);
router.post('/products/:id/variants/:color/images', upload.array('images', 5), addVariantImages);

router.get('/reports', getMyReports);
router.post('/reports/:id/reply', validate(replyToReportSchema), replyToReport);

export default router;

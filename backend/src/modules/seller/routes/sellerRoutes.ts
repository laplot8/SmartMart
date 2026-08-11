import { Router } from 'express';
import { authenticate, authorize } from '../../../permissions';
import { assertSellerDashboardActive } from '../../../middlewares/assertSellerDashboardActive';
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
} from '../controllers/sellerController';

const router = Router();

router.use(authenticate, authorize('seller'));

// Left reachable even while sellerSuspension.active — everything below the
// gate is not, so the app can still load enough to show a "locked" screen.
router.get('/status', getStatus);

router.use(assertSellerDashboardActive);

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
router.get('/analytics', getAnalytics);
router.get('/customers', getCustomers);

router.get('/profile', getShopProfile);
router.put('/profile', validate(shopProfileSchema), updateShopProfile);

router.post('/products/:id/images', upload.array('images', 5), uploadProductImages);
router.delete('/products/:id/images', removeProductImage);

router.get('/reports', getMyReports);
router.post('/reports/:id/reply', validate(replyToReportSchema), replyToReport);

export default router;

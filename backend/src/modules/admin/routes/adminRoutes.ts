import { Router } from 'express';
import { authenticate, authorize } from '../../../permissions';
import { validate } from '../../../middlewares/validate';
import { strictLimiter } from '../../../middlewares/rateLimiter';
import {
  createCategorySchema,
  createCouponSchema,
  updateRefundRequestSchema,
  updateUserSchema,
} from '../validators/adminValidators';
import {
  getUsers,
  getUserById,
  updateUser,
  deleteUser,
  getSellers,
  updateSeller,
  deleteSeller,
  getAdminProducts,
  updateAdminProduct,
  deleteAdminProduct,
  getAdminOrders,
  updateAdminOrder,
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  getRefundRequests,
  updateRefundRequest,
} from '../controllers/adminController';

const router = Router();

router.use(authenticate, authorize('admin'), strictLimiter);

router.get('/users', getUsers);
router.get('/users/:id', getUserById);
router.put('/users/:id', validate(updateUserSchema), updateUser);
router.delete('/users/:id', deleteUser);

router.get('/sellers', getSellers);
router.put('/sellers/:id', updateSeller);
router.delete('/sellers/:id', deleteSeller);

router.get('/products', getAdminProducts);
router.put('/products/:id', updateAdminProduct);
router.delete('/products/:id', deleteAdminProduct);

router.get('/orders', getAdminOrders);
router.put('/orders/:id', updateAdminOrder);

router.get('/categories', getCategories);
router.post('/categories', validate(createCategorySchema), createCategory);
router.put('/categories/:id', updateCategory);
router.delete('/categories/:id', deleteCategory);

router.get('/coupons', getCoupons);
router.post('/coupons', validate(createCouponSchema), createCoupon);
router.put('/coupons/:id', updateCoupon);
router.delete('/coupons/:id', deleteCoupon);

router.get('/refund-requests', getRefundRequests);
router.put('/refund-requests/:id', validate(updateRefundRequestSchema), updateRefundRequest);

export default router;

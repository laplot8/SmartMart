import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate';
import { authorize } from '../middlewares/authorize';
import { validate } from '../middlewares/validate';
import { createProductSchema, updateProductSchema, updateOrderStatusSchema } from '../validators';
import {
  getMyProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  getSellerOrders,
  getSellerOrderById,
  updateOrderStatus,
  getSellerEarnings,
} from '../controllers/sellerController';

const router = Router();

router.use(authenticate, authorize('seller'));

router.get('/products', getMyProducts);
router.post('/products', validate(createProductSchema), createProduct);
router.put('/products/:id', validate(updateProductSchema), updateProduct);
router.delete('/products/:id', deleteProduct);

router.get('/orders', getSellerOrders);
router.get('/orders/:id', getSellerOrderById);
router.put('/orders/:id/status', validate(updateOrderStatusSchema), updateOrderStatus);

router.get('/earnings', getSellerEarnings);

export default router;

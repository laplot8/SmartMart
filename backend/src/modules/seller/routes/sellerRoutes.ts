import { Router } from 'express';
import { authenticate, authorize } from '../../../permissions';
import { validate } from '../../../middlewares/validate';
import {
  createProductSchema,
  updateProductSchema,
} from '../../products/validators/productValidators';
import { updateOrderStatusSchema } from '../validators/sellerValidators';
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

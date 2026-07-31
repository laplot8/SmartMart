import { Router } from 'express';
import { authenticate } from '../../../permissions';
import { validate } from '../../../middlewares/validate';
import { createOrderSchema, requestRefundSchema } from '../validators/orderValidators';
import {
  createOrder,
  getOrders,
  getOrderById,
  requestRefund,
  getOrderTracking,
} from '../controllers/orderController';

const router = Router();

router.use(authenticate);

router.post('/', validate(createOrderSchema), createOrder);
router.get('/', getOrders);
router.post('/:id/refund-request', validate(requestRefundSchema), requestRefund);
router.get('/:id/tracking', getOrderTracking);
router.get('/:id', getOrderById);

export default router;

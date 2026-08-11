import { Router } from 'express';
import { authenticate } from '../../../permissions';
import { validate } from '../../../middlewares/validate';
import {
  createOrderSchema,
  requestRefundSchema,
  cancelOrderSchema,
  validateCouponSchema,
} from '../validators/orderValidators';
import {
  createOrder,
  getOrders,
  getOrderById,
  requestRefund,
  getOrderTracking,
  cancelOrder,
  markOrderReceived,
  validateCoupon,
} from '../controllers/orderController';

const router = Router();

router.use(authenticate);

router.post('/', validate(createOrderSchema), createOrder);
router.get('/', getOrders);
router.post('/validate-coupon', validate(validateCouponSchema), validateCoupon);
router.post('/:id/refund-request', validate(requestRefundSchema), requestRefund);
router.get('/:id/tracking', getOrderTracking);
router.patch('/:id/cancel', validate(cancelOrderSchema), cancelOrder);
router.patch('/:id/receive', markOrderReceived);
router.get('/:id', getOrderById);

export default router;

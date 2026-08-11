import { Router } from 'express';
import { authenticate } from '../../../permissions';
import { validate } from '../../../middlewares/validate';
import {
  paymentMethodSchema,
  updatePaymentMethodSchema,
} from '../validators/paymentMethodValidators';
import {
  getPaymentMethods,
  addPaymentMethod,
  updatePaymentMethod,
  deletePaymentMethod,
  setDefaultPaymentMethod,
} from '../controllers/paymentMethodController';

const router = Router();

router.use(authenticate);

router.get('/', getPaymentMethods);
router.post('/', validate(paymentMethodSchema), addPaymentMethod);
router.put('/:id', validate(updatePaymentMethodSchema), updatePaymentMethod);
router.delete('/:id', deletePaymentMethod);
router.patch('/:id/default', setDefaultPaymentMethod);

export default router;

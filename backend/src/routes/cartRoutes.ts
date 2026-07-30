import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate';
import { validate } from '../middlewares/validate';
import { addToCartSchema, updateCartItemSchema } from '../validators';
import { getCart, addItem, updateItem, removeItem, clearCart } from '../controllers/cartController';

const router = Router();

router.use(authenticate);

router.get('/', getCart);
router.post('/', validate(addToCartSchema), addItem);
router.put('/:itemId', validate(updateCartItemSchema), updateItem);
router.delete('/:itemId', removeItem);
router.delete('/', clearCart);

export default router;

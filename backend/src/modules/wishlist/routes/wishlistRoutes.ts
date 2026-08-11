import { Router } from 'express';
import { authenticate } from '../../../permissions';
import { validate } from '../../../middlewares/validate';
import { addToWishlistSchema } from '../validators/wishlistValidators';
import {
  getWishlist,
  addToWishlist,
  removeFromWishlist,
} from '../controllers/wishlistController';

const router = Router();

router.use(authenticate);

router.get('/', getWishlist);
router.post('/', validate(addToWishlistSchema), addToWishlist);
router.delete('/:productId', removeFromWishlist);

export default router;

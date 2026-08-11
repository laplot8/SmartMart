import { Router } from 'express';
import { authenticate } from '../../../permissions';
import { validate } from '../../../middlewares/validate';
import { createReviewSchema } from '../validators/reviewValidators';
import {
  createReview,
  getProductReviews,
  getMyReviews,
} from '../controllers/reviewController';

const router = Router();

router.post('/', authenticate, validate(createReviewSchema), createReview);
router.get('/mine', authenticate, getMyReviews);
router.get('/product/:id', getProductReviews);

export default router;

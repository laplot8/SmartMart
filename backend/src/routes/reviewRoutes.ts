import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate';
import { validate } from '../middlewares/validate';
import { createReviewSchema } from '../validators';
import { createReview, getProductReviews } from '../controllers/reviewController';

const router = Router();

router.post('/', authenticate, validate(createReviewSchema), createReview);
router.get('/product/:id', getProductReviews);

export default router;

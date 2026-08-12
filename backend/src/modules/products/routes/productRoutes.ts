import { Router } from 'express';
import {
  getProducts,
  getProductById,
  getFeaturedProducts,
  getSuggestedProducts,
  trackSearch,
  getPopularSearches,
} from '../controllers/productController';
import { apiLimiter } from '../../../middlewares/rateLimiter';

const router = Router();

router.use(apiLimiter);

router.get('/', getProducts);
router.get('/featured', getFeaturedProducts);
router.get('/suggested', getSuggestedProducts);
router.post('/track-search', trackSearch);
router.get('/popular-searches', getPopularSearches);
router.get('/:id', getProductById);

export default router;

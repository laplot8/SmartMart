import { Router } from 'express';
import { getProducts, getProductById } from '../controllers/productController';
import { apiLimiter } from '../../../middlewares/rateLimiter';

const router = Router();

router.use(apiLimiter);

router.get('/', getProducts);
router.get('/:id', getProductById);

export default router;

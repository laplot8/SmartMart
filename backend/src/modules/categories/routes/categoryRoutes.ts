import { Router } from 'express';
import { getCategories } from '../controllers/categoryController';
import { apiLimiter } from '../../../middlewares/rateLimiter';

const router = Router();

router.use(apiLimiter);

router.get('/', getCategories);

export default router;

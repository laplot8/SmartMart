import { Router } from 'express';
import { getBanners } from '../controllers/bannerController';
import { apiLimiter } from '../../../middlewares/rateLimiter';

const router = Router();

router.use(apiLimiter);

router.get('/', getBanners);

export default router;

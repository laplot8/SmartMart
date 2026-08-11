import { Router } from 'express';
import { authenticate } from '../../../permissions';
import { validate } from '../../../middlewares/validate';
import { createReportSchema } from '../validators/reportValidators';
import { createReport, getMyReports } from '../controllers/reportController';

const router = Router();

router.post('/', authenticate, validate(createReportSchema), createReport);
router.get('/mine', authenticate, getMyReports);

export default router;

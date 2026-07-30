import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate';
import {
  getNotifications,
  markAsRead,
  markAllAsRead,
  registerDevice,
  unregisterDevice,
} from '../controllers/notificationController';

const router = Router();

router.use(authenticate);

router.get('/', getNotifications);
router.put('/read-all', markAllAsRead);
router.put('/:id/read', markAsRead);
router.post('/register-device', registerDevice);
router.post('/unregister-device', unregisterDevice);

export default router;

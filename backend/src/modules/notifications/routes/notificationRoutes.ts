import { Router } from 'express';
import { authenticate } from '../../../permissions';
import {
  getNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  deleteAllNotifications,
  registerDevice,
  unregisterDevice,
} from '../controllers/notificationController';

const router = Router();

router.use(authenticate);

router.get('/', getNotifications);
router.put('/read-all', markAllAsRead);
router.put('/:id/read', markAsRead);
router.delete('/', deleteAllNotifications);
router.delete('/:id', deleteNotification);
router.post('/register-device', registerDevice);
router.post('/unregister-device', unregisterDevice);

export default router;

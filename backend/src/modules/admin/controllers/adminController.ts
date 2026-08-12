import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../../../middlewares/authenticate';
import * as adminService from '../services/adminService';

export const getUsers = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.getUsers(req.query);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getUserById = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.getUserById(req.params.id);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getUserInterests = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.getUserInterests(req.query as any);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getUserHonorScoreHistory = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.getUserHonorScoreHistory(req.params.id);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getChurnedCustomers = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.getChurnedCustomers(req.query);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const sendChurnCouponOffer = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.sendChurnCouponOffer(req.body);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const updateUser = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.updateUser(req.params.id, req.body);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const deleteUser = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    await adminService.deleteUser(req.params.id);
    res.json({ success: true, message: 'User deleted' });
  } catch (error) {
    next(error);
  }
};

export const suspendUser = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.suspendUser(req.params.id, req.body);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const liftUserSuspension = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.liftUserSuspension(req.params.id);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const suspendSellerDashboard = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.suspendSellerDashboard(req.params.id, req.body);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const liftSellerDashboardSuspension = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.liftSellerDashboardSuspension(req.params.id);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getPendingDeletions = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.getPendingDeletions(req.query);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const recoverPendingDeletion = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.recoverPendingDeletion(req.params.id);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getSellers = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.getSellers(req.query);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const updateSeller = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.updateSeller(req.params.id, req.body);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const deleteSeller = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    await adminService.deleteSeller(req.params.id);
    res.json({ success: true, message: 'Seller deleted' });
  } catch (error) {
    next(error);
  }
};

export const getAdminProducts = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.getAdminProducts(req.query);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const updateAdminProduct = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.updateAdminProduct(req.params.id, req.body);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const deleteAdminProduct = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    await adminService.deleteAdminProduct(req.params.id);
    res.json({ success: true, message: 'Product deleted' });
  } catch (error) {
    next(error);
  }
};

export const getAdminOrders = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.getAdminOrders(req.query);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getCategories = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.getAdminCategories(req.query);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const createCategory = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const file = req.file as Express.Multer.File | undefined;
    if (!file) {
      res.status(400).json({ success: false, error: { message: 'Category image is required' } });
      return;
    }
    const result = await adminService.createCategory(req.body, file);
    res.status(201).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const updateCategory = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const file = req.file as Express.Multer.File | undefined;
    const result = await adminService.updateCategory(req.params.id, req.body, file);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const deleteCategory = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    await adminService.deleteCategory(req.params.id);
    res.json({ success: true, message: 'Category deleted' });
  } catch (error) {
    next(error);
  }
};

export const getCoupons = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.getCoupons(req.query);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const createCoupon = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.createCoupon(req.body);
    res.status(201).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const updateCoupon = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.updateCoupon(req.params.id, req.body);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const deleteCoupon = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    await adminService.deleteCoupon(req.params.id);
    res.json({ success: true, message: 'Coupon deleted' });
  } catch (error) {
    next(error);
  }
};

export const getBanners = async (
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.getBanners();
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const createBanner = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const file = req.file as Express.Multer.File | undefined;
    if (!file) {
      res.status(400).json({ success: false, error: { message: 'No image file provided' } });
      return;
    }
    const result = await adminService.createBanner(file);
    res.status(201).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const deleteBanner = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    await adminService.deleteBanner(req.params.id);
    res.json({ success: true, message: 'Banner deleted' });
  } catch (error) {
    next(error);
  }
};

export const sendBroadcastNotification = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const { title, body, type, audience, navigateTo } = req.body;
    await adminService.sendBroadcastNotification(title, body, type, audience, navigateTo);
    res.json({ success: true, message: 'Notification sent' });
  } catch (error) {
    next(error);
  }
};

export const getRefundRequests = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.getRefundRequests(req.query);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getCancelledOrders = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.getCancelledOrders(req.query);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const updateRefundRequest = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.updateRefundRequest(req.params.id, req.body);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getDashboard = async (
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.getDashboard();
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getAnalytics = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.getAnalytics(
      req.query as { period?: string; startDate?: string; endDate?: string },
    );
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getWithdrawalRequests = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.getWithdrawalRequests(req.query);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const updateWithdrawalRequest = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.updateWithdrawalRequest(req.params.id, req.body);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getReports = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.getReports(req.query);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const replyToReportAsAdmin = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.replyToReportAsAdmin(req.params.id, req.body.text);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const resolveReport = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.resolveReport(req.params.id);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const rejectReport = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.rejectReport(req.params.id, req.body?.reason);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getSellerApplications = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.getSellerApplications(req.query);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const approveSellerApplication = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.approveSellerApplication(req.params.id);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const rejectSellerApplication = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.rejectSellerApplication(req.params.id, req.body?.reason);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getReportCategorySummary = async (
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.getReportCategorySummary();
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const sendSellerStrike = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const result = await adminService.sendSellerStrike(req.params.sellerId);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

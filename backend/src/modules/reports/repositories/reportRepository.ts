import { FilterQuery, Types } from 'mongoose';
import { Report, IReport, ReportMessageFrom } from '../../../models/Report';

export const createReport = async (data: Partial<IReport>) => {
  return Report.create(data);
};

export const findReportById = async (id: string) => {
  return Report.findById(id).exec();
};

export const findReportsByReporter = async (reporterId: string, skip: number, limitNum: number) => {
  return Report.find({ reporterId })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum)
    .populate('productId', 'name slug images price status')
    .populate('sellerId', 'firstName lastName')
    .lean();
};

export const countReportsByReporter = async (reporterId: string): Promise<number> => {
  return Report.countDocuments({ reporterId });
};

export const countReportsByStatus = async (
  reporterId: string,
  status: 'open' | 'resolved',
): Promise<number> => {
  return Report.countDocuments({ reporterId, status });
};

export const countOpenReportsForSeller = async (
  sellerId: Types.ObjectId | string,
): Promise<number> => {
  return Report.countDocuments({ sellerId, status: 'open' });
};

export const addMessage = async (id: string, from: ReportMessageFrom, text: string) => {
  return Report.findByIdAndUpdate(
    id,
    { $push: { messages: { from, text, createdAt: new Date() } } },
    { new: true },
  ).exec();
};

export const updateStatus = async (id: string, status: 'open' | 'resolved') => {
  return Report.findByIdAndUpdate(id, { $set: { status } }, { new: true }).exec();
};

export const rejectReport = async (id: string, rejectionReason: string) => {
  return Report.findByIdAndUpdate(
    id,
    { $set: { status: 'rejected', rejectionReason } },
    { new: true },
  ).exec();
};

export const findReportsForSeller = async (
  filter: FilterQuery<IReport>,
  skip: number,
  limitNum: number,
) => {
  return Report.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum)
    .populate('productId', 'name slug')
    .populate('reporterId', 'firstName lastName')
    .lean();
};

export const countReportsForSeller = async (filter: FilterQuery<IReport>): Promise<number> => {
  return Report.countDocuments(filter);
};

export const findReportsForAdmin = async (
  filter: FilterQuery<IReport>,
  skip: number,
  limitNum: number,
) => {
  return Report.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum)
    .populate('productId', 'name slug')
    .populate('reporterId', 'firstName lastName')
    .populate('sellerId', 'firstName lastName email')
    .lean();
};

export const countReportsForAdmin = async (filter: FilterQuery<IReport>): Promise<number> => {
  return Report.countDocuments(filter);
};

export const findOpenReportsForSeller = async (sellerId: Types.ObjectId | string) => {
  return Report.find({ sellerId, status: 'open' }).populate('productId', 'name').lean();
};

// Open-report counts grouped by category, for the admin "sections" menu.
export const countOpenReportsByCategory = async (): Promise<
  Array<{ _id: string; count: number }>
> => {
  return Report.aggregate([
    { $match: { status: 'open' } },
    { $group: { _id: '$category', count: { $sum: 1 } } },
  ]);
};

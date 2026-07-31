import { Product } from '../../../models/Product';
import { Order } from '../../../models/Order';

export const findSellerProducts = async (
  filter: Record<string, any>,
  skip: number,
  limitNum: number,
): Promise<any[]> => {
  return Product.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean();
};

export const countSellerProducts = async (filter: Record<string, any>): Promise<number> => {
  return Product.countDocuments(filter);
};

export const findProductById = async (id: string): Promise<any> => {
  return Product.findById(id).exec();
};

export const createProduct = async (data: any): Promise<any> => {
  return Product.create(data);
};

export const saveProduct = async (product: any): Promise<any> => {
  return product.save();
};

export const deleteProduct = async (product: any): Promise<void> => {
  await product.deleteOne();
};

export const findOneProduct = async (filter: Record<string, any>): Promise<any> => {
  return Product.findOne(filter).exec();
};

export const findSellerOrders = async (
  filter: Record<string, any>,
  skip: number,
  limitNum: number,
): Promise<any[]> => {
  return Order.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum)
    .populate('userId', 'firstName lastName email')
    .lean();
};

export const countSellerOrders = async (filter: Record<string, any>): Promise<number> => {
  return Order.countDocuments(filter);
};

export const findOrderById = async (id: string): Promise<any> => {
  return Order.findById(id).populate('userId', 'firstName lastName email').lean();
};

export const findOrderByIdRaw = async (id: string): Promise<any> => {
  return Order.findById(id).exec();
};

export const findSellerEarningsOrders = async (filter: Record<string, any>): Promise<any[]> => {
  return Order.find(filter).sort({ createdAt: -1 }).lean();
};

export const addImageUrls = async (
  productId: string,
  imageUrls: string[],
): Promise<any> => {
  return Product.findByIdAndUpdate(
    productId,
    { $push: { images: { $each: imageUrls } } },
    { new: true },
  ).exec();
};

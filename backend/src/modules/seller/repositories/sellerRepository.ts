import { FilterQuery } from 'mongoose';
import { Product, IProduct } from '../../../models/Product';
import { Order, IOrder } from '../../../models/Order';

export const findSellerProducts = async (
  filter: FilterQuery<IProduct>,
  skip: number,
  limitNum: number,
) => {
  return Product.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean();
};

export const countSellerProducts = async (filter: FilterQuery<IProduct>): Promise<number> => {
  return Product.countDocuments(filter);
};

export const findProductById = async (id: string) => {
  return Product.findById(id).exec();
};

export const createProduct = async (data: Partial<IProduct>) => {
  return Product.create(data);
};

export const saveProduct = async (product: { save: () => Promise<unknown> }) => {
  return product.save();
};

export const deleteProduct = async (product: {
  deleteOne: () => Promise<unknown>;
}): Promise<void> => {
  await product.deleteOne();
};

export const findOneProduct = async (filter: FilterQuery<IProduct>) => {
  return Product.findOne(filter).exec();
};

export const findSellerOrders = async (
  filter: FilterQuery<IOrder>,
  skip: number,
  limitNum: number,
) => {
  return Order.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum)
    .populate('userId', 'firstName lastName email')
    .lean();
};

export const countSellerOrders = async (filter: FilterQuery<IOrder>): Promise<number> => {
  return Order.countDocuments(filter);
};

export const findOrderById = async (id: string) => {
  return Order.findById(id).populate('userId', 'firstName lastName email').lean();
};

export const findOrderByIdRaw = async (id: string) => {
  return Order.findById(id).exec();
};

export const findSellerEarningsOrders = async (filter: FilterQuery<IOrder>) => {
  return Order.find(filter).sort({ createdAt: -1 }).lean();
};

export const addImageUrls = async (productId: string, imageUrls: string[]) => {
  return Product.findByIdAndUpdate(
    productId,
    { $push: { images: { $each: imageUrls } } },
    { new: true },
  ).exec();
};

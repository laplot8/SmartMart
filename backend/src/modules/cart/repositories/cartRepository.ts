import { FilterQuery, Types } from 'mongoose';
import { Cart, ICart, ICartItem } from '../../../models/Cart';

export interface CreateCartInput {
  userId: Types.ObjectId;
  sellerId?: Types.ObjectId;
  items?: Array<Pick<ICartItem, 'productId' | 'quantity' | 'addedAt'>>;
}

export const findCartByUserId = async (userId: string) => {
  return Cart.findOne({ userId })
    .populate('items.productId', 'name price images stock status slug')
    .exec();
};

export const createCart = async (data: CreateCartInput) => {
  return Cart.create(data);
};

export const findOneCart = async (filter: FilterQuery<ICart>) => {
  return Cart.findOne(filter).exec();
};

export const saveCart = async (cart: { save: () => Promise<unknown> }) => {
  return cart.save();
};

export const populateCartItems = async (cart: {
  populate: (path: string, select: string) => Promise<unknown>;
}) => {
  return cart.populate('items.productId', 'name price images stock status slug');
};

export const clearCartItems = async (userId: string): Promise<void> => {
  await Cart.findOneAndUpdate({ userId }, { $set: { items: [] } }).exec();
};

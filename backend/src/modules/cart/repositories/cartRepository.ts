import { Cart } from '../../../models/Cart';

export const findCartByUserId = async (userId: string): Promise<any> => {
  return Cart.findOne({ userId }).populate(
    'items.productId',
    'name price images stock status slug',
  ).exec();
};

export const createCart = async (data: any): Promise<any> => {
  return Cart.create(data);
};

export const findOneCart = async (filter: Record<string, any>): Promise<any> => {
  return Cart.findOne(filter).exec();
};

export const saveCart = async (cart: any): Promise<any> => {
  return cart.save();
};

export const populateCartItems = async (cart: any): Promise<any> => {
  return cart.populate('items.productId', 'name price images stock status slug');
};

export const clearCartItems = async (userId: string): Promise<void> => {
  await Cart.findOneAndUpdate({ userId }, { $set: { items: [] } }).exec();
};

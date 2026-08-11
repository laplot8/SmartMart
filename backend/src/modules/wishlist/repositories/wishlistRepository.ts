import { User } from '../../../models/User';

export const findWishlist = async (userId: string) => {
  const user = await User.findById(userId)
    .select('wishlist')
    .populate(
      'wishlist',
      'name slug description price images stock status rating reviewCount brand category',
    )
    .lean();
  return user?.wishlist || [];
};

export const addToWishlist = async (userId: string, productId: string): Promise<void> => {
  await User.findByIdAndUpdate(userId, { $addToSet: { wishlist: productId } }).exec();
};

export const removeFromWishlist = async (userId: string, productId: string): Promise<void> => {
  await User.findByIdAndUpdate(userId, { $pull: { wishlist: productId } }).exec();
};

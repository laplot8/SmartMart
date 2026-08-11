import { User } from '../models/User';

export const bumpInterest = async (
  userId: string | null | undefined,
  category: string | null | undefined,
  weight: number,
): Promise<void> => {
  if (!userId || !category) return;
  await User.findByIdAndUpdate(userId, {
    $inc: { [`interests.${category}`]: weight },
  }).exec();
};

export const getTopInterestCategories = async (
  userId: string,
  limit = 3,
): Promise<string[]> => {
  const user = await User.findById(userId).select('interests').lean();
  const interests = (user?.interests || {}) as Record<string, number>;
  return Object.entries(interests)
    .filter(([, score]) => score > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([category]) => category);
};

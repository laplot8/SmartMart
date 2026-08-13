import * as categoryRepository from '../repositories/categoryRepository';
import { getTopInterestCategories } from '../../../utils/interests';

// Public endpoint — when a user is logged in, categories they've shown
// interest in (via views/wishlist/purchases, see utils/interests.ts) are
// sorted to the front. The list itself never shrinks or reshuffles
// randomly like Featured Products does; it just re-ranks as real interest
// signals accumulate, so it stays stable within a session.
export const getCategories = async (userId?: string | null) => {
  const categories = await categoryRepository.findActiveCategories();

  if (!userId) {
    return { categories };
  }

  const topInterests = await getTopInterestCategories(userId, categories.length);
  if (topInterests.length === 0) {
    return { categories };
  }

  const rank = new Map(topInterests.map((name, i) => [name, i]));
  const sorted = [...categories].sort((a, b) => {
    const rankA = rank.has(a.name) ? rank.get(a.name)! : Infinity;
    const rankB = rank.has(b.name) ? rank.get(b.name)! : Infinity;
    if (rankA !== rankB) return rankA - rankB;
    return a.sortOrder - b.sortOrder;
  });

  return { categories: sorted };
};

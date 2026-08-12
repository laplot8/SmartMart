import { AppError } from '../../../errors';
import { escapeRegex } from '../../../utils/escape';
import { bumpInterest, getTopInterestCategories } from '../../../utils/interests';
import * as productRepository from '../repositories/productRepository';
import type { ProductQueryDto } from '../dto/productDto';

export const getProducts = async (query: ProductQueryDto) => {
  const {
    page = '1',
    limit = '20',
    category,
    minPrice,
    maxPrice,
    search,
    sort,
    brand,
    minRating,
    inStock,
    featured,
    sellerId,
  } = query;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const filter: Record<string, unknown> = {
    status: 'active',
    isDeleted: { $ne: true },
    hiddenByAccountAction: { $ne: true },
    // Belt-and-suspenders alongside the status auto-transition (see
    // productRepository.incrementProductStats): out-of-stock items must
    // never surface in the public catalog, Featured, or Best Selling
    // (which is this same query sorted by totalSold) — filtered at the
    // query level, not left to the frontend to hide.
    stock: { $gt: 0 },
  };

  if (category) filter.category = category;
  if (brand) {
    const brands = brand.split(',').map((b) => b.trim());
    filter.brand = { $in: brands };
  }
  if (minPrice || maxPrice) {
    const priceFilter: { $gte?: number; $lte?: number } = {};
    if (minPrice) priceFilter.$gte = parseFloat(minPrice);
    if (maxPrice) priceFilter.$lte = parseFloat(maxPrice);
    filter.price = priceFilter;
  }
  if (search) {
    const safe = escapeRegex(search);
    filter.$or = [
      { name: { $regex: safe, $options: 'i' } },
      { brand: { $regex: safe, $options: 'i' } },
      { description: { $regex: safe, $options: 'i' } },
    ];
  }
  if (minRating) filter.rating = { $gte: parseFloat(minRating) };
  if (inStock === 'true') filter.stock = { $gt: 0 };
  if (featured === 'true') filter.isFeatured = true;
  if (sellerId) filter.sellerId = sellerId;

  let sortOption: Record<string, 1 | -1> = { createdAt: -1 };
  switch (sort) {
    case 'price_asc':
      sortOption = { price: 1 };
      break;
    case 'price_desc':
      sortOption = { price: -1 };
      break;
    case 'rating':
      sortOption = { rating: -1 };
      break;
    case 'name':
      sortOption = { name: 1 };
      break;
    case 'newest':
      sortOption = { createdAt: -1 };
      break;
    case 'best_selling':
      sortOption = { totalSold: -1 };
      break;
  }

  const [products, total] = await Promise.all([
    productRepository.findProducts(filter, sortOption, skip, limitNum),
    productRepository.countProducts(filter),
  ]);

  return {
    products,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  };
};

// Weighted lower than a purchase (3) or wishlist add (2) — a view is the
// weakest signal of genuine interest, but still worth a small nudge since
// it's by far the most common interaction.
const VIEW_INTEREST_WEIGHT = 0.5;

export const getProductById = async (id: string, userId?: string | null) => {
  const product = await productRepository.findProductById(id);
  if (!product) throw new AppError('Product not found', 404);
  if (userId) {
    bumpInterest(userId, product.category, VIEW_INTEREST_WEIGHT).catch((err) =>
      console.error('Failed to bump view interest:', err),
    );
  }
  return product;
};

export const getFeaturedProducts = async (userId: string | null, limit: number) => {
  const size = Math.min(50, Math.max(1, limit));
  const categories = userId ? await getTopInterestCategories(userId) : [];

  const baseFilter = {
    status: 'active',
    stock: { $gt: 0 },
    isDeleted: { $ne: true },
    hiddenByAccountAction: { $ne: true },
  };

  let picked = await productRepository.sampleProducts(
    categories.length > 0 ? { ...baseFilter, category: { $in: categories } } : baseFilter,
    size,
  );

  if (picked.length < size) {
    const excludeIds = picked.map((p) => p._id);
    const fill = await productRepository.sampleProducts(
      { ...baseFilter, _id: { $nin: excludeIds } },
      size - picked.length,
    );
    picked = [...picked, ...fill];
  }

  return { products: picked };
};

// Checkout "Suggested Products" — ranks complementary products by category
// overlap with the cart's contents, blended with the user's own interests
// when known, excluding anything already in the cart and anything
// out-of-stock. Deliberately simple (no "frequently bought together"
// co-occurrence mining, which would need a dedicated aggregation over order
// history) but grounded in real signals rather than random sampling.
export const getSuggestedProducts = async (
  userId: string | null,
  cartCategories: string[],
  excludeIds: string[],
  limit: number,
) => {
  const size = Math.min(20, Math.max(1, limit));
  const interestCategories = userId ? await getTopInterestCategories(userId, 5) : [];

  // Cart categories first (directly complementary to what's being bought),
  // then interest categories not already covered by the cart.
  const rankedCategories = [
    ...cartCategories,
    ...interestCategories.filter((c) => !cartCategories.includes(c)),
  ];

  const baseFilter: Record<string, unknown> = {
    status: 'active',
    stock: { $gt: 0 },
    isDeleted: { $ne: true },
    hiddenByAccountAction: { $ne: true },
    ...(excludeIds.length ? { _id: { $nin: excludeIds } } : {}),
  };

  let picked: Awaited<ReturnType<typeof productRepository.sampleProducts>> = [];
  if (rankedCategories.length > 0) {
    picked = await productRepository.sampleProducts(
      { ...baseFilter, category: { $in: rankedCategories } },
      size,
    );
  }

  if (picked.length < size) {
    const excludeMore = [...excludeIds, ...picked.map((p) => String(p._id))];
    const fill = await productRepository.sampleProducts(
      { ...baseFilter, _id: { $nin: excludeMore } },
      size - picked.length,
    );
    picked = [...picked, ...fill];
  }

  return { products: picked };
};

// How many chips the discovery screen displays, and how wide a rolling
// window "Popular Searches" looks back over — see getPopularSearches below.
const POPULAR_SEARCH_LIMIT = 8;
const POPULAR_SEARCH_WINDOW_DAYS = 7;

const utcDateString = (d: Date): string => d.toISOString().slice(0, 10);
const todayUtc = (): string => utcDateString(new Date());
const daysAgoUtc = (days: number): string => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return utcDateString(d);
};

export const trackSearch = async (userId: string | null, query: string): Promise<void> => {
  if (!query || !query.trim()) return;

  const safe = escapeRegex(query.trim());
  const matches = await productRepository.findProducts(
    {
      status: 'active',
      isDeleted: { $ne: true },
      hiddenByAccountAction: { $ne: true },
      $or: [
        { name: { $regex: safe, $options: 'i' } },
        { brand: { $regex: safe, $options: 'i' } },
        { category: { $regex: safe, $options: 'i' } },
      ],
    },
    { createdAt: -1 },
    0,
    5,
  );

  // "Popular Searches" only ever surfaces real products — a search term
  // counts toward it only for products it actually matches by NAME (not
  // just brand/category), so a made-up term with zero name matches can
  // never appear there no matter how often it's typed. This runs for every
  // search (guest or not), unlike the personalization signal below.
  const nameRegex = new RegExp(safe, 'i');
  const nameMatches = matches.filter((p) => nameRegex.test(p.name));
  if (nameMatches.length > 0) {
    const today = todayUtc();
    await Promise.all(
      nameMatches.map((p) =>
        productRepository.incrementProductSearchCount(
          (p._id as { toString(): string }).toString(),
          today,
        ),
      ),
    );
  }

  if (!userId) return;
  const categories = new Set(matches.map((p) => p.category));
  await Promise.all([...categories].map((category) => bumpInterest(userId, category, 1)));
};

// Ranks products by total search count summed over a rolling 7-day window
// (today back through 6 days ago) — no minimum threshold, so a product with
// even a single search fills an empty slot until all 8 are taken by
// higher-ranked ones. Every call recomputes the window fresh from "today",
// so it reranks live as new searches land and rolls forward a day at a time
// with no separate "yesterday" bookkeeping needed.
export const getPopularSearches = async (): Promise<{
  products: Array<{ _id: string; name: string }>;
}> => {
  const from = daysAgoUtc(POPULAR_SEARCH_WINDOW_DAYS - 1);
  const to = todayUtc();
  const stats = await productRepository.findTopProductSearchStatsInRange(
    from,
    to,
    POPULAR_SEARCH_LIMIT,
  );

  const orderedIds = stats.map((s) => s.productId);
  if (orderedIds.length === 0) return { products: [] };

  const products = await productRepository.findProductsByIds(orderedIds);
  const productMap = new Map(
    products.map((p) => [(p._id as { toString(): string }).toString(), p]),
  );

  const ordered = orderedIds
    .map((id) => productMap.get(id.toString()))
    .filter((p): p is NonNullable<typeof p> => !!p);

  return {
    products: ordered.map((p) => ({
      _id: (p._id as { toString(): string }).toString(),
      name: p.name,
    })),
  };
};

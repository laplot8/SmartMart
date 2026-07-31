import { AppError } from '../../../errors';
import { escapeRegex } from '../../../utils/escape';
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

  const filter: Record<string, unknown> = { status: 'active' };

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

export const getProductById = async (id: string) => {
  const product = await productRepository.findProductById(id);
  if (!product) throw new AppError('Product not found', 404);
  return product;
};

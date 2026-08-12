import { ImageSourcePropType } from 'react-native';
import { api } from '../../../services/api/httpClient';
import { ApiProductImage, toImageSources, toFirstImageSource } from '../../../utils/productImages';

export interface ApiProductVariant {
  color: string;
  priceOverride?: number;
  images: ApiProductImage[];
  stock?: number;
}

export interface ApiProduct {
  _id: string;
  name: string;
  slug: string;
  description: string;
  brand: string;
  category: string;
  retailPrice: number;
  discountPercent: number;
  price: number;
  unit: string;
  stock: number;
  images: ApiProductImage[];
  sellerId: string;
  sku: string;
  status: string;
  isFeatured: boolean;
  tags: string[];
  rating: number;
  reviewCount: number;
  totalSold: number;
  totalRevenue: number;
  variants?: ApiProductVariant[];
  hasVariantPricing?: boolean;
  refundPeriodDays?: number;
  createdAt: string;
  updatedAt: string;
}

export interface MappedProductVariant {
  color: string;
  priceOverride?: number;
  images: ImageSourcePropType[];
  stock?: number;
}

export interface MappedProduct {
  id: string;
  name: string;
  price: string;
  priceNum: number;
  retailPrice?: number;
  discountPercent?: number;
  unit?: string;
  image: ImageSourcePropType;
  images: ImageSourcePropType[];
  category: string;
  description: string;
  rating: number;
  reviewCount?: number;
  stock: number;
  brand: string;
  totalSold: number;
  variants?: MappedProductVariant[];
  hasVariantPricing?: boolean;
  refundPeriodDays?: number;
}

export const mapProduct = (p: ApiProduct): MappedProduct => ({
  id: p._id,
  name: p.name,
  price: `$${p.price.toFixed(0)}`,
  priceNum: p.price,
  retailPrice: p.retailPrice,
  discountPercent: p.discountPercent,
  unit: p.unit,
  image: toFirstImageSource(p.images),
  images: toImageSources(p.images),
  category: p.category,
  description: p.description,
  rating: p.rating,
  reviewCount: p.reviewCount ?? 0,
  stock: p.stock,
  brand: p.brand,
  totalSold: p.totalSold ?? 0,
  variants: p.variants?.map((v) => ({
    color: v.color,
    priceOverride: v.priceOverride,
    images: v.images.length ? toImageSources(v.images) : [],
    stock: v.stock,
  })),
  hasVariantPricing: p.hasVariantPricing,
  refundPeriodDays: p.refundPeriodDays,
});

export interface ProductsResponse {
  success: boolean;
  data: {
    products: ApiProduct[];
    pagination: { page: number; limit: number; total: number; pages: number };
  };
}

export interface FeaturedProductsResponse {
  success: boolean;
  data: {
    products: ApiProduct[];
  };
}

export interface ProductFilters {
  page?: number;
  limit?: number;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  search?: string;
  sort?: string;
  brand?: string;
  minRating?: number;
  inStock?: boolean;
  featured?: boolean;
}

export const productApi = {
  list: async (filters: ProductFilters = {}): Promise<ProductsResponse> => {
    const params: Record<string, string> = {};
    if (filters.page) params.page = String(filters.page);
    if (filters.limit) params.limit = String(filters.limit);
    if (filters.category) params.category = filters.category;
    if (filters.minPrice !== undefined) params.minPrice = String(filters.minPrice);
    if (filters.maxPrice !== undefined) params.maxPrice = String(filters.maxPrice);
    if (filters.search) params.search = filters.search;
    if (filters.sort) params.sort = filters.sort;
    if (filters.brand) params.brand = filters.brand;
    if (filters.minRating) params.minRating = String(filters.minRating);
    if (filters.inStock) params.inStock = 'true';
    if (filters.featured) params.featured = 'true';

    const response = await api.get<ProductsResponse>('/products', { params });
    return response.data;
  },

  getById: async (id: string): Promise<{ success: boolean; data: { product: ApiProduct } }> => {
    const response = await api.get(`/products/${id}`);
    return response.data;
  },

  featured: async (limit = 10): Promise<FeaturedProductsResponse> => {
    const response = await api.get<FeaturedProductsResponse>('/products/featured', {
      params: { limit },
    });
    return response.data;
  },

  suggested: async (params: {
    categories?: string[];
    excludeIds?: string[];
    limit?: number;
  }): Promise<FeaturedProductsResponse> => {
    const response = await api.get<FeaturedProductsResponse>('/products/suggested', {
      params: {
        categories: params.categories?.length ? params.categories.join(',') : undefined,
        excludeIds: params.excludeIds?.length ? params.excludeIds.join(',') : undefined,
        limit: params.limit,
      },
    });
    return response.data;
  },

  trackSearch: async (query: string): Promise<void> => {
    if (!query.trim()) return;
    try {
      await api.post('/products/track-search', { query });
    } catch {
      // best-effort; personalization signal, never block the user's search
    }
  },

  getPopularSearches: async (): Promise<{
    success: boolean;
    data: { products: { _id: string; name: string }[] };
  }> => {
    const response = await api.get('/products/popular-searches');
    return response.data;
  },
};
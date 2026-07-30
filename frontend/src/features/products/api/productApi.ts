import { ImageSourcePropType } from 'react-native';
import { api } from '../../../services/api/httpClient';

export interface ApiProduct {
  _id: string;
  name: string;
  slug: string;
  description: string;
  brand: string;
  category: string;
  price: number;
  compareAtPrice?: number;
  stock: number;
  images: string[];
  sellerId: string;
  sku: string;
  status: string;
  isFeatured: boolean;
  tags: string[];
  rating: number;
  reviewCount: number;
  totalSold: number;
  totalRevenue: number;
  createdAt: string;
  updatedAt: string;
}

export interface MappedProduct {
  id: string;
  name: string;
  price: string;
  priceNum: number;
  image: ImageSourcePropType;
  images: ImageSourcePropType[];
  category: string;
  description: string;
  rating: number;
  stock: number;
  brand: string;
}

const PLACEHOLDER = { uri: 'https://via.placeholder.com/400' };

export const mapProduct = (p: ApiProduct): MappedProduct => ({
  id: p._id,
  name: p.name,
  price: `$${p.price.toFixed(0)}`,
  priceNum: p.price,
  image: p.images?.[0] ? { uri: p.images[0] } : PLACEHOLDER,
  images: p.images?.length
    ? p.images.map((uri: string) => ({ uri }))
    : [PLACEHOLDER],
  category: p.category,
  description: p.description,
  rating: p.rating,
  stock: p.stock,
  brand: p.brand,
});

export interface ProductsResponse {
  success: boolean;
  data: {
    products: ApiProduct[];
    pagination: { page: number; limit: number; total: number; pages: number };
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
};
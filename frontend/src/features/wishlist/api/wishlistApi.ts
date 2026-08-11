import { ImageSourcePropType } from 'react-native';
import { api } from '../../../services/api/httpClient';
import { ApiProductImage, toImageSources, toFirstImageSource } from '../../../utils/productImages';

export interface ApiWishlistProduct {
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
  status: string;
  rating: number;
  reviewCount: number;
}

export interface MappedWishlistProduct {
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
}

export const mapWishlistProduct = (p: ApiWishlistProduct): MappedWishlistProduct => ({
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
});

export interface WishlistResponse {
  success: boolean;
  data: { products: ApiWishlistProduct[] };
}

export const wishlistApi = {
  list: async (): Promise<WishlistResponse> => {
    const response = await api.get<WishlistResponse>('/wishlist');
    return response.data;
  },

  add: async (productId: string): Promise<WishlistResponse> => {
    const response = await api.post<WishlistResponse>('/wishlist', { productId });
    return response.data;
  },

  remove: async (productId: string): Promise<WishlistResponse> => {
    const response = await api.delete<WishlistResponse>(`/wishlist/${productId}`);
    return response.data;
  },
};

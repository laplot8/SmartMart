export interface ProductQueryDto {
  page?: string;
  limit?: string;
  category?: string;
  minPrice?: string;
  maxPrice?: string;
  search?: string;
  sort?: string;
  brand?: string;
  minRating?: string;
  inStock?: string;
  featured?: string;
  sellerId?: string;
}

export interface ProductResponseDto {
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

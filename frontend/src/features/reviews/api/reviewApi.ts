import { api } from '../../../services/api/httpClient';

export interface ApiReview {
  _id: string;
  productId: string;
  userId: string | { _id: string; firstName: string; lastName: string; avatar?: string };
  rating: number;
  title?: string;
  comment: string;
  images: string[];
  status: string;
  helpfulCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewsResponse {
  success: boolean;
  data: {
    reviews: ApiReview[];
    pagination: { page: number; limit: number; total: number; pages: number };
  };
}

export const reviewApi = {
  getProductReviews: async (
    productId: string,
    page = 1,
    limit = 10,
  ): Promise<ReviewsResponse> => {
    const response = await api.get<ReviewsResponse>(`/reviews/product/${productId}`, {
      params: { page, limit },
    });
    return response.data;
  },

  create: async (data: {
    productId: string;
    rating: number;
    title?: string;
    comment: string;
    images?: string[];
  }): Promise<{ success: boolean; data: { review: ApiReview } }> => {
    const response = await api.post('/reviews', data);
    return response.data;
  },
};
import { api } from '../../../services/api/httpClient';

export interface ApiReviewProduct {
  _id: string;
  name: string;
  slug: string;
  images?: Array<{ url: string; publicId: string }>;
  price?: number;
  status?: string;
}

export interface ApiReview {
  _id: string;
  productId: string | ApiReviewProduct | null;
  userId: string | { firstName?: string; lastName?: string; avatar?: string };
  sellerId: string;
  orderId?: string;
  rating: number;
  title?: string;
  comment: string;
  images: string[];
  helpfulCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface MappedReview {
  id: string;
  userName: string;
  userAvatar?: string;
  rating: number;
  title?: string;
  comment: string;
  date: string;
  verified: boolean;
}

export interface ReviewsResponse {
  success: boolean;
  data: {
    reviews: ApiReview[];
    pagination: { page: number; limit: number; total: number; pages: number };
  };
}

export interface ReviewsStats {
  total: number;
}

export interface MyReviewsResponse {
  success: boolean;
  data: {
    reviews: ApiReview[];
    stats: ReviewsStats;
    pagination: { page: number; limit: number; total: number; pages: number };
  };
}

export interface CreateReviewInput {
  productId: string;
  rating: number;
  title?: string;
  comment: string;
}

export const mapReview = (r: ApiReview): MappedReview => {
  const user =
    typeof r.userId === 'string'
      ? { firstName: 'Customer', lastName: '' }
      : r.userId || { firstName: 'Customer', lastName: '' };

  const name = [user.firstName, user.lastName].filter(Boolean).join(' ').trim() || 'Customer';

  return {
    id: r._id,
    userName: name,
    userAvatar: user.avatar || undefined,
    rating: r.rating,
    title: r.title,
    comment: r.comment,
    date: r.createdAt ? new Date(r.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : '',
    verified: true,
  };
};

export const reviewApi = {
  list: async (productId: string, page = 1, limit = 20): Promise<ReviewsResponse> => {
    const response = await api.get<ReviewsResponse>('/reviews/product/' + productId, {
      params: { page, limit },
    });
    return response.data;
  },

  create: async (input: CreateReviewInput): Promise<{ success: boolean; data: { review: ApiReview } }> => {
    const response = await api.post<{ success: boolean; data: { review: ApiReview } }>('/reviews', input);
    return response.data;
  },

  mine: async (page = 1, limit = 20): Promise<MyReviewsResponse> => {
    const response = await api.get<MyReviewsResponse>('/reviews/mine', {
      params: { page, limit },
    });
    return response.data;
  },
};

export interface CreateReviewDto {
  productId: string;
  rating: number;
  title?: string;
  comment: string;
  images?: string[];
}

export interface ReviewResponseDto {
  _id: string;
  productId: string;
  userId: string;
  sellerId: string;
  orderId?: string;
  rating: number;
  title?: string;
  comment: string;
  images: string[];
  status: string;
  helpfulCount: number;
  createdAt: string;
  updatedAt: string;
}

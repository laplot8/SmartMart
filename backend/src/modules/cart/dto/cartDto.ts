export interface AddToCartDto {
  productId: string;
  quantity?: number;
}

export interface UpdateCartItemDto {
  quantity: number;
}

export interface CartResponseDto {
  _id: string;
  userId: string;
  sellerId?: string;
  items: Array<{
    _id: string;
    productId: string | Record<string, any>;
    quantity: number;
    addedAt: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

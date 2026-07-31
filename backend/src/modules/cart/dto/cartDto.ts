export interface AddToCartDto {
  productId: string;
  quantity?: number;
}

export interface UpdateCartItemDto {
  quantity: number;
}

export interface PopulatedCartProduct {
  _id: string;
  name: string;
  price: number;
  images: string[];
  stock: number;
  status: string;
  slug: string;
}

export interface CartResponseDto {
  _id: string;
  userId: string;
  sellerId?: string;
  items: Array<{
    _id: string;
    productId: string | PopulatedCartProduct;
    quantity: number;
    addedAt: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

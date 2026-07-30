export interface UpdateUserDto {
  role?: string;
  status?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
}

export interface CreateCategoryDto {
  name: string;
  slug: string;
  description?: string;
  image?: string;
  parentId?: string;
  isActive?: boolean;
  sortOrder?: number;
}

export interface CreateCouponDto {
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minPurchase?: number;
  maxDiscount?: number;
  usageLimit?: number;
  startDate?: string;
  endDate?: string;
  status?: string;
  appliesTo?: string;
  targetId?: string;
}

export interface UpdateRefundRequestDto {
  action: 'approve' | 'reject';
}

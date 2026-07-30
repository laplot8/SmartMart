export interface CategoryResponseDto {
  _id: string;
  name: string;
  slug: string;
  description: string;
  parentId?: string;
  productCount: number;
  isActive: boolean;
  sortOrder: number;
  image?: string;
  createdAt: string;
  updatedAt: string;
}

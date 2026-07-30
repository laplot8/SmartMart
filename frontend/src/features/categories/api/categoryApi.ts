import { api } from '../../../services/api/httpClient';

export interface ApiCategory {
  _id: string;
  name: string;
  slug: string;
  description: string;
  image?: string;
  productCount: number;
  isActive: boolean;
  sortOrder: number;
}

export interface CategoriesResponse {
  success: boolean;
  data: {
    categories: ApiCategory[];
  };
}

export const categoryApi = {
  list: async (): Promise<CategoriesResponse> => {
    const response = await api.get<CategoriesResponse>('/categories');
    return response.data;
  },
};
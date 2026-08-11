import { api } from '../../../services/api/httpClient';

export interface ApiBanner {
  _id: string;
  imageUrl: string;
  createdAt: string;
}

export const bannerApi = {
  list: async (): Promise<{ success: boolean; data: { banners: ApiBanner[] } }> => {
    const response = await api.get('/banners');
    return response.data;
  },
};

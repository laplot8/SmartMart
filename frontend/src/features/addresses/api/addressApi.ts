import { api } from '../../../services/api/httpClient';

export interface ApiAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}

export interface AddressInput {
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault?: boolean;
}

interface AddressesResponse {
  success: boolean;
  data: { addresses: ApiAddress[] };
}

export const addressApi = {
  list: async (): Promise<AddressesResponse> => {
    const response = await api.get<AddressesResponse>('/auth/addresses');
    return response.data;
  },

  add: async (input: AddressInput): Promise<AddressesResponse> => {
    const response = await api.post<AddressesResponse>('/auth/addresses', input);
    return response.data;
  },

  update: async (
    addressId: string,
    input: Partial<AddressInput>,
  ): Promise<AddressesResponse> => {
    const response = await api.put<AddressesResponse>(`/auth/addresses/${addressId}`, input);
    return response.data;
  },

  remove: async (addressId: string): Promise<AddressesResponse> => {
    const response = await api.delete<AddressesResponse>(`/auth/addresses/${addressId}`);
    return response.data;
  },

  setDefault: async (addressId: string): Promise<AddressesResponse> => {
    const response = await api.patch<AddressesResponse>(`/auth/addresses/${addressId}/default`);
    return response.data;
  },
};

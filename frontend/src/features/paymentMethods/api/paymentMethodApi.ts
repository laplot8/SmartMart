import { api } from '../../../services/api/httpClient';

export interface ApiPaymentMethod {
  _id: string;
  cardType: string;
  cardHolderName: string;
  lastFourDigits: string;
  expiryMonth: string;
  expiryYear: string;
  isDefault: boolean;
}

export interface PaymentMethodInput {
  cardType: string;
  cardHolderName: string;
  lastFourDigits: string;
  expiryMonth: string;
  expiryYear: string;
  isDefault?: boolean;
}

interface PaymentMethodsResponse {
  success: boolean;
  data: { paymentMethods: ApiPaymentMethod[] };
}

export const paymentMethodApi = {
  list: async (): Promise<PaymentMethodsResponse> => {
    const response = await api.get<PaymentMethodsResponse>('/payment-methods');
    return response.data;
  },

  add: async (input: PaymentMethodInput): Promise<PaymentMethodsResponse> => {
    const response = await api.post<PaymentMethodsResponse>('/payment-methods', input);
    return response.data;
  },

  update: async (
    id: string,
    input: Partial<PaymentMethodInput>,
  ): Promise<PaymentMethodsResponse> => {
    const response = await api.put<PaymentMethodsResponse>(`/payment-methods/${id}`, input);
    return response.data;
  },

  remove: async (id: string): Promise<PaymentMethodsResponse> => {
    const response = await api.delete<PaymentMethodsResponse>(`/payment-methods/${id}`);
    return response.data;
  },

  setDefault: async (id: string): Promise<PaymentMethodsResponse> => {
    const response = await api.patch<PaymentMethodsResponse>(`/payment-methods/${id}/default`);
    return response.data;
  },
};

import { ImageSourcePropType } from 'react-native';
import { api } from '../../../services/api/httpClient';

export interface ApiCartItem {
  _id: string;
  productId: {
    _id: string;
    name: string;
    price: number;
    images: string[];
    stock: number;
    status: string;
    slug: string;
  };
  quantity: number;
  addedAt: string;
}

export interface MappedCartProduct {
  id: string;
  name: string;
  price: string;
  priceNum: number;
  image: ImageSourcePropType;
  images: ImageSourcePropType[];
  stock: number;
  category: string;
  description: string;
  rating: number;
  brand: string;
}

export interface MappedCartItem {
  product: MappedCartProduct;
  quantity: number;
  _id: string;
}

const mapItem = (item: ApiCartItem): MappedCartItem => {
  const prod = item.productId;
  return {
    _id: item._id,
    product: {
      id: prod._id,
      name: prod.name,
      price: `$${prod.price.toFixed(0)}`,
      priceNum: prod.price,
      image: prod.images?.[0] ? { uri: prod.images[0] } : require('../../../../assets/images/placeholder.png'),
      images: prod.images?.length ? prod.images.map((uri: string) => ({ uri })) : [require('../../../../assets/images/placeholder.png')],
      stock: prod.stock,
      category: '',
      description: '',
      rating: 0,
      brand: '',
    },
    quantity: item.quantity,
  };
};

export const cartApi = {
  get: async (): Promise<{ success: boolean; data: { cart: { _id: string; items: ApiCartItem[] } } }> => {
    const response = await api.get('/cart');
    return response.data;
  },

  add: async (productId: string, quantity = 1): Promise<{ success: boolean; data: { cart: { _id: string; items: ApiCartItem[] } } }> => {
    const response = await api.post('/cart', { productId, quantity });
    return response.data;
  },

  update: async (itemId: string, quantity: number): Promise<{ success: boolean; data: { cart: { _id: string; items: ApiCartItem[] } } }> => {
    const response = await api.put(`/cart/${itemId}`, { quantity });
    return response.data;
  },

  remove: async (itemId: string): Promise<{ success: boolean; data: { cart: { _id: string; items: ApiCartItem[] } } }> => {
    const response = await api.delete(`/cart/${itemId}`);
    return response.data;
  },

  clear: async (): Promise<{ success: boolean; message: string }> => {
    const response = await api.delete('/cart');
    return response.data;
  },
};

export { mapItem as mapCartItem };
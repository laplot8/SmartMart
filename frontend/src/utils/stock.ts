import AsyncStorage from '@react-native-async-storage/async-storage';
import { products } from '../constants/Products';
import { logger } from './logger';

export const STOCK_KEY = '@product_stock';


export const restoreStockForOrder = async (
  items: { name: string; quantity: number }[],
): Promise<void> => {
  try {
    const stockJson = await AsyncStorage.getItem(STOCK_KEY);
    const stockOverrides = stockJson ? JSON.parse(stockJson) : {};

    for (const item of items) {
      const product = products.find(p => p.name === item.name);
      if (!product) continue;

      const current =
        stockOverrides[product.id] !== undefined
          ? stockOverrides[product.id]
          : product.stock;

      stockOverrides[product.id] = current + item.quantity;
    }

    await AsyncStorage.setItem(STOCK_KEY, JSON.stringify(stockOverrides));
  } catch (error) {
    logger.log('Error restoring stock', error);
  }
};

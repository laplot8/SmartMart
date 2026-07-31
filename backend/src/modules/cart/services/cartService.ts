import { Types } from 'mongoose';
import { AppError } from '../../../errors';
import * as cartRepository from '../repositories/cartRepository';
import * as productRepository from '../../products/repositories/productRepository';

export const getCart = async (userId: string) => {
  let cart = await cartRepository.findCartByUserId(userId);
  if (!cart) {
    cart = await cartRepository.createCart({ userId: new Types.ObjectId(userId), items: [] });
  }
  return { cart };
};

export const addItem = async (userId: string, body: { productId: string; quantity?: number }) => {
  const { productId, quantity = 1 } = body;

  if (!productId) {
    throw new AppError('Product ID is required', 400);
  }

  const product = await productRepository.findProductById(productId);
  if (!product) {
    throw new AppError('Product not found', 404);
  }

  if (product.status !== 'active') {
    throw new AppError('Product is not available', 400);
  }

  const qty = Math.max(1, Math.min(quantity, product.stock));

  let cart = await cartRepository.findOneCart({ userId });
  if (!cart) {
    cart = await cartRepository.createCart({
      userId: new Types.ObjectId(userId),
      items: [{ productId: new Types.ObjectId(productId), quantity: qty, addedAt: new Date() }],
      sellerId: product.sellerId,
    });
  } else {
    const cartItem = cart.items.find((item) => item.productId.toString() === productId);

    if (cartItem) {
      cartItem.quantity = Math.min(cartItem.quantity + qty, product.stock);
    } else {
      cart.items.push({
        productId: new Types.ObjectId(productId),
        quantity: qty,
        addedAt: new Date(),
      });
    }

    const firstProduct = await productRepository.findProductById(
      cart.items[0]?.productId.toString(),
    );
    if (firstProduct) {
      cart.sellerId = firstProduct.sellerId;
    }

    await cartRepository.saveCart(cart);
  }

  const populated = await cartRepository.populateCartItems(cart);
  return { cart: populated };
};

export const updateItem = async (userId: string, itemId: string, body: { quantity: number }) => {
  const { quantity } = body;

  if (!quantity || quantity < 1) {
    throw new AppError('Quantity must be at least 1', 400);
  }

  const cart = await cartRepository.findOneCart({ userId });
  if (!cart) {
    throw new AppError('Cart not found', 404);
  }

  const item = cart.items.id(itemId);
  if (!item) {
    throw new AppError('Item not found in cart', 404);
  }

  const product = await productRepository.findProductById(item.productId.toString());
  if (!product) {
    throw new AppError('Product not found', 404);
  }

  item.quantity = Math.min(quantity, product.stock);
  await cartRepository.saveCart(cart);

  const populated = await cartRepository.populateCartItems(cart);
  return { cart: populated };
};

export const removeItem = async (userId: string, itemId: string) => {
  const cart = await cartRepository.findOneCart({ userId });
  if (!cart) {
    throw new AppError('Cart not found', 404);
  }

  const item = cart.items.id(itemId);
  if (!item) {
    throw new AppError('Item not found in cart', 404);
  }

  item.deleteOne();
  await cartRepository.saveCart(cart);

  const populated = await cartRepository.populateCartItems(cart);
  return { cart: populated };
};

export const clearCart = async (userId: string) => {
  await cartRepository.clearCartItems(userId);
};

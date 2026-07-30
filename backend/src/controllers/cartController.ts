import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middlewares/authenticate';
import { Cart } from '../models/Cart';
import { Product } from '../models/Product';
import { AppError } from '../middlewares/errorHandler';

export const getCart = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);

    let cart = await Cart.findOne({ userId: req.user.userId }).populate(
      'items.productId',
      'name price images stock status slug',
    );

    if (!cart) {
      cart = await Cart.create({ userId: req.user.userId, items: [] });
    }

    res.json({ success: true, data: { cart } });
  } catch (error) {
    next(error);
  }
};

export const addItem = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);

    const { productId, quantity = 1 } = req.body;

    if (!productId) {
      throw new AppError('Product ID is required', 400);
    }

    const product = await Product.findById(productId);
    if (!product) {
      throw new AppError('Product not found', 404);
    }

    if (product.status !== 'active') {
      throw new AppError('Product is not available', 400);
    }

    const qty = Math.max(1, Math.min(quantity, product.stock));

    let cart = await Cart.findOne({ userId: req.user.userId });
    if (!cart) {
      cart = await Cart.create({
        userId: req.user.userId,
        items: [{ productId, quantity: qty }],
        sellerId: product.sellerId,
      });
    } else {
      const existingItem = cart.items.find(
        (item: { productId: { toString: () => string } }) => item.productId.toString() === productId,
      );

      if (existingItem) {
        existingItem.quantity = Math.min(
          existingItem.quantity + qty,
          product.stock,
        );
      } else {
        cart.items.push({ productId, quantity: qty });
      }

      const firstProduct = await Product.findById(cart.items[0]?.productId);
      if (firstProduct) {
        cart.sellerId = firstProduct.sellerId;
      }

      await cart.save();
    }

    await cart.populate(
      'items.productId',
      'name price images stock status slug',
    );

    res.status(201).json({ success: true, data: { cart } });
  } catch (error) {
    next(error);
  }
};

export const updateItem = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);

    const { itemId } = req.params;
    const { quantity } = req.body;

    if (!quantity || quantity < 1) {
      throw new AppError('Quantity must be at least 1', 400);
    }

    const cart = await Cart.findOne({ userId: req.user.userId });
    if (!cart) {
      throw new AppError('Cart not found', 404);
    }

    const item = cart.items.id(itemId);
    if (!item) {
      throw new AppError('Item not found in cart', 404);
    }

    const product = await Product.findById(item.productId);
    if (!product) {
      throw new AppError('Product not found', 404);
    }

    item.quantity = Math.min(quantity, product.stock);
    await cart.save();

    await cart.populate(
      'items.productId',
      'name price images stock status slug',
    );

    res.json({ success: true, data: { cart } });
  } catch (error) {
    next(error);
  }
};

export const removeItem = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);

    const { itemId } = req.params;

    const cart = await Cart.findOne({ userId: req.user.userId });
    if (!cart) {
      throw new AppError('Cart not found', 404);
    }

    const item = cart.items.id(itemId);
    if (!item) {
      throw new AppError('Item not found in cart', 404);
    }

    item.deleteOne();
    await cart.save();

    await cart.populate(
      'items.productId',
      'name price images stock status slug',
    );

    res.json({ success: true, data: { cart } });
  } catch (error) {
    next(error);
  }
};

export const clearCart = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) throw new AppError('Authentication required', 401);

    await Cart.findOneAndUpdate(
      { userId: req.user.userId },
      { $set: { items: [] } },
    );

    res.json({ success: true, message: 'Cart cleared' });
  } catch (error) {
    next(error);
  }
};
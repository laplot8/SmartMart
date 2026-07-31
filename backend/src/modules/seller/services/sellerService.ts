import { Types } from 'mongoose';
import { AppError } from '../../../errors';
import { escapeRegex } from '../../../utils/escape';
import { updateOrderStatus as orderUpdateStatus } from '../../orders/services/orderService';
import {
  notifyOrderShipped,
  notifyOrderDelivered,
  notifyOrderCancelled,
} from '../../../services/notificationService';
import * as sellerRepository from '../repositories/sellerRepository';
import cloudinary from '../../../config/cloudinary';
import type { IProduct } from '../../../models/Product';

interface ListQuery {
  page?: string;
  limit?: string;
  search?: string;
  status?: string;
}

type ProductBody = Partial<
  Pick<
    IProduct,
    | 'name'
    | 'description'
    | 'brand'
    | 'category'
    | 'price'
    | 'compareAtPrice'
    | 'stock'
    | 'images'
    | 'isFeatured'
    | 'tags'
    | 'status'
  >
>;

const generateSlug = (name: string): string => {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .replace(/-+/g, '-');
};

const generateSku = (name: string, sellerId: string): string => {
  const prefix = name.substring(0, 3).toUpperCase();
  const suffix = sellerId.substring(sellerId.length - 6);
  return `${prefix}-${suffix}-${Date.now()}`;
};

export const getMyProducts = async (userId: string, query: ListQuery) => {
  const { page = '1', limit = '20', search, status } = query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const filter: Record<string, unknown> = { sellerId: userId };
  if (status) filter.status = status;
  if (search) {
    const safe = escapeRegex(search);
    filter.$or = [
      { name: { $regex: safe, $options: 'i' } },
      { sku: { $regex: safe, $options: 'i' } },
    ];
  }

  const [products, total] = await Promise.all([
    sellerRepository.findSellerProducts(filter, skip, limitNum),
    sellerRepository.countSellerProducts(filter),
  ]);

  return {
    products,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
};

export const createProduct = async (userId: string, body: ProductBody) => {
  const {
    name,
    description,
    brand,
    category,
    price,
    compareAtPrice,
    stock,
    images,
    isFeatured,
    tags,
    status,
  } = body;

  if (!name || !category || price === undefined) {
    throw new AppError('Name, category, and price are required', 400);
  }

  let slug = generateSlug(name);
  const existingSlug = await sellerRepository.findOneProduct({ slug });
  if (existingSlug) {
    slug = `${slug}-${Date.now()}`;
  }

  const sku = generateSku(name, userId);

  const product = await sellerRepository.createProduct({
    name,
    slug,
    description: description || '',
    brand: brand || '',
    category,
    price,
    compareAtPrice,
    stock: stock ?? 0,
    images: images || [],
    sellerId: new Types.ObjectId(userId),
    sku,
    status: status || 'active',
    isFeatured: isFeatured || false,
    tags: tags || [],
  });

  return { product };
};

export const updateProduct = async (userId: string, productId: string, body: ProductBody) => {
  const product = await sellerRepository.findProductById(productId);
  if (!product) throw new AppError('Product not found', 404);
  if (product.sellerId.toString() !== userId)
    throw new AppError('Unauthorized to update this product', 403);

  const {
    name,
    description,
    brand,
    category,
    price,
    compareAtPrice,
    stock,
    images,
    isFeatured,
    tags,
    status,
  } = body;

  if (name !== undefined) {
    product.name = name;
    let slug = generateSlug(name);
    const existingSlug = await sellerRepository.findOneProduct({ slug, _id: { $ne: product._id } });
    if (existingSlug) {
      slug = `${slug}-${Date.now()}`;
    }
    product.slug = slug;
  }
  if (description !== undefined) product.description = description;
  if (brand !== undefined) product.brand = brand;
  if (category !== undefined) product.category = category;
  if (price !== undefined) product.price = price;
  if (compareAtPrice !== undefined) product.compareAtPrice = compareAtPrice;
  if (stock !== undefined) product.stock = stock;
  if (images !== undefined) product.images = images;
  if (isFeatured !== undefined) product.isFeatured = isFeatured;
  if (tags !== undefined) product.tags = tags;
  if (status !== undefined) product.status = status;

  await sellerRepository.saveProduct(product);
  return { product };
};

export const deleteProduct = async (userId: string, productId: string) => {
  const product = await sellerRepository.findProductById(productId);
  if (!product) throw new AppError('Product not found', 404);
  if (product.sellerId.toString() !== userId)
    throw new AppError('Unauthorized to delete this product', 403);
  await sellerRepository.deleteProduct(product);
};

export const getSellerOrders = async (userId: string, query: ListQuery) => {
  const { page = '1', limit = '20', search, status } = query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const filter: Record<string, unknown> = { sellerId: userId };
  if (status) filter.status = status;
  if (search) {
    filter.$or = [{ orderNumber: { $regex: escapeRegex(search), $options: 'i' } }];
  }

  const [orders, total] = await Promise.all([
    sellerRepository.findSellerOrders(filter, skip, limitNum),
    sellerRepository.countSellerOrders(filter),
  ]);

  return {
    orders,
    pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
  };
};

export const getSellerOrderById = async (userId: string, orderId: string) => {
  const order = await sellerRepository.findOrderById(orderId);
  if (!order) throw new AppError('Order not found', 404);
  if (order.sellerId.toString() !== userId) throw new AppError('Unauthorized', 403);
  return { order };
};

export const updateOrderStatus = async (userId: string, orderId: string, status: string) => {
  const validStatuses = ['placed', 'packed', 'shipped', 'delivered', 'cancelled'];
  if (!status || !validStatuses.includes(status)) {
    throw new AppError(`Invalid status. Valid values: ${validStatuses.join(', ')}`, 400);
  }

  const order = await sellerRepository.findOrderByIdRaw(orderId);
  if (!order) throw new AppError('Order not found', 404);
  if (order.sellerId.toString() !== userId)
    throw new AppError('Unauthorized to update this order', 403);

  await orderUpdateStatus(orderId, status);

  const updated = await sellerRepository.findOrderByIdRaw(orderId);
  if (updated) {
    if (status === 'shipped') notifyOrderShipped(updated);
    else if (status === 'delivered') notifyOrderDelivered(updated);
    else if (status === 'cancelled') notifyOrderCancelled(updated);
  }
  return { order: updated };
};

export const getSellerEarnings = async (userId: string, query: ListQuery) => {
  const { page = '1', limit = '20', status: earningFilter } = query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const filter: Record<string, unknown> = { sellerId: userId, status: { $ne: 'cancelled' } };
  const allOrders = await sellerRepository.findSellerEarningsOrders(filter);

  const earnings = allOrders.map((order) => ({
    _id: order._id,
    date: order.createdAt,
    orderNumber: order.orderNumber,
    amount: order.total,
    earningStatus: order.status === 'delivered' ? 'paid' : 'pending',
    paymentStatus: order.paymentStatus,
  }));

  let filtered = earnings;
  if (earningFilter === 'paid') filtered = earnings.filter((e) => e.earningStatus === 'paid');
  else if (earningFilter === 'pending')
    filtered = earnings.filter((e) => e.earningStatus === 'pending');
  else if (earningFilter === 'withdrawn') filtered = [];

  const totalPaid = earnings
    .filter((e) => e.earningStatus === 'paid')
    .reduce((sum, e) => sum + e.amount, 0);
  const totalPending = earnings
    .filter((e) => e.earningStatus === 'pending')
    .reduce((sum, e) => sum + e.amount, 0);
  const totalWithdrawn = 0;

  const paginated = filtered.slice(skip, skip + limitNum);

  return {
    earnings: paginated,
    summary: {
      totalPaid,
      totalPending,
      totalWithdrawn,
      availableBalance: totalPaid,
    },
    pagination: {
      page: pageNum,
      limit: limitNum,
      total: filtered.length,
      pages: Math.ceil(filtered.length / limitNum),
    },
  };
};

export const uploadProductImages = async (
  userId: string,
  productId: string,
  files: { buffer: Buffer; originalname: string; mimetype: string }[],
) => {
  const product = await sellerRepository.findProductById(productId);
  if (!product) throw new AppError('Product not found', 404);
  if (product.sellerId.toString() !== userId) throw new AppError('Unauthorized', 403);

  const uploadResults = await Promise.all(
    files.map((file) => {
      const base64 = file.buffer.toString('base64');
      const dataUri = `data:${file.mimetype};base64,${base64}`;
      return cloudinary.uploader.upload(dataUri, {
        resource_type: 'image',
        folder: 'smartmart/products',
      });
    }),
  );

  const imageUrls = uploadResults.map((r) => r.secure_url);
  return sellerRepository.addImageUrls(productId, imageUrls);
};

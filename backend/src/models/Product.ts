import mongoose, { Schema, Model } from 'mongoose';
import { IBaseDocument } from './baseModel';

export type ProductStatus = 'active' | 'inactive' | 'out_of_stock';

export interface IProductImage {
  url: string;
  publicId: string;
}

export interface IProductVariant {
  color: string;
  // Only meaningful when the product's own `hasVariantPricing` is true —
  // otherwise every color shares the product's base `price`.
  priceOverride?: number;
  images: IProductImage[];
  // Optional per-color stock. When unset, the variant shares the product's
  // base `stock` (i.e. color is purely cosmetic/image selection).
  stock?: number;
}

// Common units of measurement a seller can sell a product by.
export const PRODUCT_UNITS = [
  'pcs',
  'kg',
  'g',
  'litre',
  'ml',
  'dozen',
  'pack',
  'box',
  'meter',
  'pair',
] as const;
export type ProductUnit = (typeof PRODUCT_UNITS)[number];

export interface IProduct extends IBaseDocument {
  name: string;
  slug: string;
  description: string;
  brand: string;
  category: string;
  // Seller's own cost — never exposed to customer-facing product reads
  // (`select: false` below), only ever selected explicitly on the seller's
  // own product endpoints.
  costPrice: number;
  // The pre-discount "list" price, always shown struck through when
  // `discountPercent` is set.
  retailPrice: number;
  discountPercent: number;
  // The actual, current selling price — always server-derived from
  // `retailPrice`/`discountPercent` (see sellerService), never trusted
  // directly from client input. This is what cart/checkout/orders/filters
  // already use as "the" price.
  price: number;
  unit: ProductUnit;
  stock: number;
  images: IProductImage[];
  sellerId: mongoose.Types.ObjectId;
  sku: string;
  status: ProductStatus;
  isFeatured: boolean;
  tags: string[];
  rating: number;
  reviewCount: number;
  totalSold: number;
  totalRevenue: number;
  // Tombstoned when the owning seller's grace period expires: images/stock are
  // purged and the doc is hidden everywhere, but name/slug/sellerId survive so
  // existing Reviews (keyed by productId) stay reachable/visible forever.
  isDeleted: boolean;
  // Hidden by an account-level suspend/delete action, independent of the
  // seller's own `status` choice — never touch `status` when toggling this.
  hiddenByAccountAction: boolean;
  // Set the moment stock first hits 0 (status auto-transitions to
  // 'out_of_stock' at the same time — see utils/stockStatus.ts), cleared the
  // moment it's restocked. Drives the 10-day auto-deactivation job
  // (jobs/productLifecycleJob.ts) — never touched for products the seller
  // manually set to 'inactive', since those were never "out of stock" in
  // the sense this field tracks.
  outOfStockSince: Date | null;
  // Color variants — fully optional/additive. A product with no `variants`
  // behaves exactly as before (flat price/images/stock). See
  // IProductVariant above.
  variants?: IProductVariant[];
  hasVariantPricing: boolean;
  // How many days after delivery a refund can be requested for this
  // product — dynamic per product, never hard-coded elsewhere (see
  // orderService.requestRefund and sellerService.computeAvailableBalance).
  refundPeriodDays: number;
}

interface IProductModel extends Model<IProduct> {
  findBySlug(slug: string): Promise<IProduct | null>;
  findBySeller(sellerId: mongoose.Types.ObjectId): Promise<IProduct[]>;
}

const productImageSchema = new Schema<IProductImage>(
  {
    url: { type: String, required: true },
    publicId: { type: String, required: true },
  },
  { _id: false },
);

const productVariantSchema = new Schema<IProductVariant>(
  {
    color: { type: String, required: true, trim: true },
    priceOverride: { type: Number, min: 0 },
    images: { type: [productImageSchema], default: [] },
    stock: { type: Number, min: 0 },
  },
  { _id: false },
);

const ProductSchema = new Schema<IProduct, IProductModel>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, lowercase: true },
    description: { type: String, required: true, trim: true },
    brand: { type: String, default: '' },
    category: { type: String, required: true },
    costPrice: { type: Number, required: true, min: 0, select: false },
    retailPrice: { type: Number, required: true, min: 0 },
    discountPercent: { type: Number, default: 0, min: 0, max: 100 },
    price: { type: Number, required: true, min: 0 },
    unit: { type: String, enum: PRODUCT_UNITS, default: 'pcs' },
    stock: { type: Number, default: 0, min: 0 },
    images: { type: [productImageSchema], default: [] },
    sellerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    sku: { type: String, required: true },
    status: {
      type: String,
      enum: ['active', 'inactive', 'out_of_stock'],
      default: 'active',
    },
    isFeatured: { type: Boolean, default: false },
    tags: { type: [String], default: [] },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0 },
    totalSold: { type: Number, default: 0 },
    totalRevenue: { type: Number, default: 0 },
    isDeleted: { type: Boolean, default: false },
    hiddenByAccountAction: { type: Boolean, default: false },
    outOfStockSince: { type: Date, default: null },
    variants: { type: [productVariantSchema], default: undefined },
    hasVariantPricing: { type: Boolean, default: false },
    refundPeriodDays: { type: Number, default: 7, min: 1, max: 365 },
  },
  { timestamps: true },
);

ProductSchema.index({ sellerId: 1 });
ProductSchema.index({ category: 1 });
ProductSchema.index({ slug: 1 }, { unique: true });
ProductSchema.index({ sku: 1 }, { unique: true });
ProductSchema.index({ status: 1, category: 1 });
ProductSchema.index({ name: 'text', description: 'text' });
ProductSchema.index({ price: 1 });
ProductSchema.index({ createdAt: -1 });
ProductSchema.index({ isFeatured: 1, status: 1 });
ProductSchema.index({ isDeleted: 1 });
ProductSchema.index({ status: 1, outOfStockSince: 1 });

export const Product =
  (mongoose.models.Product as IProductModel) ||
  mongoose.model<IProduct, IProductModel>('Product', ProductSchema);

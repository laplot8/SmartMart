import mongoose, { Schema, Model } from 'mongoose';
import { IBaseDocument } from './baseModel';

export type UserRole = 'customer' | 'seller' | 'admin';
export type UserStatus = 'active' | 'inactive' | 'suspended';

export interface IUser extends IBaseDocument {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone: string;
  role: UserRole;
  status: UserStatus;
  avatar?: string;
  addresses: IAddress[];
  isEmailVerified: boolean;
  otp?: string;
  otpExpiresAt?: Date;
  // Separate from `otp` above — a forgot-password request must never
  // collide with (or be satisfiable by) an in-flight email-verification
  // code, and vice versa.
  resetOtp?: string;
  resetOtpExpiresAt?: Date;
  resetPasswordToken?: string;
  resetPasswordExpiresAt?: Date;
  googleId?: string;
  lastLoginAt?: Date;
  lastActiveAt?: Date;
  fcmTokens: string[];
  interests: Record<string, number>;
  wishlist: mongoose.Types.ObjectId[];
  shopProfile?: IShopProfile;
  isDeleted: boolean;
  deletedAt?: Date;
  purgeAt?: Date;
  purgedAt?: Date;
  deletionInitiator?: 'admin' | 'self';
  deletionReason?: string;
  originalEmail?: string;
  honorScore: number;
  // Total number of times this account has ever been suspended (persists
  // across suspend/lift cycles — unlike `suspension`, which gets overwritten
  // on every new suspension, so it can't tell first-time from repeat on its
  // own). Lets suspend-time messaging distinguish "you've been suspended"
  // from "you've been suspended again" without needing a full history log.
  suspensionCount: number;
  suspension?: ISuspension;
  sellerApplication?: ISellerApplication;
  sellerSuspension?: ISellerSuspension;
  sellerDeletion?: ISellerDeletion;
}

export interface ISuspension {
  active: boolean;
  startedAt: Date;
  endsAt: Date;
  reason?: string;
}

// Distinct from `suspension`: that one blocks login/the whole account.
// This one only locks the seller dashboard (product/order/withdrawal
// management) — the person can still log in and shop as a customer. It has
// no `endsAt` because it's admin-lifted after review, not time-boxed.
export interface ISellerSuspension {
  active: boolean;
  startedAt: Date;
  reason?: string;
  reportId?: mongoose.Types.ObjectId;
}

// A "shop only" deletion request — the person keeps their customer account
// and login, but their seller-ness (role, shopProfile, products) is on a
// grace-period countdown to being wiped, same shape/lifecycle as the
// full-account `isDeleted`/`purgeAt` pair but scoped to just the shop.
export interface ISellerDeletion {
  active: boolean;
  reason?: string;
  requestedAt: Date;
  purgeAt: Date;
}

export type SellerApplicationStatus = 'pending' | 'approved' | 'rejected';

export interface ISellerApplication {
  status: SellerApplicationStatus;
  shopName: string;
  phone: string;
  description?: string;
  location?: string;
  sellsFromHome: boolean;
  submittedAt: Date;
  reviewedAt?: Date;
  rejectionReason?: string;
}

export interface IShopProfile {
  name: string;
  description?: string;
  location?: string;
  email?: string;
  phone?: string;
  website?: string;
}

export interface IAddress {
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

interface IUserModel extends Model<IUser> {
  findByEmail(email: string): Promise<IUser | null>;
}

const addressSchema = new Schema<IAddress>(
  {
    label: { type: String, required: true },
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    line1: { type: String, required: true },
    line2: { type: String },
    city: { type: String, required: true },
    state: { type: String, required: true },
    postalCode: { type: String, required: true },
    country: { type: String, required: true },
    isDefault: { type: Boolean, default: false },
  },
  { _id: true },
);

const shopProfileSchema = new Schema<IShopProfile>(
  {
    name: { type: String, required: true },
    description: { type: String },
    location: { type: String },
    email: { type: String },
    phone: { type: String },
    website: { type: String },
  },
  { _id: false },
);

const suspensionSchema = new Schema<ISuspension>(
  {
    active: { type: Boolean, required: true },
    startedAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    reason: { type: String },
  },
  { _id: false },
);

const sellerSuspensionSchema = new Schema<ISellerSuspension>(
  {
    active: { type: Boolean, required: true },
    startedAt: { type: Date, required: true },
    reason: { type: String },
    reportId: { type: Schema.Types.ObjectId, ref: 'Report' },
  },
  { _id: false },
);

const sellerDeletionSchema = new Schema<ISellerDeletion>(
  {
    active: { type: Boolean, required: true },
    reason: { type: String },
    requestedAt: { type: Date, required: true },
    purgeAt: { type: Date, required: true },
  },
  { _id: false },
);

const sellerApplicationSchema = new Schema<ISellerApplication>(
  {
    status: { type: String, enum: ['pending', 'approved', 'rejected'], required: true },
    shopName: { type: String, required: true },
    phone: { type: String, required: true },
    description: { type: String },
    location: { type: String },
    sellsFromHome: { type: Boolean, default: false },
    submittedAt: { type: Date, required: true },
    reviewedAt: { type: Date },
    rejectionReason: { type: String },
  },
  { _id: false },
);

const UserSchema = new Schema<IUser, IUserModel>(
  {
    email: {
      type: String,
      required: [true, 'Email is required'],
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      select: false,
    },
    firstName: {
      type: String,
      required: [true, 'First name is required'],
      trim: true,
    },
    lastName: {
      type: String,
      required: [true, 'Last name is required'],
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    role: {
      type: String,
      enum: ['customer', 'seller', 'admin'],
      default: 'customer',
      required: true,
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'suspended'],
      default: 'active',
    },
    // Trust score, 0-100, starting at 100. Applies to both regular users and
    // sellers (both are User docs) — see utils/honorScore.ts for the scoring
    // rules and utils/honorScoreEvent for the audit trail of every change.
    honorScore: {
      type: Number,
      default: 100,
      min: 0,
      max: 100,
    },
    suspensionCount: {
      type: Number,
      default: 0,
    },
    avatar: {
      type: String,
    },
    addresses: {
      type: [addressSchema],
      default: [],
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    otp: {
      type: String,
      select: false,
    },
    otpExpiresAt: {
      type: Date,
      select: false,
    },
    resetOtp: {
      type: String,
      select: false,
    },
    resetOtpExpiresAt: {
      type: Date,
      select: false,
    },
    resetPasswordToken: {
      type: String,
      select: false,
    },
    resetPasswordExpiresAt: {
      type: Date,
      select: false,
    },
    googleId: {
      type: String,
    },
    lastLoginAt: {
      type: Date,
    },
    // Bumped on every authenticated request (throttled — see
    // middlewares/authenticate.ts), unlike lastLoginAt which only moves on
    // an explicit credential login. Access tokens are refreshed silently
    // for weeks without a real login, so lastLoginAt alone badly
    // undercounts how recently someone actually used the app — this is
    // the real "last seen" signal admin activity/churn screens read.
    lastActiveAt: {
      type: Date,
    },
    fcmTokens: {
      type: [String],
      default: [],
    },
    interests: {
      type: Schema.Types.Mixed,
      default: {},
    },
    wishlist: {
      type: [Schema.Types.ObjectId],
      ref: 'Product',
      default: [],
    },
    shopProfile: {
      type: shopProfileSchema,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
    },
    purgeAt: {
      type: Date,
    },
    purgedAt: {
      type: Date,
    },
    deletionInitiator: {
      type: String,
      enum: ['admin', 'self'],
    },
    deletionReason: {
      type: String,
    },
    originalEmail: {
      type: String,
    },
    suspension: {
      type: suspensionSchema,
    },
    sellerApplication: {
      type: sellerApplicationSchema,
    },
    sellerSuspension: {
      type: sellerSuspensionSchema,
    },
    sellerDeletion: {
      type: sellerDeletionSchema,
    },
  },
  { timestamps: true },
);

UserSchema.index({ email: 1 }, { unique: true });
UserSchema.index({ role: 1 });
UserSchema.index({ status: 1 });
UserSchema.index({ resetPasswordToken: 1 });
UserSchema.index({ googleId: 1 });
UserSchema.index({ isEmailVerified: 1 });
UserSchema.index({ isDeleted: 1 });
UserSchema.index({ purgeAt: 1 });
UserSchema.index({ 'suspension.active': 1, 'suspension.endsAt': 1 });
UserSchema.index({ 'sellerApplication.status': 1 });
UserSchema.index({ 'sellerSuspension.active': 1 });
UserSchema.index({ 'sellerDeletion.active': 1 });
UserSchema.index({ role: 1, lastActiveAt: 1 });

const findByEmail = async function (this: IUserModel, email: string): Promise<IUser | null> {
  return this.findOne({ email: email.toLowerCase() });
};

UserSchema.statics.findByEmail = findByEmail;

export const User =
  (mongoose.models.User as IUserModel) || mongoose.model<IUser, IUserModel>('User', UserSchema);

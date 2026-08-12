import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../app';
import { Product, IProduct } from '../models/Product';
import { Order } from '../models/Order';
import { Withdrawal } from '../models/Withdrawal';
import { Coupon } from '../models/Coupon';
import { User } from '../models/User';

const shippingAddress = {
  fullName: 'Test User',
  phone: '555-0100',
  line1: '123 Test St',
  city: 'Testville',
  state: 'TS',
  postalCode: '12345',
  country: 'US',
};

async function registerAndGetToken(email: string): Promise<{ token: string; userId: string }> {
  await request(app).post('/auth/register').send({
    email,
    password: 'Pass123!',
    firstName: 'Test',
    lastName: 'User',
  });
  const user = await User.findOne({ email: email.toLowerCase() }).select('+otp');
  const otp = user?.otp;
  const res = await request(app).post('/auth/verify-email').send({ email, otp });
  return { token: res.body.data.accessToken, userId: res.body.data.user.id };
}

async function makeSeller(email: string): Promise<{ token: string; userId: string }> {
  const { userId } = await registerAndGetToken(email);
  await User.updateOne({ _id: userId }, { role: 'seller' });
  const loginRes = await request(app).post('/auth/login').send({ email, password: 'Pass123!' });
  return { token: loginRes.body.data.accessToken, userId };
}

async function makeAdmin(email: string): Promise<{ token: string; userId: string }> {
  const { userId } = await registerAndGetToken(email);
  await User.updateOne({ _id: userId }, { role: 'admin' });
  const loginRes = await request(app).post('/auth/login').send({ email, password: 'Pass123!' });
  return { token: loginRes.body.data.accessToken, userId };
}

async function createProduct(sellerId: string, overrides: Partial<IProduct> = {}) {
  return Product.create({
    name: 'Test Product',
    slug: `test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    description: 'Test description',
    price: 29.99,
    costPrice: 15,
    retailPrice: 29.99,
    category: new mongoose.Types.ObjectId().toString(),
    stock: 10,
    status: 'active',
    images: [{ url: 'https://example.com/img.jpg', publicId: 'test/img' }],
    brand: 'TestBrand',
    sku: `TST-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    sellerId,
    ...overrides,
  });
}

// Backdated well past the default 7-day refundPeriodDays window, so the
// resulting order counts toward computeAvailableBalance's releasedOrders.
const deliveredOrderOverrides = {
  status: 'delivered' as const,
  deliveredAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
  refundStatus: 'none' as const,
  paymentStatus: 'paid' as const,
};

afterEach(async () => {
  await mongoose.connection.dropDatabase();
  // dropDatabase() removes every index along with the data — several tests
  // in this file (coupon per-user redemption, withdrawal duplicate-pending)
  // depend on a unique/partial-unique index actually existing to be
  // race-safe, so it has to be rebuilt before the next test runs, not just
  // once at the start of the file (see setup.ts for why it's needed at all).
  await mongoose.connection.syncIndexes();
});

describe('Stock oversell race protection', () => {
  it('does not oversell the last unit under concurrent order requests', async () => {
    const seller = await makeSeller(`racesell-${Date.now()}@example.com`);
    const product = await createProduct(seller.userId, { stock: 1 });
    const buyer1 = await registerAndGetToken(`race1-${Date.now()}@example.com`);
    const buyer2 = await registerAndGetToken(`race2-${Date.now()}@example.com`);

    const place = (token: string) =>
      request(app)
        .post('/orders')
        .set('Authorization', `Bearer ${token}`)
        .send({
          items: [{ productId: product._id.toString(), quantity: 1 }],
          shippingAddress,
          paymentMethod: 'card',
        });

    const [res1, res2] = await Promise.all([place(buyer1.token), place(buyer2.token)]);
    const statuses = [res1.status, res2.status].sort();

    // Exactly one of the two concurrent requests for the single remaining
    // unit must win; the loser gets a clear 409, never a silently-oversold
    // 201. Before the atomic reserveStock fix, both could succeed.
    expect(statuses).toEqual([201, 409]);

    const finalProduct = await Product.findById(product._id);
    expect(finalProduct!.stock).toBe(0);
  });
});

describe('POST /seller/withdrawals — duplicate pending request', () => {
  it('rejects a second withdrawal request while one is already pending', async () => {
    const seller = await makeSeller(`wdsell-${Date.now()}@example.com`);
    await Order.create({
      userId: new mongoose.Types.ObjectId(),
      sellerId: seller.userId,
      items: [
        {
          productId: new mongoose.Types.ObjectId(),
          name: 'Widget',
          price: 100,
          quantity: 1,
          total: 100,
        },
      ],
      subtotal: 100,
      tax: 0,
      shipping: 0,
      discount: 0,
      total: 100,
      shippingAddress,
      paymentMethod: 'card',
      ...deliveredOrderOverrides,
    });

    const first = await request(app)
      .post('/seller/withdrawals')
      .set('Authorization', `Bearer ${seller.token}`)
      .send({ amount: 50, method: 'bank' });
    expect(first.status).toBe(201);

    const second = await request(app)
      .post('/seller/withdrawals')
      .set('Authorization', `Bearer ${seller.token}`)
      .send({ amount: 10, method: 'bank' });
    expect(second.status).toBe(409);
    expect(second.body.error.message).toMatch(/already have/i);

    const withdrawals = await Withdrawal.find({ sellerId: seller.userId });
    expect(withdrawals).toHaveLength(1);
  });
});

describe('PUT /admin/withdrawals/:id — atomic approval', () => {
  it('rejects a second concurrent approval of the same withdrawal', async () => {
    const seller = await makeSeller(`wdrace-${Date.now()}@example.com`);
    const admin = await makeAdmin(`wdadmin-${Date.now()}@example.com`);
    const withdrawal = await Withdrawal.create({
      sellerId: seller.userId,
      amount: 20,
      status: 'pending',
    });

    const approve = () =>
      request(app)
        .put(`/admin/withdrawals/${withdrawal._id}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ action: 'approve' });

    const [r1, r2] = await Promise.all([approve(), approve()]);
    const statuses = [r1.status, r2.status].sort();

    // Only one of two concurrent "approve" clicks on the same withdrawal
    // should win; the other must see it's no longer pending.
    expect(statuses).toEqual([200, 400]);

    const final = await Withdrawal.findById(withdrawal._id);
    expect(final!.status).toBe('approved');
  });
});

describe('PUT /admin/refund-requests/:id — atomic approval', () => {
  it('rejects a second concurrent approval of the same refund', async () => {
    const seller = await makeSeller(`refundrace-${Date.now()}@example.com`);
    const buyer = await registerAndGetToken(`refundbuyer-${Date.now()}@example.com`);
    const order = await Order.create({
      userId: buyer.userId,
      sellerId: seller.userId,
      items: [
        {
          productId: new mongoose.Types.ObjectId(),
          name: 'Widget',
          price: 50,
          quantity: 1,
          total: 50,
        },
      ],
      subtotal: 50,
      tax: 0,
      shipping: 0,
      discount: 0,
      total: 50,
      shippingAddress,
      paymentMethod: 'card',
      status: 'delivered',
      deliveredAt: new Date(),
      refundStatus: 'requested',
      paymentStatus: 'paid',
    });

    const admin = await makeAdmin(`refundadmin-${Date.now()}@example.com`);
    const approve = () =>
      request(app)
        .put(`/admin/refund-requests/${order._id}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ action: 'approve' });

    const [r1, r2] = await Promise.all([approve(), approve()]);
    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 400]);

    const final = await Order.findById(order._id);
    expect(final!.refundStatus).toBe('approved');
  });
});

describe('NoSQL query-operator sanitization', () => {
  it('strips Mongo operators from public list query params instead of executing them', async () => {
    const seller = await makeSeller(`injectseller-${Date.now()}@example.com`);
    await createProduct(seller.userId, { name: 'Safe Widget' });

    // A raw $ne operator injected via a query param must never reach
    // Mongoose as a real operator. express-mongo-sanitize strips the `$ne`
    // key, leaving `category` as an empty object; Mongoose's own
    // schema-aware cast then rejects that cleanly as an invalid ObjectId
    // (400) instead of either crashing (500) or silently executing the
    // injected operator as a filter bypass.
    const res = await request(app).get('/products?category[$ne]=null');

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });
});

describe('POST /auth/verify-email validation', () => {
  it('rejects a malformed request body with 400 instead of crashing', async () => {
    const res = await request(app).post('/auth/verify-email').send({ email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('rejects a non-string email (NoSQL-injection-shaped payload) with 400', async () => {
    const res = await request(app)
      .post('/auth/verify-email')
      .send({ email: { $ne: null }, otp: '123456' });
    expect(res.status).toBe(400);
  });
});

describe('Coupon per-user redemption race protection', () => {
  it('does not let concurrent checkouts redeem a single-use coupon more than once for the same user', async () => {
    const seller = await makeSeller(`couponsell-${Date.now()}@example.com`);
    const productA = await createProduct(seller.userId, { stock: 10 });
    const productB = await createProduct(seller.userId, { stock: 10 });
    const buyer = await registerAndGetToken(`couponbuyer-${Date.now()}@example.com`);

    const code = `RACE${Date.now()}`;
    await Coupon.create({
      code,
      discountType: 'fixed',
      discountValue: 5,
      minPurchase: 0,
      usageLimit: 100,
      perUserLimit: 1,
      startDate: new Date(Date.now() - 60 * 60 * 1000),
      endDate: new Date(Date.now() + 60 * 60 * 1000),
      status: 'active',
      appliesTo: 'all',
    });

    const placeWithCode = (productId: string) =>
      request(app)
        .post('/orders')
        .set('Authorization', `Bearer ${buyer.token}`)
        .send({
          items: [{ productId, quantity: 1 }],
          shippingAddress,
          paymentMethod: 'card',
          couponCode: code,
        });

    const [res1, res2] = await Promise.all([
      placeWithCode(productA._id.toString()),
      placeWithCode(productB._id.toString()),
    ]);

    const successes = [res1, res2].filter((r) => r.status === 201);
    const failures = [res1, res2].filter((r) => r.status !== 201);
    // Exactly one concurrent checkout should win the single-use coupon; the
    // other must be rejected instead of both silently getting the discount.
    expect(successes).toHaveLength(1);
    expect(failures).toHaveLength(1);
    expect(successes[0].body.data.order.discount).toBe(5);
    expect(failures[0].body.error.message).toMatch(/already used|no longer has enough/i);

    const finalCoupon = await Coupon.findOne({ code });
    expect(finalCoupon!.usedCount).toBe(1);
  });
});

describe('PUT /admin/products/:id — narrow moderation-only surface', () => {
  it('rejects fields beyond status (no financial/attribution mass-assignment)', async () => {
    const seller = await makeSeller(`prodmod-${Date.now()}@example.com`);
    const product = await createProduct(seller.userId, { totalRevenue: 0, totalSold: 0 });
    const admin = await makeAdmin(`prodmodadmin-${Date.now()}@example.com`);

    const res = await request(app)
      .put(`/admin/products/${product._id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        status: 'inactive',
        sellerId: new mongoose.Types.ObjectId().toString(),
        totalRevenue: 999999,
      });

    expect(res.status).toBe(200);
    const updated = await Product.findById(product._id);
    expect(updated!.status).toBe('inactive');
    // Extra fields in the request body must be silently ignored, not applied.
    expect(updated!.sellerId.toString()).toBe(seller.userId);
    expect(updated!.totalRevenue).toBe(0);
  });
});

describe('PUT /seller/products/:id — isFeatured is not seller-settable', () => {
  it('ignores isFeatured in the request body instead of applying it', async () => {
    const seller = await makeSeller(`featseller-${Date.now()}@example.com`);
    const product = await createProduct(seller.userId, { isFeatured: false });

    const res = await request(app)
      .put(`/seller/products/${product._id}`)
      .set('Authorization', `Bearer ${seller.token}`)
      .send({ isFeatured: true });

    expect(res.status).toBe(200);
    expect(res.body.data.product.isFeatured).toBe(false);

    const updated = await Product.findById(product._id);
    expect(updated!.isFeatured).toBe(false);
  });
});

describe('POST /orders — rejects mixed-seller carts', () => {
  it('rejects an order whose items belong to more than one seller', async () => {
    const sellerA = await makeSeller(`msa-${Date.now()}@example.com`);
    const sellerB = await makeSeller(`msb-${Date.now()}@example.com`);
    const productA = await createProduct(sellerA.userId, { name: 'From Seller A' });
    const productB = await createProduct(sellerB.userId, { name: 'From Seller B' });
    const buyer = await registerAndGetToken(`msbuyer-${Date.now()}@example.com`);

    const res = await request(app)
      .post('/orders')
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({
        items: [
          { productId: productA._id.toString(), quantity: 1 },
          { productId: productB._id.toString(), quantity: 1 },
        ],
        shippingAddress,
        paymentMethod: 'card',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/more than one seller/i);

    // Neither product's stock should have moved — the order was rejected
    // before any reservation happened.
    const finalA = await Product.findById(productA._id);
    const finalB = await Product.findById(productB._id);
    expect(finalA!.stock).toBe(10);
    expect(finalB!.stock).toBe(10);
  });
});

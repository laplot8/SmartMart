import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../app';
import { Product, IProduct } from '../models/Product';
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

afterEach(async () => {
  await mongoose.connection.dropDatabase();
});

// Regression coverage for a real bug: every honor-score mutation used to be
// fired without `await` (fire-and-forget), so the triggering request's
// response could come back before the score actually landed in the DB. A
// fast-enough follow-up read (dashboard refocus, pull-to-refresh) would then
// see the stale pre-penalty/pre-reward score — it only ever looked "fixed"
// after a logout/login because that gave the write plenty of time to finish.
// None of these tests sleep/wait between the triggering call and the
// follow-up read — that immediacy is the entire point.
describe('Honor score updates are visible immediately (no fire-and-forget race)', () => {
  it('reflects a cancellation penalty right after PATCH /orders/:id/cancel returns', async () => {
    const seller = await makeSeller(`hsseller-${Date.now()}@example.com`);
    const product = await createProduct(seller.userId);
    const buyer = await registerAndGetToken(`hsbuyer-${Date.now()}@example.com`);

    const createRes = await request(app)
      .post('/orders')
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({
        items: [{ productId: product._id.toString(), quantity: 1 }],
        shippingAddress,
        paymentMethod: 'card',
      });
    const orderId = createRes.body.data.order._id;

    const cancelRes = await request(app)
      .patch(`/orders/${orderId}/cancel`)
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({ category: 'changed_mind', reason: 'No longer need it' });
    expect(cancelRes.status).toBe(200);

    const scoreRes = await request(app)
      .get('/auth/honor-score')
      .set('Authorization', `Bearer ${buyer.token}`);

    expect(scoreRes.status).toBe(200);
    expect(scoreRes.body.data.score).toBe(98);
    expect(scoreRes.body.data.history).toHaveLength(1);
    expect(scoreRes.body.data.history[0].reason).toBe('order_cancelled');
  });

  it('reflects clean-completion rewards for both buyer and seller right after PATCH /orders/:id/receive', async () => {
    const seller = await makeSeller(`hsseller2-${Date.now()}@example.com`);
    // Start both a notch below max so the reward has somewhere to go.
    await User.updateOne({ _id: seller.userId }, { honorScore: 95 });
    const product = await createProduct(seller.userId);
    const buyer = await registerAndGetToken(`hsbuyer2-${Date.now()}@example.com`);
    await User.updateOne({ _id: buyer.userId }, { honorScore: 95 });

    const createRes = await request(app)
      .post('/orders')
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({
        items: [{ productId: product._id.toString(), quantity: 1 }],
        shippingAddress,
        paymentMethod: 'card',
      });
    const orderId = createRes.body.data.order._id;

    for (const status of ['packed', 'shipped', 'delivered']) {
      const res = await request(app)
        .put(`/seller/orders/${orderId}/status`)
        .set('Authorization', `Bearer ${seller.token}`)
        .send({ status });
      expect(res.status).toBe(200);
    }

    const receiveRes = await request(app)
      .patch(`/orders/${orderId}/receive`)
      .set('Authorization', `Bearer ${buyer.token}`);
    expect(receiveRes.status).toBe(200);

    const buyerScore = await request(app)
      .get('/auth/honor-score')
      .set('Authorization', `Bearer ${buyer.token}`);
    expect(buyerScore.body.data.score).toBe(96);
    expect(buyerScore.body.data.history[0].reason).toBe('clean_order_streak');

    const dashboard = await request(app)
      .get('/seller/dashboard')
      .set('Authorization', `Bearer ${seller.token}`);
    expect(dashboard.body.data.honorScore).toBe(96);
  });

  it('reflects a seller-cancellation penalty right after PUT /seller/orders/:id/status', async () => {
    const seller = await makeSeller(`hsseller3-${Date.now()}@example.com`);
    const product = await createProduct(seller.userId);
    const buyer = await registerAndGetToken(`hsbuyer3-${Date.now()}@example.com`);

    const createRes = await request(app)
      .post('/orders')
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({
        items: [{ productId: product._id.toString(), quantity: 1 }],
        shippingAddress,
        paymentMethod: 'card',
      });
    const orderId = createRes.body.data.order._id;

    const cancelRes = await request(app)
      .put(`/seller/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${seller.token}`)
      .send({ status: 'cancelled' });
    expect(cancelRes.status).toBe(200);

    const dashboard = await request(app)
      .get('/seller/dashboard')
      .set('Authorization', `Bearer ${seller.token}`);
    expect(dashboard.body.data.honorScore).toBe(98);
  });

  it('reflects a rejected-report penalty right after PUT /admin/reports/:id/reject', async () => {
    const seller = await makeSeller(`hsseller4-${Date.now()}@example.com`);
    const product = await createProduct(seller.userId);
    const reporter = await registerAndGetToken(`hsreporter-${Date.now()}@example.com`);
    const admin = await makeAdmin(`hsadmin-${Date.now()}@example.com`);

    const reportRes = await request(app)
      .post('/reports')
      .set('Authorization', `Bearer ${reporter.token}`)
      .send({
        productId: product._id.toString(),
        category: 'misleading_listing',
        reason: 'Not as described',
      });
    expect(reportRes.status).toBe(201);
    const reportId = reportRes.body.data.report._id;

    const rejectRes = await request(app)
      .put(`/admin/reports/${reportId}/reject`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ reason: 'Investigated — listing is accurate' });
    expect(rejectRes.status).toBe(200);

    const scoreRes = await request(app)
      .get('/auth/honor-score')
      .set('Authorization', `Bearer ${reporter.token}`);
    expect(scoreRes.body.data.score).toBe(92);
    expect(scoreRes.body.data.history[0].reason).toBe('report_rejected');
  });
});

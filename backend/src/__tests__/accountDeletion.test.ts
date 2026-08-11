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

describe('DELETE /auth/account', () => {
  it('requires a reason', async () => {
    const { token } = await registerAndGetToken(`noreason-${Date.now()}@example.com`);
    const res = await request(app)
      .delete('/auth/account')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(res.status).toBe(400);
  });

  it('soft-deletes a plain customer account with a reason', async () => {
    const { token, userId } = await registerAndGetToken(`cust-del-${Date.now()}@example.com`);
    const res = await request(app)
      .delete('/auth/account')
      .set('Authorization', `Bearer ${token}`)
      .send({ reason: "Don't need it anymore" });

    expect(res.status).toBe(200);
    const user = await User.findById(userId);
    expect(user!.isDeleted).toBe(true);
    expect(user!.deletionReason).toBe("Don't need it anymore");
  });

  it('blocks shop deletion when the seller has an active order', async () => {
    const seller = await makeSeller(`seller-active-${Date.now()}@example.com`);
    const product = await createProduct(seller.userId, { stock: 5 });
    const buyer = await registerAndGetToken(`buyer-active-${Date.now()}@example.com`);

    await request(app)
      .post('/orders')
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({
        items: [{ productId: product._id.toString(), quantity: 1 }],
        shippingAddress,
        paymentMethod: 'card',
      });

    const res = await request(app)
      .delete('/auth/account')
      .set('Authorization', `Bearer ${seller.token}`)
      .send({ scope: 'shop', reason: 'Closing shop' });

    expect(res.status).toBe(400);
    const sellerUser = await User.findById(seller.userId);
    expect(sellerUser!.sellerDeletion?.active).toBeFalsy();
  });

  it('requests shop deletion, hides products, and leaves login/customer access working', async () => {
    const email = `seller-clean-${Date.now()}@example.com`;
    const seller = await makeSeller(email);
    const product = await createProduct(seller.userId);

    const res = await request(app)
      .delete('/auth/account')
      .set('Authorization', `Bearer ${seller.token}`)
      .send({ scope: 'shop', reason: 'Closing shop' });

    expect(res.status).toBe(200);

    const sellerUser = await User.findById(seller.userId);
    expect(sellerUser!.sellerDeletion?.active).toBe(true);
    expect(sellerUser!.sellerDeletion?.reason).toBe('Closing shop');
    expect(sellerUser!.isDeleted).toBe(false);
    expect(sellerUser!.role).toBe('seller');

    const updatedProduct = await Product.findById(product._id);
    expect(updatedProduct!.hiddenByAccountAction).toBe(true);

    // Shop-only deletion never blocks login — the person is still a fully
    // working customer during the grace period.
    const loginRes = await request(app).post('/auth/login').send({ email, password: 'Pass123!' });
    expect(loginRes.status).toBe(200);
  });

  it('blocks a seller from creating a new product while shop deletion is pending', async () => {
    const seller = await makeSeller(`seller-pending-${Date.now()}@example.com`);
    await request(app)
      .delete('/auth/account')
      .set('Authorization', `Bearer ${seller.token}`)
      .send({ scope: 'shop', reason: 'Closing shop' });

    const res = await request(app)
      .post('/seller/products')
      .set('Authorization', `Bearer ${seller.token}`)
      .field('name', 'New Product')
      .field('description', 'Should be blocked')
      .field('costPrice', '5')
      .field('retailPrice', '9.99')
      .field('stock', '5')
      .field('category', 'Electronics')
      .field('brand', 'TestBrand');

    expect(res.status).toBe(403);
  });
});

describe('POST /admin/pending-deletions/:id/recover', () => {
  it('recovers a pending shop deletion and unhides products', async () => {
    const admin = await makeAdmin(`admin-${Date.now()}@example.com`);
    const seller = await makeSeller(`seller-recover-${Date.now()}@example.com`);
    const product = await createProduct(seller.userId);

    await request(app)
      .delete('/auth/account')
      .set('Authorization', `Bearer ${seller.token}`)
      .send({ scope: 'shop', reason: 'Changed my mind about closing' });

    const listRes = await request(app)
      .get('/admin/pending-deletions')
      .set('Authorization', `Bearer ${admin.token}`);
    const entry = listRes.body.data.users.find((u: { _id: string }) => u._id === seller.userId);
    expect(entry).toBeTruthy();
    expect(entry.scope).toBe('shop');
    expect(entry.reason).toBe('Changed my mind about closing');

    const recoverRes = await request(app)
      .post(`/admin/pending-deletions/${seller.userId}/recover`)
      .set('Authorization', `Bearer ${admin.token}`);
    expect(recoverRes.status).toBe(200);

    const sellerUser = await User.findById(seller.userId);
    expect(sellerUser!.sellerDeletion).toBeUndefined();

    const updatedProduct = await Product.findById(product._id);
    expect(updatedProduct!.hiddenByAccountAction).toBe(false);
  });
});

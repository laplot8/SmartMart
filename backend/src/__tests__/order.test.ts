import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../app';
import { Product } from '../models/Product';

const shippingAddress = {
  line1: '123 Test St',
  city: 'Testville',
  state: 'TS',
  postalCode: '12345',
  country: 'US',
};

async function registerAndGetToken(email: string): Promise<string> {
  const res = await request(app).post('/auth/register').send({
    email,
    password: 'Pass123!',
    firstName: 'Test',
    lastName: 'User',
  });
  return res.body.data.accessToken;
}

async function createProduct(overrides: Record<string, any> = {}): Promise<any> {
  return Product.create({
    name: 'Test Product',
    slug: `test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    description: 'Test description',
    price: 29.99,
    category: new mongoose.Types.ObjectId().toString(),
    stock: 10,
    status: 'active',
    images: ['https://example.com/img.jpg'],
    brand: 'TestBrand',
    sku: `TST-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    sellerId: new mongoose.Types.ObjectId(),
    ...overrides,
  });
}

afterEach(async () => {
  await mongoose.connection.dropDatabase();
});

describe('POST /orders', () => {
  it('requires authentication', async () => {
    const res = await request(app)
      .post('/orders')
      .send({
        items: [{ productId: new mongoose.Types.ObjectId().toString(), quantity: 1 }],
        shippingAddress,
        paymentMethod: 'card',
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('creates an order with valid data', async () => {
    const token = await registerAndGetToken(`buyer-${Date.now()}@example.com`);
    const product = await createProduct();

    const res = await request(app)
      .post('/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        items: [{ productId: product._id.toString(), quantity: 2 }],
        shippingAddress,
        paymentMethod: 'card',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.order.items).toHaveLength(1);
    expect(res.body.data.order.items[0].quantity).toBe(2);
    expect(res.body.data.order.total).toBe(29.99 * 2);
    expect(res.body.data.order.status).toBe('placed');
  });

  it('rejects out-of-stock quantity', async () => {
    const token = await registerAndGetToken(`lowstock-${Date.now()}@example.com`);
    const product = await createProduct({ stock: 1 });

    const res = await request(app)
      .post('/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        items: [{ productId: product._id.toString(), quantity: 5 }],
        shippingAddress,
        paymentMethod: 'card',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.message).toMatch(/stock/i);
  });

  it('rejects empty items array', async () => {
    const token = await registerAndGetToken(`empty-${Date.now()}@example.com`);

    const res = await request(app)
      .post('/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ items: [], shippingAddress, paymentMethod: 'card' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('decrements product stock on order', async () => {
    const token = await registerAndGetToken(`stockdec-${Date.now()}@example.com`);
    const product = await createProduct({ stock: 10 });

    await request(app)
      .post('/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        items: [{ productId: product._id.toString(), quantity: 3 }],
        shippingAddress,
        paymentMethod: 'card',
      });

    const updated = await Product.findById(product._id);
    expect(updated!.stock).toBe(7);
  });
});

describe('GET /orders', () => {
  it('returns user orders', async () => {
    const token = await registerAndGetToken(`listbuyer-${Date.now()}@example.com`);
    const product = await createProduct({ name: 'List Order Product' });

    await request(app)
      .post('/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        items: [{ productId: product._id.toString(), quantity: 1 }],
        shippingAddress,
        paymentMethod: 'card',
      });

    const res = await request(app).get('/orders').set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.orders).toHaveLength(1);
    expect(res.body.data.orders[0].items[0].name).toBe('List Order Product');
  });
});

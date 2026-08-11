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

async function registerAndGetToken(email: string): Promise<string> {
  await request(app).post('/auth/register').send({
    email,
    password: 'Pass123!',
    firstName: 'Test',
    lastName: 'User',
  });
  const user = await User.findOne({ email: email.toLowerCase() }).select('+otp');
  const otp = user?.otp;
  const res = await request(app)
    .post('/auth/verify-email')
    .send({ email, otp });
  return res.body.data.accessToken;
}

async function createProduct(overrides: Partial<IProduct> = {}) {
  return Product.create({
    name: 'Review Product',
    slug: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    description: 'Test description',
    price: 29.99,
    costPrice: 15,
    retailPrice: 29.99,
    category: new mongoose.Types.ObjectId().toString(),
    stock: 10,
    status: 'active',
    images: [{ url: 'https://example.com/img.jpg', publicId: 'test/img' }],
    brand: 'TestBrand',
    sku: `REV-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    sellerId: new mongoose.Types.ObjectId(),
    ...overrides,
  });
}

async function placeOrder(token: string, productId: string) {
  return request(app)
    .post('/orders')
    .set('Authorization', `Bearer ${token}`)
    .send({
      items: [{ productId, quantity: 1 }],
      shippingAddress,
      paymentMethod: 'card',
    });
}

afterEach(async () => {
  await mongoose.connection.dropDatabase();
});

describe('POST /reviews', () => {
  it('requires authentication', async () => {
    const product = await createProduct();

    const res = await request(app).post('/reviews').send({
      productId: product._id.toString(),
      rating: 5,
      comment: 'Great product!',
    });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('rejects reviews for products the user has not purchased', async () => {
    const token = await registerAndGetToken(`nobuy-${Date.now()}@example.com`);
    const product = await createProduct();

    const res = await request(app).post('/reviews').set('Authorization', `Bearer ${token}`).send({
      productId: product._id.toString(),
      rating: 5,
      comment: 'Great product!',
    });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.message).toMatch(/purchased/i);
  });

  it('rejects invalid rating values', async () => {
    const token = await registerAndGetToken(`badrating-${Date.now()}@example.com`);
    const product = await createProduct();
    await placeOrder(token, product._id.toString());

    const res = await request(app).post('/reviews').set('Authorization', `Bearer ${token}`).send({
      productId: product._id.toString(),
      rating: 10,
      comment: 'Great product!',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('creates a review for a verified purchaser', async () => {
    const token = await registerAndGetToken(`buyer-${Date.now()}@example.com`);
    const product = await createProduct();
    await placeOrder(token, product._id.toString());

    const res = await request(app).post('/reviews').set('Authorization', `Bearer ${token}`).send({
      productId: product._id.toString(),
      rating: 5,
      comment: 'Absolutely love it!',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.review.rating).toBe(5);
    expect(res.body.data.review.comment).toBe('Absolutely love it!');
  });

  it('rejects a duplicate review from the same user', async () => {
    const token = await registerAndGetToken(`dup-${Date.now()}@example.com`);
    const product = await createProduct();
    await placeOrder(token, product._id.toString());

    await request(app).post('/reviews').set('Authorization', `Bearer ${token}`).send({
      productId: product._id.toString(),
      rating: 4,
      comment: 'First review',
    });

    const res = await request(app).post('/reviews').set('Authorization', `Bearer ${token}`).send({
      productId: product._id.toString(),
      rating: 5,
      comment: 'Second review',
    });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.error.message).toMatch(/already reviewed/i);
  });

  it('updates the product rating when a review is added', async () => {
    const token = await registerAndGetToken(`rated-${Date.now()}@example.com`);
    const product = await createProduct({ rating: 0, reviewCount: 0 });
    await placeOrder(token, product._id.toString());

    await request(app).post('/reviews').set('Authorization', `Bearer ${token}`).send({
      productId: product._id.toString(),
      rating: 4,
      comment: 'Nice!',
    });

    const updated = await Product.findById(product._id);
    expect(updated!.rating).toBe(4);
    expect(updated!.reviewCount).toBe(1);
  });
});

describe('GET /reviews/product/:id', () => {
  it('returns all reviews for a product', async () => {
    const buyerA = await registerAndGetToken(`listed-a-${Date.now()}@example.com`);
    const buyerB = await registerAndGetToken(`listed-b-${Date.now()}@example.com`);
    const product = await createProduct();
    await placeOrder(buyerA, product._id.toString());
    await placeOrder(buyerB, product._id.toString());

    await request(app)
      .post('/reviews')
      .set('Authorization', `Bearer ${buyerA}`)
      .send({
        productId: product._id.toString(),
        rating: 5,
        comment: 'First review',
      });

    await request(app).post('/reviews').set('Authorization', `Bearer ${buyerB}`).send({
      productId: product._id.toString(),
      rating: 3,
      comment: 'Second review',
    });

    const res = await request(app).get(`/reviews/product/${product._id}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.reviews).toHaveLength(2);
  });

  it('returns an empty list when no reviews exist', async () => {
    const product = await createProduct();

    const res = await request(app).get(`/reviews/product/${product._id}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.reviews).toHaveLength(0);
  });
});

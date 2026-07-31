import 'dotenv/config';
import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../app';
import { Product } from '../models/Product';

beforeAll(async () => {
  await mongoose.connection.dropDatabase();
});

afterAll(async () => {
  await mongoose.disconnect();
});

describe('Image upload', () => {
  it('uploads an image to a product', async () => {
    const registerRes = await request(app).post('/auth/register').send({
      email: 'uploader@test.com',
      password: 'Pass1234!',
      role: 'seller',
      firstName: 'Upload',
      lastName: 'Seller',
    });
    expect(registerRes.body.success).toBe(true);

    const loginRes = await request(app)
      .post('/auth/login')
      .send({ email: 'uploader@test.com', password: 'Pass1234!' });
    expect(loginRes.body.success).toBe(true);
    const token = loginRes.body.data.accessToken;

    const createRes = await request(app)
      .post('/seller/products')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Image Product',
        price: 9.99,
        stock: 5,
        category: 'Electronics',
      });
    expect(createRes.body.success).toBe(true);
    const productId = createRes.body.data.product._id;

    const imageBuffer = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    );

    const uploadRes = await request(app)
      .post(`/seller/products/${productId}/images`)
      .set('Authorization', `Bearer ${token}`)
      .attach('images', imageBuffer, 'test.png');

    expect(uploadRes.status).toBe(200);
    expect(uploadRes.body.success).toBe(true);
    expect(uploadRes.body.data.product.images).toBeInstanceOf(Array);
    expect(uploadRes.body.data.product.images.length).toBeGreaterThan(0);
    expect(uploadRes.body.data.product.images[0]).toMatch(/^https?:\/\/.+/);

    const product = await Product.findById(productId);
    expect(product).not.toBeNull();
    expect(product!.images.length).toBeGreaterThan(0);
  });
});

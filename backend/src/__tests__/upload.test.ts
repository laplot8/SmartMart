import 'dotenv/config';

// The upload path calls the real Cloudinary API, which needs live account
// credentials this test suite doesn't (and shouldn't) depend on — CI has no
// CLOUDINARY_* secrets configured, so this stands in a fake upload result
// shaped like Cloudinary's response, keeping the rest of the flow (auth,
// product creation, DB persistence, response shape) exercised for real.
jest.mock('../config/cloudinary', () => ({
  __esModule: true,
  default: {
    uploader: {
      upload: jest.fn().mockResolvedValue({
        secure_url: 'https://res.cloudinary.com/demo/image/upload/test-upload.png',
        public_id: 'smartmart/products/test-upload',
      }),
      destroy: jest.fn().mockResolvedValue({ result: 'ok' }),
    },
  },
}));

import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../app';
import { Product } from '../models/Product';
import { User } from '../models/User';

beforeAll(async () => {
  await mongoose.connection.dropDatabase();
});

afterAll(async () => {
  await mongoose.disconnect();
});

const imageBuffer = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const registerAndLoginSeller = async (email: string): Promise<string> => {
  const registerRes = await request(app).post('/auth/register').send({
    email,
    password: 'Pass1234!',
    firstName: 'Upload',
    lastName: 'Seller',
  });
  expect(registerRes.body.success).toBe(true);

  const uploaderUser = await User.findOne({ email }).select('+otp');
  await request(app).post('/auth/verify-email').send({ email, otp: uploaderUser?.otp }).expect(200);

  // Seller access now only comes via the application+approval flow — for
  // this test (which is about image upload, not that flow), promote the
  // account directly rather than exercising the whole approval process.
  await User.updateOne({ email }, { role: 'seller' });

  const loginRes = await request(app).post('/auth/login').send({ email, password: 'Pass1234!' });
  expect(loginRes.body.success).toBe(true);
  return loginRes.body.data.accessToken;
};

describe('Image upload', () => {
  it('creates a product with its photos in one atomic request', async () => {
    const token = await registerAndLoginSeller('uploader@test.com');

    const createRes = await request(app)
      .post('/seller/products')
      .set('Authorization', `Bearer ${token}`)
      .field('name', 'Image Product')
      .field('description', 'An image test product')
      .field('costPrice', '5')
      .field('retailPrice', '9.99')
      .field('stock', '5')
      .field('category', 'Electronics')
      .field('brand', 'TestBrand')
      .attach('images', imageBuffer, 'test.png');

    expect(createRes.status).toBe(201);
    expect(createRes.body.success).toBe(true);
    expect(createRes.body.data.product.images).toBeInstanceOf(Array);
    expect(createRes.body.data.product.images.length).toBeGreaterThan(0);
    expect(createRes.body.data.product.images[0].url).toMatch(/^https?:\/\/.+/);
    expect(createRes.body.data.product.images[0].publicId).toBeTruthy();

    const product = await Product.findById(createRes.body.data.product._id);
    expect(product).not.toBeNull();
    expect(product!.images.length).toBeGreaterThan(0);
    expect(product!.images[0].publicId).toBeTruthy();
  });

  it('rejects product creation with no photo, and creates nothing', async () => {
    const token = await registerAndLoginSeller('no-photo-uploader@test.com');
    const productCountBefore = await Product.countDocuments({});

    const createRes = await request(app)
      .post('/seller/products')
      .set('Authorization', `Bearer ${token}`)
      .field('name', 'Photo-less Product')
      .field('description', 'Should never be created')
      .field('costPrice', '5')
      .field('retailPrice', '9.99')
      .field('stock', '5')
      .field('category', 'Electronics')
      .field('brand', 'TestBrand');

    expect(createRes.status).toBe(400);
    expect(createRes.body.success).toBe(false);
    expect(await Product.countDocuments({})).toBe(productCountBefore);
  });

  it('adds a photo to an already-existing product via the images endpoint', async () => {
    const token = await registerAndLoginSeller('add-photo-uploader@test.com');

    const createRes = await request(app)
      .post('/seller/products')
      .set('Authorization', `Bearer ${token}`)
      .field('name', 'Second Photo Product')
      .field('description', 'Gets a second photo added later')
      .field('costPrice', '5')
      .field('retailPrice', '9.99')
      .field('stock', '5')
      .field('category', 'Electronics')
      .field('brand', 'TestBrand')
      .attach('images', imageBuffer, 'test.png');
    const productId = createRes.body.data.product._id;

    const uploadRes = await request(app)
      .post(`/seller/products/${productId}/images`)
      .set('Authorization', `Bearer ${token}`)
      .attach('images', imageBuffer, 'test2.png');

    expect(uploadRes.status).toBe(200);
    expect(uploadRes.body.data.product.images.length).toBeGreaterThan(1);
  });
});

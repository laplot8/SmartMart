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

describe('Image upload', () => {
  it('uploads an image to a product', async () => {
    const registerRes = await request(app).post('/auth/register').send({
      email: 'uploader@test.com',
      password: 'Pass1234!',
      firstName: 'Upload',
      lastName: 'Seller',
    });
    expect(registerRes.body.success).toBe(true);

    const uploaderUser = await User.findOne({ email: 'uploader@test.com' }).select('+otp');
    await request(app)
      .post('/auth/verify-email')
      .send({ email: 'uploader@test.com', otp: uploaderUser?.otp })
      .expect(200);

    // Seller access now only comes via the application+approval flow — for
    // this test (which is about image upload, not that flow), promote the
    // account directly rather than exercising the whole approval process.
    await User.updateOne({ email: 'uploader@test.com' }, { role: 'seller' });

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
        description: 'An image test product',
        costPrice: 5,
        retailPrice: 9.99,
        stock: 5,
        category: 'Electronics',
        brand: 'TestBrand',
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
    expect(uploadRes.body.data.product.images[0].url).toMatch(/^https?:\/\/.+/);
    expect(uploadRes.body.data.product.images[0].publicId).toBeTruthy();

    const product = await Product.findById(productId);
    expect(product).not.toBeNull();
    expect(product!.images.length).toBeGreaterThan(0);
    expect(product!.images[0].publicId).toBeTruthy();
  });
});

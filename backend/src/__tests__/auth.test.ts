import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../app';
import { User } from '../models/User';

const testUser = {
  email: 'testuser@example.com',
  password: 'StrongPass123!',
  firstName: 'Test',
  lastName: 'User',
};

let refreshTokenValue: string;

afterEach(async () => {
  await mongoose.connection.dropDatabase();
});

const getOtpForEmail = async (email: string): Promise<string> => {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+otp');
  if (!user?.otp) throw new Error(`No OTP found for ${email}`);
  return user.otp;
};

/** Registers a user and completes OTP verification, returning the verify-email response body. */
const registerAndVerify = async (user: typeof testUser & { role?: string }) => {
  await request(app).post('/auth/register').send(user);
  const otp = await getOtpForEmail(user.email);
  const res = await request(app)
    .post('/auth/verify-email')
    .send({ email: user.email, otp })
    .expect(200);
  return res.body;
};

describe('POST /auth/register', () => {
  it('registers a new user without issuing a session', async () => {
    const res = await request(app).post('/auth/register').send(testUser).expect(201);

    expect(res.body.success).toBe(true);
    expect(res.body.data.user).toMatchObject({
      email: testUser.email,
      firstName: testUser.firstName,
      lastName: testUser.lastName,
      role: 'customer',
    });
    expect(res.body.data.accessToken).toBeUndefined();
    expect(res.body.data.refreshToken).toBeUndefined();
  });

  it('rejects duplicate email with 409', async () => {
    await request(app).post('/auth/register').send(testUser);
    const res = await request(app).post('/auth/register').send(testUser).expect(409);

    expect(res.body.success).toBe(false);
    expect(res.body.error.message).toMatch(/already registered/i);
  });

  it('rejects missing required fields', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ email: 'incomplete@example.com' })
      .expect(400);

    expect(res.body.success).toBe(false);
  });

  it('ignores a requested seller role — registration always creates a customer', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ ...testUser, email: 'seller@example.com', role: 'seller' })
      .expect(201);

    expect(res.body.data.user.role).toBe('customer');
  });
});

describe('POST /auth/verify-email', () => {
  it('verifies the OTP and returns a session', async () => {
    const body = await registerAndVerify(testUser);

    expect(body.success).toBe(true);
    expect(body.data.user.email).toBe(testUser.email);
    expect(body.data.accessToken).toBeDefined();
    expect(body.data.refreshToken).toBeDefined();
  });

  it('rejects an incorrect OTP', async () => {
    await request(app).post('/auth/register').send(testUser);
    const res = await request(app)
      .post('/auth/verify-email')
      .send({ email: testUser.email, otp: '000000' })
      .expect(400);

    expect(res.body.success).toBe(false);
  });
});

describe('POST /auth/login', () => {
  it('rejects login before email is verified', async () => {
    await request(app).post('/auth/register').send(testUser);
    const res = await request(app)
      .post('/auth/login')
      .send({ email: testUser.email, password: testUser.password })
      .expect(403);

    expect(res.body.success).toBe(false);
    expect(res.body.error.message).toMatch(/verify your email/i);
  });

  it('logs in with valid credentials once verified', async () => {
    await registerAndVerify(testUser);

    const res = await request(app)
      .post('/auth/login')
      .send({ email: testUser.email, password: testUser.password })
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe(testUser.email);
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.refreshToken).toBeDefined();

    refreshTokenValue = res.body.data.refreshToken;
  });

  it('rejects wrong password with 401', async () => {
    await registerAndVerify(testUser);
    const res = await request(app)
      .post('/auth/login')
      .send({ email: testUser.email, password: 'wrongpassword' })
      .expect(401);

    expect(res.body.success).toBe(false);
    expect(res.body.error.message).toMatch(/invalid credentials/i);
  });

  it('rejects non-existent email with 401', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'nobody@example.com', password: testUser.password })
      .expect(401);

    expect(res.body.success).toBe(false);
  });
});

describe('POST /auth/refresh', () => {
  beforeEach(async () => {
    const body = await registerAndVerify(testUser);
    refreshTokenValue = body.data.refreshToken;
  });

  it('returns a new access token', async () => {
    const res = await request(app)
      .post('/auth/refresh')
      .send({ refreshToken: refreshTokenValue })
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeDefined();
    expect(typeof res.body.data.accessToken).toBe('string');
  });

  it('rejects missing refresh token', async () => {
    const res = await request(app).post('/auth/refresh').send({}).expect(400);

    expect(res.body.success).toBe(false);
  });
});

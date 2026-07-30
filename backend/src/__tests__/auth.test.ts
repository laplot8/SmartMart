import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../app';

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

describe('POST /auth/register', () => {
  it('registers a new user and returns tokens', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send(testUser)
      .expect(201);

    expect(res.body.success).toBe(true);
    expect(res.body.data.user).toMatchObject({
      email: testUser.email,
      firstName: testUser.firstName,
      lastName: testUser.lastName,
      role: 'customer',
    });
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.refreshToken).toBeDefined();
  });

  it('rejects duplicate email with 409', async () => {
    await request(app).post('/auth/register').send(testUser);
    const res = await request(app)
      .post('/auth/register')
      .send(testUser)
      .expect(409);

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

  it('allows registering as a seller', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ ...testUser, email: 'seller@example.com', role: 'seller' })
      .expect(201);

    expect(res.body.data.user.role).toBe('seller');
  });
});

describe('POST /auth/login', () => {
  beforeEach(async () => {
    await request(app).post('/auth/register').send(testUser);
  });

  it('logs in with valid credentials', async () => {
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
    const res = await request(app).post('/auth/register').send(testUser);
    refreshTokenValue = res.body.data.refreshToken;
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
    const res = await request(app)
      .post('/auth/refresh')
      .send({})
      .expect(400);

    expect(res.body.success).toBe(false);
  });
});

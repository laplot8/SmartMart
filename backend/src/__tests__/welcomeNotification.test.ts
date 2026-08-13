import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../app';
import { User } from '../models/User';

async function registerAndVerify(email: string): Promise<{ token: string; userId: string }> {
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

afterEach(async () => {
  await mongoose.connection.dropDatabase();
});

// Regression coverage for a real bug: the welcome notification used to be
// dispatched entirely inside a setTimeout (delaying both the push AND the
// in-app DB write) to work around the client only registering its FCM
// device token after the auth response resolves. That meant the in-app
// notification/badge was invisible for the whole delay window — easy to
// mistake for "it never arrives" if nobody happens to check back later.
// The fix delays only the push half; the in-app notification must exist
// immediately, which is exactly what this test checks with no sleep/wait
// between verifying the account and reading notifications back.
describe('Welcome notification is visible immediately after registration', () => {
  it('creates the in-app "Welcome to SmartMart" notification without waiting out the push delay', async () => {
    const { token } = await registerAndVerify(`welcome-${Date.now()}@example.com`);

    const res = await request(app)
      .get('/notifications')
      .query({ target: 'user' })
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    const welcome = res.body.data.notifications.find(
      (n: { data?: { type?: string } }) => n.data?.type === 'welcome',
    );
    expect(welcome).toBeDefined();
    expect(welcome.title).toBe('Welcome to SmartMart');
  });
});

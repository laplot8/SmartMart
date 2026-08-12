import mongoose from 'mongoose';

beforeAll(async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI not set');
  await mongoose.connect(uri);
  // mongoose.connect() does not wait for background index builds — several
  // of this app's concurrency guards (e.g. the unique index on
  // CouponRedemption, the partial unique index on Withdrawal) are only
  // actually enforced once their index exists. Without this, a test (or a
  // freshly-deployed server handling its very first requests) can race
  // ahead of index creation and see the "protected" operation succeed
  // twice. syncIndexes() waits for every registered model's indexes to be
  // built before anything proceeds.
  await mongoose.connection.syncIndexes();
});

afterAll(async () => {
  await mongoose.disconnect();
});

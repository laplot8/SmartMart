import mongoose from 'mongoose';

beforeAll(async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI not set');
  await mongoose.connect(uri);
});

afterAll(async () => {
  await mongoose.disconnect();
});

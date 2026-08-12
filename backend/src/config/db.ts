import dns from 'dns';
import mongoose from 'mongoose';

if (process.env.NODE_ENV === 'production' && !process.env.MONGODB_URI) {
  throw new Error('MONGODB_URI must be set in production.');
}

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/smartmart';

// mongodb+srv:// needs a DNS SRV lookup before it can connect at all. Some
// networks hand out a resolver (e.g. a router's IPv6 link-local address)
// that Node's resolver can query for normal A/AAAA records but not SRV,
// which makes the srv:// scheme fail outright with ECONNREFUSED. Pointing
// at public resolvers sidesteps that regardless of whatever DNS the host
// network provides.
if (MONGODB_URI.startsWith('mongodb+srv://')) {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
}

export const connectDB = async (): Promise<void> => {
  try {
    const conn = await mongoose.connect(MONGODB_URI);
    // mongoose.connect() resolves once the connection is open, not once
    // every model's indexes have finished building in the background —
    // several concurrency guards in this app (the unique index on
    // CouponRedemption, the partial unique index on Withdrawal that blocks
    // duplicate pending withdrawal requests) only actually take effect once
    // their index exists. Waiting here means the server never starts
    // accepting requests during that build window.
    await mongoose.connection.syncIndexes();
    console.log(`MongoDB connected: ${conn.connection.host}`);
  } catch (error) {
    console.error('MongoDB connection error:', error);
    process.exit(1);
  }
};

mongoose.connection.on('error', (err) => {
  console.error('MongoDB connection error:', err);
});

mongoose.connection.on('disconnected', () => {
  console.log('MongoDB disconnected');
});

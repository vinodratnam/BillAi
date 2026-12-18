import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';

async function startServer() {
  await connectDB(env.MONGODB_URI);
  console.log('Connected to MongoDB');

  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`ClearBill AI server running on port ${env.PORT} (${env.NODE_ENV})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

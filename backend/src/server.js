
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';

import authRoutes from './routes/auth.js';
import listingRoutes from './routes/listings.js';
import collectionRoutes from './routes/collections.js';
import profileRoutes from './routes/profile.js';

const app = express();

app.use(helmet());

app.use(cors({
  origin: [
    'https://agri-grid-intelligence.vercel.app',
    'http://localhost:5173'
  ],
  credentials: true
}));
app.use(express.json({ limit: '1mb' }));

app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300
}));

let dbConnection;

async function connectDB() {
  if (mongoose.connection.readyState === 1) return;

  if (!dbConnection) {
    dbConnection = mongoose.connect(process.env.MONGODB_URI);
  }

  try {
    await dbConnection;
  } catch (error) {
    dbConnection = null;
    throw error;
  }
}

app.use(async (req, res, next) => {
  try {
    if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) {
      throw new Error('Missing required environment variables');
    }

    await connectDB();
    next();
  } catch (error) {
    console.error('Database connection failed:', error.message);
    res.status(500).json({ message: 'Backend database connection failed' });
  }
});

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    message: 'AgriGrid API is running'
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/listings', listingRoutes);
app.use('/api/collections', collectionRoutes);
app.use('/api/profile', profileRoutes);

app.use((err, req, res, next) => {
  console.error(err);

  res.status(err.status || 500).json({
    message: err.message || 'Internal server error'
  });
});

export default app;

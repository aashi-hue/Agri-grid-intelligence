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

// Security middleware
app.use(helmet());

// CORS configuration
app.use(cors({
  origin: [
    'https://agri-grid-intelligence.vercel.app',
    'http://localhost:5173'
  ],
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  credentials: true
}));

// Parse JSON requests
app.use(express.json({ limit: '1mb' }));

// Rate limiting
app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false
}));

// MongoDB connection
let dbConnection;

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return;
  }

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

// Health check (does not require database)
app.get('/api/health', (req, res) => {
  res.status(200).json({
    ok: true,
    message: 'AgriGrid API is running'
  });
});

// Database middleware
app.use('/api', async (req, res, next) => {
  try {
    if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) {
      throw new Error('Missing required environment variables');
    }

    await connectDB();
    next();
  } catch (error) {
    console.error('Database connection failed:', error.message);

    res.status(500).json({
      message: 'Backend database connection failed'
    });
  }
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/listings', listingRoutes);
app.use('/api/collections', collectionRoutes);
app.use('/api/profile', profileRoutes);

// Handle unknown API routes
app.use('/api', (req, res) => {
  res.status(404).json({
    message: 'API route not found'
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err);

  res.status(err.status || 500).json({
    message: err.message || 'Internal server error'
  });
});

// Export Express app for Vercel
export default app;
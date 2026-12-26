import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';

import authRoutes from './routes/auth.js';
import listingRoutes from './routes/listings.js';
import collectionRoutes from './routes/collections.js';
import profileRoutes from './routes/profile.js';
import adminRoutes from './routes/admin.js';
import matchingRoutes from './routes/matching.js';
import mapRoutes from './routes/map.js';
import traceRoutes from './routes/trace.js';
import feedbackRoutes from './routes/feedback.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const allowedOrigins = new Set([
  'https://khetrix.cv',
  'https://www.khetrix.cv',
  'https://agri-grid-intelligence.vercel.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  ...(process.env.CLIENT_ORIGIN || '').split(',').map(value => value.trim()).filter(Boolean)
]);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true);
    return callback(null, false);
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
  credentials: true,
  maxAge: 86400
}));
app.use(express.json({ limit: '1mb' }));
app.use((req, res, next) => {
  const requestId = req.headers['x-request-id'] || randomUUID();
  req.requestId = String(requestId).slice(0, 100);
  res.setHeader('X-Request-ID', req.requestId);
  next();
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many requests. Please try again later.' }
});
const feedbackLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 8,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Thank you. Please wait before sending more feedback.' }
});
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 12,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts. Please wait and try again.' }
});
app.use('/api', apiLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/verify-email', authLimiter);
app.use('/api/auth/resend-verification', authLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/forgot-password', authLimiter);
app.use('/api/auth/reset-password', authLimiter);
app.use('/api/feedback', feedbackLimiter);

let connectionPromise;
async function connectDB() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not configured.');
  if (!connectionPromise) {
    connectionPromise = mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
      maxPoolSize: 10
    }).catch(error => {
      connectionPromise = null;
      throw error;
    });
  }
  await connectionPromise;
  return mongoose.connection;
}

// Readiness health check: verifies both the server and its MongoDB connection.
app.get('/api/health', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    await connectDB();
    return res.status(200).json({ ok: true, service: 'AgriGrid API', database: 'connected', timestamp: new Date().toISOString(), requestId: req.requestId });
  } catch (error) {
    console.error(JSON.stringify({ level: 'error', event: 'health_check_failed', requestId: req.requestId, message: error.message }));
    return res.status(503).json({ ok: false, service: 'AgriGrid API', database: 'unavailable', timestamp: new Date().toISOString(), requestId: req.requestId });
  }
});

app.use('/api', async (req, res, next) => {
  try {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
      const error = new Error('JWT_SECRET must be configured and contain at least 32 characters.');
      error.status = 503;
      throw error;
    }
    await connectDB();
    return next();
  } catch (error) {
    console.error(JSON.stringify({ level: 'error', event: 'database_connection_failed', requestId: req.requestId, message: error.message }));
    return res.status(error.status || 503).json({ message: 'The service is temporarily unavailable. Please try again later.', requestId: req.requestId });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/listings', listingRoutes);
app.use('/api/collections', collectionRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/matching', matchingRoutes);
app.use('/api/map', mapRoutes);
app.use('/api/trace', traceRoutes);
app.use('/api/feedback', feedbackRoutes);

app.use('/api', (req, res) => res.status(404).json({ message: 'API route not found.', requestId: req.requestId }));

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err.code === 11000 ? 409 : (Number.isInteger(err.status) ? err.status : (err.name === 'ValidationError' ? 400 : 500));
  console.error(JSON.stringify({
    level: 'error', event: 'request_failed', requestId: req.requestId,
    method: req.method, path: req.path, status, message: err.message
  }));
  return res.status(status).json({
    message: err.publicMessage || (status >= 500 ? 'An unexpected server error occurred. Please try again later.' : (status === 409 && err.code === 11000 ? 'This record already exists.' : err.message)),
    requestId: req.requestId
  });
});

if (process.env.NODE_ENV !== 'production' && process.env.VERCEL !== '1') {
  const port = Number(process.env.PORT) || 5001;
  app.listen(port, () => console.log(`AgriGrid API listening on port ${port}`));
}

export default app;

import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import User from '../models/user.js';
import { requireAuth } from '../middleware/auth.js';
import { sendEmail, otpEmail } from '../services/email.js';

const router = Router();
const publicRoles = ['Farmer', 'Aggregator', 'Transporter', 'Processor'];
const OTP_TTL_MS = 10 * 60 * 1000;

function createToken(user) {
  return jwt.sign({ sub: user._id.toString() }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    location: user.location,
    acceptedMaterials: user.acceptedMaterials,
    facilityName: user.facilityName,
    emailVerified: user.emailVerified,
    createdAt: user.createdAt
  };
}

function hashCode(code) {
  return createHash('sha256').update(String(code)).digest('hex');
}

function codeMatches(code, storedHash) {
  if (!storedHash) return false;
  const actual = Buffer.from(hashCode(code));
  const expected = Buffer.from(storedHash);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

async function deliverCode(user, purpose) {
  const code = String(randomInt(100000, 1000000));
  if (purpose === 'verification') {
    user.emailVerificationCodeHash = hashCode(code);
    user.emailVerificationExpiresAt = new Date(Date.now() + OTP_TTL_MS);
  } else {
    user.passwordResetCodeHash = hashCode(code);
    user.passwordResetExpiresAt = new Date(Date.now() + OTP_TTL_MS);
  }
  await user.save();
  const email = otpEmail(code, purpose);
  await sendEmail({ to: user.email, ...email });
}

// Create a standard user account. Admin access is granted only through the CLI promotion script.
router.post('/register', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').toLowerCase().trim();
    const password = String(req.body.password || '');
    const role = req.body.role;

    if (!name || name.length > 80 || !/^\S+@\S+\.\S+$/.test(email) || email.length > 254 || password.length < 8 || !publicRoles.includes(role)) {
      return res.status(400).json({ message: 'Enter a valid name, email, role and a password of at least 8 characters.' });
    }

    if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
      return res.status(503).json({ message: 'Email verification is not configured yet. An administrator must configure RESEND_API_KEY and EMAIL_FROM before new accounts can register.' });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({ message: 'An account with this email already exists. Log in or request a new verification code.' });
    }

    const user = await User.create({
      name,
      email,
      passwordHash: await bcrypt.hash(password, 12),
      role,
      emailVerified: false,
      isActive: true
    });

    try {
      await deliverCode(user, 'verification');
    } catch (error) {
      await User.deleteOne({ _id: user._id });
      throw error;
    }

    return res.status(202).json({ requiresEmailVerification: true, email, message: 'A verification code has been sent to your email.' });
  } catch (error) {
    next(error);
  }
});

router.post('/verify-email', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const code = String(req.body.code || '').trim();
    const user = await User.findOne({ email }).select('+emailVerificationCodeHash +emailVerificationExpiresAt');
    if (!user || user.emailVerified || !user.emailVerificationExpiresAt || user.emailVerificationExpiresAt < new Date() || !/^\d{6}$/.test(code) || !codeMatches(code, user.emailVerificationCodeHash)) {
      return res.status(400).json({ message: 'The verification code is invalid or expired. Request a new code and try again.' });
    }

    user.emailVerified = true;
    user.emailVerificationCodeHash = undefined;
    user.emailVerificationExpiresAt = undefined;
    user.lastLoginAt = new Date();
    await user.save();
    return res.json({ token: createToken(user), user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

router.post('/resend-verification', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const user = await User.findOne({ email }).select('+emailVerificationCodeHash +emailVerificationExpiresAt');
    if (!user || user.emailVerified) {
      return res.json({ message: 'If the account needs verification, a new code will be sent.' });
    }
    await deliverCode(user, 'verification');
    return res.json({ message: 'A new verification code has been sent.' });
  } catch (error) {
    next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const password = String(req.body.password || '');
    const user = await User.findOne({ email }).select('+passwordHash');

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ message: 'Email or password is incorrect.' });
    }
    if (!user.isActive) {
      return res.status(403).json({ message: 'This account has been disabled. Contact AgriGrid support.' });
    }
    if (!user.emailVerified) {
      return res.status(403).json({ message: 'Please verify your email address before logging in.' });
    }

    user.lastLoginAt = new Date();
    await user.save();
    return res.json({ token: createToken(user), user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

router.post('/forgot-password', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ message: 'Enter a valid email address.' });
    }
    const user = await User.findOne({ email, isActive: { $ne: false }, $or: [{ emailVerified: true }, { emailVerified: { $exists: false } }] }).select('+passwordResetCodeHash +passwordResetExpiresAt');
    if (user) await deliverCode(user, 'reset');
    return res.json({ message: 'If an active verified account exists for that email, a password reset code has been sent.' });
  } catch (error) {
    next(error);
  }
});

router.post('/reset-password', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const code = String(req.body.code || '').trim();
    const password = String(req.body.password || '');
    if (password.length < 8) return res.status(400).json({ message: 'New password must have at least 8 characters.' });

    const user = await User.findOne({ email, isActive: { $ne: false } }).select('+passwordHash +passwordResetCodeHash +passwordResetExpiresAt');
    if (!user || !user.passwordResetExpiresAt || user.passwordResetExpiresAt < new Date() || !/^\d{6}$/.test(code) || !codeMatches(code, user.passwordResetCodeHash)) {
      return res.status(400).json({ message: 'The reset code is invalid or expired. Request a new code and try again.' });
    }

    user.passwordHash = await bcrypt.hash(password, 12);
    user.passwordResetCodeHash = undefined;
    user.passwordResetExpiresAt = undefined;
    await user.save();
    return res.json({ message: 'Your password has been reset. You can now log in.' });
  } catch (error) {
    next(error);
  }
});

router.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

export default router;

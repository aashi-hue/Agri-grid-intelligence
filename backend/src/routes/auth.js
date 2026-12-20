
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

import User from '../models/user.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

function createToken(user) {
  return jwt.sign(
    { sub: user._id.toString() },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    location: user.location,
    acceptedMaterials: user.acceptedMaterials
  };
}

// REGISTER
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;

    if (
      !name?.trim() ||
      !email?.trim() ||
      !password ||
      password.length < 8 ||
      !['Farmer', 'Aggregator', 'Transporter', 'Processor'].includes(role)
    ) {
      return res.status(400).json({
        message: 'Enter all required details. Password must have at least 8 characters.'
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    const existingUser = await User.findOne({
      email: normalizedEmail
    });

    if (existingUser) {
      return res.status(409).json({
        message: 'An account with this email already exists.'
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role
    });

    res.status(201).json({
      token: createToken(user),
      user: publicUser(user)
    });

  } catch (error) {
    next(error);
  }
});

// LOGIN
router.post('/login', async (req, res, next) => {
  try {
    const email = req.body.email?.toLowerCase().trim();
    const password = req.body.password || '';

    const user = await User.findOne({ email });

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({
        message: 'Email or password is incorrect.'
      });
    }

    res.json({
      token: createToken(user),
      user: publicUser(user)
    });

  } catch (error) {
    next(error);
  }
});

// CURRENT USER
router.get('/me', requireAuth, (req, res) => {
  res.json({
    user: publicUser(req.user)
  });
});

export default router;

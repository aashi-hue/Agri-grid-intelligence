import { Router } from 'express';
import Feedback from '../models/feedback.js';

const router = Router();

router.post('/', async (req, res, next) => {
  try {
    // Honeypot field: silently accept bots without storing their submission.
    if (String(req.body.website || '').trim()) return res.status(202).json({ message: 'Thank you for your feedback.' });
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').toLowerCase().trim();
    const category = ['General', 'Bug report', 'Feature request', 'Support'].includes(req.body.category) ? req.body.category : 'General';
    const message = String(req.body.message || '').trim();
    if (!name || name.length > 80 || !/^\S+@\S+\.\S+$/.test(email) || email.length > 254 || message.length < 10 || message.length > 2000) {
      return res.status(400).json({ message: 'Enter your name, a valid email and feedback between 10 and 2,000 characters.' });
    }
    await Feedback.create({ name, email, category, message });
    res.status(201).json({ message: 'Thank you. Your feedback has been received.' });
  } catch (error) { next(error); }
});

export default router;

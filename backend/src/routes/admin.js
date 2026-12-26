import { Router } from 'express';
import mongoose from 'mongoose';
import User from '../models/user.js';
import Listing from '../models/listing.js';
import Feedback from '../models/feedback.js';
import AuditLog from '../models/auditLog.js';
import { requireAuth, allowRoles } from '../middleware/auth.js';

const router = Router();
const userRoles = ['Farmer', 'Aggregator', 'Transporter', 'Processor'];
const listingStatuses = ['Available', 'Requested', 'Collected', 'Received', 'Cancelled'];
const feedbackStatuses = ['Open', 'In review', 'Resolved'];

router.use(requireAuth, allowRoles('Admin'));

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function audit(req, action, targetType, targetId, details = '') {
  try {
    await AuditLog.create({
      actor: req.user._id,
      actorName: req.user.name,
      action,
      targetType,
      targetId: String(targetId || ''),
      details: String(details).slice(0, 500)
    });
  } catch (error) {
    console.error('Audit log write failed:', error.message);
  }
}

router.get('/overview', async (req, res, next) => {
  try {
    const days = Math.min(90, Math.max(7, Number(req.query.days) || 14));
    const todayStart = new Date();
    todayStart.setUTCHours(0, 0, 0, 0);
    const from = new Date(todayStart);
    from.setUTCDate(from.getUTCDate() - (days - 1));

    const [
      totalUsers, activeUsers, totalListings, availableListings,
      requestedListings, collectedListings, receivedListings,
      newUsersToday, roleCounts, dailyAcquisition, recentUsers,
      recentListings, openFeedback, recentActivity
    ] = await Promise.all([
      User.countDocuments({ role: { $ne: 'Admin' } }),
      User.countDocuments({ role: { $ne: 'Admin' }, $or: [{ isActive: true }, { isActive: { $exists: false } }] }),
      Listing.countDocuments(),
      Listing.countDocuments({ status: 'Available' }),
      Listing.countDocuments({ status: 'Requested' }),
      Listing.countDocuments({ status: 'Collected' }),
      Listing.countDocuments({ status: 'Received' }),
      User.countDocuments({ role: { $ne: 'Admin' }, createdAt: { $gte: todayStart } }),
      User.aggregate([
        { $match: { role: { $ne: 'Admin' } } },
        { $group: { _id: '$role', count: { $sum: 1 } } },
        { $sort: { _id: 1 } }
      ]),
      User.aggregate([
        { $match: { role: { $ne: 'Admin' }, createdAt: { $gte: from } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'UTC' } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } }
      ]),
      User.find({ role: { $ne: 'Admin' } }).select('name email role isActive emailVerified createdAt lastLoginAt').sort({ createdAt: -1 }).limit(8).lean(),
      Listing.find().select('material quantity unit location status farmerName createdAt').sort({ createdAt: -1 }).limit(8).lean(),
      Feedback.countDocuments({ status: { $ne: 'Resolved' } }),
      AuditLog.find().sort({ createdAt: -1 }).limit(10).lean()
    ]);

    const dailyMap = new Map(dailyAcquisition.map(item => [item._id, item.count]));
    const dailyUsers = Array.from({ length: days }, (_, index) => {
      const date = new Date(from);
      date.setUTCDate(from.getUTCDate() + index);
      const key = date.toISOString().slice(0, 10);
      return { date: key, count: dailyMap.get(key) || 0 };
    });
    const completed = receivedListings;
    const conversionRate = totalListings ? Number(((completed / totalListings) * 100).toFixed(1)) : 0;

    res.json({
      metrics: {
        totalUsers, activeUsers, totalListings, availableListings,
        requestedListings, collectedListings, receivedListings,
        newUsersToday, openFeedback, conversionRate
      },
      roleCounts,
      dailyUsers,
      recentUsers,
      recentListings,
      recentActivity
    });
  } catch (error) {
    next(error);
  }
});

router.get('/users', async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const clauses = [{ role: { $ne: 'Admin' } }];
    const role = String(req.query.role || '').trim();
    if (userRoles.includes(role)) clauses.push({ role });
    if (req.query.active === 'true') clauses.push({ $or: [{ isActive: true }, { isActive: { $exists: false } }] });
    if (req.query.active === 'false') clauses.push({ isActive: false });
    const search = String(req.query.search || '').trim().slice(0, 100);
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      clauses.push({ $or: [{ name: rx }, { email: rx }, { location: rx }] });
    }
    const filter = clauses.length === 1 ? clauses[0] : { $and: clauses };
    const [users, total] = await Promise.all([
      User.find(filter).select('name email role phone location acceptedMaterials isActive emailVerified createdAt lastLoginAt').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      User.countDocuments(filter)
    ]);
    const normalizedUsers = users.map(item => ({ ...item, isActive: item.isActive !== false, emailVerified: item.emailVerified !== false }));
    res.json({ users: normalizedUsers, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) {
    next(error);
  }
});

router.patch('/users/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid user ID.' });
    if (String(req.user._id) === req.params.id && req.body.isActive === false) {
      return res.status(400).json({ message: 'You cannot deactivate your own admin account.' });
    }
    const update = {};
    if (typeof req.body.isActive === 'boolean') update.isActive = req.body.isActive;
    if (req.body.role !== undefined) {
      if (!userRoles.includes(req.body.role)) return res.status(400).json({ message: 'Choose a valid non-admin role.' });
      update.role = req.body.role;
    }
    if (req.body.name !== undefined) {
      const name = String(req.body.name).trim();
      if (!name || name.length > 80) return res.status(400).json({ message: 'Name must contain 1–80 characters.' });
      update.name = name;
    }
    if (!Object.keys(update).length) return res.status(400).json({ message: 'No supported user changes were provided.' });
    const user = await User.findOneAndUpdate({ _id: req.params.id, role: { $ne: 'Admin' } }, { $set: update }, { new: true, runValidators: true })
      .select('name email role phone location isActive emailVerified createdAt lastLoginAt');
    if (!user) return res.status(404).json({ message: 'User not found.' });
    await audit(req, 'user.updated', 'User', user._id, JSON.stringify(update));
    res.json({ user });
  } catch (error) {
    next(error);
  }
});

router.get('/listings', async (req, res, next) => {
  try {
    const filter = {};
    const status = String(req.query.status || '').trim();
    if (listingStatuses.includes(status)) filter.status = status;
    const search = String(req.query.search || '').trim().slice(0, 100);
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ material: rx }, { location: rx }, { farmerName: rx }, { aggregatorName: rx }];
    }
    const listings = await Listing.find(filter).sort({ createdAt: -1 }).limit(300).lean();
    res.json({ listings });
  } catch (error) {
    next(error);
  }
});

router.patch('/listings/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid listing ID.' });
    const status = String(req.body.status || '');
    if (!listingStatuses.includes(status)) return res.status(400).json({ message: 'Choose a valid listing status.' });
    const listing = await Listing.findById(req.params.id);
    if (!listing) return res.status(404).json({ message: 'Listing not found.' });
    listing.status = status;
    listing.history.push({ status, by: req.user.name, byRole: 'Admin', note: 'Status updated by administrator' });
    await listing.save();
    await audit(req, 'listing.status_updated', 'Listing', listing._id, `Status set to ${status}`);
    res.json({ listing });
  } catch (error) {
    next(error);
  }
});

router.delete('/listings/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid listing ID.' });
    const listing = await Listing.findByIdAndDelete(req.params.id);
    if (!listing) return res.status(404).json({ message: 'Listing not found.' });
    await audit(req, 'listing.deleted', 'Listing', listing._id, `${listing.material} · ${listing.quantity} ${listing.unit}`);
    res.json({ message: 'Listing deleted.' });
  } catch (error) {
    next(error);
  }
});

router.get('/feedback', async (req, res, next) => {
  try {
    const status = String(req.query.status || '').trim();
    const filter = feedbackStatuses.includes(status) ? { status } : {};
    const feedback = await Feedback.find(filter).sort({ createdAt: -1 }).limit(300).lean();
    res.json({ feedback });
  } catch (error) {
    next(error);
  }
});

router.patch('/feedback/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid feedback ID.' });
    if (!feedbackStatuses.includes(req.body.status)) return res.status(400).json({ message: 'Choose a valid feedback status.' });
    const item = await Feedback.findByIdAndUpdate(req.params.id, { $set: { status: req.body.status } }, { new: true, runValidators: true });
    if (!item) return res.status(404).json({ message: 'Feedback not found.' });
    await audit(req, 'feedback.status_updated', 'Feedback', item._id, `Status set to ${item.status}`);
    res.json({ feedback: item });
  } catch (error) {
    next(error);
  }
});

export default router;

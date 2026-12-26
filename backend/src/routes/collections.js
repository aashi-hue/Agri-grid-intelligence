import { Router } from 'express';
import mongoose from 'mongoose';
import Listing from '../models/listing.js';
import User from '../models/user.js';
import { requireAuth, allowRoles } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.post('/:listingId/request', allowRoles('Aggregator'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.listingId)) return res.status(400).json({ message: 'Invalid listing ID.' });
    const listing = await Listing.findOneAndUpdate(
      { _id: req.params.listingId, status: 'Available' },
      { $set: { status: 'Requested', aggregator: req.user._id, aggregatorName: req.user.name, requestedAt: new Date() },
        $push: { history: { status: 'Requested', by: req.user.name, byRole: req.user.role, note: 'Collection requested by aggregator' } } },
      { new: true, runValidators: true }
    );
    if (!listing) return res.status(409).json({ message: 'This listing is no longer available. Refresh and try again.' });
    res.json({ listing });
  } catch (error) { next(error); }
});

router.get('/', allowRoles('Aggregator', 'Transporter', 'Processor'), async (req, res, next) => {
  try {
    let filter = {};
    if (req.user.role === 'Aggregator') filter.aggregator = req.user._id;
    if (req.user.role === 'Transporter') filter = { status: 'Requested', $or: [{ transporter: req.user._id }, { transporter: null }] };
    if (req.user.role === 'Processor') filter = { status: { $in: ['Collected', 'Received'] } };
    const listings = await Listing.find(filter).sort({ updatedAt: -1 }).limit(300).lean();
    res.json({ listings });
  } catch (error) { next(error); }
});

router.patch('/:listingId/assign', allowRoles('Aggregator'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.listingId) || !mongoose.isValidObjectId(req.body.transporterId)) {
      return res.status(400).json({ message: 'Choose a valid transporter account.' });
    }
    const transporter = await User.findOne({ _id: req.body.transporterId, role: 'Transporter', isActive: true });
    if (!transporter) return res.status(400).json({ message: 'Choose a valid active transporter account.' });
    const listing = await Listing.findOneAndUpdate(
      { _id: req.params.listingId, aggregator: req.user._id, status: 'Requested' },
      { $set: { transporter: transporter._id, transporterName: transporter.name },
        $push: { history: { status: 'Transporter assigned', by: req.user.name, byRole: req.user.role, note: `Assigned to ${transporter.name}` } } },
      { new: true, runValidators: true }
    );
    if (!listing) return res.status(404).json({ message: 'Collection request not found.' });
    res.json({ listing });
  } catch (error) { next(error); }
});

router.patch('/:listingId/collect', allowRoles('Transporter'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.listingId)) return res.status(400).json({ message: 'Invalid listing ID.' });
    const listing = await Listing.findOneAndUpdate(
      { _id: req.params.listingId, status: 'Requested', $or: [{ transporter: req.user._id }, { transporter: null }] },
      { $set: { status: 'Collected', transporter: req.user._id, transporterName: req.user.name, collectedAt: new Date() },
        $push: { history: { status: 'Collected', by: req.user.name, byRole: req.user.role, note: 'Material pickup marked complete' } } },
      { new: true, runValidators: true }
    );
    if (!listing) return res.status(409).json({ message: 'This pickup is no longer available to you.' });
    res.json({ listing });
  } catch (error) { next(error); }
});

router.patch('/:listingId/receive', allowRoles('Processor'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.listingId)) return res.status(400).json({ message: 'Invalid listing ID.' });
    const listing = await Listing.findOneAndUpdate(
      { _id: req.params.listingId, status: 'Collected' },
      { $set: { status: 'Received', receivedAt: new Date() },
        $push: { history: { status: 'Received', by: req.user.name, byRole: req.user.role, note: 'Processor confirmed material receipt' } } },
      { new: true, runValidators: true }
    );
    if (!listing) return res.status(409).json({ message: 'This material cannot be marked as received.' });
    res.json({ listing });
  } catch (error) { next(error); }
});

export default router;

import { Router } from 'express';
import mongoose from 'mongoose';
import Listing from '../models/listing.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid listing ID.' });
    const listing = await Listing.findById(req.params.id).lean();
    if (!listing) return res.status(404).json({ message: 'Listing not found.' });
    const userId = String(req.user._id);
    const visible = req.user.role === 'Admin'
      || (req.user.role === 'Farmer' && String(listing.farmer) === userId)
      || (req.user.role === 'Aggregator' && String(listing.aggregator) === userId)
      || (req.user.role === 'Transporter' && String(listing.transporter) === userId)
      || (req.user.role === 'Processor' && ['Collected', 'Received'].includes(listing.status) && (!(req.user.acceptedMaterials || []).length || req.user.acceptedMaterials.includes(listing.material)));
    if (!visible) return res.status(403).json({ message: 'You do not have access to this residue passport.' });
    res.json({
      lot: {
        id: listing._id,
        name: listing.material,
        quantity: listing.quantity,
        unit: listing.unit,
        location: listing.location,
        status: listing.status,
        farmerName: listing.farmerName,
        aggregatorName: listing.aggregatorName,
        transporterName: listing.transporterName
      },
      history: listing.history || []
    });
  } catch (error) { next(error); }
});

export default router;

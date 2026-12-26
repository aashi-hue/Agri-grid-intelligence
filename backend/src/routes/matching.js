import { Router } from 'express';
import Listing from '../models/listing.js';
import User from '../models/user.js';
import { requireAuth, allowRoles } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, allowRoles('Aggregator', 'Processor'));

function cellFor(listing) {
  if (Number.isFinite(listing.latitude) && Number.isFinite(listing.longitude)) {
    return `${Math.floor(listing.latitude * 10) / 10},${Math.floor(listing.longitude * 10) / 10}`;
  }
  return listing.location.toLowerCase().trim();
}

router.get('/suggestions', async (req, res, next) => {
  try {
    const processorMode = req.user.role === 'Processor';
    const accepted = (req.user.acceptedMaterials || []).map(x => x.toLowerCase());
    const filter = processorMode ? { status: 'Collected' } : { status: 'Available' };
    if (processorMode && accepted.length) filter.material = { $in: req.user.acceptedMaterials };
    const listings = await Listing.find(filter).sort({ createdAt: -1 }).limit(300).lean();
    const groups = new Map();
    for (const item of listings) {
      const cell = cellFor(item);
      const key = `${item.material.toLowerCase()}|${cell}`;
      if (!groups.has(key)) groups.set(key, { cell, material: item.material, quantity: 0, locations: new Set(), lot_ids: [], latitude: item.latitude, longitude: item.longitude });
      const group = groups.get(key);
      group.quantity += item.quantity;
      group.locations.add(item.location);
      group.lot_ids.push(String(item._id));
    }
    const suggestions = [...groups.values()].map(group => ({
      ...group,
      quantity: Number(group.quantity.toFixed(2)),
      locations: [...group.locations],
      reason: processorMode ? 'Collected material matching your intake profile.' : 'Available material grouped by compatible material and approximate location.',
      action: processorMode ? 'Review collected material' : 'Request collection',
      canRequest: !processorMode
    })).sort((a, b) => b.quantity - a.quantity).slice(0, 50);
    res.json({ suggestions });
  } catch (error) { next(error); }
});

router.get('/processors', allowRoles('Aggregator', 'Processor'), async (req, res, next) => {
  try {
    const material = String(req.query.material || '').trim();
    const quantity = Number(req.query.quantity || 0);
    const filter = { role: 'Processor', isActive: true };
    if (material) filter.acceptedMaterials = { $in: [material] };
    const processors = await User.find(filter).select('name facilityName location phone acceptedMaterials minQuantity maxQuantity').limit(100).lean();
    const matches = processors.filter(p => !quantity || (quantity >= (p.minQuantity || 0) && quantity <= (p.maxQuantity || Infinity))).map(p => ({
      id: p._id,
      facility_name: p.facilityName || p.name,
      location: p.location,
      reasons: [material && p.acceptedMaterials.includes(material) ? `Accepts ${material}` : 'Registered processor', quantity ? `Intake range ${p.minQuantity || 0}–${p.maxQuantity || 'unlimited'} tonnes` : ''] .filter(Boolean)
    }));
    res.json({ matches, processors: matches });
  } catch (error) { next(error); }
});

export default router;

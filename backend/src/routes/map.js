import { Router } from 'express';
import Listing from '../models/listing.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/supply', async (req, res, next) => {
  try {
    const clauses = [{ status: 'Available' }, { latitude: { $type: 'number' } }, { longitude: { $type: 'number' } }];
    if (req.user.role === 'Farmer') clauses.push({ farmer: req.user._id });
    const listings = await Listing.find({ $and: clauses }).select('material quantity latitude longitude').limit(2000).lean();
    const groups = new Map();
    for (const item of listings) {
      const south = Math.floor(item.latitude * 10) / 10;
      const west = Math.floor(item.longitude * 10) / 10;
      const cell = `${south.toFixed(1)},${west.toFixed(1)}`;
      if (!groups.has(cell)) groups.set(cell, { cell, south, west, quantity: 0, materials: {} });
      const group = groups.get(cell);
      group.quantity += item.quantity;
      group.materials[item.material] = (group.materials[item.material] || 0) + item.quantity;
    }
    const supply = [...groups.values()].map(group => ({
      cell: group.cell,
      quantity: Number(group.quantity.toFixed(2)),
      materials: Object.fromEntries(Object.entries(group.materials).map(([key, value]) => [key, Number(value.toFixed(2))])),
      boundary: [[group.south, group.west], [group.south, group.west + 0.1], [group.south + 0.1, group.west + 0.1], [group.south + 0.1, group.west]]
    }));
    res.json({ supply, zones: supply.length, note: 'Approximate 0.1-degree location clusters, not H3 hexagons or road-distance calculations.' });
  } catch (error) { next(error); }
});

export default router;

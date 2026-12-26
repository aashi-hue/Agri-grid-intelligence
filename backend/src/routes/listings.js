import { Router } from 'express';
import Listing from '../models/listing.js';
import { requireAuth, allowRoles } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

function escapeRegex(value) { return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

router.get('/', async (req, res, next) => {
  try {
    const clauses = [];
    if (req.user.role === 'Farmer') clauses.push({ farmer: req.user._id });
    if (req.user.role === 'Transporter') clauses.push({ $or: [{ transporter: req.user._id }, { status: 'Requested', transporter: null }] });
    if (req.user.role === 'Processor') clauses.push({ status: { $in: ['Collected', 'Received'] } });
    if (req.query.status) clauses.push({ status: String(req.query.status).slice(0, 30) });
    if (req.query.material) clauses.push({ material: String(req.query.material).slice(0, 80) });
    const search = String(req.query.search || '').trim().slice(0, 100);
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      clauses.push({ $or: [{ material: rx }, { location: rx }, { farmerName: rx }] });
    }
    const filter = clauses.length ? { $and: clauses } : {};
    const listings = await Listing.find(filter).sort({ createdAt: -1 }).limit(300).lean();
    res.json({ listings });
  } catch (error) { next(error); }
});

router.post('/', allowRoles('Farmer'), async (req, res, next) => {
  try {
    const material = String(req.body.material || req.body.name || '').trim();
    const location = String(req.body.location || '').trim();
    const quantity = Number(req.body.quantity);
    const unit = req.body.unit || 'tonnes';
    const availabilityDate = req.body.availabilityDate || req.body.date;
    const latitude = req.body.latitude ?? req.body.lat;
    const longitude = req.body.longitude ?? req.body.lng;
    const lat = latitude === '' || latitude === null || latitude === undefined ? undefined : Number(latitude);
    const lng = longitude === '' || longitude === null || longitude === undefined ? undefined : Number(longitude);

    if (!material || material.length > 80 || !location || location.length > 160 || !availabilityDate || !Number.isFinite(Date.parse(availabilityDate)) || !Number.isFinite(quantity) || quantity <= 0 || !['kg', 'tonnes'].includes(unit)) {
      return res.status(400).json({ message: 'Please complete all required fields with a valid quantity, material and date.' });
    }
    if ((lat !== undefined && (!Number.isFinite(lat) || lat < -90 || lat > 90)) || (lng !== undefined && (!Number.isFinite(lng) || lng < -180 || lng > 180))) {
      return res.status(400).json({ message: 'Enter valid latitude and longitude coordinates.' });
    }

    const listing = await Listing.create({
      farmer: req.user._id,
      farmerName: req.user.name,
      material,
      quantity,
      unit,
      location,
      latitude: lat,
      longitude: lng,
      availabilityDate: new Date(availabilityDate),
      qualityNotes: String(req.body.qualityNotes ?? req.body.notes ?? '').slice(0, 500),
      moisture: req.body.moisture === null || req.body.moisture === '' || req.body.moisture === undefined ? undefined : Number(req.body.moisture),
      history: [{ status: 'Available', by: req.user.name, byRole: req.user.role, note: 'Residue listing created' }]
    });
    res.status(201).json({ listing });
  } catch (error) { next(error); }
});

export default router;

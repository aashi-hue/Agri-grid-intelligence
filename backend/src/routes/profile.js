import { Router } from 'express';
import { requireAuth, allowRoles } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/', (req, res) => {
  res.json({ profile: {
    name: req.user.name,
    phone: req.user.phone,
    location: req.user.location,
    acceptedMaterials: req.user.acceptedMaterials,
    facilityName: req.user.facilityName,
    minQuantity: req.user.minQuantity,
    maxQuantity: req.user.maxQuantity,
    latitude: req.user.latitude,
    longitude: req.user.longitude
  } });
});

router.patch('/', allowRoles('Processor'), async (req, res, next) => {
  try {
    const phone = String(req.body.phone || '').trim().slice(0, 30);
    const location = String(req.body.location || '').trim().slice(0, 120);
    const facilityName = String(req.body.facilityName || req.body.facility_name || req.user.facilityName || req.user.name).trim().slice(0, 100);
    const acceptedMaterials = req.body.acceptedMaterials ?? req.body.accepted_materials ?? req.user.acceptedMaterials;
    const minQuantity = Number(req.body.minQuantity ?? req.body.min_quantity ?? req.user.minQuantity ?? 0);
    const maxQuantity = Number(req.body.maxQuantity ?? req.body.max_quantity ?? req.user.maxQuantity ?? 100000);
    const latInput = req.body.latitude ?? req.body.lat;
    const lngInput = req.body.longitude ?? req.body.lng;
    const latitude = latInput === '' || latInput === undefined ? undefined : Number(latInput);
    const longitude = lngInput === '' || lngInput === undefined ? undefined : Number(lngInput);

    if (!location || !Array.isArray(acceptedMaterials) || acceptedMaterials.length > 30 || acceptedMaterials.some(x => typeof x !== 'string' || x.length > 60) || !Number.isFinite(minQuantity) || !Number.isFinite(maxQuantity) || minQuantity < 0 || maxQuantity < minQuantity) {
      return res.status(400).json({ message: 'Enter a valid location, material list and quantity range.' });
    }
    if ((latitude !== undefined && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) || (longitude !== undefined && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180))) {
      return res.status(400).json({ message: 'Enter valid facility coordinates.' });
    }

    req.user.phone = phone;
    req.user.location = location;
    req.user.facilityName = facilityName || req.user.name;
    req.user.acceptedMaterials = acceptedMaterials.map(x => x.trim()).filter(Boolean);
    req.user.minQuantity = minQuantity;
    req.user.maxQuantity = maxQuantity;
    if (latitude !== undefined) req.user.latitude = latitude;
    if (longitude !== undefined) req.user.longitude = longitude;
    await req.user.save();
    res.json({ profile: {
      name: req.user.name, phone: req.user.phone, location: req.user.location,
      facilityName: req.user.facilityName, acceptedMaterials: req.user.acceptedMaterials,
      minQuantity: req.user.minQuantity, maxQuantity: req.user.maxQuantity,
      latitude: req.user.latitude, longitude: req.user.longitude
    } });
  } catch (error) { next(error); }
});

export default router;

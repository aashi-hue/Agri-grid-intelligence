
import { Router } from 'express';

import Listing from '../models/listing.js';
import { requireAuth, allowRoles } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

// GET LISTINGS
router.get('/', async (req, res, next) => {
  try {
    const filter = {};

    if (req.user.role === 'Farmer') {
      filter.farmer = req.user._id;
    }

    if (req.user.role === 'Transporter') {
      filter.transporter = req.user._id;
    }

    if (req.query.status) {
      filter.status = req.query.status;
    }

    if (req.query.material) {
      filter.material = req.query.material;
    }

    if (req.query.search) {
      const search = req.query.search;

      filter.$or = [
        { material: { $regex: search, $options: 'i' } },
        { location: { $regex: search, $options: 'i' } },
        { farmerName: { $regex: search, $options: 'i' } }
      ];
    }

    const listings = await Listing.find(filter)
      .sort({ createdAt: -1 })
      .limit(300);

    res.json({ listings });

  } catch (error) {
    next(error);
  }
});

// CREATE LISTING
router.post('/', allowRoles('Farmer'), async (req, res, next) => {
  try {
    const {
      material,
      name,
      quantity,
      unit = 'tonnes',
      location,
      availabilityDate,
      date,
      qualityNotes,
      notes = ''
    } = req.body;

    const finalMaterial = material || name;
    const finalDate = availabilityDate || date;
    const finalNotes = qualityNotes ?? notes;

    if (
      !finalMaterial?.trim() ||
      !location?.trim() ||
      !finalDate ||
      !Number.isFinite(Number(quantity)) ||
      Number(quantity) <= 0 ||
      !['kg', 'tonnes'].includes(unit)
    ) {
      return res.status(400).json({
        message: 'Please complete all required fields with a valid quantity.'
      });
    }

    const listing = await Listing.create({
      farmer: req.user._id,
      farmerName: req.user.name,
      material: finalMaterial.trim(),
      quantity: Number(quantity),
      unit,
      location: location.trim(),
      availabilityDate: finalDate,
      qualityNotes: finalNotes
    });

    res.status(201).json({ listing });

  } catch (error) {
    next(error);
  }
});

export default router;

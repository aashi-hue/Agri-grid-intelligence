
import { Router } from 'express';

import { requireAuth, allowRoles } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

// PROCESSOR PROFILE
router.patch(
  '/',
  allowRoles('Processor'),
  async (req, res, next) => {
    try {
      const {
        phone = '',
        location = '',
        acceptedMaterials = []
      } = req.body;

      if (!Array.isArray(acceptedMaterials)) {
        return res.status(400).json({
          message: 'Accepted materials must be a list.'
        });
      }

      req.user.phone = String(phone).slice(0, 30);
      req.user.location = String(location).slice(0, 120);

      req.user.acceptedMaterials = acceptedMaterials
        .map(item => String(item).slice(0, 60))
        .slice(0, 30);

      await req.user.save();

      res.json({
        profile: {
          name: req.user.name,
          phone: req.user.phone,
          location: req.user.location,
          acceptedMaterials: req.user.acceptedMaterials
        }
      });

    } catch (error) {
      next(error);
    }
  }
);

export default router;

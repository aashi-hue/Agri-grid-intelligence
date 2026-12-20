
import { Router } from 'express';

import Listing from '../models/listing.js';
import User from '../models/user.js';
import { requireAuth, allowRoles } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

// AGGREGATOR REQUESTS COLLECTION
router.post(
  '/:listingId/request',
  allowRoles('Aggregator'),
  async (req, res, next) => {
    try {
      const listing = await Listing.findOneAndUpdate(
        {
          _id: req.params.listingId,
          status: 'Available'
        },
        {
          $set: {
            status: 'Requested',
            aggregator: req.user._id,
            aggregatorName: req.user.name,
            requestedAt: new Date()
          }
        },
        { new: true }
      );

      if (!listing) {
        return res.status(409).json({
          message: 'This listing is no longer available. Refresh and try again.'
        });
      }

      res.json({ listing });

    } catch (error) {
      next(error);
    }
  }
);

// VIEW COLLECTIONS
router.get(
  '/',
  allowRoles('Aggregator', 'Transporter', 'Processor'),
  async (req, res, next) => {
    try {
      let filter = {};

      if (req.user.role === 'Aggregator') {
        filter.aggregator = req.user._id;
      }

      if (req.user.role === 'Transporter') {
        filter.status = 'Requested';
        filter.$or = [
          { transporter: req.user._id },
          { transporter: null }
        ];
      }

      if (req.user.role === 'Processor') {
        filter.status = 'Collected';
      }

      const listings = await Listing.find(filter)
        .sort({ updatedAt: -1 })
        .limit(300);

      res.json({ listings });

    } catch (error) {
      next(error);
    }
  }
);

// AGGREGATOR ASSIGNS TRANSPORTER
router.patch(
  '/:listingId/assign',
  allowRoles('Aggregator'),
  async (req, res, next) => {
    try {
      const transporter = await User.findOne({
        _id: req.body.transporterId,
        role: 'Transporter'
      });

      if (!transporter) {
        return res.status(400).json({
          message: 'Choose a valid transporter account.'
        });
      }

      const listing = await Listing.findOneAndUpdate(
        {
          _id: req.params.listingId,
          aggregator: req.user._id,
          status: 'Requested'
        },
        {
          $set: {
            transporter: transporter._id,
            transporterName: transporter.name
          }
        },
        { new: true }
      );

      if (!listing) {
        return res.status(404).json({
          message: 'Collection request not found.'
        });
      }

      res.json({ listing });

    } catch (error) {
      next(error);
    }
  }
);

// TRANSPORTER MARKS PICKUP AS COLLECTED
router.patch(
  '/:listingId/collect',
  allowRoles('Transporter'),
  async (req, res, next) => {
    try {
      const listing = await Listing.findOneAndUpdate(
        {
          _id: req.params.listingId,
          status: 'Requested',
          $or: [
            { transporter: req.user._id },
            { transporter: null }
          ]
        },
        {
          $set: {
            status: 'Collected',
            transporter: req.user._id,
            transporterName: req.user.name,
            collectedAt: new Date()
          }
        },
        { new: true }
      );

      if (!listing) {
        return res.status(409).json({
          message: 'This pickup is no longer available to you.'
        });
      }

      res.json({ listing });

    } catch (error) {
      next(error);
    }
  }
);

export default router;

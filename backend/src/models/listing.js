
import mongoose from 'mongoose';

const listingSchema = new mongoose.Schema({

  farmer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },

  farmerName: {
    type: String,
    required: true
  },

  material: {
    type: String,
    required: true,
    trim: true
  },

  quantity: {
    type: Number,
    required: true,
    min: 0.01
  },

  unit: {
    type: String,
    enum: ['kg', 'tonnes'],
    default: 'tonnes'
  },

  location: {
    type: String,
    required: true,
    trim: true
  },

  availabilityDate: {
    type: Date,
    required: true
  },

  qualityNotes: {
    type: String,
    default: '',
    maxlength: 500
  },

  status: {
    type: String,
    enum: ['Available', 'Requested', 'Collected'],
    default: 'Available',
    index: true
  },

  aggregator: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },

  aggregatorName: {
    type: String,
    default: ''
  },

  transporter: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },

  transporterName: {
    type: String,
    default: ''
  },

  requestedAt: {
    type: Date,
    default: null
  },

  collectedAt: {
    type: Date,
    default: null
  }

}, { timestamps: true });

export default mongoose.model('Listing', listingSchema);

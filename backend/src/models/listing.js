import mongoose from 'mongoose';

const historySchema = new mongoose.Schema({
  status: { type: String, required: true },
  by: { type: String, required: true },
  byRole: { type: String, default: '' },
  at: { type: Date, default: Date.now },
  note: { type: String, default: '', maxlength: 300 }
}, { _id: false });

const listingSchema = new mongoose.Schema({
  farmer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  farmerName: { type: String, required: true },
  material: { type: String, required: true, trim: true, maxlength: 80 },
  quantity: { type: Number, required: true, min: 0.01 },
  unit: { type: String, enum: ['kg', 'tonnes'], default: 'tonnes' },
  location: { type: String, required: true, trim: true, maxlength: 160 },
  latitude: { type: Number, min: -90, max: 90 },
  longitude: { type: Number, min: -180, max: 180 },
  availabilityDate: { type: Date, required: true },
  qualityNotes: { type: String, default: '', maxlength: 500 },
  moisture: { type: Number, min: 0, max: 100 },
  status: { type: String, enum: ['Available', 'Requested', 'Collected', 'Received', 'Cancelled'], default: 'Available', index: true },
  aggregator: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  aggregatorName: { type: String, default: '' },
  transporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  transporterName: { type: String, default: '' },
  requestedAt: { type: Date, default: null },
  collectedAt: { type: Date, default: null },
  receivedAt: { type: Date, default: null },
  history: { type: [historySchema], default: [] }
}, { timestamps: true });

listingSchema.index({ status: 1, material: 1, createdAt: -1 });
listingSchema.index({ latitude: 1, longitude: 1 });

export default mongoose.model('Listing', listingSchema);

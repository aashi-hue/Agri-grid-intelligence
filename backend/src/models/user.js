import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  passwordHash: { type: String, required: true, select: false },
  role: {
    type: String,
    enum: ['Farmer', 'Aggregator', 'Transporter', 'Processor', 'Admin'],
    required: true,
    index: true
  },
  phone: { type: String, default: '', maxlength: 30 },
  location: { type: String, default: '', maxlength: 120 },
  acceptedMaterials: { type: [String], default: [] },
  facilityName: { type: String, default: '', maxlength: 100 },
  minQuantity: { type: Number, default: 0, min: 0 },
  maxQuantity: { type: Number, default: 100000, min: 0 },
  latitude: { type: Number, min: -90, max: 90 },
  longitude: { type: Number, min: -180, max: 180 },
  // Existing accounts remain usable; new registrations explicitly set this false.
  emailVerified: { type: Boolean, default: true, index: true },
  emailVerificationCodeHash: { type: String, select: false },
  emailVerificationExpiresAt: { type: Date, select: false },
  passwordResetCodeHash: { type: String, select: false },
  passwordResetExpiresAt: { type: Date, select: false },
  isActive: { type: Boolean, default: true, index: true },
  lastLoginAt: { type: Date, default: null }
}, { timestamps: true });

userSchema.index({ createdAt: -1 });

export default mongoose.model('User', userSchema);

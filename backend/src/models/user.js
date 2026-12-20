
import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 80
  },

  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },

  passwordHash: {
    type: String,
    required: true
  },

  role: {
    type: String,
    enum: ['Farmer', 'Aggregator', 'Transporter', 'Processor'],
    required: true
  },

  phone: {
    type: String,
    default: ''
  },

  location: {
    type: String,
    default: ''
  },

  acceptedMaterials: {
    type: [String],
    default: []
  }

}, { timestamps: true });

export default mongoose.model('User', userSchema);

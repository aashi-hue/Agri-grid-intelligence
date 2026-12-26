import mongoose from 'mongoose';

const feedbackSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
  category: { type: String, enum: ['General', 'Bug report', 'Feature request', 'Support'], default: 'General' },
  message: { type: String, required: true, trim: true, maxlength: 2000 },
  status: { type: String, enum: ['Open', 'In review', 'Resolved'], default: 'Open', index: true }
}, { timestamps: true });

export default mongoose.model('Feedback', feedbackSchema);

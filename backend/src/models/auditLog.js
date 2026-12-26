import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  actorName: { type: String, default: 'System' },
  action: { type: String, required: true, maxlength: 100 },
  targetType: { type: String, default: '' },
  targetId: { type: String, default: '' },
  details: { type: String, default: '', maxlength: 500 }
}, { timestamps: true });

auditLogSchema.index({ createdAt: -1 });
export default mongoose.model('AuditLog', auditLogSchema);

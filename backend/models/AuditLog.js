const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    action: { type: String, required: true, trim: true },
    actor: {
      userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
      email: { type: String, required: true, lowercase: true, trim: true },
      role: { type: String, enum: ['AUTHOR', 'EDITOR'], required: true },
    },
    entityType: { type: String, enum: ['USER', 'CONTENT', 'AUTH'], required: true },
    entityId: { type: String, required: true },
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
    at: { type: Date, default: Date.now, required: true },
  },
  { collection: 'audit_logs', versionKey: false },
);

auditLogSchema.index({ entityType: 1, entityId: 1, at: 1 });
auditLogSchema.index({ 'actor.userId': 1, at: -1 });

module.exports = mongoose.models.AuditLog || mongoose.model('AuditLog', auditLogSchema);

const mongoose = require('mongoose');

const revokedTokenSchema = new mongoose.Schema(
  {
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { timestamps: true, collection: 'revoked_tokens' },
);

module.exports = mongoose.models.RevokedToken ||
  mongoose.model('RevokedToken', revokedTokenSchema);

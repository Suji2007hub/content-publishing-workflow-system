const { createHash } = require('crypto');
const RevokedToken = require('../models/RevokedToken');

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

async function isRevoked(token) {
  return Boolean(await RevokedToken.exists({ tokenHash: hashToken(token) }));
}

async function revoke(token, expiresAt) {
  await RevokedToken.updateOne(
    { tokenHash: hashToken(token) },
    { $setOnInsert: { expiresAt } },
    { upsert: true },
  );
}

module.exports = { hashToken, isRevoked, revoke };

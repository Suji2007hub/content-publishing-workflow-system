const mongoose = require('mongoose');
const AuditLog = require('../models/AuditLog');

async function withAudit(operation, createEvent) {
  const session = await mongoose.startSession();
  let result;

  try {
    await session.withTransaction(async () => {
      result = await operation(session);
      if (result) {
        await AuditLog.create([createEvent(result)], { session });
      }
    });
    return result;
  } finally {
    await session.endSession();
  }
}

function actorFor(user) {
  return {
    userId: user.id || user._id,
    email: user.email,
    role: user.role,
  };
}

module.exports = { withAudit, actorFor };

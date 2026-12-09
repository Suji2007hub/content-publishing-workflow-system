const bcrypt = require('bcryptjs');
const User = require('../models/User');
const auditService = require('./auditService');

async function registerUser({ name, email, password, role }) {
  const passwordHash = await bcrypt.hash(password, 12);
  return auditService.withAudit(
    async (session) => {
      const [user] = await User.create(
        [{ name, email, passwordHash, role, active: true }],
        { session },
      );
      return user;
    },
    (user) => ({
      action: 'USER_REGISTERED',
      actor: auditService.actorFor(user),
      entityType: 'USER',
      entityId: user._id.toString(),
      details: { role: user.role },
    }),
  );
}

async function loginUser(email, password) {
  return auditService.withAudit(
    async (session) => {
      const user = await User.findOne({ email }).select('+passwordHash').session(session);
      if (!user || !user.active || !(await bcrypt.compare(password, user.passwordHash))) {
        return null;
      }

      user.lastLoginAt = new Date();
      await user.save({ session });
      return user;
    },
    (user) => ({
      action: 'LOGIN_SUCCESS',
      actor: auditService.actorFor(user),
      entityType: 'AUTH',
      entityId: user._id.toString(),
      details: { method: 'password' },
    }),
  );
}

module.exports = { registerUser, loginUser };

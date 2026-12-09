const bcrypt = require('bcryptjs');
const User = require('../models/User');

async function registerUser({ name, email, password, role }) {
  const passwordHash = await bcrypt.hash(password, 12);
  return User.create({ name, email, passwordHash, role });
}

async function loginUser(email, password) {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return null;
  }

  user.lastLoginAt = new Date();
  await user.save();
  return user;
}

module.exports = { registerUser, loginUser };

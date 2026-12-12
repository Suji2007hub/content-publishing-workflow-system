const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { AUTH_COOKIE_NAME } = require('../config/authCookie');
const tokenRevocationService = require('../services/tokenRevocationService');

async function authenticate(req, res, next) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];

  if (!token) {
    return res.status(401).json({ message: 'A valid authentication cookie is required' });
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
      return res.status(401).json({ message: 'Invalid or expired token' });
    }
    return next(error);
  }

  if (!payload.sub || !Number.isFinite(payload.exp)) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
  if (await tokenRevocationService.isRevoked(token)) {
    return res.status(401).json({ message: 'Token has been revoked' });
  }

  const user = await User.findById(payload.sub).select('name email role active');
  if (!user || !user.active) {
    return res.status(401).json({ message: 'Account is unavailable' });
  }

  req.user = {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    active: user.active,
  };
  return next();
}

module.exports = authenticate;

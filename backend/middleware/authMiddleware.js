const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { AUTH_COOKIE_NAME } = require('../config/authCookie');
const tokenRevocationService = require('../services/tokenRevocationService');

async function resolveUser(req) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];

  if (!token) {
    return { message: 'A valid authentication cookie is required' };
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
      return { message: 'Invalid or expired token' };
    }
    throw error;
  }

  if (!payload.sub || !Number.isFinite(payload.exp)) {
    return { message: 'Invalid or expired token' };
  }
  if (await tokenRevocationService.isRevoked(token)) {
    return { message: 'Token has been revoked' };
  }

  const user = await User.findById(payload.sub).select('name email role active');
  if (!user || !user.active) {
    return { message: 'Account is unavailable' };
  }

  return {
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      active: user.active,
    },
  };
}

async function authenticate(req, res, next) {
  try {
    const result = await resolveUser(req);
    if (!result.user) {
      return res.status(401).json({ message: result.message });
    }

    req.user = result.user;
    return next();
  } catch (error) {
    return next(error);
  }
}

async function optionalAuthenticate(req, res, next) {
  try {
    const result = await resolveUser(req);
    req.user = result.user || null;
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = authenticate;
module.exports.optional = optionalAuthenticate;

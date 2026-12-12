const { timingSafeEqual } = require('crypto');
const jwt = require('jsonwebtoken');
const { AUTH_COOKIE_NAME, AUTH_COOKIE_MAX_AGE_MS, AUTH_TOKEN_TTL_SECONDS, authCookieOptions } = require('../config/authCookie');
const tokenRevocationService = require('../services/tokenRevocationService');
const userService = require('../services/userService');

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    active: user.active,
  };
}

function createToken(user) {
  return jwt.sign(
    { role: user.role, name: user.name },
    process.env.JWT_SECRET,
    { subject: user._id.toString(), expiresIn: AUTH_TOKEN_TTL_SECONDS },
  );
}

function sendAuthenticatedUser(res, user, status = 200) {
  res.cookie(AUTH_COOKIE_NAME, createToken(user), {
    ...authCookieOptions,
    maxAge: AUTH_COOKIE_MAX_AGE_MS,
  });
  return res.status(status).json({ user: publicUser(user) });
}

function validEditorInvite(code) {
  const expected = process.env.EDITOR_REGISTRATION_CODE;
  if (!expected || typeof code !== 'string') {
    return false;
  }

  const suppliedBuffer = Buffer.from(code);
  const expectedBuffer = Buffer.from(expected);
  return suppliedBuffer.length === expectedBuffer.length &&
    timingSafeEqual(suppliedBuffer, expectedBuffer);
}

async function register(req, res, next) {
  try {
    const { name, email, password, role, editorInviteCode } = req.body || {};
    if (
      typeof name !== 'string' || !name.trim() ||
      typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof password !== 'string' || password.length < 8 ||
      !['AUTHOR', 'EDITOR'].includes(role)
    ) {
      return res.status(400).json({
        message: 'Provide a name, valid email, password of at least 8 characters, and a valid role',
      });
    }

    if (role === 'EDITOR' && !process.env.EDITOR_REGISTRATION_CODE) {
      return res.status(503).json({ message: 'Editor registration is not configured' });
    }
    if (role === 'EDITOR' && !validEditorInvite(editorInviteCode)) {
      return res.status(403).json({ message: 'A valid editor invitation code is required' });
    }

    const user = await userService.registerUser({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      role,
    });

    return sendAuthenticatedUser(res, user, 201);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }
    return next(error);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await userService.loginUser(email.trim().toLowerCase(), password);
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    return sendAuthenticatedUser(res, user);
  } catch (error) {
    return next(error);
  }
}

async function logout(req, res, next) {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    if (token) {
      try {
        const payload = jwt.verify(token, process.env.JWT_SECRET);
        if (Number.isFinite(payload.exp)) {
          await tokenRevocationService.revoke(token, new Date(payload.exp * 1000));
        }
      } catch (error) {
        if (!(error instanceof jwt.JsonWebTokenError)) {
          return next(error);
        }
      }
    }

    res.clearCookie(AUTH_COOKIE_NAME, authCookieOptions);
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
}

function currentUser(req, res) {
  return res.json({ user: req.user });
}

module.exports = { register, login, logout, currentUser };

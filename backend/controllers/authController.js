const jwt = require('jsonwebtoken');
const userService = require('../services/userService');

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

function createToken(user) {
  return jwt.sign(
    { role: user.role, name: user.name },
    process.env.JWT_SECRET,
    { subject: user._id.toString(), expiresIn: '12h' },
  );
}

async function register(req, res, next) {
  try {
    const { name, email, password, role } = req.body || {};
    if (
      typeof name !== 'string' || !name.trim() ||
      typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof password !== 'string' || password.length < 8 ||
      !['AUTHOR', 'EDITOR'].includes(role)
    ) {
      return res.status(400).json({
        message: 'Provide a name, valid email, password of at least 8 characters, and AUTHOR or EDITOR role',
      });
    }

    const user = await userService.registerUser({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      role,
    });

    return res.status(201).json({ token: createToken(user), user: publicUser(user) });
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

    return res.json({ token: createToken(user), user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
}

module.exports = { register, login };

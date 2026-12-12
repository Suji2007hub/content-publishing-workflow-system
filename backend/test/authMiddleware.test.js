const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const authenticate = require('../middleware/authMiddleware');
const tokenRevocationService = require('../services/tokenRevocationService');

function response() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test('authentication uses the active account role from MongoDB', async () => {
  const originalFindById = User.findById;
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalIsRevoked = tokenRevocationService.isRevoked;
  const secret = 'unit-test-jwt-secret-at-least-32-characters';
  process.env.JWT_SECRET = secret;
  tokenRevocationService.isRevoked = async () => false;
  User.findById = () => ({
    select: async () => ({
      _id: { toString: () => '507f1f77bcf86cd799439011' },
      name: 'Editor',
      email: 'editor@example.com',
      role: 'EDITOR',
      active: true,
    }),
  });

  try {
    const req = {
      cookies: {
        access_token: jwt.sign({ role: 'AUTHOR' }, secret, {
          subject: '507f1f77bcf86cd799439011',
          expiresIn: '12h',
        }),
      },
    };
    const res = response();
    let nextCalled = false;
    await authenticate(req, res, () => { nextCalled = true; });

    assert.equal(nextCalled, true);
    assert.equal(req.user.role, 'EDITOR');
    assert.equal(req.user.active, true);
  } finally {
    User.findById = originalFindById;
    tokenRevocationService.isRevoked = originalIsRevoked;
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
  }
});

test('inactive account tokens are rejected', async () => {
  const originalFindById = User.findById;
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalIsRevoked = tokenRevocationService.isRevoked;
  const secret = 'unit-test-jwt-secret-at-least-32-characters';
  process.env.JWT_SECRET = secret;
  tokenRevocationService.isRevoked = async () => false;
  User.findById = () => ({
    select: async () => ({ active: false }),
  });

  try {
    const req = {
      cookies: {
        access_token: jwt.sign({}, secret, {
          subject: '507f1f77bcf86cd799439011',
          expiresIn: '12h',
        }),
      },
    };
    const res = response();
    await authenticate(req, res, (error) => { throw error; });

    assert.equal(res.statusCode, 401);
    assert.equal(res.body.message, 'Account is unavailable');
  } finally {
    User.findById = originalFindById;
    tokenRevocationService.isRevoked = originalIsRevoked;
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
  }
});

test('revoked authentication cookies are rejected', async () => {
  const originalFindById = User.findById;
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalIsRevoked = tokenRevocationService.isRevoked;
  const secret = 'unit-test-jwt-secret-at-least-32-characters';
  process.env.JWT_SECRET = secret;
  tokenRevocationService.isRevoked = async () => true;
  User.findById = () => {
    throw new Error('Revoked token must be rejected before loading the account');
  };

  try {
    const req = {
      cookies: {
        access_token: jwt.sign({}, secret, {
          subject: '507f1f77bcf86cd799439011',
          expiresIn: '12h',
        }),
      },
    };
    const res = response();
    await authenticate(req, res, (error) => { throw error; });

    assert.equal(res.statusCode, 401);
    assert.equal(res.body.message, 'Token has been revoked');
  } finally {
    User.findById = originalFindById;
    tokenRevocationService.isRevoked = originalIsRevoked;
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
  }
});

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const authController = require('../controllers/authController');
const tokenRevocationService = require('../services/tokenRevocationService');
const userService = require('../services/userService');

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
    cookie(name, value, options) {
      this.cookieValue = { name, value, options };
      return this;
    },
    clearCookie(name, options) {
      this.clearedCookie = { name, options };
      return this;
    },
    end() {
      this.ended = true;
      return this;
    },
  };
}

test('editor registration requires the configured invitation code', async () => {
  const originalRegisterUser = userService.registerUser;
  const originalInviteCode = process.env.EDITOR_REGISTRATION_CODE;
  const originalJwtSecret = process.env.JWT_SECRET;
  let registrationCalls = 0;
  process.env.EDITOR_REGISTRATION_CODE = 'unit-test-editor-invite';
  process.env.JWT_SECRET = 'unit-test-jwt-secret-at-least-32-characters';
  userService.registerUser = async ({ name, email, role }) => {
    registrationCalls += 1;
    return { _id: new mongoose.Types.ObjectId(), name, email, role, active: true };
  };

  try {
    const invalidResponse = response();
    await authController.register(
      { body: { name: 'Editor', email: 'editor@example.com', password: 'password123', role: 'EDITOR' } },
      invalidResponse,
      (error) => { throw error; },
    );
    assert.equal(invalidResponse.statusCode, 403);
    assert.equal(registrationCalls, 0);

    const validResponse = response();
    await authController.register(
      {
        body: {
          name: 'Editor',
          email: 'editor@example.com',
          password: 'password123',
          role: 'EDITOR',
          editorInviteCode: process.env.EDITOR_REGISTRATION_CODE,
        },
      },
      validResponse,
      (error) => { throw error; },
    );
    assert.equal(validResponse.statusCode, 201);
    assert.equal(registrationCalls, 1);
    assert.equal(validResponse.body.token, undefined);
    assert.equal(validResponse.cookieValue.name, 'access_token');
    assert.equal(typeof validResponse.cookieValue.value, 'string');
    assert.equal(validResponse.cookieValue.options.httpOnly, true);
    assert.equal(validResponse.cookieValue.options.sameSite, 'lax');
  } finally {
    userService.registerUser = originalRegisterUser;
    if (originalInviteCode === undefined) delete process.env.EDITOR_REGISTRATION_CODE;
    else process.env.EDITOR_REGISTRATION_CODE = originalInviteCode;
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
  }
});

test('login returns the user and sets an HttpOnly authentication cookie', async () => {
  const originalLoginUser = userService.loginUser;
  const originalJwtSecret = process.env.JWT_SECRET;
  const secret = 'unit-test-jwt-secret-at-least-32-characters';
  const user = {
    _id: new mongoose.Types.ObjectId(),
    name: 'Author',
    email: 'author@example.com',
    role: 'AUTHOR',
    active: true,
  };
  process.env.JWT_SECRET = secret;
  userService.loginUser = async (email, password) => {
    assert.equal(email, user.email);
    assert.equal(password, 'correct-password');
    return user;
  };

  try {
    const res = response();
    await authController.login(
      { body: { email: ' AUTHOR@example.com ', password: 'correct-password' } },
      res,
      (error) => { throw error; },
    );

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.user, {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      active: user.active,
    });
    assert.equal(res.body.token, undefined);
    assert.equal(res.cookieValue.name, 'access_token');
    assert.equal(typeof res.cookieValue.value, 'string');
    assert.equal(res.cookieValue.options.httpOnly, true);
  } finally {
    userService.loginUser = originalLoginUser;
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
  }
});

test('logout revokes the authentication token and clears its cookie', async () => {
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalRevoke = tokenRevocationService.revoke;
  const secret = 'unit-test-jwt-secret-at-least-32-characters';
  const token = jwt.sign({}, secret, {
    subject: '507f1f77bcf86cd799439011',
    expiresIn: '12h',
  });
  let revoked = null;
  process.env.JWT_SECRET = secret;
  tokenRevocationService.revoke = async (value, expiresAt) => {
    revoked = { value, expiresAt };
  };

  try {
    const res = response();
    await authController.logout({ cookies: { access_token: token } }, res, (error) => { throw error; });

    assert.equal(revoked.value, token);
    assert.ok(revoked.expiresAt instanceof Date);
    assert.equal(res.statusCode, 204);
    assert.equal(res.clearedCookie.name, 'access_token');
    assert.equal(res.ended, true);
  } finally {
    tokenRevocationService.revoke = originalRevoke;
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
  }
});

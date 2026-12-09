const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const authController = require('../controllers/authController');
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
    assert.equal(typeof validResponse.body.token, 'string');
  } finally {
    userService.registerUser = originalRegisterUser;
    if (originalInviteCode === undefined) delete process.env.EDITOR_REGISTRATION_CODE;
    else process.env.EDITOR_REGISTRATION_CODE = originalInviteCode;
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
  }
});

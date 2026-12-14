const test = require('node:test');
const assert = require('node:assert/strict');
const errorMiddleware = require('../middleware/httpErrorMiddleware');

test('error responses do not log request bodies that may contain credentials', () => {
  const originalConsoleError = console.error;
  const logs = [];
  const response = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
    },
  };
  console.error = (message) => logs.push(String(message));

  try {
    errorMiddleware(
      Object.assign(new SyntaxError('Malformed JSON'), {
        status: 400,
        body: '{"password":"private-test-value"}',
      }),
      {},
      response,
      (error) => { throw error; },
    );

    assert.equal(response.statusCode, 400);
    assert.deepEqual(response.body, { message: 'Malformed JSON' });
    assert.ok(logs.length > 0);
    assert.ok(logs.every((message) => !message.includes('private-test-value')));
  } finally {
    console.error = originalConsoleError;
  }
});

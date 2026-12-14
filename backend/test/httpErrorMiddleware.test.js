const test = require('node:test');
const assert = require('node:assert/strict');
const errorMiddleware = require('../middleware/httpErrorMiddleware');

function makeResponse() {
  return {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
    },
  };
}

test('malformed JSON returns a client error without logging credentials from the request body', () => {
  const originalConsoleError = console.error;
  const logs = [];
  const res = makeResponse();
  console.error = (message) => logs.push(String(message));

  try {
    errorMiddleware(
      Object.assign(new SyntaxError('Malformed JSON'), {
        status: 400,
        body: '{"password":"private-test-value"}',
      }),
      {},
      res,
      (error) => { throw error; },
    );

    assert.equal(res.statusCode, 400);
    assert.deepEqual(res.body, { message: 'Malformed JSON' });
    assert.deepEqual(logs, []);
  } finally {
    console.error = originalConsoleError;
  }
});

test('duplicate database keys return a conflict response', () => {
  const res = makeResponse();
  errorMiddleware({ code: 11000, message: 'private duplicate value' }, {}, res, () => {});

  assert.equal(res.statusCode, 409);
  assert.deepEqual(res.body, { message: 'A record with the same unique value already exists' });
});

test('Mongoose validation and cast errors return client error responses', () => {
  const validationResponse = makeResponse();
  const castResponse = makeResponse();

  errorMiddleware({ name: 'ValidationError', message: 'private validation detail' }, {}, validationResponse, () => {});
  errorMiddleware({ name: 'CastError', message: 'private cast detail' }, {}, castResponse, () => {});

  assert.equal(validationResponse.statusCode, 400);
  assert.deepEqual(validationResponse.body, { message: 'Request validation failed' });
  assert.equal(castResponse.statusCode, 400);
  assert.deepEqual(castResponse.body, { message: 'A request value is invalid' });
});

test('explicit statusCode is respected and unexpected errors are logged safely', () => {
  const originalConsoleError = console.error;
  const logs = [];
  const clientResponse = makeResponse();
  const serverResponse = makeResponse();
  console.error = (message) => logs.push(String(message));

  try {
    errorMiddleware({ statusCode: 403, message: 'Forbidden' }, {}, clientResponse, () => {});
    errorMiddleware(
      Object.assign(new Error('Internal details'), { body: '{"password":"private-test-value"}' }),
      {},
      serverResponse,
      () => {},
    );

    assert.equal(clientResponse.statusCode, 403);
    assert.deepEqual(clientResponse.body, { message: 'Forbidden' });
    assert.equal(serverResponse.statusCode, 500);
    assert.deepEqual(serverResponse.body, { message: 'An unexpected server error occurred' });
    assert.equal(logs.length, 1);
    assert.ok(logs.every((message) => !message.includes('private-test-value')));
  } finally {
    console.error = originalConsoleError;
  }
});

const test = require('node:test');
const assert = require('node:assert/strict');
const getAllowedOrigins = require('../config/cors');

test('development CORS allows the configured origin and both local Vite hosts', () => {
  assert.deepEqual(
    getAllowedOrigins({
      nodeEnv: 'development',
      corsOrigin: 'http://localhost:5174, http://dev.example.test',
    }),
    [
      'http://localhost:5174',
      'http://dev.example.test',
      'http://localhost:5173',
      'http://127.0.0.1:5173',
    ],
  );
});

test('production CORS requires explicit HTTPS frontend origins only', () => {
  assert.deepEqual(
    getAllowedOrigins({
      nodeEnv: 'production',
      corsOrigin: 'https://publishing.example.com,https://admin.example.com',
    }),
    ['https://publishing.example.com', 'https://admin.example.com'],
  );
});

test('production CORS rejects missing, insecure, or non-origin URLs', () => {
  assert.throws(
    () => getAllowedOrigins({ nodeEnv: 'production', corsOrigin: '' }),
    /CORS_ORIGIN must include/,
  );
  assert.throws(
    () => getAllowedOrigins({ nodeEnv: 'production', corsOrigin: 'http://publishing.example.com' }),
    /valid HTTPS origins/,
  );
  assert.throws(
    () => getAllowedOrigins({ nodeEnv: 'production', corsOrigin: 'https://publishing.example.com/app' }),
    /without paths/,
  );
});

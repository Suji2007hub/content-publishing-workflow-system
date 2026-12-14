const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../index');

async function withServer(run) {
  const server = app.listen(0);
  try {
    await new Promise((resolve) => server.once('listening', resolve));
    await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

test('auth routes accept credentials and read the JWT from an HttpOnly cookie', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/me`, {
      headers: {
        Origin: 'http://localhost:5173',
        Cookie: 'access_token=invalid-token',
      },
    });

    assert.equal(response.status, 401);
    assert.equal((await response.json()).message, 'Invalid or expired token');
    assert.equal(response.headers.get('access-control-allow-credentials'), 'true');
  });
});

test('session check returns a signed-out state without an authentication error', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/session`, {
      headers: { Origin: 'http://localhost:5173' },
    });

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { user: null });
  });
});

test('local frontend loopback aliases are allowed for credentialed requests', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/me`, {
      headers: {
        Origin: 'http://127.0.0.1:5173',
      },
    });

    assert.equal(response.status, 401);
    assert.equal(response.headers.get('access-control-allow-origin'), 'http://127.0.0.1:5173');
    assert.equal(response.headers.get('access-control-allow-credentials'), 'true');
  });
});

test('cookie-authenticated mutations reject requests from untrusted origins', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: {
        Origin: 'https://untrusted.example',
        Cookie: 'access_token=invalid-token',
      },
    });

    assert.equal(response.status, 403);
    assert.equal((await response.json()).message, 'Request origin is not allowed');
  });
});

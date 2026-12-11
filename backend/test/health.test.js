const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const app = require('../index');

async function getHealth() {
  const server = app.listen(0);
  try {
    await new Promise((resolve) => server.once('listening', resolve));
    const response = await fetch(`http://127.0.0.1:${server.address().port}/health`);
    return { status: response.status, body: await response.json() };
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

test('health endpoint reports unavailable while MongoDB is disconnected', async () => {
  const originalReadyState = mongoose.connection.readyState;
  mongoose.connection.readyState = 0;

  try {
    const response = await getHealth();
    assert.equal(response.status, 503);
    assert.deepEqual(response.body, { status: 'unavailable', database: 'unavailable' });
  } finally {
    mongoose.connection.readyState = originalReadyState;
  }
});

test('health endpoint reports ready only while MongoDB is connected', async () => {
  const originalReadyState = mongoose.connection.readyState;
  mongoose.connection.readyState = 1;

  try {
    const response = await getHealth();
    assert.equal(response.status, 200);
    assert.deepEqual(response.body, { status: 'ok', database: 'connected' });
  } finally {
    mongoose.connection.readyState = originalReadyState;
  }
});

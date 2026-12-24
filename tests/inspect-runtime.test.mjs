import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { fetchLiveRuntimeSnapshot } from '../dist/tools/inspect-runtime.js';

test('fetchLiveRuntimeSnapshot rejects non-localhost hosts and invalid ports', async () => {
  const badHost = await fetchLiveRuntimeSnapshot({ host: /** @type {any} */ ('example.com'), port: 3001 });
  assert.equal(badHost.ok, false);
  assert.equal(badHost.error, 'forbidden_host');

  const badPort = await fetchLiveRuntimeSnapshot({ host: '127.0.0.1', port: 99999 });
  assert.equal(badPort.ok, false);
  assert.equal(badPort.error, 'invalid_port');
});

test('fetchLiveRuntimeSnapshot queries /@slice-inspect on localhost with expected params and handles 200/503/404', async () => {
  let mode = 'ok';
  let lastUrl = '';

  const server = http.createServer((req, res) => {
    lastUrl = req.url || '';
    res.setHeader('Content-Type', 'application/json');
    if (mode === 'ok') {
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, clients: 1, snapshot: { route: { path: '/orders' }, theme: 'Dark' } }));
    } else if (mode === 'no-client') {
      res.statusCode = 503;
      res.end(JSON.stringify({ ok: false, error: 'no_browser_client', message: 'No tab connected' }));
    } else {
      res.statusCode = 404;
      res.end('Not found');
    }
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = /** @type {import('node:net').AddressInfo} */ (server.address());

  try {
    const okRes = await fetchLiveRuntimeSnapshot({
      host: '127.0.0.1',
      port,
      includeTree: true,
      includeLogs: true,
      logLimit: 25,
      timeoutMs: 1500
    });
    assert.equal(okRes.ok, true);
    assert.equal(okRes.snapshot.route.path, '/orders');
    assert.ok(lastUrl.includes('includeTree=1'));
    assert.ok(lastUrl.includes('includeLogs=1'));
    assert.ok(lastUrl.includes('logLimit=25'));

    mode = 'no-client';
    const noClientRes = await fetchLiveRuntimeSnapshot({ host: '127.0.0.1', port });
    assert.equal(noClientRes.ok, false);
    assert.equal(noClientRes.status, 503);
    assert.equal(noClientRes.error, 'no_browser_client');

    mode = 'prod';
    const prodRes = await fetchLiveRuntimeSnapshot({ host: '127.0.0.1', port });
    assert.equal(prodRes.ok, false);
    assert.equal(prodRes.status, 404);
    assert.equal(prodRes.error, 'not_available');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

import assert from 'node:assert/strict';
import http from 'node:http';
import { once } from 'node:events';
import { createGateway } from './local-gateway.mjs';

const backend = http.createServer((request, response) => {
  response.setHeader('Content-Type', 'application/json');
  response.end(JSON.stringify({ path: request.url, headers: request.headers }));
});
backend.listen(0, '127.0.0.1');
await once(backend, 'listening');
const gateway = createGateway(`http://127.0.0.1:${backend.address().port}`);
gateway.listen(0, '127.0.0.1');
await once(gateway, 'listening');
try {
  const result = await fetch(`http://127.0.0.1:${gateway.address().port}/api/builds?test=1`, {
    headers: {
      'oai-authenticated-user-id': 'spoofed',
      'oai-authenticated-user-email': 'spoofed@example.com',
      'cf-connecting-ip': '8.8.8.8',
      'x-forwarded-for': '8.8.8.8',
    },
  });
  assert.equal(result.status, 200);
  const data = await result.json();
  assert.equal(data.path, '/api/builds?test=1');
  assert.equal(data.headers['oai-authenticated-user-id'], 'ironclad-local-demo');
  assert.equal(data.headers['oai-authenticated-user-email'], 'local@ironclad.invalid');
  assert.equal(data.headers['cf-connecting-ip'], '127.0.0.1');
  assert.equal(data.headers['x-forwarded-for'], undefined);
  console.log('PASS: local gateway supplies demo identity and strips spoofed identity/IP headers.');
} finally {
  gateway.close();
  backend.close();
}

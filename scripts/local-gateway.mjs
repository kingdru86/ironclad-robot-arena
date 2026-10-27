import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const removed = new Set([
  'oai-authenticated-user-id', 'oai-authenticated-user-email',
  'oai-authenticated-user-full-name', 'oai-authenticated-user-full-name-encoding',
  'cf-connecting-ip', 'x-forwarded-for', 'x-forwarded-host', 'x-forwarded-proto',
]);

export function createGateway(gameOrigin = 'http://game:8787') {
  const target = new URL(gameOrigin);
  return http.createServer((request, response) => {
    const headers = Object.fromEntries(Object.entries(request.headers).filter(([key]) => !removed.has(key)));
    headers['oai-authenticated-user-id'] = 'ironclad-local-demo';
    headers['oai-authenticated-user-email'] = 'local@ironclad.invalid';
    headers['cf-connecting-ip'] = '127.0.0.1';
    headers['x-forwarded-proto'] = 'http';
    headers['x-forwarded-host'] = request.headers.host || '127.0.0.1';
    const upstream = http.request(target, {
      method: request.method,
      path: request.url,
      headers,
    }, result => {
      response.writeHead(result.statusCode || 502, result.headers);
      result.pipe(response);
    });
    upstream.on('error', () => {
      if (!response.headersSent) response.writeHead(502, { 'Content-Type': 'text/plain' });
      response.end('Game container is unavailable.');
    });
    request.pipe(upstream);
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  createGateway(process.env.GAME_ORIGIN).listen(8080, '0.0.0.0', () => {
    console.log('Local game gateway listening on port 8080.');
  });
}

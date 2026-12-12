import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/index.html', ['index.html', 'text/html']],
  ['/style.css', ['style.css', 'text/css']],
  ...['app', 'channels', 'civ', 'simulator'].map(name => [`/${name}.js`, [`${name}.js`, 'text/javascript']])
]);
const port = Number(process.env.PORT || 7060);

createServer(async (request, response) => {
  const asset = assets.get(request.url?.split('?')[0]);
  if (!asset || !['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(404).end();
    return;
  }
  const [file, contentType] = asset;
  try {
    const content = await readFile(new URL(file, import.meta.url));
    response.writeHead(200, {
      'Content-Type': `${contentType}; charset=utf-8`,
      'Cache-Control': 'no-cache',
      'Permissions-Policy': 'serial=(self)',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"
    }).end(request.method === 'HEAD' ? undefined : content);
  } catch {
    response.writeHead(500).end('Unable to load the application file.');
  }
}).on('error', error => {
  console.error(`Unable to start the local server: ${error.message}`);
  process.exitCode = 1;
}).listen(port, '127.0.0.1', () => {
  console.log(`IC-706 Memory Programmer: http://localhost:${port}`);
});

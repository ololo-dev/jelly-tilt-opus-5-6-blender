/** Serves the game and keeps its tables: a small server with nothing to install. */
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { answerApi } from '../server/api.js';
import { Board } from '../server/board.js';
import { levels } from './levels.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SERVED = ['index.html', 'style.css', 'icon.svg', 'src', 'assets'];
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};

/** The file a request asks for, or null when it is not part of the game. */
export function fileFor(url) {
  let path;
  try {
    path = normalize(decodeURIComponent(new URL(url, 'http://game').pathname)).slice(1);
  } catch {
    return null;
  }
  const file = path || 'index.html';
  return SERVED.includes(file.split(sep)[0]) ? join(ROOT, file) : null;
}

async function giveFile(request, response) {
  const file = fileFor(request.url);
  const found = file && (await stat(file).catch(() => null));
  if (!found?.isFile()) {
    response.writeHead(404, { 'content-type': 'text/plain' }).end('Not here');
    return;
  }
  response.writeHead(200, {
    'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
    'content-length': found.size,
    'cache-control': 'no-cache',
  });
  createReadStream(file).pipe(response);
}

/** Serves on a port; the tables are kept in `file`, or only in memory without one. */
export function serve(port, file = null) {
  const board = new Board(levels, file);
  const server = createServer((request, response) => (
    request.url.startsWith('/api/') ? answerApi(board, request, response) : giveFile(request, response)
  ));
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, () => resolve(server));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = await serve(Number(process.env.PORT ?? 4173), process.env.BOARD ?? join(ROOT, 'data', 'board.json'));
  console.log(`Lummock is at http://localhost:${server.address().port}`);
}

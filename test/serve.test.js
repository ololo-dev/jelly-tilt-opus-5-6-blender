import assert from 'node:assert/strict';
import test from 'node:test';
import { fileFor, serve } from '../tools/serve.js';

test('the server gives the game and nothing else of the project', async () => {
  const server = await serve(0);
  const get = (path) => fetch(`http://localhost:${server.address().port}${path}`);
  try {
    const page = await get('/');
    assert.equal(page.status, 200);
    assert.match(page.headers.get('content-type'), /text\/html/);
    assert.match(await page.text(), /<title>Lummock/);
    assert.match((await get('/src/page/main.js')).headers.get('content-type'), /javascript/);
    assert.match((await get('/src/levels/level-2.json')).headers.get('content-type'), /json/);
    for (const path of ['/package.json', '/src/', '/src/none.js', '/%', '/.ololo/settings.json']) {
      assert.equal((await get(path)).status, 404, path);
    }
  } finally {
    server.close();
    server.closeAllConnections();
  }
});

test('no path climbs out of the folder', () => {
  for (const path of ['/../package.json', '/src/../../x', '/src%2f..%2f..%2fpackage.json', '/%2e%2e/%2e%2e/etc/passwd']) {
    const file = fileFor(path);
    assert.ok(file === null || !file.includes('..'), `${path} gives ${file}`);
    assert.ok(file === null || !file.endsWith('package.json') && !file.endsWith('passwd'), `${path} gives ${file}`);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { routeGeometry } from '../dist/about-route.js';

test('about route: one stop per item, alternating sides, going down', () => {
  const g = routeGeometry(1440, 860, 4);
  assert.equal(g.stops.length, 4);
  for (let i = 1; i < 4; i++) {
    assert.ok(g.stops[i].y > g.stops[i - 1].y, 'each stop is further down');
    assert.equal(g.stops[i].side, -g.stops[i - 1].side, 'text alternates sides');
  }
  assert.ok(g.height > g.stops[3].y, 'the track runs on past the last stop');
  assert.match(g.d, /^M[\d.,-]+( C[\d.,\s-]+)+$/);
});

test('about route: the experience list is in the page as text', async () => {
  const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
  const stops = [...html.matchAll(/<li class="rt-stop"[^>]*>[\s\S]*?<h4>([^<]+)<\/h4>/g)].map(m => m[1]);
  assert.ok(stops.length >= 1);
  assert.deepEqual(stops, ['Honor of Kings', 'Gutang Animation', 'Qixun Xinyou']);
  assert.match(html, /class="ch-panel scene-panel rt-stage" data-pin/);
});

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
  const stops = [...html.matchAll(/<li class="rt-stop"[^>]*>([\s\S]*?)<\/li>/g)].map(match => match[1]);
  const expected = [
    ['Honor of Kings（腾讯 · 王者荣耀）', /three event-mode demos over 12 playtested iterations/],
    ['Gutang Animation（古藤动漫）', /VFX pipeline and tools.*ad mini games from pitch to launch/],
    ['Qixun Xinyou（奇迅新游）', /Functional and playtest QA on Cooking City（小镇大厨） and Pirates Outlaws（枪与香蕉）/]
  ];
  assert.equal(stops.length, expected.length);
  for (const [i, stop] of stops.entries()) {
    const heading = stop.match(/<h4>([\s\S]*?)<\/h4>/)?.[1];
    const description = stop.match(/<p>([\s\S]*?)<\/p>/)?.[1];
    assert.equal(heading?.replace(/<[^>]*>/g, ''), expected[i][0]);
    assert.match(description?.replace(/<[^>]*>/g, '') ?? '', expected[i][1]);
  }
  assert.match(html, /class="ch-panel scene-panel rt-stage" data-pin/);
});

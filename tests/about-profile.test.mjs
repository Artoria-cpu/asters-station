import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { beamAngles, thinRays, BURST, perspectiveSizes, blastPoints } from '../dist/about-profile.js';

test('about profile: six beams scattered among the rays, none pointing into the figure', () => {
  const a = beamAngles();
  assert.equal(a.length, 6);
  assert.ok(a.every(d => d < 55 || d > 125), 'the figure stands below the burst');
  const sorted = [...a].sort((x, y) => x - y), gaps = sorted.map((d, i) => (sorted[(i + 1) % 6] - d + 360) % 360);
  assert.ok(Math.max(...gaps) - Math.min(...gaps) > 20, 'not an even fan');
  assert.ok(a.some(d => Math.cos(d * Math.PI / 180) > 0) && a.some(d => Math.cos(d * Math.PI / 180) < 0), 'both sides of the burst');
  assert.ok(BURST.x > 720, 'the burst sits right of centre');
});

test('about profile: thin rays keep clear of the beam fan', () => {
  for (const r of thinRays(BURST.x, BURST.y)) {
    const pts = r.points.split(' ').map(p => p.split(',').map(Number));
    const [x, y] = [(pts[1][0] + pts[2][0]) / 2, (pts[1][1] + pts[2][1]) / 2];
    const deg = (Math.atan2(y - BURST.y, x - BURST.x) * 180 / Math.PI + 360) % 360;
    for (const b of beamAngles()) assert.ok(Math.abs(((deg - b) % 360 + 540) % 360 - 180) > 6, `ray at ${deg.toFixed(1)}° runs over the beam at ${b}°`);
  }
});

test('about profile: the facts are in the page as text, six lines', async () => {
  const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
  const facts = [...html.matchAll(/<li data-k="[^"]+">([^<]+)<\/li>/g)].map(m => m[1]);
  assert.equal(facts.length, 6);
  const all = facts.join(' ');
  for (const word of ['Game Designer', '2022—2023', 'School of Visual Arts', '2024—2028', 'ArtCenter', 'Unity', 'Maya', 'Twine', 'Unreal', 'Blender', 'Vibecoding']) assert.ok(all.includes(word), word);
  assert.match(html, /class="ch-panel scene-panel ab-stage" data-pin/);
  assert.match(html, /<div class="scene-hold"/);
});

test('about profile: type grows toward the near (outer) end of each beam', () => {
  const left = perspectiveSizes('2024—2028 · ArtCenter College of Design', 176);
  for (let i = 1; i < left.sizes.length; i++) assert.ok(left.sizes[i - 1] >= left.sizes[i], 'reading in toward the burst, glyphs shrink');
  assert.ok(left.sizes[0] > left.sizes.at(-1) * 1.5, 'a clear near/far difference');
  const right = perspectiveSizes('Unity · Unreal', 176, { innerFirst: true });
  for (let i = 1; i < right.sizes.length; i++) assert.ok(right.sizes[i] >= right.sizes[i - 1], 'reading out from the burst, glyphs grow');
  assert.ok(left.rOut > 176 && right.rOut > 176);
});

test('about profile: the blast is a jagged star around the burst', () => {
  const pts = blastPoints(BURST.x, BURST.y, 46, 104).split(' ').map(p => p.split(',').map(Number));
  const r = pts.map(([x, y]) => Math.hypot(x - BURST.x, y - BURST.y));
  assert.equal(pts.length, 26);
  assert.ok(Math.max(...r) > Math.min(...r) * 1.6);
});

test('about profile: the tunnel recedes into the burst', async () => {
  const { tunnelRings } = await import('../dist/about-profile.js');
  const rings = tunnelRings(BURST.x, BURST.y).filter(r => !r.band);
  const widths = rings.map(r => Number(r.d.match(/H(-?[\d.]+)/)[1]) - BURST.x);
  for (let i = 1; i < widths.length; i++) assert.ok(widths[i] / widths[i - 1] > 1.2, 'rings grow geometrically outward');
  assert.ok(rings.at(-1).w > rings[0].w, 'lines thicken as they come near');
});

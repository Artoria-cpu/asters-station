import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { barcode, unionBox, dripLayout, dripBody, ribbonPath, seeded, shade, RAMP } from '../dist/about-signal.js';

test('about name: barcode is deterministic and fills its width', () => {
  assert.equal(barcode('aster-station',160), barcode('aster-station',160));
  assert.notEqual(barcode('aster-station',160), barcode('signal',160));
  assert.equal(Number(barcode('aster',120).match(/(\d+)px\)$/)[1]), 120);
});

test('about name: a tracking box wraps every target with its padding', () => {
  assert.deepEqual(unionBox([{x:10,y:20,w:30,h:10},{x:50,y:5,w:10,h:40}], 4), {x:6,y:1,w:58,h:48});
});

test('about name: drips fall from the stroke edge, inside each letter', () => {
  const rand = seeded(17), letter = {x:200, w:120};
  const drips = dripLayout(letter, 400, rand);
  assert.equal(drips.length, 4);
  for (const d of drips) {
    assert.ok(d.x + d.w / 2 >= letter.x && d.x + d.w / 2 <= letter.x + letter.w, 'drip centre sits under the letter');
    assert.ok(d.y < 400 && d.len >= 60 && d.bulb > d.w / 2 * .9);
  }
  assert.deepEqual(dripLayout(letter, 400, seeded(17)), drips, 'same seed, same drips');
});

test('about name: ASCII shading maps dark to light across the ramp', () => {
  assert.equal(shade(0), RAMP[0]);
  assert.equal(shade(1), RAMP[RAMP.length - 1]);
  assert.equal(shade(2), RAMP[RAMP.length - 1]);
});

test('about name: the name is real text; the visual is built, not pasted', async () => {
  const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
  const name = html.slice(html.indexOf('data-chapter="name"'), html.indexOf('id="contact"'));
  assert.match(name, /<h2 id="about-title" class="kv-paint" aria-label="Behind the screen, I’m Aster\. Max Wang\.">/);
  assert.equal((name.match(/<span>[ASTER]<\/span>/g) || []).length, 5);
  assert.match(name, /class="kv-side"[^>]*>ABOUT ME</);
  assert.doesNotMatch(name, /<img/, 'no photograph is dropped in as is');
  assert.equal((name.match(/class="kv-strip s-(top|bottom)"/g) || []).length, 2, 'a strip above and below the banner');
  const css = await readFile(new URL('../dist/about-signal.css', import.meta.url), 'utf8');
  for (const m of css.matchAll(/url\('\.\/([^']+)'\)/g)) await readFile(new URL('../dist/' + m[1], import.meta.url));
  assert.match(css, /prefers-reduced-motion/);
});

test('about name: drips neck in, the ribbon spans the whole frame', () => {
  assert.equal(dripBody(10, 20, 12, 0), '', 'no drip before it starts running');
  const xs = [...dripBody(10, 20, 12, 90).matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(m => +m[1]);
  assert.ok(Math.max(...xs) - Math.min(...xs) > 12 * 1.5, 'wider where it leaves the pool');
  const pts = [...ribbonPath(1000, 200, 60, 3, 120, 20).matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(m => +m[1]);
  assert.ok(Math.min(...pts) < 0 && Math.max(...pts) > 1000, 'edge to edge');
});

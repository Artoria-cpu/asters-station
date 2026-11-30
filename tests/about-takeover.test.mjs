import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { stripLayout, rayPolygons, chapterAt, seeded, introAt, aboutPageStop } from '../dist/about-takeover.js';

test('about chapters: seeded random repeats exactly', () => {
  const a = seeded(5), b = seeded(5);
  for (let i = 0; i < 20; i++) assert.equal(a(), b());
});

test('about chapters: paper strips only sit on the solid part of the pose', () => {
  const cols = 10, rows = 10, alpha = new Uint8Array(cols * rows);
  for (let y = 2; y < 8; y++) for (let x = 3; x < 7; x++) alpha[y * cols + x] = 255;
  const strips = stripLayout(alpha, cols, rows, 'AB', 1);
  assert.ok(strips.length > 0 && strips.length <= 24);
  for (const s of strips) {
    assert.ok(s.x > 25 && s.x < 75 && s.y > 15 && s.y < 85, JSON.stringify(s));
    assert.ok(['A', 'B'].includes(s.ch));
  }
  assert.deepEqual(stripLayout(alpha, cols, rows, 'AB', 1), strips, 'same seed, same figure');
});

test('about chapters: rays start near the figure and reach past the screen', () => {
  const rays = rayPolygons(890, 296, 26, 3);
  assert.equal(rays.length, 26);
  for (const r of rays) {
    const pts = r.points.split(' ').map(p => p.split(',').map(Number));
    assert.equal(pts.length, 4);
    assert.ok(Math.hypot(pts[0][0] - 890, pts[0][1] - 296) < 110);
    assert.ok(Math.hypot(pts[1][0] - 890, pts[1][1] - 296) > 1500);
  }
});

test('about chapters: chapter lookup follows the marks in order', () => {
  const marks = [['name', 0], ['major', 1.9], ['school', 4.2], ['bio', 6.3], ['exp', 8.6]];
  assert.equal(chapterAt(0, marks), 'name');
  assert.equal(chapterAt(2, marks), 'major');
  assert.equal(chapterAt(6.29, marks), 'school');
  assert.equal(chapterAt(11, marks), 'exp');
});

test('about chapters: the name and experience stages are present', async () => {
  const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
  const about = html.slice(html.indexOf('id="about"') - 80, html.indexOf('id="contact"'));
  const chapters = [...about.matchAll(/<section class="about-ch ch-(\w+) section"[^>]*data-chapter="(\w+)"/g)].map(m => m[2]);
  assert.deepEqual(chapters, ['name']);
  assert.deepEqual([...about.matchAll(/class="ch-panel scene-panel ([^"]+)"/g)].map(m=>m[1]), ['ab-stage','rt-stage']);
  assert.doesNotMatch(about, /about-takeover|position:fixed/);
  for (const m of about.matchAll(/url\('\.\/(about\/[^']+)'\)/g)) await readFile(new URL('../dist/' + m[1], import.meta.url));
  const css = await readFile(new URL('../dist/about-takeover.css', import.meta.url), 'utf8');
  for (const m of css.matchAll(/url\('\.\/([^']+)'\)/g)) await readFile(new URL('../dist/' + m[1], import.meta.url));
  await readFile(new URL('../dist/vendor/gsap/ScrollTrigger.js', import.meta.url));
});

test('about name: scrolling drives the intro playhead both ways', () => {
  assert.equal(introAt(0), 0);
  assert.equal(introAt(.48),0);
  assert.equal(introAt(.65,.65),0);
  assert.equal(introAt(.75),.5);
  assert.equal(introAt(1), 1);
  let last = -1;
  for (let p = 0; p <= 1; p += .05) { const v = introAt(p); assert.ok(v >= last); last = v; }
  assert.ok(introAt(.8,.65) > 0 && introAt(.8,.65) < 1, 'mid-scroll is mid-intro');
});

test('a reversing About wheel stroke can only hold or travel in its own direction',()=>{
  const first=1000,second=3000;
  const target=(y,delta,origin,ready=true)=>aboutPageStop(y,delta,origin,first,second,ready);
  assert.equal(target(3080,-120,3210),second);
  assert.equal(target(2930,-80,3210),2930,'never pull back down after native overshoot');
  assert.equal(target(2930,-80,2930),first,'a fresh upward stroke returns to the name');
  assert.equal(target(1850,90,1850),second,'reversing midway picks the other page');
  assert.equal(target(1850,-90,1850),first);
  assert.equal(target(first,50,first,false),first,'finish the first visit before leaving');
  assert.equal(target(first,-80,first),null,'continue up onto the sheet');
  assert.equal(target(second,80,second),null,'continue down to experience');
});

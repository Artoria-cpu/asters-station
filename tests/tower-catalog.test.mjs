import assert from 'node:assert/strict';
import {readFileSync, statSync} from 'node:fs';
import test from 'node:test';
import {itchProjects} from '../dist/itch-projects.js';
import {screenClips} from '../dist/screen-video.js';
import {createTowerCatalog} from '../dist/tower-catalog.js';

const featured = [
  ['Poke Night', 'pokenight'],
  ['Time Assassin', 'ta'],
  ['Cogitation Walker', 'cw'],
  ['Dominos', 'dominosupgrade'],
  ['Nothing Wrong', 'nothingwrong'],
  ['Tower Defense', 'underpoweredphobia'],
  ['Monster Alchemist', 'monsteralchemist']
];
const additional = [
  'flappy-bird-cover', 'arkanoid-cover', 'drawparkingcover', 'mariocover',
  'pacman-3d-cover', 'test1', 'ceshi1', 'tssst', 'ttamcbwagots',
  'max-one-button-game', 'zip-zap-cover', 'game-and-watch-cover-manhole',
  'shoot-some-fast-aliens-that-sometimes-needs-to-be-shot-twice-in-the-universe-wit',
  'alert-zone', 'space-painter', 'figure-out-the-name-later'
];
const projectURL = slug => `https://zwang65.itch.io/${slug}`;
const dist = new URL('../dist/', import.meta.url);

test('the tower contains each of the 23 selected itch.io editions once', () => {
  const catalog = createTowerCatalog(screenClips, itchProjects);
  const expected = [...featured.map(([, slug]) => slug), ...additional].map(projectURL).sort();
  assert.deepEqual(itchProjects.map(project => project.url).sort(), expected);
  assert.deepEqual(catalog.map(layer => layer.url).sort(), expected);
  assert.deepEqual(catalog.slice(7).map(layer => layer.url).sort(), additional.map(projectURL).sort());
  assert.ok(catalog.slice(7).every(layer => !layer.src), 'the sixteen additional games are itch.io projects');
});

test('the first seven floors keep their gameplay media and match the original itch.io introductions', () => {
  const catalog = createTowerCatalog(screenClips, itchProjects);
  assert.deepEqual(screenClips.map(clip => clip.name), featured.map(([name]) => name));
  for (const [index, [name, slug]] of featured.entries()) {
    const layer = catalog[index];
    const project = itchProjects.find(item => item.url === projectURL(slug));
    assert.equal(layer.name, name);
    assert.equal(layer.url, projectURL(slug));
    assert.equal(layer.itchName, project.name);
    assert.ok(project.description.length > 0, name);
    assert.deepEqual(layer.description, project.description);
    for (const field of ['src', 'music', 'poster', 'cardArt']) {
      assert.equal(layer[field], screenClips[index][field], `${name} ${field}`);
      assert.ok(statSync(new URL(layer[field], dist)).size > 0, `${name} ${field}`);
    }
  }
});

test('published project artwork is served locally and project descriptions survive the catalog merge', () => {
  const catalog = createTowerCatalog(screenClips, itchProjects);
  const projectsWithoutArt = new Set(['flappy-bird-cover', 'space-painter', 'figure-out-the-name-later'].map(projectURL));
  for (const layer of catalog) {
    const project = itchProjects.find(item => item.url === layer.url);
    assert.ok(layer.name.trim(), layer.url);
    assert.deepEqual(layer.description, project.description);
    assert.ok(Array.isArray(layer.description) && layer.description.every(line => typeof line === 'string' && line.trim()), layer.name);
    assert.ok(layer.description.length > 0, layer.name);
    assert.equal(layer.cover, project.cover);
    if (!layer.cover) {
      assert.ok(projectsWithoutArt.has(layer.url), `missing cover for ${layer.name}`);
      continue;
    }
    assert.match(layer.cover, /^\.\/assets\/(itch|cards)\/[\w-]+\.webp$/);
    const bytes = readFileSync(new URL(layer.cover, dist));
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF', layer.cover);
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', layer.cover);
  }
});

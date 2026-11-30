import test from 'node:test';
import assert from 'node:assert/strict';
import { screenLensPoint, screenSourcePoint, screenContentPoint, initScreenLens, setScreenLens } from '../dist/screen-lens.js';
import { createSignalRipple } from '../dist/signal-ripple.js';

const sizes = [[1024, 768], [1440, 900], [1920, 1080]];
const near = (actual, expected, tolerance = .001) => assert(
  Math.hypot(actual.x - expected.x, actual.y - expected.y) < tolerance,
  `${JSON.stringify(actual)} should be within ${tolerance}px of ${JSON.stringify(expected)}`
);

test('debug size and strength preserve invertible coordinates and a fixed screen boundary', () => {
  try {
    for (const strength of [0, .3, 1]) for (const radius of [.2, .6, 1]) {
      setScreenLens({strength, radius});
      for (const [width, height] of sizes) for (let y = 0; y <= 20; y++) for (let x = 0; x <= 32; x++) {
        const point = {x: x * width / 32, y: y * height / 20};
        const display = screenLensPoint(point.x, point.y, width, height);
        near(screenSourcePoint(display.x, display.y, width, height), point);
        assert(display.x >= 0 && display.x <= width && display.y >= 0 && display.y <= height);
        if (!strength || Math.hypot(x / 32 - .5, y / 20 - .5) >= radius / 2) near(display, point);
      }
      let previous = 0;
      for (let i = 1; i <= 1000; i++) {
        const point = screenLensPoint(.5 + i / 2000, .5, 1, 1);
        assert(point.x > previous, 'the strongest lens cannot fold the image over itself');
        previous = point.x;
      }
    }
    assert.throws(() => setScreenLens({strength:NaN, radius:1}), /Invalid/);
    assert.throws(() => setScreenLens({strength:.3, radius:Infinity}), /Invalid/);
  } finally { setScreenLens(); }
});

test('screen lens keeps its center and every screen edge anchored', () => {
  for (const [width, height] of sizes) {
    const center = {x: width / 2, y: height / 2};
    near(screenLensPoint(center.x, center.y, width, height), center);
    for (let i = 0; i <= 20; i++) {
      for (const point of [{x: i * width / 20, y: 0}, {x: i * width / 20, y: height},
        {x: 0, y: i * height / 20}, {x: width, y: i * height / 20}]) {
        near(screenLensPoint(point.x, point.y, width, height), point);
        near(screenSourcePoint(point.x, point.y, width, height), point);
      }
    }
  }
});

test('magnification fades toward the edge without folding any radial path', () => {
  const width = 1440, height = 900;
  for (let direction = 0; direction < 16; direction++) {
    const angle = direction * Math.PI / 8;
    let previousRadius = 0, previousScale = Infinity;
    for (let i = 1; i <= 100; i++) {
      const radius = i / 100, dx = Math.cos(angle) * radius, dy = Math.sin(angle) * radius;
      const point = screenLensPoint((1 + dx) * width / 2, (1 + dy) * height / 2, width, height);
      const px = point.x * 2 / width - 1, py = point.y * 2 / height - 1;
      const displayedRadius = Math.hypot(px, py), scale = displayedRadius / radius;
      assert(displayedRadius > previousRadius, 'neighboring glyphs must never reverse order');
      assert(scale <= previousScale + 1e-12, 'center magnification must fade outward');
      assert(scale >= 1 - 1e-12, 'the center lens must not pinch the character inward');
      assert(Math.abs(px * dy - py * dx) < 1e-12, 'the lens must preserve radial direction');
      if (i === 1) assert(scale > 1.29 && scale < 1.31, 'the central lens stays visible with gentler magnification');
      if (i === 100) assert(Math.abs(scale - 1) < 1e-12);
      previousRadius = displayedRadius; previousScale = scale;
    }
  }
});

test('forward and inverse coordinates round trip within .001px at desktop sizes', () => {
  for (const [width, height] of sizes) for (let row = 0; row <= 20; row++) for (let col = 0; col <= 32; col++) {
    const point = {x: col * width / 32, y: row * height / 20};
    const display = screenLensPoint(point.x, point.y, width, height);
    near(screenSourcePoint(display.x, display.y, width, height), point);
    const source = screenSourcePoint(point.x, point.y, width, height);
    near(screenLensPoint(source.x, source.y, width, height), point);
    assert(display.x >= 0 && display.x <= width && display.y >= 0 && display.y <= height);
  }
});

test('one global lens maps clicks back into inset and scaled screen content', () => {
  const viewport = {left: 25, top: 45, width: 1320, height: 840};
  const width = 1440, height = 900;
  for (const rect of [{left: 39, top: 57, width: 1292, height: 802},
    {left: 173, top: 105, width: 904, height: 512}]) {
    for (const [x, y] of [[0, 0], [.2, .35], [.5, .5], [.72, .62], [1, 1]]) {
      const logical = {x: x * width, y: y * height};
      const unwarped = {x: rect.left + x * rect.width, y: rect.top + y * rect.height};
      const visible = screenLensPoint(unwarped.x - viewport.left, unwarped.y - viewport.top, viewport.width, viewport.height);
      near(screenContentPoint(visible.x + viewport.left, visible.y + viewport.top, rect, width, height, viewport), logical);
    }
  }
  const rect = {left: 173, top: 105, width: 904, height: 512};
  const logical = {x: .72 * width, y: .62 * height};
  const visible = screenLensPoint(rect.left + .72 * rect.width - viewport.left,
    rect.top + .62 * rect.height - viewport.top, viewport.width, viewport.height);
  const wrong = screenContentPoint(visible.x + viewport.left, visible.y + viewport.top, rect, width, height);
  assert(Math.hypot(wrong.x - logical.x, wrong.y - logical.y) > 5, 'using the inset content as a separate optical center must not pass unnoticed');
});

test('an explicit null lens viewport preserves reduced-motion content coordinates', () => {
  const rect = {left: 173, top: 105, width: 904, height: 512}, width = 1440, height = 900;
  for (const [x, y] of [[0, 0], [.2, .35], [.72, .62], [1, 1]]) {
    near(screenContentPoint(rect.left + x * rect.width, rect.top + y * rect.height, rect, width, height, null), {x: x * width, y: y * height});
  }
});

test('displacement map encodes an inverse sample without silently clamping channels', () => {
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const attributes = new Map();
  let pixels;
  const map = {width: 0, height: 0, toDataURL: () => 'data:image/png;base64,test', getContext: () => ({
    // An ordinary array exposes out-of-range writes that Uint8ClampedArray would hide.
    createImageData: (width, height) => ({width, height, data: new Array(width * height * 4)}),
    putImageData: image => { pixels = image; }
  })};
  try {
    Object.defineProperty(globalThis, 'document', {configurable: true, value: {
      createElement: () => map,
      getElementById: id => ({setAttribute: (name, value) => attributes.set(`${id}:${name}`, value)})
    }});
    for (const settings of [{strength:.3,radius:1},{strength:1,radius:1},{strength:1,radius:.2},{strength:0,radius:1}]) {
    setScreenLens(settings); initScreenLens();
    assert.equal(map.width, 256); assert.equal(map.height, 256);
    assert.equal(pixels.data.length, 256 * 256 * 4);
    assert(pixels.data.every(value => Number.isInteger(value) && value >= 0 && value <= 255));
    assert.equal(attributes.get('screen-lens-map:href'), map.toDataURL());
    const scale = Number(attributes.get('screen-lens-warp:scale'));
    assert(settings.strength ? scale > 0 && scale < 1 : scale === 0);
    for (let y = 0; y < 256; y += 7) for (let x = 0; x < 256; x += 7) {
      const point = {x: (x + .5) / 256, y: (y + .5) / 256}, index = (y * 256 + x) * 4;
      const source = {x: point.x + scale * (pixels.data[index] / 255 - .5),
        y: point.y + scale * (pixels.data[index + 1] / 255 - .5)};
      near(screenLensPoint(source.x, source.y, 1, 1), point, Math.max(.000001, scale / 255 * 2));
      assert.equal(pixels.data[index + 3], 255, 'transparent map samples must not weaken displacement');
    }
    }
  } finally {
    setScreenLens();
    if (saved) Object.defineProperty(globalThis, 'document', saved); else delete globalThis.document;
  }
});

test('ripple hit testing uses the global optical viewport and accepts its reduced-motion bypass', () => {
  const names = ['document', 'matchMedia', 'ResizeObserver'];
  const saved = Object.fromEntries(names.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  const width = 1440, height = 900, rect = {left: 80, top: 35, width: 1080, height: 675};
  const viewport = {left: 20, top: 10, width: 1440, height: 900};
  const logical = {x: width * .72, y: height * .38};
  const unwarped = {x: rect.left + logical.x * rect.width / width, y: rect.top + logical.y * rect.height / height};
  const visible = screenLensPoint(unwarped.x - viewport.left, unwarped.y - viewport.top, viewport.width, viewport.height);
  let lensViewport = viewport;
  let press, reached;
  try {
    const globals = {
      document: {getElementById: () => ({addEventListener: (_, handler) => { press = handler; }})},
      matchMedia: () => ({matches: true}), ResizeObserver: class { observe() {} }
    };
    for (const [name, value] of Object.entries(globals)) Object.defineProperty(globalThis, name, {value, configurable: true});
    createSignalRipple({clientWidth: width, clientHeight: height, getBoundingClientRect: () => rect}, {
      onFrame() {}, onReach: (from, to) => { reached = {from, to}; }, isActive: () => true,
      getLensViewport: () => lensViewport
    });
    assert(Math.hypot(visible.x + viewport.left - unwarped.x, visible.y + viewport.top - unwarped.y) > 10, 'exercise a visibly displaced point');
    press({button: 0, target: {closest: () => null},
      clientX: viewport.left + visible.x, clientY: viewport.top + visible.y});
    assert(reached, 'the click must reach hit testing');
    near(reached.from, logical); near(reached.to, logical);
    lensViewport = null; reached = null;
    press({button: 0, target: {closest: () => null}, clientX: unwarped.x, clientY: unwarped.y});
    assert(reached, 'reduced-motion clicks still reach hit testing');
    near(reached.from, logical); near(reached.to, logical);
  } finally {
    for (const [name, descriptor] of Object.entries(saved)) if (descriptor) Object.defineProperty(globalThis, name, descriptor); else delete globalThis[name];
  }
});

let lensStrength = .30, lensRadius = 1;

export function setScreenLens({strength = .30, radius = 1} = {}) {
  if (!Number.isFinite(strength) || !Number.isFinite(radius)) throw new Error('Invalid lens settings');
  lensStrength = Math.max(0, Math.min(1, strength));
  lensRadius = Math.max(.2, Math.min(1, radius));
}

function magnification(x, y) {
  const radiusSquared = 4 * ((x - .5) ** 2 + (y - .5) ** 2) / lensRadius ** 2;
  return 1 + lensStrength * Math.max(0, 1 - radiusSquared) ** 2;
}

export function screenLensPoint(x, y, width, height) {
  if (width <= 0 || height <= 0) return {x, y};
  const scale = magnification(x / width, y / height);
  return {x: width / 2 + (x - width / 2) * scale, y: height / 2 + (y - height / 2) * scale};
}

// SVG displacement samples source coordinates; pointer input uses the same inverse.
export function screenSourcePoint(x, y, width, height) {
  if (width <= 0 || height <= 0) return {x, y};
  const tx = x / width - .5, ty = y / height - .5;
  const distance = Math.hypot(tx, ty);
  if (!distance || !lensStrength || distance >= lensRadius / 2) return {x, y};
  // Bisection stays accurate across the full debug range, including maximum strength.
  let low = distance / (1 + lensStrength), high = distance;
  for (let i = 0; i < 28; i++) {
    const radius = (low + high) / 2;
    if (radius * magnification(radius + .5, .5) < distance) low = radius;
    else high = radius;
  }
  const scale = (low + high) / (2 * distance);
  return {x: (tx * scale + .5) * width, y: (ty * scale + .5) * height};
}

export function screenContentPoint(x, y, rect, width, height, viewport = rect) {
  const source = viewport ? screenSourcePoint(x - viewport.left, y - viewport.top, viewport.width, viewport.height) : {x, y};
  return {x: (source.x + (viewport?.left ?? 0) - rect.left) * width / rect.width,
    y: (source.y + (viewport?.top ?? 0) - rect.top) * height / rect.height};
}

export function initScreenLens() {
  const size = 256, displacement = Math.max(.002, .3 * lensStrength * lensRadius), map = document.createElement('canvas');
  map.width = map.height = size;
  const ctx = map.getContext('2d');
  if (!ctx) return;
  const pixels = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const px = (x + .5) / size, py = (y + .5) / size, source = screenSourcePoint(px, py, 1, 1);
    const i = (y * size + x) * 4;
    pixels.data[i] = Math.round((.5 + (source.x - px) / displacement) * 255);
    pixels.data[i + 1] = Math.round((.5 + (source.y - py) / displacement) * 255);
    pixels.data[i + 2] = 128; pixels.data[i + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  document.getElementById('screen-lens-map').setAttribute('href', map.toDataURL());
  document.getElementById('screen-lens-warp').setAttribute('scale', lensStrength ? displacement : 0);
}

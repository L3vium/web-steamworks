// Generates icons/icon{16,32,48,128}.png: Steam-style piston mark on a Steam-blue tile.
// Anti-aliased with 8x8 supersampling. Run: node extension/dev/tools/make-icons.js
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function crc32(buf) {
  let crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    let c = (crc ^ buf[n]) & 255;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

// ---- shapes in unit space (0..1)
const len = (x, y) => Math.hypot(x, y);
const inCircle = (x, y, cx, cy, r) => len(x - cx, y - cy) <= r;
function inCapsule(x, y, ax, ay, bx, by, r) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return len(x - (ax + t * dx), y - (ay + t * dy)) <= r;
}
function inRoundRect(x, y, r) {
  const cx = Math.min(Math.max(x, r), 1 - r), cy = Math.min(Math.max(y, r), 1 - r);
  return len(x - cx, y - cy) <= r;
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

const BG_A = [33, 74, 112], BG_B = [16, 27, 40];     // Steam blue -> deep navy
const WHITE = [255, 255, 255];

// colour of one sample (null = transparent)
function sample(x, y, small) {
  if (!inRoundRect(x, y, 0.22)) return null;
  let c = mix(BG_A, BG_B, Math.min(1, (x + y) / 1.6));

  // Steam-style mark, centred on the tile
  const big = [0.595, 0.42], sm = [0.305, 0.68];
  const white =
    inCapsule(x, y, sm[0], sm[1], big[0], big[1], small ? 0.09 : 0.075) ||
    inCircle(x, y, big[0], big[1], 0.235) ||
    inCircle(x, y, sm[0], sm[1], 0.13);
  if (white) c = WHITE;
  if (inCircle(x, y, big[0], big[1], 0.165)) c = mix(BG_A, BG_B, 0.4);
  if (inCircle(x, y, big[0], big[1], 0.105)) c = WHITE;
  if (inCircle(x, y, sm[0], sm[1], 0.07) && !small) c = mix(BG_A, BG_B, 0.55);
  return c;
}

function icon(size) {
  const SS = 8;
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const small = size <= 32;
  for (let py = 0; py < size; py++) {
    raw[py * (size * 4 + 1)] = 0;
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
        const c = sample((px + (sx + 0.5) / SS) / size, (py + (sy + 0.5) / SS) / size, small);
        if (c) { r += c[0]; g += c[1]; b += c[2]; a++; }
      }
      const o = py * (size * 4 + 1) + 1 + px * 4;
      raw[o] = a ? Math.round(r / a) : 0;
      raw[o + 1] = a ? Math.round(g / a) : 0;
      raw[o + 2] = a ? Math.round(b / a) : 0;
      raw[o + 3] = Math.round((a / (SS * SS)) * 255);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const out = path.join(__dirname, '..', '..', 'icons');
fs.mkdirSync(out, { recursive: true });
for (const s of [16, 32, 48, 128]) fs.writeFileSync(path.join(out, `icon${s}.png`), icon(s));
console.log('icons written to', out);

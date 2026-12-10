import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SIZE = 512;
const SCALE = SIZE / 256;
const pixels = Buffer.alloc(SIZE * SIZE * 4);

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function setPixel(x, y, r, g, b, a = 255) {
  if (x < 0 || x >= SIZE || y < 0 || y >= SIZE) return;
  const idx = (y * SIZE + x) * 4;
  pixels[idx] = r;
  pixels[idx + 1] = g;
  pixels[idx + 2] = b;
  pixels[idx + 3] = a;
}

function inRoundedRect(x, y, left, top, w, h, radius) {
  const right = left + w;
  const bottom = top + h;
  if (x < left || x >= right || y < top || y >= bottom) return false;
  const cx = x < left + radius ? left + radius : x >= right - radius ? right - radius - 1 : x;
  const cy = y < top + radius ? top + radius : y >= bottom - radius ? bottom - radius - 1 : y;
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= radius * radius;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

// Minimal Mirage monogram: rounded #2563EB square + crisp white 'M' prism strokes
for (let y = 0; y < SIZE; y += 1) {
  for (let x = 0; x < SIZE; x += 1) {
    if (!inRoundedRect(x, y, 16 * SCALE, 16 * SCALE, 224 * SCALE, 224 * SCALE, 52 * SCALE)) {
      setPixel(x, y, 0, 0, 0, 0);
      continue;
    }

    // #2563EB background
    setPixel(x, y, 37, 99, 235, 255);

    const dTopLeft = distToSegment(x, y, 64 * SCALE, 90 * SCALE, 128 * SCALE, 60 * SCALE);
    const dTopRight = distToSegment(x, y, 128 * SCALE, 60 * SCALE, 192 * SCALE, 90 * SCALE);
    if (dTopLeft <= 7 * SCALE || dTopRight <= 7 * SCALE) {
      setPixel(x, y, 191, 219, 254, 255); // #BFDBFE top chevron
    }

    const dLeft = distToSegment(x, y, 64 * SCALE, 184 * SCALE, 64 * SCALE, 90 * SCALE);
    const dDiagL = distToSegment(x, y, 64 * SCALE, 90 * SCALE, 128 * SCALE, 140 * SCALE);
    const dDiagR = distToSegment(x, y, 128 * SCALE, 140 * SCALE, 192 * SCALE, 90 * SCALE);
    const dRight = distToSegment(x, y, 192 * SCALE, 90 * SCALE, 192 * SCALE, 184 * SCALE);
    if (Math.min(dLeft, dDiagL, dDiagR, dRight) <= 10 * SCALE) {
      setPixel(x, y, 255, 255, 255, 255);
    }
  }
}

const rawRows = Buffer.alloc(SIZE * (1 + SIZE * 4));
for (let y = 0; y < SIZE; y += 1) {
  const rowStart = y * (1 + SIZE * 4);
  rawRows[rowStart] = 0;
  pixels.copy(rawRows, rowStart + 1, y * SIZE * 4, (y + 1) * SIZE * 4);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8;
ihdr[9] = 6;
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;

const idat = zlib.deflateSync(rawRows, { level: 9 });
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  pngChunk('IHDR', ihdr),
  pngChunk('IDAT', idat),
  pngChunk('IEND', Buffer.alloc(0))
]);

fs.mkdirSync(path.resolve('build'), { recursive: true });
fs.writeFileSync(path.resolve('build/icon.png'), png);
console.log('Generated Mirage build/icon.png:', png.length, 'bytes');

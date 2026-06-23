// Generates a small, tileable RGBA paper-grain PNG with no external deps.
// Each pixel is the warm shadow brown (#5B4A2E) with a low, random alpha so the
// texture reads as faint specks when laid over the cream paper base.
//
//   node scripts/gen-grain.js
//
// Output: assets/textures/grain.png

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const SIZE = 128; // tile dimension
const R = 0x5b;
const G = 0x4a;
const B = 0x2e;

// CRC32 table
const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const body = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

// Build raw image data: each scanline prefixed with filter byte 0.
const stride = SIZE * 4;
const raw = Buffer.alloc((stride + 1) * SIZE);
let seed = 1337;
function rand() {
  // simple LCG for repeatable noise
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
}

for (let y = 0; y < SIZE; y++) {
  const rowStart = y * (stride + 1);
  raw[rowStart] = 0; // filter: none
  for (let x = 0; x < SIZE; x++) {
    const o = rowStart + 1 + x * 4;
    // Most pixels nearly transparent; occasional slightly stronger speck.
    const n = rand();
    let alpha;
    if (n > 0.92) alpha = 14 + Math.floor(rand() * 10); // rare darker fleck
    else if (n > 0.6) alpha = 4 + Math.floor(rand() * 6); // light grain
    else alpha = Math.floor(rand() * 4); // near-clear
    raw[o] = R;
    raw[o + 1] = G;
    raw[o + 2] = B;
    raw[o + 3] = alpha;
  }
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // color type RGBA
ihdr[10] = 0; // compression
ihdr[11] = 0; // filter
ihdr[12] = 0; // interlace

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);

const outDir = path.join(__dirname, '..', 'assets', 'textures');
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'grain.png');
fs.writeFileSync(outPath, png);
console.log(`Wrote ${outPath} (${png.length} bytes, ${SIZE}x${SIZE} RGBA)`);

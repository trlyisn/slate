const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, colorType, pixelData) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = colorType; // 2 = RGB (no alpha), 6 = RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const channels = colorType === 6 ? 4 : 3;
  const rowStride = width * channels;
  const raw = Buffer.alloc((rowStride + 1) * height);
  for (let y = 0; y < height; y++) {
    const outOff = y * (rowStride + 1);
    raw[outOff] = 0; // filter type None
    pixelData.copy(raw, outOff + 1, y * rowStride, (y + 1) * rowStride);
  }

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function sdRoundedRect(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - (hw - r);
  const dy = Math.abs(py - cy) - (hh - r);
  const outside = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  const inside = Math.min(Math.max(dx, dy), 0);
  return outside + inside - r;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function blend(dst, src, alpha) {
  return Math.round(dst * (1 - alpha) + src * alpha);
}

/**
 * Renders the minimalist geometric "Slate" stacked-layers emblem:
 * three crisp angled horizontal monolith bars suggesting layered media cards.
 */
function sampleEmblem(nx, ny) {
  // Subtle perspective skew for clean architectural look
  const barDefs = [
    { cx: 0.5, cy: 0.34, hw: 0.255, hh: 0.048, r: 0.022, tone: 242, alpha: 0.96 },
    { cx: 0.5, cy: 0.5, hw: 0.205, hh: 0.048, r: 0.022, tone: 178, alpha: 0.92 },
    { cx: 0.5, cy: 0.66, hw: 0.145, hh: 0.048, r: 0.022, tone: 122, alpha: 0.88 },
  ];

  // Outer subtle frame ring for icon depth
  let outR = 0;
  let outG = 0;
  let outB = 0;
  let outA = 0;

  for (const bar of barDefs) {
    const d = sdRoundedRect(nx, ny, bar.cx, bar.cy, bar.hw, bar.hh, bar.r);
    const cov = clamp01(0.5 - d * 512) * bar.alpha;
    if (cov > outA) {
      outR = bar.tone;
      outG = bar.tone;
      outB = Math.min(255, bar.tone + 4);
      outA = cov;
    }
  }
  return [outR, outG, outB, outA];
}

function generateIcon(outPath) {
  const size = 1024;
  const buf = Buffer.alloc(size * size * 3);
  const bgR = 10; // #0A0A0C
  const bgG = 10;
  const bgB = 12;

  for (let y = 0; y < size; y++) {
    const ny = (y + 0.5) / size;
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5) / size;
      // Subtle radial matte sheen centered near top
      const distTop = Math.hypot(nx - 0.5, ny - 0.28);
      const sheen = Math.max(0, 1 - distTop * 1.45) * 14;
      let r = bgR + sheen;
      let g = bgG + sheen;
      let b = bgB + sheen + sheen * 0.12;

      // Subtle hairline squircle inset border
      const frameDist = Math.abs(sdRoundedRect(nx, ny, 0.5, 0.5, 0.42, 0.42, 0.095));
      const frameCov = clamp01(0.5 - (frameDist - 0.0022) * size) * 0.14;
      r = blend(r, 255, frameCov);
      g = blend(g, 255, frameCov);
      b = blend(b, 255, frameCov);

      const [er, eg, eb, ea] = sampleEmblem(nx, ny);
      r = blend(r, er, ea);
      g = blend(g, eg, ea);
      b = blend(b, eb, ea);

      const off = (y * size + x) * 3;
      buf[off] = Math.min(255, Math.max(0, Math.round(r)));
      buf[off + 1] = Math.min(255, Math.max(0, Math.round(g)));
      buf[off + 2] = Math.min(255, Math.max(0, Math.round(b)));
    }
  }

  fs.writeFileSync(outPath, encodePng(size, size, 2, buf));
}

function generateSplashIcon(outPath) {
  const size = 512;
  const buf = Buffer.alloc(size * size * 4);

  for (let y = 0; y < size; y++) {
    const ny = (y + 0.5) / size;
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5) / size;
      const [er, eg, eb, ea] = sampleEmblem(nx, ny);
      const off = (y * size + x) * 4;
      buf[off] = er;
      buf[off + 1] = eg;
      buf[off + 2] = eb;
      buf[off + 3] = Math.round(ea * 255);
    }
  }

  fs.writeFileSync(outPath, encodePng(size, size, 6, buf));
}

const assetsDir = path.join(__dirname, '..', 'assets');
fs.mkdirSync(assetsDir, { recursive: true });
generateIcon(path.join(assetsDir, 'icon.png'));
generateSplashIcon(path.join(assetsDir, 'splash-icon.png'));
console.log('Generated assets/icon.png (1024x1024 RGB) and assets/splash-icon.png (512x512 RGBA)');

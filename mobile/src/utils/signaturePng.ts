export interface SignaturePoint {
  x: number;
  y: number;
}

export type SignatureStroke = SignaturePoint[];

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function adler32(bytes: Uint8Array): number {
  let a = 1;
  let b = 0;
  const MOD = 65521;
  for (let i = 0; i < bytes.length; i++) {
    a = (a + bytes[i]) % MOD;
    b = (b + a) % MOD;
  }
  return ((b << 16) | a) >>> 0;
}

function writeUInt32BE(buf: Uint8Array, offset: number, val: number): void {
  buf[offset] = (val >>> 24) & 0xff;
  buf[offset + 1] = (val >>> 16) & 0xff;
  buf[offset + 2] = (val >>> 8) & 0xff;
  buf[offset + 3] = val & 0xff;
}

function makeChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  writeUInt32BE(out, 0, data.length);
  for (let i = 0; i < 4; i++) {
    out[4 + i] = type.charCodeAt(i);
  }
  out.set(data, 8);
  const crc = crc32(out.subarray(4, 8 + data.length));
  writeUInt32BE(out, 8 + data.length, crc);
  return out;
}

function uint8ToBase64(bytes: Uint8Array): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let result = '';
  let i = 0;
  for (; i + 2 < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    result +=
      chars[(n >>> 18) & 63] +
      chars[(n >>> 12) & 63] +
      chars[(n >>> 6) & 63] +
      chars[n & 63];
  }
  const rem = bytes.length - i;
  if (rem === 1) {
    const n = bytes[i];
    result += chars[(n >>> 2) & 63] + chars[(n << 4) & 63] + '==';
  } else if (rem === 2) {
    const n = (bytes[i] << 8) | bytes[i + 1];
    result += chars[(n >>> 10) & 63] + chars[(n >>> 4) & 63] + chars[(n << 2) & 63] + '=';
  }
  return result;
}

/**
 * Rasterizes drawn touch strokes into a valid PNG data URI (`data:image/png;base64,...`)
 * without requiring WebView or native canvas snapshots. Compatible with both React Native
 * `<Image>` and ERP web `<img src>`.
 */
export function strokesToPngDataUrl(
  strokes: SignatureStroke[],
  sourceWidth: number,
  sourceHeight: number,
  outWidth = 360,
  outHeight = 130,
): string {
  const safeSrcW = Math.max(1, sourceWidth);
  const safeSrcH = Math.max(1, sourceHeight);

  // 8-bit grayscale pixel buffer (255 = crisp white background, 17 = #111827 ink)
  const pixels = new Uint8Array(outWidth * outHeight);
  pixels.fill(255);

  const stampDisc = (cx: number, cy: number, r = 1.6) => {
    const minX = Math.max(0, Math.floor(cx - r));
    const maxX = Math.min(outWidth - 1, Math.ceil(cx + r));
    const minY = Math.max(0, Math.floor(cy - r));
    const maxY = Math.min(outHeight - 1, Math.ceil(cy + r));
    const r2 = r * r;
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const dx = px - cx;
        const dy = py - cy;
        if (dx * dx + dy * dy <= r2) {
          pixels[py * outWidth + px] = 20;
        }
      }
    }
  };

  for (const stroke of strokes) {
    if (stroke.length === 0) continue;
    for (let i = 0; i < stroke.length; i++) {
      const p1 = stroke[i];
      const x1 = (p1.x / safeSrcW) * outWidth;
      const y1 = (p1.y / safeSrcH) * outHeight;
      stampDisc(x1, y1);
      if (i > 0) {
        const p0 = stroke[i - 1];
        const x0 = (p0.x / safeSrcW) * outWidth;
        const y0 = (p0.y / safeSrcH) * outHeight;
        const dist = Math.hypot(x1 - x0, y1 - y0);
        const steps = Math.max(1, Math.ceil(dist));
        for (let s = 1; s < steps; s++) {
          const t = s / steps;
          stampDisc(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
        }
      }
    }
  }

  // Build raw PNG scanlines (filter byte 0 per row)
  const stride = 1 + outWidth;
  const raw = new Uint8Array(stride * outHeight);
  for (let y = 0; y < outHeight; y++) {
    raw[y * stride] = 0;
    raw.set(pixels.subarray(y * outWidth, (y + 1) * outWidth), y * stride + 1);
  }

  // Uncompressed zlib stream (stored DEFLATE blocks)
  const MAX_BLOCK = 65535;
  const blockCount = Math.ceil(raw.length / MAX_BLOCK);
  const zlib = new Uint8Array(2 + raw.length + blockCount * 5 + 4);
  zlib[0] = 0x78;
  zlib[1] = 0x01;
  let pos = 2;
  for (let offset = 0; offset < raw.length; offset += MAX_BLOCK) {
    const end = Math.min(raw.length, offset + MAX_BLOCK);
    const len = end - offset;
    const isLast = end >= raw.length;
    zlib[pos++] = isLast ? 0x01 : 0x00;
    zlib[pos++] = len & 0xff;
    zlib[pos++] = (len >>> 8) & 0xff;
    const nlen = (~len) & 0xffff;
    zlib[pos++] = nlen & 0xff;
    zlib[pos++] = (nlen >>> 8) & 0xff;
    zlib.set(raw.subarray(offset, end), pos);
    pos += len;
  }
  writeUInt32BE(zlib, pos, adler32(raw));

  // IHDR chunk (8-bit grayscale = colorType 0)
  const ihdr = new Uint8Array(13);
  writeUInt32BE(ihdr, 0, outWidth);
  writeUInt32BE(ihdr, 4, outHeight);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 0; // grayscale
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdrChunk = makeChunk('IHDR', ihdr);
  const idatChunk = makeChunk('IDAT', zlib);
  const iendChunk = makeChunk('IEND', new Uint8Array(0));

  const png = new Uint8Array(
    signature.length + ihdrChunk.length + idatChunk.length + iendChunk.length,
  );
  let cursor = 0;
  png.set(signature, cursor);
  cursor += signature.length;
  png.set(ihdrChunk, cursor);
  cursor += ihdrChunk.length;
  png.set(idatChunk, cursor);
  cursor += idatChunk.length;
  png.set(iendChunk, cursor);

  return `data:image/png;base64,${uint8ToBase64(png)}`;
}


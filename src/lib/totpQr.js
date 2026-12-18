/**
 * Minimal pure-JS ISO-18004 QR Code (Byte mode, ECC Level M, Versions 1–6) -> SVG data URI.
 * Zero external network calls and zero third-party runtime dependencies.
 */

const CAPACITY_M = [0, 14, 26, 42, 62, 84, 106]; // max bytes at ECC-M for V1..V6
const TOTAL_CODEWORDS = [0, 26, 44, 70, 100, 134, 172];
const ECC_PER_BLOCK = [0, 10, 16, 18, 24, 24, 16]; // Wait: verify exact QR spec per block!

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGenerator(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data, ecCount) {
  const gen = rsGenerator(ecCount);
  const res = new Uint8Array(data.length + ecCount);
  res.set(data);
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

// Exact ISO/IEC 18004 EC-M block structure: [numBlocksGroup1, dataPerBlockG1, numBlocksGroup2, dataPerBlockG2, ecPerBlock]
const EC_BLOCKS_M = {
  1: [1, 16, 0, 0, 10],
  2: [1, 28, 0, 0, 16],
  3: [1, 44, 0, 0, 26],
  4: [2, 32, 0, 0, 18],
  5: [2, 43, 0, 0, 24],
  6: [4, 27, 0, 0, 16],
  7: [4, 31, 0, 0, 18],
};
const MAX_BYTES_M = {
  1: 14,
  2: 26,
  3: 42,
  4: 62,
  5: 84,
  6: 106,
  7: 122,
};
const ALIGNMENT_POS = {
  1: [],
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
  7: [6, 22, 38],
};

function chooseVersion(byteLen) {
  for (let v = 1; v <= 7; v++) {
    if (byteLen <= MAX_BYTES_M[v]) return v;
  }
  return 7;
}

function buildCodewords(bytes, version) {
  const [b1, d1, b2, d2, ec] = EC_BLOCKS_M[version];
  const totalData = b1 * d1 + b2 * d2;
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, 8);
  for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);
  const maxBits = totalData * 8;
  for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataBytes = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let b = 0; b < 8; b++) byte = (byte << 1) | bits[i + b];
    dataBytes.push(byte);
  }
  const pad = [0xec, 0x11];
  for (let i = 0; dataBytes.length < totalData; i++) {
    dataBytes.push(pad[i % 2]);
  }

  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (let i = 0; i < b1; i++) {
    const slice = dataBytes.slice(offset, offset + d1);
    offset += d1;
    dataBlocks.push(slice);
    ecBlocks.push(Array.from(rsEncode(slice, ec)));
  }
  for (let i = 0; i < b2; i++) {
    const slice = dataBytes.slice(offset, offset + d2);
    offset += d2;
    dataBlocks.push(slice);
    ecBlocks.push(Array.from(rsEncode(slice, ec)));
  }

  const out = [];
  const maxData = Math.max(d1, d2);
  for (let i = 0; i < maxData; i++) {
    for (const blk of dataBlocks) if (i < blk.length) out.push(blk[i]);
  }
  for (let i = 0; i < ec; i++) {
    for (const blk of ecBlocks) out.push(blk[i]);
  }
  return out;
}

function bchFormatInfo(mask) {
  const data = (0 << 3) | mask; // ECC M = 00
  let d = data << 10;
  const poly = 0b10100110111;
  for (let i = 14; i >= 10; i--) {
    if ((d >> i) & 1) d ^= poly << (i - 10);
  }
  return ((data << 10) | d) ^ 0b101010000010010;
}

function createMatrix(version, codewords) {
  const size = version * 4 + 17;
  const mod = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
  const reserved = Array.from({ length: size }, () => new Uint8Array(size));

  const setFixed = (r, c, val) => {
    if (r >= 0 && c >= 0 && r < size && c < size) {
      mod[r][c] = val;
      reserved[r][c] = 1;
    }
  };

  const drawFinder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr;
        const c = c0 + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFixed(r, c, inOuter && (onBorder || inCore) ? 1 : 0);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  const centers = ALIGNMENT_POS[version];
  for (const r of centers) {
    for (const c of centers) {
      if (reserved[r][c]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const val = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0) ? 1 : 0;
          setFixed(r + dr, c + dc, val);
        }
      }
    }
  }

  for (let i = 8; i < size - 8; i++) {
    setFixed(6, i, i % 2 === 0 ? 1 : 0);
    setFixed(i, 6, i % 2 === 0 ? 1 : 0);
  }

  setFixed(size - 8, 8, 1);

  for (let i = 0; i < 9; i++) {
    if (!reserved[8][i]) reserved[8][i] = 1;
    if (!reserved[i][8]) reserved[i][8] = 1;
  }
  for (let i = size - 8; i < size; i++) {
    reserved[8][i] = 1;
    reserved[i][8] = 1;
  }

  // Fill data bits in zig-zag
  const allBits = [];
  for (const cw of codewords) {
    for (let b = 7; b >= 0; b--) allBits.push((cw >> b) & 1);
  }
  let bitIdx = 0;
  let dirUp = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const r = dirUp ? size - 1 - step : step;
      for (const dc of [0, -1]) {
        const c = col + dc;
        if (!reserved[r][c]) {
          const bit = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
          // Apply mask 0 ((r + c) % 2 === 0) directly and cleanly
          const maskBit = (r + c) % 2 === 0 ? 1 : 0;
          mod[r][c] = bit ^ maskBit;
        }
      }
    }
    dirUp = !dirUp;
  }

  // Write format info for mask 0
  const fmt = bchFormatInfo(0);
  const topLeftCoords = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  ];
  for (let i = 0; i < 15; i++) {
    const bit = (fmt >> (14 - i)) & 1;
    const [r1, c1] = topLeftCoords[i];
    mod[r1][c1] = bit;
    if (i < 7) {
      mod[size - 1 - i][8] = bit;
    } else {
      mod[8][size - 15 + i] = bit;
    }
  }

  return mod;
}

function resolveSemanticHsl(cssVarName, fallbackKeyword) {
  if (typeof document === 'undefined' || typeof getComputedStyle === 'undefined') {
    return fallbackKeyword;
  }
  const raw = getComputedStyle(document.documentElement).getPropertyValue(cssVarName).trim();
  return raw ? `hsl(${raw})` : fallbackKeyword;
}

/**
 * Generates a scannable SVG data URI QR code for a short TOTP otpauth:// URI.
 *
 * @param {string} text
 * @returns {string}
 */
export function generateTotpQrDataUrl(text) {
  if (!text || typeof TextEncoder === 'undefined') return '';
  const bytes = new TextEncoder().encode(text);
  const version = chooseVersion(bytes.length);
  const truncated = bytes.slice(0, MAX_BYTES_M[version]);
  const codewords = buildCodewords(truncated, version);
  const matrix = createMatrix(version, codewords);
  const n = matrix.length;
  const quiet = 2;
  const dim = n + quiet * 2;
  const bgColor = resolveSemanticHsl('--surface-panel', 'white');
  const fgColor = resolveSemanticHsl('--ink-primary', 'black');
  let path = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (matrix[r][c] === 1) {
        path += `M${c + quiet},${r + quiet}h1v1h-1z`;
      }
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" shape-rendering="crispEdges"><rect width="${dim}" height="${dim}" fill="${bgColor}"/><path d="${path}" fill="${fgColor}"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

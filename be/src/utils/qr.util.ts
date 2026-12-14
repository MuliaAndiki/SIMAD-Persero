import { randomInt } from 'node:crypto';

/**
 * Utilitas QR Code & kode verifikasi pribadi sertifikat tanpa dependensi eksternal.
 * Mengimplementasikan encoder QR Code ISO/IEC 18004 Byte Mode dengan
 * Error Correction Level M untuk Versi 1–10 (hingga 213 byte).
 */

const SAFE_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const PERSONAL_CODE_PREFIX = 'SIMAD';

/** Membuat kode verifikasi pribadi unik ringkas dengan format `SIMAD-XXXX-XXXX`. */
export function generatePersonalVerificationCode(): string {
  const randomSegment = (length: number): string => {
    let out = '';
    for (let i = 0; i < length; i += 1) {
      out += SAFE_CODE_ALPHABET[randomInt(0, SAFE_CODE_ALPHABET.length)];
    }
    return out;
  };
  return `${PERSONAL_CODE_PREFIX}-${randomSegment(4)}-${randomSegment(4)}`;
}

// ─── ISO/IEC 18004 GF(256) & Tabel Kapasitas ECC Level M (V1..V10) ───────────

interface EcVersionSpec {
  version: number;
  totalCodewords: number;
  ecPerBlock: number;
  group1Blocks: number;
  group1Data: number;
  group2Blocks: number;
  group2Data: number;
  alignments: readonly number[];
}

const EC_M_SPECS: readonly EcVersionSpec[] = [
  {
    version: 1,
    totalCodewords: 26,
    ecPerBlock: 10,
    group1Blocks: 1,
    group1Data: 16,
    group2Blocks: 0,
    group2Data: 0,
    alignments: [],
  },
  {
    version: 2,
    totalCodewords: 44,
    ecPerBlock: 16,
    group1Blocks: 1,
    group1Data: 28,
    group2Blocks: 0,
    group2Data: 0,
    alignments: [6, 18],
  },
  {
    version: 3,
    totalCodewords: 70,
    ecPerBlock: 26,
    group1Blocks: 1,
    group1Data: 44,
    group2Blocks: 0,
    group2Data: 0,
    alignments: [6, 22],
  },
  {
    version: 4,
    totalCodewords: 100,
    ecPerBlock: 18,
    group1Blocks: 2,
    group1Data: 32,
    group2Blocks: 0,
    group2Data: 0,
    alignments: [6, 26],
  },
  {
    version: 5,
    totalCodewords: 134,
    ecPerBlock: 24,
    group1Blocks: 2,
    group1Data: 43,
    group2Blocks: 0,
    group2Data: 0,
    alignments: [6, 30],
  },
  {
    version: 6,
    totalCodewords: 172,
    ecPerBlock: 16,
    group1Blocks: 4,
    group1Data: 27,
    group2Blocks: 0,
    group2Data: 0,
    alignments: [6, 34],
  },
  {
    version: 7,
    totalCodewords: 196,
    ecPerBlock: 18,
    group1Blocks: 4,
    group1Data: 31,
    group2Blocks: 0,
    group2Data: 0,
    alignments: [6, 22, 38],
  },
  {
    version: 8,
    totalCodewords: 242,
    ecPerBlock: 22,
    group1Blocks: 2,
    group1Data: 38,
    group2Blocks: 2,
    group2Data: 39,
    alignments: [6, 24, 42],
  },
  {
    version: 9,
    totalCodewords: 292,
    ecPerBlock: 22,
    group1Blocks: 3,
    group1Data: 36,
    group2Blocks: 2,
    group2Data: 37,
    alignments: [6, 26, 46],
  },
  {
    version: 10,
    totalCodewords: 346,
    ecPerBlock: 26,
    group1Blocks: 4,
    group1Data: 43,
    group2Blocks: 1,
    group2Data: 44,
    alignments: [6, 28, 50],
  },
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) {
      x ^= 0x11d;
    }
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255] as number;
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[(GF_LOG[a] as number) + (GF_LOG[b] as number)] as number;
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i += 1) {
    const next = new Uint8Array(poly.length + 1);
    const root = GF_EXP[i] as number;
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j] as number;
      next[j + 1] ^= gfMul(poly[j] as number, root);
    }
    poly = next;
  }
  return poly;
}

function computeReedSolomon(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const rem = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i += 1) {
    const factor = (data[i] as number) ^ (rem[0] as number);
    rem.copyWithin(0, 1);
    rem[ecCount - 1] = 0;
    for (let j = 0; j < ecCount; j += 1) {
      rem[j] ^= gfMul(gen[j + 1] as number, factor);
    }
  }
  return rem;
}

function pushBits(bits: number[], value: number, width: number): void {
  for (let i = width - 1; i >= 0; i -= 1) {
    bits.push((value >>> i) & 1);
  }
}

function selectSpec(byteLength: number): EcVersionSpec {
  for (const spec of EC_M_SPECS) {
    const totalDataCodewords =
      spec.group1Blocks * spec.group1Data + spec.group2Blocks * spec.group2Data;
    const countBits = spec.version <= 9 ? 8 : 16;
    const totalDataBits = totalDataCodewords * 8;
    if (4 + countBits + byteLength * 8 <= totalDataBits) {
      return spec;
    }
  }
  throw new Error(`Teks QR melebihi kapasitas versi 10 ECC-M (${byteLength} bytes)`);
}

function buildFinalCodewords(payload: Uint8Array, spec: EcVersionSpec): Uint8Array {
  const totalData = spec.group1Blocks * spec.group1Data + spec.group2Blocks * spec.group2Data;
  const countBits = spec.version <= 9 ? 8 : 16;
  const bits: number[] = [];

  pushBits(bits, 0b0100, 4); // Byte mode
  pushBits(bits, payload.length, countBits);
  for (const b of payload) {
    pushBits(bits, b, 8);
  }

  const maxBits = totalData * 8;
  const terminatorLen = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < terminatorLen; i += 1) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (bits.length < maxBits) {
    pushBits(bits, padBytes[padIdx % 2] as number, 8);
    padIdx += 1;
  }

  const dataBytes = new Uint8Array(totalData);
  for (let i = 0; i < totalData; i += 1) {
    let val = 0;
    for (let b = 0; b < 8; b += 1) {
      val = (val << 1) | (bits[i * 8 + b] as number);
    }
    dataBytes[i] = val;
  }

  const blocks: Uint8Array[] = [];
  const eccBlocks: Uint8Array[] = [];
  let offset = 0;

  for (let i = 0; i < spec.group1Blocks; i += 1) {
    const slice = dataBytes.subarray(offset, offset + spec.group1Data);
    blocks.push(slice);
    eccBlocks.push(computeReedSolomon(slice, spec.ecPerBlock));
    offset += spec.group1Data;
  }
  for (let i = 0; i < spec.group2Blocks; i += 1) {
    const slice = dataBytes.subarray(offset, offset + spec.group2Data);
    blocks.push(slice);
    eccBlocks.push(computeReedSolomon(slice, spec.ecPerBlock));
    offset += spec.group2Data;
  }

  const result: number[] = [];
  const maxDataBlockLen = Math.max(spec.group1Data, spec.group2Data);
  for (let col = 0; col < maxDataBlockLen; col += 1) {
    for (const block of blocks) {
      if (col < block.length) result.push(block[col] as number);
    }
  }
  for (let col = 0; col < spec.ecPerBlock; col += 1) {
    for (const ec of eccBlocks) {
      result.push(ec[col] as number);
    }
  }
  return new Uint8Array(result);
}

// ─── Matrix Construction & Mask Evaluation ────────────────────────────────────

function createMatrix(size: number) {
  const modules = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const isFunction = Array.from({ length: size }, () => Array<boolean>(size).fill(false));

  const setFn = (row: number, col: number, dark: boolean) => {
    if (row < 0 || row >= size || col < 0 || col >= size) return;
    modules[row]![col] = dark;
    isFunction[row]![col] = true;
  };

  const drawFinder = (topRow: number, leftCol: number) => {
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const rr = topRow + r;
        const cc = leftCol + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        const dist = Math.max(Math.abs(r - 3), Math.abs(c - 3));
        setFn(rr, cc, dist !== 2 && dist !== 4);
      }
    }
  };

  return { modules, isFunction, setFn, drawFinder };
}

function drawVersionBits(
  version: number,
  size: number,
  setFn: (r: number, c: number, d: boolean) => void,
) {
  if (version < 7) return;
  let rem = version;
  for (let i = 0; i < 12; i += 1) {
    rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
  }
  const bits = (version << 12) | rem;
  for (let i = 0; i < 18; i += 1) {
    const dark = ((bits >>> i) & 1) !== 0;
    const a = size - 11 + (i % 3);
    const b = Math.floor(i / 3);
    setFn(a, b, dark);
    setFn(b, a, dark);
  }
}

function drawFormatBits(
  mask: number,
  size: number,
  setFn: (r: number, c: number, d: boolean) => void,
) {
  // ECC Level M = 0b00 -> data = (0 << 3) | mask = mask
  const data = mask;
  let rem = data;
  for (let i = 0; i < 10; i += 1) {
    rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  }
  const bits = ((data << 10) | rem) ^ 0x5412;

  // Salinan 1 (kiri-atas): bit 0 di (0,8) turun hingga (8,8), lalu ke kiri menuju bit 14 di (8,0)
  for (let i = 0; i <= 5; i += 1) setFn(i, 8, ((bits >>> i) & 1) !== 0);
  setFn(7, 8, ((bits >>> 6) & 1) !== 0);
  setFn(8, 8, ((bits >>> 7) & 1) !== 0);
  setFn(8, 7, ((bits >>> 8) & 1) !== 0);
  for (let i = 9; i < 15; i += 1) setFn(8, 14 - i, ((bits >>> i) & 1) !== 0);

  // Salinan 2 (kanan-atas bit 0..7 ke kiri, kiri-bawah bit 8..14 ke bawah)
  for (let i = 0; i < 8; i += 1) setFn(8, size - 1 - i, ((bits >>> i) & 1) !== 0);
  for (let i = 8; i < 15; i += 1) setFn(size - 15 + i, 8, ((bits >>> i) & 1) !== 0);
  setFn(size - 8, 8, true);
}

function maskPredicate(mask: number, row: number, col: number): boolean {
  switch (mask) {
    case 0:
      return (row + col) % 2 === 0;
    case 1:
      return row % 2 === 0;
    case 2:
      return col % 3 === 0;
    case 3:
      return (row + col) % 3 === 0;
    case 4:
      return (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0;
    case 5:
      return ((row * col) % 2) + ((row * col) % 3) === 0;
    case 6:
      return (((row * col) % 2) + ((row * col) % 3)) % 2 === 0;
    case 7:
      return (((row + col) % 2) + ((row * col) % 3)) % 2 === 0;
    default:
      return false;
  }
}

function computePenalty(modules: boolean[][]): number {
  const size = modules.length;
  let penalty = 0;

  // N1: 5+ consecutive same-colored modules in row/col
  const evalLine = (getCell: (i: number) => boolean) => {
    let runColor = getCell(0);
    let runLen = 1;
    let score = 0;
    for (let i = 1; i < size; i += 1) {
      const c = getCell(i);
      if (c === runColor) {
        runLen += 1;
        if (runLen === 5) score += 3;
        else if (runLen > 5) score += 1;
      } else {
        runColor = c;
        runLen = 1;
      }
    }
    return score;
  };

  for (let r = 0; r < size; r += 1) {
    penalty += evalLine((c) => Boolean(modules[r]?.[c]));
    penalty += evalLine((c) => Boolean(modules[c]?.[r]));
  }

  // N2: 2x2 blocks
  for (let r = 0; r < size - 1; r += 1) {
    for (let c = 0; c < size - 1; c += 1) {
      const v = modules[r]?.[c];
      if (v === modules[r]?.[c + 1] && v === modules[r + 1]?.[c] && v === modules[r + 1]?.[c + 1]) {
        penalty += 3;
      }
    }
  }

  // N3: finder-like 1:1:3:1:1 patterns (with 4 light margin)
  const checkFinderRun = (line: boolean[]): number => {
    let score = 0;
    for (let i = 0; i <= line.length - 11; i += 1) {
      const patA =
        line[i] &&
        !line[i + 1] &&
        line[i + 2] &&
        line[i + 3] &&
        line[i + 4] &&
        !line[i + 5] &&
        line[i + 6] &&
        !line[i + 7] &&
        !line[i + 8] &&
        !line[i + 9] &&
        !line[i + 10];
      const patB =
        !line[i] &&
        !line[i + 1] &&
        !line[i + 2] &&
        !line[i + 3] &&
        line[i + 4] &&
        !line[i + 5] &&
        line[i + 6] &&
        line[i + 7] &&
        line[i + 8] &&
        !line[i + 9] &&
        line[i + 10];
      if (patA || patB) score += 40;
    }
    return score;
  };

  for (let r = 0; r < size; r += 1) {
    penalty += checkFinderRun(modules[r]!);
    const colLine: boolean[] = [];
    for (let c = 0; c < size; c += 1) colLine.push(Boolean(modules[c]?.[r]));
    penalty += checkFinderRun(colLine);
  }

  // N4: dark module ratio deviation from 50%
  let darkCount = 0;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (modules[r]?.[c]) darkCount += 1;
    }
  }
  const k = Math.floor(Math.abs(darkCount * 20 - size * size * 10) / (size * size));
  penalty += k * 10;
  return penalty;
}

/** Menghasilkan matriks boolean QR Code untuk string teks/URL verifikasi. */
export function encodeQrMatrix(text: string): { size: number; modules: boolean[][] } {
  const payload = new TextEncoder().encode(text);
  const spec = selectSpec(payload.length);
  const codewords = buildFinalCodewords(payload, spec);
  const size = 17 + spec.version * 4;

  const { modules, isFunction, setFn, drawFinder } = createMatrix(size);

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    const dark = i % 2 === 0;
    setFn(6, i, dark);
    setFn(i, 6, dark);
  }

  // Alignment patterns
  const pos = spec.alignments;
  for (let i = 0; i < pos.length; i += 1) {
    for (let j = 0; j < pos.length; j += 1) {
      const isCornerOverlap =
        (i === 0 && j === 0) ||
        (i === 0 && j === pos.length - 1) ||
        (i === pos.length - 1 && j === 0);
      if (isCornerOverlap) continue;
      const cr = pos[i] as number;
      const cc = pos[j] as number;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          setFn(cr + dr, cc + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
        }
      }
    }
  }

  // Reserve format & version areas before data placement
  drawFormatBits(0, size, setFn);
  drawVersionBits(spec.version, size, setFn);

  // Place data bits zigzag
  let bitIndex = 0;
  const totalBits = codewords.length * 8;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert += 1) {
      for (let j = 0; j < 2; j += 1) {
        const col = right - j;
        const upward = ((right + 1) & 2) === 0;
        const row = upward ? size - 1 - vert : vert;
        if (!isFunction[row]?.[col] && bitIndex < totalBits) {
          const byte = codewords[bitIndex >>> 3] as number;
          const bit = ((byte >>> (7 - (bitIndex & 7))) & 1) !== 0;
          modules[row]![col] = bit;
          bitIndex += 1;
        }
      }
    }
  }

  // Pick optimal mask (0..7)
  let bestMask = 0;
  let minPenalty = Number.POSITIVE_INFINITY;
  const applyMask = (mask: number) => {
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (!isFunction[r]?.[c] && maskPredicate(mask, r, c)) {
          modules[r]![c] = !modules[r]![c];
        }
      }
    }
  };

  for (let mask = 0; mask < 8; mask += 1) {
    applyMask(mask);
    drawFormatBits(mask, size, setFn);
    const p = computePenalty(modules);
    if (p < minPenalty) {
      minPenalty = p;
      bestMask = mask;
    }
    applyMask(mask); // revert mask
  }

  applyMask(bestMask);
  drawFormatBits(bestMask, size, setFn);

  return { size, modules };
}

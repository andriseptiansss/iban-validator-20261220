import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inDir)[0];
const buf = readFileSync(join(inDir, name));

// VAL[b]: numeric value of a byte after upper-casing (digit 0-9, letter 10-35), -1 else.
// UP[b]: upper-cased byte.
const VAL = new Int8Array(256).fill(-1);
const UP = new Uint8Array(256);
for (let b = 0; b < 256; b++) UP[b] = b;
for (let b = 48; b <= 57; b++) VAL[b] = b - 48;
for (let b = 65; b <= 90; b++) VAL[b] = b - 55;
for (let b = 97; b <= 122; b++) { VAL[b] = b - 87; UP[b] = b - 32; }

// TRANS[(rem << 6) | v]: new remainder after appending value v
// (one digit when v < 10, two digits when v is 10..35).
const TRANS = new Uint8Array(97 * 64);
for (let rem = 0; rem < 97; rem++) {
  for (let v = 0; v < 36; v++) {
    TRANS[(rem << 6) | v] = v < 10 ? (rem * 10 + v) % 97 : (rem * 100 + v) % 97;
  }
}

let out = Buffer.allocUnsafe(Math.max(buf.length, 1 << 20));
let op = 0;

const len = buf.length;
let i = 0;
while (i < len) {
  // one line: [i, lineEnd)
  let lineEnd = buf.indexOf(10, i);
  if (lineEnd < 0) lineEnd = len;
  // scan the line, skipping spaces
  let pos = 0;          // stripped length so far
  let cc0 = 0, cc1 = 0; // upper-cased first two stripped bytes
  let bad = false;
  let remA = 0; // mod-97 of chars from position 4 on
  let remB = 0; // mod-97 of the first 4 chars (6 digits when well-formed)
  for (let j = i; j < lineEnd; j++) {
    const b = buf[j];
    if (b === 32) continue;
    const v = VAL[b];
    if (pos === 0) cc0 = UP[b];
    else if (pos === 1) cc1 = UP[b];
    if (v < 0) { bad = true; break; }
    if (pos < 2) {
      if (v < 10) { bad = true; break; }
      remB = TRANS[(remB << 6) | v];
    } else if (pos < 4) {
      if (v > 9) { bad = true; break; }
      remB = TRANS[(remB << 6) | v];
    } else {
      remA = TRANS[(remA << 6) | v];
    }
    pos++;
    if (pos > 34) { bad = true; break; }
  }
  if (op + 11 > out.length) {
    const bigger = Buffer.allocUnsafe(out.length * 2 + 11);
    out.copy(bigger, 0, 0, op);
    out = bigger;
  }
  if (cc0 < 65 || cc0 > 90 || cc1 < 65 || cc1 > 90) {
    out[op] = 88; out[op + 1] = 88; cc0 = 88; cc1 = 88;
    bad = true;
  } else {
    out[op] = cc0; out[op + 1] = cc1;
  }
  // full number = A followed by B's 6 digits; 10^6 mod 97 = 27
  if (!bad && pos >= 15 && (remA * 27 + remB) % 97 === 1) {
    out[op + 2] = 32; out[op + 3] = 86; out[op + 4] = 65; out[op + 5] = 76;
    out[op + 6] = 73; out[op + 7] = 68; out[op + 8] = 10;
    op += 9;
  } else {
    out[op + 2] = 32; out[op + 3] = 73; out[op + 4] = 78; out[op + 5] = 86;
    out[op + 6] = 65; out[op + 7] = 76; out[op + 8] = 73; out[op + 9] = 68;
    out[op + 10] = 10;
    op += 11;
  }
  i = lineEnd + 1;
}

mkdirSync(outDir, { recursive: true });
const outName = name.endsWith('.in') ? name.slice(0, -3) + '.out' : name + '.out';
writeFileSync(join(outDir, outName), out.subarray(0, op));

/*
 * Lightweight, zero-dependency ISO/IEC 18004 QR Code encoder (Byte mode, ECC Level M, Versions 1..10)
 * Exposes window.QRCodeRenderer.drawToCanvas(canvas, text, options)
 */
(function (global) {
  "use strict";

  // GF(256) with primitive polynomial 0x11D
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) {
      GF_EXP[i] = GF_EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const res = new Uint8Array(data.length + ecCount);
    res.set(data, 0);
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

  // Version tables for ECC Level M (Versions 1..10)
  // [totalCodewords, ecPerBlock, group1Blocks, group1Data, group2Blocks, group2Data, alignCenters]
  const VERSION_M = {
    1:  { total: 26,  ec: 10, g1b: 1, g1d: 16, g2b: 0, g2d: 0,  align: [] },
    2:  { total: 44,  ec: 16, g1b: 1, g1d: 28, g2b: 0, g2d: 0,  align: [6, 18] },
    3:  { total: 70,  ec: 26, g1b: 1, g1d: 44, g2b: 0, g2d: 0,  align: [6, 22] },
    4:  { total: 100, ec: 18, g1b: 2, g1d: 32, g2b: 0, g2d: 0,  align: [6, 26] },
    5:  { total: 134, ec: 24, g1b: 2, g1d: 43, g2b: 0, g2d: 0,  align: [6, 30] },
    6:  { total: 172, ec: 16, g1b: 4, g1d: 27, g2b: 0, g2d: 0,  align: [6, 34] },
    7:  { total: 196, ec: 18, g1b: 4, g1d: 31, g2b: 0, g2d: 0,  align: [6, 22, 38] },
    8:  { total: 242, ec: 22, g1b: 2, g1d: 38, g2b: 2, g2d: 39, align: [6, 24, 42] },
    9:  { total: 292, ec: 22, g1b: 3, g1d: 36, g2b: 2, g2d: 37, align: [6, 26, 46] },
    10: { total: 346, ec: 26, g1b: 4, g1d: 43, g2b: 1, g2d: 44, align: [6, 28, 50] }
  };

  // Version info 18-bit BCH codes for versions 7..10
  const VERSION_INFO_BITS = {
    7: 0x07c94,
    8: 0x085bc,
    9: 0x09a99,
    10: 0x0a4d3
  };

  // Format info 15-bit BCH + XOR mask (0x5412) for ECC Level M (00) and Masks 0..7
  const FORMAT_INFO_M = [
    0x5412, 0x5125, 0x5e7c, 0x5b4b,
    0x45f9, 0x40ce, 0x4f97, 0x4aa0
  ];

  function toUtf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") {
      return Array.from(new TextEncoder().encode(str));
    }
    const utf8 = unescape(encodeURIComponent(str));
    const arr = [];
    for (let i = 0; i < utf8.length; i++) arr.push(utf8.charCodeAt(i));
    return arr;
  }

  function pickVersion(byteLen) {
    for (let v = 1; v <= 10; v++) {
      const cfg = VERSION_M[v];
      const dataCap = cfg.g1b * cfg.g1d + cfg.g2b * cfg.g2d;
      const charCountBits = v <= 9 ? 8 : 16;
      const neededBits = 4 + charCountBits + byteLen * 8;
      if (neededBits <= dataCap * 8) return v;
    }
    return 10;
  }

  function buildCodewords(bytes, version) {
    const cfg = VERSION_M[version];
    const dataCap = cfg.g1b * cfg.g1d + cfg.g2b * cfg.g2d;
    const maxBytes = Math.floor((dataCap * 8 - 4 - (version <= 9 ? 8 : 16)) / 8);
    const payload = bytes.slice(0, maxBytes);

    const bits = [];
    function pushBits(val, len) {
      for (let i = len - 1; i >= 0; i--) {
        bits.push((val >> i) & 1);
      }
    }

    // Mode: Byte (0100)
    pushBits(0b0100, 4);
    pushBits(payload.length, version <= 9 ? 8 : 16);
    for (const b of payload) pushBits(b, 8);

    const totalDataBits = dataCap * 8;
    const term = Math.min(4, totalDataBits - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataBytes = [];
    for (let i = 0; i < bits.length; i += 8) {
      let val = 0;
      for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
      dataBytes.push(val);
    }

    let padToggle = 0;
    while (dataBytes.length < dataCap) {
      dataBytes.push(padToggle === 0 ? 0xec : 0x11);
      padToggle ^= 1;
    }

    // Split into blocks and generate RS ECC
    const blocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let i = 0; i < cfg.g1b; i++) {
      const slice = dataBytes.slice(offset, offset + cfg.g1d);
      blocks.push(slice);
      ecBlocks.push(Array.from(rsEncode(slice, cfg.ec)));
      offset += cfg.g1d;
    }
    for (let i = 0; i < cfg.g2b; i++) {
      const slice = dataBytes.slice(offset, offset + cfg.g2d);
      blocks.push(slice);
      ecBlocks.push(Array.from(rsEncode(slice, cfg.ec)));
      offset += cfg.g2d;
    }

    const interleaved = [];
    const maxDataLen = Math.max(cfg.g1d, cfg.g2d || 0);
    for (let i = 0; i < maxDataLen; i++) {
      for (let b = 0; b < blocks.length; b++) {
        if (i < blocks[b].length) interleaved.push(blocks[b][i]);
      }
    }
    for (let i = 0; i < cfg.ec; i++) {
      for (let b = 0; b < ecBlocks.length; b++) {
        interleaved.push(ecBlocks[b][i]);
      }
    }
    return interleaved;
  }

  function createMatrix(version) {
    const size = version * 4 + 17;
    const modules = Array.from({ length: size }, () => new Int8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    function setMod(r, c, val, func) {
      if (r < 0 || r >= size || c < 0 || c >= size) return;
      modules[r][c] = val ? 1 : 0;
      if (func) isFunc[r][c] = 1;
    }

    function drawFinder(top, left) {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = top + dr;
          const c = left + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          setMod(r, c, inOuter && (onBorder || inCenter), true);
        }
      }
    }

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Alignment patterns
    const align = VERSION_M[version].align;
    for (let i = 0; i < align.length; i++) {
      for (let j = 0; j < align.length; j++) {
        const r = align[i];
        const c = align[j];
        if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
            setMod(r + dr, c + dc, dark, true);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setMod(6, i, i % 2 === 0, true);
      setMod(i, 6, i % 2 === 0, true);
    }

    // Dark module
    setMod(size - 8, 8, true, true);

    // Reserve format areas
    for (let i = 0; i <= 8; i++) {
      if (i !== 6) {
        isFunc[8][i] = 1;
        isFunc[i][8] = 1;
      }
    }
    for (let i = size - 8; i < size; i++) {
      isFunc[8][i] = 1;
      isFunc[i][8] = 1;
    }

    // Reserve & draw version info for v >= 7
    if (version >= 7) {
      const vBits = VERSION_INFO_BITS[version];
      for (let i = 0; i < 18; i++) {
        const bit = (vBits >> i) & 1;
        const a = Math.floor(i / 3);
        const b = size - 11 + (i % 3);
        setMod(a, b, bit, true);
        setMod(b, a, bit, true);
      }
    }

    return { size, modules, isFunc };
  }

  function placeData(matrix, codewords) {
    const { size, modules, isFunc } = matrix;
    let bitIdx = 0;
    const totalBits = codewords.length * 8;
    let up = true;

    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let step = 0; step < size; step++) {
        const r = up ? size - 1 - step : step;
        for (let lr = 0; lr < 2; lr++) {
          const c = right - lr;
          if (!isFunc[r][c]) {
            let bit = 0;
            if (bitIdx < totalBits) {
              const byte = codewords[bitIdx >> 3];
              bit = (byte >> (7 - (bitIdx & 7))) & 1;
              bitIdx++;
            }
            modules[r][c] = bit;
          }
        }
      }
      up = !up;
    }
  }

  function maskCondition(maskId, r, c) {
    switch (maskId) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2 + (r * c) % 3) === 0;
      case 6: return ((r * c) % 2 + (r * c) % 3) % 2 === 0;
      case 7: return ((r + c) % 2 + (r * c) % 3) % 2 === 0;
      default: return false;
    }
  }

  function applyMaskAndFormat(baseMatrix, maskId) {
    const size = baseMatrix.size;
    const m = baseMatrix.modules.map((row) => Int8Array.from(row));
    const isFunc = baseMatrix.isFunc;

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!isFunc[r][c] && maskCondition(maskId, r, c)) {
          m[r][c] ^= 1;
        }
      }
    }

    const fmt = FORMAT_INFO_M[maskId];
    for (let i = 0; i < 15; i++) {
      const bit = (fmt >> i) & 1;
      // Vertical
      if (i < 6) m[i][8] = bit;
      else if (i < 8) m[i + 1][8] = bit;
      else m[size - 15 + i][8] = bit;
      // Horizontal
      if (i < 8) m[8][size - 1 - i] = bit;
      else if (i < 9) m[8][15 - i] = bit;
      else m[8][14 - i] = bit;
    }
    return m;
  }

  function penaltyScore(m) {
    const n = m.length;
    let score = 0;

    // Rule 1: adjacent modules
    for (let r = 0; r < n; r++) {
      let runVal = m[r][0], runLen = 1;
      for (let c = 1; c < n; c++) {
        if (m[r][c] === runVal) {
          runLen++;
          if (runLen === 5) score += 3;
          else if (runLen > 5) score += 1;
        } else {
          runVal = m[r][c];
          runLen = 1;
        }
      }
    }
    for (let c = 0; c < n; c++) {
      let runVal = m[0][c], runLen = 1;
      for (let r = 1; r < n; r++) {
        if (m[r][c] === runVal) {
          runLen++;
          if (runLen === 5) score += 3;
          else if (runLen > 5) score += 1;
        } else {
          runVal = m[r][c];
          runLen = 1;
        }
      }
    }

    // Rule 2: 2x2 blocks
    for (let r = 0; r < n - 1; r++) {
      for (let c = 0; c < n - 1; c++) {
        const v = m[r][c];
        if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) {
          score += 3;
        }
      }
    }

    // Rule 4: dark ratio
    let dark = 0;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) dark += m[r][c];
    }
    const pct = (dark * 100) / (n * n);
    score += Math.floor(Math.abs(pct - 50) / 5) * 10;
    return score;
  }

  function generateMatrix(text) {
    const bytes = toUtf8Bytes(text || "https://github.com/BTT45452");
    const version = pickVersion(bytes.length);
    const codewords = buildCodewords(bytes, version);
    const base = createMatrix(version);
    placeData(base, codewords);

    let bestMatrix = null;
    let bestScore = Infinity;
    for (let mask = 0; mask < 8; mask++) {
      const candidate = applyMaskAndFormat(base, mask);
      const s = penaltyScore(candidate);
      if (s < bestScore) {
        bestScore = s;
        bestMatrix = candidate;
      }
    }
    return bestMatrix;
  }

  function drawToCanvas(canvas, text, options) {
    const opts = Object.assign({ fg: "#161124", bg: "#ffffff", quiet: 3 }, options);
    const matrix = generateMatrix(text);
    const n = matrix.length;
    const total = n + opts.quiet * 2;

    const sizePx = canvas.width || 220;
    const scale = Math.max(2, Math.floor(sizePx / total));
    const actualPx = total * scale;
    canvas.width = actualPx;
    canvas.height = actualPx;

    const ctx = canvas.getContext("2d");
    ctx.fillStyle = opts.bg;
    ctx.fillRect(0, 0, actualPx, actualPx);

    ctx.fillStyle = opts.fg;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (matrix[r][c]) {
          ctx.fillRect((c + opts.quiet) * scale, (r + opts.quiet) * scale, scale, scale);
        }
      }
    }
    return matrix;
  }

  global.QRCodeRenderer = {
    generateMatrix,
    drawToCanvas
  };
})(window);

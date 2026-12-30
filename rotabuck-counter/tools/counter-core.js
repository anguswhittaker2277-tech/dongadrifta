// Rotabuck counter core: horizontal shift tracking on a thin band + period tracking.
// Works on greyscale band images (Uint8 / Float arrays, width W, height BH).
(function (root) {
  function highpass(src, W, BH, win) {
    // per-row: subtract running box mean, returns Float32Array
    const out = new Float32Array(W * BH), h = win >> 1;
    for (let r = 0; r < BH; r++) {
      const o = r * W; let s = 0, n = 0;
      const cs = new Float32Array(W + 1);
      for (let x = 0; x < W; x++) cs[x + 1] = cs[x] + src[o + x];
      for (let x = 0; x < W; x++) {
        const a = Math.max(0, x - h), b = Math.min(W, x + h + 1);
        out[o + x] = src[o + x] - (cs[b] - cs[a]) / (b - a);
      }
    }
    return out;
  }
  // NCC of prev vs cur shifted by lag L (cur[x+L] ~ prev[x])
  function ncc(p, c, W, BH, L, margin) {
    let num = 0, pp = 0, cc = 0;
    const x0 = Math.max(margin, -L + margin), x1 = Math.min(W - margin, W - L - margin);
    if (x1 - x0 < W * 0.3) return -1;
    for (let r = 0; r < BH; r++) {
      const o = r * W;
      for (let x = x0; x < x1; x++) {
        const a = p[o + x], b = c[o + x + L];
        num += a * b; pp += a * a; cc += b * b;
      }
    }
    return pp > 0 && cc > 0 ? num / Math.sqrt(pp * cc) : -1;
  }
  function bestLag(p, c, W, BH, lo, hi) {
    lo = Math.round(lo); hi = Math.round(hi);
    let best = -2, bl = 0; const sc = {};
    for (let L = lo; L <= hi; L++) { const s = ncc(p, c, W, BH, L, 4); sc[L] = s; if (s > best) { best = s; bl = L; } }
    let sub = bl;
    if (sc[bl - 1] !== undefined && sc[bl + 1] !== undefined) {
      const a = sc[bl - 1], b = sc[bl], d = sc[bl + 1], den = a - 2 * b + d;
      if (den < 0) sub = bl + 0.5 * (a - d) / den;
    }
    return { lag: sub, score: best };
  }
  // complex coefficient of the band's column profile at spatial period P (Hann windowed)
  function colProfile(c, W, BH) {
    const p = new Float32Array(W);
    for (let x = 0; x < W; x++) { let m = 0; for (let r = 0; r < BH; r++) m += c[r * W + x]; p[x] = m / BH; }
    return p;
  }
  function coef(prof, W, P) {
    let re = 0, im = 0; const k = 2 * Math.PI / P;
    for (let x = 0; x < W; x++) {
      const m = prof[x];
      const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * x / (W - 1));
      re += w * m * Math.cos(k * x); im -= w * m * Math.sin(k * x);
    }
    return { re: re, im: im, ph: Math.atan2(im, re), amp: Math.hypot(re, im) };
  }
  function RotabuckCounter(W, H, BH) {
    this.W = W; this.H = H; this.BH = BH; this.reset();
  }
  function rowMeans(fr, W, H) {
    const m = new Float32Array(H);
    for (let y = 0; y < H; y++) { let s = 0; const o = y * W; for (let x = 0; x < W; x++) s += fr[o + x]; m[y] = s / W; }
    return m;
  }
  function vShift(p, c, y0, y1, R, base) {
    base = base || 0;
    // returns dy such that c[y+dy] ~ p[y]; local-mean removed
    const hp = (a) => { const o = new Float32Array(a.length); for (let y = 0; y < a.length; y++) { let s = 0, n = 0; for (let k = -6; k <= 6; k++) { const j = y + k; if (j >= 0 && j < a.length) { s += a[j]; n++; } } o[y] = a[y] - s / n; } return o; };
    const P = hp(p), C = hp(c); let best = -2, bd = 0; const sc = {};
    for (let d = base - R; d <= base + R; d++) {
      let num = 0, pp = 0, cc = 0;
      for (let y = y0; y < y1; y++) { const j = y + d; if (j < 0 || j >= C.length) continue; num += P[y] * C[j]; pp += P[y] * P[y]; cc += C[j] * C[j]; }
      const v = pp > 0 && cc > 0 ? num / Math.sqrt(pp * cc) : -1; sc[d] = v; if (v > best) { best = v; bd = d; }
    }
    let sub = bd; if (sc[bd - 1] !== undefined && sc[bd + 1] !== undefined) { const a = sc[bd - 1], b = sc[bd], e = sc[bd + 1], den = a - 2 * b + e; if (den < 0) sub = bd + 0.5 * (a - e) / den; }
    return { dy: sub, score: best };
  }
  RotabuckCounter.prototype.reset = function () {
    this.prev = null; this.period = null; this.acc = 0; this.vel = 0;
    this.frames = 0; this.quality = 0; this.x1 = 0; this.dir = 0; this.offset = 0;
    this.refRM = null; this.dyTot = 0;
  };
  // x1, x2: band x of two adjacent rotabucks (tapped). Count starts at 1 on the first.
  RotabuckCounter.prototype.calibrate = function (x1, x2, y) {
    this.reset(); this.x1 = x1; this.yc = y; this.y0c = y; this.period = Math.abs(x2 - x1); this.basePeriod = this.period;
    this.cand = []; this.spec = [];
    for (let i = 0; i < 48; i++) { this.cand.push(this.period * 0.65 * Math.pow(1.5 / 0.65, i / 47)); this.spec.push(0); }
  };
  // frame: full greyscale frame W x H
  RotabuckCounter.prototype.push = function (frame) {
    const W = this.W, H = this.H, BH = this.BH;
    const rm = rowMeans(frame, W, H);
    if (!this.refRM) { this.refRM = rm; this.dyTot = 0; }
    else {
      // compare to the calibration frame's row profile (scene repeats along the ditch, so no drift)
      const m = Math.round(H * 0.105), y0 = Math.max(0, Math.round(this.y0c - m)), y1 = Math.min(H, Math.round(this.y0c + m));
      const R = Math.max(6, Math.round(H * 0.025)), base = Math.round(this.dyTot);
      const v = vShift(this.refRM, rm, y0, y1, R, base);
      if (v.score > 0.3) this.dyTot = 0.6 * this.dyTot + 0.4 * v.dy;
      this.yc = Math.max(BH, Math.min(H - BH, this.y0c + this.dyTot));
    }
    const top = Math.round(this.yc - BH / 2);
    const gray = frame.subarray(top * W, (top + BH) * W);
    const c = highpass(gray, W, BH, 15);
    // spectral profile from the raw band (the texture high-pass would suppress the mound frequency)
    const prof = colProfile(gray, W, BH); { let mu = 0; for (let x = 0; x < W; x++) mu += prof[x]; mu /= W; for (let x = 0; x < W; x++) prof[x] -= mu; }
    if (this.prev && this.period) {
      const P = this.period;
      // search around predicted velocity, never wider than ±0.45 period around it
      const R = Math.max(4, Math.min(0.45 * P, W * 0.15));
      const lo = Math.max(-W * 0.35, this.vel - R), hi = Math.min(W * 0.35, this.vel + R);
      const m = bestLag(this.prev, c, W, BH, lo, hi);
      if (m.score > 0.15) this.vel = 0.6 * this.vel + 0.4 * m.lag;
      this.quality = 0.9 * this.quality + 0.1 * Math.max(0, m.score);
      // phase of the mound pattern: counts real mound cycles, independent of exact spacing estimate
      const a = coef(this.prevProf, W, P), b = coef(prof, W, P);
      const pred = -2 * Math.PI * this.vel / P;            // shift +s => phase -2πs/P
      let d = b.ph - a.ph;
      d += 2 * Math.PI * Math.round((pred - d) / (2 * Math.PI));
      this.acc += -d / (2 * Math.PI);
      // spacing = peak of a time-averaged spectrum over 0.65–1.5x the tapped spacing
      const cand = this.cand, sp = this.spec;
      for (let i = 0; i < cand.length; i++) { const q = coef(prof, W, cand[i]); sp[i] = 0.97 * sp[i] + q.amp * q.amp; }
      let bi = 0; for (let i = 1; i < cand.length; i++) if (sp[i] > sp[bi]) bi = i;
      let pk = cand[bi];
      if (bi > 0 && bi < cand.length - 1) { const l = sp[bi - 1], mm = sp[bi], r = sp[bi + 1], den = l - 2 * mm + r; if (den < 0) { const o = 0.5 * (l - r) / den; pk = cand[bi] * Math.pow(cand[1] / cand[0], o); } }
      if (this.frames > 5) this.period = 0.85 * P + 0.15 * pk;
    }
    this.prev = c; this.prevProf = prof; this.frames++;
    if (!this.dir && Math.abs(this.acc) > 0.6) this.dir = Math.sign(this.acc);
    return this.state();
  };
  RotabuckCounter.prototype.state = function () {
    const moved = this.dir ? this.acc * this.dir : Math.abs(this.acc);
    const rb = Math.max(1, 1 + Math.floor(moved + 1e-6)) + this.offset;
    return { y: this.yc, rotabucks: rb, rows: rb * 2, moved: moved, period: this.period, quality: this.quality, acc: this.acc, vel: this.vel };
  };
  // x positions (band coords) where the counter believes rotabucks currently sit
  RotabuckCounter.prototype.markers = function () {
    if (!this.period) return [];
    const P = this.period, base = this.x1 + (this.acc - Math.floor(this.acc)) * P, out = [];
    for (let x = base - Math.ceil(base / P) * P; x < this.W + P; x += P) if (x >= 0 && x <= this.W) out.push(x);
    return out;
  };
  root.RotabuckCounter = RotabuckCounter;
})(typeof window !== 'undefined' ? window : globalThis);

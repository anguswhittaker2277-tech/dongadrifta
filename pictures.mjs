// Pictures, packed small on the phone itself.
//
// A phone gives a page only so much memory, and closes it without a word when it goes over. Most of what the game held was pictures:
// a 1024 x 1024 one is a few hundred kilobytes as a file, but 5.6 MB once it's in front of the graphics chip, plus another 4 MB copy
// that the browser keeps. So on phones and tablets every picture that comes with a model or the scan, and every sign or livery drawn
// here that hasn't changed for a while, is packed into ASTC blocks by a shader: 16 bytes for each 4 x 4 pixels instead of 64, which the
// chip reads straight from. The spare copies are thrown away; what's kept is the file, or the packed blocks, handed to the browser to
// look after (a Blob) so they don't count as the page's own.
//
// Nothing here is needed for the game to work. If the phone can't do it, or the test picture doesn't come out right, pictures load
// the way they always did.
//
// The graphics chip can also be taken away at any time (another app, a call) and handed back empty. lost() and back() get every
// picture ready again without loading the page.
import * as THREE from 'three';

const VERT = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;

// One pixel out for each 4 x 4 block in: the block's 128 bits. Every block is one line through the colours (its two ends in full
// 8-bit colour) and how far along that line each pixel sits, in 12 steps. See-through blocks have less room: 6 steps, or 3 for the
// colour and 3 for how see-through it is.
const PACK = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D pic; uniform ivec4 at;     // where this level's blocks go, which level, and 1 for colour (stored the sRGB way)
layout(location = 0) out uvec4 bits;
vec4 px[16]; float way[16];
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-6)), vec3(1. / 2.4)) - .055, step(vec3(.0031308), c)); }
uint turn(uint v) {                          // the bits the other way round
  v = ((v >> 1) & 0x55555555u) | ((v & 0x55555555u) << 1); v = ((v >> 2) & 0x33333333u) | ((v & 0x33333333u) << 2);
  v = ((v >> 4) & 0x0F0F0F0Fu) | ((v & 0x0F0F0F0Fu) << 4); v = ((v >> 8) & 0x00FF00FFu) | ((v & 0x00FF00FFu) << 8); return (v >> 16) | (v << 16);
}
// the steps along the line, out of 64, as the chip works them out, and the numbers they're written as
float level(int k, bool clear) { return clear ? float(k < 3 ? (k * 25 + 1) / 2 : 64 - ((5 - k) * 25 + 1) / 2) : float(k == 0 ? 0 : k == 1 ? 5 : k == 2 ? 11 : k == 3 ? 17 : k == 4 ? 23 : k == 5 ? 28 : k == 6 ? 36 : k == 7 ? 41 : k == 8 ? 47 : k == 9 ? 53 : k == 10 ? 59 : 64); }
uint code(int k, bool clear) { return clear ? (k < 3 ? uint(k * 2) : uint((5 - k) * 2 + 1)) : (k < 6 ? uint((k % 3) * 4 + (k / 3) * 2) : uint(((11 - k) % 3) * 4 + ((11 - k) / 3) * 2 + 1)); }
// five three-way numbers in eight bits, the way the format has it
uint five(uint a, uint b, uint c, uint d, uint e) {
  uint C = c == 2u ? (b == 2u ? 12u | a : (b << 4) | (a << 2) | 3u) : (c << 4) | (b << 2) | a;
  return d == 2u && e == 2u ? ((C >> 2) << 5) | 28u | (C & 3u) : e == 2u ? (d << 7) | 96u | C : (e << 7) | (d << 5) | C;
}
uint group(uint a, uint b, uint c, uint d, uint e, bool clear) {
  if (clear) { uint T = five(a >> 1, b >> 1, c >> 1, d >> 1, e >> 1); return (a & 1u) | (T & 3u) << 1 | (b & 1u) << 3 | (T >> 2 & 3u) << 4 | (c & 1u) << 6 | (T >> 4 & 1u) << 7 | (d & 1u) << 8 | (T >> 5 & 3u) << 9 | (e & 1u) << 11 | (T >> 7) << 12; }
  uint T = five(a >> 2, b >> 2, c >> 2, d >> 2, e >> 2); return (a & 3u) | (T & 3u) << 2 | (b & 3u) << 4 | (T >> 2 & 3u) << 6 | (c & 3u) << 8 | (T >> 4 & 1u) << 10 | (d & 3u) << 11 | (T >> 5 & 3u) << 13 | (e & 3u) << 15 | (T >> 7) << 17;
}
void main() {
  // (for the little stand-in: a whole block of the one colour for each pixel of a tiny version of the picture)
  if (at.w > 1) { vec4 c = texelFetch(pic, (ivec2(gl_FragCoord.xy) - at.xy) * (at.w >> 2), at.z); if ((at.w & 1) == 1) c.rgb = srgb(c.rgb); uvec4 v = uvec4(floor(c * 255. + .5)) * 257u; bits = uvec4(0xfffffdfcu, 0xffffffffu, v.r | v.g << 16, v.b | v.a << 16); return; }
  ivec2 b = (ivec2(gl_FragCoord.xy) - at.xy) * 4, size = textureSize(pic, at.z); vec4 mean = vec4(0.), seen = vec4(0.); bool clear = false;
  for (int i = 0; i < 16; i++) { vec4 c = texelFetch(pic, min(b + ivec2(i & 3, i >> 2), size - 1), at.z); if (at.w == 1) c.rgb = srgb(c.rgb); c = floor(c * 255. + .5); px[i] = c; mean += c; seen += vec4(c.rgb * c.a, c.a); if (c.a < 254.5) clear = true; }
  // (the colour of something that can't be seen doesn't matter, so it takes after what can be)
  if (clear && seen.a > 0.) { mean = vec4(0.); for (int i = 0; i < 16; i++) { px[i].rgb = mix(seen.rgb / seen.a, px[i].rgb, px[i].a / 255.); mean += px[i]; } }
  mean /= 16.;
  // the line the colours lie along
  vec4 m0 = vec4(0.), m1 = m0, m2 = m0, m3 = m0; for (int i = 0; i < 16; i++) { vec4 d = px[i] - mean; m0 += d * d.x; m1 += d * d.y; m2 += d * d.z; m3 += d * d.w; }
  vec4 line = m0.x >= m1.y && m0.x >= m2.z && m0.x >= m3.w ? m0 : m1.y >= m2.z && m1.y >= m3.w ? m1 : m2.z >= m3.w ? m2 : m3;
  for (int k = 0; k < 8; k++) { line = vec4(dot(m0, line), dot(m1, line), dot(m2, line), dot(m3, line)); float s = max(max(abs(line.x), abs(line.y)), max(abs(line.z), abs(line.w))); line = s > 1e-6 ? line / s : vec4(0.); }
  float len = dot(line, line), lo = 1e9, hi = -1e9; for (int i = 0; i < 16; i++) { float t = len > 0. ? dot(px[i] - mean, line) / len : 0.; lo = min(lo, t); hi = max(hi, t); }
  vec4 e0 = clamp(mean + line * lo, 0., 255.), e1 = clamp(mean + line * hi, 0., 255.), A, B; float steps = clear ? 5. : 11., best = 1e30; int k[16];
  // set the ends, see where every pixel falls between them, then move the ends to suit, and keep whichever was closest
  for (int n = 0; n < 4; n++) {
    vec4 a = floor(e0 + .5), z = floor(e1 + .5); if (!clear) a.w = z.w = 255.;
    if (dot(z.rgb, vec3(1.)) < dot(a.rgb, vec3(1.))) { vec4 s = a; a = z; z = s; }      // (the darker end's always first: the other way round means something else)
    vec4 d = z - a; float dd = dot(d, d), err = 0., aa = 0., ab = 0., bb = 0.; vec4 xa = vec4(0.), xb = vec4(0.); int w[16];
    for (int i = 0; i < 16; i++) { int q = dd > 0. ? int(floor(clamp(dot(px[i] - a, d) / dd, 0., 1.) * steps + .5)) : 0; float t = level(q, clear) / 64.; vec4 r = px[i] - (a + d * t); err += dot(r, r); w[i] = q; aa += (1. - t) * (1. - t); ab += t * (1. - t); bb += t * t; xa += px[i] * (1. - t); xb += px[i] * t; }
    if (err < best) { best = err; A = a; B = z; k = w; }
    float det = aa * bb - ab * ab; if (err < .5 || abs(det) < 1e-4) break;
    e0 = clamp((xa * bb - xb * ab) / det, 0., 255.); e1 = clamp((xb * aa - xa * ab) / det, 0., 255.);
  }
  // Lettering and stickers: the edge of a shape and the colours in it often have nothing to do with each other. So try it the other
  // way too: the colour and how see-through it is each with a place of their own, but only three steps.
  if (clear && best > 60.) {
    vec3 v = vec3(m0.x, m1.y, m2.z), l = v.x >= v.y && v.x >= v.z ? m0.xyz : v.y >= v.z ? m1.xyz : m2.xyz; for (int j = 0; j < 8; j++) { l = vec3(dot(m0.xyz, l), dot(m1.xyz, l), dot(m2.xyz, l)); float s = max(max(abs(l.x), abs(l.y)), abs(l.z)); l = s > 1e-6 ? l / s : vec3(0.); }
    float ll = dot(l, l), c0 = 1e9, c1 = -1e9, a0 = 255., a1 = 0.; for (int i = 0; i < 16; i++) { float t = ll > 0. ? dot(px[i].rgb - mean.rgb, l) / ll : 0.; c0 = min(c0, t); c1 = max(c1, t); a0 = min(a0, px[i].a); a1 = max(a1, px[i].a); }
    vec4 f0 = vec4(clamp(mean.rgb + l * c0, 0., 255.), a0), f1 = vec4(clamp(mean.rgb + l * c1, 0., 255.), a1), F, G; float close = 1e30; int kc[16], ka[16];
    for (int n = 0; n < 3; n++) {
      if (dot(f1.rgb, vec3(1.)) < dot(f0.rgb, vec3(1.))) { vec4 s = f0; f0 = f1; f1 = s; }
      uvec4 p7 = uvec4(floor(f0 * 127. / 255. + .5)), q7 = uvec4(floor(f1 * 127. / 255. + .5)); if (q7.r + q7.g + q7.b < p7.r + p7.g + p7.b) { uvec4 s = p7; p7 = q7; q7 = s; }
      vec4 a = vec4((p7 << 1) | (p7 >> 6)), z = vec4((q7 << 1) | (q7 >> 6)), d = z - a, xa = vec4(0.), xb = vec4(0.); float dd = dot(d.rgb, d.rgb), err = 0.; vec2 aa = vec2(0.), ab = vec2(0.), bb = vec2(0.); int wc[16], wa[16];
      for (int i = 0; i < 16; i++) { vec2 q = floor(clamp(vec2(dd > 0. ? dot(px[i].rgb - a.rgb, d.rgb) / dd : 0., d.a != 0. ? (px[i].a - a.a) / d.a : 0.), 0., 1.) * 2. + .5), t = q / 2.; vec4 T = vec4(t.xxx, t.y), r = px[i] - (a + d * T); err += dot(r, r); wc[i] = int(q.x); wa[i] = int(q.y); aa += (1. - t) * (1. - t); ab += t * (1. - t); bb += t * t; xa += px[i] * (1. - T); xb += px[i] * T; }
      if (err < close) { close = err; F = vec4(p7); G = vec4(q7); kc = wc; ka = wa; }
      vec2 det = aa * bb - ab * ab; if (abs(det.x) > 1e-4) { f0.rgb = clamp((xa.rgb * bb.x - xb.rgb * ab.x) / det.x, 0., 255.); f1.rgb = clamp((xb.rgb * aa.x - xa.rgb * ab.x) / det.x, 0., 255.); } if (abs(det.y) > 1e-4) { f0.a = clamp((xa.a * bb.y - xb.a * ab.y) / det.y, 0., 255.); f1.a = clamp((xb.a * aa.y - xa.a * ab.y) / det.y, 0., 255.); }
    }
    if (close < best) {
      uvec4 p = uvec4(F), q = uvec4(G); uint T[7]; int w[35]; for (int i = 0; i < 35; i++) w[i] = i > 31 ? 0 : (i & 1) == 0 ? kc[i >> 1] : ka[i >> 1]; for (int i = 0; i < 7; i++) T[i] = five(uint(w[i * 5]), uint(w[i * 5 + 1]), uint(w[i * 5 + 2]), uint(w[i * 5 + 3]), uint(w[i * 5 + 4]));
      bits = uvec4(0x451u | 12u << 13 | p.r << 17 | q.r << 24 | p.g << 31, p.g >> 1 | q.g << 6 | p.b << 13 | q.b << 20 | p.a << 27, p.a >> 5 | q.a << 2 | 3u << 10 | turn(T[4] | T[5] << 8 | (T[6] & 15u) << 16), turn(T[0] | T[1] << 8 | T[2] << 16 | T[3] << 24)); return;
    }
  }
  uvec4 p = uvec4(A), q = uvec4(B); uint c[16]; for (int i = 0; i < 16; i++) c[i] = code(k[i], clear);
  uint g0 = group(c[0], c[1], c[2], c[3], c[4], clear), g1 = group(c[5], c[6], c[7], c[8], c[9], clear), g2 = group(c[10], c[11], c[12], c[13], c[14], clear), last = c[15], v0, v1;
  if (clear) { v0 = g0 | g1 << 13 | g2 << 26; v1 = g2 >> 6 | last << 7; } else { v0 = g0 | g1 << 18; v1 = g1 >> 14 | g2 << 4 | last << 22; }
  bits = uvec4((clear ? 0x43u | 12u << 13 : 0x251u | 8u << 13) | p.r << 17 | q.r << 25, q.r >> 7 | p.g << 1 | q.g << 9 | p.b << 17 | q.b << 25, q.b >> 7 | (clear ? p.a << 1 | q.a << 9 : 0u) | turn(v1), turn(v0));
}`;
const LOOK = `#version 300 es
precision highp float; uniform sampler2D pic; out vec4 c; void main() { c = texelFetch(pic, ivec2(gl_FragCoord.xy), 0); }`;
const LAYER = LOOK.replace('uniform sampler2D pic', 'precision highp sampler2DArray; uniform sampler2DArray pic').replace('ivec2(gl_FragCoord.xy), 0', 'ivec3(gl_FragCoord.xy, 1), 0');

const WAIT = 9000, BIG = 250000;      // how long a drawing's left alone before it counts as finished (thousandths of a second; the big ones, that many pixels and up, go sooner)

export function makePictures({ renderer, on, low = false }) {
  const P = { on: false, why: on ? '' : 'not a phone', count: 0, bytes: 0, held: 0, ms: 0, waiting: 0, bad: 0, all: new Set() };
  if (!on) return Object.assign(P, { gltf() {}, still: t => t, scan: null, ready: Promise.resolve(false), idle: async () => {}, step() {}, lost() {}, back: async () => 0 });
  let gl, ext, pack, look, fbo, out, outSize, vao, uAt, spare = null, desk = null, clear = 0, gone = false, wake = [], patience = 4000;
  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }, nap = ms => new Promise(r => setTimeout(r, ms)), T2 = () => gl.TEXTURE_2D;
  const program = src => { const p = gl.createProgram(), v = shader(gl.VERTEX_SHADER, VERT), f = shader(gl.FRAGMENT_SHADER, src); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('shader: ' + (gl.getShaderInfoLog(f) || gl.getProgramInfoLog(p))); gl.deleteShader(v); gl.deleteShader(f); gl.useProgram(p); gl.uniform1i(gl.getUniformLocation(p, 'pic'), 0); return p; };
  const clean = () => { for (const k of [gl.BLEND, gl.DEPTH_TEST, gl.CULL_FACE, gl.SCISSOR_TEST, gl.STENCIL_TEST, gl.SAMPLE_ALPHA_TO_COVERAGE, gl.POLYGON_OFFSET_FILL]) gl.disable(k); gl.colorMask(true, true, true, true); gl.bindVertexArray(vao); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.activeTexture(gl.TEXTURE0); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.pixelStorei(gl.PACK_ALIGNMENT, 4); };
  function start() {
    gl = renderer.getContext(); if (gl.isContextLost()) throw new Error('no graphics'); ext = gl.getExtension('WEBGL_compressed_texture_astc'); if (!ext) throw new Error('no ASTC');
    pack = program(PACK); uAt = gl.getUniformLocation(pack, 'at'); look = program(LOOK); fbo = gl.createFramebuffer(); vao = gl.createVertexArray(); out = null; outSize = [0, 0]; spare = null;
  }
  // A plain texture, w by h, with all its smaller versions (if whole): packed. Gives [{ width, height, bytes }], biggest first, and
  // .mini: the picture at 16 pixels or less, a block to a pixel, to stand in for it.
  // It's read back once the chip gets to it, not waited for, so a frame's never held up.
  async function blocks(tex, w, h, colour, whole, skip = 0) {
    const L = []; for (let l = 0, a = w, b = h; ; l++, a = Math.max(1, a >> 1), b = Math.max(1, b >> 1)) { if (l >= skip) L.push({ l, w: a, h: b, bw: (a + 3) >> 2, bh: (b + 3) >> 2 }); if (!whole || (a === 1 && b === 1)) break; }
    let y = 0; for (const e of L.slice(1)) { e.x = L[0].bw; e.y = y; y += e.bh; } L[0].x = L[0].y = 0; const down = Math.max(0, Math.ceil(Math.log2(Math.max(w, h) / 16))), M = { l: whole ? down : 0, step: whole ? 1 : 1 << down, bw: Math.max(1, w >> down), bh: Math.max(1, h >> down), x: L[0].bw, y }, W = L[0].bw + Math.max(L[1]?.bw || 0, M.bw), H = Math.max(L[0].bh, y + M.bh);
    clean(); if (!out || outSize[0] < W || outSize[1] < H) { if (out) gl.deleteTexture(out); outSize = [Math.max(outSize[0], W), Math.max(outSize[1], H)]; out = gl.createTexture(); gl.bindTexture(T2(), out); gl.texStorage2D(T2(), 1, gl.RGBA32UI, outSize[0], outSize[1]); }
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, T2(), out, 0); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('no target to pack into');
    gl.useProgram(pack); gl.bindTexture(T2(), tex); for (const e of [...L, M]) { gl.viewport(e.x, e.y, e.bw, e.bh); gl.uniform4i(uAt, e.x, e.y, e.l, (colour ? 1 : 0) + (e === M ? 2 + M.step * 4 : 0)); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    const buf = gl.createBuffer(), n = W * H * 16; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.bufferData(gl.PIXEL_PACK_BUFFER, n, gl.STREAM_READ); gl.readPixels(0, 0, W, H, gl.RGBA_INTEGER, gl.UNSIGNED_INT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    const done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); renderer.resetState(); if (!done) throw new Error('graphics gone');
    for (let k = 0, t0 = performance.now(); ; k++) { await nap(k < 4 ? 2 : 8); if (gl.isContextLost()) throw new Error('graphics gone'); const s = gl.clientWaitSync(done, gl.SYNC_FLUSH_COMMANDS_BIT, 0); if (s === gl.WAIT_FAILED) throw new Error('packing failed'); if (s !== gl.TIMEOUT_EXPIRED) { patience = 4000; break; } if (performance.now() - t0 > patience) { patience = 60; break; } }      // (reading it back makes it finish anyway, so a chip that never says when it's done is only waited for once)
    gl.deleteSync(done); if (!desk || desk.length < n / 4) desk = new Uint32Array(n / 4); const all = desk; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, all, 0, n / 4); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteBuffer(buf);
    const part = e => { const d = new Uint32Array(e.bw * e.bh * 4); for (let r = 0; r < e.bh; r++) { const s = ((e.y + r) * W + e.x) * 4; d.set(all.subarray(s, s + e.bw * 4), r * e.bw * 4); } return d; }, R = L.map(e => ({ width: e.w, height: e.h, bytes: new Uint8Array(part(e).buffer) }));
    R.mini = { w: M.bw, h: M.bh, px: part(M) }; return R;
  }
  // A picture into a plain texture for the shader to read. (The same one again if the next is the same size.)
  function paint(src, w, h, colour, whole, flip) {
    const key = w + 'x' + h + colour + whole; clean(); if (spare?.key !== key) { if (spare) gl.deleteTexture(spare.t); spare = { key, t: gl.createTexture() }; gl.bindTexture(T2(), spare.t); gl.texStorage2D(T2(), whole ? 1 + Math.floor(Math.log2(Math.max(w, h))) : 1, colour ? gl.SRGB8_ALPHA8 : gl.RGBA8, w, h); gl.texParameteri(T2(), gl.TEXTURE_MIN_FILTER, whole ? gl.NEAREST_MIPMAP_NEAREST : gl.NEAREST); gl.texParameteri(T2(), gl.TEXTURE_MAG_FILTER, gl.NEAREST); }
    gl.bindTexture(T2(), spare.t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !!flip); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); for (const k of [gl.UNPACK_ROW_LENGTH, gl.UNPACK_SKIP_ROWS, gl.UNPACK_SKIP_PIXELS]) gl.pixelStorei(k, 0);
    if (ArrayBuffer.isView(src)) gl.texSubImage2D(T2(), 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, src); else gl.texSubImage2D(T2(), 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, src); if (whole) gl.generateMipmap(T2()); return spare.t;
  }
  // Does it come out right on this phone? Pack a small picture with a bit of everything in it, have the chip draw it, and compare.
  async function test() {
    const N = 32, a = new Uint8Array(N * N * 4); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647, F = ext.COMPRESSED_RGBA_ASTC_4x4_KHR, back = new Uint8Array(N * N * 4), AR = gl.TEXTURE_2D_ARRAY;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, k = r() * 14; a[i] = x * 7 + k; a[i + 1] = y * 6 + k; a[i + 2] = x > 16 === y > 8 ? 40 + k : 200 - k; a[i + 3] = y >= 16 ? Math.min(255, x * 9) : 255; }
    const L = await blocks(paint(a, N, N, false, true, false), N, N, false, true), [t, c, layers] = [0, 0, 0].map(() => gl.createTexture()), near = k => { gl.texParameteri(k, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(k, gl.TEXTURE_MAG_FILTER, gl.NEAREST); };
    clean(); gl.bindTexture(T2(), t); gl.texStorage2D(T2(), L.length, F, N, N); L.forEach((e, i) => gl.compressedTexSubImage2D(T2(), i, 0, 0, e.width, e.height, F, e.bytes)); near(T2()); gl.bindTexture(AR, layers); gl.texStorage3D(AR, 1, F, N, N, 2); gl.compressedTexSubImage3D(AR, 0, 0, 0, 1, N, N, 1, F, L[0].bytes); near(AR);
    gl.bindTexture(T2(), c); gl.texStorage2D(T2(), 1, gl.RGBA8, N, N); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, T2(), c, 0); gl.viewport(0, 0, N, N); gl.bindTexture(T2(), t);
    const off = p => { gl.useProgram(p); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, back); let e = 0, bad = 0; for (let i = 0; i < a.length; i++) { const k = i & 3, m = a[i | 3] / 255, d = k === 3 ? Math.abs(a[i] - back[i]) : Math.abs(a[i] * m - back[i] * back[i | 3] / 255); e += d; if (d > 60) bad++; } return bad > a.length * .02 ? 99 : +(e / a.length).toFixed(2); };
    P.off = off(look); const lp = program(LAYER); P.offLayer = off(lp); P.layers = P.offLayer < 6; gl.deleteProgram(lp); for (const x of [t, c, layers]) gl.deleteTexture(x); const err = gl.getError(); if (err || P.off > 6) throw new Error(`the test picture came out wrong (${P.off}, ${err})`);
  }

  /* ---------- one after another, with two opened ahead ---------- */
  const jobs = [], quiet = []; let busy = 0;
  const job = (prio, fn) => new Promise((ok, bad) => { jobs.push({ prio, fn, ok, bad }); jobs.sort((a, b) => b.prio - a.prio); P.waiting++; pump(); });
  function pump() { while (busy < 2 && jobs.length && !gone) { const j = jobs.shift(); busy++; j.fn().then(j.ok, j.bad).finally(() => { busy--; P.waiting--; if (!P.waiting) { quiet.splice(0).forEach(f => f()); clearTimeout(clear); clear = setTimeout(tidy, 3000); } pump(); }); } }
  // nothing left to pack: put the bench away
  function tidy() { if (P.waiting) return; desk = null; if (gone || !gl || gl.isContextLost()) return; if (out) gl.deleteTexture(out); if (spare) gl.deleteTexture(spare.t); out = spare = null; outSize = [0, 0]; renderer.resetState(); }
  const safari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent), ver = +(navigator.userAgent.match(/Version\/(\d+)/)?.[1] || 0), bitmap = typeof createImageBitmap === 'function' && !(safari && ver < 17);      // (older Safari opens some of them wrong that way)
  async function open(blob) {
    if (bitmap) return createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const url = URL.createObjectURL(blob), im = new Image(); try { await new Promise((ok, bad) => { im.onload = ok; im.onerror = () => bad(new Error('this browser could not open a picture')); im.src = url; }); } finally { URL.revokeObjectURL(url); } im.close = () => { im.onload = im.onerror = null; im.src = ''; }; return im;
  }
  const chip = () => gone ? new Promise(r => { wake.push(r); }) : null;      // (wait till there's a graphics chip to work with)
  // do that, and if the graphics go in the middle of it, do it again when they're back
  async function squash(fn) { for (;;) { await chip(); const t0 = performance.now(); try { return await fn(); } catch (e) { if (!gl.isContextLost()) throw e; gone = true; } finally { P.ms += performance.now() - t0; if (!gl.isContextLost()) renderer.resetState(); } } }

  /* ---------- a packed picture: what three.js is given in place of the big one ----------
     Its blocks are only kept until the chip has them. Asked for again after that, it gets a very rough version of itself for a moment
     while they're fetched back: out of the file it came from, or for a drawing out of the browser's keeping. */
  class Level { constructor(pic, i, width, height) { this.pic = pic; this.i = i; this.width = width; this.height = height; } get data() { return this.pic.give(this.i, this.width, this.height); } }
  class Pic {
    constructor(o) { Object.assign(this, { file: null, store: null, type: '', colour: true, name: '', users: new Set(), blocks: null, mini: null, timer: 0, size: 0, layers: 1 }, o); }
    set(blocks) { const n = blocks.reduce((n, e) => n + e.bytes.length, 0); if (!this.size) { this.size = n; P.count++; P.bytes += n; P.all.add(this); } if (!this.blocks) P.held += n; this.blocks = blocks; this.mini = blocks.mini || this.mini; this.w = blocks[0].width; this.h = blocks[0].height; this.sat = performance.now(); fresh.push(this); hand(); }
    make(prio) {
      return this.job ||= job(prio, async () => {
        if (this.store) { const b = new Uint8Array(await this.store.arrayBuffer()); let at = 0; if (b.length !== this.size) throw new Error('lost'); return this.set(this.sizes.map(([width, height, n]) => ({ width, height, bytes: b.subarray(at, at += n) }))); }
        const im = await open(this.file); try { const w = im.width, h = im.height; this.set(await squash(() => blocks(paint(im, w, h, this.colour, true, false), w, h, this.colour, true, low && w > 512 ? 1 : 0))); } finally { im.close?.(); }
      }).finally(() => { this.job = null; });
    }
    give(i, w, h) {
      if (this.blocks) { this.drop(4000); return this.blocks[i].bytes; } if (!this.job && !gone) this.make(2).then(() => { for (const t of this.users) again(t); }, () => {});
      const M = this.mini, bw = (w + 3) >> 2, bh = (h + 3) >> 2, d = new Uint32Array(bw * bh * 4 * this.layers); for (let l = 0; l < this.layers; l++) for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const k = ((l * M.h + Math.floor(y * M.h / bh)) * M.w + Math.floor(x * M.w / bw)) * 4, o = ((l * bh + y) * bw + x) * 4; d[o] = M.px[k]; d[o + 1] = M.px[k + 1]; d[o + 2] = M.px[k + 2]; d[o + 3] = M.px[k + 3]; } return new Uint8Array(d.buffer);
    }
    drop(ms) { clearTimeout(this.timer); this.timer = setTimeout(() => { this.timer = 0; if (this.blocks) { this.blocks = null; P.held -= this.size; } }, ms); }
    dress(t) { Object.assign(t, { isCompressedTexture: true, mipmaps: this.blocks.map((e, i) => new Level(this, i, e.width, e.height)), format: THREE.RGBA_ASTC_4x4_Format, type: THREE.UnsignedByteType, internalFormat: null, generateMipmaps: false, flipY: false }); this.adopt(t); again(t); return t; }
    adopt(t) { const o = this, off = () => { if (o.keep) return; o.users.delete(t); t.removeEventListener('dispose', off); if (!o.users.size && !o.file) o.free(); }; this.users.add(t); t.ddPic = this; t.ddSet = SET.map(k => t[k]); Object.defineProperties(t, traps); t.clone = function () { return o.adopt(Object.getPrototypeOf(this).clone.call(this)); }; t.addEventListener('dispose', off); return t; }
    free() { clearTimeout(this.timer); this.store = null; if (!this.size) return; if (this.blocks) P.held -= this.size; this.blocks = null; P.bytes -= this.size; this.size = 0; P.count--; P.all.delete(this); }
  }

  // How a picture's stretched and repeated is often set after it's loaded, which can be after the chip has it. So a change goes to
  // the chip there and then, instead of being missed.
  const SET = ['wrapS', 'wrapT', 'magFilter', 'minFilter', 'anisotropy', 'colorSpace'], late = new Set(), traps = Object.fromEntries(SET.map((k, i) => [k, { configurable: true, enumerable: true, get() { return this.ddSet[i]; }, set(v) { if (this.ddSet[i] === v) return; this.ddSet[i] = v; if (!renderer.properties.has(this)) return; if (k === 'colorSpace') again(this); else { if (!late.size) setTimeout(tune); late.add(this); } } }]));
  function tune() {
    const L = [...late]; late.clear(); if (gone || !gl || gl.isContextLost()) return; const X = gl.getExtension('EXT_texture_filter_anisotropic'), wrap = { [THREE.RepeatWrapping]: gl.REPEAT, [THREE.ClampToEdgeWrapping]: gl.CLAMP_TO_EDGE, [THREE.MirroredRepeatWrapping]: gl.MIRRORED_REPEAT }, near = { [THREE.NearestFilter]: gl.NEAREST, [THREE.NearestMipmapNearestFilter]: gl.NEAREST_MIPMAP_NEAREST, [THREE.NearestMipmapLinearFilter]: gl.NEAREST_MIPMAP_LINEAR, [THREE.LinearFilter]: gl.LINEAR, [THREE.LinearMipmapNearestFilter]: gl.LINEAR_MIPMAP_NEAREST, [THREE.LinearMipmapLinearFilter]: gl.LINEAR_MIPMAP_LINEAR };
    for (const t of L) { const g = renderer.properties.get(t).__webglTexture; if (!g || !t.ddPic) continue; const k = t.isCompressedArrayTexture ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D; gl.bindTexture(k, g); gl.texParameteri(k, gl.TEXTURE_WRAP_S, wrap[t.wrapS]); gl.texParameteri(k, gl.TEXTURE_WRAP_T, wrap[t.wrapT]); gl.texParameteri(k, gl.TEXTURE_MAG_FILTER, near[t.magFilter]); gl.texParameteri(k, gl.TEXTURE_MIN_FILTER, near[t.minFilter]); if (X) gl.texParameterf(k, X.TEXTURE_MAX_ANISOTROPY_EXT, Math.max(1, Math.min(t.anisotropy, renderer.capabilities.getMaxAnisotropy()))); }
    renderer.resetState();
  }

  // Each picture goes to the chip a moment after it's packed, so the page isn't left holding it.
  const fresh = []; let handing = 0;
  function hand() {
    if (handing) return; handing = setTimeout(() => {
      handing = 0; let n = 0; while (fresh.length && n < 1e6 && !gone) { const o = fresh[0]; if (performance.now() - o.sat < 1500) break; fresh.shift(); if (!o.blocks) continue; n += o.size; for (const t of o.users) if (!gone) renderer.initTexture(t); if (o.blocks) o.drop(4000); }
      if (fresh.length) hand();
    }, 100);
  }

  /* ---------- pictures out of a file ---------- */
  P.gltf = Loader => { const parse = Loader.prototype.parse; Loader.prototype.parse = function (...a) { if (!this.ddPics) { this.ddPics = true; this.register(plug); } return parse.apply(this, a); }; };
  function plug(parser) {
    const J = parser.json, tone = new Set(), was = parser.loadImageSource, src = d => d.source ?? Object.values(d.extensions || {}).find(e => e.source !== undefined)?.source;
    for (const m of J.materials || []) for (const t of [m.pbrMetallicRoughness?.baseColorTexture, m.emissiveTexture, ...Object.values(m.extensions || {}).flatMap(e => [e.diffuseTexture, e.specularColorTexture, e.sheenColorTexture, e.specularGlossinessTexture])]) if (t) tone.add(src(J.textures[t.index]));      // (colour: the rest are bumps and shine, which are just numbers)
    parser.loadImageSource = function (i, loader) {
      const d = J.images[i]; if (d.bufferView === undefined) return was.call(this, i, loader); if (this.sourceCache[i]) return this.sourceCache[i].then(t => t.clone());
      return this.sourceCache[i] = P.ready.then(on => on ? this.getDependency('bufferView', d.bufferView).then(b => P.scan(new Uint8Array(b), d.mimeType, { colour: tone.has(i), name: d.name || 'picture ' + i, prio: 0 })).then(t => { t.userData.mimeType = d.mimeType; return t; }) : (delete this.sourceCache[i], was.call(this, i, loader)));
    };
    return { name: 'DD_pictures' };
  }
  // one picture from a file's bytes. If it can't be packed it comes the plain way.
  P.scan = async (bytes, type, { colour = true, name = '', prio = 1 } = {}) => {
    const named = t => { t.flipY = false; t.name = name; if (colour) t.colorSpace = THREE.SRGBColorSpace; return t; }, plain = async () => { const t = named(new THREE.Texture(await open(file))); t.needsUpdate = true; return t; }, file = new Blob([bytes], { type }); if (!await P.ready) return plain();
    const o = new Pic({ file, colour, name }); try { await o.make(prio); } catch (e) { o.free(); P.bad++; console.warn('picture', name, e); return plain(); } return named(o.dress(new THREE.CompressedTexture([], o.w, o.h)));
  };

  /* ---------- something drawn here ----------
     Every drawing that turns into a texture is noted as it's made. When one hasn't changed for a while it's packed and its canvas is let
     go of. If the game does draw on it again later, it goes back to being a plain one, for good. */
  const drawn = new Map(), was = Object.getOwnPropertyDescriptor(THREE.Texture.prototype, 'needsUpdate').set; let mine = false; const thrown = e => { drawn.delete(e.target); e.target.removeEventListener('dispose', thrown); };
  const again = t => { mine = true; try { t.needsUpdate = true; } finally { mine = false; } };
  Object.defineProperty(THREE.Texture.prototype, 'needsUpdate', { configurable: true, set(v) { was.call(this, v); if (v !== true || mine || (P.why && !P.on)) return; if (this.ddPic?.canvas) undo(this); else if (this.isCanvasTexture && !this.ddOften) { const e = drawn.get(this); if (e) e.at = performance.now(); else { drawn.set(this, { at: performance.now() }); this.addEventListener('dispose', thrown); } } } });
  const fit = t => { const im = t.image, n = im?.width * im?.height * (im?.depth || 1); return n >= 12000 && im.width <= 4096 && im.height <= 4096 && t.magFilter === THREE.LinearFilter && !t.isRenderTargetTexture; };
  function undo(t) {      // drawn on again: back to a plain texture
    const o = t.ddPic, c = o.canvas.deref(); if (!c || !c.width) return; const was = o.was; t.ddOften = true; o.keep = true; t.dispose(); o.keep = false; o.users.delete(t); if (!o.users.size) o.free(); const set = t.ddSet; delete t.ddPic; delete t.ddSet; delete t.clone; SET.forEach((k, i) => { delete t[k]; t[k] = set[i]; }); Object.setPrototypeOf(t, was.proto); Object.assign(t, was.set); t.source = new THREE.Source(c); again(t);
  }
  async function change(t, empty) {
    const im = t.image, w = im.width, h = im.height, whole = t.generateMipmaps && t.minFilter !== THREE.LinearFilter && t.minFilter !== THREE.NearestFilter, colour = t.colorSpace === THREE.SRGBColorSpace, v = t.version, D = im.depth || 1, S = im.data ? w * h * 4 : 0; let L;
    for (let k = 0; k < D; k++) { const G = renderer.properties.get(t), there = D === 1 && G.__version === v && G.__webglTexture, one = await squash(() => blocks(there && !gone ? there : paint(im.data ? im.data.subarray(k * S, (k + 1) * S) : im, w, h, colour, whole, t.flipY), w, h, colour, whole)); if (!L) L = D === 1 ? one : Object.assign(one.map(e => ({ width: e.width, height: e.height, bytes: new Uint8Array(e.bytes.length * D) })), { mini: { ...one.mini, px: new Uint32Array(one.mini.px.length * D) } }); if (D > 1) { one.forEach((e, i) => L[i].bytes.set(e.bytes, k * e.bytes.length)); L.mini.px.set(one.mini.px, k * one.mini.px.length); } }
    if (t.version !== v || t.image !== im) return;      // (changed while that was going on: leave it)
    const o = new Pic({ colour, name: t.name || 'drawing', layers: D }), data = { width: w, height: h, depth: D }; if (im.pinWidth) data.pinWidth = im.pinWidth; o.sizes = L.map(e => [e.width, e.height, e.bytes.length]); o.store = new Blob(L.map(e => e.bytes)); o.set(L);
    if (im.getContext && !empty) { o.canvas = new WeakRef(im); o.was = { proto: Object.getPrototypeOf(t), set: { isCompressedTexture: undefined, mipmaps: [], format: t.format, type: t.type, internalFormat: t.internalFormat, generateMipmaps: t.generateMipmaps, flipY: t.flipY, isCanvasTexture: true } }; }
    t.dispose(); Object.setPrototypeOf(t, (D > 1 ? THREE.CompressedArrayTexture : THREE.CompressedTexture).prototype); t.isCanvasTexture = t.isDataTexture = t.isDataArrayTexture = undefined; if (D > 1) { t.isCompressedArrayTexture = true; t.layerUpdates = new Set(); } t.source = new THREE.Source(data); o.dress(t); if (empty && im.getContext) im.width = im.height = 0;
  }
  // This one's finished with now: pack it, and empty its canvas. (So don't use the canvas for anything else.)
  P.still = t => { P.ready.then(on => { if (!on || t.ddPic || !fit(t) || (t.isDataArrayTexture && !P.layers)) return; drawn.delete(t); return job(1, () => change(t, true)); }).catch(e => { P.bad++; console.warn('drawing', t.name, e); }); return t; };
  let next = 0;
  P.step = now => { if (!P.on || gone || now < next || P.waiting > 1) return; next = now + 160; let best = null, most = 0; for (const [t, e] of drawn) { const n = t.image?.width * t.image?.height || 0; if (now - e.at < (n >= BIG ? 2500 : WAIT)) continue; if (t.ddPic || !fit(t)) { drawn.delete(t); continue; } if (n > most) { most = n; best = t; } } if (best) { drawn.delete(best); job(-1, () => change(best, false)).catch(e => { P.bad++; console.warn('drawing', best.name, e); }); } };
  P.idle = () => P.waiting ? new Promise(r => quiet.push(r)) : Promise.resolve();      // when there's nothing left to pack

  /* ---------- the chip taken away, and given back ---------- */
  P.lost = () => { gone = true; };
  // Once three.js has started again: pack every picture again, handing each to the chip as it's done. Gives how many didn't make it.
  P.back = async show => {
    if (P.on) try { start(); } catch (e) { P.on = false; P.why = String(e.message || e); console.warn('pictures', P.why); } finally { if (gl && !gl.isContextLost()) renderer.resetState(); } gone = false; wake.splice(0).forEach(f => f()); pump(); if (!P.on) return P.all.size;
    const L = [...P.all].filter(o => o.users.size); let n = 0, bad = 0; await Promise.all(L.map(async o => { try { if (!o.blocks) await o.make(3); for (const t of o.users) { again(t); if (!gl.isContextLost()) renderer.initTexture(t); } } catch (e) { bad++; console.warn('picture', o.name, e); } show?.(++n / L.length); })); return bad;
  };
  P.ready = (async () => { try { start(); await test(); P.on = true; } catch (e) { P.why = String(e.message || e); console.warn('pictures stay as they are:', P.why); drawn.clear(); } finally { if (gl && !gl.isContextLost()) renderer.resetState(); } return P.on; })();
  return P;
}

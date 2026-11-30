// Shellwe halftone runtime
// A WebGL2 port of Figma's "Color halftone dots" shader (same maths and parameters),
// drawn over vector shapes, with parameter motion. Used by:
//   - the Halftone Studio (prototype/halftone/studio.html) to design effects
//   - Shellwe screens, via <sw-halftone src="path/to/effect.json"></sw-halftone>
//
// Effect file (JSON):
// { version: 1,
//   artboard: { w, h, background: '#rrggbb' | null },
//   shader: { dotSpacing, dotSize, thresholdBias, colorPreservation, patternAngle,
//             dotColorMode: 0 source | 1 custom ink, inkColor: '#rrggbb', inkAlpha: 0..1,
//             showBackground, gradX1, gradY1, gradX2, gradY2 (percent), gradMin, gradMax (percent), gradAmount },
//   shapes: [{ id, name, type: rect|ellipse|polygon|path|svg, x, y, w, h, rotation, scale, opacity, visible,
//              radius, sides, points: [[u,v]...] (0..1 of the box), closed, d, vb: [x,y,w,h],
//              fill: { type: solid|linear, color, alpha, angle, stops: [[pos, color, alpha]...] } }],
//   motion: { tracks: [{ target: 'shader.dotSize' | 'shape:<id>.rotation', wave, from, to, period, phase, delay, on }] } }

export const SHADER_PARAMS = [
  // key, label, min, max, step, unit   (ranges match the Figma shader's controls)
  ['dotSpacing', 'Dot spacing', 1, 20, 0.5, 'pt'],
  ['dotSize', 'Dot size', 0, 40, 0.25, 'pt'],
  ['thresholdBias', 'Threshold bias', -0.5, 0.5, 0.01, ''],
  ['colorPreservation', 'Color preservation', 0, 1, 0.01, ''],
  ['patternAngle', 'Pattern angle', 0, 360, 1, 'deg'],
  ['gradMin', 'Gradient min diameter', 0, 94, 1, '%'],
  ['gradMax', 'Gradient max diameter', 0, 94, 1, '%'],
  ['gradAmount', 'Gradient size amount', 0, 1, 0.01, ''],
];
export const GRAD_PARAMS = [['gradX1', 'X'], ['gradY1', 'Y'], ['gradX2', 'X2'], ['gradY2', 'Y2']];
export const SHAPE_ANIM_PROPS = ['x', 'y', 'w', 'h', 'rotation', 'scale', 'opacity', 'radius'];
export const WAVES = ['sine', 'ease', 'triangle', 'saw', 'square', 'once'];

export function defaultEffect() {
  return {
    version: 1,
    artboard: { w: 390, h: 300, background: '#e5f476' },
    shader: { dotSpacing: 6, dotSize: 13.75, thresholdBias: -0.06, colorPreservation: 1, patternAngle: 0,
      dotColorMode: 1, inkColor: '#c1cd6b', inkAlpha: 1, showBackground: false,
      gradX1: 46.13, gradY1: 20.85, gradX2: 52.1, gradY2: 58.94, gradMin: 8, gradMax: 22, gradAmount: 0.79 },
    shapes: [{ id: 's1', name: 'Hexagon', type: 'polygon', sides: 6, x: 95, y: 40, w: 200, h: 220, rotation: -17, scale: 1,
      opacity: 1, visible: true, radius: 22, fill: { type: 'solid', color: '#ffffff', alpha: 1, angle: 90, stops: [[0, '#ffffff', 1], [1, '#ffffff', 0]] } }],
    motion: { tracks: [{ target: 'shader.dotSize', wave: 'sine', from: 10, to: 14, period: 2.4, phase: 0, delay: 0, on: true }] },
  };
}

// ---------------------------------------------------------------- motion
export function waveAt(wave, x) {   // x in 0..1 of one period -> 0..1
  x = ((x % 1) + 1) % 1;
  switch (wave) {
    case 'sine': return 0.5 - 0.5 * Math.cos(2 * Math.PI * x);              // smooth there-and-back
    case 'ease': { const p = x < 0.5 ? x * 2 : 2 - x * 2; return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; }   // ease-in-out there-and-back
    case 'triangle': return x < 0.5 ? x * 2 : 2 - x * 2;
    case 'saw': return x;
    case 'square': return x < 0.5 ? 0 : 1;
    default: return x;
  }
}
export function trackValue(tr, t) {
  const tt = t - (tr.delay || 0);
  if (tt < 0) return tr.from;
  const period = Math.max(0.05, tr.period || 1);
  if (tr.wave === 'once') { const p = Math.min(1, tt / period); const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; return tr.from + (tr.to - tr.from) * e; }
  return tr.from + (tr.to - tr.from) * waveAt(tr.wave, tt / period + (tr.phase || 0));
}
// the effect with motion applied at time t (seconds); returns a new object
export function evaluate(fx, t) {
  const out = { ...fx, shader: { ...fx.shader }, shapes: fx.shapes.map((s) => ({ ...s })) };
  for (const tr of (fx.motion && fx.motion.tracks) || []) {
    if (tr.on === false) continue;
    const v = trackValue(tr, t);
    if (tr.target.startsWith('shader.')) out.shader[tr.target.slice(7)] = v;
    else if (tr.target.startsWith('shape:')) {
      const [id, prop] = tr.target.slice(6).split('.');
      const s = out.shapes.find((x) => x.id === id); if (s) s[prop] = v;
    }
  }
  return out;
}
export const hasShapeMotion = (fx) => ((fx.motion && fx.motion.tracks) || []).some((t) => t.on !== false && t.target.startsWith('shape:'));
export const hasMotion = (fx) => ((fx.motion && fx.motion.tracks) || []).some((t) => t.on !== false && t.to !== t.from);

// ---------------------------------------------------------------- shapes
const hexToRgb = (h) => { const n = parseInt((h || '#000000').slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgba = (hex, a) => { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; };

function polygonPoints(n, w, h) {
  const pts = [];
  for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; pts.push([Math.cos(a) * w / 2, Math.sin(a) * h / 2]); }
  return pts;
}
function roundedPoly(ctx, pts, r) {
  const n = pts.length;
  if (!r) { ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < n; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); return; }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const m0 = mid(pts[n - 1], pts[0]);
  ctx.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) { const p = pts[i], nx = pts[(i + 1) % n], m = mid(p, nx); ctx.arcTo(p[0], p[1], m[0], m[1], r); }
  ctx.closePath();
}
// path of a shape in its own space: centred on 0,0, unscaled
export function shapePath(s) {
  const p = new Path2D(), w = s.w, h = s.h;
  if (s.type === 'rect') { const r = Math.min(s.radius || 0, w / 2, h / 2); p.roundRect ? p.roundRect(-w / 2, -h / 2, w, h, r) : p.rect(-w / 2, -h / 2, w, h); }
  else if (s.type === 'ellipse') p.ellipse(0, 0, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2);
  else if (s.type === 'polygon') roundedPoly(p, polygonPoints(Math.max(3, s.sides | 0 || 6), w, h), Math.max(0, s.radius || 0));
  else if (s.type === 'path' && s.points && s.points.length) {
    const pts = s.points.map(([u, v]) => [(u - 0.5) * w, (v - 0.5) * h]);
    if (s.closed !== false) roundedPoly(p, pts, Math.max(0, s.radius || 0));
    else { p.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach((q) => p.lineTo(q[0], q[1])); }
  } else if (s.type === 'svg' && s.d) {
    const [vx, vy, vw, vh] = s.vb || [0, 0, 100, 100];
    const m = new DOMMatrix().translate(-w / 2, -h / 2).scale(w / vw, h / vh).translate(-vx, -vy);
    p.addPath(new Path2D(s.d), m);
  }
  return p;
}
function fillStyle(ctx, s) {
  const f = s.fill || { type: 'solid', color: '#ffffff', alpha: 1 };
  if (f.type !== 'linear') return rgba(f.color, f.alpha == null ? 1 : f.alpha);
  const a = ((f.angle || 0) * Math.PI) / 180, dx = (Math.cos(a) * s.w) / 2, dy = (Math.sin(a) * s.h) / 2;
  const g = ctx.createLinearGradient(-dx, -dy, dx, dy);
  (f.stops || [[0, '#ffffff', 1], [1, '#ffffff', 0]]).forEach(([pos, c, al]) => g.addColorStop(Math.min(1, Math.max(0, pos)), rgba(c, al)));
  return g;
}
// draw the shapes (the shader's input) into a 2D canvas; scale = device px per artboard px
export function drawScene(ctx, fx, scale) {
  const c = ctx.canvas;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  for (const s of fx.shapes) {
    if (s.visible === false || !s.w || !s.h) continue;
    ctx.save();
    ctx.translate(s.x + s.w / 2, s.y + s.h / 2);
    ctx.rotate(((s.rotation || 0) * Math.PI) / 180);
    const k = s.scale == null ? 1 : s.scale; ctx.scale(k, k);
    ctx.globalAlpha = Math.max(0, Math.min(1, s.opacity == null ? 1 : s.opacity));
    ctx.fillStyle = fillStyle(ctx, s);
    ctx.fill(shapePath(s), 'nonzero');
    ctx.restore();
  }
}

// ---------------------------------------------------------------- WebGL2 shader (port of the Figma WGSL)
const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;
const FS = `#version 300 es
precision highp float;
uniform sampler2D inputTex;
uniform vec4 frameData;        // 0, width px, height px, renderScale
uniform vec4 dotSize;          // spacing, diameter, showBackground
uniform float thresholdBias, colorPreservation, patternAngle;
uniform vec4 inkColor;
uniform vec4 gradientData;     // min, max, amount, colorMode
uniform vec4 gradientAxis;     // x, y, x2, y2 (percent)
out vec4 outColor;
vec4 sampleInput(vec2 p){ return texture(inputTex, clamp(p, vec2(0.0), vec2(1.0))); }
vec4 sampleInputOrZero(vec2 p){ vec2 inside = step(vec2(0.0), p) * step(p, vec2(1.0)); return sampleInput(p) * (inside.x * inside.y); }
void main(){
  vec2 dims = max(frameData.yz, vec2(1.0));
  vec2 uv = vec2(gl_FragCoord.x, dims.y - gl_FragCoord.y) / dims;
  float dotSpacing = max(dotSize.x, 1.0);
  float baseDiameter = max(dotSize.y, 0.0);
  vec4 col = sampleInput(uv);
  vec3 rgb = col.rgb / max(col.a, 0.00001);
  vec2 pointDims = dims / max(frameData.w, 0.0001);
  vec2 px = uv * pointDims;
  vec2 center = pointDims * 0.5;
  float angleRad = patternAngle * 3.14159265 / 180.0;
  float cs = cos(angleRad), sn = sin(angleRad);
  vec2 dp = px - center;
  vec2 rp = vec2(dp.x * cs + dp.y * sn, -dp.x * sn + dp.y * cs) + center;
  vec2 cell = floor(rp / dotSpacing);
  vec2 cellCenter = (cell + 0.5) * dotSpacing;
  vec2 cd = cellCenter - center;
  vec2 sourceCenter = vec2(cd.x * cs - cd.y * sn, cd.x * sn + cd.y * cs) + center;
  vec4 centerColor = sampleInputOrZero(sourceCenter / pointDims);
  vec3 centerRgb = centerColor.rgb / max(centerColor.a, 0.00001);
  vec3 toneRgb = centerColor.a > 0.01 ? centerRgb : vec3(1.0);
  float lum = dot(rgb, vec3(0.299, 0.587, 0.114));
  float cellLum = clamp(dot(toneRgb, vec3(0.299, 0.587, 0.114)), 0.0, 1.0);
  float darkness = clamp(1.0 - cellLum + thresholdBias, 0.0, 1.0);
  float luminanceRadius = baseDiameter * sqrt(mix(0.0529, 0.2209, darkness));
  vec2 gradientStart = gradientAxis.xy * 0.01 * pointDims;
  vec2 gradientEnd = gradientAxis.zw * 0.01 * pointDims;
  vec2 gradientDirection = gradientEnd - gradientStart;
  float gradientT = clamp(dot(sourceCenter - gradientStart, gradientDirection) / max(dot(gradientDirection, gradientDirection), 0.0001), 0.0, 1.0);
  float minimumDiameter = clamp(gradientData.x, 0.0, 94.0);
  float maximumDiameter = clamp(gradientData.y, minimumDiameter, 94.0);
  float gradientRadius = baseDiameter * 0.005 * mix(minimumDiameter, maximumDiameter, gradientT);
  float dotRadius = min(dotSpacing * 0.47, mix(luminanceRadius, gradientRadius, clamp(gradientData.z, 0.0, 1.0)));
  float signedDistance = length(rp - cellCenter) - dotRadius;
  float aa = max(min(fwidth(signedDistance), dotSpacing * 0.04), 0.0001);
  float ink = dotRadius > 0.0 ? 1.0 - smoothstep(-0.5 * aa, 0.5 * aa, signedDistance) : 0.0;
  vec3 gray = vec3(lum);
  vec3 finalRgb = mix(gray, rgb, clamp(colorPreservation, 0.0, 1.0));
  vec3 sourceInk = finalRgb * 0.38;
  vec3 customInk = mix(finalRgb, clamp(inkColor.rgb, vec3(0.0), vec3(1.0)), clamp(inkColor.a, 0.0, 1.0));
  vec3 dotRgb = gradientData.w > 0.5 ? customInk : sourceInk;
  if (dotSize.z < 0.5) {
    vec3 isolatedDotRgb = gradientData.w > 0.5 ? clamp(inkColor.rgb, vec3(0.0), vec3(1.0)) : sourceInk;
    float dotOpacity = gradientData.w > 0.5 ? clamp(inkColor.a, 0.0, 1.0) : 1.0;
    float dotAlpha = col.a * ink * dotOpacity;
    outColor = vec4(isolatedDotRgb * dotAlpha, dotAlpha);
    return;
  }
  outColor = vec4(mix(finalRgb, dotRgb, ink) * col.a, col.a);
}`;

export class HalftoneRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false });
    this.src = document.createElement('canvas');
    this.sctx = this.src.getContext('2d');
    if (!this.gl) return;
    const gl = this.gl;
    const sh = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    this.pr = pr; gl.useProgram(pr);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    this.u = {}; ['inputTex', 'frameData', 'dotSize', 'thresholdBias', 'colorPreservation', 'patternAngle', 'inkColor', 'gradientData', 'gradientAxis'].forEach((n) => { this.u[n] = gl.getUniformLocation(pr, n); });
  }
  // draw fx (already evaluated) into the canvas. pxW/pxH: device pixels; scale: device px per artboard px
  draw(fx, pxW, pxH, scale) {
    const c = this.canvas;
    if (c.width !== pxW || c.height !== pxH) { c.width = pxW; c.height = pxH; }
    if (this.src.width !== pxW || this.src.height !== pxH) { this.src.width = pxW; this.src.height = pxH; }
    const local = { ...fx, shapes: fx.shapes.map((s) => ({ ...s })) };
    drawScene(this.sctx, local, scale);
    if (!this.gl) { const x = c.getContext('2d'); x && x.drawImage(this.src, 0, 0); return; }
    const gl = this.gl, sd = fx.shader, ink = hexToRgb(sd.inkColor);
    gl.viewport(0, 0, pxW, pxH);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.src);
    gl.uniform1i(this.u.inputTex, 0);
    gl.uniform4f(this.u.frameData, 0, pxW, pxH, scale);
    gl.uniform4f(this.u.dotSize, sd.dotSpacing, sd.dotSize, sd.showBackground ? 1 : 0, 0);
    gl.uniform1f(this.u.thresholdBias, sd.thresholdBias); gl.uniform1f(this.u.colorPreservation, sd.colorPreservation); gl.uniform1f(this.u.patternAngle, sd.patternAngle);
    gl.uniform4f(this.u.inkColor, ink[0] / 255, ink[1] / 255, ink[2] / 255, sd.inkAlpha == null ? 1 : sd.inkAlpha);
    gl.uniform4f(this.u.gradientData, sd.gradMin, sd.gradMax, sd.gradAmount, sd.dotColorMode);
    gl.uniform4f(this.u.gradientAxis, sd.gradX1, sd.gradY1, sd.gradX2, sd.gradY2);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
}

// ---------------------------------------------------------------- <sw-halftone src="effect.json">
// Fills its box. The effect's artboard is stretched to the element; dots keep their size in points
// relative to the artboard (so an element the same size as the artboard matches the studio exactly).
// Attributes: src (JSON url), paused, speed (time multiplier). Respects prefers-reduced-motion.
const cache = new Map();
class SwHalftone extends HTMLElement {
  static get observedAttributes() { return ['src', 'paused', 'speed']; }
  connectedCallback() {
    if (!this.cv) {
      this.style.display = this.style.display || 'block';
      this.cv = document.createElement('canvas');
      Object.assign(this.cv.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' });
      if (getComputedStyle(this).position === 'static') this.style.position = 'relative';
      this.appendChild(this.cv);
      this.r = new HalftoneRenderer(this.cv);
      this.ro = new ResizeObserver(() => this.frame(true)); this.ro.observe(this);
      this.io = new IntersectionObserver((e) => { this.visible = e[0].isIntersecting; this.loop(); }); this.io.observe(this);
    }
    this.load();
  }
  disconnectedCallback() { cancelAnimationFrame(this.raf); this.raf = 0; }
  attributeChangedCallback(n) { if (n === 'src' && this.cv) this.load(); if (n === 'paused') this.loop(); }
  async load() {
    const src = this.getAttribute('src'); if (!src) return;
    if (!cache.has(src)) cache.set(src, fetch(src).then((r) => r.json()));
    try { this.fx = await cache.get(src); } catch (e) { console.warn('sw-halftone: could not load', src, e); return; }
    this.t0 = performance.now(); this.frame(true); this.loop();
  }
  set effect(fx) { this.fx = fx; this.t0 = performance.now(); this.frame(true); this.loop(); }
  loop() {
    const still = this.hasAttribute('paused') || matchMedia('(prefers-reduced-motion: reduce)').matches || !this.fx || !hasMotion(this.fx);
    if (still || this.visible === false) { cancelAnimationFrame(this.raf); this.raf = 0; return; }
    if (this.raf) return;
    const tick = () => { this.frame(); this.raf = requestAnimationFrame(tick); };
    this.raf = requestAnimationFrame(tick);
  }
  frame() {
    if (!this.fx) return;
    const r = this.getBoundingClientRect(); if (!r.width || !r.height) return;
    const ow = this.offsetWidth || r.width, oh = this.offsetHeight || r.height;   // layout size (ignores CSS transforms)
    const dpr = Math.min(3, window.devicePixelRatio || 1), a = this.fx.artboard;
    const speed = parseFloat(this.getAttribute('speed') || '1');
    const t = this.raf || !this.hasAttribute('paused') ? ((performance.now() - (this.t0 || 0)) / 1000) * speed : 0;
    const fx = evaluate(this.fx, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : t);
    const sx = ow / a.w, sy = oh / a.h;
    // stretch shapes to the element, keep the shader in artboard points
    const scaled = { ...fx, shapes: fx.shapes.map((s) => ({ ...s, x: s.x * sx, y: s.y * sy, w: s.w * sx, h: s.h * sy })) };
    this.r.draw(scaled, Math.round(ow * dpr), Math.round(oh * dpr), dpr);
    this.style.backgroundColor = a.background || '';
  }
}
if (!customElements.get('sw-halftone')) customElements.define('sw-halftone', SwHalftone);

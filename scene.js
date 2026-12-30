// Pure-code WebGL2 optical-fibres cinematic scroll story.
// Zero video/image files, 2-level separable 9-tap Gaussian bloom, reversible Fritsch-Carlson tracks.

const root = document.documentElement;
const canvas = document.getElementById("gl");
const track = document.getElementById("track");
const nav = document.getElementById("nav");
const progressBar = document.getElementById("progressBar");
const scrollCue = document.getElementById("scrollCue");
const heroBlock = document.getElementById("hero");
const secBBlock = document.getElementById("secB");
const secCBlock = document.getElementById("secC");
const dashWrap = document.getElementById("dashboard");
const dashCard = document.getElementById("dashCard");
const langBtn = document.getElementById("langToggle");
const navButtons = [...document.querySelectorAll(".nav-links button")];
const tabs = [...document.querySelectorAll(".dash-tab")];
const panes = [...document.querySelectorAll(".dash-pane")];

const reducedMQ = matchMedia("(prefers-reduced-motion: reduce)");
let reduced = reducedMQ.matches;

// ---- Utilities: clamp & Fritsch-Carlson monotone cubic spline ----
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / Math.max(1e-6, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

function makeTrack(pts) {
  const n = pts.length;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  if (n < 2) return () => ys[0] ?? 0;
  const d = new Float64Array(n - 1);
  const m = new Float64Array(n);
  for (let i = 0; i < n - 1; i++) {
    d[i] = (ys[i + 1] - ys[i]) / Math.max(1e-6, xs[i + 1] - xs[i]);
  }
  m[0] = 0;
  m[n - 1] = 0;
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] > 0) {
      m[i] = (d[i - 1] + d[i]) * 0.5;
      const maxS = Math.min(Math.abs(d[i - 1]), Math.abs(d[i])) * 3;
      if (Math.abs(m[i]) > maxS) m[i] = Math.sign(m[i]) * maxS;
    }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (xs[mid] <= x) lo = mid;
      else hi = mid;
    }
    const h = xs[hi] - xs[lo];
    const t = (x - xs[lo]) / Math.max(1e-6, h);
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * ys[lo] +
      (t3 - 2 * t2 + t) * h * m[lo] +
      (-2 * t3 + 3 * t2) * ys[hi] +
      (t3 - t2) * h * m[hi]
    );
  };
}

function mapStoryTau(s) {
  const S = [0, 2.5, 3.0, 10.5, 11.1, 18.0];
  const T = [3.2, 5.7, 7.0, 14.5, 15.7, 22.6];
  if (s <= 0) return T[0];
  if (s >= 18) return T[T.length - 1];
  for (let i = 0; i < S.length - 1; i++) {
    if (s <= S[i + 1]) {
      const u = (s - S[i]) / (S[i + 1] - S[i]);
      return lerp(T[i], T[i + 1], u);
    }
  }
  return T[T.length - 1];
}

// Story keyframe tracks (exact reverse on scroll back)
const trDolly = makeTrack([[3.2, 0.0], [3.6, 0.55], [4.0, 2.15], [4.4, 3.0], [5.4, 3.35], [7.2, 2.4], [9.5, 0.3], [12.0, 0.0], [16.0, 0.0], [18.4, 2.8], [20.5, 0.0]]);
const trYaw = makeTrack([[3.2, 0.0], [4.2, 0.16], [5.6, 0.1], [8.5, 0.0], [12.0, -0.08], [15.5, 0.0]]);
const trHeroWave = makeTrack([[3.2, 0.06], [4.0, 0.2], [5.0, 0.24], [7.5, 0.09], [10.0, 0.05]]);
const trHeroCurl = makeTrack([[3.2, 0.08], [4.2, 0.34], [6.0, 0.32], [8.2, 0.16]]);
const trHeroWallX = makeTrack([[3.2, 0.47], [3.6, 0.49], [4.6, 0.54], [7.0, 0.58]]);
const trHeroAlpha = makeTrack([[3.2, 1.0], [4.1, 0.85], [4.9, 0.34], [6.8, 0.28], [8.4, 0.16], [10.4, 0.06], [11.6, 0.0]]);
const trHeroOriginY = makeTrack([[3.2, 0.54], [4.6, 0.38], [7.0, 0.34]]);
const trHeroSpread = makeTrack([[3.2, 1.85], [7.0, 1.75], [8.4, 0.72], [10.5, 0.45]]);

const trLineGrow = makeTrack([[4.05, 0.0], [4.55, 1.0], [7.2, 1.0], [8.8, 0.0]]);
const trNodeGlow = makeTrack([[4.35, 0.0], [4.65, 1.0], [7.6, 0.85], [9.2, 0.0]]);

const trBrushReveal = makeTrack([[4.55, 0.0], [4.85, 0.26], [5.2, 0.52], [5.55, 0.8], [5.95, 1.0]]);
const trBrushDroop = makeTrack([[4.6, 2.0], [6.9, 1.9], [7.6, 0.85], [8.2, 0.22], [9.2, 0.08]]);
const trBrushSpread = makeTrack([[4.6, 1.05], [7.0, 1.15], [8.2, 1.72], [9.4, 2.1]]);
const trBrushNodeX = makeTrack([[4.6, 0.68], [7.0, 0.70], [8.8, 0.96], [10.4, 1.06]]);
const trBrushNodeY = makeTrack([[4.6, 0.42], [7.0, 0.40], [8.8, 0.24], [10.4, 0.16]]);
const trBrushWidth = makeTrack([[4.6, 2.05], [7.0, 1.9], [8.2, 1.35]]);
const trBrushAlpha = makeTrack([[4.55, 0.0], [4.75, 1.0], [9.6, 0.95], [10.9, 0.35], [11.9, 0.0]]);
const trW2Alpha = makeTrack([[8.45, 0.0], [8.95, 1.0], [10.4, 0.85], [11.2, 0.0]]);
const trW2X = makeTrack([[8.5, 0.40], [9.15, 0.49], [9.8, 0.58], [10.5, 0.62], [11.5, 0.70]]);

const trBeamReveal = makeTrack([[8.95, 0.0], [9.45, 0.3], [9.9, 0.68], [10.45, 1.0]]);
const trBeamMorphHg = makeTrack([[11.8, 0.0], [13.0, 0.42], [13.9, 1.0], [15.7, 1.0], [16.35, 0.0]]);
const trBeamRoll = makeTrack([[9.0, 0.0], [12.0, -0.35], [12.8, -0.7], [13.4, -1.8], [14.0, -2.95], [14.5, -Math.PI]]);
const trBeamRadius = makeTrack([[12.0, 0.36], [13.4, 0.58], [14.0, 0.82], [14.6, 0.92], [15.7, 0.88], [16.25, 0.05]]);
const trBeamTwist = makeTrack([[12.6, 0.6], [13.8, 1.85], [14.6, 2.75], [15.7, 2.65]]);
const trBeamAlpha = makeTrack([[8.95, 0.0], [9.3, 1.0], [15.9, 0.96], [16.55, 0.0]]);

const trTubeAlpha = makeTrack([[15.85, 0.0], [16.25, 1.0], [18.15, 0.95], [18.7, 0.0]]);
const trTubeScale = makeTrack([[16.0, 0.72], [16.8, 0.98], [17.4, 1.18], [18.0, 1.48], [18.5, 1.85]]);
const trTubeTilt = makeTrack([[16.0, 0.0], [17.5, 0.52], [18.5, 0.88]]);
const trTubeShiftX = makeTrack([[16.0, 0.0], [18.5, -0.38]]);

const trIrisInner = makeTrack([[18.55, 0.03], [18.85, 0.06], [19.25, 0.14], [19.7, 0.24], [20.3, 0.36]]);
const trIrisOuter = makeTrack([[18.55, 0.06], [18.85, 0.16], [19.25, 0.38], [19.7, 0.68], [20.3, 1.06]]);
const trIrisAlpha = makeTrack([[18.5, 0.0], [18.85, 1.0], [21.8, 0.9], [22.6, 0.62]]);
const trIrisY = makeTrack([[18.55, 0.5], [19.7, 0.38], [20.6, 0.28], [22.6, 0.22]]);

const trIntroGrow = makeTrack([[0.15, 0.0], [0.4, 0.28], [0.65, 0.48], [1.05, 0.76], [1.5, 0.92], [2.0, 1.0]]);
const trDashRise = makeTrack([[19.25, 0.0], [20.1, 0.42], [21.2, 0.84], [22.3, 1.0]]);

// ---- Dashboard tab switching with full ARIA + arrow-key nav ----
function setTab(id, focusTab) {
  tabs.forEach((b) => {
    const active = b.dataset.tab === id;
    b.classList.toggle("is-active", active);
    b.setAttribute("aria-selected", active ? "true" : "false");
    b.setAttribute("tabindex", active ? "0" : "-1");
    if (active && focusTab) b.focus();
  });
  panes.forEach((p) => {
    const active = p.dataset.pane === id;
    p.classList.toggle("is-active", active);
    p.hidden = !active;
  });
}
tabs.forEach((b, idx) => {
  b.addEventListener("click", () => setTab(b.dataset.tab, false));
  b.addEventListener("keydown", (e) => {
    let next = -1;
    if (e.key === "ArrowDown" || e.key === "ArrowRight") next = (idx + 1) % tabs.length;
    else if (e.key === "ArrowUp" || e.key === "ArrowLeft") next = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = tabs.length - 1;
    if (next >= 0) {
      e.preventDefault();
      setTab(tabs[next].dataset.tab, true);
    }
  });
});
document.querySelectorAll("[data-tab-jump]").forEach((el) => {
  el.addEventListener("click", () => setTab(el.dataset.tabJump, true));
});

// ---- Jump navigation (scrolls virtual track smoothly or instant for reduced motion) ----
function jumpToStory(sTarget) {
  const maxScroll = Math.max(1, track.offsetHeight - window.innerHeight);
  const y = (clamp(sTarget, 0, 18) / 18) * maxScroll;
  window.scrollTo({ top: y, behavior: reduced ? "auto" : "smooth" });
}
document.querySelectorAll("[data-jump]").forEach((btn) => {
  btn.addEventListener("click", (e) => {
    e.preventDefault();
    jumpToStory(parseFloat(btn.dataset.jump || "0"));
  });
});

// ---- Scramble text engine (resolves left-to-right cleanly) ----
const GLYPHS = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#/+";
const scrambleItems = [...document.querySelectorAll("[data-scramble]")].map((el) => {
  const txtEl = el.querySelector(".eyebrow-txt") || el;
  return {
    el,
    txtEl,
    ru: txtEl.textContent.trim(),
    en: el.getAttribute("data-en") || txtEl.textContent.trim(),
    startedAt: -1,
    active: false,
    done: false,
  };
});

function renderScramble(item, nowSec, lang, instant) {
  const target = lang === "ru" ? item.ru : item.en;
  item.el.setAttribute("aria-label", target);
  if (reduced || instant || item.done) {
    item.txtEl.textContent = target;
    item.done = true;
    return;
  }
  const dt = nowSec - item.startedAt;
  if (dt < 0) return;
  const maxDur = 0.28;
  if (dt >= maxDur) {
    item.txtEl.textContent = target;
    item.done = true;
    return;
  }
  const resolved = Math.floor((dt / maxDur) * target.length);
  let out = "";
  for (let i = 0; i < target.length; i++) {
    const ch = target[i];
    if (ch === " " || i < resolved) out += ch;
    else out += GLYPHS[(i * 7 + Math.floor(nowSec * 36)) % GLYPHS.length];
  }
  item.txtEl.textContent = out;
}

// ---- Language switcher (RU default / EN, 100% parity incl. ARIA + titles) ----
const ruTitle = document.title;
const enTitle = "Pavel Kotenev · Engineering Cases";
const flatEnNodes = [...document.querySelectorAll("[data-en]")].filter((el) => !el.hasAttribute("data-scramble")).map((el) => ({
  el,
  ru: el.textContent,
  en: el.getAttribute("data-en"),
}));
const ariaNodes = [...document.querySelectorAll("[data-en-aria-label]")].map((el) => ({
  el,
  ru: el.getAttribute("aria-label") || "",
  en: el.getAttribute("data-en-aria-label") || "",
}));

let lang = "ru";
const pageStartMs = performance.now();
const isPortrait = () => window.innerWidth <= 860 || window.innerHeight >= window.innerWidth;
const metaDesc = document.querySelector('meta[name="description"]');
const ruDesc = metaDesc ? metaDesc.content : "";
const enDesc = "Pavel Kotenev: L2 operations, API integrations and AI automation engineer. Interactive WebGL2 scroll case study.";
langBtn.addEventListener("click", () => {
  lang = lang === "ru" ? "en" : "ru";
  root.lang = lang;
  document.title = lang === "ru" ? ruTitle : enTitle;
  if (metaDesc) metaDesc.content = lang === "ru" ? ruDesc : enDesc;
  langBtn.textContent = lang === "ru" ? "EN" : "RU";
  flatEnNodes.forEach(({ el, ru, en }) => { el.textContent = lang === "ru" ? ru : en; });
  ariaNodes.forEach(({ el, ru, en }) => { el.setAttribute("aria-label", lang === "ru" ? ru : en); });
  scrambleItems.forEach((it) => {
    it.done = true;
    const target = lang === "ru" ? it.ru : it.en;
    it.el.setAttribute("aria-label", target);
    it.txtEl.textContent = target;
  });
});

// ---- DOM state update from story time tau ----
function getScrollS() {
  const maxScroll = Math.max(1, track.offsetHeight - window.innerHeight);
  return clamp(window.scrollY / maxScroll, 0, 1) * 18;
}

function updateDOM(tau, sSm, introSec, instantScramble = false) {
  progressBar.style.width = ((sSm / 18) * 100).toFixed(2) + "%";
  const curIdx = tau < 4.5 ? 0 : tau < 11.5 ? 1 : tau < 18.2 ? 2 : 3;
  navButtons.forEach((b, i) => {
    const active = i === curIdx;
    b.classList.toggle("is-current", active);
    if (active) b.setAttribute("aria-current", "location");
    else b.removeAttribute("aria-current");
  });

  const port = isPortrait();

  // Hero block (visible on intro, glides up & fades as camera dives through wall)
  const heroOut = smoothstep(3.55, 4.05, tau);
  const heroIn = reduced || instantScramble ? 1 : smoothstep(0.08, 0.45, introSec);
  const heroOp = heroIn * (1 - heroOut);
  const heroLive = heroOp > 0.25;
  heroBlock.style.opacity = heroOp.toFixed(3);
  heroBlock.style.visibility = heroOp > 0.01 ? "visible" : "hidden";
  heroBlock.style.transform = `translate3d(0, calc(${port ? "0px" : "-52%"} + ${(-heroOut * 52).toFixed(1)}vh), 0)`;
  heroBlock.classList.toggle("is-live", heroLive);
  heroBlock.inert = !heroLive;

  const discEl = document.getElementById("heroActions");
  const discW = reduced || instantScramble ? 1 : smoothstep(0.55, 1.05, introSec);
  discEl.style.clipPath = `inset(0 ${((1 - discW) * 100).toFixed(1)}% 0 0)`;

  // Section B
  const bIn = smoothstep(4.65, 5.15, tau);
  const bOut = smoothstep(7.05, 7.85, tau);
  const bOp = bIn * (1 - bOut);
  const bLive = bOp > 0.2;
  secBBlock.style.opacity = bOp.toFixed(3);
  secBBlock.style.visibility = bOp > 0.01 ? "visible" : "hidden";
  secBBlock.style.transform = `translate3d(0, calc(${port ? 0 : -44}% + ${((1 - bIn) * 6 - bOut * 42).toFixed(1)}vh), 0)`;
  secBBlock.classList.toggle("is-live", bLive);
  secBBlock.inert = !bLive;

  // Section C (enters slightly earlier so settled beneath hourglass)
  const cIn = smoothstep(13.15, 13.75, tau);
  const cOut = smoothstep(15.65, 16.35, tau);
  const cOp = cIn * (1 - cOut);
  const cLive = cOp > 0.2;
  secCBlock.style.opacity = cOp.toFixed(3);
  secCBlock.style.visibility = cOp > 0.01 ? "visible" : "hidden";
  secCBlock.style.transform = port
    ? `translate3d(0, ${((1 - cIn) * 4 - cOut * 30).toFixed(1)}vh, 0)`
    : `translate3d(-50%, ${((1 - cIn) * 4 - cOut * 32).toFixed(1)}vh, 0)`;
  secCBlock.classList.toggle("is-live", cLive);
  secCBlock.inert = !cLive;

  // Dashboard rising out of radial iris in 3D perspective
  const dProg = trDashRise(tau);
  const dLive = dProg > 0.45;
  dashWrap.style.opacity = dProg.toFixed(3);
  dashWrap.style.visibility = dProg > 0.01 ? "visible" : "hidden";
  dashWrap.classList.toggle("is-live", dLive);
  dashWrap.inert = !dLive;
  const rotX = (1 - dProg) * 46;
  const dy = (1 - dProg) * 58;
  dashCard.style.transform = `translate3d(0, ${dy.toFixed(1)}vh, 0) rotateX(${rotX.toFixed(2)}deg)`;

  // Scroll cue fades cleanly once user starts scrolling
  scrollCue.style.opacity = tau < 3.4 ? (heroIn * 0.9).toFixed(2) : "0";

  // Trigger scramble reveals lazily using real wall-clock seconds (or instant in fallback/reduced)
  const wallSec = (performance.now() - pageStartMs) * 0.001;
  scrambleItems.forEach((it, idx) => {
    const insideHero = heroBlock.contains(it.el);
    const insideB = secBBlock.contains(it.el);
    const insideC = secCBlock.contains(it.el);
    const shouldStart = instantScramble || (insideHero && wallSec > 0.08 + (idx % 3) * 0.08) || (insideB && bIn > 0.08) || (insideC && cIn > 0.08);
    if (shouldStart && !it.active) {
      it.active = true;
      it.startedAt = wallSec;
    }
    if (it.active) renderScramble(it, wallSec, lang, instantScramble);
  });
}

// ---- WebGL2 Optical Fibres Engine with 2-level 9-tap separable Gaussian bloom ----
function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(sh) || "Shader compile failed");
  }
  return sh;
}
function makeProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  let fs;
  try {
    fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  } catch (e) {
    gl.deleteShader(vs);
    throw e;
  }
  const p = gl.createProgram();
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  gl.detachShader(p, vs);
  gl.detachShader(p, fs);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const msg = gl.getProgramInfoLog(p) || "Program link failed";
    gl.deleteProgram(p);
    throw new Error(msg);
  }
  return p;
}
function hash1(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

const MAX_SEGS = 96;
const HERO_COUNT = 300;
const BRUSH_COUNT = 440;
const BEAM_COUNT = 260;
const IRIS_COUNT = 720;
const WALL_COUNT = 300;
const BOKEH_COUNT = 30;

// Shared strand shader: instanced ribbon evaluated in vertex shader with DOF blur & Gaussian core
const STRAND_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aQuad; // x = u in [0..1], y = side in [-1..+1]
layout(location = 1) in vec4 aSeed1;
layout(location = 2) in vec4 aSeed2;

uniform float uTime;
uniform float uAspect;
uniform float uDpr;
uniform float uResY;
uniform float uMode;       // 0=hero fan, 1=brush, 2=beam/hourglass/tube, 3=iris, 4=signal line
uniform float uGrow;       // arc-length reveal [0..1]
uniform float uDensity;    // fraction visible [0..1]
uniform float uOriginX;
uniform float uOriginY;
uniform float uLength;
uniform float uSpread;
uniform float uWave;
uniform float uCurl;
uniform float uDroop;
uniform float uWallX;
uniform float uWidth;
uniform float uFocus;
uniform float uDof;
uniform float uAlpha;
uniform float uMorphHg;
uniform float uRoll;
uniform float uRadius;
uniform float uTwist;
uniform float uTubeMix;
uniform float uTubeScale;
uniform float uTubeTilt;
uniform float uTubeShiftX;
uniform float uIrisIn;
uniform float uIrisOut;
uniform float uDolly;
uniform float uYaw;
uniform float uPortrait;

out float vSide;
out float vU;
out float vAlpha;
out vec3 vCol;

const float PI = 3.14159265;
const float FOV = 0.52359878; // 30 deg

vec3 evalCatmull(float u) {
  // 12-point sweeping loop entering low-left, curling up across lens, exiting right
  vec3 pts[12];
  pts[0] = vec3(-1.45, -0.78, -0.9);
  pts[1] = vec3(-0.98, -0.45, -0.2);
  pts[2] = vec3(-0.55, 0.25, 0.35);
  pts[3] = vec3(-0.18, 0.68, 0.52);
  pts[4] = vec3(0.28, 0.62, 0.25);
  pts[5] = vec3(0.55, 0.14, -0.2);
  pts[6] = vec3(0.32, -0.32, 0.15);
  pts[7] = vec3(-0.08, -0.36, 0.85);
  pts[8] = vec3(-0.18, 0.12, 1.45);
  pts[9] = vec3(0.24, 0.44, 1.75);
  pts[10] = vec3(0.88, 0.22, 1.6);
  pts[11] = vec3(1.65, -0.18, 1.15);

  float scaled = clamp(u, 0.0, 0.999) * 11.0;
  int i = int(floor(scaled));
  float t = fract(scaled);
  int i0 = max(i - 1, 0);
  int i1 = i;
  int i2 = min(i + 1, 11);
  int i3 = min(i + 2, 11);
  vec3 p0 = pts[i0], p1 = pts[i1], p2 = pts[i2], p3 = pts[i3];
  float t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2.0 * p1) + (-p0 + p2) * t + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2 + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3);
}

vec3 rotY(vec3 p, float a) {
  float c = cos(a), s = sin(a);
  return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
}
vec3 rotX(vec3 p, float a) {
  float c = cos(a), s = sin(a);
  return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
}
vec3 rotZ(vec3 p, float a) {
  float c = cos(a), s = sin(a);
  return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z);
}

vec3 strandWorld(float u, out float edgeFade, out float shadeMul) {
  float HH = 6.0 * tan(FOV * 0.5);
  float HW = HH * uAspect;
  float r1 = aSeed1.x, r2 = aSeed1.y, r3 = aSeed1.z, r4 = aSeed1.w;
  float s1 = aSeed2.x, s2 = aSeed2.y, s3 = aSeed2.z, s4 = aSeed2.w;
  edgeFade = 1.0;
  shadeMul = 1.0;

  if (uMode < 0.5) {
    // HERO FAN (flows left from right edge with travelling wave, droop & particle-wall dim)
    float layer = floor(r1 * 7.0) / 6.0;
    float baseA = mix(r1, layer, 0.55);
    float theta0 = (baseA - 0.5) * uSpread * (1.0 - 0.14 * uPortrait);
    float len = uLength * (0.72 + 0.5 * s2) * (1.0 + 0.35 * uPortrait) * HW * 2.05;
    float arc = u * len * uGrow;
    float x = (uOriginX - 0.5) * 2.0 * HW;
    float y = (0.5 - uOriginY) * 2.0 * HH;
    float z = (s1 - 0.5) * 1.45;
    float steps = 16.0;
    float ds = arc / steps;
    float ang = PI;
    float freq = 1.6 + s3 * 2.0;
    float spd = 0.9 + s4 * 0.9;
    for (int k = 0; k < 16; k++) {
      float f = (float(k) + 0.5) / steps;
      float bend = mix(1.0 - exp(-f * 3.8), 1.0 - exp(-f * f * 5.2), r3);
      float wav = sin(f * 6.0 * freq * 0.45 + r2 * 6.2831 - uTime * spd * 1.4) * uWave * smoothstep(0.0, 0.38, f);
      float curl = uCurl * (r4 - 0.5) * f * 1.4;
      ang = PI + theta0 * bend + wav + curl + f * f * uDroop * 0.35;
      ang = clamp(ang, PI - 1.62, PI + 1.62);
      x += cos(ang) * ds;
      y += sin(ang) * ds;
    }
    float scrX = x / (2.0 * HW) + 0.5;
    float raggedWall = uWallX + (r2 - 0.5) * 0.036;
    edgeFade = mix(0.28, 1.0, smoothstep(raggedWall - 0.055, raggedWall + 0.015, scrX));
    return vec3(x, y, z);
  } else if (uMode < 1.5) {
    // 440-STRAND TRUMPET BRUSH (shared stem at node, fans left with droop -> lifts to W2)
    float side = r1 < 0.5 ? -1.0 : 1.0;
    float spreadFrac = pow(abs(r1 - 0.5) * 2.0, 0.85);
    float theta = side * spreadFrac * uSpread * 0.72;
    float len = uLength * (0.65 + 0.55 * s2) * HW * 1.55;
    float arc = u * len * uGrow;
    float ox = (uOriginX - 0.5) * 2.0 * HW;
    float oy = (0.5 - uOriginY) * 2.0 * HH;
    float z = (s1 - 0.5) * 1.25;
    float x = ox;
    float y = oy;
    float ds = arc / 14.0;
    for (int k = 0; k < 14; k++) {
      float f = (float(k) + 0.5) / 14.0;
      float neck = smoothstep(0.05, 0.55, f);
      float wav = sin(f * 5.0 + r2 * 6.2831 - uTime * (1.2 + s4 * 0.7)) * 0.14 * neck;
      float ang = PI + theta * neck + wav;
      // gentle gravity pull downward (stay near PI so droop bends downward, never wraps through 0/right)
      float gAng = mix(ang, PI + 1.48, clamp(uDroop * f * f * 0.34, 0.0, 0.85));
      x += cos(gAng) * ds;
      y += sin(gAng) * ds;
    }
    if (uWallX > 0.01) {
      float scrX = x / (2.0 * HW) + 0.5;
      float rw = uWallX + (r2 - 0.5) * 0.032;
      edgeFade = mix(0.24, 1.0, smoothstep(rw - 0.04, rw + 0.02, scrX));
    }
    return vec3(x, y, z);
  } else if (uMode < 2.5) {
    // BEAM -> WOVEN HOURGLASS (72 ordered angles) -> SATIN CATMULL-ROM TUBE FLY-BY
    float idxOrd = floor(r1 * 72.0) / 72.0;
    float ph = idxOrd * 6.283185;
    float flow = sin(u * 6.0 + r2 * 6.2831 - uTime * 1.6) * 0.035;

    // Horn / Beam
    float hx = (0.5 - u * 1.15) * HW * 2.0 + (uOriginX - 0.5) * 1.2 * HW;
    float hornR = mix(0.05, 0.42, sin(u * PI)) * (0.45 + 0.8 * r3);
    vec3 beamP = vec3(hx, sin(ph) * hornR + flow, cos(ph) * hornR);
    beamP = rotZ(beamP, uRoll * 0.25);

    // Ruled woven hourglass lifted cleanly above bottom text moment
    vec3 endA = vec3(cos(ph) * uRadius, -1.02 * uRadius * 0.78, sin(ph) * uRadius);
    vec3 endB = vec3(cos(ph + uTwist) * uRadius, 1.02 * uRadius * 0.78, sin(ph + uTwist) * uRadius);
    vec3 hgP = mix(endA, endB, u);
    hgP = rotY(hgP, uTime * 0.22 + uRoll * 0.6);
    hgP = rotX(hgP, 0.22);
    hgP.y += 0.24;

    vec3 p = mix(beamP, hgP, uMorphHg);

    // Satin braided Catmull-Rom tube flying past camera (smooth tangent-safe frame, no end-cap singularity)
    if (uTubeMix > 0.001) {
      vec3 c0 = evalCatmull(u);
      vec3 tanVec = u > 0.98
        ? c0 - evalCatmull(max(0.0, u - 0.015))
        : evalCatmull(min(1.0, u + 0.015)) - c0;
      vec3 tanV = normalize(tanVec + vec3(1e-5, 0.0, 0.0));
      vec3 refUp = vec3(0.0, 0.0, 1.0);
      if (abs(dot(tanV, refUp)) > 0.92) refUp = vec3(0.0, 1.0, 0.0);
      vec3 right = normalize(cross(tanV, refUp));
      vec3 nrm = normalize(cross(right, tanV));
      float tr = 0.088 + 0.022 * r4;
      vec3 tubeP = c0 + (right * cos(ph) + nrm * sin(ph)) * tr;
      tubeP = rotX(tubeP, uTubeTilt);
      tubeP = tubeP * uTubeScale + vec3(uTubeShiftX * HW, -0.04, 0.25);
      p = mix(p, tubeP, uTubeMix);
      float rim = pow(abs(cos(ph)), 2.2);
      shadeMul = mix(1.0, mix(0.10, 1.25, rim), uTubeMix);
    }
    return p * (uPortrait > 0.5 ? 0.66 : 1.0);
  } else if (uMode < 3.5) {
    // 720-STRAND RADIAL IRIS DIAPHRAGM
    float ang = r1 * 6.283185 + uTime * 0.05;
    float rIn = uIrisIn * (0.9 + 0.18 * r2);
    float rOut = uIrisOut * (0.86 + 0.24 * r3);
    float rad = mix(rIn, rOut, u) * min(HW, HH) * 2.15 * (uPortrait > 0.5 ? 0.8 : 1.0);
    float oy = (0.5 - uOriginY) * 2.0 * HH;
    vec3 ip = vec3(cos(ang) * rad, oy + sin(ang) * rad * 0.88, -0.3 - u * 0.55);
    shadeMul = mix(1.3, 0.62, u);
    return ip;
  } else {
    // SINGLE BRIGHT SIGNAL LINE shooting to particle wall
    float x = mix(HW * 1.1, (uWallX - 0.5) * 2.0 * HW, u * uGrow);
    float y = (0.5 - uOriginY) * 2.0 * HH + sin(u * 10.0 - uTime * 4.0) * 0.018;
    return vec3(x, y, 0.0);
  }
}

vec4 projectCam(vec3 p) {
  vec3 q = p;
  q.z -= uDolly;
  q = rotY(q, uYaw);
  q.z = 6.0 - q.z; // distance in front of camera
  float w = max(0.28, q.z);
  float f = 1.0 / tan(FOV * 0.5);
  float ndcX = (q.x * f / uAspect) / w;
  float ndcY = (q.y * f) / w;
  return vec4(ndcX, ndcY, w, 1.0);
}

void main() {
  float vis = step(aSeed1.x, uDensity);
  float u = aQuad.x;
  float side = aQuad.y;

  float ef0, sm0, ef1, sm1, ef2, sm2;
  vec3 p0 = strandWorld(u, ef0, sm0);
  vec3 pPrev = strandWorld(max(0.0, u - 0.012), ef1, sm1);
  vec3 pNext = strandWorld(min(1.0, u + 0.012), ef2, sm2);

  vec4 c0 = projectCam(p0);
  vec4 cP = projectCam(pPrev);
  vec4 cN = projectCam(pNext);

  vec2 dir = cN.xy - cP.xy;
  dir.x *= uAspect;
  float dl = max(length(dir), 1e-4);
  dir /= dl;
  vec2 nrm = vec2(-dir.y, dir.x);
  nrm.x /= uAspect;

  float wDist = c0.z;
  float coc = abs(wDist - uFocus) * uDof;
  float basePx = uWidth * uDpr * (6.0 / wDist) * (0.55 + 0.85 * aSeed2.y);
  float totalPx = clamp(basePx + coc * uDpr * 1.4, 0.8, 36.0);
  float blurAtten = basePx / max(basePx + coc * 0.85, 0.01);

  vec2 clipOff = nrm * side * (totalPx / uResY) * 1.6;
  gl_Position = vec4(c0.xy + clipOff, 0.0, 1.0);

  vSide = side;
  vU = u;
  float tipFade = smoothstep(0.0, 0.05, u) * (1.0 - smoothstep(0.92, 1.0, u));
  vAlpha = uAlpha * vis * ef0 * sm0 * tipFade * blurAtten * (0.45 + 0.72 * aSeed1.z);

  // Palette 1a (linear squared): saturated electric blue -> vibrant teal -> cool ice core
  vec3 deep = vec3(0.008, 0.055, 0.24);
  vec3 blue = vec3(0.16, 0.44, 1.0);
  vec3 teal = vec3(0.032, 0.72, 0.58);
  vec3 core = vec3(0.72, 0.87, 1.0);
  vec3 body = mix(blue, teal, smoothstep(0.46, 0.88, aSeed2.z));
  vCol = mix(core, mix(body, deep, smoothstep(0.28, 0.98, u)), smoothstep(0.0, 0.58, u));
}
`;

const STRAND_FS = `#version 300 es
precision highp float;
in float vSide;
in float vU;
in float vAlpha;
in vec3 vCol;
out vec4 fragColor;
void main() {
  float x = vSide;
  float body = exp(-x * x * 2.5);
  float core = exp(-x * x * 15.0);
  float i = (body * 0.55 + core * 0.88) * vAlpha;
  vec3 c = vCol * i + vec3(0.65, 0.84, 1.0) * core * vAlpha * 0.26;
  fragColor = vec4(c, 1.0);
}
`;

// Particle wall beads + soft bokeh discs
const DOT_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aSeed;
uniform float uTime;
uniform float uAspect;
uniform float uDpr;
uniform float uAlpha;
uniform float uWallX;
uniform float uDolly;
uniform float uYaw;
uniform float uMode; // 0=wall beads, 1=bokeh, 2=node spark
uniform float uOriginY;
out float vAlpha;
out float vSoft;
out vec3 vCol;

const float FOV = 0.52359878;
void main() {
  float HH = 6.0 * tan(FOV * 0.5);
  float HW = HH * uAspect;
  float r1 = aSeed.x, r2 = aSeed.y, r3 = aSeed.z, r4 = aSeed.w;
  vec3 p;
  float sizePx;
  float alpha = uAlpha;

  if (uMode < 0.5) {
    float wx = (uWallX + (r2 - 0.5) * 0.055 - 0.5) * 2.0 * HW;
    float wy = (r1 - 0.5) * HH * 2.05 + sin(uTime * (0.4 + r4 * 0.6) + r3 * 6.2831) * 0.06;
    float wz = (r3 - 0.5) * 1.4;
    p = vec3(wx, wy, wz);
    float big = step(0.92, r4);
    sizePx = mix(3.5 + r3 * 10.5, 52.0 + r1 * 56.0, big) * uDpr;
    alpha *= mix(0.6 + 0.9 * r2, 0.14, big);
    vSoft = mix(0.28, 0.95, big);
    vCol = mix(vec3(0.24, 0.52, 1.0), vec3(0.05, 0.72, 0.56), r4);
  } else if (uMode < 1.5) {
    float bx = fract(r1 - uTime * (0.014 + r4 * 0.012));
    float wx = (bx - 0.5) * 2.2 * HW;
    float wy = (r2 - 0.5) * 1.9 * HH + sin(uTime * 0.3 + r3 * 6.28) * 0.15;
    p = vec3(wx, wy, -0.6 - r4 * 2.4);
    sizePx = (16.0 + r3 * r3 * 120.0) * uDpr;
    alpha *= 0.24;
    vSoft = 0.92;
    vCol = mix(vec3(0.18, 0.42, 0.95), vec3(0.04, 0.62, 0.54), r1);
  } else {
    p = vec3((uWallX - 0.5) * 2.0 * HW, (0.5 - uOriginY) * 2.0 * HH, 0.0);
    sizePx = 95.0 * uDpr;
    alpha *= 0.95;
    vSoft = 0.85;
    vCol = vec3(0.45, 0.82, 1.0);
  }

  p.z -= uDolly;
  float c = cos(uYaw), s = sin(uYaw);
  p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
  p.z = 6.0 - p.z;
  float w = max(0.35, p.z);
  float f = 1.0 / tan(FOV * 0.5);
  gl_Position = vec4((p.x * f / uAspect) / w, (p.y * f) / w, 0.0, 1.0);
  gl_PointSize = clamp(sizePx * (6.0 / w), 1.5, 160.0);
  vAlpha = alpha;
}
`;

const DOT_FS = `#version 300 es
precision highp float;
in float vAlpha;
in float vSoft;
in vec3 vCol;
out vec4 fragColor;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float d = length(q);
  if (d > 1.0) discard;
  float g = exp(-d * d * mix(5.5, 2.2, vSoft));
  float hot = exp(-d * d * 18.0) * (1.0 - vSoft * 0.7);
  fragColor = vec4((vCol * g + vec3(0.88, 0.95, 1.0) * hot) * vAlpha, 1.0);
}
`;

// Fullscreen triangle + 9-tap separable Gaussian blur + tone-mapped composite
const QUAD_VS = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

const BLUR_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uDir;
out vec4 fragColor;
void main() {
  float w[5] = float[5](0.227027, 0.1945946, 0.1216216, 0.054054, 0.016216);
  vec3 acc = texture(uTex, vUv).rgb * w[0];
  for (int i = 1; i < 5; i++) {
    vec2 o = uDir * float(i);
    acc += texture(uTex, vUv + o).rgb * w[i];
    acc += texture(uTex, vUv - o).rgb * w[i];
  }
  fragColor = vec4(acc, 1.0);
}
`;

const COMP_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uSharp;
uniform sampler2D uBlur1;
uniform sampler2D uBlur2;
out vec4 fragColor;
void main() {
  vec3 hdr = texture(uSharp, vUv).rgb + texture(uBlur1, vUv).rgb * 0.20 + texture(uBlur2, vUv).rgb * 0.24;
  vec3 mapped = 1.0 - exp(-hdr * 0.82);
  // Exact obsidian #07090C floor in linear space + linear->sRGB gamma
  vec3 stage = vec3(0.0006, 0.0011, 0.0020);
  vec3 col = pow(clamp(stage + mapped, 0.0, 1.0), vec3(1.0 / 2.2));
  fragColor = vec4(col, 1.0);
}
`;

function initWebGL() {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
  if (!gl) return false;

  let hasFloat, internalFmt, texType;
  let progStrand, progDot, progBlur, progComp;
  let vaoStrand, vaoDot, vaoEmpty;
  let rtSharp, rtB1A, rtB1B, rtB2A, rtB2B;
  let uS = {}, uD = {}, uBlurTex, uBlurDir, uCompSharp, uCompB1, uCompB2;
  let dpr = 1, viewW = 1, viewH = 1;
  let contextLost = false;
  let rafId = null;

  function makeSeedBuffer(count, offset) {
    const arr = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      arr[i * 4 + 0] = hash1(i * 1.13 + offset);
      arr[i * 4 + 1] = hash1(i * 2.71 + offset + 13.7);
      arr[i * 4 + 2] = hash1(i * 3.97 + offset + 41.3);
      arr[i * 4 + 3] = hash1(i * 5.23 + offset + 97.1);
    }
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
    return buf;
  }

  function makeRT(w, h, useFloat) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, useFloat ? internalFmt : gl.RGBA8, w, h, 0, gl.RGBA, useFloat ? texType : gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    if (!ok && useFloat) {
      gl.deleteTexture(tex);
      gl.deleteFramebuffer(fbo);
      return makeRT(w, h, false);
    }
    return { tex, fbo, w, h };
  }

  function resizeRTs() {
    if (contextLost) return;
    dpr = Math.min(window.devicePixelRatio || 1, 1.6);
    viewW = Math.max(1, Math.floor(window.innerWidth * dpr));
    viewH = Math.max(1, Math.floor(window.innerHeight * dpr));
    canvas.width = viewW;
    canvas.height = viewH;
    [rtSharp, rtB1A, rtB1B, rtB2A, rtB2B].filter(Boolean).forEach((r) => {
      gl.deleteTexture(r.tex);
      gl.deleteFramebuffer(r.fbo);
    });
    rtSharp = makeRT(viewW, viewH, hasFloat);
    const w1 = Math.max(2, viewW >> 2), h1 = Math.max(2, viewH >> 2);
    const w2 = Math.max(2, viewW >> 3), h2 = Math.max(2, viewH >> 3);
    rtB1A = makeRT(w1, h1, hasFloat);
    rtB1B = makeRT(w1, h1, hasFloat);
    rtB2A = makeRT(w2, h2, hasFloat);
    rtB2B = makeRT(w2, h2, hasFloat);
  }

  function rebuildGPU() {
    hasFloat = Boolean(gl.getExtension("EXT_color_buffer_float"));
    internalFmt = hasFloat ? gl.RGBA16F : gl.RGBA8;
    texType = hasFloat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;

    progStrand = makeProgram(gl, STRAND_VS, STRAND_FS);
    progDot = makeProgram(gl, DOT_VS, DOT_FS);
    progBlur = makeProgram(gl, QUAD_VS, BLUR_FS);
    progComp = makeProgram(gl, QUAD_VS, COMP_FS);

    const verts = new Float32Array((MAX_SEGS + 1) * 2 * 2);
    for (let i = 0; i <= MAX_SEGS; i++) {
      const u = i / MAX_SEGS;
      verts[i * 4 + 0] = u;
      verts[i * 4 + 1] = -1;
      verts[i * 4 + 2] = u;
      verts[i * 4 + 3] = 1;
    }
    vaoStrand = gl.createVertexArray();
    gl.bindVertexArray(vaoStrand);
    const vboQuad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vboQuad);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const seedBuf1 = makeSeedBuffer(IRIS_COUNT, 1.0);
    const seedBuf2 = makeSeedBuffer(IRIS_COUNT, 200.0);
    gl.bindBuffer(gl.ARRAY_BUFFER, seedBuf1);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, seedBuf2);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(2, 1);

    vaoDot = gl.createVertexArray();
    gl.bindVertexArray(vaoDot);
    const dotSeeds = makeSeedBuffer(WALL_COUNT, 700.0);
    gl.bindBuffer(gl.ARRAY_BUFFER, dotSeeds);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);

    vaoEmpty = gl.createVertexArray();

    uS = {};
    ["uTime","uAspect","uDpr","uResY","uMode","uGrow","uDensity","uOriginX","uOriginY","uLength","uSpread","uWave","uCurl","uDroop","uWallX","uWidth","uFocus","uDof","uAlpha","uMorphHg","uRoll","uRadius","uTwist","uTubeMix","uTubeScale","uTubeTilt","uTubeShiftX","uIrisIn","uIrisOut","uDolly","uYaw","uPortrait"].forEach((k) => {
      uS[k] = gl.getUniformLocation(progStrand, k);
    });
    uD = {};
    ["uTime","uAspect","uDpr","uAlpha","uWallX","uDolly","uYaw","uMode","uOriginY"].forEach((k) => {
      uD[k] = gl.getUniformLocation(progDot, k);
    });
    uBlurTex = gl.getUniformLocation(progBlur, "uTex");
    uBlurDir = gl.getUniformLocation(progBlur, "uDir");
    uCompSharp = gl.getUniformLocation(progComp, "uSharp");
    uCompB1 = gl.getUniformLocation(progComp, "uBlur1");
    uCompB2 = gl.getUniformLocation(progComp, "uBlur2");

    rtSharp = rtB1A = rtB1B = rtB2A = rtB2B = null;
    resizeRTs();
  }

  rebuildGPU();
  window.addEventListener("resize", () => {
    resizeRTs();
    if (reduced || contextLost) startOrRedraw();
  });

  function drawStrands(count, cfg) {
    if (cfg.alpha <= 0.005 || count <= 0) return;
    gl.uniform1f(uS.uMode, cfg.mode);
    gl.uniform1f(uS.uGrow, cfg.grow ?? 1);
    gl.uniform1f(uS.uDensity, cfg.density ?? 1);
    gl.uniform1f(uS.uOriginX, cfg.ox ?? 1.0);
    gl.uniform1f(uS.uOriginY, cfg.oy ?? 0.55);
    gl.uniform1f(uS.uLength, cfg.len ?? 1.0);
    gl.uniform1f(uS.uSpread, cfg.spread ?? 1.8);
    gl.uniform1f(uS.uWave, cfg.wave ?? 0.08);
    gl.uniform1f(uS.uCurl, cfg.curl ?? 0.12);
    gl.uniform1f(uS.uDroop, cfg.droop ?? 0.1);
    gl.uniform1f(uS.uWallX, cfg.wallX ?? -1.0);
    gl.uniform1f(uS.uWidth, cfg.width ?? 1.55);
    gl.uniform1f(uS.uFocus, cfg.focus ?? 6.0);
    gl.uniform1f(uS.uDof, cfg.dof ?? 0.25);
    gl.uniform1f(uS.uAlpha, cfg.alpha);
    gl.uniform1f(uS.uMorphHg, cfg.morphHg ?? 0);
    gl.uniform1f(uS.uRoll, cfg.roll ?? 0);
    gl.uniform1f(uS.uRadius, cfg.radius ?? 0.5);
    gl.uniform1f(uS.uTwist, cfg.twist ?? 1.5);
    gl.uniform1f(uS.uTubeMix, cfg.tubeMix ?? 0);
    gl.uniform1f(uS.uTubeScale, cfg.tubeScale ?? 1);
    gl.uniform1f(uS.uTubeTilt, cfg.tubeTilt ?? 0);
    gl.uniform1f(uS.uTubeShiftX, cfg.tubeShiftX ?? 0);
    gl.uniform1f(uS.uIrisIn, cfg.irisIn ?? 0.1);
    gl.uniform1f(uS.uIrisOut, cfg.irisOut ?? 0.5);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (MAX_SEGS + 1) * 2, count);
  }

  function blurPass(src, dst, dx, dy) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
    gl.viewport(0, 0, dst.w, dst.h);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.uniform1i(uBlurTex, 0);
    gl.uniform2f(uBlurDir, dx / src.w, dy / src.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  let sSm = getScrollS();
  let lastMs = performance.now();
  let introSec = reduced ? 3.5 : 0;

  nav.classList.add("is-ready");

  function renderFrame(tNow, tau) {
    const aspect = viewW / viewH;
    const isPort = isPortrait() ? 1.0 : 0.0;
    const dolly = trDolly(tau);
    const yaw = trYaw(tau);

    const introGrow = reduced ? 1.0 : trIntroGrow(introSec);
    const introDens = reduced ? 1.0 : lerp(0.32, 1.0, smoothstep(0.25, 1.8, introSec));

    gl.bindFramebuffer(gl.FRAMEBUFFER, rtSharp.fbo);
    gl.viewport(0, 0, rtSharp.w, rtSharp.h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    gl.useProgram(progStrand);
    gl.bindVertexArray(vaoStrand);
    gl.uniform1f(uS.uTime, tNow);
    gl.uniform1f(uS.uAspect, aspect);
    gl.uniform1f(uS.uDpr, dpr);
    gl.uniform1f(uS.uResY, viewH);
    gl.uniform1f(uS.uDolly, dolly);
    gl.uniform1f(uS.uYaw, yaw);
    gl.uniform1f(uS.uPortrait, isPort);

    // 1. Hero Fan -> Particle Wall
    drawStrands(HERO_COUNT, {
      mode: 0,
      grow: introGrow,
      density: introDens * lerp(1.0, 0.35, smoothstep(7.0, 8.8, tau)),
      ox: 1.02,
      oy: isPort > 0.5 ? 0.34 : trHeroOriginY(tau),
      len: 1.02,
      spread: trHeroSpread(tau) * (isPort > 0.5 ? 0.85 : 1.0),
      wave: trHeroWave(tau),
      curl: trHeroCurl(tau),
      droop: 0.22,
      wallX: trHeroWallX(tau),
      width: 1.65,
      focus: 6.0 - dolly * 0.85,
      dof: 0.34,
      alpha: trHeroAlpha(tau) * 0.46,
    });

    // 2. Signal line shooting to particle wall
    drawStrands(1, {
      mode: 4,
      grow: trLineGrow(tau),
      ox: 1.0,
      oy: isPort > 0.5 ? 0.36 : 0.48,
      wallX: trHeroWallX(tau) + 0.04,
      width: 3.4,
      focus: 6.0 - dolly * 0.7,
      dof: 0.1,
      alpha: trLineGrow(tau) * 1.4,
    });

    // 3. 440-Strand Trumpet Brush -> W2 Wall
    drawStrands(BRUSH_COUNT, {
      mode: 1,
      grow: trBrushReveal(tau),
      ox: trBrushNodeX(tau),
      oy: isPort > 0.5 ? 0.34 : trBrushNodeY(tau),
      len: 1.08,
      spread: trBrushSpread(tau),
      droop: trBrushDroop(tau),
      wallX: tau > 8.4 ? trW2X(tau) : -1.0,
      width: trBrushWidth(tau),
      focus: lerp(8.8, 6.0, smoothstep(7.0, 8.0, tau)) - dolly * 0.4,
      dof: 0.38,
      alpha: trBrushAlpha(tau) * 0.24,
    });

    // 4. Beam -> Woven Hourglass -> Catmull-Rom Satin Tube Fly-By
    const tubeMix = smoothstep(15.75, 16.5, tau);
    drawStrands(BEAM_COUNT, {
      mode: 2,
      grow: trBeamReveal(tau),
      ox: trW2X(tau),
      width: lerp(1.9, 3.2, trBeamMorphHg(tau)),
      focus: lerp(6.0, 12.0, smoothstep(13.0, 13.45, tau) * (1 - smoothstep(13.45, 14.0, tau))),
      dof: 0.25,
      morphHg: trBeamMorphHg(tau),
      roll: trBeamRoll(tau),
      radius: trBeamRadius(tau),
      twist: trBeamTwist(tau),
      tubeMix,
      tubeScale: trTubeScale(tau),
      tubeTilt: trTubeTilt(tau),
      tubeShiftX: trTubeShiftX(tau),
      alpha: (trBeamAlpha(tau) + trTubeAlpha(tau)) * 0.26,
    });

    // 5. 720-Strand Radial Iris framing dashboard top edge
    drawStrands(IRIS_COUNT, {
      mode: 3,
      oy: isPort > 0.5 ? 0.24 : trIrisY(tau),
      irisIn: trIrisInner(tau),
      irisOut: trIrisOuter(tau),
      width: 1.5,
      focus: 6.0,
      dof: 0.14,
      alpha: trIrisAlpha(tau) * 0.36,
    });

    // 6. Particle wall beads, bokeh discs, and node glow
    gl.useProgram(progDot);
    gl.bindVertexArray(vaoDot);
    gl.uniform1f(uD.uTime, tNow);
    gl.uniform1f(uD.uAspect, aspect);
    gl.uniform1f(uD.uDpr, dpr);
    gl.uniform1f(uD.uDolly, dolly);
    gl.uniform1f(uD.uYaw, yaw);
    gl.uniform1f(uD.uOriginY, isPort > 0.5 ? 0.36 : 0.48);

    const wall1A = smoothstep(1.6, 2.3, introSec) * (1 - smoothstep(7.2, 8.2, tau));
    if (wall1A > 0.01) {
      gl.uniform1f(uD.uMode, 0);
      gl.uniform1f(uD.uWallX, trHeroWallX(tau));
      gl.uniform1f(uD.uAlpha, wall1A * (isPort > 0.5 ? 0.42 : 0.66));
      gl.drawArrays(gl.POINTS, 0, WALL_COUNT);
    }
    const wall2A = trW2Alpha(tau);
    if (wall2A > 0.01) {
      gl.uniform1f(uD.uMode, 0);
      gl.uniform1f(uD.uWallX, trW2X(tau));
      gl.uniform1f(uD.uAlpha, wall2A * 0.65);
      gl.drawArrays(gl.POINTS, 0, WALL_COUNT);
    }
    const bokehA = (reduced ? 1 : smoothstep(0.85, 1.7, introSec)) * (1 - smoothstep(3.3, 4.6, tau));
    if (bokehA > 0.01) {
      gl.uniform1f(uD.uMode, 1);
      gl.uniform1f(uD.uWallX, 0.5);
      gl.uniform1f(uD.uAlpha, bokehA);
      gl.drawArrays(gl.POINTS, 0, BOKEH_COUNT);
    }
    const nodeA = trNodeGlow(tau);
    if (nodeA > 0.01) {
      gl.uniform1f(uD.uMode, 2);
      gl.uniform1f(uD.uWallX, trHeroWallX(tau) + 0.04);
      gl.uniform1f(uD.uAlpha, nodeA);
      gl.drawArrays(gl.POINTS, 0, 1);
    }

    // 7. Two-level separable 9-tap Gaussian bloom (1/4 + 1/8 res)
    gl.disable(gl.BLEND);
    gl.useProgram(progBlur);
    gl.bindVertexArray(vaoEmpty);
    blurPass(rtSharp, rtB1A, 1.6, 0);
    blurPass(rtB1A, rtB1B, 0, 1.6);
    blurPass(rtB1B, rtB2A, 2.2, 0);
    blurPass(rtB2A, rtB2B, 0, 2.2);

    // 8. Final tone-mapped composite
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, viewW, viewH);
    gl.useProgram(progComp);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, rtSharp.tex);
    gl.uniform1i(uCompSharp, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, rtB1B.tex);
    gl.uniform1i(uCompB1, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, rtB2B.tex);
    gl.uniform1i(uCompB2, 2);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function frame(nowMs) {
    if (contextLost) {
      rafId = null;
      return;
    }
    const dt = Math.min((nowMs - lastMs) * 0.001, 0.08);
    lastMs = nowMs;
    if (!reduced) introSec += dt;

    const goal = getScrollS();
    sSm = reduced ? goal : goal + (sSm - goal) * Math.exp(-dt / 0.14);
    const tau = mapStoryTau(sSm);
    const animT = reduced ? 2.4 : nowMs * 0.001;

    updateDOM(tau, sSm, introSec);
    renderFrame(animT, tau);

    if (!reduced) rafId = requestAnimationFrame(frame);
    else rafId = null;
  }

  function startOrRedraw() {
    if (contextLost) {
      const s = getScrollS();
      updateDOM(mapStoryTau(s), s, 3.5, true);
      return;
    }
    if (reduced) {
      frame(performance.now());
    } else if (rafId === null) {
      lastMs = performance.now();
      rafId = requestAnimationFrame(frame);
    }
  }

  window.addEventListener("scroll", () => { if (reduced || contextLost) startOrRedraw(); }, { passive: true });
  reducedMQ.addEventListener("change", (ev) => {
    reduced = ev.matches;
    if (reduced && rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    startOrRedraw();
  });
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    contextLost = true;
    if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
    canvas.style.display = "none";
    startOrRedraw();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    contextLost = false;
    canvas.style.display = "block";
    try {
      rebuildGPU();
      startOrRedraw();
    } catch {
      contextLost = true;
      canvas.style.display = "none";
      startOrRedraw();
    }
  });
  window.addEventListener("pagehide", () => {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
  });
  window.addEventListener("pageshow", () => {
    startOrRedraw();
  });

  startOrRedraw();
  return true;
}

function activateFallback() {
  canvas.style.display = "none";
  nav.classList.add("is-ready");
  const syncFallback = () => {
    const s = getScrollS();
    updateDOM(mapStoryTau(s), s, 3.5, true);
  };
  window.addEventListener("scroll", syncFallback, { passive: true });
  window.addEventListener("resize", syncFallback);
  syncFallback();
}

// Always keep UI, tabs, EN/RU toggle, and scroll sections working even without WebGL2
let webglOK = false;
try {
  webglOK = initWebGL();
} catch {
  webglOK = false;
}
if (!webglOK) activateFallback();

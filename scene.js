// Unified single-stream WebGL2 optical-fibres cinematic scroll story.
// One continuous 420-strand morph: incoming stream -> fault isolation -> QA hourglass -> braided ribbon -> iris -> dashboard.
// Zero overlapping layers, zero floating cone origins, exact reverse on scroll back up.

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

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / Math.max(1e-6, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
const isPortrait = () => window.innerWidth <= 860 || window.innerHeight >= window.innerWidth;

// Unified normalized progress p in [0..1] derived from scroll s in [0..18]
// Beat stops:
//   p = 0.00 : State 0: Incoming ops stream (edge-to-edge) with embedded fault packets
//   p = 0.25 : State 1: Error isolation (quiet clean stream above; fault trace focuses & turns teal)
//   p = 0.56 : State 2: Woven QA hourglass
//   p = 0.74 : State 3: Single satin braided Catmull-Rom ribbon
//   p = 0.87 : State 4: Radial iris opening
//   p = 1.00 : Dashboard flat in front of glowing iris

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

// ---- Jump navigation ----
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

// ---- Scramble text engine (fast wall-clock resolve + intact aria-label) ----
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

// ---- Language switcher (RU default / EN, 100% parity) ----
const ruTitle = document.title;
const enTitle = "Pavel Kotenev · Engineering Cases";
const metaDesc = document.querySelector('meta[name="description"]');
const ruDesc = metaDesc ? metaDesc.content : "";
const enDesc = "Pavel Kotenev: L2 operations, API integrations and AI automation engineer. Interactive WebGL2 scroll case study.";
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

// ---- DOM state synchronized to unified progress p in [0..1] ----
function getScrollS() {
  const maxScroll = Math.max(1, track.offsetHeight - window.innerHeight);
  return clamp(window.scrollY / maxScroll, 0, 1) * 18;
}

function updateDOM(p, introSec, instantScramble = false) {
  progressBar.style.width = (p * 100).toFixed(2) + "%";
  const curIdx = p < 0.16 ? 0 : p < 0.44 ? 1 : p < 0.80 ? 2 : 3;
  navButtons.forEach((b, i) => {
    const active = i === curIdx;
    b.classList.toggle("is-current", active);
    if (active) b.setAttribute("aria-current", "location");
    else b.removeAttribute("aria-current");
  });

  const port = isPortrait();

  // Moment A: Hero (visible at p=0..0.11)
  const heroOut = smoothstep(0.06, 0.14, p);
  const heroIn = reduced || instantScramble ? 1 : smoothstep(0.08, 0.42, introSec);
  const heroOp = heroIn * (1 - heroOut);
  const heroLive = heroOp > 0.25;
  heroBlock.style.opacity = heroOp.toFixed(3);
  heroBlock.style.visibility = heroOp > 0.01 ? "visible" : "hidden";
  heroBlock.style.transform = `translate3d(0, calc(${port ? "0px" : "-52%"} + ${(-heroOut * 40).toFixed(1)}vh), 0)`;
  heroBlock.classList.toggle("is-live", heroLive);
  heroBlock.inert = !heroLive;

  const discEl = document.getElementById("heroActions");
  const discW = reduced || instantScramble ? 1 : smoothstep(0.5, 0.95, introSec);
  discEl.style.clipPath = `inset(0 ${((1 - discW) * 100).toFixed(1)}% 0 0)`;

  // Moment B: Error isolation & resolution (p=0.18..0.37)
  const bIn = smoothstep(0.16, 0.22, p);
  const bOut = smoothstep(0.32, 0.40, p);
  const bOp = bIn * (1 - bOut);
  const bLive = bOp > 0.2;
  secBBlock.style.opacity = bOp.toFixed(3);
  secBBlock.style.visibility = bOp > 0.01 ? "visible" : "hidden";
  secBBlock.style.transform = `translate3d(0, calc(${port ? 0 : -44}% + ${((1 - bIn) * 6 - bOut * 34).toFixed(1)}vh), 0)`;
  secBBlock.classList.toggle("is-live", bLive);
  secBBlock.inert = !bLive;

  // Moment C: Woven QA hourglass (p=0.49..0.64)
  const cIn = smoothstep(0.47, 0.53, p);
  const cOut = smoothstep(0.62, 0.68, p);
  const cOp = cIn * (1 - cOut);
  const cLive = cOp > 0.2;
  secCBlock.style.opacity = cOp.toFixed(3);
  secCBlock.style.visibility = cOp > 0.01 ? "visible" : "hidden";
  secCBlock.style.transform = port
    ? `translate3d(0, ${((1 - cIn) * 4 - cOut * 26).toFixed(1)}vh, 0)`
    : `translate3d(-50%, ${((1 - cIn) * 4 - cOut * 26).toFixed(1)}vh, 0)`;
  secCBlock.classList.toggle("is-live", cLive);
  secCBlock.inert = !cLive;

  // Dashboard rising out of radial iris (p=0.84..0.98)
  const dProg = smoothstep(0.84, 0.98, p);
  const dLive = dProg > 0.45;
  dashWrap.style.opacity = dProg.toFixed(3);
  dashWrap.style.visibility = dProg > 0.01 ? "visible" : "hidden";
  dashWrap.classList.toggle("is-live", dLive);
  dashWrap.inert = !dLive;
  dashCard.style.transform = `translate3d(0, ${((1 - dProg) * 52).toFixed(1)}vh, 0) rotateX(${((1 - dProg) * 44).toFixed(2)}deg)`;

  scrollCue.style.opacity = p < 0.05 ? (heroIn * 0.9).toFixed(2) : "0";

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

// ---- WebGL2 helpers ----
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

const SEGS = 88;
const STRAND_COUNT = 420;
const SPARK_COUNT = 96;

// Single unified GLSL vertex shader:
// EVERY strand smoothly morphs across all 5 states with NO overlaps or floating cut origins.
const UNIFIED_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aQuad; // x = u in [0..1], y = side in [-1..+1]
layout(location = 1) in vec4 aSeed1;
layout(location = 2) in vec4 aSeed2;

uniform float uTime;
uniform float uAspect;
uniform float uDpr;
uniform float uResY;
uniform float uGrow;
uniform float uW01;     // State 0 (stream) -> State 1 (error isolation & resolution)
uniform float uW12;     // State 1 -> State 2 (woven QA hourglass)
uniform float uW23;     // State 2 -> State 3 (satin braided S-curve)
uniform float uW34;     // State 3 -> State 4 (radial iris)
uniform float uPortrait;

out float vSide;
out float vAlpha;
out vec3 vCol;

const float PI = 3.14159265;
const float FOV = 0.52359878;

vec3 rotY(vec3 p, float a) {
  float c = cos(a), s = sin(a);
  return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
}
vec3 rotX(vec3 p, float a) {
  float c = cos(a), s = sin(a);
  return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
}

vec3 evalCatmull(float u) {
  vec3 pts[10];
  pts[0] = vec3(-1.38, -0.52, -0.45);
  pts[1] = vec3(-0.88, -0.26, 0.12);
  pts[2] = vec3(-0.42, 0.34, 0.35);
  pts[3] = vec3(0.06, 0.58, 0.18);
  pts[4] = vec3(0.42, 0.22, -0.18);
  pts[5] = vec3(0.28, -0.24, 0.14);
  pts[6] = vec3(-0.14, -0.28, 0.72);
  pts[7] = vec3(-0.12, 0.18, 1.18);
  pts[8] = vec3(0.38, 0.32, 1.28);
  pts[9] = vec3(1.18, 0.04, 0.92);
  float sc = clamp(u, 0.0, 0.999) * 9.0;
  int i = int(floor(sc));
  float t = fract(sc);
  vec3 p0 = pts[max(i - 1, 0)];
  vec3 p1 = pts[i];
  vec3 p2 = pts[min(i + 1, 9)];
  vec3 p3 = pts[min(i + 2, 9)];
  float t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2.0 * p1) + (-p0 + p2) * t + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2 + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3);
}

// Compute position, alpha multiplier, and color weight for a strand at u in [0..1]
void evalUnified(float u, out vec3 outPos, out float outAlpha, out vec3 outCol, out float outWidthMul) {
  float HH = 6.0 * tan(FOV * 0.5);
  float HW = HH * uAspect;
  float r1 = aSeed1.x, r2 = aSeed1.y, r3 = aSeed1.z, r4 = aSeed1.w;
  float s1 = aSeed2.x, s2 = aSeed2.y, s3 = aSeed2.z, s4 = aSeed2.w;

  // Ordered ring angle for geometric states (hourglass / tube / iris)
  float ph = (floor(r1 * 72.0) / 72.0) * 6.283185;
  float isFault = step(0.84, r4); // ~16% strands highlight as anomaly inside the stream

  // Intro reveal flows cleanly right -> left across screen
  float spanX = HW * 1.48; // extends well PAST both screen edges so zero floating endpoints ever show!
  float xEdge = mix(spanX, -spanX, u);

  // ---- STATE 0: Edge-to-edge optical data stream ----
  float wave0 = sin(u * 5.2 + r2 * 6.2831 - uTime * (0.95 + s4 * 0.55)) * 0.14;
  float band0 = (r1 - 0.5) * (uPortrait > 0.5 ? 0.58 : 1.05);
  // On desktop shift stream cleanly right/up away from left text; on portrait frame in upper 58%
  float s0YCenter = uPortrait > 0.5 ? HH * 0.34 : HH * 0.05;
  float s0Spread = mix(0.45, 1.35, u); // tightens gently on right, breathes smoothly leftward
  vec3 p0 = vec3(xEdge, s0YCenter + band0 * s0Spread + wave0, (s1 - 0.5) * 1.0);

  // ---- STATE 1: Diagnostic lens isolates fault packets cleanly, then outputs calm resolved teal stream ----
  // Focus node sits in upper center on mobile and right-center on desktop (clear of left text!)
  float lensX = uPortrait > 0.5 ? 0.0 : HW * 0.24;
  float lensY = uPortrait > 0.5 ? HH * 0.28 : HH * 0.02;
  float cleanY = uPortrait > 0.5 ? HH * 0.56 : HH * 0.34;
  // Normal 84% strands glide calmly along the upper clean lane; 16% fault strands dip to the lens node & resolve!
  float dip = exp(-pow((xEdge - lensX) / (HW * 0.42), 2.0));
  float normalY = cleanY + (r1 - 0.5) * 0.34 + sin(u * 4.5 + r2 * 6.2831 - uTime * 1.1) * 0.055;
  float faultInY = mix(cleanY + (r2 - 0.5) * 0.28, lensY + (r3 - 0.5) * 0.045, dip);
  // Smoothly resolve after passing the lens (xEdge < lensX -> crisp straight teal output ribbon!)
  float afterLens = smoothstep(lensX + HW * 0.06, lensX - HW * 0.14, xEdge);
  float resolvedY = mix(lensY + (r3 - 0.5) * 0.045, lensY - 0.02 + (r1 - 0.5) * 0.18, smoothstep(lensX, -spanX * 0.9, xEdge));
  float faultY = mix(faultInY, resolvedY, afterLens);
  vec3 p1 = vec3(xEdge, mix(normalY, faultY, isFault), (s1 - 0.5) * 0.55);

  // ---- STATE 2: Single crisp ruled woven hourglass (72 evenly ordered angles) ----
  float hgR = uPortrait > 0.5 ? 0.72 : 0.96;
  float hgH = uPortrait > 0.5 ? 0.92 : 1.05;
  float hgLift = uPortrait > 0.5 ? HH * 0.22 : HH * 0.16;
  vec3 endA = vec3(cos(ph) * hgR, -hgH * 0.85, sin(ph) * hgR);
  vec3 endB = vec3(cos(ph + 2.55) * hgR, hgH * 0.85, sin(ph + 2.55) * hgR);
  vec3 p2 = mix(endA, endB, u);
  p2 = rotY(p2, uTime * 0.22);
  p2 = rotX(p2, 0.20);
  p2.y += hgLift;

  // ---- STATE 3: Single satin braided Catmull-Rom S-curve filament ----
  vec3 c0 = evalCatmull(u);
  vec3 tanVec = u > 0.98
    ? c0 - evalCatmull(max(0.0, u - 0.015))
    : evalCatmull(min(1.0, u + 0.015)) - c0;
  vec3 tanV = normalize(tanVec + vec3(1e-5, 0.0, 0.0));
  vec3 refUp = abs(tanV.z) > 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
  vec3 right = normalize(cross(tanV, refUp));
  vec3 nrm = normalize(cross(right, tanV));
  float tr = 0.09 + 0.024 * r4;
  vec3 p3 = (c0 + (right * cos(ph) + nrm * sin(ph)) * tr) * (uPortrait > 0.5 ? 0.88 : 1.28);
  p3 = rotX(p3, 0.34);
  p3.y += uPortrait > 0.5 ? HH * 0.16 : 0.04;

  // ---- STATE 4: Radial glowing iris framing dashboard top edge ----
  float iAng = r1 * 6.283185 + uTime * 0.045;
  float rIn = 0.36 * (0.9 + 0.16 * r2);
  float rOut = 1.06 * (0.86 + 0.22 * r3);
  float iRad = mix(rIn, rOut, u) * min(HW, HH) * 2.15 * (uPortrait > 0.5 ? 0.82 : 1.0);
  float irisY = uPortrait > 0.5 ? HH * 0.54 : HH * 0.34;
  vec3 p4 = vec3(cos(iAng) * iRad, irisY + sin(iAng) * iRad * 0.88, -0.35 - u * 0.45);

  // Clean sequential morph chain (ONLY one continuous geometry ever exists!)
  vec3 pos = mix(p0, p1, uW01);
  pos = mix(pos, p2, uW12);
  pos = mix(pos, p3, uW23);
  pos = mix(pos, p4, uW34);
  outPos = pos;

  // Palette (linear squared):
  // Clean stream: sapphire -> ice electric blue -> teal
  vec3 deep = vec3(0.010, 0.068, 0.26);
  vec3 blue = vec3(0.16, 0.45, 1.0);
  vec3 teal = vec3(0.036, 0.76, 0.60);
  vec3 coreIce = vec3(0.76, 0.89, 1.0);
  vec3 cleanCol = mix(coreIce, mix(mix(blue, teal, smoothstep(0.45, 0.90, s3)), deep, 0.28 * u), 0.75);

  // Fault packet highlight (warm coral-amber -> resolves cleanly into bright teal after focal lens!)
  vec3 faultCol = vec3(1.0, 0.18, 0.14);
  vec3 warnCol = vec3(1.0, 0.52, 0.14);
  vec3 anomBefore = mix(faultCol, warnCol, smoothstep(0.15, 0.85, s2));
  float anomOn = isFault * (1.0 - uW12) * mix(0.42, 1.0, uW01);
  // In State 0 packets twinkle subtly travelling right -> left; in State 1 error lights up BEFORE lens and resolves to teal AFTER lens!
  float pulse0 = mix(0.35, 1.0, smoothstep(0.4, 0.9, sin(u * 14.0 - uTime * 2.2 + r2 * 6.2831)));
  float showFault = mix(pulse0, 1.0 - afterLens, uW01);
  vec3 s01Col = mix(cleanCol, anomBefore, anomOn * showFault);
  // Resolved trace right after lens glows bright teal
  s01Col = mix(s01Col, teal * 1.15 + coreIce * 0.25, isFault * uW01 * (1.0 - uW12) * afterLens);

  // Satin cylindrical shading on State 3 braided ribbon
  float rim = pow(abs(cos(ph)), 2.2);
  float tubeShade = mix(1.0, mix(0.16, 1.35, rim), uW23 * (1.0 - uW34));

  // Iris brightness taper
  float irisShade = mix(1.0, mix(1.22, 0.55, u), uW34);

  // Keep clean lane quiet in State 1 so the isolated fault -> teal resolution reads instantly!
  float state1Focus = mix(1.0, mix(0.18, 1.08, isFault), uW01 * (1.0 - uW12));

  // Intro right-to-left growth
  float introMask = 1.0 - smoothstep(uGrow - 0.08, uGrow + 0.02, u);
  float tipFade = smoothstep(0.0, 0.04, u) * (1.0 - smoothstep(0.95, 1.0, u));
  // Only apply edge fade on geometric states (2,3,4), keep stream (0,1) edge-to-edge full strength!
  float endFade = mix(1.0, tipFade, clamp(uW12, 0.0, 1.0));

  outAlpha = introMask * endFade * state1Focus * tubeShade * irisShade * (0.38 + 0.58 * r3);
  // Base brightness balanced across all 5 states so zero frame blows out to solid white
  float stateGain = mix(0.32, 0.42, uW01 * (1.0 - uW12));
  stateGain = mix(stateGain, 0.24, uW12 * (1.0 - uW23));
  stateGain = mix(stateGain, 0.26, uW23 * (1.0 - uW34));
  stateGain = mix(stateGain, 0.30, uW34);
  outAlpha *= stateGain;

  outCol = mix(s01Col, cleanCol, uW12);
  outWidthMul = mix(1.0, 1.45, isFault * uW01 * (1.0 - uW12));
}

vec4 projectCam(vec3 p) {
  float z = 6.0 - p.z;
  float w = max(0.35, z);
  float f = 1.0 / tan(FOV * 0.5);
  return vec4((p.x * f / uAspect) / w, (p.y * f) / w, w, 1.0);
}

void main() {
  float u = aQuad.x;
  float side = aQuad.y;

  vec3 p0, pP, pN, col;
  float a0, aTmp, wMul, wTmp;
  vec3 cTmp;
  evalUnified(u, p0, a0, col, wMul);
  evalUnified(max(0.0, u - 0.012), pP, aTmp, cTmp, wTmp);
  evalUnified(min(1.0, u + 0.012), pN, aTmp, cTmp, wTmp);

  vec4 c0 = projectCam(p0);
  vec4 cP = projectCam(pP);
  vec4 cN = projectCam(pN);

  vec2 dir = cN.xy - cP.xy;
  dir.x *= uAspect;
  dir /= max(length(dir), 1e-4);
  vec2 nrm = vec2(-dir.y, dir.x);
  nrm.x /= uAspect;

  float px = clamp(1.55 * uDpr * wMul * (6.0 / c0.z) * (0.6 + 0.72 * aSeed2.y), 0.9, 14.0);
  vec2 off = nrm * side * (px / uResY) * 1.55;
  gl_Position = vec4(c0.xy + off, 0.0, 1.0);

  vSide = side;
  vAlpha = a0;
  vCol = col;
}
`;

const UNIFIED_FS = `#version 300 es
precision highp float;
in float vSide;
in float vAlpha;
in vec3 vCol;
out vec4 fragColor;
void main() {
  float x = vSide;
  float body = exp(-x * x * 2.7);
  float core = exp(-x * x * 16.0);
  float energy = (body * 0.56 + core * 0.95) * vAlpha;
  fragColor = vec4(vCol * energy, 1.0);
}
`;

// Crisp optical sparks + single diagnostic focal lens ring (NO fat blurry green clouds!)
const SPARK_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aSeed;
uniform float uTime;
uniform float uAspect;
uniform float uDpr;
uniform float uAlpha;
uniform float uMode; // 0 = tiny drifting sparks in State 0, 1 = crisp diagnostic lens node in State 1
uniform float uPortrait;
out float vAlpha;
out vec3 vCol;
out float vRing;

const float FOV = 0.52359878;
void main() {
  float HH = 6.0 * tan(FOV * 0.5);
  float HW = HH * uAspect;
  vec3 p;
  float sz;
  vRing = 0.0;

  if (uMode < 0.5) {
    float x = (fract(aSeed.x - uTime * (0.04 + aSeed.w * 0.04)) - 0.5) * 2.2 * HW;
    float y = (aSeed.y - 0.5) * HH * (uPortrait > 0.5 ? 0.65 : 1.2) + (uPortrait > 0.5 ? HH * 0.34 : 0.04);
    p = vec3(x, y, (aSeed.z - 0.5) * 1.4);
    sz = (2.2 + aSeed.z * 4.2) * uDpr;
    vAlpha = uAlpha * (0.35 + 0.55 * aSeed.w);
    vCol = aSeed.w > 0.84 ? vec3(1.0, 0.38, 0.25) : mix(vec3(0.22, 0.52, 1.0), vec3(0.05, 0.78, 0.62), aSeed.y);
  } else {
    float lensX = uPortrait > 0.5 ? 0.0 : HW * 0.24;
    float lensY = uPortrait > 0.5 ? HH * 0.28 : HH * 0.02;
    p = vec3(lensX, lensY, 0.0);
    sz = 84.0 * uDpr;
    vAlpha = uAlpha * 0.9;
    vCol = vec3(0.32, 0.86, 0.82);
    vRing = 1.0;
  }

  float w = max(0.35, 6.0 - p.z);
  float f = 1.0 / tan(FOV * 0.5);
  gl_Position = vec4((p.x * f / uAspect) / w, (p.y * f) / w, 0.0, 1.0);
  gl_PointSize = clamp(sz * (6.0 / w), 1.5, 140.0);
}
`;

const SPARK_FS = `#version 300 es
precision highp float;
in float vAlpha;
in vec3 vCol;
in float vRing;
out vec4 fragColor;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float d = length(q);
  if (d > 1.0) discard;
  float g;
  if (vRing > 0.5) {
    // Crisp glowing aperture ring + bright pinprick core (reads as a real optical lens, not a cloud!)
    float core = exp(-d * d * 28.0);
    float ring = exp(-pow((d - 0.56) * 14.0, 2.0)) * 0.65;
    float halo = exp(-d * d * 4.5) * 0.22;
    g = core + ring + halo;
  } else {
    g = exp(-d * d * 7.5);
  }
  fragColor = vec4(vCol * g * vAlpha, 1.0);
}
`;

// Fullscreen triangle + 2-level separable 9-tap Gaussian bloom + exact #07090C composite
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
  vec3 hdr = texture(uSharp, vUv).rgb + texture(uBlur1, vUv).rgb * 0.22 + texture(uBlur2, vUv).rgb * 0.26;
  vec3 mapped = 1.0 - exp(-hdr * 0.88);
  vec3 stage = vec3(0.0006, 0.0011, 0.0020);
  vec3 col = pow(clamp(stage + mapped, 0.0, 1.0), vec3(1.0 / 2.2));
  fragColor = vec4(col, 1.0);
}
`;

const trIntroGrow = (x) => smoothstep(0.05, 1.35, x);

function initWebGL() {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
  if (!gl) return false;

  let hasFloat, internalFmt, texType;
  let progStrand, progSpark, progBlur, progComp;
  let vaoStrand, vaoSpark, vaoEmpty;
  let rtSharp, rtB1A, rtB1B, rtB2A, rtB2B;
  let uS = {}, uK = {}, uBlurTex, uBlurDir, uCompSharp, uCompB1, uCompB2;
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

    progStrand = makeProgram(gl, UNIFIED_VS, UNIFIED_FS);
    progSpark = makeProgram(gl, SPARK_VS, SPARK_FS);
    progBlur = makeProgram(gl, QUAD_VS, BLUR_FS);
    progComp = makeProgram(gl, QUAD_VS, COMP_FS);

    const verts = new Float32Array((SEGS + 1) * 2 * 2);
    for (let i = 0; i <= SEGS; i++) {
      const u = i / SEGS;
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

    const s1 = makeSeedBuffer(STRAND_COUNT, 1.0);
    const s2 = makeSeedBuffer(STRAND_COUNT, 200.0);
    gl.bindBuffer(gl.ARRAY_BUFFER, s1);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, s2);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(2, 1);

    vaoSpark = gl.createVertexArray();
    gl.bindVertexArray(vaoSpark);
    const sp = makeSeedBuffer(SPARK_COUNT, 500.0);
    gl.bindBuffer(gl.ARRAY_BUFFER, sp);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);

    vaoEmpty = gl.createVertexArray();

    uS = {};
    ["uTime","uAspect","uDpr","uResY","uGrow","uW01","uW12","uW23","uW34","uPortrait"].forEach((k) => {
      uS[k] = gl.getUniformLocation(progStrand, k);
    });
    uK = {};
    ["uTime","uAspect","uDpr","uAlpha","uMode","uPortrait"].forEach((k) => {
      uK[k] = gl.getUniformLocation(progSpark, k);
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
  let introSec = reduced ? 2.5 : 0;

  nav.classList.add("is-ready");

  function renderFrame(tNow, p) {
    const aspect = viewW / viewH;
    const port = isPortrait() ? 1.0 : 0.0;
    const grow = reduced ? 1.15 : lerp(0.18, 1.15, trIntroGrow(introSec));

    // Strictly monotonic non-overlapping morph weights
    const w01 = smoothstep(0.08, 0.24, p);
    const w12 = smoothstep(0.35, 0.51, p);
    const w23 = smoothstep(0.61, 0.74, p);
    const w34 = smoothstep(0.79, 0.90, p);

    gl.bindFramebuffer(gl.FRAMEBUFFER, rtSharp.fbo);
    gl.viewport(0, 0, rtSharp.w, rtSharp.h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    // SINGLE unified 420-strand morph call!
    gl.useProgram(progStrand);
    gl.bindVertexArray(vaoStrand);
    gl.uniform1f(uS.uTime, tNow);
    gl.uniform1f(uS.uAspect, aspect);
    gl.uniform1f(uS.uDpr, dpr);
    gl.uniform1f(uS.uResY, viewH);
    gl.uniform1f(uS.uGrow, grow);
    gl.uniform1f(uS.uW01, w01);
    gl.uniform1f(uS.uW12, w12);
    gl.uniform1f(uS.uW23, w23);
    gl.uniform1f(uS.uW34, w34);
    gl.uniform1f(uS.uPortrait, port);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEGS + 1) * 2, STRAND_COUNT);

    // Crisp subtle sparks (State 0) & single diagnostic aperture lens (State 1)
    gl.useProgram(progSpark);
    gl.bindVertexArray(vaoSpark);
    gl.uniform1f(uK.uTime, tNow);
    gl.uniform1f(uK.uAspect, aspect);
    gl.uniform1f(uK.uDpr, dpr);
    gl.uniform1f(uK.uPortrait, port);

    const sparkA = (1.0 - w12) * 0.75;
    if (sparkA > 0.01) {
      gl.uniform1f(uK.uMode, 0);
      gl.uniform1f(uK.uAlpha, sparkA);
      gl.drawArrays(gl.POINTS, 0, SPARK_COUNT);
    }
    const lensA = w01 * (1.0 - w12);
    if (lensA > 0.01) {
      gl.uniform1f(uK.uMode, 1);
      gl.uniform1f(uK.uAlpha, lensA);
      gl.drawArrays(gl.POINTS, 0, 1);
    }

    // 2-level separable 9-tap Gaussian bloom
    gl.disable(gl.BLEND);
    gl.useProgram(progBlur);
    gl.bindVertexArray(vaoEmpty);
    blurPass(rtSharp, rtB1A, 1.5, 0);
    blurPass(rtB1A, rtB1B, 0, 1.5);
    blurPass(rtB1B, rtB2A, 2.0, 0);
    blurPass(rtB2A, rtB2B, 0, 2.0);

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
    const p = clamp(sSm / 18, 0, 1);
    const animT = reduced ? 2.4 : nowMs * 0.001;

    updateDOM(p, introSec, false);
    renderFrame(animT, p);

    if (!reduced) rafId = requestAnimationFrame(frame);
    else rafId = null;
  }

  function startOrRedraw() {
    if (contextLost) {
      updateDOM(clamp(getScrollS() / 18, 0, 1), 2.5, true);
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
    updateDOM(clamp(getScrollS() / 18, 0, 1), 2.5, true);
  };
  window.addEventListener("scroll", syncFallback, { passive: true });
  window.addEventListener("resize", syncFallback);
  syncFallback();
}

let webglOK = false;
try {
  webglOK = initWebGL();
} catch {
  webglOK = false;
}
if (!webglOK) activateFallback();

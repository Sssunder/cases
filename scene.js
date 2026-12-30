// Scroll-driven Three.js WebGL 3D studio scene for Pavel Kotenev cases landing.
// UI controls run independently so language toggle and navigation work even if WebGL or CDN fails.

const root = document.documentElement;
const canvas = document.getElementById("bg3d");
const sections = [...document.querySelectorAll("main > section")];
const railLinks = [...document.querySelectorAll(".rail a")];
const counter = document.getElementById("counter");
const langBtn = document.getElementById("langToggle");
const reducedMQ = matchMedia("(prefers-reduced-motion: reduce)");
let reduced = reducedMQ.matches;
const isMobile = () => window.innerWidth <= 820;
const isLandscapeMobile = () => window.innerWidth <= 820 && window.innerHeight < window.innerWidth;

// ---- Language switcher (RU default / EN) ----
const ruTitle = document.title;
const enTitle = "Pavel Kotenev · Engineering Cases";
const ruNodes = [...document.querySelectorAll("[data-en]")].map((el) => ({
  el,
  ru: el.textContent,
  en: el.getAttribute("data-en"),
}));
const titleNodes = [...document.querySelectorAll("[data-en-title]")].map((el) => ({
  el,
  ru: el.getAttribute("title") || "",
  en: el.getAttribute("data-en-title") || "",
}));
const ariaNodes = [...document.querySelectorAll("[data-en-aria-label]")].map((el) => ({
  el,
  ru: el.getAttribute("aria-label") || "",
  en: el.getAttribute("data-en-aria-label") || "",
}));

// ---- Scroll & chapter tracking ----
let activeIdx = 0;
let scrollNorm = 0;
let smoothScroll = 0;
let renderOnDemand = null;
const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

function updateScroll() {
  const maxY = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  scrollNorm = Math.max(0, Math.min(1, window.scrollY / maxY));
  root.style.setProperty("--progress", scrollNorm.toFixed(4));

  const mid = window.innerHeight * 0.45;
  let best = 0;
  let bestDist = Infinity;
  sections.forEach((sec, i) => {
    const r = sec.getBoundingClientRect();
    const d = Math.abs(r.top + r.height * 0.5 - mid);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  });
  if (best !== activeIdx || !sections[best].classList.contains("is-active")) {
    activeIdx = best;
    root.dataset.chapter = String(best);
    counter.textContent = String(best + 1).padStart(2, "0") + " / " + String(sections.length).padStart(2, "0");
    sections.forEach((sec, i) => sec.classList.toggle("is-active", i === best));
    railLinks.forEach((lnk, i) => {
      if (i === best) lnk.setAttribute("aria-current", "location");
      else lnk.removeAttribute("aria-current");
    });
  }
  if (reduced && renderOnDemand) renderOnDemand();
}

let lang = "ru";
langBtn.addEventListener("click", () => {
  lang = lang === "ru" ? "en" : "ru";
  root.lang = lang;
  document.title = lang === "ru" ? ruTitle : enTitle;
  langBtn.textContent = lang === "ru" ? "EN" : "RU";
  ruNodes.forEach(({ el, ru, en }) => {
    el.textContent = lang === "ru" ? ru : en;
  });
  titleNodes.forEach(({ el, ru, en }) => {
    el.setAttribute("title", lang === "ru" ? ru : en);
  });
  ariaNodes.forEach(({ el, ru, en }) => {
    el.setAttribute("aria-label", lang === "ru" ? ru : en);
  });
  updateScroll();
});

window.addEventListener("scroll", updateScroll, { passive: true });
window.addEventListener("pointermove", (e) => {
  if (reduced) return;
  pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.ty = -(e.clientY / window.innerHeight) * 2 + 1;
}, { passive: true });
updateScroll();
smoothScroll = scrollNorm;

// ---- Dynamic Three.js WebGL Studio Scene (graceful fallback if blocked) ----
async function init3D() {
  let THREE;
  try {
    THREE = await import("three");
  } catch {
    canvas.style.display = "none";
    return;
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch {
    canvas.style.display = "none";
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile() ? 1.6 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);

  // Even, aspect-independent studio lighting (directional rims avoid point-light left/right imbalance)
  scene.add(new THREE.HemisphereLight(0xb8d4ff, 0x162230, 1.35));
  const keyLight = new THREE.DirectionalLight(0xeef5ff, 2.0);
  keyLight.position.set(4, 6, 7);
  scene.add(keyLight);
  const rimBlue = new THREE.DirectionalLight(0x69abff, 1.6);
  rimBlue.position.set(-6, 3, 2);
  scene.add(rimBlue);
  const rimTeal = new THREE.DirectionalLight(0x38d9c0, 1.1);
  rimTeal.position.set(5, -4, 3);
  scene.add(rimTeal);

  // Shared materials tuned for clean shading without external env maps
  const obsidianMat = new THREE.MeshPhysicalMaterial({
    color: 0x243347,
    metalness: 0.58,
    roughness: 0.34,
    clearcoat: 0.85,
    clearcoatRoughness: 0.2,
  });
  const steelMat = new THREE.MeshPhysicalMaterial({
    color: 0xa6bcd4,
    metalness: 0.65,
    roughness: 0.30,
    clearcoat: 0.5,
  });
  const blueMetalMat = new THREE.MeshPhysicalMaterial({
    color: 0x7fb3ff,
    emissive: 0x265cb8,
    emissiveIntensity: 0.52,
    metalness: 0.58,
    roughness: 0.28,
  });
  const tealMetalMat = new THREE.MeshPhysicalMaterial({
    color: 0x45e6cc,
    emissive: 0x148a78,
    emissiveIntensity: 0.48,
    metalness: 0.52,
    roughness: 0.28,
  });
  const blueWire = new THREE.MeshBasicMaterial({
    color: 0x7fb3ff,
    wireframe: true,
    transparent: true,
    opacity: 0.36,
  });
  const tealWire = new THREE.MeshBasicMaterial({
    color: 0x38d9c0,
    wireframe: true,
    transparent: true,
    opacity: 0.44,
  });
  const glassSlabMat = new THREE.MeshPhysicalMaterial({
    color: 0x1b2d44,
    metalness: 0.32,
    roughness: 0.16,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
    clearcoat: 0.9,
  });

  // Master rig shifts smoothly opposite the active card
  const rig = new THREE.Group();
  scene.add(rig);

  // Subtle deep starfield / telemetry dust
  const starGeo = new THREE.BufferGeometry();
  const starCount = isMobile() ? 220 : 380;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * 30;
    starPos[i * 3 + 1] = (Math.random() - 0.5) * 20;
    starPos[i * 3 + 2] = -2 - Math.random() * 14;
  }
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xaec8e8, size: 0.045, transparent: true, opacity: 0.52 })
  );
  scene.add(stars);

  // Chapter 0: Hero obsidian icosahedron + dual shaded gyro orbital rings
  const heroGroup = new THREE.Group();
  const coreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1.32, 1), obsidianMat);
  const coreCage = new THREE.Mesh(new THREE.IcosahedronGeometry(1.36, 1), blueWire);
  const gyroA = new THREE.Mesh(new THREE.TorusGeometry(1.98, 0.03, 16, 120), steelMat);
  gyroA.rotation.x = Math.PI * 0.38;
  const gyroB = new THREE.Mesh(new THREE.TorusGeometry(2.26, 0.022, 14, 120), blueMetalMat);
  gyroB.rotation.set(Math.PI * 0.22, Math.PI * 0.35, 0);
  heroGroup.add(coreMesh, coreCage, gyroA, gyroB);
  rig.add(heroGroup);

  // Chapter 1: Layered FTS5 index slabs fanning vertically
  const indexGroup = new THREE.Group();
  const slabs = [];
  for (let i = 0; i < 6; i++) {
    const slab = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.75 - i * 0.14, 0.16, 1.8 - i * 0.1), glassSlabMat);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(2.77 - i * 0.14, 0.18, 1.82 - i * 0.1), i % 2 === 0 ? blueWire : tealWire);
    slab.add(body, edge);
    slab.position.y = (i - 2.5) * 0.5;
    slab.rotation.y = i * 0.09;
    indexGroup.add(slab);
    slabs.push(slab);
  }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.55, 16), tealMetalMat);
  indexGroup.add(beam);
  rig.add(indexGroup);

  // Chapter 2: Resilient network relay nodes + live-attached links
  const netGroup = new THREE.Group();
  const hub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.76, 0), obsidianMat);
  const hubCage = new THREE.Mesh(new THREE.DodecahedronGeometry(0.8, 0), tealWire);
  const hubRing = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.038, 16, 72), tealMetalMat);
  netGroup.add(hub, hubCage, hubRing);
  const satNodes = [];
  const lineArray = new Float32Array(8 * 2 * 3);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const r = 1.96;
    const y = Math.sin(angle * 2) * 0.6;
    const n = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), i % 2 === 0 ? steelMat : blueMetalMat);
    n.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    netGroup.add(n);
    satNodes.push({ mesh: n, angle, r, y });
    lineArray[i * 6 + 3] = n.position.x;
    lineArray[i * 6 + 4] = n.position.y;
    lineArray[i * 6 + 5] = n.position.z;
  }
  const linkGeo = new THREE.BufferGeometry();
  const linkAttr = new THREE.BufferAttribute(lineArray, 3);
  linkGeo.setAttribute("position", linkAttr);
  const linkLines = new THREE.LineSegments(linkGeo, new THREE.LineBasicMaterial({ color: 0x7fb3ff, transparent: true, opacity: 0.62 }));
  netGroup.add(linkLines);
  rig.add(netGroup);

  // Chapter 3: Concentric Multi-Agent QA gate rings
  const gateGroup = new THREE.Group();
  const gateRings = [];
  const radii = [0.95, 1.42, 1.88, 2.26];
  radii.forEach((rad, i) => {
    const mat = i % 2 === 0 ? steelMat : (i === 1 ? tealMetalMat : blueMetalMat);
    const g = new THREE.Mesh(new THREE.TorusGeometry(rad, i === 1 ? 0.055 : 0.036, 18, 96), mat);
    gateGroup.add(g);
    gateRings.push(g);
  });
  const gateCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), obsidianMat);
  const gateCoreWire = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), tealWire);
  gateGroup.add(gateCore, gateCoreWire);
  rig.add(gateGroup);

  // Chapter 4: Symmetric stepped video/Whisper equalizer blades
  const mediaGroup = new THREE.Group();
  const blades = [];
  const bladeCount = 15;
  for (let i = 0; i < bladeCount; i++) {
    const x = (i - (bladeCount - 1) / 2) * 0.25;
    const h = 0.72 + Math.sin((i / (bladeCount - 1)) * Math.PI) * 1.82;
    const mat = i % 3 === 0 ? tealMetalMat : (i % 2 === 0 ? steelMat : obsidianMat);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, h, 0.42), mat);
    blade.position.x = x;
    mediaGroup.add(blade);
    blades.push({ mesh: blade, idx: i });
  }
  rig.add(mediaGroup);

  const chapterGroups = [heroGroup, indexGroup, netGroup, gateGroup, mediaGroup];

  function getLayout(idx) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w <= 820) {
      if (h < w) {
        return { camZ: 10.8, lookY: 0.0, x: 0, y: 0.1, sc: idx === 5 ? 0.36 : 0.46 };
      }
      return { camZ: 9.8, lookY: 0.15, x: 0, y: idx === 5 ? 2.38 : 1.98, sc: idx === 5 ? 0.34 : 0.48 };
    }
    if (w < 1180) {
      const tNarrow = (1180 - w) / (1180 - 821);
      const camZ = 8.8 + tNarrow * 1.8;
      const x = idx === 5 ? 0 : (idx % 2 === 0 ? 2.0 : -2.0);
      const sc = idx === 5 ? 0.88 : 0.72;
      return { camZ, lookY: 0, x, y: 0.05, sc };
    }
    if (w < 1360) {
      return { camZ: 8.6, lookY: 0, x: idx === 5 ? 0 : (idx % 2 === 0 ? 2.55 : -2.55), y: idx === 5 ? 0.2 : 0.04, sc: idx === 5 ? 1.0 : 0.86 };
    }
    return { camZ: 8.8, lookY: 0, x: idx === 5 ? 0 : (idx % 2 === 0 ? 2.5 : -2.5), y: idx === 5 ? 0.2 : 0.04, sc: idx === 5 ? 1.06 : 0.90 };
  }

  function applyPose(t, chFloat, snap) {
    const lay = getLayout(activeIdx);
    camera.position.z = lay.camZ;
    if (snap) {
      rig.position.set(lay.x, lay.y, 0);
      rig.scale.setScalar(lay.sc);
      camera.position.x = 0;
      camera.position.y = 0.2;
    } else {
      camera.position.x = pointer.x * 0.38;
      camera.position.y = 0.2 + pointer.y * 0.22;
    }
    camera.lookAt(0, lay.lookY, 0);

    stars.rotation.y = t * 0.012 + (snap ? 0 : pointer.x * 0.04);

    // Strictly disjoint chapter visibility windows (zero overlap at every seam)
    chapterGroups.forEach((grp, idx) => {
      const dist = Math.abs(chFloat - idx);
      let vis = Math.max(0, 1 - dist * 2.15);
      if (idx === 0 && chFloat >= 4.55) {
        vis = Math.max(0, (chFloat - 4.55) / 0.45) * 0.86;
      }
      grp.visible = vis > 0.01;
      if (grp.visible) {
        grp.scale.setScalar(Math.max(0.001, vis));
      }
    });

    const px = snap ? 0 : pointer.x * 0.2;
    const py = snap ? 0 : pointer.y * 0.14;

    if (heroGroup.visible) {
      heroGroup.rotation.y = t * 0.24 + px;
      heroGroup.rotation.x = Math.sin(t * 0.35) * 0.14 + py;
      gyroA.rotation.z = t * 0.3;
      gyroB.rotation.x = -t * 0.24;
    }

    if (indexGroup.visible) {
      indexGroup.rotation.y = t * 0.2 + px;
      indexGroup.rotation.x = 0.26;
      slabs.forEach((sl, i) => {
        sl.position.y = (i - 2.5) * (0.48 + Math.sin(t * 1.1 + i * 0.5) * 0.08);
        sl.rotation.y = t * 0.14 + i * 0.12;
      });
    }

    if (netGroup.visible) {
      netGroup.rotation.y = t * 0.24;
      netGroup.rotation.x = Math.sin(t * 0.4) * 0.18;
      hubRing.rotation.x = t * 0.7;
      hubCage.rotation.y = -t * 0.35;
      satNodes.forEach((sn, i) => {
        sn.mesh.position.y = sn.y + Math.sin(t * 1.6 + i) * 0.16;
        lineArray[i * 6 + 3] = sn.mesh.position.x;
        lineArray[i * 6 + 4] = sn.mesh.position.y;
        lineArray[i * 6 + 5] = sn.mesh.position.z;
      });
      linkAttr.needsUpdate = true;
    }

    if (gateGroup.visible) {
      gateRings.forEach((rg, i) => {
        rg.rotation.x = t * (0.28 + i * 0.12) * (i % 2 === 0 ? 1 : -1);
        rg.rotation.y = t * (0.18 + i * 0.09);
      });
      gateCore.rotation.set(t * 0.6, t * 0.45, 0);
      gateCoreWire.rotation.copy(gateCore.rotation);
    }

    if (mediaGroup.visible) {
      mediaGroup.rotation.y = Math.sin(t * 0.35) * 0.32 + px;
      mediaGroup.rotation.x = 0.18;
      blades.forEach((b) => {
        const wave = 0.52 + Math.abs(Math.sin(t * 2.2 + b.idx * 0.45)) * 0.88;
        b.mesh.scale.y = wave;
      });
    }
  }

  let rafId = null;
  let contextLost = false;
  const clock = new THREE.Clock();
  let elapsed = 0.8;

  renderOnDemand = () => {
    if (contextLost) return;
    smoothScroll = scrollNorm;
    applyPose(elapsed, smoothScroll * (sections.length - 1), true);
    renderer.render(scene, camera);
  };

  function tick() {
    if (reduced || contextLost) {
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(tick);
    const dt = Math.min(clock.getDelta(), 0.08);
    elapsed += dt;

    const kScroll = 1 - Math.exp(-9.0 * dt);
    const kRig = 1 - Math.exp(-7.5 * dt);
    const kPtr = 1 - Math.exp(-6.0 * dt);
    smoothScroll += (scrollNorm - smoothScroll) * kScroll;
    pointer.x += (pointer.tx - pointer.x) * kPtr;
    pointer.y += (pointer.ty - pointer.y) * kPtr;

    const lay = getLayout(activeIdx);
    rig.position.x += (lay.x - rig.position.x) * kRig;
    rig.position.y += (lay.y - rig.position.y) * kRig;
    rig.scale.setScalar(rig.scale.x + (lay.sc - rig.scale.x) * kRig);

    applyPose(elapsed, smoothScroll * (sections.length - 1), false);
    renderer.render(scene, camera);
  }

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w <= 820 ? 1.6 : 2));
    renderer.setSize(w, h, false);
    updateScroll();
    if (reduced && !contextLost) renderOnDemand();
  }
  window.addEventListener("resize", resize);
  resize();

  // Set initial resting pose on frame 0
  const initLay = getLayout(activeIdx);
  rig.position.set(initLay.x, initLay.y, 0);
  rig.scale.setScalar(initLay.sc);

  // React cleanly to live prefers-reduced-motion changes
  reducedMQ.addEventListener("change", (ev) => {
    reduced = ev.matches;
    if (reduced) {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = null;
      renderOnDemand();
    } else if (!contextLost && rafId === null) {
      clock.getDelta();
      tick();
    }
  });

  // Handle GPU context loss/restore gracefully
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    contextLost = true;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    canvas.style.display = "none";
  });
  canvas.addEventListener("webglcontextrestored", () => {
    contextLost = false;
    canvas.style.display = "block";
    if (reduced) renderOnDemand();
    else if (rafId === null) {
      clock.getDelta();
      tick();
    }
  });

  window.addEventListener("pagehide", () => {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
    scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    renderer.dispose();
  });

  if (reduced) {
    renderOnDemand();
  } else {
    clock.getDelta();
    tick();
  }
}

init3D().catch(() => {
  canvas.style.display = "none";
});

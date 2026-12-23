import * as THREE from 'three';
import { EffectComposer } from '../vendor/EffectComposer.js';
import { RenderPass } from '../vendor/RenderPass.js';
import { UnrealBloomPass } from '../vendor/UnrealBloomPass.js';
import { OutputPass } from '../vendor/OutputPass.js';
import { U, clip, solar, skyAt, makeSky } from './kit.js';
import { build as fast } from './fast.js';
import { buildGallery, buildBoutiques } from './cotonou.js';
import { build as riad } from './riad.js';
import { buildOuidah, buildTree, buildBoard, buildRooms, MATERIALS } from './places.js';

const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches, Q = new URLSearchParams(location.search);

let R; try { R = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: false, powerPreference: 'high-performance' }); } catch (e) { document.documentElement.classList.add('nogl'); }
queueMicrotask(() => { ui(); if (R) start(); });

function start() {
  R.toneMapping = THREE.NeutralToneMapping; R.localClippingEnabled = true; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
  const low = touch || Q.has('low'); let dpr = Math.min(devicePixelRatio || 1, low ? 1.5 : 1.75);
  const cam = new THREE.PerspectiveCamera(45, 1, .1, 6000), sky = makeSky(), envSky = makeSky(), envScene = new THREE.Scene(); envSky.material.uniforms.env.value = 1; envSky.material.depthTest = false; envScene.add(envSky);
  const sun = new THREE.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 2048 : 4096); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06;
  const pm = new THREE.PMREMGenerator(R); let envRT = null, envKey = '';
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: low ? 2 : 4 }), comp = new EffectComposer(R, rt), rp = new RenderPass(new THREE.Scene(), cam), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .3, .7, 1); comp.addPass(rp); comp.addPass(bloom); comp.addPass(new OutputPass());
  let W = 1, H = 1; const size = () => { W = innerWidth; H = $('#gl').clientHeight || innerHeight; R.setPixelRatio(dpr); R.setSize(W, H, false); comp.setPixelRatio(dpr); comp.setSize(W, H); bloom.setSize(W * dpr / 2, H * dpr / 2); dirty = 3; };
  let dirty = 3; addEventListener('resize', size);

  // ---- worlds, built when they come near
  const makers = { fast, gallery: buildGallery, boutiques: buildBoutiques, riad, ouidah: buildOuidah, tree: buildTree, board: buildBoard }, worlds = {};
  const key = (id) => id.replace('fast-hero', 'fast');
  const get = (id) => { const k = key(id); if (!worlds[k]) { const w = worlds[k] = { ready: false }; w.p = (async () => { const o = k.startsWith('rooms') ? buildRooms(k.split(':')[1].split(',')) : await makers[k](); const s = new THREE.Scene(); if (!o.photo) s.add(sky.clone()); s.add(o.root); if (!o.flat) { o.sun = sun.clone(); o.sun.shadow.mapSize.copy(sun.shadow.mapSize); const c = o.sun.shadow.camera, r = { gallery: 88, boutiques: 62, ouidah: 330, riad: 34, tree: 20, fast: 44 }[k] || 50; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 900; s.add(o.sun, o.sun.target); if (k === 'ouidah') o.sun.shadow.normalBias = .4; } if (o.fog) s.fog = new THREE.Fog('#fff', 300, 2300); if (!o.flat) prepass(o.root); o.root.updateMatrixWorld(true); Object.assign(w, o, { scene: s, ready: true }); dirty = 3; })(); w.p.catch((e) => console.error('[world]', k, e)); } return worlds[k]; };
  // depth first: the models are few, large meshes, so this stops hidden walls from being shaded at all
  const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, clippingPlanes: [clip], polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  function prepass(root) { const l = []; root.traverse((m) => { const t = m.material; if (m.isMesh && !m.isInstancedMesh && t?.isMeshStandardMaterial && !t.transparent && !t.alphaMap && t.clippingPlanes) l.push(m); }); l.forEach((m) => { const d = new THREE.Mesh(m.geometry, depthOnly); d.renderOrder = -5; d.raycast = () => {}; m.add(d); }); }
  const stages = $$('.stage').map((el) => ({ el, id: el.dataset.scene, keysName: el.dataset.scene === 'fast-hero' ? 'hero' : 'keys' }));
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { get(e.target.dataset.scene); io.unobserve(e.target); } }), { rootMargin: '140% 0px' }); stages.forEach((s) => io.observe(s.el));

  // ---- camera path
  const A = new THREE.Vector3(), B = new THREE.Vector3(), tmp = new THREE.Vector3();
  function path(w, keys, p) { let i = 0; while (i < keys.length - 2 && p > keys[i + 1].p) i++; const a = keys[i], b = keys[i + 1], z = keys[Math.max(0, i - 1)], c = keys[Math.min(keys.length - 1, i + 2)]; let t = cl((p - a.p) / (b.p - a.p)); t = mix(t, t * t * (3 - 2 * t), .8); const cr = (k, n) => { const m0 = (b[k][n] - z[k][n]) * .25, m1 = (c[k][n] - a[k][n]) * .25, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a[k][n] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * b[k][n] + (t3 - t2) * m1; }; A.set(cr('pos', 0), cr('pos', 1), cr('pos', 2)); B.set(cr('look', 0), cr('look', 1), cr('look', 2)); return mix(a.fov, b.fov, t); }
  function aim(w, fov) { w.root.localToWorld(A); w.root.localToWorld(B); const asp = W / H; let f = fov; if (asp < 1.25) f = 2 * Math.atan(Math.tan(fov * Math.PI / 360) * Math.min(1.75, 1.25 / asp)) * 180 / Math.PI; cam.fov = Math.min(100, f); cam.aspect = asp; cam.position.copy(A); cam.up.set(0, 1, Math.abs(B.x - A.x) + Math.abs(B.z - A.z) < 1 ? -.001 : 0); if (Math.abs(A.x - B.x) < 4 && A.y - B.y > 50 && Math.abs(A.z - B.z) < 26) cam.up.set(0, 0, -1); cam.near = w.fog ? .4 : .08; cam.updateProjectionMatrix(); cam.lookAt(B); }

  // ---- per-stage direction: what the scroll does
  const S = { fill: 40, draw: 1, sky: 1, hour: 12, day: 1, cut: null, night: null, lights: 1, bloom: .25 };
  let intro = reduce || Q.has('p') ? 1 : 0;
  const drive = {
    'fast-hero': (p) => ({ draw: intro, fill: mix(-3, 26, ss(.26, .6, p)), sky: ss(.3, .56, p), hour: p < .66 ? 8.6 : mix(8.6, 18.62, ss(.66, .97, p)), day: 330 }),
    fast: (p) => ({ fill: 60, hour: mix(13.2, 15.4, p), day: 330, air: ss(.08, .2, p) * (1 - ss(.92, 1, p)), cut: p > .37 && p < .93 ? mix(21, -2.74, ss(.40, .58, p) * (1 - ss(.86, .93, p))) : null, flags: p > .5 && p < .88 }),
    gallery: (p) => ({ draw: ss(-.03, .16, p + .02), fill: mix(-1.6, 10, ss(.2, .38, p)) + 40 * ss(.33, .42, p), sky: ss(.24, .42, p), hour: mix(15.2, 17.35, ss(.4, 1, p)), day: 20 }),
    boutiques: (p) => ({ fill: 60, hour: mix(9.6, 11, p), day: 20, ex: ss(.12, .36, p) * (1 - ss(.66, .8, p)), pick: 1 }),
    ouidah: (p) => ({ fill: 60, hour: mix(15.4, 18.72, ss(.3, 1, p)), day: 10, rise: ss(.05, .2, p) }),
    riad: (p) => ({ draw: ss(-.02, .07, p + .01), fill: mix(-1.6, 30, ss(.08, .2, p)), sky: ss(.1, .2, p), hour: mix(18.2, 21.35, ss(.14, .29, p)), day: 130 }),
    tree: (p) => ({ draw: ss(-.03, .08, p + .02), fill: mix(-1.2, 9, ss(.06, .27, p)) + 40 * ss(.24, .3, p), sky: ss(.1, .28, p), hour: mix(16.6, 21.6, ss(.5, .74, p)), day: 170, rope: ss(.28, .48, p), plant: ss(.42, .55, p), halo: p > .74 ? (p < .765 && Math.sin(p * 900) > 0 ? .15 : 1) : 0 }),
    board: () => ({ fill: 60, hour: 23, day: 130 }),
  };
  const labels = $('#labels'), hud = $('#hud'), eye = $('#eye'), sunOut = $('#sun'); const pool = {}; const lab = (id, cls, txt, x, y, on = true) => { let e = pool[id]; if (!e) { e = pool[id] = document.createElement('div'); e.className = cls; labels.append(e); } if (e._t !== txt) { e.textContent = e._t = txt; } e.style.display = on ? '' : 'none'; e._f = frameNo; if (on) e.style.transform = `translate(${x}px,${y}px)`; };
  const proj = (v) => { tmp.copy(v).project(cam); return [(tmp.x + 1) / 2 * W, (1 - tmp.y) / 2 * H, tmp.z < 1]; };
  let frameNo = 0; const ptr = { x: 0, y: 0, sx: 0, sy: 0, cx: -1, cy: -1 }; addEventListener('pointermove', (e) => { ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = e.clientY / innerHeight * 2 - 1; ptr.cx = e.clientX; ptr.cy = e.clientY; }, { passive: true });
  const ray = new THREE.Raycaster();

  function light(w, st) {
    const s = solar(w.place.lat, w.place.lon, w.place.tz, st.day, st.hour), k = skyAt(s.alt); if (w.flat) return s;
    U.night.value = k.night; const n = cl(k.night), dir = s.alt > -1 ? s.dir : V3.set(-.45, .75, -.4).normalize();
    w.sun.color.copy(k.sun); w.sun.intensity = k.power; if (!w._d || w._d.distanceTo(dir) > .004 || dirty) { w._d = dir.clone(); w.sun.position.copy(dir).multiplyScalar(420); w.sun.target.position.set(0, 0, 0); R.shadowMap.needsUpdate = true; }
    for (const m of [w.scene.children[0].material, envSky.material]) { const u = m.uniforms; u.zen.value.copy(k.zen); u.hor.value.copy(k.hor); u.sunC.value.copy(k.sun); u.sun.value.copy(s.dir); }
    w.scene.children[0].material.uniforms.mixp.value = st.sky ?? 1; envSky.material.uniforms.mixp.value = 1;
    const ek = Math.round(s.alt / 1.5) + '|' + Math.round(s.az / 12); if (ek !== envKey || !envRT) { envKey = ek; const o = envRT; envRT = pm.fromScene(envScene, 0, .1, 100); if (o) o.dispose(); }
    w.scene.environment = envRT.texture; w.scene.environmentIntensity = k.env * (w.warm ? mix(1, .7, n) : 1); if (w.scene.fog) w.scene.fog.color.copy(k.hor);
    if (w.lights) w.lights.forEach((l, i) => { l.intensity = l.userData.i * n * (st.lights ?? 1) * (1 + .05 * Math.sin(U.time.value * (3 + i)) + .03 * Math.sin(U.time.value * 11 + i * 2)); });
    bloom.strength = mix(.10, w.warm ? .42 : .30, n) * (st.sky ?? 1); R.toneMappingExposure = w.warm ? mix(1, 1.12, n) : 1; return s;
  }
  const V3 = new THREE.Vector3();
  function setCut(w, at) { if (at == null) { clip.normal.set(0, -1, 0); clip.constant = 1e4; U.cut.value = 0; w._cut = null; return; } const n = V3.set(...w.cutAxis.n); clip.normal.copy(n).applyQuaternion(w.root.quaternion).normalize(); clip.constant = -at * (n.x + n.y + n.z); U.cut.value = 1; if (w._cut !== at) { w._cut = at; R.shadowMap.needsUpdate = true; } }
  function apply(w, id, st, p) {
    U.fill.value = st.fill ?? 60; U.draw.value = st.draw ?? 1; setCut(w, st.cut ?? null); if (w._f !== U.fill.value) { w._f = U.fill.value; }
    if (w.air) w.air.uniforms.on.value = st.air || 0;
    if (w.floors) { const e = st.ex || 0; if (w._e !== e) { w._e = e; w.floors[1].position.y = e * 9; w.roof.position.y = e * 46; w.root.updateMatrixWorld(true); R.shadowMap.needsUpdate = true; } }
    if (id === 'ouidah') { const r = Math.max(.004, st.rise ?? 1); if (w._r !== r) { w._r = r; w.root.children.forEach((c, i) => { if (i && c.position.y < .1 && c.position.y > -.05) c.scale.y = r; }); w.root.updateMatrixWorld(true); R.shadowMap.needsUpdate = true; } }
    if (w.stage) { const g = w.stage; g.ropes.forEach((m) => { const n = m.geometry.attributes.position.count; m.geometry.setDrawRange(0, Math.floor(n * (st.rope ?? 1) / 3) * 3); }); g.plants.forEach((q) => { q.visible = (st.plant ?? 1) > .01; q.scale.setScalar(1); }); const h = st.halo ?? 1; g.halo.emissiveIntensity = h * 4.5; g.led.emissiveIntensity = h * 2.6; g.halos.forEach((l) => { l.intensity = h * l.userData.i; }); if (w._q !== (st.rope ?? 1)) { w._q = st.rope ?? 1; R.shadowMap.needsUpdate = true; } }
  }
  // level flags standing on the section cut
  function flags(w, on) { if (!w.levels) return; const anchor = { fast: [-25.5, -2.74], riad: [6.5, 0], gallery: null }[key(cur?.id || '')]; w.levels.forEach(([n, y], i) => { if (!on || !anchor) return; const q = proj(w.root.localToWorld(B.set(anchor[0], y, anchor[1]))); lab('lv' + i, 'lv', `${y >= 0 ? '+' : ''}${y.toFixed(2)} ${n}`, q[0], q[1], q[2]); }); }
  // boutiques: read a unit by pointing at it
  let hot = null; function pick(w, on) { if (hot) { hot.material.color.set('#e4ded2'); hot.material.emissive.set('#000'); hot = null; } if (!on || !w.units || ptr.cx < 0 || touch && !X.on) return; ray.setFromCamera({ x: ptr.cx / W * 2 - 1, y: 1 - ptr.cy / H * 2 }, cam); const top = (st) => st; const h = ray.intersectObjects(w.units, false).filter((h) => (w._e || 0) > .4 || h.object.userData.floor === 0 || 1)[0]; if (!h) return; hot = h.object; hot.material.color.set('#2c5cff'); hot.material.emissive.set('#0b3bd1'); const u = hot.userData; lab('unit', 'tag', u.floor ? 'First floor, 50 to 58 m²' : `Boutique ${String(u.unit).padStart(2, '0')}, ${u.area ? u.area + ' m²' : 'about 50 m²'}`, ptr.cx + 14, ptr.cy - 34); }

  // ---- explore
  const X = { on: false, mode: 'orbit', yaw: 0, pitch: 0, r: 40, t: new THREE.Vector3(), pos: new THREE.Vector3(), keys: {}, vel: 0, meas: false, pts: [] }; const T = $('#tools'), go = $('#go');
  const rng = (id) => $('#' + id), help = $('.help', T), MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']; const hm = (h) => `${Math.floor(h)}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')}`;
  function mode(m) { const w = worlds[key(cur.id)]; X.mode = m; $$('[data-mode]', T).forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === m)); go.hidden = !(m === 'walk' && touch); if (m === 'orbit') { X.t.set(...w.orbit.t); X.r = w.orbit.r * (W < H ? 1.5 : 1); X.yaw = w.orbit.az; X.pitch = w.orbit.el; help.textContent = touch ? 'Drag to turn, pinch to move closer.' : 'Drag to turn, scroll to move closer.'; } else { X.pos.set(w.walk.p[0], 0, w.walk.p[1]); X.yaw = w.walk.yaw; X.pitch = 0; help.textContent = touch ? 'Drag to look. Hold Walk to move.' : 'Drag to look. W A S D or arrows to walk. Shift to hurry.'; } if (X.meas) help.textContent = 'Click two points. The tape reads true scale.'; }
  function enter(s) { const w = get(s.id); if (!w.ready) return; cur = s; X.on = true; X.pts = []; document.body.classList.add('exploring'); T.hidden = false; const st = drive[s.id](1); rng('hour').value = { riad: 21.3, tree: 21.4, fast: 14.5, 'fast-hero': 17.2, ouidah: 17.2 }[s.id] || st.hour; rng('month').value = Math.floor(st.day / 30.5) % 12; rng('cut').value = 0; rng('fill').value = 1; $('[data-for=cut]', T).hidden = !w.cutAxis; $('[data-for=fill]', T).hidden = !w.cutAxis; $('[data-mode=walk]', T).hidden = !w.walk; $('[data-tool=measure]', T).hidden = !!w.nomeasure; mode(w.walk && s.id !== 'boutiques' && s.id !== 'fast' ? 'walk' : 'orbit'); $('#leave').focus({ preventScroll: true }); }
  function leave() { X.on = false; X.meas = false; document.body.classList.remove('exploring', 'measuring'); $('[data-tool=measure]').setAttribute('aria-pressed', false); T.hidden = true; go.hidden = true; clearTape(); }
  $$('.enter').forEach((b) => b.addEventListener('click', () => enter(stages.find((s) => s.el.contains(b))))); $('#leave').onclick = leave; $$('[data-mode]', T).forEach((b) => b.onclick = () => mode(b.dataset.mode)); $('[data-tool=measure]').onclick = (e) => { X.meas = !X.meas; e.target.setAttribute('aria-pressed', X.meas); document.body.classList.toggle('measuring', X.meas); X.pts = []; clearTape(); help.textContent = 'Click two points. The tape reads true scale.'; if (!X.meas) mode(X.mode); };
  const cv = $('#gl'), P = new Map(); let moved = 0, pinch = 0; cv.addEventListener('pointerdown', (e) => { if (!X.on) return; cv.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; pinch = 0; });
  cv.addEventListener('pointermove', (e) => { const o = P.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; P.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy); if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d); pinch = d; return; } if (X.mode === 'orbit') { X.yaw -= dx * .005; X.pitch = cl(X.pitch + dy * .004, .02, 1.5); } else { X.yaw += dx * .0035; X.pitch = cl(X.pitch + dy * .003, -1.3, 1.45); } });
  const up = (e) => { if (P.delete(e.pointerId) && moved < 6 && X.meas) tape(e); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', (e) => P.delete(e.pointerId));
  const zoom = (k) => { const w = worlds[key(cur.id)]; if (X.mode === 'orbit') X.r = cl(X.r * k, w.orbit.r * .12, w.orbit.max || w.orbit.r * 2.2); }; cv.addEventListener('wheel', (e) => { if (X.on) { e.preventDefault(); X.mode === 'orbit' ? zoom(Math.exp(e.deltaY * .001)) : X.vel = cl(-e.deltaY * .02, -3, 3); } }, { passive: false });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && X.on) leave(); if (X.on && e.target.tagName !== 'INPUT') { X.keys[e.key.toLowerCase()] = 1; if (/^Arrow| /.test(e.key)) e.preventDefault(); } }); addEventListener('keyup', (e) => { X.keys[e.key.toLowerCase()] = 0; }); addEventListener('blur', () => { X.keys = {}; });
  for (const [a, b] of [['pointerdown', 1], ['pointerup', 0], ['pointercancel', 0], ['pointerleave', 0]]) go.addEventListener(a, () => { X.keys.w = b; });
  const tg = new THREE.Group(), tm = new THREE.LineBasicMaterial({ color: '#0b3bd1', depthTest: false }), dm = new THREE.MeshBasicMaterial({ color: '#0b3bd1', depthTest: false }); tg.renderOrder = 20; const clearTape = () => { tg.clear(); tg.removeFromParent(); };
  function tape(e) { const w = worlds[key(cur.id)]; ray.setFromCamera({ x: e.clientX / W * 2 - 1, y: 1 - e.clientY / H * 2 }, cam); const h = ray.intersectObject(w.root, true).filter((h) => h.object.isMesh && h.object.visible && clip.distanceToPoint(h.point) >= 0 && h.object.material.isMeshStandardMaterial)[0]; if (!h) return; if (X.pts.length === 2) { X.pts = []; clearTape(); } X.pts.push(h.point.clone()); w.scene.add(tg); const d = new THREE.Mesh(new THREE.SphereGeometry(Math.max(.02, h.distance * .004), 12, 8), dm); d.position.copy(h.point); d.renderOrder = 21; tg.add(d); if (X.pts.length === 2) { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(X.pts), tm); l.renderOrder = 20; tg.add(l); } }
  function explore(w, dt) {
    const st = { fill: 60, hour: +rng('hour').value, day: +rng('month').value * 30.4 + 15, sky: 1, air: w.air ? 1 : 0, ex: cur.id === 'boutiques' ? +rng('cut').value * 0 : 0 }; const f = +rng('fill').value; if (f < .999 && w.top) { st.fill = mix(-2, w.top + 1, f); st.sky = ss(0, .6, f); } const c = +rng('cut').value; if (c > .002 && w.cutAxis) st.cut = mix(w.cutAxis.from, w.cutAxis.to, c);
    $('[data-for=hour] output').value = hm(st.hour); $('[data-for=month] output').value = MON[+rng('month').value]; $('[data-for=cut] output').value = c > .002 ? Math.abs(st.cut - w.cutAxis.from).toFixed(1) + ' m' : 'off'; $('[data-for=fill] output').value = Math.round(f * 100) + '%';
    if (X.mode === 'orbit') { A.set(X.t.x + Math.sin(X.yaw) * Math.cos(X.pitch) * X.r, X.t.y + Math.sin(X.pitch) * X.r, X.t.z + Math.cos(X.yaw) * Math.cos(X.pitch) * X.r); A.y = Math.max(.6, A.y); B.copy(X.t); aim(w, 46); }
    else { const K = X.keys, sp = (K.shift ? 6.5 : 2.6) * dt; let fw = (K.w || K.arrowup ? 1 : 0) - (K.s || K.arrowdown ? 1 : 0) + X.vel, si = (K.d || K.arrowright ? 1 : 0) - (K.a || K.arrowleft ? 1 : 0); X.vel *= Math.pow(.02, dt); if (Math.abs(X.vel) < .02) X.vel = 0; const nx = X.pos.x + (Math.sin(X.yaw) * fw - Math.cos(X.yaw) * si) * sp, nz = X.pos.z + (Math.cos(X.yaw) * fw + Math.sin(X.yaw) * si) * sp, ok = (x, z) => !w.walk.rects || w.walk.rects.some((r) => x > r[0] && x < r[1] && z > r[2] && z < r[3]); if (ok(nx, X.pos.z)) X.pos.x = nx; if (ok(X.pos.x, nz)) X.pos.z = nz; const g = w.floorAt ? w.floorAt(X.pos.x, X.pos.z) : w.walk.floor(X.pos.x, X.pos.z); X.pos.y += (g - X.pos.y) * Math.min(1, dt * 9); const e = X.pos.y + 1.65; A.set(X.pos.x, e, X.pos.z); B.set(X.pos.x + Math.sin(X.yaw) * Math.cos(X.pitch) * 5, e + Math.sin(X.pitch) * 5, X.pos.z + Math.cos(X.yaw) * Math.cos(X.pitch) * 5); aim(w, 62); }
    return st;
  }

  // ---- photographs in sequence or side by side
  function rooms(w, id, p) { const n = w.rooms.length, side = id.startsWith('rooms3') && W > H * 1.05; w.rooms.forEach((o) => { o.g.visible = false; }); R.setRenderTarget(null); R.autoClear = false; R.setClearColor(side ? '#0d1024' : '#10131f', 1); R.setScissorTest(false); R.setViewport(0, 0, W, H); R.clear(); R.toneMappingExposure = 1;
    if (side) { const gap = 10, cw = (W - gap * (n - 1)) / n; w.rooms.forEach((o, i) => { if (!o.ready) return; const x = i * (cw + gap); const lx = cl((ptr.sx + 1) / 2 * W - x, -cw, cw * 2) / cw * 2 - 1; o.g.visible = true; o.m.uniforms.op.value = 1; R.setViewport(x, 0, cw, H); R.setScissor(x, 0, cw, H); R.setScissorTest(true); w.frame(cam, o, cw / H, ss(0, 1, p) * .8, cl(lx, -1, 1), ptr.sy); R.render(w.scene, cam); o.g.visible = false; }); }
    else { const f = p * n, i = Math.min(n - 1, Math.floor(f)), t = f - i; const one = (o, t, op) => { if (!o || !o.ready) return; o.g.visible = true; o.m.uniforms.op.value = op; w.frame(cam, o, W / H, t, ptr.sx, ptr.sy); R.render(w.scene, cam); o.g.visible = false; }; one(w.rooms[i], t, 1); const x = ss(.86, 1, t); if (x > 0 && i < n - 1) one(w.rooms[i + 1], 0, x); }
    R.setScissorTest(false); R.setViewport(0, 0, W, H); R.autoClear = true; }

  // ---- loop
  let cur = null, last = performance.now(), slow = 0, good = 0; const smooth = new Map(); size();
  function frame(now, force) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; frameNo++; U.time.value += dt; ptr.sx += (ptr.x - ptr.sx) * Math.min(1, dt * 4); ptr.sy += (ptr.y - ptr.sy) * Math.min(1, dt * 4);
    let s = cur; if (!X.on) { let best = 40; s = null; for (const q of stages) { const b = q.el.getBoundingClientRect(), v = Math.min(H, b.bottom) - Math.max(0, b.top); if (v > best) { best = v; s = q; q.p = cl(-b.top / (b.height - H)); } } }
    if (s !== cur) { cur = s; dirty = 3; } audio.scene(cur && cur.id, U.night.value);
    if (!cur) { hud.hidden = true; for (const i in pool) pool[i].style.display = 'none'; return; }
    const w = get(cur.id), ld = $('.loading', cur.el); if (ld) ld.hidden = w.ready; if (!w.ready) { R.setClearColor('#dfe4ec', 1); R.clear(); hud.hidden = true; return; }
    if (intro < 1 && cur.id === 'fast-hero') intro = Math.min(1, intro + dt / 4.2);
    let p = cur.p ?? 0; if (!X.on) { const o = smooth.get(cur) ?? p; p = force || reduce || dirty > 2 ? p : o + (p - o) * Math.min(1, dt * 7); smooth.set(cur, p); }
    if (w.photo) { hud.hidden = true; rooms(w, cur.id, p); sweep(); if (dirty) dirty--; return; }
    if (cur.id === 'board') { board(w, dt); hud.hidden = true; R.toneMappingExposure = 1; bloom.strength = .18; w.scene.environment = null; U.fill.value = 60; setCut(w, null); draw(w); sweep(); if (dirty) dirty--; return; }
    let st; if (X.on) st = explore(w, dt); else { st = drive[cur.id](p); const f = path(w, w[cur.keysName], p); aim(w, f); if (!touch && !reduce) { cam.rotateY(-ptr.sx * .022); cam.rotateX(-ptr.sy * .014); } if (cur.id === 'fast-hero' && W > H) { const o = (1 - ss(.24, .5, p)) * .21; cam.setViewOffset(W, H, -W * o, -H * .02 * o, W, H); } else cam.clearViewOffset(); }
    if (X.on) cam.clearViewOffset(); cam.updateMatrixWorld(); apply(w, cur.id, st, p); const sp = light(w, st); flags(w, X.on ? st.cut != null : st.flags); pick(w, !X.meas && (X.on || st.pick)); if (X.pts.length === 2) { const q = proj(V3.copy(X.pts[0]).add(X.pts[1]).multiplyScalar(.5)); lab('tape', 'tag', X.pts[0].distanceTo(X.pts[1]).toFixed(2) + ' m', q[0] + 10, q[1] - 30, q[2]); }
    draw(w); sweep(); const ey = cam.position.y; hud.hidden = (st.sky ?? 1) < .5; eye.value = `Eye level ${ey >= 0 ? '+' : ''}${ey.toFixed(2)} m`; sunOut.value = `${w.place.name} ${hm(st.hour)}, sun ${sp.alt > 0 ? Math.round(sp.alt) + '° high' : 'below the horizon'}`; if (dirty) dirty--;
    const ms = now - (frame.t || now); frame.t = now; if (ms > 27 && ms < 400) { slow++; good = 0; } else good++; if (good > 90) slow = 0; if (slow > 24 && !force && (rt.samples > 2 || dpr > .8)) { slow = 0; if (rt.samples > 2) { for (const t of [comp.renderTarget1, comp.renderTarget2]) { t.samples = 2; t.dispose(); } rt.samples = 2; } else { dpr = Math.max(.8, dpr * .82); size(); } }
  }
  const notes = $$('.note'); function fadeNotes() { for (const n of notes) { if (!cur || !cur.el.contains(n)) continue; const b = n.getBoundingClientRect(), o = cl(Math.min((b.top - 20) / 90, (H - 60 - b.bottom) / 70), 0, 1); n.style.opacity = o; n.style.visibility = o < .02 ? 'hidden' : ''; } }
  function sweep() { fadeNotes(); for (const i in pool) if (pool[i]._f !== frameNo) pool[i].style.display = 'none'; }
  function draw(w) { rp.scene = w.scene; rp.camera = cam; comp.render(); }
  let zoomed = null; const cap = $('.boardcap output'); function board(w) { const asp = W / H, g = w.layout(asp), D = Math.max((g.h + (asp < .8 ? 2.6 : 1.9)) / 2 / Math.tan(.349), (g.w + .4) / 2 / Math.tan(.349) / asp); cam.fov = 40; cam.aspect = asp; cam.near = .05; cam.clearViewOffset(); const z = zoomed, tx = z ? z.position.x : 0, ty = z ? z.position.y : (asp < .8 ? .62 : .42), tz = z ? 1.9 : D; w._c ||= [0, .3, D]; [tx, ty, tz].forEach((v, i) => { w._c[i] += (v - w._c[i]) * .08; }); if (dirty > 1) w._c = [tx, ty, tz]; cam.position.set(...w._c); cam.up.set(0, 1, 0); cam.rotation.set(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const mx = touch && ptr.cx < 0 ? Math.sin(U.time.value * .6) * .7 : ptr.sx, my = touch && ptr.cx < 0 ? Math.cos(U.time.value * .43) * .6 : ptr.sy; const hh = Math.tan(.349) * w._c[2]; w.lamp.position.set(w._c[0] + mx * hh * asp, w._c[1] - my * hh, z ? .34 : .5); w.lamp.intensity = (z ? 1.6 : 4.4) * (1 + .05 * Math.sin(U.time.value * 9)); let b = null, bd = 9; w.tiles.forEach((t) => { const d = Math.hypot(t.position.x - w.lamp.position.x, t.position.y - w.lamp.position.y); if (d < bd) { bd = d; b = t; } }); w._near = b; cap.value = bd < .75 ? b.userData.name : ''; }
  $('#materials').addEventListener('click', () => { const w = worlds.board; if (w?.ready) zoomed = zoomed ? null : w._near; });
  if (Q.has('test')) { window.__go = async (id, p, hold = 1) => { const s = stages.find((x) => x.el.id === id); await get(s.id).p; await new Promise((r) => setTimeout(r, 400)); const top = s.el.offsetTop + p * (s.el.offsetHeight - H); document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, top); intro = 1; dirty = 3; for (let i = 0; i < hold; i++) { smooth.clear(); frame(performance.now(), true); } }; window.__X = { X, enter: (id) => enter(stages.find((s) => s.el.id === id)), mode, leave, frame: () => frame(performance.now(), true), R, cam, worlds }; get('fast').p.then(() => { window.__ready = 1; }); }
  else R.setAnimationLoop((t) => frame(t));
}

// ---- interface that works without 3D
function ui() {
  addEventListener('scroll', () => document.body.classList.toggle('scrolled', scrollY > innerHeight * .8), { passive: true });
  const m = $('#menu'), b = $('#menuBtn'), tog = (o) => { m.hidden = !o; b.setAttribute('aria-expanded', o); b.textContent = o ? 'Close' : 'Projects'; }; b.onclick = () => tog(m.hidden); m.onclick = (e) => { if (e.target.tagName === 'A') tog(false); }; addEventListener('keydown', (e) => { if (e.key === 'Escape') tog(false); });
  const on = (l) => $$('[data-l]').forEach((e) => e.classList.toggle('on', e.dataset.l === l)); $$('.levels button').forEach((e) => { e.onmouseenter = e.onfocus = e.onclick = () => on(e.dataset.l); }); on('4');
  // drawing viewer: drag, wheel, pinch
  const v = $('#viewer'), im = $('img', v), pan = $('.pan', v), all = $$('.dwg'); let i = 0, z = 1, x = 0, y = 0, fit = 1; const put = () => { im.style.transform = `translate(${x}px,${y}px) scale(${z})`; };
  const show = (n) => { i = (n + all.length) % all.length; const d = all[i]; im.src = d.dataset.full; im.alt = $('p', v).textContent = $('span', d).textContent; im.decode().catch(() => {}).then(() => { fit = z = Math.min(innerWidth * .94 / im.naturalWidth, innerHeight * .84 / im.naturalHeight); x = -im.naturalWidth * z / 2; y = -im.naturalHeight * z / 2; put(); }); };
  all.forEach((d, n) => { d.onclick = () => { v.showModal(); show(n); }; }); $('.close', v).onclick = () => v.close(); $('.next', v).onclick = () => show(i + 1); $('.prev', v).onclick = () => show(i - 1); v.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') show(i + 1); if (e.key === 'ArrowLeft') show(i - 1); });
  const zm = (k, cx, cy) => { const n = cl(z * k, fit * .8, fit * 12), px = cx - innerWidth / 2, py = cy - innerHeight / 2; x = px - (px - x) * n / z; y = py - (py - y) * n / z; z = n; put(); }; pan.addEventListener('wheel', (e) => { e.preventDefault(); zm(Math.exp(-e.deltaY * .0016), e.clientX, e.clientY); }, { passive: false }); pan.ondblclick = (e) => zm(2.4, e.clientX, e.clientY);
  const P = new Map(); let pd = 0; pan.onpointerdown = (e) => { pan.setPointerCapture(e.pointerId); P.set(e.pointerId, e); pd = 0; }; pan.onpointermove = (e) => { const o = P.get(e.pointerId); if (!o) return; if (P.size === 1) { x += e.clientX - o.clientX; y += e.clientY - o.clientY; put(); } P.set(e.pointerId, e); if (P.size === 2) { const [a, c] = [...P.values()], d = Math.hypot(a.clientX - c.clientX, a.clientY - c.clientY); if (pd) zm(d / pd, (a.clientX + c.clientX) / 2, (a.clientY + c.clientY) / 2); pd = d; } }; pan.onpointerup = pan.onpointercancel = (e) => P.delete(e.pointerId);
}
// ---- quiet synthesized air, sea, water and night
const audio = (() => {
  let c, on = false, g = {}, was; const b = $('#sound'); const init = () => { c = new AudioContext(); const n = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = n.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.4; } const mk = (k, type, f, q, lf, dep) => { const s = c.createBufferSource(); s.buffer = n; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const a = c.createGain(), o = c.createGain(); a.gain.value = 1 - dep; o.gain.value = 0; const lo = c.createOscillator(), lg = c.createGain(); lo.frequency.value = lf; lg.gain.value = dep; lo.connect(lg).connect(a.gain); lo.start(); s.connect(fl).connect(a).connect(o).connect(c.destination); s.start(0, Math.random() * 3); g[k] = o.gain; }; mk('wind', 'bandpass', 420, .5, .07, .5); mk('sea', 'lowpass', 900, .3, .11, .62); mk('water', 'highpass', 2400, .8, 1.7, .25); const o = c.createOscillator(), a = c.createGain(), t = c.createOscillator(), tg = c.createGain(), m = c.createGain(); o.frequency.value = 4300; t.type = 'square'; t.frequency.value = 17; tg.gain.value = .5; a.gain.value = .5; t.connect(tg).connect(a.gain); m.gain.value = 0; o.connect(a).connect(m).connect(c.destination); o.start(); t.start(); g.night = m.gain; };
  b.onclick = () => { if (!c) init(); on = !on; on ? c.resume() : 0; b.setAttribute('aria-pressed', on); b.textContent = on ? 'Sound on' : 'Sound off'; was = null; };
  return { scene(id, night) { if (!c) return; const k = on + '|' + id + '|' + (night > .5); if (k === was) return; was = k; const L = { wind: 0, sea: 0, water: 0, night: 0 }; if (on && id) { if (id === 'ouidah') { L.sea = .55; L.wind = .12; } else if (id === 'riad' || id.includes('hammam')) { L.water = .5; L.wind = .05; } else if (id.includes('pool')) L.water = .3; else if (!id.startsWith('rooms') && id !== 'board') L.wind = .26; if (night > .5 && ['tree', 'fast-hero', 'fast', 'gallery'].includes(id)) L.night = .006; } for (const n in L) g[n].setTargetAtTime(L[n], c.currentTime, .9); } };
})();

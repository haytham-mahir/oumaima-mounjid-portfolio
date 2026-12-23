// Art Gallery District and Boutiques building. Both follow circular grids; radii and bay angles come from the plans.
import { THREE, V, Kit, mat, U, palms, trees, shrubs, sheet, ground, rnd, reseed } from './kit.js';
const polar = (R0) => (t, r) => [Math.sin(t) * r, R0 - Math.cos(t) * r];
export function sector(k, P, key, r0, r1, t0, t1, a, b, n, edges = true) { // a:[ybot,ytop] at r0, b at r1
  const q = []; const tri = (...p) => p.forEach((v) => q.push(...v)); const W = (t, r, y) => { const p = P(t, r); return [p[0], y, p[1]]; }; const e = [];
  for (let i = 0; i < n; i++) {
    const A = t0 + (t1 - t0) * i / n, B = t0 + (t1 - t0) * (i + 1) / n; const c = [W(A, r0, a[0]), W(B, r0, a[0]), W(B, r1, b[0]), W(A, r1, b[0]), W(A, r0, a[1]), W(B, r0, a[1]), W(B, r1, b[1]), W(A, r1, b[1])];
    const f = (i0, i1, i2, i3) => tri(c[i0], c[i1], c[i2], c[i0], c[i2], c[i3]); f(4, 5, 6, 7); f(3, 2, 1, 0); f(0, 1, 5, 4); f(2, 3, 7, 6); if (!i) f(3, 0, 4, 7); if (i === n - 1) f(1, 2, 6, 5);
    if (edges) for (const [x, y] of [[0, 1], [4, 5], [7, 6], [3, 2]]) e.push(...c[x], ...c[y]); if (edges && !i) for (const [x, y] of [[0, 3], [4, 7], [0, 4], [3, 7]]) e.push(...c[x], ...c[y]); if (edges && i === n - 1) for (const [x, y] of [[1, 2], [5, 6], [1, 5], [2, 6]]) e.push(...c[x], ...c[y]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.computeVertexNormals(); k.add(key, g, false); if (edges) k.edge(e);
}
const flower = (k, x, z, R, key, h = 3.6, hue) => { // steel pergola that opens like a flower
  const n = 18; for (let i = 0; i < n; i++) { const a = i / n * 6.283, p = []; for (let s = 0; s <= 8; s++) { const u = s / 8, r = .28 + (R - .28) * Math.pow(u, 2.1); p.push([x + Math.cos(a + u * .25) * r, .1 + h * Math.pow(u, .62) + Math.sin(a * 3) * .22 * u, z + Math.sin(a + u * .25) * r]); } k.tube(key, p, .035, 14, 5); }
  for (const u of [.35, .6, .8, 1]) { const p = [], r = .28 + (R - .28) * Math.pow(u, 2.1); for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283; p.push([x + Math.cos(a) * r, .1 + h * Math.pow(u, .62) + Math.sin(a * 3) * .22 * u, z + Math.sin(a) * r]); } k.tube(key, p, .035, 56, 5, true); }
};
const mats = () => ({
  tile: mat('pave', '#b98465'), wood: mat('wood', '#b98a5b'), conc: mat('concrete', '#d3d3d1'), roof: mat('concrete', '#d9d8d3'), white: mat('concrete', '#f0ece4', { roughness: .95, emissive: '#fff0da', emissiveIntensity: .16 }), dark: mat('plain', '#23262b'),
  glass: mat('plain', '#c6dde0', { transparent: true, opacity: .20, roughness: .04, metalness: .2, nopoche: true, depthWrite: false }), steel: mat('metal', '#6e3b36', { nopoche: true }), slat: mat('wood', '#8a5f3c'), red: mat('stucco', '#8d2b26'), art1: mat('stucco', '#c65b24'), art2: mat('stucco', '#22506e'), art3: mat('stucco', '#d2a23a'), art4: mat('stucco', '#2c5b45'),
  board: mat('concrete', '#e9e8e4'), piece: mat('wood', '#8f6848'), chair: mat('wood', '#c9a578'),
});

export function buildGallery() {
  reseed(21); const M = mats(), k = new Kit(M), S = 11.43, R0 = 121, P = polar(R0), st = .0439, T = (i) => -.588 + st * i, t0 = T(0) - .008, t1 = T(24) + .006;
  sector(k, P, 'tile', 118.4, 139.6, t0, t1, [-.32, -.02], [-.32, -.02], 72);
  // gallery roof slab, parapet
  sector(k, P, 'roof', 124.6, 139.8, t0, t1, [3.62, 3.95], [3.75, 3.95], 72); sector(k, P, 'roof', 139.5, 139.8, t0, t1, [3.7, 4.55], [3.7, 4.55], 72); sector(k, P, 'roof', 124.6, 124.9, t0, t1, [3.6, 4.55], [3.6, 4.55], 72);
  // canopy: low valley over the glass line, rising to the lawn
  sector(k, P, 'roof', 115.4, 126.2, t0, t1, [6.05, 6.25], [5.88, 6.05], 72); sector(k, P, 'roof', 126.2, 128.1, t0, t1, [5.88, 6.05], [6.35, 6.5], 72);
  for (let i = 0; i <= 96; i++) { const t = T(i / 4); if (t > t1) break; const a = P(t, 115.6), b = P(t, 126); k.beam('wood', [a[0], 5.93, a[1]], [b[0], 5.78, b[1]], .09, .24, i % 4 === 0); }
  for (let r = 115.7; r < 126; r += .42) sector(k, P, 'slat', r, r + .12, t0, t1, [6.0 - (r - 115.7) * .016, 6.05 - (r - 115.7) * .016], [6.0 - (r - 115.7) * .016, 6.05 - (r - 115.7) * .016], 48, false);
  // column trees on the lawn side, blade columns to the garden
  for (let i = 0; i <= 24; i++) {
    const t = T(i), c = P(t, 121), r = (d, o) => { const q = P(t + o / 121, 121 + d); return q; }; const sq = (w) => [[-w, -w], [w, -w], [w, w], [-w, w]].map(([d, o]) => r(d, o));
    k.hexa('conc', sq(.42).map((p) => [p[0], -.02, p[1]]), sq(.2).map((p) => [p[0], 1.75, p[1]]));
    for (const [d, o] of [[-3.7, -2], [-3.7, 2], [3.6, -2], [3.6, 2]]) { const q = r(d, o); k.beam('wood', [c[0], 1.7, c[1]], [q[0], 5.72, q[1]], .2, .34, i % 2 === 0); }
    const n = P(t, 138.2), n2 = P(t, 139.2), w = .1 / 138; const q4 = (a, b) => [P(t - w, a), P(t - w, b), P(t + w, b), P(t + w, a)]; k.hexa('conc', q4(138.1, 138.45).map((p) => [p[0], -.02, p[1]]), q4(138, 139.4).map((p) => [p[0], 3.7, p[1]]));
  }
  // rooms: end positions in grid units
  const blocks = [[0, 1.6], [4, 6.9], [7.85, 13.74], [14.7, 24]], rg = 125.5, rn = 136.7;
  for (const [a, b] of blocks) {
    for (const g of [a, b]) k.wall('white', P(T(g), rg), P(T(g), rn), .3, 0, 3.7);
    const n = Math.round((b - a) * 4); for (let i = 0; i < n; i++) { const A = T(a + (b - a) * i / n), B = T(a + (b - a) * (i + 1) / n); k.wall('glass', P(A, rg), P(B, rg), .03, .05, 3.6, false); const m = P(A, rg); k.box('dark', m[0] - .03, m[0] + .03, 0, 3.62, m[1] - .05, m[1] + .05, i % 2 === 0); }
    const m = Math.round((b - a) * 2); for (let i = 0; i < m; i++) { const A = T(a + (b - a) * i / m), B = T(a + (b - a) * (i + 1) / m), C = A + (B - A) * .8; k.wall('white', P(A, rn), P(C, rn), .22, 0, 3.7); k.wall('glass', P(C, rn), P(B, rn), .04, 0, 3.6, false); }
    sector(k, P, 'white', rg, rn, T(a), T(b), [3.35, 3.4], [3.35, 3.4], 12, false);
  }
  const core = (g) => { const a = T(g - .26), b = T(g + .26); for (const [r0, r1] of [[127.4, 129.6], [130.2, 132.2], [133, 136.6]]) { k.wall('white', P(a, r0), P(a, r1), .12, 0, 3.4); k.wall('white', P(b, r0), P(b, r1), .12, 0, 3.4); k.wall('white', P(a, r0), P(b, r0), .12, 0, 3.4); k.wall('white', P(a, r1), P(b, r1), .12, 0, 3.4); } };
  [1.35, 4.45, 5.7, 8.8, 11.7, 15.8, 17.65, 20.5, 22.5].forEach(core); [16.7, 18.6, 21.6].forEach((g) => k.wall('white', P(T(g), rg), P(T(g), rn), .2, 0, 3.7));
  // hung work (abstract placeholders), plinths, one red lattice sculpture as in the perspective section
  const art = ['art1', 'art2', 'art3', 'art4']; [.12, 4.8, 5.4, 6.8, 8, 8.5, 9.1, 11.4, 12, 13.6, 14.85, 15.5, 16.1, 16.6, 16.85, 17.3, 18, 18.5, 18.75, 20.1, 20.9, 21.5, 21.75, 22.1, 22.9, 23.85].forEach((g, i) => { for (const r of [128.2, 131, 134]) { const d = (i % 2 ? -1 : 1) * .0016; k.wall('dark', P(T(g) + d, r - .8), P(T(g) + d, r + .8), .05, 1, 2.6, false); k.wall(art[(i + Math.round(r)) % 4], P(T(g) + d * 1.4, r - .7), P(T(g) + d * 1.4, r + .7), .05, 1.1, 2.5, false); } });
  for (const g of [9.5, 10.2, 11, 12.7]) { const c = P(T(g), 131); k.box('white', c[0] - .4, c[0] + .4, 0, .95, c[1] - .4, c[1] + .4); k.cyl(art[Math.floor(g) % 4], c[0], c[1], .12, .22, .95, 1.6, 12, false); }
  { const c = P(T(10.6), 129.3); for (let i = 0; i < 26; i++) { const a = () => [c[0] + (rnd() - .5) * 2.2, .1 + rnd() * 2.3, c[1] + (rnd() - .5) * 1.4]; k.beam('red', a(), a(), .08, .08, false); } }
  // bar
  for (let i = 0; i < 20; i++) { const c = P(T(1.9 + rnd() * 1.7), 126.8 + rnd() * 8.8); k.cyl('chair', c[0], c[1], .03, .03, 0, .72, 6, false); k.cyl('chair', c[0], c[1], .38, .38, .72, .76, 16, false); for (let j = 0; j < 3; j++) { const a = j * 2.1 + i, x = c[0] + Math.cos(a) * .72, z = c[1] + Math.sin(a) * .72; k.box('chair', x - .2, x + .2, .42, .47, z - .2, z + .2, false); k.box('chair', x + Math.cos(a) * .2 - .18, x + Math.cos(a) * .2 + .18, .47, .85, z + Math.sin(a) * .2 - .03, z + Math.sin(a) * .2 + .03, false); } }
  k.wall('wood', P(T(3.78), 128), P(T(3.78), 134), .6, 0, 1.1);
  // steel flowers at their plan positions
  for (const [x, y] of [[650, 858], [956, 882], [1014, 775], [1100, 862], [1398, 830], [1514, 820]]) flower(k, (x - 1019) / S, R0 + (y - 2041) / S, 5, 'steel', 4.2);
  // lawn chessboard from the court perspective
  const bx = -16, bz = 22; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) k.box('board', bx + i, bx + i + 1, -.02, .03, bz + j, bz + j + 1, false);
  const base = [[0, 0], [.34, 0], [.36, .1], [.27, .2], [.2, .3]], pawn = [...base, [.12, .6], [.2, .68], [.1, .72], [.18, .86], [.12, 1], [0, 1.04]], rook = [...base, [.17, .9], [.27, 1], [.27, 1.25], [.17, 1.25], [.17, 1.15], [0, 1.15]], bish = [...base, [.12, .9], [.22, .98], [.12, 1.02], [.2, 1.2], [.13, 1.42], [.03, 1.5], [.06, 1.56], [0, 1.6]], queen = [...base, [.13, 1.1], [.25, 1.2], [.13, 1.26], [.26, 1.62], [.14, 1.6], [.07, 1.7], [0, 1.74]];
  for (const [i, j, p] of [[0, 0, rook], [1, 1, pawn], [3, 1, pawn], [2, 0, bish], [4, 3, queen], [6, 1, pawn], [7, 0, rook], [3, 6, bish], [5, 7, rook], [2, 6, pawn], [6, 6, pawn], [4, 7, queen], [1, 4, pawn]]) k.lathe('piece', bx + i + .5, .03, bz + j + .5, p, 22);
  const root = new THREE.Group(); root.add(k.finish(), ground('grass', '#7a8650', 230, -.05));
  const pal = [], tr = [], sh = [], fl = []; for (let i = 0; i < 26; i++) { const p = P(T(rnd() * 24), 141.5 + rnd() * 9); pal.push([p[0], p[1], 5 + rnd() * 6]); } for (let i = 0; i < 40; i++) { const p = P(T(-6 + i * .92), 158 + rnd() * 34); tr.push([p[0], p[1], 9 + rnd() * 6, 4 + rnd() * 2.4]); } tr.push([3, 26, 11, 6], [-34, 30, 10, 5.4], [32, 34, 12, 6], [-52, 50, 12, 6], [50, 56, 12, 6], [8, 60, 12, 6], [-20, 62, 11, 5]);
  for (let i = 0; i < 110; i++) { const p = P(T(rnd() * 24), 140.4 + rnd() * 9); sh.push([p[0], p[1], .6 + rnd() * .9]); } for (let i = 0; i < 46; i++) { const p = P(T(rnd() * 24), 116.2 + rnd() * 1.6); sh.push([p[0], p[1], .55 + rnd() * .8]); } for (const g of [7.4, 14.2]) for (let i = 0; i < 12; i++) { const p = P(T(g + rnd() * .3 - .15), 127 + rnd() * 9); sh.push([p[0], p[1], .7 + rnd() * .6]); }
  for (const [x, y] of [[650, 858], [956, 882], [1014, 775], [1100, 862], [1398, 830], [1514, 820]]) for (let i = 0; i < 95; i++) { const a = rnd() * 6.28, u = .55 + rnd() * .47, r = .28 + 4.75 * Math.pow(u, 2.1); fl.push([(x - 1019) / S + Math.cos(a) * r, R0 + (y - 2041) / S + Math.sin(a) * r, .5 + rnd() * .4, 4.1 * Math.pow(u, .62) + rnd() * .3 - .2]); }
  root.add(palms(pal), trees(tr, '#4c6a30'), shrubs(sh, '#3f6e38'), shrubs(fl, '#b3315c', 'small'));
  root.add(sheet('assets/gallery-plan.webp', 1848 / S, 987 / S, (924 - 1019) / S, R0 + (493.5 - 2041) / S, 0, .02));
  const at = (g, r, y) => { const p = P(T(g), r); return [p[0], y, p[1]]; };
  return {
    root, place: { lat: 6.36, lon: 2.43, tz: 1, name: 'Cotonou' }, day: 20, hour: 15.9, top: 8, fillFrom: -1.5, levels: [['Ground', 0], ['Roof terrace', 3.95], ['Parapet', 4.55], ['Canopy', 6]],
    cutAxis: { n: [1, 0, 0], from: -90, to: 80, at: -47 }, orbit: { t: [0, 2, 6], r: 95, az: .2, el: .5 }, walk: { p: at(13, 122.8, 0).filter((_, i) => i !== 1), yaw: Math.PI * .52, floor: () => 0 },
    keys: [
      { p: 0, pos: [0, 128, 24], look: [0, 0, 12], fov: 46 }, { p: .2, pos: [0, 96, 62], look: [0, 0, 10], fov: 46 }, { p: .4, pos: [-58, 24, 74], look: [2, 1, 4], fov: 44 },
      { p: .56, pos: [-19, 1.7, 37], look: [2, 4.2, 2], fov: 58 }, { p: .7, pos: at(9.5, 121.6, 1.7), look: at(14, 122.4, 2.5), fov: 64 }, { p: .86, pos: at(13, 122.6, 1.65), look: at(18, 124.4, 2.1), fov: 64 }, { p: .93, pos: at(11.9, 128.4, 1.65), look: at(9, 131.6, 1.6), fov: 66 }, { p: 1, pos: at(11.2, 129.2, 1.65), look: at(8.4, 131.4, 1.6), fov: 66 }],
  };
}

export const UNITS = { 0: '57.10', 1: '58.55', 2: '58.30', 3: '58.10', 4: '57.90', 5: '57.76', 6: '57.62', 7: '57.53', 8: '57.46', 13: '49.93', 14: '50.04', 15: '50.42', 16: '50.34', 17: '50.46', 18: '50.41', 19: '50.38', 20: '50.05' };
export function buildBoutiques() {
  reseed(33); const M = mats(), C0 = 201, P = polar(C0), st = .02858, T = (i) => (i - 6.5) * st, Y = [182.1, 185.1, 194.8, 197.6, 205.9, 209.2, 218.8, 221];
  const root = new THREE.Group(), floors = [], units = [], t0 = T(0), t1 = T(13);
  const uMat = mat('concrete', '#e4ded2', { nopoche: true }); let num = 0;
  const holes = [[-.1, 1], [2.05, 4.0], [1.0, 1.1]];
  const patios = [[.95, 3.05], [4.2, 8.8], [9.95, 12.05]];
  for (let f = 0; f < 2; f++) {
    const k = new Kit(M), y = f * 3.95;
    if (!f) sector(k, P, 'tile', Y[0] - .8, Y[7] + .8, t0 - .003, t1 + .003, [-.32, 0], [-.32, 0], 52);
    else { sector(k, P, 'conc', Y[0] - .2, Y[1], t0, T(6), [y - .3, y], [y - .3, y], 24); sector(k, P, 'conc', Y[0] - .2, Y[1], T(7), t1, [y - .3, y], [y - .3, y], 24); sector(k, P, 'conc', Y[1], Y[3], t0, T(6), [y - .3, y], [y - .3, y], 24); sector(k, P, 'conc', Y[1], Y[3], T(7), t1, [y - .3, y], [y - .3, y], 24); sector(k, P, 'conc', Y[2], Y[3], T(6), T(7), [y - .3, y], [y - .3, y], 4); sector(k, P, 'conc', Y[4], Y[7] + .2, t0, T(3), [y - .3, y], [y - .3, y], 12); sector(k, P, 'conc', Y[4], Y[7] + .2, T(4), t1, [y - .3, y], [y - .3, y], 36); sector(k, P, 'conc', Y[4], Y[5], T(3), T(4), [y - .3, y], [y - .3, y], 4);
      let g = 0; for (const [a, b] of [...patios, [13, 13]]) { if (a > g) sector(k, P, 'conc', Y[3], Y[4], T(g), T(a), [y - .3, y], [y - .3, y], 6); g = b; } }
    // shops
    const row = (i, r0, r1, isUnit, south) => {
      const A = T(i), B = T(i + 1), h = y + 3.6; for (const t of [A, B]) k.wall('white', P(t, r0), P(t, r1), .16, y, h);
      const front = south ? r1 : r0, back = south ? r0 : r1; k.wall('white', P(A, back), P(A + (B - A) * .72, back), .18, y, h); k.wall('glass', P(A + (B - A) * .72, back), P(B, back), .04, y, h, false);
      if (isUnit) { for (let j = 0; j < 4; j++) { k.wall('glass', P(A + (B - A) * j / 4, front), P(A + (B - A) * (j + 1) / 4, front), .03, y + .05, h - .1, false); const m = P(A + (B - A) * j / 4, front); k.box('slat', m[0] - .05, m[0] + .05, y, h, m[1] - .13, m[1] + .13, j % 2 === 0); }
        const g = new Kit({ u: uMat.clone() }); g.M.u.onBeforeCompile = uMat.onBeforeCompile; g.M.u.customProgramCacheKey = uMat.customProgramCacheKey; sector(g, P, 'u', r0 + .15, r1 - .15, A + .0006, B - .0006, [y + .01, y + .07], [y + .01, y + .07], 3, false); const o = g.finish().children[0]; o.userData = { unit: num, floor: f, area: f ? null : UNITS[num] || null }; units.push(o); num++;
        for (const u of [.2, .5, .8]) { const c = P(A + (B - A) * u, south ? r0 + 2.4 : r1 - 2.4); k.box('dark', c[0] - .6, c[0] + .6, y + 1.5, y + 1.54, c[1] - .03, c[1] + .03, false); k.box('dark', c[0] - .6, c[0] - .57, y, y + 1.5, c[1] - .02, c[1] + .02, false); k.box('dark', c[0] + .57, c[0] + .6, y, y + 1.5, c[1] - .02, c[1] + .02, false); for (let q = 0; q < 7; q++) k.box(['art1', 'art2', 'art3', 'art4', 'white'][(q + num + f) % 5], c[0] - .5 + q * .15, c[0] - .42 + q * .15, y + .55, y + 1.48, c[1] - .2, c[1] + .2, false); }
        const t = P((A + B) / 2, (r0 + r1) / 2); k.box('chair', t[0] - .8, t[0] + .8, y, y + .85, t[1] - .35, t[1] + .35, false); }
      else for (const u of [.33, .66]) k.wall('white', P(A + (B - A) * u, r0), P(A + (B - A) * u, r1), .12, y, h);
    };
    const north = f ? [0, 1, 4, 5, 6, 7, 8, 9, 10, 11, 12] : [1, 4, 5, 6, 7, 8, 9, 10, 11], ns = f ? [2] : [0, 2, 12];
    for (const i of north) row(i, Y[5], Y[6], true, false); for (const i of ns) row(i, Y[5], Y[6], false, false); for (const i of [0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12]) row(i, Y[1], Y[2], true, true);
    // tapering concrete frame outside, slender frame round the patios
    for (let i = 0; i <= 26; i++) for (const [r, s] of [[Y[0], -1], [Y[7], 1]]) { const t = T(i / 2), w = .15 / r, q = (a, b) => [P(t - w, a), P(t - w, b), P(t + w, b), P(t + w, a)]; const lo = f ? .75 : .5, hi = f ? 1 : .75; k.hexa('conc', q(r, r + s * lo).map((p) => [p[0], y, p[1]]), q(r, r + s * hi).map((p) => [p[0], y + 3.65, p[1]])); }
    for (let i = 0; i <= 13; i += 1) for (const r of [Y[3], Y[4]]) { const c = P(T(i), r); k.box('conc', c[0] - .15, c[0] + .15, y, y + 3.65, c[1] - .25, c[1] + .25); }
    if (f) for (const [a, b] of patios) for (const [p, q] of [[[a, Y[3]], [b, Y[3]]], [[a, Y[4]], [b, Y[4]]], [[a, Y[3]], [a, Y[4]]], [[b, Y[3]], [b, Y[4]]]]) { const n = p[0] === q[0] ? 1 : 6; for (let i = 0; i < n; i++) { const m = (u) => P(T(p[0] + (q[0] - p[0]) * u), p[1] + (q[1] - p[1]) * u); k.wall('glass', m(i / n), m((i + 1) / n), .03, y, y + 1.05, false); k.wall('wood', m(i / n), m((i + 1) / n), .08, y + 1.02, y + 1.1, false); } }
    if (!f) for (const [u, d] of [[4.35, 1], [7.65, -1]]) for (let i = 0; i < 24; i++) { const e = i < 12 ? i : 23 - i, a = T(u + d * e * .058), b = T(u + d * (e + 1) * .058), r = i < 12 ? 201 : 202.3; k.hexa('wood', [P(a, r), P(b, r), P(b, r + 1.2), P(a, r + 1.2)].map((p) => [p[0], .164 * i, p[1]]), [P(a, r), P(b, r), P(b, r + 1.2), P(a, r + 1.2)].map((p) => [p[0], .164 * (i + 1), p[1]]), false); }
    floors.push(k.finish()); root.add(floors[f]);
  }
  units.forEach((u) => floors[u.userData.floor].add(u));
  const k = new Kit(M), R = (r0, r1, a, b, n) => sector(k, P, 'roof', r0, r1, T(a), T(b), [7.6, 7.9], [7.6, 7.9], n); // roof with five openings
  R(Y[0] - 1.6, Y[1], -.1, 13.1, 52); R(Y[1], Y[2], -.1, 6.08, 24); R(Y[1], Y[2], 6.92, 13.1, 24); R(Y[2], Y[3] + 1, -.1, 13.1, 52); R(Y[4] - 1, Y[5], -.1, 13.1, 52); R(Y[5], Y[6], -.1, 3.08, 12); R(Y[5], Y[6], 3.92, 13.1, 36); R(Y[6], Y[7] + 1.6, -.1, 13.1, 52); { let g = -.1; for (const [a, b] of [...patios.map(([a, b]) => [a + .25, b - .25]), [13.1, 13.1]]) { R(Y[3] + 1, Y[4] - 1, g, a, 8); g = b; } }
  sector(k, P, 'roof', Y[0] - 1.6, Y[0] - 1.35, T(-.1), T(13.1), [7.6, 8.5], [7.6, 8.5], 52); sector(k, P, 'roof', Y[7] + 1.35, Y[7] + 1.6, T(-.1), T(13.1), [7.6, 8.5], [7.6, 8.5], 52); for (const e of [-.1, 13.1]) k.wall('roof', P(T(e), Y[0] - 1.6), P(T(e), Y[7] + 1.6), .25, 7.6, 8.5);
  const roof = k.finish(); root.add(roof); root.add(ground('grass', '#7a8650', 230, -.06));
  const sh = [], pal = []; for (const [a, b] of patios) { for (let i = 0; i < 22; i++) { const p = P(T(a + rnd() * (b - a)), Y[3] + .6 + rnd() * 7); sh.push([p[0], p[1], .7 + rnd() * .8]); } } for (const i of [3.5, 6.5]) for (let j = 0; j < 9; j++) { const p = P(T(i + rnd() * .5 - .25), (i === 3.5 ? Y[5] : Y[1]) + 1 + rnd() * 7.5); sh.push([p[0], p[1], .7 + rnd() * .5]); } for (const [i, r] of [[2, 202], [5.6, 201.5], [6.5, 203], [7, 199.8], [11, 202], [3.5, 213], [6.5, 190]]) { const p = P(T(i), r); pal.push([p[0], p[1], 6 + rnd() * 2.6]); }
  const bed = new Kit({ g: mat('grass', '#5d7a38', { nopoche: true }) }); for (const [a, b] of patios) sector(bed, P, 'g', Y[3] + .5, Y[4] - .5, T(a + .1), T(b - .1), [0, .05], [0, .05], 10, false); root.add(bed.finish());
  const tr = []; for (let i = 0; i < 34; i++) { const a = i / 34 * 6.28, r = 74 + rnd() * 34; tr.push([Math.cos(a) * r * 1.2, Math.sin(a) * r, 9 + rnd() * 5, 4 + rnd() * 2]); }
  root.add(shrubs(sh, '#3f6e38'), palms(pal), trees(tr, '#4c6a30', .8)); const S = 16.45; root.add(sheet('assets/boutiques-plan.webp', 1678 / S, 1087 / S, (839 - 826) / S, (543.5 - 561.5) / S, 0, .09));
  return {
    root, units, floors, roof, place: { lat: 6.36, lon: 2.43, tz: 1, name: 'Cotonou' }, day: 20, hour: 10.2, top: 10, levels: [['Ground', 0], ['First floor', 3.95], ['Roof', 7.9], ['Parapet', 8.5]],
    cutAxis: { n: [1, 0, 0], from: -46, to: 46, at: -8 }, orbit: { t: [0, 3, 0], r: 78, az: .5, el: .55 }, walk: { p: [-3, 4.9], yaw: Math.PI * .5, floor: () => 0 },
    keys: [{ p: 0, pos: [46, 40, 58], look: [2, 2, 0], fov: 42 }, { p: .3, pos: [44, 44, 66], look: [-4, 6, 0], fov: 46 }, { p: .7, pos: [28, 52, 62], look: [-5, 6, 2], fov: 46 }, { p: .88, pos: [-27, 1.65, 6.6], look: [0, 3.2, 1], fov: 68 }, { p: 1, pos: [-13, 1.65, 5.1], look: [6, 3.6, -2.4], fov: 70 }],
  };
}

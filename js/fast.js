// Faculty of Science & Technology. Local axes follow the ground-floor plan: +x plan right (west), +z plan down (north).
// Grid lines, levels and room positions are read from the 1:200 plan and 1:150 section.
import { THREE, V, Kit, mat, U, palms, trees, shrubs, sheet, ground, rnd, reseed } from './kit.js';
export const LEVELS = [['Ground', 0], ['Mezzanine', 3], ['Level 1', 6], ['Level 2', 9.4], ['Level 3', 12.8], ['Level 4', 16.2], ['Terrace', 19.6]];
const G = { 1: -16.93, 2: -13.45, 3: -10.13, 4: -5.96, 5: -.37, 6: 4.5, 7: 9.4, 8: 11.15, 9: 16.93, A: -22.49, C: -16.42, D: -10.27, E: -4.42, F: -1.13, G: .69, H: 9.76, I: 12.8, J: 14.99, K: 18.46, L: 22.49 };
const S = THREE.Shape, v2 = (x, y) => new THREE.Vector2(x, y);

export function build() {
  reseed(11);
  const M = {
    ochre: mat('stucco', '#bd693c'), white: mat('concrete', '#e6e6e4'), grey: mat('concrete', '#8f9296'), slab: mat('concrete', '#c9c8c4'),
    int: mat('concrete', '#ebe4d8', { roughness: .95, emissive: '#fff1dc', emissiveIntensity: .07 }), wood: mat('wood', '#b98247'), floor: mat('deck', '#d9a95c', {}), win: mat('window', '#2a3138', { metalness: .1 }), frame: mat('metal', '#5a2f22'),
    screen: mat('screen', '#dfe2e4', {}), dark: mat('plain', '#22262c', {}), seat: mat('wood', '#8a4d2a'), green: mat('leaf', '#43653a', { nopoche: true }), glass: mat('plain', '#bcd6dc', { transparent: true, opacity: .22, roughness: .05, nopoche: true, depthWrite: false }),
  };
  const k = new Kit(M), lv = LEVELS.map((l) => l[1]);
  // --- slabs
  const E = [G[1], G[4]], W = [G[5], G[7]];
  for (const y of [0, 6, 9.4, 12.8, 16.2, 19.6]) {
    k.box('slab', G[1], G[4], y - .3, y, G.A, G.F); k.box('slab', G[2], G[4], y - .3, y, 5.3, G.I); k.box('slab', G[4] - 5.2, G[4], y - .3, y, G.F, 5.3, false);
    k.box('slab', G[5], G[7], y - .3, y, G.D, G.J); k.box('slab', G[5], G[6], y - .3, y, G.A, G.D);
  }
  k.box('slab', G[2], G[4], 2.75, 3, 5.3, G.I); k.box('slab', G[5], G[7], 2.75, 3, G.D, G.F - 1.4); k.box('slab', G[1], G[4], 2.75, 3, G.A, G.C); k.box('slab', G[5], G[6], 2.75, 3, G.A, G.D);
  k.box('white', G[1] - 1.6, G[9] + .3, -.35, -.02, G.A - .5, G.L + .3);
  // --- atrium floor and its three branching benches
  k.box('floor', G[4], G[5], -.02, .02, G.A, G.J + 1.2, false); k.box('floor', G[5], G[7], -.02, .02, G.I, G.J, false); k.box('floor', G[7], G[8], -.02, .02, -5, G.L, false);
  for (const z0 of [-17.5, -6.2, 3.6]) for (const [a, b] of [[[-2.6, 0], [-3.9, 1.7]], [[-3.9, 1.7], [-2.7, 3.5]], [[-2.7, 3.5], [-4.3, 4.8]], [[-4.3, 4.8], [-3.2, 6]], [[-2.7, 3.5], [-1.7, 3.5]], [[-3.9, 1.7], [-4.6, 1.7]]]) k.wall('white', [a[0], z0 + a[1]], [b[0], z0 + b[1]], .42, .02, .46);
  // --- atrium galleries: walkways on both sides, white parapets, open to the sky
  for (const y of lv.slice(1, 6)) {
    if (y === 3) continue;
    k.box('slab', G[4], G[4] + 1.25, y - .28, y, G.A, G.I); k.box('white', G[4] + 1.2, G[4] + 1.35, y - .3, y + 1.05, G.A, G.I);
    k.box('slab', G[5] - 1.25, G[5], y - .28, y, G.A, G.I); k.box('white', G[5] - 1.35, G[5] - 1.2, y - .3, y + 1.05, G.A, G.I);
    for (const z of [G.C, .2]) { k.box('slab', G[4] + 1.2, G[5] - 1.2, y - .28, y, z - .9, z + .9); k.box('white', G[4] + 1.2, G[5] - 1.2, y - .3, y + 1.05, z + .85, z + .97); }
  }
  for (let z = G.A + 1; z < G.I; z += 1.9) k.box('wood', G[4] - .2, G[5] + .2, 20.9, 21.25, z, z + .14, false);
  // --- zigzag teaching facade: solid leaf to the sun, glazed leaf away from it
  const zig = (x, dir, z0, z1, n, y0, y1, rows) => {
    const p = (z1 - z0) / n; for (let i = 0; i < n; i++) {
      const a = z0 + i * p, m = a + p * .5, o = x + dir * .88; k.wall('ochre', [x, a], [o, m], .16, y0, y1); k.wall('ochre', [o, m], [x, a + p], .16, y0, y1);
      const ux = (x - o), uz = p * .5, l = Math.hypot(ux, uz), nx = uz / l * -dir * -.1, nz = -ux / l * .1 * (dir < 0 ? -1 : 1) * -1;
      for (const [w0, w1] of rows) if (rnd() > .08) { const P = (t) => [o + ux * t - dir * -.09 * uz / l, m + uz * t + .09 * Math.abs(ux) / l]; k.wall('win', P(.28), P(.72), .06, w0, w1); k.wall('frame', P(.25), P(.29), .1, w0 - .05, w1 + .05, false); k.wall('frame', P(.71), P(.75), .1, w0 - .05, w1 + .05, false); k.wall('frame', P(.25), P(.75), .1, (w0 + w1) / 2 - .03, (w0 + w1) / 2 + .03, false); }
    }
  };
  // vertical white fins in front of recessed rooms; orient 'z' runs along z, 'x' along x
  const fins = (ax, c, a, b, y0, y1, step = .85, dir = -1) => { for (let s = a + .3; s < b - .1; s += step * (.62 + rnd() * .75)) { const t = (rnd() - .5) * .34, q = c + dir * .62, w = .06; const P = (d, e) => ax === 'z' ? [d, e] : [e, d]; const f = (e) => [P(q, s + e - w), P(q + dir * .34, s + e - w), P(q + dir * .34, s + e + w), P(q, s + e + w)]; k.hexa('white', f(0).map((p) => [p[0], y0, p[1]]), f(t).map((p) => [p[0], y1, p[1]])); } };
  const winrow = (ax, c, a, b, y, dir = -1, n = 9) => { for (let i = 0; i < n; i++) { const s = a + (i + .5 + (rnd() - .5) * .4) * (b - a) / n; const o = c + dir * .12; ax === 'z' ? k.wall('win', [o, s - .33], [o, s + .33], .06, y + .95, y + 2.35) : k.wall('win', [s - .33, o], [s + .33, o], .06, y + .95, y + 2.35); } };
  // east block
  const ex = G[1];
  k.box('white', ex - 1.02, G[4], 0, .8, G.A - .1, G.F); zig(ex, -1, G.A, G.F, 12, .8, 5.6, [[1.1, 3.9]]);
  k.box('white', ex - 1.15, ex + .1, 5.6, 6.12, G.A - .12, G.F); k.wall('ochre', [ex, G.A], [ex, G.F], .2, 6.1, 9.1); winrow('z', ex, G.A, G.F, 6.1, -1, 12); fins('z', ex, G.A, G.F, 6.1, 9.1);
  k.box('white', ex - 1.15, ex + .1, 9.1, 9.55, G.A - .12, G.F); zig(ex, -1, G.A, G.F, 12, 9.55, 15.9, [[10, 12.5], [13.1, 15.6]]);
  k.box('white', ex - 1.15, ex + .1, 15.9, 16.35, G.A - .12, G.F); k.wall('ochre', [ex, G.A], [ex, G.F], .2, 16.3, 19.4); winrow('z', ex, G.A, G.F, 16.3, -1, 12); fins('z', ex, G.A, G.F, 16.3, 19.4);
  k.box('ochre', ex - 1.2, ex - 1, 19.35, 20.7, G.A - .2, 6.2); k.box('ochre', ex - 1.2, G[4] + .3, 19.3, 19.5, G.F, 6.2); k.box('ochre', ex - 1.2, ex, 19.3, 19.5, G.A - .2, G.F, false); k.box('ochre', ex - 1.2, G[4] - 4, 19.3, 20.7, 6.0, 6.2);
  // end walls and inner faces
  k.wall('ochre', [ex - .9, G.A], [G[4], G.A], .24, .8, 20.7); k.wall('ochre', [G[5], G.A], [G[6], G.A], .24, 0, 20.7); k.wall('int', [ex, G.F], [G[4], G.F], .2, 0, 19.4);
  const doors = (len, y, h) => { const o = []; for (let s = 2.2; s < len - 1.4; s += 5.4) o.push([s, s + 1.1, y, y + 2.2]); return o; };
  for (const y of [0, 6, 9.4, 12.8, 16.2]) { const h = y === 0 ? 5.7 : y + 3.1; k.wallo('int', [G[4] - .108, G.A], [G[4] - .108, G.F], .2, y, h, doors(21, y)); k.wallo('int', [G[4] - .108, G.G], [G[4] - .108, G.I], .2, y, h, doors(12, y)); k.wallo('int', [G[5] + .108, G.A], [G[5] + .108, G.I], .2, y, h, doors(35, y)); }
  for (const y of [6, 9.4, 12.8, 16.2]) { for (const z of [G.C, G.D, G.E]) k.wall('int', [ex, z], [G[4], z], .14, y, y + 3.1); for (const z of [G.D, G.E, G.F, 5]) k.wall('int', [G[5], z], [G[7] - .2, z], .14, y, y + 3.1); }
  k.wall('int', [ex, G.C], [G[4], G.C], .2, 0, 5.7); k.wall('int', [G[5], G.F], [G[7], G.F], .2, 0, 5.7); k.wall('int', [G[5], G.D], [G[7], G.D], .2, 0, 5.7);
  // --- amphitheatres, 11 rows rising to the half level +2.10
  const rake = (x0, x1, zf, zb, n) => { for (let i = 0; i < n; i++) { const z0 = zf + (zb - zf) * i / n, z1 = zf + (zb - zf) * (i + 1) / n, h = 2.1 * (i + 1) / n; k.box('wood', x0, x1, i ? 2.1 * (i - .6) / n : 0, h, Math.min(z0, z1), Math.max(z0, z1), i % 3 === 0); const c = (z0 + z1) / 2, d = Math.sign(zb - zf) * .18; for (let x = x0 + 1.7; x < x1 - 1.6; x += .56) { k.box('seat', x, x + .46, h + .38, h + .44, c - .2, c + .2, false); k.box('seat', x, x + .46, h + .44, h + .86, c + d - .03, c + d + .03, false); } } };
  rake(ex + .2, G[4] - .15, -6.4, -13.9, 11); rake(G[5] + .15, G[7] - .15, 8.3, .3, 11);
  k.box('dark', -13.6, -9.6, 1, 3.4, G.F - .16, G.F - .11); k.box('wood', -12.6, -11.4, 0, 1.05, -3.4, -2.8); k.box('dark', 2.4, 6.4, 1, 3.4, G.I - .3, G.I - .25);
  // desks upstairs
  for (const y of [6, 9.4, 12.8]) for (const [x0, x1, za, zb] of [[ex + 1.3, G[4] - 1.4, G.A + 1.2, G.C - 1], [ex + 1.3, G[4] - 1.4, G.C + 1.2, G.D - 1], [ex + 1.3, G[4] - 1.4, G.D + 1.1, G.E - .8], [G[5] + 1.4, G[7] - 1.8, G.E + .7, G.F - .5], [G[5] + 1.4, G[7] - 1.8, .3, 4.2], [G[5] + 1.4, G[7] - 1.8, 6, 11.6]]) for (let z = za; z < zb; z += 1.6) for (let x = x0; x < x1 - 1; x += 1.9) { k.box('wood', x, x + 1.4, y + .7, y + .75, z, z + .6, false); k.box('dark', x + .06, x + .1, y, y + .7, z + .05, z + .55, false); k.box('dark', x + 1.3, x + 1.34, y, y + .7, z + .05, z + .55, false); k.box('seat', x + .45, x + .9, y + .42, y + .47, z + .75, z + 1.15, false); k.box('seat', x + .45, x + .9, y + .47, y + .88, z + 1.12, z + 1.16, false); }
  // --- library block with the projecting reading box on the north-east corner
  const lx = G[2];
  k.box('ochre', lx - .4, G[4], 0, 2.7, 9.3, G.I + .4); k.box('ochre', lx, lx + .2, 0, 2.7, 5.3, 9.3); k.box('white', lx - .8, G[4] + .3, 2.65, 3.1, 5.3, G.I + .8);
  for (const [a, b] of [[3.1, 9.2], [13, 19.35]]) { k.wall('ochre', [lx, 5.3], [lx, G.I], .2, a, b); k.wall('ochre', [lx, G.I], [G[4], G.I], .2, a, b); for (let y = a; y < b - 2; y += 3.3) { winrow('z', lx, 6.2, G.I - .6, y, -1, 3); winrow('x', G.I, lx + .8, G[4] - .8, y, 1, 3); } fins('z', lx, 5.4, G.I + .6, a, b, .8); fins('x', G.I, lx - .6, G[4] - .1, a, b, .8, 1); }
  k.wall('ochre', [lx, 5.3], [lx, G.I], .2, 9.2, 13); k.wall('ochre', [lx, G.I], [G[4], G.I], .2, 9.2, 13); k.wall('ochre', [lx, 5.3], [G[4] - 4.6, 5.3], .2, 0, 19.4); winrow('z', lx, 5.3, 7.4, 9.5, -1, 1); winrow('x', G.I, -8, G[4], 9.5, 1, 1);
  const bx0 = lx - 2.6, bx1 = lx + 4, bz0 = 7.4, bz1 = G.I + 2.4; for (const y of [9.1, 12.75]) k.box('white', bx0, bx1, y, y + .42, bz0, bz1);
  for (const [x, z] of [[bx0, bz0], [bx0, bz1 - .3], [bx1 - .3, bz1 - .3]]) k.box('white', x, x + .3, 9.5, 12.8, z, z + .3);
  k.wall('screen', [bx0 + .22, bz0 + .3], [bx0 + .22, bz1 - .3], .05, 9.5, 12.8); k.wall('screen', [bx0 + .3, bz1 - .22], [bx1 - .3, bz1 - .22], .05, 9.5, 12.8);
  k.box('ochre', lx - .9, G[4] + .3, 19.3, 20.7, G.I + .7, G.I + .9); k.box('ochre', lx - .9, lx - .7, 19.3, 20.7, 6.2, G.I + .9); k.box('ochre', lx - .9, G[4] + .3, 19.3, 19.5, 6.2, G.I + .9);
  // --- expressed stairs: folded white guards
  const guard = (len, y) => new S([v2(0, y - .15), v2(len * .3, y - .15), v2(len * .7, y - 1.35), v2(len, y - 1.35), v2(len, y - .15), v2(len * .74, y - .15), v2(len * .34, y + 1.05), v2(0, y + 1.05)]);
  const stair = (ox, oz, dx, dz, nx, nz, len, ys) => { for (const y of ys) {
    k.panel('white', guard(len, y), [ox + nx * .1, oz + nz * .1], [dx, dz], .2);
    const at = (u, n) => [ox + dx * u - nx * n, oz + dz * u - nz * n]; const plate = (u0, u1, n0, n1, y0, y1) => { const c = [at(u0, n0), at(u1, n0), at(u1, n1), at(u0, n1)]; const h = [y0, y1, y1, y0]; k.hexa('slab', c.map((p, i) => [p[0], h[i] - .2, p[1]]), c.map((p, i) => [p[0], h[i], p[1]])); };
    plate(0, len * .3, 0, 3.4, y, y); plate(len * .7, len, 0, 3.4, y - 1.2 - .5, y - 1.7); for (let i = 0; i < 9; i++) { const u0 = len * (.3 + .4 * i / 9), u1 = len * (.3 + .4 * (i + 1) / 9), yy = y - 1.7 * (i + 1) / 10, c = [at(u0, 0), at(u1, 0), at(u1, 1.5), at(u0, 1.5)]; k.hexa('slab', c.map((p) => [p[0], yy - .3, p[1]]), c.map((p) => [p[0], yy, p[1]]), false); }
  } };
  const ys = [3, 6, 9.4, 12.8, 16.2]; stair(ex - .3, G.F, 0, 1, -1, 0, 6.4, ys); stair(G[5] - .2, G.K, 1, 0, 0, 1, 5.6, [...ys, 19.4].slice(0, 5));
  k.box('grey', -15.2, -13.6, 0, 19.4, 1.3, 3.6); k.wall('grey', [-12, G.F], [-12, 5.3], .2, 0, 19.4); k.box('grey', 1.1, 5.1, 0, 19.4, G.K - 1.75, G.K - 1.5);
  // --- west block: north gable with the sign, zigzag west side
  k.wall('ochre', [5.1, G.K], [G[7] + .5, G.K], .3, 0, 20.7); k.wall('ochre', [G[7] + .4, G.J - 1], [G[7] + .4, G.K], .3, 0, 20.7); k.box('ochre', G[5] - 1.6, G[7] + .5, 20.5, 20.7, G.J, G.K + .9, false); k.box('ochre', G[5] - 1.6, 5.2, 19.3, 20.7, G.K + .7, G.K + .9); k.box('ochre', G[5] - 1.6, G[5] - 1.4, 19.3, 20.7, G.I, G.K + .9); k.box('ochre', G[5] - 1.6, G[7] + .5, 19.3, 19.5, G.J - 1, G.K + .9);
  zig(G[7], 1, G.D, G.H, 11, .8, 5.6, [[1.1, 3.9]]); zig(G[7], 1, G.D, G.H, 11, 9.55, 15.9, [[10, 12.5], [13.1, 15.6]]); for (const y of [5.6, 9.1, 15.9]) k.box('white', G[7] - .1, G[7] + 1.1, y, y + .48, G.D, G.J);
  for (const y of [6.1, 16.3]) { k.wall('ochre', [G[7], G.D], [G[7], G.J], .2, y, y + 3.1); winrow('z', G[7], G.D, G.H, y, 1, 10); fins('z', G[7], G.D, G.J, y, y + 3, .85, 1); }
  k.wall('ochre', [G[7], G.H], [G[7], G.J], .2, 0, 19.4); k.box('ochre', G[7] + 1, G[7] + 1.2, 19.3, 20.7, G.D - .2, G.J); k.wall('ochre', [G[6], G.D], [G[7] + 1, G.D], .22, 0, 20.7); k.wall('ochre', [G[6], G.A], [G[6], G.D], .22, 0, 20.7);
  k.box('white', G[7], G[7] + .95, 0, .8, G.D, G.H);
  // lift and stair tower
  k.box('ochre', .8, 5, 19.6, 22.8, -14.6, G.D, true); k.box('grey', .8, 3, 0, 19.6, -13.8, -11.9); for (const y of [...ys, 19.6]) for (let i = 0; i < 10; i++) k.box('slab', 3, 4.4, y - .34 * (i + 1) - .1, y - .34 * i - .1, -14.4 + i * .36, -14.04 + i * .36, false);
  // study wing
  k.wall('ochre', [G[8], G.H], [G[9], G.H], .22, 0, 4.1); k.wall('ochre', [G[9], G.H], [G[9], G.L], .22, 0, 4.1); k.wall('ochre', [G[8], G.L], [G[9], G.L], .22, 0, 4.1); k.box('ochre', G[8] - 2.6, G[9] + .2, 3.7, 4.1, G.H - .1, G.L + .2); for (let i = 0; i < 8; i++) k.wall(i % 2 ? 'ochre' : 'ochre', [G[8] + (i % 2) * .6, G.K - 1 + i * .62], [G[8] + ((i + 1) % 2) * .6, G.K - 1 + (i + 1) * .62], .14, 0, 3.7); k.wallo('ochre', [G[8], G.H], [G[8], G.K - 1], .2, 0, 3.7, [[.3, 1.4, 0, 2.2]]);
  // entrance gate and brise
  for (let x = G[4] + .2; x < G[5]; x += .22) k.box('frame', x, x + .05, 0, 2.6, G.J + .9, G.J + .95, false);
  const root = new THREE.Group(); root.add(k.finish());
  // sign
  const c = document.createElement('canvas'); c.width = 256; c.height = 1024; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.font = '600 250px Jost, "Century Gothic", sans-serif'; x.textAlign = 'center'; 'FAST'.split('').forEach((t, i) => x.fillText(t, 128, 215 + i * 250));
  const st = new THREE.CanvasTexture(c), sm = mat('plain', '#f2f2f0', { alphaMap: st, alphaTest: .5, nopoche: true }); for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 7), sm); p.position.set(7.9, 15.3, G.K + .2 + i * .04); p.castShadow = i === 3; root.add(p); }
  // --- planting and ground
  const gr = ground('grass', '#727c4a', 240, -.36); root.add(gr);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(62, 62), mat('pave', '#a59c8f', { nopoche: true, clippingPlanes: null })); path.rotation.x = -Math.PI / 2; path.position.set(0, -.34, 0); path.receiveShadow = true; root.add(path);
  const pal = [], tr = []; for (let i = 0; i < 22; i++) { const a = rnd() * 6.28, r = 46 + rnd() * 46; pal.push([Math.cos(a) * r, Math.sin(a) * r, 8 + rnd() * 6, -.4]); } for (let i = 0; i < 46; i++) { const a = i / 46 * 6.28 + rnd() * .1, r = 66 + rnd() * 44; tr.push([Math.cos(a) * r, Math.sin(a) * r, 8 + rnd() * 6, 4 + rnd() * 2.4, -.4]); }
  pal.push([-23.5, 6, 5.5, -.3], [7.4, 16.9 + 4, 4.6, -.3]); root.add(palms(pal), trees(tr, '#33482a', .7));
  const sh = []; for (let i = 0; i < 26; i++) sh.push([G[1] - 2.1 - rnd() * .7, G.A + i * .82, .55 + rnd() * .5, -.35]); for (let i = 0; i < 12; i++) sh.push([-14 + i * .8, G.I + 3.4 + rnd(), .5 + rnd() * .5, -.35]); root.add(shrubs(sh, '#5f7c4a', 'palm'));
  root.add(sheet('assets/fast-plan.webp', 1894 / 27.35, 1402 / 27.35, (947 - 980) / 27.35, (701 - 705) / 27.35, 0, .03));
  // --- air: enters low through the facades, rises through the atrium
  const N = 1500, pos = new Float32Array(N * 3), a = new Float32Array(N * 3); for (let i = 0; i < N; i++) { a[i * 3] = rnd(); a[i * 3 + 1] = rnd(); a[i * 3 + 2] = rnd(); }
  const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(pos, 3)); ag.setAttribute('s', new THREE.BufferAttribute(a, 3));
  const am = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: U.time, on: { value: 0 } },
    vertexShader: `attribute vec3 s;uniform float uTime;varying float q,k;void main(){float t=fract(s.x+uTime*(.045+.03*s.z));q=t;float side=s.y<.5?-1.:1.;float z=mix(-21.,12.,s.z);vec3 p;
      float enter=side<0.?-24.:16.;float mid=-3.16+side*mix(.2,2.2,fract(s.y*7.));if(t<.35){float u=t/.35;p=vec3(mix(enter,mid,u),mix(1.6+3.*fract(s.y*13.),2.4,u),z);}else{float u=(t-.35)/.65;p=vec3(mid+sin(u*9.+s.y*40.)*.5,2.4+u*u*24.+u*3.,z+cos(u*7.+s.x*30.)*.5);}
      k=t<.35?0.:1.;vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(210./-m.z,2.,11.);}`,
    fragmentShader: `uniform float on;varying float q,k;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.1,d)*smoothstep(0.,.08,q)*smoothstep(1.,.8,q)*on;if(a<.01)discard;vec3 c=mix(vec3(.16,.42,.95),vec3(1.,.42,.12),smoothstep(.2,.75,q));gl_FragColor=vec4(c*1.2,a*.9);}` });
  const air = new THREE.Points(ag, am); air.frustumCulled = false; air.raycast = () => {}; air.renderOrder = 6; root.add(air);
  root.rotation.y = Math.PI;
  return {
    root, air: am, place: { lat: 6.42, lon: 2.34, tz: 1, name: 'Abomey-Calavi' }, day: 330, hour: 17.55, top: 24, levels: LEVELS,
    cutAxis: { n: [0, 0, -1], from: 21, to: -23, at: -2.74 }, orbit: { t: [-3, 8, 0], r: 58, az: -.75, el: .22 }, walk: { p: [-3.2, 30], yaw: Math.PI, floor: () => 0 },
    hero: [
      { p: 0, pos: [-41, 1.5, 48], look: [-1, 11, 1], fov: 38 }, { p: .3, pos: [-43, 2.6, 41], look: [-3, 10, 1], fov: 40 },
      { p: .62, pos: [-52, 6, 9], look: [-8, 10, -3], fov: 44 }, { p: 1, pos: [-13, 2, 52], look: [-1, 10.5, 0], fov: 48 }],
    keys: [
      { p: 0, pos: [-3.2, 1.9, 28], look: [-3.2, 4, 0], fov: 60 }, { p: .16, pos: [-3.16, 1.65, 10.5], look: [-3.16, 5.4, -8], fov: 66 }, { p: .3, pos: [-3.16, 1.65, -4], look: [-3.16, 13, -8.6], fov: 80 },
      { p: .44, pos: [-20, 17, 48], look: [-3.5, 8.5, 0], fov: 42 }, { p: .6, pos: [-2.4, 8.6, 40], look: [-2.4, 9.2, 0], fov: 42 }, { p: .8, pos: [-3.0, 8.4, 35], look: [-3.4, 9.2, 0], fov: 42 }, { p: 1, pos: [-32, 12, 40], look: [-3, 9, 0], fov: 44 }],
  };
}

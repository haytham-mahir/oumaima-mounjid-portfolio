// Shared toolkit: every surface can be ink on tracing paper or built material.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

const C = (h) => new THREE.Color(h);
export const U = {
  fill: { value: -10 },          // height (m) up to which the drawing has become a building
  draw: { value: 1 },            // 0..1 how much of the ink drawing is on the sheet
  ink: { value: C('#1b2350') },
  paper: { value: C('#dfe4ec') },
  poche: { value: C('#1b2350') },
  cut: { value: 0 },
  time: { value: 0 },
  night: { value: 0 },           // 0 day .. 1 night, drives lit windows
  lineFade: { value: 1 },
};
for (const c of ['r', 'g', 'b']) U.paper.value[c] += .04; // cancels the tone-mapper's toe so paper matches the page
export const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e4);

const NOISE = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
`;
// c = albedo multiplier/colour, ht = bump height, bk = bump strength, rg = roughness
const KIND = {
  plain: '',
  stucco: `float n=fbm(vW*.55);float n2=fbm(vW*4.);c*=.80+.34*n+.10*n2;c=mix(c,c*vec3(1.05,.93,.84),smoothstep(.45,.75,fbm(vW*.9+9.)));ht=n2*.02+vn(vW*22.)*.004;bk=1.;`,
  concrete: `float n=fbm(vW*1.1);float n2=vn(vW*26.);c*=.84+.20*n+.05*n2;c*=1.-.10*smoothstep(.72,.9,vn(vW*14.));ht=n2*.004;bk=.8;`,
  wood: `vec3 q=vW*vec3(3.,3.,3.);float ax=step(.5,abs(vNW.y));float g=fbm(vec3(q.x*1.2,q.y*9.,q.z*1.2)+fbm(q*.6)*2.);float g2=fbm(vec3(q.x*.8,q.y*.8,q.z*14.));g=mix(g,g2,ax);c*=.66+.62*g;ht=g*.006;bk=.9;rg=.62;`,
  deck: `float b=fract(vL.x/.145);float id=floor(vL.x/.145);float g=fbm(vec3(id*7.,vL.y*3.,vL.z*.9)+vec3(0,0,h31(vec3(id,1,2))*9.));c*=(.62+.55*g)*(.86+.28*h31(vec3(id,3.,1.)));float e=smoothstep(0.,.05,b)*smoothstep(1.,.95,b);c*=mix(.3,1.,e);ht=e*.006;bk=1.;rg=.6;`,
  pave: `vec2 q=vW.xz/vec2(.6,.6);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q);float e=smoothstep(0.,.035,f.x)*smoothstep(1.,.965,f.x)*smoothstep(0.,.035,f.y)*smoothstep(1.,.965,f.y);float id=h31(vec3(floor(q),4.));c*=(.80+.2*id+.16*fbm(vW*2.))*mix(.62,1.,e);ht=e*.004;bk=1.;`,
  grass: `float n=fbm(vec3(vW.xz*.16,1.));float n2=vn(vec3(vW.xz*9.,2.));float n3=vn(vec3(vW.xz*38.,3.));c*=(.55+.55*n+.34*n2)*(.7+.6*n3);c=mix(c,c*vec3(1.35,1.12,.6),smoothstep(.5,.8,fbm(vec3(vW.xz*.4,7.)))*.6);ht=n3*.05+n2*.03;bk=1.;rg=1.;`,
  marble: `vec2 q=vL.xz/.8;vec2 f=fract(q);float e=smoothstep(0.,.012,f.x)*smoothstep(1.,.988,f.x)*smoothstep(0.,.012,f.y)*smoothstep(1.,.988,f.y);vec3 k=vec3(floor(q),2.);float v=fbm(vL*1.6+h31(k)*20.+fbm(vL*3.)*1.6);c*=(.82+.16*h31(k))*(1.-.30*smoothstep(.10,.0,abs(v-.5)))*mix(.6,1.,e);rg=.22+.25*fbm(vL*5.);ht=e*.002;bk=.8;`,
  water: `vec3 q=vec3(vW.xz*2.2,uTime*.35);ht=(vn(q)+.5*vn(q*2.3+4.)+.25*vn(q*5.))*.045;bk=1.;rg=.04;c*=.8+.5*vn(vec3(vW.xz*.9,uTime*.2));`,
  sea: `vec3 q=vec3(vW.xz*.16,uTime*.32);float s=vn(q)+.5*vn(q*2.7+4.)+.3*vn(q*7.);ht=s*.9;bk=.5;rg=.12;`,
  leaf: `c*=.6+.7*h31(floor(vW*3.));rg=.7;`,
  metal: `c*=.88+.2*fbm(vW*3.);rg=.45;`,
  screen: `vec2 q=vec2(vL.x+vL.z,vL.y)*9.;vec2 f=fract(q)-.5;float ho=smoothstep(.36,.28,length(f));c*=mix(1.,.5,ho);em+=vec3(1.,.93,.78)*ho*(.12+uNight*1.1);`,
  window: `vec3 k=floor(vL*vec3(.45,.3,.45)+.5);float o=step(.22,h31(k+3.));float cur=.65+.35*vn(vec3((vL.x+vL.z)*7.,vL.y*.5,1.));em+=vec3(1.,.70,.36)*uNight*o*cur*(.62+.5*h31(k));c*=1.-.6*uNight*o;rg=.08;`,
};
const mats = [];
export function mat(kind, color, o = {}) {
  const { tex, scale = 1, nopoche, bumpTex = 0, ...rest } = o;
  const m = new THREE.MeshStandardMaterial({ color, roughness: .85, metalness: 0, side: THREE.DoubleSide, clippingPlanes: [clip], clipShadows: true, ...rest });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uFill: U.fill, uPaper: U.paper, uPoche: U.poche, uCut: U.cut, uTime: U.time, uNight: U.night });
    if (tex) s.uniforms.uTex = { value: tex };
    s.vertexShader = 'varying vec3 vW;varying vec3 vNW;varying vec3 vL;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 wp_=vec4(transformed,1.);vec3 nn_=objectNormal;
      #ifdef USE_INSTANCING
      wp_=instanceMatrix*wp_;nn_=mat3(instanceMatrix)*nn_;
      #endif
      vL=wp_.xyz;vW=(modelMatrix*wp_).xyz;vNW=mat3(modelMatrix)*nn_;`);
    s.fragmentShader = `varying vec3 vW;varying vec3 vNW;varying vec3 vL;uniform float uFill,uCut,uTime,uNight;uniform vec3 uPaper,uPoche;
      ${tex ? 'uniform sampler2D uTex;' : ''}
      ${NOISE} float ht_=0.,bk_=0.,rg_=-1.;vec3 em_=vec3(0.);\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        {vec3 c=diffuseColor.rgb;float ht=0.,bk=0.,rg=-1.;vec3 em=vec3(0.);
        ${KIND[kind] || ''}
        ${tex ? `vec3 an=abs(vNW);vec2 tuv=an.y>.6?vL.xz:vec2(an.x>an.z?vL.z:vL.x,vL.y);vec3 tx=texture2D(uTex,tuv*${(1 / scale).toFixed(4)}).rgb;c*=tx*1.25;ht+=dot(tx,vec3(.33))*${(bumpTex || .012).toFixed(4)};bk=1.;` : ''}
        diffuseColor.rgb=c;ht_=ht;bk_=bk;rg_=rg;em_=em;}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nif(rg_>=0.)roughnessFactor=rg_;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if(bk_>0.){vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 R1=cross(sy,normal),R2=cross(normal,sx);float dt=dot(sx,R1)*faceDirection;
        vec3 g=sign(dt)*(dFdx(ht_)*R1+dFdy(ht_)*R2);float far=clamp(1.-length(vViewPosition)/90.,0.,1.);normal=normalize(abs(dt)*normal-g*bk_*far);}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=em_;`)
      .replace('#include <tonemapping_fragment>', `
        ${nopoche ? '' : 'if(!gl_FrontFacing&&uCut>.5)gl_FragColor=vec4(uPoche,1.);'}
        float ff=uFill-vW.y>1.?1.:smoothstep(-.35,.35,uFill-vW.y+(vn(vW*1.1)-.5)*1.2);if(ff<1.){
        vec3 pn=normalize(vNW)*(gl_FrontFacing?1.:-1.);
        vec3 pap=uPaper*(.90+.10*dot(pn,normalize(vec3(.35,.8,.45))));
        gl_FragColor.rgb=mix(pap,gl_FragColor.rgb,ff);${rest.transparent ? 'gl_FragColor.a*=mix(.35,1.,ff);' : ''}}
        #include <tonemapping_fragment>`);
  };
  m.customProgramCacheKey = () => [kind, !!tex, scale, bumpTex, !!nopoche, !!rest.transparent].join('|');
  mats.push(m);
  return m;
}
export const lineMat = new THREE.ShaderMaterial({
  uniforms: { uInk: U.ink, uDraw: U.draw, uFill: U.fill, uFade: U.lineFade },
  clipping: true, clippingPlanes: [clip], transparent: true, depthWrite: false,
  vertexShader: `#include <clipping_planes_pars_vertex>
    attribute vec2 a;varying vec2 vA;varying float vY;void main(){vA=a;vec4 w=modelMatrix*vec4(position,1.);vY=w.y;vec4 mvPosition=viewMatrix*w;
    #include <clipping_planes_vertex>
    gl_Position=projectionMatrix*mvPosition;gl_Position.z-=.0004*gl_Position.w*min(1.,20./gl_Position.w);}`,
  fragmentShader: `#include <clipping_planes_pars_fragment>
    uniform vec3 uInk;uniform float uDraw,uFill,uFade;varying vec2 vA;varying float vY;void main(){
    #include <clipping_planes_fragment>
    float t=clamp((uDraw*1.35-vA.y)/.35,0.,1.);if(vA.x>t)discard;
    float up=smoothstep(-.2,.6,vY-uFill);gl_FragColor=vec4(uInk,(up*.82+(1.-up)*.05)*uFade);if(gl_FragColor.a<.01)discard;}`,
});

// ---------- builder ----------
const V = (x, y, z) => new THREE.Vector3(x, y, z);
let seed = 7; export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const reseed = (s) => { seed = s; };

export class Kit {
  constructor(M) { this.M = M; this.g = {}; this.lp = []; this.la = []; this.root = new THREE.Group(); }
  add(key, geo, edges = true) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
    if (!g.attributes.normal) g.computeVertexNormals();
    (this.g[key] ||= []).push(g);
    if (edges) this.edge(new THREE.EdgesGeometry(g, 24).attributes.position.array);
    return this;
  }
  edge(p) {
    for (let i = 0; i < p.length; i += 6) {
      const o = rnd() * .55 + Math.min(.45, Math.max(0, p[i + 1] / 55));
      this.lp.push(p[i], p[i + 1], p[i + 2], p[i + 3], p[i + 4], p[i + 5]); this.la.push(0, o, 1, o);
    }
  }
  // b,t : four corners (counter-clockwise seen from above) bottom and top
  hexa(key, b, t, edges = true) {
    const q = [];
    const f = (a, b2, c, d) => q.push(...a, ...b2, ...c, ...a, ...c, ...d);
    // orient so that normals face outwards
    const ar = (p) => p.reduce((s, v, i) => { const w = p[(i + 1) % p.length]; return s + v[0] * w[2] - w[0] * v[2]; }, 0);
    if (ar(b) > 0) { b = [...b].reverse(); t = [...t].reverse(); }
    f(t[0], t[1], t[2], t[3]); f(b[3], b[2], b[1], b[0]);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; f(b[i], b[j], t[j], t[i]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.computeVertexNormals();
    return this.add(key, g, edges);
  }
  box(key, x0, x1, y0, y1, z0, z1, edges = true) {
    const b = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]];
    return this.hexa(key, b, b.map((p) => [p[0], y1, p[2]]), edges);
  }
  // wall between two plan points
  wall(key, a, b, th, y0, y1, edges = true) {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * th / 2, nz = dx / l * th / 2;
    const p = [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]];
    return this.hexa(key, p.map((q) => [q[0], y0, q[1]]), p.map((q) => [q[0], y1, q[1]]), edges);
  }
  // wall with rectangular openings [[start,end,sill,head],...] along its length
  wallo(key, a, b, th, y0, y1, ops, edges = true) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), P = (s) => [a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l];
    let s = 0; for (const [o0, o1, sill, head] of ops) {
      if (o0 > s) this.wall(key, P(s), P(o0), th, y0, y1, edges);
      if (sill > y0) this.wall(key, P(o0), P(o1), th, y0, sill, edges);
      if (head < y1) this.wall(key, P(o0), P(o1), th, head, y1, edges);
      s = o1;
    } if (s < l) this.wall(key, P(s), P(l), th, y0, y1, edges);
    return this;
  }
  // beam between two 3D points, square section
  beam(key, a, b, w, h = w, edges = true) {
    const A = V(...a), B = V(...b), d = B.clone().sub(A), l = d.length();
    const g = new THREE.BoxGeometry(w, h, l); const m = new THREE.Matrix4().lookAt(A, B, Math.abs(d.y / l) > .99 ? V(1, 0, 0) : V(0, 1, 0));
    m.setPosition(A.add(B).multiplyScalar(.5)); g.applyMatrix4(m); return this.add(key, g, edges);
  }
  prism(key, pts, y0, y1, edges = true) {
    const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], -p[1])));
    const g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, y0, 0);
    return this.add(key, g, edges);
  }
  // elevation polygon [u,y] extruded: plane through a with direction dir (plan unit vector), thickness along its normal
  panel(key, shape, a, dir, th, edges = true) {
    const g = new THREE.ExtrudeGeometry(shape, { depth: th, bevelEnabled: false, curveSegments: 14 }); g.translate(0, 0, -th / 2);
    const m = new THREE.Matrix4().makeBasis(V(dir[0], 0, dir[1]), V(0, 1, 0), V(-dir[1], 0, dir[0])); m.setPosition(a[0], 0, a[1]);
    g.applyMatrix4(m); return this.add(key, g, edges);
  }
  cyl(key, x, z, r0, r1, y0, y1, n = 20, edges = true) {
    const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, n); g.translate(x, (y0 + y1) / 2, z); return this.add(key, g, edges && n < 40);
  }
  lathe(key, x, y, z, pts, n = 20) { const g = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), n); g.translate(x, y, z); return this.add(key, g, false); }
  tube(key, pts, r, seg = 40, rs = 6, closed = false) {
    return this.add(key, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), closed), seg, r, rs, closed), false);
  }
  finish() {
    for (const k in this.g) {
      const me = new THREE.Mesh(mergeGeometries(this.g[k]), this.M[k]); me.name = k;
      const tr = this.M[k].transparent; me.castShadow = !tr; me.receiveShadow = !tr; if (tr) me.renderOrder = 2; this.root.add(me);
    }
    if (this.lp.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.lp, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(this.la, 2));
      const l = new THREE.LineSegments(g, lineMat); l.name = 'lines'; l.renderOrder = 3; l.raycast = () => {}; this.root.add(l);
    }
    this.g = {}; this.lp = this.la = null; return this.root;
  }
}

// ---------- planting ----------
function leafTex(type) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.strokeStyle = '#fff';
  if (type === 'palm') { // one frond: spine left to right
    x.lineWidth = 4; x.beginPath(); x.moveTo(0, 128); x.lineTo(250, 128); x.stroke();
    for (let i = 6; i < 250; i += 7) { const l = 118 * Math.sin(Math.min(1, (i + 34) / 150) * 1.57) * (1 - Math.pow(i / 262, 5)); for (const s of [-1, 1]) { x.beginPath(); x.moveTo(i, 128); x.quadraticCurveTo(i + 16, 128 + s * l * .5, i + 34, 128 + s * l); x.quadraticCurveTo(i + 22, 128 + s * l * .4, i + 6, 128); x.fill(); } }
  } else for (let i = 0; i < (type === 'big' ? 5 : 58); i++) {
    const r = type === 'big' ? 60 : 21, a = rnd() * 6.28, d = Math.sqrt(rnd()) * (type === 'big' ? 60 : 108); x.save(); x.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); x.rotate(rnd() * 6.28);
    x.beginPath(); x.ellipse(0, 0, r, r * .42, 0, 0, 6.29); x.fill(); x.restore();
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
let LT = {};
const leafMat = (type, color) => mat('leaf', color, { alphaMap: (LT[type] ||= leafTex(type)), alphaTest: .28, nopoche: true });
function instanced(geo, m, list) {
  const im = new THREE.InstancedMesh(geo, m, list.length); list.forEach((x, i) => im.setMatrixAt(i, x)); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.raycast = () => {}; return im;
}
const T = (p, r, s) => new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(...r, 'YXZ')), s);
export function palms(list, color = '#4d6b34') { // [x,z,height,y?]
  const g = new THREE.Group(), fr = new THREE.PlaneGeometry(1, .62, 8, 2); const p = fr.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) + .5; const v = p.getY(i); p.setXYZ(i, u, .32 * u - .62 * u * u - Math.abs(v) * .5, v); } fr.computeVertexNormals();
  const L = [], K = []; const tr = new THREE.CylinderGeometry(.55, 1, 1, 9, 5); tr.translate(0, .5, 0);
  for (const [x, z, h, y = 0] of list) {
    K.push(T(V(x, y, z), [0, 0, (rnd() - .5) * .08], V(.17, h, .17)));
    const n = 15; for (let i = 0; i < n; i++) L.push(T(V(x, y + h, z), [rnd() * .3 - .15, i / n * 6.283 * 2.62 + rnd() * .3, .75 - (i / n) * 1.35], V(2.3 + rnd() * .5, 2.3, 2.2)));
  }
  g.add(instanced(tr, mat('wood', '#8a7763', { nopoche: true }), K), instanced(fr, leafMat('palm', color), L)); return g;
}
export function trees(list, color = '#4f6b2f', dens = 1) { // [x,z,height,crownRadius,y?]
  const g = new THREE.Group(), K = new Kit({ t: mat('wood', '#6f5c4c', { nopoche: true }) }), L = [], q = new THREE.PlaneGeometry(1, 1);
  for (const [x, z, h, r, y = 0] of list) {
    const top = y + h * .46; K.cyl('t', x, z, h * .028 + .04, h * .018 + .02, y - .1, top, 8, false);
    const blobs = []; const nb = 7; for (let i = 0; i < nb; i++) {
      const a = i / nb * 6.28 + rnd(), d = r * (.35 + rnd() * .4), bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d, by = y + h * (.62 + rnd() * .26); blobs.push([bx, by, bz, r * (.42 + rnd() * .22)]);
      K.beam('t', [x, top - .1, z], [bx, by, bz], h * .012 + .03, h * .012 + .03, false);
    } blobs.push([x, y + h * .85, z, r * .55]);
    const n = Math.round((110 + r * 58) * dens); for (let i = 0; i < n; i++) {
      const b = blobs[i % blobs.length], u = rnd() * 2 - 1, a = rnd() * 6.283, s = Math.sqrt(1 - u * u), rr = b[3] * (.72 + rnd() * .33), k = .7 + r * .2;
      L.push(T(V(b[0] + Math.cos(a) * s * rr, b[1] + u * rr * .7, b[2] + Math.sin(a) * s * rr), [rnd() * 3, rnd() * 6.3, rnd() * 3], V(k, k, k)));
    }
  }
  g.add(K.finish(), instanced(q, leafMat('small', color), L)); return g;
}
export function shrubs(list, color = '#3f6a35', type = 'big') { // [x,z,size,y?]
  const L = [], q = new THREE.PlaneGeometry(1, 1); q.translate(0, .38, 0);
  for (const [x, z, s, y = 0] of list) for (let i = 0; i < 9; i++) { const a = rnd() * 6.283; L.push(T(V(x + Math.cos(a) * s * .22, y + rnd() * s * .25, z + Math.sin(a) * s * .22), [-.3 - rnd() * .9, a, 0], V(s, s * (.8 + rnd() * .5), s))); }
  return instanced(q, leafMat(type, color), L);
}
// ground plane that carries the original drawing while in ink, and becomes `m` once built
export function sheet(url, w, h, cx, cz, rot = 0, y = .015) {
  const t = new THREE.TextureLoader().load(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.ShaderMaterial({
    uniforms: { t: { value: t }, uFill: U.fill, uInk: U.ink, uPaper: U.paper, uDraw: U.draw }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;uniform sampler2D t;uniform vec3 uInk,uPaper;uniform float uFill,uDraw;void main(){vec3 c=texture2D(t,u).rgb;float k=1.-dot(c,vec3(.3,.59,.11));vec2 e=smoothstep(vec2(0.),vec2(.04),u)*smoothstep(vec2(1.),vec2(.96),u);
      gl_FragColor=vec4(mix(uInk,c,.25),clamp(k*1.9,0.,1.)*e.x*e.y*smoothstep(.0,.5,uDraw)*(1.-smoothstep(-1.,.4,uFill)));}`,
  });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.rotation.set(-Math.PI / 2, 0, rot, 'YXZ'); p.position.set(cx, y, cz); p.renderOrder = 1; p.raycast = () => {}; return p;
}
export function ground(kind, color, r = 260, y = -.03) {
  const p = new THREE.Mesh(new THREE.CircleGeometry(r, 48), mat(kind, color, { nopoche: true, clippingPlanes: null })); p.rotation.x = -Math.PI / 2; p.position.y = y; p.receiveShadow = true; p.name = 'ground'; return p;
}
export const texture = (u) => { const t = new THREE.TextureLoader().load(u); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.anisotropy = 8; return t; };

// ---------- sun & sky ----------
export function solar(lat, lon, tz, day, hour) {
  const r = Math.PI / 180, B = 2 * Math.PI * (day - 81) / 364, eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const dec = 23.45 * Math.sin(2 * Math.PI * (284 + day) / 365) * r, st = hour + (4 * lon + eot) / 60 - tz, H = (st - 12) * 15 * r, la = lat * r;
  const sa = Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H), alt = Math.asin(sa);
  let az = Math.acos(Math.max(-1, Math.min(1, (Math.sin(dec) - sa * Math.sin(la)) / (Math.cos(alt) * Math.cos(la))))); if (H > 0) az = 2 * Math.PI - az;
  return { alt: alt / r, az: az / r, dir: V(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt)) };
}
const KEYS = [ // altitude, zenith, horizon, sun colour, sun power, env power, night
  [-14, '#04060f', '#0c1230', '#8fa4d8', .5, .7, 1], [-5, '#1d2857', '#6a6690', '#8fa4d8', .15, .75, 1], [0, '#6a7bad', '#e9c9bd', '#ffb98a', .9, 1.15, .8],
  [6, '#7590c2', '#ecd6c6', '#ffcf9f', 2.4, 1.0, .25], [18, '#6393c8', '#d9e1e6', '#ffeccf', 3.2, 1.0, 0], [60, '#4a80c0', '#d2e1eb', '#fff6ea', 3.6, 1.05, 0]];
export function skyAt(alt) {
  let i = 0; while (i < KEYS.length - 2 && alt > KEYS[i + 1][0]) i++; const a = KEYS[i], b = KEYS[i + 1], t = Math.max(0, Math.min(1, (alt - a[0]) / (b[0] - a[0])));
  const L = (n) => a[n] + (b[n] - a[n]) * t, Q = (n) => C(a[n]).lerp(C(b[n]), t); return { zen: Q(1), hor: Q(2), sun: Q(3), power: L(4), env: L(5), night: L(6) };
}
export function makeSky() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: { zen: { value: C('#58c') }, hor: { value: C('#eee') }, sunC: { value: C('#fff') }, sun: { value: V(0, 1, 0) }, mixp: { value: 0 }, uPaper: U.paper, uTime: U.time, night: U.night, gnd: { value: C('#a39c8c') }, env: { value: 0 } },
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform vec3 zen,hor,sunC,sun,uPaper,gnd;uniform float mixp,uTime,night,env;${NOISE}
      void main(){vec3 n=normalize(d);float h=max(n.y,0.);vec3 c=mix(hor,zen,pow(smoothstep(0.,.75,h),.62));float s=max(dot(n,sun),0.);
      c+=sunC*(pow(s,9.)*.16+pow(s,90.)*.30)*(1.-night*.6);if(env<.5)c+=sunC*smoothstep(.99965,.9999,s)*2.*(1.-night);
      if(h>.01){vec3 q=vec3(n.xz/(h+.16)*1.25+uTime*.004,3.);float f=fbm(q);float cl=smoothstep(.50,.80,f)*smoothstep(.01,.18,h);vec3 cc=mix(mix(hor,vec3(1.),.45),zen*.8+.06,smoothstep(.5,.95,fbm(q*1.7+3.))*.7)*(1.-night*.86);c=mix(c,cc,cl*.72);
      float st=step(.9988,h31(floor(n*330.)))*pow(night,6.)*(1.-cl);c+=st*.5*h31(floor(n*330.)+2.);}
      if(env>.5)c=mix(c,gnd*(1.-night*.8)*.95,smoothstep(.02,-.10,n.y));
      c+=(h31(vec3(gl_FragCoord.xy,1.))-.5)/180.;
      gl_FragColor=vec4(mix(uPaper,c,mixp),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), m); s.frustumCulled = false; s.renderOrder = -10; s.raycast = () => {}; return s;
}
export { THREE, V };

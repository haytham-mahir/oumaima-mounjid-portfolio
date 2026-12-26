// Shared toolkit: every surface can be ink on tracing paper or built material.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

// phones get their own files (smaller pictures, textures and light data) and a lighter surface shader
export const PHONE = matchMedia('(pointer:coarse)').matches || /[?&]low\b/.test(location.search);
export const pic = (u) => PHONE ? u.replace('assets/', 'assets/m/') : u;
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
// Surfaces: tileable texture sets (albedo with mean .5, normal xy + roughness), metres per tile
const PBR = { render: 2.6, concrete: 2.7, plaster: 2.2, wood: .9, oak: 1.3, brick: .93, wetpave: 2.4, deck: 1.05, terrazzo: 1.1, terracotta: 1.6, pave: 2.4, marble: 2.4, grass: 1.7, fabric: .22, leather: .5 };
const KIND = {
  plain: '', leaf: `float lv=vn(vW*1.7);c*=.92+.86*lv;c=mix(c,c*vec3(1.42,1.16,.55),smoothstep(.45,.9,vn(vW*.55+4.))*.5);if(vLf>0.)c*=mix(.30,1.22,vLf);rg=.62;`,
  claustra: `{vec2 q=vec2(vL.x+vL.z,vL.y);float cr=floor(q.y/.078),fy=fract(q.y/.078),fx=fract(q.x/.24+mod(cr,2.)*.5);if(fx>.60&&fy>.10||fy<.06&&fx>.1&&fx<.5)discard;c*=.72+.5*h31(vec3(floor(q.x/.24+mod(cr,2.)*.5),cr,2.));rg=.85;}`,
  metal: `c*=.92+.14*vn(vL*3.);`,
  water: `vec3 q=vec3(vW.xz*2.2,uTime*.35);ht=(vn(q)+.5*vn(q*2.3+4.)+.25*vn(q*5.))*.045;bk=1.;rg=.04;c*=.8+.5*vn(vec3(vW.xz*.9,uTime*.2));`,
  sea: `vec3 q=vec3(vW.xz*.16,uTime*.32);float s=vn(q)+.5*vn(q*2.7+4.)+.3*vn(q*7.);ht=s*.9;bk=.5;rg=.12;`,
  screen: `vec2 q=vec2(vL.x+vL.z,vL.y)*14.;vec2 f=fract(q)-.5;float ho=smoothstep(.36,.28,length(f));if(ho>.5)discard;`,
  window: `vec3 k=floor(vL*vec3(.45,.3,.45)+.5);float o=step(.22,h31(k+3.));float cur=.65+.35*vn(vec3((vL.x+vL.z)*7.,vL.y*.5,1.));em+=vec3(1.,.70,.36)*uNight*o*cur*(.62+.5*h31(k));c*=1.-.6*uNight*o;rg=.08;`,
  lampglow: `em+=c*uLamp*GLOW;`, glass: '',
};
const ALIAS = { stucco: 'render', concrete: 'concrete', wood: 'wood', deck: 'deck', pave: 'pave', wetpave: 'pave', brick: 'brick', grass: 'grass', marble: 'marble', plaster: 'plaster', oak: 'oak', terrazzo: 'terrazzo', terracotta: 'terracotta', fabric: 'fabric', leather: 'leather' };
// ---------- loading without stutter ----------
// long jobs hand the page back every few milliseconds; `pace.ms` is how long one slice may take
export const pace = { ms: 24, next: () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }) };
let t0_ = performance.now();
export const br = () => { if (performance.now() - t0_ < pace.ms) return; const s = seed; return pace.next().then(() => { t0_ = performance.now(); seed = s; }); };
export const slice = () => { t0_ = performance.now(); };
// pictures are decoded off the main thread and handed to the graphics card one per frame by `feed`
const sets = {}, jobs = [], wait = []; let flow = false; const pull = (f) => { flow ? f() : wait.push(f); };
export const startTextures = () => { flow = true; wait.splice(0).forEach((f) => f()); };
export const feed = (R, n = 1) => { while (n-- > 0 && jobs.length) jobs.shift()(R); return jobs.length; };
export const upload = (f) => { jobs.push(f); };
export const pending = new Set(); // pictures a scene needs before it is shown
async function bitmap(u) { const r = await fetch(u); if (!r.ok) throw new Error(u); const b = await r.blob(); try { return [await createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), false]; } catch (e) { const i = new Image(); i.src = URL.createObjectURL(b); await i.decode(); return [i, true]; } }
export function picture(url, done, { tone, hold = true } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); if (tone) { x.fillStyle = tone; x.fillRect(0, 0, 1, 1); } const t = new THREE.Texture(c); t.needsUpdate = true;
  const p = bitmap(url).then(([i, flip]) => new Promise((ok) => { jobs.push((R) => { t.dispose(); t.source = new THREE.Source(i); t.flipY = flip; if (done) done(t); t.needsUpdate = true; try { R.initTexture(t); } catch (e) {} ok(); }); })).catch((e) => console.warn('[picture]', url, e.message));
  if (hold) { pending.add(p); p.then(() => pending.delete(p)); } return t;
}
// surfaces start as a flat tone and their textures follow once the first picture is up
const late = (u, k) => { const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.fillStyle = k === 'a' ? '#bbbbbb' : '#8080c0'; x.fillRect(0, 0, 1, 1); const t = new THREE.Texture(c); t.needsUpdate = true; pull(() => bitmap(u).then(([i, flip]) => jobs.push((R) => { t.dispose(); t.source = new THREE.Source(i); t.flipY = flip; t.needsUpdate = true; try { R.initTexture(t); } catch (e) {} })).catch(() => {})); return t; };
const texset = (n) => sets[n] ||= ['a', 'n'].map((k) => { const t = late(`tex/${PHONE ? 'm/' : ''}${n}_${k}.webp?v=14`, k); if (k === 'a') t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = PHONE ? 3 : 8; return t; });
Object.assign(U, { mir: { value: 0 }, lamp: { value: 0 }, lampC: { value: C('#ffc890') }, vol: { value: 0 }, volS: { value: null }, volL: { value: null }, vMin: { value: new THREE.Vector3() }, vSize: { value: new THREE.Vector3(1, 1, 1) }, vInv: { value: new THREE.Matrix4() }, vCell: { value: .3 } });
{ const mk = () => { const t = new THREE.Data3DTexture(new Uint8Array([128, 128, 128, 128]), 1, 1, 1); t.needsUpdate = true; return t; }; U.volS.value = mk(); U.volL.value = mk(); }
const GI = `
uniform highp sampler3D uVolS,uVolL;uniform float uVol,uLamp,uCell,uMir;uniform vec3 uLampC,uVMin,uVSize;uniform mat4 uVInv;
vec4 dec(vec4 s,float mx){float r=s.x*s.x*mx;return vec4(r,(s.yzw*255./252.*2.-1.)*r);}
vec2 giAt(vec3 wp,vec3 wn,out float inside){vec3 p=(uVInv*vec4(wp,1.)).xyz,n=mat3(uVInv)*wn;if(uMir>.5&&p.y<0.){p.y=-p.y;n.y=-n.y;}vec3 q=(p+n*uCell*1.-uVMin)/uVSize;vec3 e=smoothstep(vec3(-.01),vec3(.03),q)*smoothstep(vec3(1.01),vec3(.97),q);inside=e.x*e.z*smoothstep(1.02,.97,q.y)*uVol;
 vec4 s=dec(texture(uVolS,q),1.2),l=dec(texture(uVolL,q),6.);return vec2(max(.012,s.x+2.*dot(s.yzw,n)),max(0.,l.x+2.*dot(l.yzw,n)));}
`;
const mats = [];
export function mat(kind, color, o = {}) {
  const { tex, scale = 1, nopoche, bumpTex = 0, local, tile, rough = 1, nrm = 1, stain = 0, glow = 2, ...rest } = o;
  const set = !tex && ALIAS[kind] && texset(ALIAS[kind]), per = tile || PBR[ALIAS[kind]];
  const m = new THREE.MeshStandardMaterial({ color, roughness: .85, metalness: 0, side: THREE.DoubleSide, clippingPlanes: [clip], clipShadows: true, ...rest });
  if (kind === 'glass') m.transparent = true;
  m.userData.alb = m.color;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uFill: U.fill, uPaper: U.paper, uPoche: U.poche, uCut: U.cut, uTime: U.time, uNight: U.night, uVolS: U.volS, uVolL: U.volL, uVol: U.vol, uLamp: U.lamp, uLampC: U.lampC, uVMin: U.vMin, uVSize: U.vSize, uVInv: U.vInv, uCell: U.vCell, uMir: U.mir });
    if (tex) s.uniforms.uTex = { value: tex }; if (set) { s.uniforms.uTA = { value: set[0] }; s.uniforms.uTN = { value: set[1] }; }
    s.vertexShader = `attribute float ga,aid;varying vec3 vW;varying vec3 vNW;varying vec3 vL;varying vec3 vNL;varying float vG;${kind === 'leaf' ? 'attribute vec4 lf;varying float vLf;' : ''}\n` + s.vertexShader.replace('#include <defaultnormal_vertex>', kind === 'leaf' ? '#include <defaultnormal_vertex>\nvLf=dot(lf.xyz,lf.xyz)>.01?lf.w:0.;if(vLf>0.)transformedNormal=normalMatrix*lf.xyz;' : '#include <defaultnormal_vertex>').replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 wp_=vec4(transformed,1.);vec3 nn_=objectNormal;vL=transformed;vNL=objectNormal;vG=ga;
      #ifdef USE_INSTANCING
      wp_=instanceMatrix*wp_;nn_=mat3(instanceMatrix)*nn_;${local ? 'vL+=fract(aid*vec3(.37,.61,.83))*3.;' : 'vL=wp_.xyz;vNL=nn_;'}
      #endif
      vW=(modelMatrix*wp_).xyz;vNW=mat3(modelMatrix)*nn_;`);
    s.fragmentShader = `${kind === 'leaf' ? 'varying float vLf;' : ''}varying vec3 vW;varying vec3 vNW;varying vec3 vL;varying vec3 vNL;varying float vG;uniform float uFill,uCut,uTime,uNight;uniform vec3 uPaper,uPoche;
      ${tex ? 'uniform sampler2D uTex;' : ''}${set ? 'uniform sampler2D uTA,uTN;' : ''}
      ${NOISE}${GI} float ht_=0.,bk_=0.,rg_=-1.;vec3 em_=vec3(0.);vec2 uv_=vec2(0.);vec3 tn_=vec3(0.);\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        {vec3 c=diffuseColor.rgb;float ht=0.,bk=0.,rg=-1.;vec3 em=vec3(0.);
        ${(KIND[kind] || '').replace('GLOW', glow.toFixed(2))}
        ${set ? `vec3 an=abs(vNL);int ax=an.y>an.x&&an.y>an.z?1:(an.x>an.z?0:2);vec2 t=ax==1?vL.xz:(ax==0?vL.zy:vL.xy);int g=int(vG+.5);if((ax==1&&g==2)||(ax==0&&g==1)||(ax==2&&g==1))t=t.yx;
          uv_=t/${per.toFixed(3)};vec3 ta=texture2D(uTA,uv_).rgb;${/grass|render|pave|concrete|terracotta/.test(ALIAS[kind]) ? `float fd2=smoothstep(7.,34.,length(vViewPosition));if(fd2>0.)ta=mix(ta,mix(vec3(.5),texture2D(uTA,mat2(.8,.6,-.6,.8)*uv_*.173).rgb,.55)${PHONE ? '' : '*(.75+.5*vn(vL*.11))'},fd2);` : ''}${ALIAS[kind] === 'grass' ? `{float w1=vn(vec3(vL.xz*.035,1.)),w2=vn(vec3(vL.xz*.16,5.)),w3=vn(vec3(vL.xz*.9,9.));c=mix(c,c*vec3(1.34,1.10,.62),smoothstep(.42,.78,w1*.65+w2*.35)*.75);c=mix(c,vec3(.29,.22,.145),smoothstep(.66,.82,w2*.6+w3*.4)*.55);c*=.80+.34*w1;}` : ''}tn_=texture2D(uTN,uv_).rgb;float mac=${PHONE ? '1.' : '.88+.24*vn(vL*.42+3.)'};c*=ta*2.*mac;rg=clamp(tn_.b*${rough.toFixed(2)},.05,1.);
          ${stain && PHONE ? `c*=mix(1.-${stain.toFixed(2)},1.,smoothstep(-.3,.6,vW.y));` : stain ? `float st=fbm(vec3(vL.x*2.6,vL.y*.22,vL.z*2.6));c*=1.-${stain.toFixed(2)}*smoothstep(.48,.78,st)*(1.-an.y);c*=mix(1.-${stain.toFixed(2)},1.,smoothstep(-.3,.5,vW.y+.4*vn(vL*2.)));` : ''}` : ''}
        ${kind === 'wetpave' ? `{float pd=smoothstep(.40,.66,.55*vn(vec3(vL.xz*.17,3.))+.32*vn(vec3(vL.xz*.6,7.))+.2*(1.-ta.r)),fr=pow(1.-abs(normalize(vViewPosition).y*0.+dot(normalize(vNormal),normalize(vViewPosition))),3.);c*=mix(.74,.40,pd);rg=mix(rg*.62,.05,pd);tn_.xy=mix(tn_.xy,vec2(.5),pd*.86);${o.transparent ? 'diffuseColor.a=1.-(.10+.62*pd)*(.16+.84*fr);' : ''}}` : ''}
        ${tex ? `vec3 an=abs(vNW);vec2 tuv=an.y>.6?vL.xz:vec2(an.x>an.z?vL.z:vL.x,vL.y);vec3 tx=texture2D(uTex,tuv*${(1 / scale).toFixed(4)}).rgb;c*=tx*1.25;ht+=dot(tx,vec3(.33))*${(bumpTex || .012).toFixed(4)};bk=1.;` : ''}
        diffuseColor.rgb=c;ht_=ht;bk_=bk;rg_=rg;em_=em;}
        ${kind === 'glass' ? 'float fr_=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),4.);diffuseColor.a=mix(diffuseColor.a,.8,fr_);' : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nif(rg_>=0.)roughnessFactor=rg_;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${kind === 'leaf' ? 'if(vLf>0.)normal=normalize(vNormal);' : ''}vec3 gn_=normal;
        ${set ? `{vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 s0=dFdx(uv_),s1=dFdy(uv_);vec3 N=normal,q1p=cross(q1,N),q0p=cross(N,q0);vec3 Tt=q1p*s0.x+q0p*s1.x,Bb=q1p*s0.y+q0p*s1.y;float dt=max(dot(Tt,Tt),dot(Bb,Bb));float sc=dt==0.?0.:faceDirection*inversesqrt(dt);vec2 xy=(tn_.rg*2.-1.)*${nrm.toFixed(2)};float fd=clamp(1.3-length(vViewPosition)/60.,0.,1.);normal=normalize(N+(Tt*sc*xy.x+Bb*sc*xy.y)*fd);}` : ''}
        if(bk_>0.){vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 R1=cross(sy,normal),R2=cross(normal,sx);float dt=dot(sx,R1)*faceDirection;
        vec3 g=sign(dt)*(dFdx(ht_)*R1+dFdy(ht_)*R2);float far=clamp(1.-length(vViewPosition)/90.,0.,1.);normal=normalize(abs(dt)*normal-g*bk_*far);}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=em_;`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        #if defined(USE_ENVMAP)&&defined(RE_IndirectSpecular)
        {vec3 wn=inverseTransformDirection(normal,viewMatrix),wg=inverseTransformDirection(gn_,viewMatrix);float in_;vec2 g=giAt(vW+wg*.02,wn,in_);float op=.5+.5*wn.y+.10*(.5-.5*wn.y);float vis=mix(1.,clamp(g.x/max(op,.12),0.,1.25),in_);
        vec3 rd=inverseTransformDirection(reflect(-geometryViewDir,normal),viewMatrix);${PHONE ? 'vec2 r=g;' : 'float i2;vec2 r=giAt(vW+wg*.12,rd,i2);'}float vr=mix(1.,clamp(r.x*1.5-.04,0.,1.),in_);
        iblIrradiance=mix(vec3(dot(iblIrradiance,vec3(.3,.59,.11))),iblIrradiance,.5)*vis;radiance*=vr;vec3 lc=uLampC*uLamp;iblIrradiance+=lc*g.y*in_*PI;radiance+=lc*r.y*in_*(.35+.65*material.roughness);}
        #endif`)
      .replace('#include <tonemapping_fragment>', `
        ${nopoche ? '' : 'if(!gl_FrontFacing&&uCut>.5)gl_FragColor=vec4(uPoche,1.);'}
        float ff=uFill-vW.y>1.?1.:smoothstep(-.35,.35,uFill-vW.y+(vn(vW*1.1)-.5)*1.2);if(ff<1.){
        vec3 pn=normalize(vNW)*(gl_FrontFacing?1.:-1.);
        vec3 pap=uPaper*(.90+.10*dot(pn,normalize(vec3(.35,.8,.45))));
        gl_FragColor.rgb=mix(pap,gl_FragColor.rgb,ff);${m.transparent ? 'gl_FragColor.a*=mix(.35,1.,ff);' : ''}}
        #include <tonemapping_fragment>`);
  };
  m.customProgramCacheKey = () => ['v2', kind, !!tex, scale, bumpTex, !!nopoche, m.transparent, !!local, tile, rough, nrm, stain, glow].join('|');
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
  constructor(M, fx) { this.M = M; this.g = {}; this.lp = []; this.la = []; this.root = new THREE.Group(); this.fx = fx || { solids: [], doors: [], props: [], lamps: [], spots: [] }; this.ghost = false; }
  soft(f) { const o = this.ghost; this.ghost = true; f(); this.ghost = o; return this; } // seen, not felt
  ramp(b, t) { const k = new Kit({}); k.fx = this.fx; k.hexa('_', b, t, false); return this; } // felt, not seen
  add(key, geo, edges = true) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!this.ghost) this.fx.solids.push(g.attributes.position.array);
    { g.computeBoundingBox(); const d = g.boundingBox.getSize(new THREE.Vector3()), a = d.x >= d.y && d.x >= d.z ? 0 : d.y >= d.z ? 1 : 2; g.setAttribute('ga', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(a), 1)); }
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
  // the same, a piece at a time
  async finishSoft() { for (const k in this.g) { this.g[k] = [mergeGeometries(this.g[k])]; await br(); } return this.finish(); }
  finish() {
    for (const k in this.g) {
      if (!this.M[k]) throw new Error('no material ' + k);
      const me = new THREE.Mesh(this.g[k].length === 1 ? this.g[k][0] : mergeGeometries(this.g[k]), this.M[k]); me.name = k;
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
function leafTex(type) { // painted leaves: two-tone blade, midrib and veins
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); const L = (v) => `rgb(${v},${v},${v})`;
  const blade = (px, py, r, w, a, v) => { x.save(); x.translate(px, py); x.rotate(a); for (const s of [1, -1]) { x.fillStyle = L(v * (s > 0 ? 1 : .8) | 0); x.beginPath(); x.moveTo(-r, 0); x.bezierCurveTo(-r * .5, s * w * 1.25, r * .35, s * w * 1.15, r, 0); x.closePath(); x.fill(); } x.strokeStyle = L(Math.min(255, v * 1.18) | 0); x.lineWidth = Math.max(1, r * .035); x.beginPath(); x.moveTo(-r * 1.12, 0); x.lineTo(r * .92, 0); x.stroke(); x.lineWidth *= .5; x.globalAlpha = .55; for (let i = -3; i < 4; i++) for (const s of [1, -1]) { x.beginPath(); x.moveTo(i * r * .22, 0); x.lineTo(i * r * .22 + r * .2, s * w * .72); x.stroke(); } x.restore(); };
  if (type === 'palm') { x.strokeStyle = L(205); x.lineWidth = 7; x.beginPath(); x.moveTo(0, 256); x.lineTo(500, 256); x.stroke(); for (let i = 12; i < 496; i += 11) { const l = 236 * Math.sin(Math.min(1, (i + 68) / 300) * 1.57) * (1 - Math.pow(i / 530, 5)); for (const s of [-1, 1]) { x.fillStyle = L(150 + rnd() * 90 | 0); x.beginPath(); x.moveTo(i, 256); x.quadraticCurveTo(i + 32, 256 + s * l * .5, i + 66, 256 + s * l); x.quadraticCurveTo(i + 40, 256 + s * l * .4, i + 10, 256); x.fill(); } } }
  else if (type === 'big') for (let i = 0; i < 5; i++) blade(256 + Math.cos(i * 1.257) * 105, 256 + Math.sin(i * 1.257) * 105, 128, 50, i * 1.257, 165 + rnd() * 80);
  else { x.strokeStyle = L(96); x.lineWidth = 4; for (let i = 0; i < 9; i++) { const a = i * .7 + rnd() * .4; x.beginPath(); x.moveTo(256, 256); x.quadraticCurveTo(256 + Math.cos(a) * 90, 256 + Math.sin(a) * 90, 256 + Math.cos(a + .3) * 205, 256 + Math.sin(a + .3) * 205); x.stroke(); } for (let i = 0; i < 120; i++) { const a = rnd() * 6.28, d = Math.sqrt(rnd()) * 218; blade(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, 25 + rnd() * 9, 9.5, rnd() * 6.28, 128 + rnd() * 120); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
let LT = {};
const leafMat = (type, color) => mat('leaf', color, { map: (LT[type] ||= leafTex(type)), alphaTest: .3, nopoche: true });
function instanced(geo, m, list) {
  const im = new THREE.InstancedMesh(geo, m, list.length); list.forEach((x, i) => im.setMatrixAt(i, x)); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.raycast = () => {}; im.userData.plant = 1; return im;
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
// every card of leaves knows which way is out of the crown, so the whole tree takes the sun like a volume
const leafy = (q, L, N) => { q.setAttribute('lf', new THREE.InstancedBufferAttribute(new Float32Array(N), 4)); return q; };
export function trees(list, color = '#4f6b2f', dens = 1) { // [x,z,height,crownRadius,y?]
  const g = new THREE.Group(), K = new Kit({ t: mat('wood', '#75655a', { nopoche: true }) }), L = [], N = [], q = new THREE.PlaneGeometry(1, 1);
  for (const [x, z, h, r, y = 0] of list) {
    const top = y + h * .46; K.cyl('t', x, z, h * .028 + .04, h * .018 + .02, y - .1, top, 8, false);
    const blobs = []; const nb = 9; for (let i = 0; i < nb; i++) {
      const a = i / nb * 6.28 + rnd(), d = r * (.35 + rnd() * .4), bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d, by = y + h * (.56 + rnd() * .30); blobs.push([bx, by, bz, r * (.34 + rnd() * .24)]);
      K.beam('t', [x, top - .1, z], [bx, by, bz], h * .012 + .03, h * .012 + .03, false);
    } blobs.push([x, y + h * .85, z, r * .55]);
    const n = Math.round((120 + r * 78) * dens * (PHONE ? .8 : 1.25)), cy = y + h * .66; for (let i = 0; i < n; i++) {
      const b = blobs[i % blobs.length], u = rnd() * 2 - 1, a = rnd() * 6.283, s = Math.sqrt(1 - u * u), dp = Math.pow(rnd(), .45), rr = b[3] * (.35 + dp * .75), k = (.52 + r * .15) * (.8 + rnd() * .4), dx = b[0] + Math.cos(a) * s * rr - x, dy = (b[1] + u * rr * .7 - cy) * 1.25 + r * .25, dz = b[2] + Math.sin(a) * s * rr - z, dl = Math.hypot(dx, dy, dz) || 1; N.push(dx / dl * .7 + Math.cos(a) * s * .5, dy / dl * .7 + u * .5, dz / dl * .7 + Math.sin(a) * s * .5, Math.max(.02, Math.min(1, dl / r * .55 + dp * .35 + u * .16)));
      L.push(T(V(b[0] + Math.cos(a) * s * rr, b[1] + u * rr * .7, b[2] + Math.sin(a) * s * rr), [rnd() * 3, rnd() * 6.3, rnd() * 3], V(k, k, k)));
    }
  }
  g.add(K.finish(), instanced(leafy(q, L, N), leafMat('small', color), L)); return g;
}
// a painted wood along the horizon, so a lawn ends in trees and not in a line
export function treeline(r = 215, h = 15, color = '#5b6b4a', y = -.4) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 128; const x = c.getContext('2d'); for (let l = 0; l < 3; l++) for (let i = 0; i < 230; i++) { const px = rnd() * 2048, s = 14 + rnd() * 24, py = 128 - (l === 0 ? 50 : l === 1 ? 30 : 12) - rnd() * 22; for (let j = 0; j < 26; j++) { const a = rnd() * 6.28, d = Math.sqrt(rnd()) * s, v = 95 + l * 28 - Math.sin(a) * d / s * 46 + rnd() * 26 | 0; x.fillStyle = `rgb(${v},${v},${v * .96 | 0})`; for (const o of [0, -2048, 2048]) { x.beginPath(); x.ellipse(px + Math.cos(a) * d + o, py + Math.sin(a) * d * .8, 2.6 + rnd() * 4, 2 + rnd() * 3.4, a, 0, 6.3); x.fill(); } } } x.fillStyle = '#6a6a66'; x.fillRect(0, 96, 2048, 32);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(3, 1); t.anisotropy = 4; const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 72, 1, true), mat('plain', color, { map: t, alphaTest: .4, nopoche: true, clippingPlanes: null, roughness: 1 })); m.position.y = y + h / 2; m.raycast = () => {}; m.name = 'far'; m.receiveShadow = false; m.userData.nobake = 1; return m;
}
export function shrubs(list, color = '#3f6a35', type = 'big') { // [x,z,size,y?]
  const L = [], N = [], q = new THREE.PlaneGeometry(1, 1); q.translate(0, .38, 0);
  for (const [x, z, s, y = 0] of list) for (let i = 0; i < 9; i++) { const a = rnd() * 6.283, up = rnd(); N.push(Math.sin(a) * .6, .75, Math.cos(a) * .6, .35 + up * .6); L.push(T(V(x + Math.cos(a) * s * .22, y + rnd() * s * .25, z + Math.sin(a) * s * .22), [-.3 - rnd() * .9, a, 0], V(s, s * (.8 + rnd() * .5), s))); }
  return instanced(leafy(q, L, N), leafMat(type, color), L);
}
// ground plane that carries the original drawing while in ink, and becomes `m` once built
export function sheet(url, w, h, cx, cz, rot = 0, y = .015) {
  const t = picture(pic(url)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.ShaderMaterial({
    uniforms: { t: { value: t }, uFill: U.fill, uInk: U.ink, uPaper: U.paper, uDraw: U.draw }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;uniform sampler2D t;uniform vec3 uInk,uPaper;uniform float uFill,uDraw;void main(){vec3 c=texture2D(t,u).rgb;float k=1.-dot(c,vec3(.3,.59,.11));vec2 e=smoothstep(vec2(0.),vec2(.04),u)*smoothstep(vec2(1.),vec2(.96),u);
      gl_FragColor=vec4(mix(uInk,c,.25),clamp(k*1.9,0.,1.)*e.x*e.y*smoothstep(.0,.5,uDraw)*(1.-smoothstep(-1.,.4,uFill)));}`,
  });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.rotation.set(-Math.PI / 2, 0, rot, 'YXZ'); p.position.set(cx, y, cz); p.renderOrder = 1; p.raycast = () => {}; return p;
}
export function ground(kind, color, r = 260, y = -.03) {
  const g = new THREE.CircleGeometry(r, 48); g.rotateX(-Math.PI / 2); const p = new THREE.Mesh(g, mat(kind, color, { nopoche: true, clippingPlanes: null })); p.position.y = y; p.receiveShadow = true; p.name = 'ground'; return p;
}
export const texture = (u) => { const t = picture(pic(u)); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.anisotropy = 8; return t; };

// ---------- moving air: fine streaks that follow a path, cool blue to warm ----------
// paths: [{ p: [[x,y,z] x2..6], n: streaks, sp: spread m, h: [heat at start, heat at end], v: speed }]
export function airflow(paths) {
  const n = paths.reduce((s, q) => s + Math.round(q.n * (PHONE ? .55 : 1)), 0), P = Array.from({ length: 6 }, () => new Float32Array(n * 3)), S = new Float32Array(n * 4), H = new Float32Array(n * 2); let o = 0;
  for (const q of paths) for (let i = Math.round(q.n * (PHONE ? .55 : 1)); i--; o++) { const sp = q.sp ?? .8, d = [(rnd() - .5) * 2, (rnd() - .5) * 2, (rnd() - .5) * 2], l = q.p.length - 1; for (let j = 0; j < 6; j++) { const t = j / 5 * l, a = Math.min(l - 1, Math.floor(t)), f = t - a, w = (Array.isArray(sp) ? sp : [sp, sp * .6, sp]); for (let c = 0; c < 3; c++) P[j][o * 3 + c] = q.p[a][c] * (1 - f) + q.p[a + 1][c] * f + d[c] * w[c] + (rnd() - .5) * w[c] * .35; } S.set([rnd(), (q.v || 1) * (.75 + rnd() * .5), rnd(), .6 + rnd() * .8], o * 4); H.set(q.h || [0, .3], o * 2); }
  const g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1, 8, 1); g.index = b.index; g.setAttribute('position', b.attributes.position); P.forEach((a, i) => g.setAttribute('p' + i, new THREE.InstancedBufferAttribute(a, 3))); g.setAttribute('s', new THREE.InstancedBufferAttribute(S, 4)); g.setAttribute('h', new THREE.InstancedBufferAttribute(H, 2)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: U.time, on: { value: 0 } },
    vertexShader: `attribute vec3 p0,p1,p2,p3,p4,p5;attribute vec4 s;attribute vec2 h;uniform float uTime;varying vec2 u;varying float q,k;
      vec3 cr(vec3 a,vec3 b,vec3 c,vec3 d,float t){return .5*(2.*b+(c-a)*t+(2.*a-5.*b+4.*c-d)*t*t+(3.*b-a-3.*c+d)*t*t*t);}
      vec3 at(float t){float x=clamp(t,0.,1.)*5.;vec3 r=x<1.?cr(p0*2.-p1,p0,p1,p2,x):x<2.?cr(p0,p1,p2,p3,x-1.):x<3.?cr(p1,p2,p3,p4,x-2.):x<4.?cr(p2,p3,p4,p5,x-3.):cr(p3,p4,p5,p5*2.-p4,x-4.);return r+vec3(sin(t*19.+s.z*40.),sin(t*23.+s.z*70.)*.6,cos(t*17.+s.z*30.))*.07*s.w;}
      void main(){float t=fract(s.x+uTime*.075*s.y)*1.12-.06;q=t;u=vec2(position.x+.5,position.y*2.);k=mix(h.x,h.y,clamp(t,0.,1.));float l=.055*s.w,a=t+(position.x)*l;vec4 A=modelViewMatrix*vec4(at(a-.004),1.),B=modelViewMatrix*vec4(at(a+.004),1.),M=modelViewMatrix*vec4(at(a),1.);vec2 d=B.xy/-B.z-A.xy/-A.z;d=length(d)<1e-6?vec2(1.,0.):normalize(d);float w=clamp(.030*s.w,-M.z*.0017,-M.z*.0042);M.xy+=vec2(-d.y,d.x)*position.y*2.*w;gl_Position=projectionMatrix*M;}`,
    fragmentShader: `uniform float on;varying vec2 u;varying float q,k;void main(){if(on<.01)discard;float a=(1.-u.y*u.y)*smoothstep(0.,.85,u.x)*smoothstep(1.,.9,u.x)*smoothstep(0.,.1,q)*smoothstep(1.,.86,q)*on;if(a<.01)discard;vec3 c=mix(vec3(.10,.42,1.),vec3(1.,.36,.06),smoothstep(.1,.9,k));gl_FragColor=vec4(mix(c,vec3(1.),.12*u.x)*1.1,a);
      #include <colorspace_fragment>
      }` });
  const e = new THREE.Mesh(g, m); e.frustumCulled = false; e.raycast = () => {}; e.renderOrder = 6; e.castShadow = false; e.userData.nobake = 1; return e;
}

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
export { V };

// ---- real blades of grass, a patch that follows the camera
export function makeGrass({ y = 0, c = '#6f7f45', rect = [0, 0, 31.2, 31.2], ring = [0, 0, 0] } = {}) {
  const N = 52000, S = 30, g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1, 1, 3); b.translate(0, .5, 0); g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('normal', b.attributes.normal); const a = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) a[i] = Math.random(); g.setAttribute('r', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = N;
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .75, side: THREE.DoubleSide }), u = { uAt: { value: new THREE.Vector2() }, uTime: U.time, uC: { value: new THREE.Color(c) }, uRect: { value: new THREE.Vector4(...rect) }, uRing: { value: new THREE.Vector3(...ring) } }; m.userData.u = u;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = 'attribute vec4 r;uniform vec2 uAt;uniform float uTime;uniform vec3 uC,uRing;uniform vec4 uRect;varying vec3 vC;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(vec3((r.z-.5)*.7,1.,(r.w-.5)*.7));').replace('#include <begin_vertex>', `vec2 q=(r.xy-.5)*${S.toFixed(1)};q=uAt+mod(q-uAt+${(S / 2).toFixed(1)},${S.toFixed(1)})-${(S / 2).toFixed(1)};float d=length(q-uAt),k=smoothstep(${(S * .49).toFixed(1)},${(S * .2).toFixed(1)},d);
    vec2 e=abs(q-uRect.xy)-uRect.zw;if(max(e.x,e.y)<0.)k=0.;if(uRing.z>0.){float l=distance(q,vec2(0.,uRing.x));if(l>uRing.y&&l<uRing.z)k=0.;}
    float h=(.035+.075*r.z)*k,t=position.y,an=r.w*6.283;float w=sin(uTime*1.7+q.x*.6+q.y*.4)*.25+sin(uTime*3.1+q.x*2.)*.1;vec3 transformed=vec3(q.x+cos(an)*position.x*.0085*(1.-t*.85)+(cos(an*3.)*.5+w*.35)*h*t*t,h*t+${y.toFixed(3)},q.y+sin(an)*position.x*.0085*(1.-t*.85)+sin(an*3.)*.5*h*t*t);vC=uC*(.35+1.15*t)*(.75+.5*r.x)*mix(vec3(1.),vec3(1.5,1.2,.6),step(.86,r.y)*.8);`);
    s.fragmentShader = 'varying vec3 vC;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=vC;'); };
  const e = new THREE.Mesh(g, m); e.frustumCulled = false; e.receiveShadow = true; e.raycast = () => {}; return e;
}

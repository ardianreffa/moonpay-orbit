
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
{
const $ = id => document.getElementById(id);
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true, preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
camera.position.set(0, 0.6, 10.5); camera.lookAt(0, 0, 0);
scene.add(new THREE.AmbientLight(0xbfa6ff, 0.6));
const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-4, 6, 6); scene.add(key);
const rim = new THREE.PointLight(0x9b5cff, 30, 20); rim.position.set(3, -2, -2); scene.add(rim);

function canvasTex(w, h, draw){
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const glowTex = canvasTex(256, 256, (g, w) => {
  const r = g.createRadialGradient(w/2, w/2, 0, w/2, w/2, w/2);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, w);
});
function glow(color, size, opacity=1){
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex, color, transparent:true, opacity, blending:THREE.AdditiveBlending, depthWrite:false}));
  s.scale.set(size, size, 1); return s;
}
function symbol(ch, color, font='700 150px Arial, sans-serif'){
  return canvasTex(256, 256, (g, w) => {
    g.shadowColor = color; g.shadowBlur = 30; g.fillStyle = '#fff';
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(ch, w/2, w/2 + 8); g.fillText(ch, w/2, w/2 + 8);
  });
}

/* planet: aurora core inside a thin glass shell */
const aurora = new THREE.ShaderMaterial({
  uniforms:{t:{value:0}},
  vertexShader:'varying vec3 p; varying vec3 n; varying vec3 v; void main(){ p = position; vec4 mv = modelViewMatrix*vec4(position,1.); n = normalize(normalMatrix*normal); v = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
  fragmentShader:`
    uniform float t; varying vec3 p; varying vec3 n; varying vec3 v;
    float h(vec3 q){ return fract(sin(dot(q, vec3(12.9898,78.233,37.719)))*43758.5453); }
    float noise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
      return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
    float fbm(vec3 x){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*noise(x); x*=2.03; a*=.5; } return s; }
    void main(){
      vec3 q = normalize(p);
      vec3 r = vec3(q.x*.8 - q.y*.6, q.x*.6 + q.y*.8, q.z);
      float warp = fbm(q*1.3 + vec3(0., t*.05, t*.02));
      float streak = fbm(vec3(r.x*4.5 + warp*2.2, r.y*.55 - t*.12, r.z*4.5 + warp));
      float curtain = smoothstep(.42, .82, streak);
      float sheen = pow(smoothstep(.58, .92, streak), 2.2);
      float big = smoothstep(.35, .75, fbm(vec3(r.x*1.4 + t*.03, r.y*.8 - t*.05, r.z*1.4)));
      vec3 col = mix(vec3(.012,.006,.04), vec3(.09,.04,.26), big);
      col = mix(col, vec3(.5,.16,1.), curtain * (.45 + .55*big));
      col += vec3(.85,.72,1.) * sheen * .65;
      col += vec3(.5,.16,1.) * pow(1. - max(dot(n, v), 0.), 2.) * .25;
      gl_FragColor = vec4(col, 1.);
    }`
});
const core = new THREE.Mesh(new THREE.SphereGeometry(1.3, 96, 96), aurora); scene.add(core);
const shell = new THREE.Mesh(new THREE.SphereGeometry(1.42, 96, 96), new THREE.MeshPhysicalMaterial({
  color:0xffffff, transmission:1, thickness:.15, roughness:.03, ior:1.25, iridescence:.45, iridescenceIOR:1.3, clearcoat:1, clearcoatRoughness:.04
}));
scene.add(shell);
const rimMat = new THREE.ShaderMaterial({transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
  vertexShader:'varying vec3 n; varying vec3 v; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); n = normalize(normalMatrix*normal); v = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
  fragmentShader:'varying vec3 n; varying vec3 v; void main(){ float f = pow(1.-max(dot(n,v),0.), 3.); gl_FragColor = vec4(vec3(.84,.72,1.)*f*.8, f*.8); }'});
scene.add(new THREE.Mesh(new THREE.SphereGeometry(1.44, 96, 96), rimMat));
const halo = glow(0x7b2ff7, 6.4, .5); halo.position.z = -1.5; scene.add(halo);

/* orbit plane with chrome rings */
const orbit = new THREE.Group(); orbit.rotation.set(-1.18, 0, .22); scene.add(orbit);
const HOME = new THREE.Euler(-1.18, 0, .22);
const tiltTarget = new THREE.Quaternion().setFromEuler(HOME);
let tiltWait = 0, tiltOn = false;
function tiltStep(dt, lv){
  if(lv < 1){ orbit.quaternion.slerp(tiltTarget.setFromEuler(HOME), Math.min(1, dt*1.5)); return; }
  if(!tiltOn){ tiltOn = true; feed('🌀 Orbit is shifting', true); AU.shift(); }
  tiltWait -= dt;
  if(tiltWait <= 0){
    const a = .25 + lv*.12;
    tiltTarget.setFromEuler(new THREE.Euler(HOME.x + (Math.random()-.5)*2*a, (Math.random()-.5)*2*a*.8, HOME.z + (Math.random()-.5)*2*a*1.4));
    tiltWait = 4.5 - lv*.6 + Math.random()*2;
  }
  orbit.quaternion.slerp(tiltTarget, Math.min(1, dt*(.35 + lv*.2)));
}
const chromeMat = new THREE.MeshStandardMaterial({color:0xf2eeff, metalness:1, roughness:.08});
const LANES = [2.35, 3.25];
LANES.forEach((r, i) => orbit.add(new THREE.Mesh(new THREE.TorusGeometry(r, i ? .035 : .028, 24, 220), chromeMat)));

/* player */
const xrayTexP = canvasTex(128, 128, (g, w) => {
  g.strokeStyle = '#fff'; g.lineWidth = 7; g.setLineDash([14, 9]);
  g.beginPath(); g.arc(w/2, w/2, w/2 - 8, 0, Math.PI*2); g.stroke();
  g.setLineDash([]); g.fillStyle = '#fff'; g.beginPath(); g.arc(w/2, w/2, 16, 0, Math.PI*2); g.fill();
});
const player = new THREE.Group();
const ballMat = new THREE.MeshPhysicalMaterial({color:0x8a3ff0, metalness:.25, roughness:.12, clearcoat:1, clearcoatRoughness:.03, iridescence:.5, sheen:1, sheenColor:new THREE.Color(0xd9b8ff), emissive:0xff3b1a, emissiveIntensity:0});
const ball = new THREE.Mesh(new THREE.SphereGeometry(.25, 48, 48), ballMat); player.add(ball);
const pGlow = glow(0xa66bff, 1.3, .7); player.add(pGlow);
const bubble = new THREE.Mesh(new THREE.SphereGeometry(.44, 48, 48), new THREE.MeshPhysicalMaterial({color:0xa8ffd8, transmission:1, thickness:.2, roughness:.04, iridescence:1, transparent:true, opacity:.85}));
player.add(bubble);
const magnetRing = new THREE.Mesh(new THREE.TorusGeometry(.62, .015, 12, 80), new THREE.MeshBasicMaterial({color:0xc9a6ff, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false}));
player.add(magnetRing);
const pX = new THREE.Sprite(new THREE.SpriteMaterial({map:xrayTexP, color:0xd9b8ff, transparent:true, opacity:0, depthTest:false, depthWrite:false}));
pX.scale.set(.8, .8, 1); pX.renderOrder = 11; player.add(pX);
orbit.add(player);
const trail = Array.from({length:12}, (_, i) => { const s = glow(0xffb547, .7 - i*.04, 0); orbit.add(s); return s; });
const hist = [];

/* particles for hits and pickups */
const sparks = Array.from({length:60}, () => { const s = glow(0xffffff, .25, 0); s.userData = {life:0, v:new THREE.Vector3()}; orbit.add(s); return s; });
function burst(pos, color, n=16, power=2.2){
  let k = 0;
  for(const s of sparks){
    if(s.userData.life > 0) continue;
    s.position.copy(pos); s.material.color.set(color);
    s.userData.v.set(Math.random()-.5, Math.random()-.5, (Math.random()-.5)*.6).normalize().multiplyScalar(power*(.5+Math.random()));
    s.userData.life = .6 + Math.random()*.4; s.scale.setScalar(.2 + Math.random()*.25);
    if(++k >= n) break;
  }
}

/* items */
const COINS = [
  {sym:'₿', color:'#f7931a', label:'BTC'},
  {sym:'Ξ', color:'#8fa4ff', label:'ETH'},
  {sym:'◎', color:'#2ff3b0', label:'SOL'},
];
const symTex = COINS.map(c => symbol(c.sym, c.color));
const coinGlass = COINS.map(c => new THREE.MeshPhysicalMaterial({color:new THREE.Color(c.color).lerp(new THREE.Color(0xffffff), .55), transmission:1, thickness:.5, roughness:.08, ior:1.5, iridescence:.6, clearcoat:1, attenuationColor:new THREE.Color(c.color), attenuationDistance:.35}));
function makeCoin(type){
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .1, 64), coinGlass[type]); disc.rotation.x = Math.PI/2; g.add(disc);
  const inner = new THREE.Mesh(new THREE.CircleGeometry(.22, 48), new THREE.MeshBasicMaterial({color:COINS[type].color, transparent:true, opacity:.9, depthWrite:false}));
  inner.position.z = .056; inner.renderOrder = 2; g.add(inner);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(.38, .38), new THREE.MeshBasicMaterial({map:symTex[type], transparent:true, depthWrite:false}));
  s.position.z = .06; s.renderOrder = 3; g.add(s);
  g.add(glow(COINS[type].color, 1.25, .7));
  g.userData = {kind:'coin', type}; return g;
}
const xrayTex = canvasTex(128, 128, (g, w) => {
  g.strokeStyle = '#fff'; g.lineWidth = 7; g.setLineDash([14, 9]);
  g.beginPath(); g.arc(w/2, w/2, w/2 - 8, 0, Math.PI*2); g.stroke();
  g.setLineDash([]); g.fillStyle = '#fff'; g.font = '700 54px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', w/2, w/2 + 3);
});
const rockMat = new THREE.MeshStandardMaterial({color:0x2a1f33, roughness:.95, metalness:.1, emissive:0xff4a10, emissiveIntensity:.55, flatShading:true});
function makeMeteor(){
  const g = new THREE.Group();
  const geo = new THREE.IcosahedronGeometry(.28, 1); const p = geo.attributes.position;
  for(let i=0;i<p.count;i++){ const k = .8 + Math.random()*.4; p.setXYZ(i, p.getX(i)*k, p.getY(i)*k, p.getZ(i)*k); }
  geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, rockMat)); g.add(glow(0xff6a2a, 1.6, .9));
  const x = new THREE.Sprite(new THREE.SpriteMaterial({map:xrayTex, color:0xff7a3a, transparent:true, opacity:0, depthTest:false, depthWrite:false}));
  x.scale.set(.75, .75, 1); x.renderOrder = 10; g.add(x);
  g.userData = {kind:'meteor', xray:x}; return g;
}
function glassBox(tint, tex, glowColor){
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new RoundedBoxGeometry(.5, .5, .5, 6, .12), new THREE.MeshPhysicalMaterial({
    color:tint, transmission:1, thickness:.6, roughness:.05, iridescence:.8, clearcoat:1, attenuationColor:new THREE.Color(glowColor), attenuationDistance:.8
  })));
  const s = new THREE.Mesh(new THREE.PlaneGeometry(.4, .4), new THREE.MeshBasicMaterial({map:tex, transparent:true, depthWrite:false}));
  s.position.z = .27; s.renderOrder = 3; g.add(s); g.add(glow(glowColor, 1.4, .5));
  return g;
}
const atTex = symbol('@', '#c9a6ff', '800 170px Arial, sans-serif');
const boltTex = symbol('⚡', '#ffb547', '700 150px Arial, sans-serif');

const items = [];
const angGap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
function freeAngle(lane, minGap=.7){
  for(let i=0;i<30;i++){
    const a = Math.random()*Math.PI*2;
    if(S && angGap(a, S.ang) < 1.2) continue;
    if(items.every(o => o.userData.lane !== lane || angGap(o.userData.ang, a) > minGap)) return a;
  }
  return Math.random()*Math.PI*2;
}
function place(obj, lane){ obj.userData.lane = lane; obj.userData.ang = freeAngle(lane); obj.userData.r = LANES[lane]; orbit.add(obj); items.push(obj); }
function remove(obj){ orbit.remove(obj); const i = items.indexOf(obj); if(i > -1) items.splice(i, 1); }
const rl = () => Math.random() < .5 ? 0 : 1;
const count = k => items.filter(o => o.userData.kind === k).length;
function spawnCoin(){ place(makeCoin(Math.floor(Math.random()*3)), rl()); }
function spawnTag(){ const b = glassBox(0xe6d6ff, atTex, 0xb57bff); b.userData.kind = 'tag'; place(b, rl()); }
function spawnBoost(){ const b = glassBox(0xffe7c2, boltTex, 0xffa53a); b.userData.kind = 'boost'; place(b, rl()); }
function spawnMeteor(){
  const m = makeMeteor();
  m.userData.dir = Math.random() < .7 ? -1 : 1;
  m.userData.hop = 2 + Math.random()*4;
  place(m, rl());
}

/* background stars + shooting meteors */
const starTex = canvasTex(128, 128, (g, w) => {
  g.fillStyle = '#fff'; g.beginPath(); const c = w/2;
  g.moveTo(c, 4); g.quadraticCurveTo(c, c, w-4, c); g.quadraticCurveTo(c, c, c, w-4); g.quadraticCurveTo(c, c, 4, c); g.quadraticCurveTo(c, c, c, 4); g.fill();
});
const stars = [];
function seatStar(s){
  s.position.set((Math.random()-.5)*18, (Math.random()-.5)*10, -2 - Math.random()*6);
  Object.assign(s.userData, {k:.07 + Math.random()*.22, life:0, dur:3 + Math.random()*5, vx:(Math.random()-.5)*.08, vy:(Math.random()-.5)*.05});
}
for(let i=0;i<34;i++){
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map:starTex, color:i%3 ? 0xffffff : 0xc9a6ff, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending}));
  seatStar(s); s.userData.life = Math.random()*s.userData.dur; scene.add(s); stars.push(s);
}
const tailTex = canvasTex(512, 32, (g, w, h) => {
  const lg = g.createLinearGradient(0, 0, w, 0);
  lg.addColorStop(0, 'rgba(201,166,255,0)'); lg.addColorStop(.85, 'rgba(220,200,255,.7)'); lg.addColorStop(1, 'rgba(255,255,255,1)');
  g.fillStyle = lg; g.beginPath(); g.moveTo(0, h/2); g.lineTo(w-6, h/2-5); g.arc(w-6, h/2, 5, -Math.PI/2, Math.PI/2); g.closePath(); g.fill();
});
const shooters = Array.from({length:3}, () => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, .09), new THREE.MeshBasicMaterial({map:tailTex, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, opacity:0}));
  m.userData = {wait:1 + Math.random()*4, live:0}; scene.add(m); return m;
});
function launchShooter(m){
  const fromLeft = Math.random() < .5;
  const dir = new THREE.Vector3(fromLeft ? 1 : -1, -.35 - Math.random()*.3, 0).normalize();
  m.position.set(fromLeft ? -9 : 9, 1 + Math.random()*3.5, -3 - Math.random()*3);
  m.rotation.z = Math.atan2(dir.y, dir.x);
  Object.assign(m.userData, {dir, live:1.6, speed:7 + Math.random()*4});
}

/* meteor shower: big rocks that sweep across the screen close to the camera */
const fireTex = canvasTex(512, 64, (g, w, h) => {
  const lg = g.createLinearGradient(0, 0, w, 0);
  lg.addColorStop(0, 'rgba(255,90,30,0)'); lg.addColorStop(.6, 'rgba(255,120,40,.55)'); lg.addColorStop(1, 'rgba(255,230,180,.95)');
  g.fillStyle = lg; g.beginPath(); g.moveTo(0, h/2); g.lineTo(w - 30, 4); g.arc(w - 30, h/2, h/2 - 4, -Math.PI/2, Math.PI/2); g.closePath(); g.fill();
});
const bigRockMat = new THREE.MeshStandardMaterial({color:0x2d2030, roughness:.9, emissive:0xff4a10, emissiveIntensity:.25, flatShading:true});
const storm = Array.from({length:7}, () => {
  const g = new THREE.Group();
  const geo = new THREE.IcosahedronGeometry(1, 1); const p = geo.attributes.position;
  for(let i=0;i<p.count;i++){ const k = .75 + Math.random()*.5; p.setXYZ(i, p.getX(i)*k, p.getY(i)*k, p.getZ(i)*k); }
  geo.computeVertexNormals();
  const rock = new THREE.Mesh(geo, bigRockMat); g.add(rock);
  const tail = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.4), new THREE.MeshBasicMaterial({map:fireTex, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending}));
  tail.position.x = -3; g.add(tail);
  g.add(glow(0xff6a2a, 3.4, .5));
  g.visible = false; g.userData = {live:0}; scene.add(g); return g;
});
let stormWait = 14, stormWarn = 0, stormQueue = 0, stormGap = 0;
function launchBig(g){
  const fromLeft = Math.random() < .5, sz = .7 + Math.random()*1.1;
  const z = 3.5 + Math.random()*3;
  const dir = new THREE.Vector3(fromLeft ? 1 : -1, -.25 - Math.random()*.4, 0).normalize();
  g.position.set(fromLeft ? -12 : 12, -1 + Math.random()*6, z);
  g.scale.setScalar(sz); g.rotation.z = Math.atan2(dir.y, dir.x);
  Object.assign(g.userData, {dir, live:2.4, speed:11 + Math.random()*5}); g.visible = true;
}
function stormStep(dt, lv){
  if(lv < 1) return;
  if(stormWarn > 0){ stormWarn -= dt; if(stormWarn <= 0){ $('warn').classList.remove('on'); stormQueue = 2 + lv*2; } }
  else if(stormQueue <= 0){ stormWait -= dt; if(stormWait <= 0){ stormWarn = 1.5; $('warn').classList.add('on'); AU.alarm(); stormWait = 18 - lv*2.5 + Math.random()*4; } }
  if(stormQueue > 0){ stormGap -= dt; if(stormGap <= 0){ const g = storm.find(o => !o.visible); if(g){ launchBig(g); AU.rock(); stormQueue--; } stormGap = .18 + Math.random()*.3; } }
}

/* HUD helpers */
function feed(html, bad){
  const el = document.createElement('div'); el.className = 'glass fi' + (bad ? ' bad' : ''); el.innerHTML = html;
  const f = $('feed'); f.prepend(el); while(f.children.length > 4) f.lastChild.remove();
  setTimeout(() => el.remove(), 1700);
}
const FEATURES = {
  boost:{ico:'⚡', bg:'rgba(255,170,40,.55)', title:'Express Checkout', desc:'Buy crypto in a few taps with card, Apple Pay or Google Pay.', fx:'Speed ×2'},
  tag:{ico:'@', bg:'rgba(155,92,255,.6)', title:'MoonTags', desc:'Send crypto to an @name instead of a long wallet address.', fx:'Coin magnet'},
  shield:{ico:'$', bg:'rgba(30,170,110,.6)', title:'Stablecoins', desc:'A steady $ that holds its value when markets swing.', fx:'Gas fee blocked'},
};
let featTime = 0, featDur = 1;
function showFeature(k, dur){
  const f = FEATURES[k];
  $('fIco').textContent = f.ico; $('fIco').style.background = f.bg;
  $('fTitle').textContent = f.title; $('fDesc').textContent = f.desc;
  $('fFx').textContent = f.fx + ' · ' + dur + 's';
  const el = $('feat'); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  featTime = featDur = dur;
}

/* sound: everything synthesized with Web Audio, no audio files */
const AU = (() => {
  let ctx = null, master, sfx, music, verb, delay, fb, MV = .7, lvl = 0, step = 0, nextT = 0, timer = null;
  let sfxOn = true, musicOn = true;
  try { const p = JSON.parse(localStorage.getItem('orbitSound') || '{}'); if(p.sfx === false) sfxOn = false; if(p.music === false) musicOn = false; } catch(e){}
  const save = () => { try { localStorage.setItem('orbitSound', JSON.stringify({sfx:sfxOn, music:musicOn})); } catch(e){} };
  function init(){
    if(ctx) { if(ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    master = ctx.createGain(); master.gain.value = .9; master.connect(comp); comp.connect(ctx.destination);
    sfx = ctx.createGain(); sfx.gain.value = sfxOn ? .8 : 0; sfx.connect(master);
    music = ctx.createGain(); music.gain.value = musicOn ? MV : 0; music.connect(master);
    verb = ctx.createConvolver();
    const len = ctx.sampleRate*4.5, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for(let c=0;c<2;c++){ const d = ir.getChannelData(c); for(let i=0;i<len;i++) d[i] = (Math.random()*2-1) * Math.pow(1 - i/len, 3); }
    verb.buffer = ir; const vg = ctx.createGain(); vg.gain.value = .9; verb.connect(vg); vg.connect(music);
    drone();
    delay = ctx.createDelay(1); delay.delayTime.value = .375; fb = ctx.createGain(); fb.gain.value = .38;
    const dl = ctx.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 2400;
    delay.connect(dl); dl.connect(fb); fb.connect(delay); dl.connect(music); dl.connect(verb);
    nextT = ctx.currentTime + .1; timer = setInterval(schedule, 25);
  }
  function tone(f, dur, {type='sine', vol=.3, when=0, to=null, out=null, attack=.005} = {}){
    if(!ctx) return; const t = ctx.currentTime + when;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if(to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(out || sfx); o.start(t); o.stop(t + dur + .05);
  }
  let nbuf = null;
  function noise(dur, {vol=.3, when=0, type='lowpass', f=800, to=null, q=1, out=null, attack=.005} = {}){
    if(!ctx) return; const t = ctx.currentTime + when;
    if(!nbuf){ nbuf = ctx.createBuffer(1, ctx.sampleRate*2, ctx.sampleRate); const d = nbuf.getChannelData(0); for(let i=0;i<d.length;i++) d[i] = Math.random()*2-1; }
    const s = ctx.createBufferSource(); s.buffer = nbuf; s.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if(to) fl.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(out || sfx); s.start(t, Math.random()); s.stop(t + dur + .05);
  }
  /* music: slow evolving space ambience; layers grow with difficulty */
  const N = m => 440 * Math.pow(2, (m - 69) / 12);
  const CH = [[45,57,64,71,76],[41,53,60,67,72],[43,55,62,69,74],[40,52,59,67,71]];
  const BELL = [69,72,74,76,79,81,84,86,88];
  function drone(){
    [33, 45].forEach((m, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      o.type = 'sine'; o.frequency.value = N(m) * (i ? 1.003 : 1); g.gain.value = i ? .05 : .1;
      lfo.frequency.value = .07 + i*.05; lg.gain.value = .04; lfo.connect(lg); lg.connect(g.gain);
      o.connect(g); g.connect(music); g.connect(verb); o.start(); lfo.start();
    });
  }
  function pad(notes, dur, when){
    const t = ctx.currentTime + when;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 6;
    f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(1500 + lvl*300, t + dur*.5); f.frequency.linearRampToValueAtTime(400, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.075, t + dur*.35); g.gain.linearRampToValueAtTime(0, t + dur*1.05);
    f.connect(g); g.connect(music); g.connect(verb);
    notes.forEach(m => [-7, 7].forEach(dt => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = N(m); o.detune.value = dt + (Math.random()-.5)*4; o.connect(f); o.start(t); o.stop(t + dur*1.1); }));
  }
  function bell(m, when, vol=.09){
    const t = ctx.currentTime + when;
    [1, 2.76].forEach((k, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = N(m)*k;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol/(i*3+1), t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + 2.6 - i);
      o.connect(g); g.connect(verb); g.connect(delay); o.start(t); o.stop(t + 2.7); });
  }
  function schedule(){
    if(!ctx || !musicOn) { if(ctx) nextT = ctx.currentTime + .1; return; }
    const bpm = 76 + lvl*6, s16 = 60 / bpm / 4;
    while(nextT < ctx.currentTime + .12){
      const bar = Math.floor(step / 32) % 4, i = step % 32, ch = CH[bar], when = nextT - ctx.currentTime;
      if(i === 0) pad(ch.slice(1), s16*32, when);
      if(i % 4 === 0 && Math.random() < .45) bell(BELL[Math.floor(Math.random()*BELL.length)], when);
      if(i % 16 === 8 && Math.random() < .3) noise(3, {vol:.05, when, type:'bandpass', f:300, to:3000, q:8, out:verb, attack:1.2});
      if(lvl >= 1 && i % 8 === 0) tone(N(ch[0] - 12), s16*7, {type:'triangle', vol:.16, when, out:music, attack:.02});
      if(lvl >= 2 && i % 2 === 0) tone(N(ch[2 + (i/2)%3] + 12), s16*1.4, {type:'sine', vol:.045, when, out:delay});
      if(lvl >= 2 && i % 4 === 2) noise(.04, {vol:.035, when, type:'highpass', f:8000, out:music});
      if(lvl >= 3 && i % 8 === 0) tone(100, .3, {type:'sine', vol:.3, to:38, out:music});
      nextT += s16; step++;
    }
  }
  return {
    init, get sfxOn(){ return sfxOn; }, get musicOn(){ return musicOn; },
    level(v){ lvl = v; },
    toggleSfx(){ sfxOn = !sfxOn; save(); if(sfx) sfx.gain.value = sfxOn ? .8 : 0; },
    toggleMusic(){ musicOn = !musicOn; save(); if(music) music.gain.setTargetAtTime(musicOn ? MV : 0, ctx.currentTime, .2); },
    duck(on){ if(music && musicOn) music.gain.setTargetAtTime(on ? MV*.4 : MV, ctx.currentTime, .3); },
    flip(){ tone(660, .07, {type:'sine', vol:.12, to:990}); },
    coin(type){ const b = [988, 1175, 1319][type]; tone(b, .12, {type:'triangle', vol:.22}); tone(b*1.5, .22, {type:'sine', vol:.16, when:.06}); },
    tag(){ [523, 659, 784, 1047].forEach((f, i) => tone(f, .25, {type:'triangle', vol:.15, when:i*.06})); tone(220, .9, {type:'sine', vol:.12, to:330}); },
    boost(){ noise(.6, {vol:.25, type:'bandpass', f:400, to:5000, q:2}); tone(220, .5, {type:'sawtooth', vol:.08, to:880}); },
    shield(){ tone(1568, .5, {type:'sine', vol:.2}); tone(2093, .6, {type:'sine', vol:.12, when:.03}); noise(.12, {vol:.15, type:'highpass', f:3000}); },
    restored(){ tone(784, .15, {type:'sine', vol:.12}); tone(1175, .25, {type:'sine', vol:.12, when:.1}); },
    hit(){ noise(.45, {vol:.5, type:'lowpass', f:1800, to:120}); tone(150, .4, {type:'sine', vol:.45, to:45}); tone(90, .3, {type:'square', vol:.08, to:40}); },
    alarm(){ [0, .38, .76].forEach(w => { tone(880, .16, {type:'square', vol:.07, when:w}); tone(660, .16, {type:'square', vol:.07, when:w+.18}); }); },
    rock(){ noise(1.1, {vol:.28, type:'bandpass', f:300, to:1600, q:.8, attack:.25}); tone(70, 1, {type:'sine', vol:.2, to:40, attack:.2}); },
    shift(){ noise(1.4, {vol:.12, type:'bandpass', f:200, to:1200, q:3, attack:.4}); },
    tick(last){ tone(last ? 1320 : 1000, .06, {type:'square', vol:.06}); },
    over(){ [659, 523, 440, 330].forEach((f, i) => tone(f, .5, {type:'triangle', vol:.16, when:i*.14})); },
    start(){ [440, 554, 659, 880].forEach((f, i) => tone(f, .2, {type:'triangle', vol:.13, when:i*.07})); },
  };
})();

/* state + difficulty */
const ROUND = 60, BASE = .9;
let S = null;
function level(){ return Math.min(4, Math.floor(S.score / 1000)); }
function reset(){
  if(S){ AU.start(); AU.duck(false); }
  items.slice().forEach(remove);
  S = {lane:1, radius:LANES[1], ang:0, score:0, time:ROUND, shield:true, shieldBack:0, boost:0, magnet:0, slow:0, slowT:0, counts:[0,0,0], used:new Set(), over:false, grace:2.5};
  for(let i=0;i<7;i++) spawnCoin();
  spawnMeteor(); spawnMeteor(); spawnTag(); spawnBoost();
  $('over').classList.remove('on'); $('hud').style.display = ''; $('feat').classList.remove('on'); $('warn').classList.remove('on');
  stormWait = 14; stormWarn = 0; stormQueue = 0; tiltOn = false; tiltWait = 0; orbit.quaternion.setFromEuler(HOME); storm.forEach(g => g.visible = false); $('feed').innerHTML = '';
}
const flip = () => { AU.init(); if(S && !S.over){ S.lane = 1 - S.lane; AU.flip(); } };
addEventListener('pointerdown', () => AU.init(), {once:true});
canvas.addEventListener('pointerdown', flip);
addEventListener('keydown', e => { if(e.code === 'Space' && S && !S.over && document.activeElement.tagName !== 'INPUT'){ e.preventDefault(); flip(); } });
$('restart').addEventListener('click', e => { e.currentTarget.blur(); reset(); });

function resize(){
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w/h;
  camera.position.z = w/h < 1 ? 15 : 10.5; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

const clock = new THREE.Clock();
const wp = new THREE.Vector3();
let shake = 0;
function step(dt, t){
  if(S.grace > 0) S.grace -= dt;
  const speed = BASE * (1 - .2*S.slow) * (S.boost > 0 ? 2.1 : 1);
  S.ang += dt*speed;
  S.radius += (LANES[S.lane] - S.radius) * Math.min(1, dt*10);
  player.position.set(Math.cos(S.ang)*S.radius, Math.sin(S.ang)*S.radius, 0);
  hist.unshift(player.position.clone()); if(hist.length > 40) hist.pop();
  trail.forEach((s, i) => { s.position.copy(hist[(i+1)*2] || player.position); s.material.opacity = S.boost > 0 ? (.55 - i*.04) : Math.max(0, s.material.opacity - dt*3); });
  bubble.visible = S.shield; bubble.scale.setScalar(1 + Math.sin(t*4)*.04);
  magnetRing.material.opacity = S.magnet > 0 ? .55 + Math.sin(t*10)*.25 : 0;
  magnetRing.scale.setScalar(.9 + (t*1.5 % 1)*.25);
  player.getWorldPosition(wp);
  const pBehind = wp.z < 0 && Math.hypot(wp.x, wp.y - .05) < 1.55;
  pX.material.opacity += ((pBehind ? 1 : 0) - pX.material.opacity) * Math.min(1, dt*10);
  magnetRing.quaternion.copy(orbit.quaternion).invert();
  pGlow.material.color.set(S.boost > 0 ? 0xffb547 : S.slow ? 0xff6a3a : 0xa66bff);
  ballMat.emissiveIntensity = Math.max(0, ballMat.emissiveIntensity - dt*2);

  if(S.boost > 0) S.boost = Math.max(0, S.boost - dt);
  if(S.magnet > 0) S.magnet = Math.max(0, S.magnet - dt);
  if(S.slow > 0){ S.slowT -= dt; if(S.slowT <= 0){ S.slow--; S.slowT = 5; } }
  if(!S.shield && S.shieldBack > 0){ S.shieldBack -= dt; if(S.shieldBack <= 0){ S.shield = true; feed('<svg class="shield" style="width:18px;height:20px"><use href="#shieldIco"/></svg> Shield restored'); AU.restored(); } }

  /* difficulty follows score: more and faster meteors */
  const lv = level();
  while(count('meteor') < 2 + lv) spawnMeteor();
  const mSpeed = .3 + lv*.09;

  for(const it of items.slice()){
    const d = it.userData;
    if(d.kind === 'meteor'){
      d.ang += d.dir*mSpeed*dt;
      d.hop -= dt;
      if(d.hop <= 0){ d.lane = 1 - d.lane; d.hop = 2.5 + Math.random()*(4 - lv*.5); }
    }
    if(S.magnet > 0 && d.kind === 'coin'){
      const diff = Math.atan2(Math.sin(S.ang - d.ang), Math.cos(S.ang - d.ang));
      if(Math.abs(diff) < 1.4){ d.ang += diff*dt*4; d.lane = S.lane; }
    }
    for(const o of items){
      if(o === it || o.userData.lane !== d.lane) continue;
      const diff = Math.atan2(Math.sin(d.ang - o.userData.ang), Math.cos(d.ang - o.userData.ang));
      const minGap = (d.kind === 'meteor' && o.userData.kind === 'meteor') ? .5 : .32;
      if(Math.abs(diff) < minGap && !(S.magnet > 0 && d.kind === 'coin' && o.userData.kind === 'coin')){
        if(d.kind === 'meteor' && o.userData.kind === 'meteor'){ if(diff > 0 && d.hop > .6) d.hop = .6; }
        else d.ang += Math.sign(diff || 1) * (minGap - Math.abs(diff)) * Math.min(1, dt*6);
      }
    }
    d.r += (LANES[d.lane] - d.r) * Math.min(1, dt*(d.kind === 'meteor' ? 2.5 : 8));
    it.position.set(Math.cos(d.ang)*d.r, Math.sin(d.ang)*d.r, Math.sin(t*2 + d.ang)*.05);
    it.quaternion.copy(orbit.quaternion).invert();
    if(d.kind === 'coin') it.rotateY(Math.sin(t*1.6 + d.ang)*.5);
    if(d.kind === 'meteor'){
      it.children[0].rotation.x += dt*1.5;
      it.getWorldPosition(wp);
      const behind = wp.z < 0 && Math.hypot(wp.x, wp.y - .05) < 1.55;
      d.xray.material.opacity += ((behind ? .95 : 0) - d.xray.material.opacity) * Math.min(1, dt*10);
      d.xray.scale.setScalar(.7 + Math.sin(t*8)*.06);
    }
    if(d.kind === 'tag' || d.kind === 'boost') it.children[0].rotation.set(Math.sin(t*.8)*.35, Math.sin(t*.6)*.5, 0);
    if(d.cool) d.cool = Math.max(0, d.cool - dt);
    if(it.position.distanceTo(player.position) > .5) continue;

    if(d.kind === 'coin'){
      const c = COINS[d.type];
      S.score += 100; S.counts[d.type]++; S.used.add('ramp');
      AU.coin(d.type);
      feed(`<span class="dot" style="background:${c.color}">${c.sym}</span>+100 ${c.label}`);
      burst(it.position, c.color, 10, 1.6);
      remove(it); setTimeout(() => S.over || spawnCoin(), 600);
    } else if(d.kind === 'tag'){
      S.magnet = 5; AU.tag(); S.used.add('tag'); showFeature('tag', 5); burst(it.position, '#c9a6ff', 14);
      remove(it); setTimeout(() => S.over || spawnTag(), 9000);
    } else if(d.kind === 'boost'){
      S.boost = 3; AU.boost(); S.used.add('boost'); showFeature('boost', 3); burst(it.position, '#ffb547', 14);
      remove(it); setTimeout(() => S.over || spawnBoost(), 7000);
    } else if(d.kind === 'meteor' && !d.cool && S.grace <= 0){
      d.cool = 1.2; shake = .5;
      burst(player.position, '#ff6a2a', 22, 3);
      const fl = $('hit'); fl.classList.add('on'); setTimeout(() => fl.classList.remove('on'), 60);
      if(S.shield){
        S.shield = false; AU.shield(); S.shieldBack = 15; S.used.add('shield'); showFeature('shield', 2);
        feed('<svg class="shield" style="width:18px;height:20px"><use href="#shieldIco"/></svg> Shield blocked a gas fee');
      } else {
        S.score = Math.max(0, S.score - 200);
        S.slow = Math.min(3, S.slow + 1); S.slowT = 5;
        ballMat.emissiveIntensity = 1.2;
        feed('🔥 Gas fee −200 · speed −20%', true); AU.hit();
      }
    }
  }
  stormStep(dt, lv);
  tiltStep(dt, lv);
  if(featTime > 0){ featTime -= dt; $('fBar').style.width = Math.max(0, featTime/featDur*100) + '%'; if(featTime <= 0) $('feat').classList.remove('on'); }
  const before = Math.ceil(S.time);
  S.time = Math.max(0, S.time - dt);
  const after = Math.ceil(S.time);
  if(after !== before && after <= 5 && after > 0) AU.tick(after === 1);
  AU.level(lv);
  if(S.time === 0) endRound();
}

function frame(){
  const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
  aurora.uniforms.t.value = t;
  core.rotation.y += dt*.08; shell.rotation.y -= dt*.04;
  halo.material.opacity = .45 + Math.sin(t*1.5)*.08;
  if(!S.over && !S.intro) step(dt, t);
  ball.rotation.y += dt*2;
  storm.forEach(g => { const d = g.userData; if(!g.visible) return; d.live -= dt; g.position.addScaledVector(d.dir, d.speed*dt); g.children[0].rotation.x += dt*2; g.children[0].rotation.y += dt*1.3; if(d.live <= 0) g.visible = false; });
  sparks.forEach(s => { const d = s.userData; if(d.life <= 0){ s.material.opacity = 0; return; } d.life -= dt; s.position.addScaledVector(d.v, dt); d.v.multiplyScalar(.94); s.material.opacity = Math.min(1, d.life*2); });
  stars.forEach(s => {
    const d = s.userData; d.life += dt;
    if(d.life > d.dur) seatStar(s);
    const a = Math.sin(Math.PI * d.life / d.dur), k = d.k * (.3 + .7*a);
    s.scale.set(k, k, 1); s.material.opacity = a; s.position.x += d.vx*dt; s.position.y += d.vy*dt;
  });
  shooters.forEach(m => {
    const d = m.userData;
    if(d.live > 0){ d.live -= dt; m.position.addScaledVector(d.dir, d.speed*dt); m.material.opacity = Math.min(1, d.live*2) * .9; }
    else { m.material.opacity = 0; d.wait -= dt; if(d.wait <= 0){ launchShooter(m); d.wait = 2 + Math.random()*5; } }
  });
  const quake = storm.some(g => g.visible) ? .32 : (stormWarn > 0 ? .1 : 0);
  const sh = Math.max(shake > 0 ? shake : 0, quake); if(shake > 0) shake -= dt;
  if(sh > 0){
    camera.position.x = (Math.random()-.5)*sh*.7; camera.position.y = .6 + (Math.random()-.5)*sh*.5;
    camera.rotation.z = (Math.random()-.5)*sh*.06;
    $('hud').style.transform = quake ? `translate(${(Math.random()-.5)*sh*14}px,${(Math.random()-.5)*sh*10}px)` : '';
  } else { camera.position.x = 0; camera.position.y = .6; camera.rotation.z = 0; $('hud').style.transform = ''; }

  const secs = Math.ceil(S.time);
  $('time').textContent = Math.floor(secs/60) + ':' + String(secs%60).padStart(2, '0');
  $('ring').style.setProperty('--p', (S.time/ROUND*100) + '%');
  $('score').textContent = S.score.toLocaleString('en-US');
  S.counts.forEach((c, i) => $('c'+i).textContent = c);
  $('pShield').style.opacity = S.shield ? 1 : .45;
  $('shTitle').textContent = S.shield ? 'Shield active' : 'Shield recharging';
  $('shSub').textContent = S.shield ? 'Blocks 1 gas fee' : Math.ceil(S.shieldBack) + 's left';
  $('pSlow').style.display = S.slow ? 'flex' : 'none';
  $('slowSub').textContent = '−' + (S.slow*20) + '% speed';

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

/* end of round: image share card, username, global leaderboard */
const LEARN = {
  ramp:['Ramps','Fiat in, crypto out, like your $ € £ coins'],
  shield:['Stablecoins','A steady $ that holds its value'],
  tag:['MoonTags','Send crypto to @name, not a long address'],
  boost:['Express Checkout','Buy crypto in a few taps'],
};
const esc = v => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let me = null, shotImg = null, cardData = null, myAvatar = null;
const avCache = {};
function loadMine(){ try { return JSON.parse(localStorage.getItem('orbitBest') || 'null'); } catch(e){ return null; } }
function saveMine(v){ try { localStorage.setItem('orbitBest', JSON.stringify(v)); } catch(e){} }
function api(path, method, body){
  return new Promise(res => {
    try { chrome.runtime.sendMessage({type:'lb', path, method, body}, r => res(chrome.runtime.lastError || !r ? {ok:false} : r)); }
    catch(e){ res({ok:false}); }
  });
}
function avatar(u){
  const k = u.toLowerCase();
  if(!avCache[k]) avCache[k] = fetch('https://unavatar.io/x/' + encodeURIComponent(u) + '?fallback=false')
    .then(r => r.ok ? r.blob() : null)
    .then(b => b && b.type.indexOf('image/') === 0 ? URL.createObjectURL(b) : null)
    .catch(() => null);
  return avCache[k];
}
function rowHTML(r, i){
  return `<div class="row${r.me ? ' me' : ''}"><span>${i+1}</span><span class="av" data-u="${esc(r.u)}">${esc(r.u[0].toUpperCase())}</span><span>@${esc(r.u)}</span><b>${Number(r.s).toLocaleString('en-US')}</b></div>`;
}
function fillAvatars(){
  document.querySelectorAll('#board .av[data-u]').forEach(el => avatar(el.dataset.u).then(url => {
    if(url){ el.textContent = ''; el.style.backgroundImage = `url("${url}")`; }
  }));
}
async function board(){
  $('lbNote').textContent = 'Loading…';
  const r = await api('/top?limit=100');
  const live = !!(r.ok && r.d && Array.isArray(r.d.top));
  let list;
  if(live) list = r.d.top.map(x => ({u:String(x.u), s:Number(x.s)}));
  else { const mine = me || loadMine(); list = mine ? [{u:mine.u, s:mine.s}] : []; }
  if(me) list.forEach(x => { if(x.u.toLowerCase() === me.u.toLowerCase()) x.me = true; });
  $('lbNote').textContent = live ? (list.length > 4 ? `Global · top ${list.length} · scroll` : "Global") : 'Offline · saved on this device';
  $('board').innerHTML = list.length ? list.map(rowHTML).join('') : '<div class="empty">No scores yet. Be the first.</div>';
  fillAvatars();
  const mine = document.querySelector('#board .row.me');
  if(mine){ const b = $('board'); b.scrollTop = mine.offsetTop - b.clientHeight/2 + mine.clientHeight/2; }
}
function rr(g, x, y, w, h, r){ g.beginPath(); g.roundRect(x, y, w, h, r); }
function drawCard(){
  const W = 1200, H = 675, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#0b0518'; g.fillRect(0, 0, W, H);
  if(shotImg){
    const s = Math.max(W / shotImg.width, H / shotImg.height) * 1.25;
    const w = shotImg.width*s, h = shotImg.height*s;
    g.drawImage(shotImg, W*.62 - w/2, H*.5 - h/2, w, h);
  }
  const lg = g.createLinearGradient(0, 0, W, 0);
  lg.addColorStop(0, 'rgba(11,5,24,.96)'); lg.addColorStop(.45, 'rgba(11,5,24,.6)'); lg.addColorStop(1, 'rgba(11,5,24,0)');
  g.fillStyle = lg; g.fillRect(0, 0, W, H);
  const F = '"Inter Tight", system-ui, sans-serif';
  g.fillStyle = '#c9a6ff'; g.font = `600 30px ${F}`; g.fillText('✦', 60, 92);
  g.fillStyle = '#fff'; g.fillText('MoonPay Orbit', 96, 92);
  const name = me ? '@' + me.u : '@yourname';
  g.save(); g.beginPath(); g.arc(98, 210, 38, 0, Math.PI*2); g.closePath();
  if(myAvatar){ g.clip(); g.drawImage(myAvatar, 60, 172, 76, 76); }
  else { g.fillStyle = '#7b2ff7'; g.fill(); g.fillStyle = '#fff'; g.font = `700 34px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((me ? me.u[0] : '?').toUpperCase(), 98, 212); }
  g.restore();
  g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(98, 210, 38, 0, Math.PI*2); g.stroke();
  g.fillStyle = '#fff'; g.font = `600 34px ${F}`; g.fillText(name, 152, 206);
  g.fillStyle = 'rgba(255,255,255,.7)'; g.font = `500 22px ${F}`; g.fillText('reached orbit in 60 seconds', 152, 238);
  g.fillStyle = 'rgba(255,255,255,.7)'; g.font = `500 26px ${F}`; g.fillText('Score', 60, 340);
  g.fillStyle = '#fff'; g.font = `600 150px ${F}`; g.letterSpacing = '-6px'; g.fillText(S.score.toLocaleString('en-US'), 52, 470); g.letterSpacing = '0px';
  let x = 60;
  COINS.forEach((cn, i) => {
    g.font = `600 24px ${F}`;
    const w = g.measureText(`${cn.sym}  ${S.counts[i]} ${cn.label}`).width + 36;
    g.fillStyle = 'rgba(255,255,255,.14)'; rr(g, x, 520, w, 48, 24); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = cn.color; g.fillText(cn.sym, x + 18, 553);
    g.fillStyle = '#fff'; g.fillText(`${S.counts[i]} ${cn.label}`, x + 18 + g.measureText(cn.sym + '  ').width, 553);
    x += w + 12;
  });
  g.fillStyle = 'rgba(255,255,255,.5)'; g.font = `500 18px ${F}`; g.fillText('Play it on @moonpay’s X profile · unofficial fan game', 60, 625);
  cardData = c.toDataURL('image/png');
  $('cardImg').src = cardData;
}
function shareHref(){
  const who = me ? ' as @' + me.u : '';
  const text = `I scored ${S.score.toLocaleString('en-US')} in MoonPay Orbit${who} 🟣 Collected ${S.counts[0]} BTC, ${S.counts[1]} ETH, ${S.counts[2]} SOL. @moonpay`;
  return 'https://x.com/intent/post?text=' + encodeURIComponent(text);
}
async function loadMyAvatar(){
  myAvatar = null;
  if(!me) return;
  const url = await avatar(me.u);
  if(url){ try { myAvatar = await createImageBitmap(await (await fetch(url)).blob()); } catch(e){} }
}
function endRound(){
  if(S.over) return; S.over = true; AU.over(); AU.duck(true);
  renderer.render(scene, camera);
  const used = [...S.used]; if(!used.length) used.push('ramp');
  $('learn').innerHTML = used.map(k => `<div><b>${LEARN[k][0]}</b>${LEARN[k][1]}</div>`).join('');
  $('runScore').textContent = S.score.toLocaleString('en-US');
  const saved = loadMine(); if(saved && !me) me = {u:saved.u, s:saved.s};
  if(me){ $('user').value = me.u; if(S.score > me.s){ me.s = S.score; saveMine(me); } }
  $('ok').textContent = '';
  $('hud').style.display = 'none';
  $('over').classList.add('on');
  shotImg = new Image();
  shotImg.onload = () => Promise.all([document.fonts.ready, loadMyAvatar()]).then(drawCard);
  shotImg.src = canvas.toDataURL('image/png');
  board();
}
$('user').addEventListener('input', () => { $('err').textContent = ''; });
$('form').addEventListener('submit', async e => {
  e.preventDefault();
  const u = $('user').value.trim().replace(/^@/, '');
  if(!u){ $('err').textContent = 'Enter your X username first.'; return; }
  if(!/^[A-Za-z0-9_]{1,15}$/.test(u)){ $('err').textContent = 'Use letters, numbers or _ (max 15).'; return; }
  const prev = loadMine();
  me = {u, s: Math.max(S.score, prev && prev.u.toLowerCase() === u.toLowerCase() ? prev.s : 0)};
  saveMine(me);
  $('ok').textContent = 'Saving your score…';
  await loadMyAvatar(); drawCard();
  const r = await api('/score', 'POST', {u, s:S.score, c:S.counts});
  if(r.ok && r.d && r.d.ok) $('ok').textContent = `Saved. Your best puts you #${r.d.rank} worldwide.`;
  else if(r.ok && r.d && r.d.error) $('ok').textContent = r.d.error;
  else $('ok').textContent = 'Leaderboard is offline right now. Your score is saved on this device.';
  board();
});
$('shareBtn').addEventListener('click', e => {
  e.preventDefault();
  if(!cardData) drawCard();
  try {
    const item = new ClipboardItem({'image/png': fetch(cardData).then(r => r.blob())});
    navigator.clipboard.write([item]).catch(() => {});
  } catch(err){}
  try { chrome.runtime.sendMessage({type:'share', url:shareHref(), img:cardData}, () => void chrome.runtime.lastError); } catch(err){ console.error('share failed', err && err.message); }
  $('ok').textContent = 'Opening X in a new tab. Your card gets attached to the post automatically. If it doesn’t appear, press ⌘V (Ctrl+V).';
});
$('again').addEventListener('click', () => reset());
const closeGame = () => { try { parent.postMessage({type:'orbit-close'}, '*'); } catch(e){} };
$('closeBtn').addEventListener('click', closeGame);
$('closeBtn2').addEventListener('click', closeGame);
addEventListener('keydown', e => { if(e.key === 'Escape') closeGame(); });
const syncSnd = () => { $('sfxBtn').textContent = (AU.sfxOn ? '🔊' : '🔇') + ' SFX'; $('sfxBtn').setAttribute('aria-pressed', AU.sfxOn); $('musBtn').textContent = (AU.musicOn ? '🎵' : '🚫') + ' Music'; $('musBtn').setAttribute('aria-pressed', AU.musicOn); };
$('sfxBtn').addEventListener('click', e => { AU.init(); AU.toggleSfx(); syncSnd(); e.currentTarget.blur(); });
$('musBtn').addEventListener('click', e => { AU.init(); AU.toggleMusic(); syncSnd(); e.currentTarget.blur(); });
syncSnd();

/* intro: flat MoonPay Orbit title, the logo dot breaks off and becomes your moon */
function intro(){
  S.intro = true; player.visible = false;
  AU.init();
  const el = $('intro'), ip = el.querySelector('.ip');
  let done = false;
  const finish = () => {
    if(done) return; done = true; document.body.classList.remove('pre');
    el.classList.remove('on'); S.intro = false; player.visible = true;
    burst(player.position, '#c9a6ff', 20, 2.4); AU.start();
    feed('<span class="spark">✦</span> Go! Collect crypto, dodge gas fees');
    focus();
  };
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){ setTimeout(finish, 300); return; }
  ip.addEventListener('animationend', e => { if(e.animationName === 'ipIn') document.body.classList.remove('pre'); if(e.animationName === 'ipOut') finish(); });
  el.classList.add('on');
  setTimeout(finish, 8000);
}
reset(true);
player.visible = false;
renderer.compile(scene, camera);
frame();
requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(intro, 50)));
}

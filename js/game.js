// The game itself: riding, whistling, friends, stables, races and menus.
{
const $ = id => document.getElementById(id), TAU = Math.PI * 2, CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), pick = a => a[Math.floor(Math.random() * a.length)], esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ICON = { flag: 'M6 2h4v28H6zM10 3c6-3 9 4 17 0v14c-8 4-11-3-17 0z', star: 'm16 1 4.6 9.6L31 12l-7.6 7.3L25.300 30 16 24.900 6.700 30l1.900-10.700L1 12l10.400-1.400z', hill: 'M1 28 12 8l6 10 4-6 9 16z', shoe: 'M7 3h6v10c0 8 1 11 3 11s3-3 3-11V3h6v11c0 10-3 15-9 15S7 24 7 14z', pin: 'M16 1c7 0 11 5 11 11 0 8-11 19-11 19S5 20 5 12C5 6 9 1 16 1zm0 7a4.500 4.500 0 100 9 4.500 4.500 0 000-9z', barn: 'M16 2 2 12v18h9V18h10v12h9V12z', heart: 'M16 29C2 19 1 13 1 10c0-8 11-10 15-2 4-8 15-6 15 2 0 3-1 9-15 19z' };
const icon = k => `<svg viewBox="0 0 32 32"><path fill-rule="evenodd" d="${ICON[k]}"/></svg>`;

// ---------- saved choices ----------
const P = (name, coat, pattern, mane, tack, hat, neck, extras) => ({ name, coat, pattern, mane, tack, hat, neck, extras, love: 1 });
const S = { v: 1, fresh: true, person: { skin: '#dba070', hair: 'tail', hairColor: '#6a3b22', outfit: 'western', color: '#ff5f8f', hat: 'helmet' }, ponies: [P('Sparkle', '#c98548', 'plain', '#fff0cf', '#ff5f8f', 'bow', 'none', []), P('Snowdrop', '#f7f0e8', 'patch', 'rainbow', '#7a4fd0', 'horn', 'none', ['wraps']), P('Cocoa', '#6b3f2a', 'spots', '#ffc83d', '#0fa7a3', 'none', 'bell', []), P('Bluebell', '#8fcdf0', 'plain', '#8b5be0', '#f4b52e', 'flowers', 'none', [])], active: 0, partner: 0, hour: 17.3, flow: false, ribbons: 0, best: {}, sound: true };
try { const o = JSON.parse(localStorage.getItem('pony-rides') || 'null'); if (o && o.v === 1) Object.assign(S, o); } catch (e) { }
const save = () => { try { localStorage.setItem('pony-rides', JSON.stringify(S)); } catch (e) { } };

// ---------- sound ----------
let AC = null; const audio = () => { if (!S.sound) return null; if (!AC) try { AC = new AudioContext(); } catch (e) { return null; } if (AC.state === 'suspended') AC.resume(); return AC; };
function tone(f0, f1, len, vol = .15, type = 'sine', at = 0, vib = 0) {
  const a = audio(); if (!a) return; const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
  if (vib) { const l = a.createOscillator(), q = a.createGain(); l.frequency.value = 13; q.gain.value = vib; l.connect(q).connect(o.frequency); l.start(t); l.stop(t + len); }
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(a.destination); o.start(t); o.stop(t + len + .02);
}
const sfx = { hoof: v => tone(190 + Math.random() * 60, 70, .07, v, 'triangle'), whistle: () => { tone(1100, 2100, .22, .13); tone(2100, 1300, .3, .13, 'sine', .24); }, neigh: () => { tone(900, 420, .75, .07, 'sawtooth', 0, 70); tone(1250, 600, .6, .03, 'triangle', .05, 90); }, pop: () => tone(520, 880, .1, .1), ding: () => { tone(880, 880, .25, .12); tone(1320, 1320, .35, .1, 'sine', .08); }, beep: hi => tone(hi ? 980 : 490, hi ? 980 : 490, hi ? .5 : .18, .13, 'triangle'), bonk: () => tone(240, 90, .2, .2, 'square'), munch: () => [0, .18, .36].forEach(t => tone(260, 120, .08, .15, 'triangle', t)), win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, .26, .12, 'triangle', i * .13)) };

// ---------- scene ----------
const canvas = $('view'), R = new THREE.WebGLRenderer({ canvas, antialias: true }); R.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(52, 1, .3, 1400); let W = 1, H = 1;
const resize = () => { W = innerWidth; H = innerHeight; R.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); }; addEventListener('resize', resize); resize();

function burstPool(draw, n) {
  const pos = new Float32Array(n * 3).fill(-999), col = new Float32Array(n * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: .42, map: canvasTex(64, 64, draw), transparent: true, depthWrite: false, vertexColors: true, alphaTest: .05 })); pts.frustumCulled = false; scene.add(pts);
  const L = Array.from({ length: n }, () => ({ t: 0, v: new V3(), g: 0 })); let k = 0;
  return { emit(x, y, z, c, v, life, grav) { k = (k + 1) % n; const q = C(c); pos.set([x, y, z], k * 3); col.set([q.r, q.g, q.b], k * 3); L[k].t = life; L[k].v.set(...v); L[k].g = grav; g.attributes.color.needsUpdate = true; }, step(dt) { for (let i = 0; i < n; i++) { const p = L[i]; if (p.t <= 0) continue; p.t -= dt; p.v.y -= p.g * dt; pos[i * 3] += p.v.x * dt; pos[i * 3 + 1] += p.v.y * dt; pos[i * 3 + 2] += p.v.z * dt; if (p.t <= 0) pos[i * 3 + 1] = -999; } g.attributes.position.needsUpdate = true; } };
}
const ball = burstPool(g => { g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 22, 0, 7); g.fill(); }, 260), spark = burstPool(g => { g.fillStyle = '#fff'; star2d(g, 32, 34, 30); g.fill(); }, 400), heart = burstPool(g => { g.fillStyle = '#fff'; g.translate(0, 0); g.beginPath(); g.moveTo(32, 58); g.bezierCurveTo(-14, 28, 10, -6, 32, 16); g.bezierCurveTo(54, -6, 78, 28, 32, 58); g.fill(); }, 60);
const burst = (pool, x, y, z, n, cols, sp = 2.5, life = 1, grav = 3) => { for (let i = 0; i < (CALM ? n / 4 : n); i++) { const a = Math.random() * TAU; pool.emit(x + Math.sin(a) * .3, y, z + Math.cos(a) * .3, pick(cols), [Math.sin(a) * sp * Math.random(), sp * (.4 + Math.random()), Math.cos(a) * sp * Math.random()], life * (.6 + Math.random() * .6), grav); } };
const hearts = e => burst(heart, e.x, ground(e) + 2.6, e.z, 9, ['#ff5f8f', '#ff9ab8', '#e8335f'], 1.3, 1.5, -.3);

// ---------- riders and ponies ----------
const ground = e => heightAt(e.x, e.z);
const newPony = look => { const m = makePony(look); scene.add(m.root); return { look, m, x: 0, z: 0, h: 0, v: 0, y: 0, vy: 0, graze: 0, hoof: 0 }; };
const newPerson = look => { const m = makePerson(look); scene.add(m.root); return { look, m, x: 0, z: 0, h: 0, v: 0, y: 0, vy: 0, wave: 0, on: null, hopT: 0 }; };
const drop = o => { o.parent?.remove(o); o.traverse(q => q.geometry?.dispose()); };
function relook(e, make) { const old = e.m; e.m = make(e.look); if (make === makePerson) old.root.parent.add(e.m.root); else { scene.add(e.m.root); [...old.seat.children].forEach(c => e.m.seat.add(c)); } drop(old.root); if (e.on) e.m.root.position.set(0, 0, 0); }
function sit(p, pony) { p.on = pony; pony.rider = p; pony.m.seat.add(p.m.root); p.m.root.position.set(0, 0, 0); p.m.root.rotation.set(0, 0, 0); }
function stand(p) { const o = p.on; if (!o) return; p.on = null; o.rider = null; scene.add(p.m.root); for (const s of [1, -1]) { p.x = o.x + Math.cos(o.h) * 1.35 * s; p.z = o.z - Math.sin(o.h) * 1.35 * s; const a = p.x, b = p.z; push(p, .4); if (Math.hypot(a - p.x, b - p.z) < .1) break; } p.h = o.h; p.v = 0; p.y = 0; p.vy = 0; }
function push(e, r) {
  let hit = false;
  for (const s of solids) {
    const dx = e.x - s.x, dz = e.z - s.z;
    if (s.r) { const d = Math.hypot(dx, dz), m = s.r + r; if (d < m && d > 0) { e.x = s.x + dx / d * m; e.z = s.z + dz / d * m; hit = true; } }
    else { const ox = s.hw + r - Math.abs(dx), oz = s.hd + r - Math.abs(dz); if (ox > 0 && oz > 0) { if (ox < oz) e.x += Math.sign(dx || 1) * ox; else e.z += Math.sign(dz || 1) * oz; hit = true; } }
  }
  e.x = clamp(e.x, -BOUND.x, BOUND.x); e.z = clamp(e.z, BOUND.z0, BOUND.z1); return hit;
}
function move(e, dir, speed, dt, o = {}) {
  if (dir !== null) { const d = wrap(dir - e.h), t = (o.turn || 3.4) * dt; e.h = wrap(e.h + clamp(d, -t, t)); if (Math.abs(d) > 1.7) speed *= .45; }
  e.v += clamp(speed - e.v, -dt * 16, dt * (o.acc || 8)); if (Math.abs(e.v) < .02) e.v = 0;
  e.x += Math.sin(e.h) * e.v * dt; e.z += Math.cos(e.h) * e.v * dt; if (!o.ghost) push(e, o.r || .8);
}
const jump = e => { if (e.y === 0) { e.vy = e.look.coat ? 6.4 : 4.8; e.y = .01; } };
function settle(e, dt) { if (e.y > 0) { e.y += e.vy * dt; e.vy -= 15 * dt; if (e.y <= 0) { e.y = 0; e.vy = 0; if (e.look.coat) burst(ball, e.x, ground(e) + .1, e.z, 7, ['#e9c896', '#f3dcb4'], 1.4, .5); } } }
function drawPony(e, dt, t) {
  settle(e, dt); const y = ground(e), up = heightAt(e.x + Math.sin(e.h) * 1.2, e.z + Math.cos(e.h) * 1.2) - heightAt(e.x - Math.sin(e.h) * 1.2, e.z - Math.cos(e.h) * 1.2);
  e.m.root.position.set(e.x, y + e.y, e.z); e.m.root.rotation.set(-Math.atan2(up, 2.4), e.h, 0, 'YXZ'); animPony(e.m, Math.abs(e.v), dt, t, e.graze, e.y > .05);
  const step = Math.floor(e.m.phase / (Math.PI / 2)); if (step !== e.hoof) { e.hoof = step; if (e.v > .5 && !e.y) { const n = dist(e, focus); if (n < 26 && playing) sfx.hoof((e === mine() ? .13 : .035) * (1 - n / 28)); const wet = Math.hypot(e.x - LAKE.x, e.z - LAKE.z) < LAKE.r - 1; if (wet) burst(ball, e.x, y + .7, e.z, 5, ['#d9f6ff', '#9be4f7'], 2.4, .6, 8); else if (e.v > 8) burst(ball, e.x - Math.sin(e.h), y + .12, e.z - Math.cos(e.h), 1, ['#ecd3a6', '#dfc190'], .9, .5, 0); if (e.look.extras.includes('sparkle')) burst(spark, e.x - Math.sin(e.h) * 1.1, y + 1, e.z - Math.cos(e.h) * 1.1, 3, RAINBOW, 1, 1.1, .8); } }
}
function drawPerson(p, dt, t) {
  settle(p, dt); if (p.wave > 0) p.wave -= dt;
  if (p.on) { p.x = p.on.x; p.z = p.on.z; p.h = p.on.h; animPerson(p.m, 0, dt, t, true, p.wave, clamp((p.on.v - 8) / 5, 0, 1)); if (p.hopT > 0) { p.hopT = Math.max(0, p.hopT - dt * 2.6); const k = p.hopT; p.m.root.position.set(k * .9, -k * .9 + Math.sin(k * Math.PI) * 1.1, 0); } }
  else { p.m.root.position.set(p.x, ground(p) + p.y, p.z); p.m.root.rotation.set(0, p.h, 0); animPerson(p.m, Math.abs(p.v), dt, t, false, p.wave); }
}

let me = null, herd = [], crew = [], playing = false, started = false, focus = { x: 0, z: 62 };
const mine = () => herd[S.active], lead = () => me.on || me;
const stallPos = k => ({ x: STABLE.x - 13 + (k + .5) * 6.5, z: STABLE.z + .7, h: Math.PI });
const place = (e, o) => Object.assign(e, { x: o.x, z: o.z, h: o.h, v: 0, y: 0, vy: 0, state: null });

// ---------- people of Hollywood ----------
const L = (skin, hair, hairColor, outfit, color, hat) => ({ skin: SKINS[skin][1], hair, hairColor, outfit, color, hat });
const CAST = [
  { name: 'Ruby', look: L(4, 'curly', '#2b2029', 'star', '#e0433c', 'none'), pony: P('Popcorn', '#efc271', 'plain', '#ffffff', '#d93a3a', 'none', 'medal', ['wraps']), at: ['tour', 0], says: ['I want to be a film star. My pony wants to be a bigger one!', 'Popcorn once ate a whole script. It was a good script, too.'] },
  { name: 'Theo', look: L(0, 'short', '#e0572f', 'western', '#0fa7a3', 'cowboy'), pony: P('Biscuit', '#6b3f2a', 'patch', '#fff0cf', '#0fa7a3', 'none', 'scarf', []), at: ['stand', -17, 46, 2.4], says: ['Howdy! Try riding all the way up to the big white letters.', 'If your pony wanders off, press the star. Works every time.'] },
  { name: 'Coco', look: L(5, 'buns', '#2b2029', 'dress', '#ffc83d', 'none'), pony: P('Jellybean', '#b9a0ea', 'spots', '#ff6fa8', '#f4b52e', 'crown', 'none', ['tailbow']), at: ['walk', 20, 90, 10], says: ['I am looking for the pinkest star on the pavement.', 'Did you know ponies love carrots more than cupcakes? I do not.'] },
  { name: 'Jasper', look: L(2, 'short', '#2b2029', 'silks', '#7a4fd0', 'helmet'), pony: P('Rocket', '#3a3550', 'plain', '#17b3ab', '#7a4fd0', 'none', 'none', ['glasses', 'wraps']), at: ['loop', 150], says: ['Rocket is the fastest pony in town. Well, maybe after yours.', 'Jump over the pink poles in the race and you keep your speed.'] },
  { name: 'Marigold', look: L(1, 'long', '#f2c963', 'tee', '#3fae62', 'flowers'), pony: P('Clover', '#96dcbc', 'plain', '#fff0cf', '#ff5f8f', 'flowers', 'lei', []), at: ['stand', -46, 62, 4.2], says: ['The lake is lovely. Ponies can paddle right through the middle.', 'Come back at night. The street lights look like fairy lights.'] },
  { name: 'Sunny', look: L(3, 'braids', '#8b5be0', 'western', '#3577e0', 'crown'), pony: P('Marshmallow', '#f7a3bd', 'rainbow', '#ffffff', '#fbf7f2', 'bow', 'none', ['wings', 'sparkle']), at: ['stand', 54, 66, 3.6], says: ['I help at the stables. Brushing is my favourite job.', 'Every pony here gets a bedtime story.'] }];
const mate = () => crew[S.partner];
function homeNPC(n) { const [k, a, b, c] = n.at; n.mode = k; n.pause = 0; if (k === 'stand') { place(n.pony, { x: a, z: b, h: c }); if (n.p.on) stand(n.p); place(n.p, { x: a + Math.cos(c) * 1.6 + Math.sin(c) * .8, z: b - Math.sin(c) * 1.6 + Math.cos(c) * .8, h: c }); } else if (k === 'walk') { if (n.p.on) stand(n.p); place(n.p, { x: a, z: c, h: Math.PI / 2 }); place(n.pony, { x: 58, z: -40, h: 1 }); } else { const Q = PATHS[k]; n.i = a % Q.length; place(n.pony, { x: Q[n.i].x, z: Q[n.i].z, h: 0 }); if (!n.p.on) sit(n.p, n.pony); } }
function joinMe(n) { n.mode = 'mate'; const l = lead(); if (!n.p.on) sit(n.p, n.pony); if (dist(n.pony, l) > 25) { place(n.pony, { x: l.x - Math.cos(l.h) * 3.2, z: l.z + Math.sin(l.h) * 3.2, h: l.h }); push(n.pony, .8); } }
function setMate(i) { if (S.partner !== i) { const old = crew[S.partner]; S.partner = i; if (old) homeNPC(old); } joinMe(crew[i]); save(); }
function along(e, Q, st, off, speed, dt, closed, o) { // follow a path of points about 2 m apart
  const n = Q.length, at = i => Q[closed ? (i % n + n) % n : clamp(i, 0, n - 1)]; let a = at(st.i);
  for (let k = 0; k < 4 && Math.hypot(at(st.i + 1).x - e.x, at(st.i + 1).z - e.z) < Math.hypot(a.x - e.x, a.z - e.z) + .1 && (closed || st.i < n - 1); k++) { st.i++; a = at(st.i); }
  const b = at(st.i + 4), c = at(st.i + 5), q = Math.atan2(c.x - b.x, c.z - b.z) || 0; move(e, Math.atan2(b.x - Math.cos(q) * off - e.x, b.z + Math.sin(q) * off - e.z), speed, dt, { ghost: true, turn: 4, ...o });
}
function stepNPC(n, dt, t) {
  const d = dist(n.p.on || n.p, focus);
  if (n.mode === 'tour' || n.mode === 'loop') along(n.pony, PATHS[n.mode], n, n.mode === 'loop' ? 2.6 : -2.8, d < 7 && !game ? 0 : 4.6, dt, true);
  else if (n.mode === 'walk') { if (d < 6 && !game) { move(n.p, Math.atan2(focus.x - n.p.x, focus.z - n.p.z), 0, dt, { turn: 6, ghost: true }); } else { const [, a, b] = n.at; if (n.p.x > b) n.dir = -1; if (n.p.x < a) n.dir = 1; move(n.p, (n.dir || 1) * Math.PI / 2, 1.5, dt, { ghost: true, turn: 5 }); } }
  else if (n.mode === 'stand') { n.pony.v = 0; n.pony.graze = lerp(n.pony.graze, Math.sin(t * .25 + n.pony.x) > 0 ? 1 : 0, dt); if (d < 12) n.p.h += wrap(Math.atan2(focus.x - n.p.x, focus.z - n.p.z) - n.p.h) * Math.min(1, dt * 5); }
  else if (n.mode === 'mate') {
    const l = lead(), s = l.v > 5 ? 2.9 : 3.3, tx = l.x - Math.cos(l.h) * s - Math.sin(l.h) * .5, tz = l.z + Math.sin(l.h) * s - Math.cos(l.h) * .5, D = Math.hypot(tx - n.pony.x, tz - n.pony.z); n.pony.graze = lerp(n.pony.graze, 0, dt * 3);
    if (D > 60) joinMe(n); else if (D > 1.1) move(n.pony, Math.atan2(tx - n.pony.x, tz - n.pony.z), Math.min(16, l.v + (D - .8) * 1.5), dt, { turn: 4.5, acc: 14 }); else move(n.pony, l.v > .5 ? l.h : null, l.v * .96, dt, { turn: 3 });
    if (l.y > .5 && l.on === undefined && n.pony.y === 0 && D < 8) jump(n.pony);
  }
  if (!n.hi && d < 9 && playing) { n.hi = 1; n.p.wave = 1.6; } if (d > 26) n.hi = 0;
  if (n.p !== null && n.mode !== 'mate' && !game && d < 1.7) { const l = lead(), o = n.p.on || n.p, a = Math.atan2(l.x - o.x, l.z - o.z); l.x += Math.sin(a) * (1.7 - d); l.z += Math.cos(a) * (1.7 - d); }
}

// ---------- your pony when you are not on it ----------
function stepMine(dt, t) {
  const o = mine(); if (o.rider) { o.graze = lerp(o.graze, 0, dt * 6); return; } const d = dist(o, me);
  if (o.state === 'come') {
    o.graze = lerp(o.graze, 0, dt * 8); if (d < 2.7) { o.state = null; o.wait = 14; o.v *= .3; sfx.neigh(); hearts(o); say(`${o.look.name} came back to you!`); return; }
    move(o, Math.atan2(me.x - o.x, me.z - o.z) + (o.dodge > 0 ? o.side * 1.25 : 0), Math.min(14, 3 + d * .9), dt, { turn: 5, acc: 14 }); o.dodge -= dt; o.tick = (o.tick || 0) + dt;
    if (o.tick > .7) { if (o.last - d < 1.2) { if (o.dodge > -1) { o.bad = (o.bad || 0) + 1; } o.dodge = .9; o.side = o.bad % 2 ? -1 : 1; if (o.bad > 3) { place(o, { x: me.x + Math.sin(me.h) * 2.4, z: me.z + Math.cos(me.h) * 2.4, h: me.h + Math.PI }); push(o, .9); o.state = 'come'; o.bad = 0; burst(spark, o.x, ground(o) + 1.2, o.z, 24, RAINBOW); } } o.last = d; o.tick = 0; }
  } else { // potters about, nibbling grass, and slowly gets lost
    o.wait = (o.wait ?? 14) - dt; if (o.wait < 0 && !panelOpen) { o.wait = 7 + Math.random() * 7; const a = Math.random() * TAU, r = 6 + Math.random() * 10; o.goal = d > 55 ? { x: me.x, z: me.z } : { x: o.x + Math.sin(a) * r, z: o.z + Math.cos(a) * r }; }
    if (o.goal && dist(o, o.goal) > 1.5 && o.wait > 1) { o.graze = lerp(o.graze, 0, dt * 4); move(o, Math.atan2(o.goal.x - o.x, o.goal.z - o.z), 2.1, dt, { turn: 2 }); } else { o.goal = null; o.graze = lerp(o.graze, 1, dt * 1.5); move(o, null, 0, dt); }
  }
}
function whistle() {
  sfx.whistle(); const o = mine(); if (me.on) { sfx.neigh(); hearts(o); say(`${o.look.name} is right here with you!`); return; }
  me.wave = 1.4; const d = dist(o, me); if (d < 3.5) { hearts(o); say(`${o.look.name} is right beside you!`); return; }
  if (d > 48) { const a = camYaw + Math.PI * .8; place(o, { x: clamp(me.x + Math.sin(a) * 42, -160, 160), z: clamp(me.z + Math.cos(a) * 42, -150, 155), h: a + Math.PI }); push(o, 1); }
  o.state = 'come'; o.goal = null; o.tick = 0; o.last = 999; o.bad = 0; o.dodge = 0; say(`Here comes ${o.look.name}!`);
}
function getOn(quiet) { const o = mine(); o.state = null; o.goal = null; o.wait = 14; sit(me, o); me.v = 0; if (!quiet) { me.hopT = 1; sfx.pop(); } }
function getOff() { mine().wait = 14; stand(me); sfx.pop(); fast(false); }
function rideBtn() { if (tour) return endTour(); if (me.on) return getOff(); const o = mine(); if (dist(o, me) < 4) getOn(); else whistle(); }
function bring(o) { if (dist(o, me) > 6) { place(o, { x: me.x - Math.cos(me.h) * 2.6, z: me.z + Math.sin(me.h) * 2.6, h: me.h }); push(o, .9); } }
function swapPony(k) { if (k === S.active) return; const was = !!me.on, o = mine(), at = { x: o.x, z: o.z, h: o.h }; if (was) stand(me); place(o, stallPos(S.active)); o.graze = 0; S.active = k; place(mine(), at); if (was) getOn(true); else bring(mine()); sfx.neigh(); save(); }

// ---------- controls ----------
const keys = {}, stick = { x: 0, y: 0, id: null }; let camYaw = Math.PI, camUp = .3, drag = null, dragT = 0, gallop = false;
const fast = v => { gallop = v; $('fast').setAttribute('aria-pressed', v); };
const doJump = () => { const e = lead(); if (playing && !panelOpen && e.y === 0) { jump(e); sfx.pop(); } };
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || !playing) return; const k = e.key.toLowerCase(); if (k === 'escape') return closePanel(); if (panelOpen || talking) return;
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault(); keys[k] = 1; if (e.repeat) return;
  if (k === ' ') doJump(); if (k === 'e') rideBtn(); if (k === 'q') whistle(); if (k === 'g') fast(!gallop); if (k === 'f' && !$('near').hidden) $('near').click();
});
addEventListener('keyup', e => { delete keys[e.key.toLowerCase()]; }); addEventListener('blur', () => { for (const k in keys) delete keys[k]; });
const sk = $('stick'), knob = sk.firstElementChild, stickMove = e => { const b = sk.getBoundingClientRect(), r = b.width * .42; let x = (e.clientX - b.left - b.width / 2) / r, y = -(e.clientY - b.top - b.height / 2) / r; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; knob.style.transform = `translate(${x * r}px,${-y * r}px)`; };
sk.addEventListener('pointerdown', e => { stick.id = e.pointerId; sk.setPointerCapture(e.pointerId); stickMove(e); }); sk.addEventListener('pointermove', e => { if (e.pointerId === stick.id) stickMove(e); });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) sk.addEventListener(n, () => { stick.id = null; stick.x = stick.y = 0; knob.style.transform = ''; });
canvas.addEventListener('pointerdown', e => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => { if (!drag || drag.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; if (panelOpen || !playing) edYaw += dx * .009; else { camYaw -= dx * .006; camUp = clamp(camUp + dy * .004, .1, 1.1); dragT = 1.6; } });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => drag = null);
document.addEventListener('contextmenu', e => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
const press = (id, f) => $(id).addEventListener('click', e => { f(e); e.currentTarget.blur(); });
$('jump').addEventListener('pointerdown', doJump); press('fast', () => { fast(!gallop); sfx.pop(); }); press('call', whistle); press('ride', rideBtn); press('map', () => openPanel('play'));
const sndUI = () => $('snd').setAttribute('aria-pressed', S.sound); press('snd', () => { S.sound = !S.sound; sndUI(); save(); sfx.pop(); }); sndUI();
document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => { sfx.pop(); b.blur(); panelOpen === b.dataset.open ? closePanel() : openPanel(b.dataset.open); }));

function control(dt) {
  let x = stick.x + ((keys.d || keys.arrowright) ? 1 : 0) - ((keys.a || keys.arrowleft) ? 1 : 0), y = stick.y + ((keys.w || keys.arrowup) ? 1 : 0) - ((keys.s || keys.arrowdown) ? 1 : 0);
  if (panelOpen || talking || (game && game.phase !== 'go')) x = y = 0; const m = Math.min(1, Math.hypot(x, y)), e = lead(), run = gallop || keys.shift;
  if (tour) { along(e, PATHS.tour, tour, 0, 5.6, dt, true); return; }
  const dir = m > .12 ? camYaw - Math.atan2(x, y) : null, wet = Math.hypot(e.x - LAKE.x, e.z - LAKE.z) < LAKE.r ? .7 : 1;
  if (me.on) move(e, dir, dir === null ? 0 : (run ? 14 : 7.2) * m * wet * (e.slow > 0 ? .4 : 1), dt, { turn: run ? 2.5 : 3.2, acc: run ? 8 : 9 }); else move(e, dir, dir === null ? 0 : (run ? 6 : 3.9) * m, dt, { turn: 9, acc: 20, r: .4 });
  if (e.slow > 0) e.slow -= dt;
  if (me.on) for (const h of HURDLES) { const dx = e.x - h.x, dz = e.z - h.z, f = dx * Math.sin(h.h) + dz * Math.cos(h.h), s = dx * Math.cos(h.h) - dz * Math.sin(h.h); if (Math.abs(f) < .7 && Math.abs(s) < 4.8 && clock - h.hit > 2) { h.hit = clock; if (e.y < .5) { sfx.bonk(); e.slow = .9; e.v *= .35; burst(spark, h.x, ground(h) + 1, h.z, 10, ['#ff5f8f', '#fff7ea']); } else { sfx.ding(); if (game) say('Super jump!', 1.2); burst(spark, e.x, ground(e) + 2, e.z, 18, RAINBOW); } } }
  if (dir !== null && dragT <= 0) { const o = wrap(e.h - camYaw); camYaw += o * Math.min(1, dt * 1.7) * (.25 + .75 * Math.max(0, Math.cos(o))); } if (m > .12) dragT -= dt;
}

// ---------- camera ----------
let edYaw = .55, tilt = 0; const look = new V3(), eye = new V3(); let snap = true;
function camera(dt, t) {
  const e = lead(), narrow = W < H; let yaw, D, up, tx = e.x, tz = e.z, ty, fov = narrow ? 62 : 52, ox = 0, oy = 0; const ed = !started ? 'title' : panelOpen;
  if (ed === 'title' || ed === 'person' || ed === 'pony' || ed === 'mate') {
    const who = ed === 'person' ? me : ed === 'mate' ? mate().pony : mine(); tx = who.x; tz = who.z; yaw = who.h + Math.PI + edYaw; ty = ground(who) + (ed === 'person' ? me.on ? 2.45 : .9 : 1.45); D = ed === 'person' ? (me.on ? 3.7 : 3.4) : ed === 'title' ? 8.2 : 6.8; up = ed === 'title' ? .02 : .13;
    if (ed === 'title') { D = narrow ? 11.5 : 9; ty += narrow ? 1.1 : 1.35; yaw += Math.sin(t * .3) * .05; if (narrow) ox = -W * .16; }
    else if ($('panel').clientWidth < W * .9) { ox = $('panel').clientWidth / 2; D *= Math.max(1, 1.25 * H / (W - ox * 2)); } else { oy = $('panel').clientHeight / 2; D *= ed === 'person' ? 1.35 : 1.6; }
  } else { if (tour) camYaw += wrap(e.h + .5 - camYaw) * Math.min(1, dt * .8) * (dragT > 0 ? 0 : 1); if (tour) dragT -= dt; yaw = camYaw; D = (me.on ? 7.4 : 5) * (narrow ? 1.25 : 1); { const q = heightAt(e.x + Math.sin(yaw) * 7, e.z + Math.cos(yaw) * 7) - heightAt(e.x - Math.sin(yaw) * 7, e.z - Math.cos(yaw) * 7); tilt += (Math.atan(q / 14) - tilt) * (snap ? 1 : Math.min(1, dt * 3)); } up = camUp - tilt * .9; ty = ground(e) + (me.on ? 2.1 : 1.35) + e.y * .4; if (panelOpen) { if ($('panel').clientWidth < W * .9) ox = 200; else oy = $('panel').clientHeight / 2; } if (!CALM) fov += clamp(e.v - 8, 0, 6) * 1.6; }
  const cu = Math.cos(up); let d = D; for (let s = 1; s <= D; s += .5) { const x = tx - Math.sin(yaw) * s * cu, z = tz - Math.cos(yaw) * s * cu, y = ty + Math.sin(up) * s; if (y < 11 && solids.some(b => b.hw > 1 && b.hd > 1 && Math.abs(x - b.x) < b.hw + .35 && Math.abs(z - b.z) < b.hd + .35)) { d = Math.max(1.6, s - .5); break; } }
  const k = snap ? 1 : Math.min(1, dt * 9); snap = false; look.lerp(new V3(tx, ty, tz), snap ? 1 : Math.min(1, dt * 14)); eye.lerp(new V3(tx - Math.sin(yaw) * cu * d, ty + Math.sin(up) * d, tz - Math.cos(yaw) * cu * d), k); if (k === 1) look.set(tx, ty, tz); eye.y = Math.max(eye.y, heightAt(eye.x, eye.z) + .5);
  cam.position.copy(eye); cam.lookAt(look); cam.fov += (fov - cam.fov) * Math.min(1, dt * 4); if (ox || oy) cam.setViewOffset(W, H, ox, oy, W, H); else if (cam.view) cam.clearViewOffset(); cam.updateProjectionMatrix();
}

// ---------- racing ----------
let game = null, tour = null; const GAMES = { loop: ['Hollywood Loop', 'Race all the way round town. Jump the pink poles!', 'flag'], dash: ['Sign Dash', 'Zoom up the hill to the giant letters.', 'hill'], stars: ['Catch the Star', 'Be first to each star. Five stars wins!', 'star'] };
const gates = [0, 1].map(() => { const p = new Part(); for (const e of [-1, 1]) { p.add(G.cyl(.18, .22, 5, 10), '#fff7ea', [e * 5, 2.5, 0]); p.add(G.star, '#ffd84d', [e * 5, 5.5, 0], [0, 0, 0], .6); } p.add(G.box, '#ff5f8f', [0, 4.7, 0], [0, 0, 0], [9.8, .9, .15]); for (let k = 0; k < 7; k++) p.add(G.star, '#ffffff', [(k - 3) * 1.35, 4.7, 0], [0, 0, 0], [.28, .28, .9]); const m = p.mesh(); m.visible = false; scene.add(m); return m; });
const prize = (() => { const p = new Part(); p.add(G.star, '#ffd23d'); const m = p.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#ffb020', emissiveIntensity: .55, roughness: .35 })), r = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 26, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe58a', transparent: true, opacity: .28, side: THREE.DoubleSide, depthWrite: false })); r.position.y = 12; const g = new THREE.Group(); m.scale.setScalar(1.15); g.add(m, r); g.visible = false; g.userData.s = m; scene.add(g); return g; })();
const setGate = (g, Q, i) => { const a = Q[Math.min(i, Q.length - 2)], b = Q[Math.min(i, Q.length - 2) + 1]; g.visible = true; g.position.set(a.x, heightAt(a.x, a.z), a.z); g.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); };
const nth = n => ['1st', '2nd', '3rd', '4th'][n], secs = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function startGame(kind) {
  endTour(true); closePanel(true); endTalk(); if (game) stopGame(); const o = mine(); if (!me.on) getOn(true); o.y = 0; o.slow = 0;
  const others = crew.filter((n, i) => i !== S.partner).sort(() => Math.random() - .5).slice(0, 2), rivals = [mate(), ...others]; const Q = kind === 'stars' ? null : kind === 'loop' ? [...PATHS.loop.slice(0, -1), ...PATHS.loop.slice(0, 7)] : PATHS.dash;
  game = { kind, phase: 'count', t: -3.6, Q, i: 0, score: 0, rivals, order: [] }; fast(true); snap = true; dragT = 0;
  const grid = [0, 1, 2, 3].map(k => (k - 1.5) * 2.5), slots = [grid[1], grid[2], grid[0], grid[3]], base = Q ? Q[1] : { x: 0, z: 118 }, h = Q ? Math.atan2(Q[4].x - Q[1].x, Q[4].z - Q[1].z) : Math.PI;
  const put = (e, s) => { place(e, { x: base.x - Math.cos(h) * s, z: base.z + Math.sin(h) * s, h }); e.graze = 0; }; put(o, slots[0]); camYaw = h; camUp = .3;
  rivals.forEach((n, k) => { n.mode = 'race'; if (!n.p.on) sit(n.p, n.pony); put(n.pony, slots[k + 1]); n.i = 1; n.off = slots[k + 1]; n.score = 0; n.done = 0; n.pace = [12.3, 12.9, 11.8][k]; n.wait = 0; }); if (Q) { setGate(gates[0], Q, 30); setGate(gates[1], Q, Q.length - 1); } else newStar(); $('race').hidden = false; say(GAMES[kind][1], 3);
}
function newStar() { let x, z, n = 0; do { x = -40 + Math.random() * 80; z = 58 + Math.random() * 62; } while (n++ < 60 && (solids.some(s => s.r ? Math.hypot(s.x - x, s.z - z) < s.r + 2 : Math.abs(s.x - x) < s.hw + 3 && Math.abs(s.z - z) < s.hd + 3) || Math.hypot(LAKE.x - x, LAKE.z - z) < LAKE.r + 5 || Math.hypot(x - mine().x, z - mine().z) < 20)); game.star = { x, z }; prize.position.set(x, heightAt(x, z), z); prize.visible = true; game.rivals.forEach(r => r.wait = .5 + Math.random() * 1.1); }
function clearGame() { gates.forEach(g => g.visible = false); prize.visible = false; $('race').hidden = true; $('count').hidden = true; fast(false); game.rivals.forEach(n => n === mate() ? joinMe(n) : homeNPC(n)); }
function stopGame() { if (!game) return; clearGame(); game = null; }
function finish(board) {
  const g = game, at = board.findIndex(b => b.me), gain = [3, 2, 1, 1][at]; g.phase = 'over'; S.ribbons += gain; let rec = false; if (g.Q && (!S.best[g.kind] || g.t < S.best[g.kind])) { rec = !!S.best[g.kind]; S.best[g.kind] = g.t; } save(); sfx.win(); const e = mine();
  for (let k = 0; k < 4; k++) setTimeout(() => burst(spark, e.x, ground(e) + 3, e.z, 45, RAINBOW, 6, 1.8, 5), k * 350);
  setTimeout(() => { if (game !== g) return; clearGame(); game = null; openPanel('result', { board, at, gain, kind: g.kind, t: g.t, rec }); }, 2300);
}
function stepGame(dt) {
  const g = game, o = mine(); const was = g.t; g.t += g.phase === 'over' ? 0 : dt;
  if (g.phase === 'count') { const n = Math.ceil(-g.t); if (n !== Math.ceil(-was) || $('count').hidden) { if (n <= 3 && n > 0) { $('count').hidden = false; $('count').textContent = n; sfx.beep(); } if (n <= 0) { $('count').textContent = 'Go!'; sfx.beep(1); g.phase = 'go'; g.t = 0; setTimeout(() => $('count').hidden = true, 800); } } }
  const go = g.phase !== 'count';
  if (g.Q) {
    const Q = g.Q, last = Q.length - 1; let b = g.i, bd = 15; for (let k = g.i; k < Math.min(last, g.i + 22) + 1; k++) { const d = dist(Q[k], o); if (d < bd) { bd = d; b = k; } } if (g.phase === 'go') g.i = b;
    for (const n of g.rivals) { const gap = g.i - n.i, sp = n.done ? 0 : clamp(n.pace + clamp(gap * .09, -3.4, 1.7), 8, 14.4); if (go) along(n.pony, Q, n, n.off, sp, dt, false, { acc: 7 }); if (g.kind === 'loop') for (const h of HURDLES) if (dist(h, n.pony) < 4.6 && n.pony.v > 6) jump(n.pony); if (!n.done && n.i >= last - 1) n.done = g.t; }
    const ahead = g.rivals.filter(n => n.done || n.i > g.i).length; $('rpos').textContent = nth(ahead); $('rinfo').textContent = secs(Math.max(0, g.t)); $('rbar').style.width = g.i / last * 100 + '%';
    if (g.phase === 'go') { const nx = Math.min(last, (Math.floor(g.i / 30) + 1) * 30); if (nx !== g.nx) { if (g.nx) { sfx.ding(); } g.nx = nx; setGate(gates[0], Q, nx); }
      if (g.i >= last - 1) { const R = g.rivals.map(n => ({ name: n.name, v: n.done || 1e3 - n.i })).sort((a, b) => a.v - b.v); R.splice(R.filter(r => r.v < g.t).length, 0, { me: 1, name: 'You' }); finish(R); }
      else if (dist(Q[g.i], o) > 22) { if (!g.lost) say('Head back to the trail. Follow the arches!'); g.lost = 1; } else g.lost = 0; }
  } else {
    const st = g.star; prize.userData.s.rotation.y += dt * 3; prize.userData.s.position.y = 2 + Math.sin(clock * 3) * .25; const all = [{ e: o, me: 1, get: () => g.score++ }, ...g.rivals.map(n => ({ e: n.pony, n, get: () => n.score++ }))];
    for (const n of g.rivals) { n.wait -= dt; const d = dist(n.pony, st); move(n.pony, go && n.wait < 0 ? Math.atan2(st.x - n.pony.x, st.z - n.pony.z) + Math.sin(clock * 1.3 + n.off) * .3 * clamp(d / 12, 0, 1) : null, go && g.phase === 'go' && n.wait < 0 ? Math.min(n.pace * .74, 4 + d) : 0, dt, { turn: 3.4 }); }
    if (g.phase === 'go') for (const a of all) if (dist(a.e, st) < 2.6) { a.get(); burst(spark, st.x, ground(st) + 2, st.z, 30, ['#ffd84d', '#ffffff', '#ff9d4d'], 4); if (a.me) sfx.ding(); say(a.me ? 'You caught it!' : `${a.n.name} caught that one!`, 1.4); if ((a.me ? g.score : a.n.score) >= 5) { prize.visible = false; const B = [{ me: 1, name: 'You', s: g.score }, ...g.rivals.map(n => ({ name: n.name, s: n.score }))].sort((p, q) => q.s - p.s); finish(B); } else newStar(); break; }
    $('rpos').textContent = `${g.score} of 5`; $('rinfo').textContent = (b => b.score ? `${b.name} has ${b.score}` : 'Grab the star!')([...g.rivals].sort((a, b) => b.score - a.score)[0]); $('rbar').style.width = g.score * 20 + '%';
  }
}
press('rquit', () => { stopGame(); say('Race stopped. Back to riding!'); });

// ---------- sightseeing ride ----------
function startTour() { closePanel(true); if (!me.on) { bring(mine()); getOn(true); } const e = mine(); let b = 0; PATHS.tour.forEach((p, i) => { if (dist(p, e) < dist(PATHS.tour[b], e)) b = i; }); if (dist(PATHS.tour[b], e) > 25) { b = 0; place(e, { ...{ x: PATHS.tour[0].x, z: PATHS.tour[0].z }, h: Math.PI }); snap = true; } tour = { i: b, seen: {} }; fast(false); dragT = 0; say('Sit back! Your pony knows the way.'); }
function endTour(q) { if (!tour) return; tour = null; if (!q) { sfx.pop(); say('You have the reins!'); } }

// ---------- words on screen ----------
let sayT = 0, talking = null, near = null, clock = 0, uiT = 0; const say = (s, t = 3.2) => { $('say').textContent = s; $('say').hidden = false; sayT = t; };
function talk(n, line) {
  talking = n; stick.x = stick.y = 0; n.p.wave = 1.5; $('talk').hidden = false; $('acts').hidden = $('stick').hidden = $('near').hidden = true; const T = $('talk'), isMate = n === mate(); T.children[0].textContent = n.name; T.children[1].textContent = line || pick(n.says);
  const B = [[isMate ? 'Race with me!' : 'Be my partner', 1, () => { if (isMate) { endTalk(); openPanel('play'); } else { setMate(crew.indexOf(n)); sfx.win(); hearts(n.pony); talk(n, `Yes please! ${n.pony.look.name} and I will ride with you.`); } }], ['I like your pony', 0, () => { sfx.ding(); hearts(n.pony); talk(n, `Thank you! This is ${n.pony.look.name}. ${mine().look.name} is gorgeous too.`); }], ['Bye!', 0, () => { sfx.pop(); endTalk(); }]];
  T.children[2].replaceChildren(...B.map(([t, g, f]) => { const b = document.createElement('button'); b.textContent = t; if (g) b.className = 'go'; b.onclick = f; return b; }));
}
function endTalk() { if (!talking) return; talking = null; $('talk').hidden = true; $('acts').hidden = $('stick').hidden = false; }
$('near').addEventListener('click', e => { e.currentTarget.blur(); if (near) near.go(); });
const tagPos = new V3();
function ui(dt) {
  if (sayT > 0 && (sayT -= dt) <= 0) $('say').hidden = true;
  crew.forEach(n => { const e = n.p.on || n.p, d = dist(e, focus), T = n.tag; tagPos.set(e.x, ground(e) + e.y + (n.p.on ? 3.3 : 2.05), e.z).project(cam); const on = playing && !panelOpen && d < 24 && tagPos.z < 1 && Math.abs(tagPos.x) < 1; T.hidden = !on; if (on) { T.className = n === mate() ? 'mate' : ''; T.style.transform = `translate(${(tagPos.x + 1) / 2 * W}px,${(1 - tagPos.y) / 2 * H}px) translate(-50%,-100%)`; } });
  if ((uiT -= dt) > 0) return; uiT = .12; const e = lead(), o = mine(), d = dist(o, me);
  $('ride').lastElementChild.textContent = tour ? 'Take reins' : me.on ? 'Get off' : 'Get on'; $('ride').style.opacity = me.on || d < 4 ? 1 : .5; $('fast').lastChild.textContent = me.on ? 'Gallop' : 'Run';
  $('far').hidden = !!me.on || d < 14 || !!game || !!panelOpen; if (!$('far').hidden) { $('far').lastElementChild.textContent = `${o.look.name} is ${Math.round(d)} steps away`; $('far').firstElementChild.style.transform = `rotate(${wrap(camYaw - Math.atan2(o.x - me.x, o.z - me.z))}rad)`; } $('call').classList.toggle('look', !me.on && d > 20 && o.state !== 'come');
  near = null; if (!game && !tour && !panelOpen && !talking) { let bd = 5.2; crew.forEach(n => { const q = dist(n.p, e), lim = n === mate() ? 0 : bd; if (q < lim) { bd = q; near = { t: `Say hello to ${n.name}`, go: () => { sfx.pop(); talk(n); } }; } }); if (!near && Math.abs(e.x - STABLE.x) < 15 && Math.abs(e.z - (STABLE.z - 8)) < 7) near = { t: 'Visit the stables', go: () => { sfx.pop(); openPanel('stable'); } }; if (!near && dist(mate().p, e) < 4.6 && e.v < .5) near = { t: `Talk to ${mate().name}`, go: () => { sfx.pop(); talk(mate(), pick(['I love riding with you!', 'Where shall we go next?', ...mate().says])); } }; }
  $('near').hidden = !near; if (near) $('near').textContent = near.t;
  if (tour) for (const s of SIGHTS) if (!tour.seen[s[0]] && Math.hypot(e.x - s[1], e.z - s[2]) < (s[4] || 34)) { tour.seen[s[0]] = 1; say(`${s[0]}. ${s[3]}`, 6); break; }
  minimap();
}
const mini = $('mini').getContext('2d'), mapPic = document.createElement('canvas');
function paintMap() { mapPic.width = mapPic.height = 800; const g = mapPic.getContext('2d'); g.scale(2, 2); g.translate(200, 200); g.fillStyle = '#8fc65c'; g.fillRect(-200, -200, 400, 400); g.fillStyle = '#e3b878'; g.fillRect(-200, -200, 400, 90); g.lineJoin = 'round'; g.lineCap = 'round'; const l = (Q, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); Q.forEach(p => g.lineTo(p.x, p.z)); g.stroke(); }; l(PATHS.dash, 9, '#f6dfb4'); l(PATHS.loop, 10, '#f6dfb4'); g.fillStyle = '#7b6f88'; g.fillRect(-128, -8, 256, 16); g.fillStyle = '#4cc3e0'; g.beginPath(); g.arc(LAKE.x, LAKE.z, LAKE.r, 0, 7); g.fill(); g.fillStyle = '#e8857a'; solids.forEach(s => { if (s.hd > 5 && s.hw < 20) g.fillRect(s.x - s.hw, s.z - s.hd, s.hw * 2, s.hd * 2); }); g.fillStyle = '#fff'; g.fillRect(-40, -170, 80, 7); g.fillStyle = '#c8443f'; g.fillRect(STABLE.x - 13, STABLE.z - 5, 26, 10); }
function minimap() {
  const g = mini, e = lead(), k = 1.15; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#7fb552'; g.fillRect(0, 0, 240, 240); g.translate(120, 120); g.save(); g.scale(k, k); g.translate(-e.x, -e.z); g.drawImage(mapPic, -200, -200, 400, 400);
  const dot = (p, r, c) => { g.fillStyle = c; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(p.x, p.z, r, 0, 7); g.fill(); g.stroke(); }; crew.forEach(n => dot(n.p, n === mate() ? 7 : 5.5, n === mate() ? '#f0436e' : '#7a4fd0')); if (game?.star) { g.fillStyle = '#ffd23d'; star2d(g, game.star.x, game.star.z, 13); g.fill(); } if (game?.nx) dot(game.Q[game.nx], 8, '#ff5f8f'); g.restore();
  if (!me.on) { const o = mine(), a = Math.atan2(o.x - e.x, o.z - e.z), r = Math.min(98, dist(o, e) * k); g.fillStyle = '#ffd23d'; g.strokeStyle = '#4a1236'; g.lineWidth = 3; star2d(g, Math.sin(a) * r, Math.cos(a) * r, 15); g.fill(); g.stroke(); }
  g.rotate(Math.PI - e.h); g.fillStyle = '#4a1236'; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -15); g.lineTo(11, 12); g.lineTo(0, 6); g.lineTo(-11, 12); g.closePath(); g.stroke(); g.fill();
}

// ---------- menus ----------
let panelOpen = null, wizard = 0; const body = $('body'), foot = $('panel').lastElementChild;
const rowHTML = (t, key, list, cur, sw) => `<h3>${t}</h3><div class="row">${list.map(([n, v], i) => `<button data-k="${key}" data-v="${v}" aria-pressed="${Array.isArray(cur) ? cur.includes(v) : cur === v}" ${sw ? `class="dot ${v === 'rainbow' ? 'rain' : v === 'none' ? 'nope' : ''}" style="background:${v}" aria-label="${t}: ${n}" title="${n}"` : 'class="chip"'}>${sw ? '' : n}</button>`).join('')}</div>`;
const cards = (list, on) => list.map(([k, ic, b, s], i) => `<button class="card" data-c="${k}" ${on !== undefined ? `aria-pressed="${on === i}"` : ''}>${ic.startsWith('#') || ic === 'rainbow' ? `<i style="background:${ic === 'rainbow' ? 'conic-gradient(#ff5d73,#ffd84d,#5fd487,#4db8ff,#a77bff,#ff5d73)' : ic}"></i>` : icon(ic)}<b>${esc(b)}</b><span>${esc(s)}</span></button>`).join('');
const button = (t, f) => { const b = document.createElement('button'); b.className = 'big'; b.textContent = t; b.onclick = () => { sfx.pop(); f(); }; foot.append(b); };
const wire = f => body.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { sfx.pop(); f(b.dataset.c); });
function choices(e, make, redraw) { body.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const { k, v } = b.dataset; if (k === 'extras') { const i = e.look.extras.indexOf(v); i < 0 ? e.look.extras.push(v) : e.look.extras.splice(i, 1); b.setAttribute('aria-pressed', i < 0); } else { e.look[k] = v; body.querySelectorAll(`[data-k="${k}"]`).forEach(q => q.setAttribute('aria-pressed', q === b)); } sfx.pop(); relook(e, make); save(); }); }
const NAMES = ['Sparkle', 'Daisy', 'Moonbeam', 'Peaches', 'Comet', 'Honeybun', 'Twinkle', 'Pickle', 'Rosie', 'Thunder', 'Cupcake', 'Star Dancer', 'Buttons', 'Misty', 'Ziggy', 'Pumpkin'], any = l => pick(l)[1];
const PANELS = {
  person: ['Choose your person', () => { const p = me.look; body.innerHTML = rowHTML('Skin', 'skin', SKINS, p.skin, 1) + rowHTML('Hair', 'hair', HAIRS, p.hair) + rowHTML('Hair colour', 'hairColor', HAIR_COLORS, p.hairColor, 1) + rowHTML('Clothes', 'outfit', OUTFITS, p.outfit) + rowHTML('Clothes colour', 'color', OUTFIT_COLORS, p.color, 1) + rowHTML('On your head', 'hat', HATS, p.hat); choices(me, makePerson); }, () => { Object.assign(me.look, { skin: any(SKINS), hair: any(HAIRS), hairColor: any(HAIR_COLORS), outfit: any(OUTFITS), color: any(OUTFIT_COLORS), hat: any(HATS) }); relook(me, makePerson); }],
  pony: ['Decorate your pony', () => { const e = mine(), p = e.look; bring(e); body.innerHTML = `<h3><label for="name">Pony’s name</label></h3><input id="name" maxlength="16" autocomplete="off">` + rowHTML('Coat', 'coat', COATS, p.coat, 1) + rowHTML('Pattern', 'pattern', PATTERNS, p.pattern) + rowHTML('Mane and tail', 'mane', MANES, p.mane, 1) + rowHTML('Saddle', 'tack', TACKS, p.tack, 1) + rowHTML('On the head', 'hat', PONY_HATS, p.hat) + rowHTML('Round the neck', 'neck', PONY_NECKS, p.neck) + rowHTML('Extras', 'extras', PONY_EXTRAS, p.extras); $('name').value = p.name; $('name').oninput = ev => { p.name = ev.target.value.trim() || 'Pony'; save(); }; choices(e, makePony); }, () => { const e = mine(); Object.assign(e.look, { name: pick(NAMES), coat: any(COATS), pattern: any(PATTERNS), mane: any(MANES), tack: any(TACKS.slice(0, 7)), hat: any(PONY_HATS), neck: any(PONY_NECKS), extras: PONY_EXTRAS.map(x => x[1]).filter(() => Math.random() < .35) }); relook(e, makePony); }],
  mate: ['Choose your partner', () => { body.innerHTML = '<p>Your partner rides next to you and joins in the races.</p>' + cards(crew.map((n, i) => [i, n.look.color, n.name, `Rides ${n.pony.look.name}`]), S.partner); wire(i => { setMate(+i); mate().p.wave = 1.6; body.querySelectorAll('.card').forEach((c, k) => c.setAttribute('aria-pressed', k === +i)); }); }],
  time: ['Change the time', () => { const T = [['Morning', 7.5, '#ffb48f', '#7fc0ee', 52], ['Daytime', 12, '#bfe8f5', '#3f9fe6', 14], ['Sunset', 17.8, '#ff9a6a', '#8a62b8', 58], ['Night', 23, '#5a45a0', '#171048', 18]]; body.innerHTML = `<div class="times">${T.map(([n, h, a, b, y]) => `<button data-h="${h}" aria-pressed="${Math.abs(S.hour - h) < .3}" style="--y:${y}px;background:linear-gradient(${b},${a})">${n}</button>`).join('')}</div><h3><label for="hour">Or slide the sun</label></h3><input type="range" id="hour" min="0" max="23.9" step="0.1"><div class="row"><button class="chip" id="flow" aria-pressed="${S.flow}">Let time go by on its own</button></div>`; $('hour').value = S.hour; const mark = () => body.querySelectorAll('[data-h]').forEach(b => b.setAttribute('aria-pressed', Math.abs(S.hour - b.dataset.h) < .3)); body.querySelectorAll('[data-h]').forEach(b => b.onclick = () => { S.hour = +b.dataset.h; $('hour').value = S.hour; sfx.pop(); mark(); save(); }); $('hour').oninput = e => { S.hour = +e.target.value; mark(); save(); }; $('flow').onclick = () => { S.flow = !S.flow; $('flow').setAttribute('aria-pressed', S.flow); sfx.pop(); save(); }; }],
  play: ['Games and rides', () => { body.innerHTML = `<p>You have won ${S.ribbons} ${S.ribbons === 1 ? 'ribbon' : 'ribbons'}.</p>` + cards([...Object.entries(GAMES).map(([k, g]) => [k, g[2], g[0], g[1] + (S.best[k] ? ` Best time ${secs(S.best[k])}.` : '')]), ['tour', 'shoe', 'Sightseeing pony ride', 'Your pony takes you round Hollywood.']]) + '<h3>Go straight to</h3>' + cards([['g1', 'barn', 'The Stables', 'Brush, feed and swap ponies'], ['g2', 'pin', 'Hollywood Boulevard', 'Shops and pavement stars'], ['g3', 'hill', 'The Hollywood sign', 'Right up on the hill'], ['g4', 'pin', 'Palm Lake', 'Splash!'], ['mate', 'heart', 'Change your partner', `${mate().name} is riding with you now`]]); wire(k => { if (GAMES[k]) startGame(k); else if (k === 'tour') startTour(); else if (k === 'mate') openPanel('mate'); else goTo({ g1: [72, 68, 0], g2: [12, 1, Math.PI / 2], g3: [0, -138, Math.PI], g4: [-50, 78, -.9] }[k]); }); }],
  stable: ['The stables', () => { const o = mine(); body.innerHTML = `<p>${esc(o.look.name)} has ${o.look.love} happy ${o.look.love === 1 ? 'heart' : 'hearts'}.</p>` + cards([['feed', 'heart', 'Feed a carrot', 'Crunch, crunch, crunch'], ['brush', 'star', 'Brush', 'Make that coat shine'], ['deco', 'shoe', 'Decorate', 'Saddles, bows and more']]) + '<h3>Choose which pony to ride</h3>' + cards(S.ponies.map((p, i) => ['p' + i, p.pattern === 'rainbow' ? 'rainbow' : p.coat, p.name, i === S.active ? 'Riding now' : 'In the stall']), 0).replace(/aria-pressed="\w+"/g, ''); body.querySelectorAll('[data-c^=p]').forEach((b, i) => b.setAttribute('aria-pressed', i === S.active)); wire(k => { if (k === 'deco') openPanel('pony'); else if (k === 'feed' || k === 'brush') { bring(o); o.look.love++; save(); hearts(o); if (k === 'feed') { o.nib = 1.6; sfx.munch(); } else { sfx.ding(); burst(spark, o.x, ground(o) + 1.7, o.z, 26, ['#fff', '#ffe58a', '#ffc3d6'], 2); } body.firstElementChild.textContent = `${o.look.name} has ${o.look.love} happy hearts.`; } else { swapPony(+k[1]); openPanel('stable'); } }); }],
  result: ['', r => { $('panel').querySelector('h2').textContent = r.at === 0 ? 'You won!' : 'Great riding!'; body.innerHTML = `<div class="place">${nth(r.at)} place</div><p>${GAMES[r.kind][0]}${r.kind === 'stars' ? '' : ` in ${secs(r.t)}`}.${r.rec ? ' That is your best time ever!' : ''} You earned ${r.gain} ${r.gain === 1 ? 'ribbon' : 'ribbons'}.</p><ol>${r.board.map((b, i) => `<li class="${b.me ? 'me' : ''}"><span>${nth(i)}  ${b.name}</span><span>${b.s ?? ''}</span></li>`).join('')}</ol>`; button('Race again', () => startGame(r.kind)); button('Done', closePanel); }]
};
function goTo([x, z, h]) { endTour(true); if (game) stopGame(); const e = lead(); place(e, { x, z, h }); push(e, .9); if (!me.on) bring(mine()); place(mate().pony, { x: e.x - 3, z: e.z + 2, h }); camYaw = h; snap = true; closePanel(true); sfx.ding(); burst(spark, e.x, ground(e) + 1.5, e.z, 30, RAINBOW, 3); }
function openPanel(k, arg) {
  if (game && k !== 'result') { say('Finish your race first, or press Stop.'); return; } endTalk(); if (tour && k !== 'time') endTour(true); panelOpen = k; stick.x = stick.y = 0; edYaw = k === 'person' ? (me.on ? 1.15 : .35) : .85; const [t, draw, shuffle] = PANELS[k]; $('panel').hidden = false; $('panel').querySelector('h2').textContent = t; foot.replaceChildren(); body.scrollTop = 0; draw(arg);
  if (shuffle) button('Surprise me', () => { const s = body.scrollTop; shuffle(); draw(); body.scrollTop = s; save(); }); if (wizard) button(['', 'Next', 'Next', 'Let’s ride!'][wizard], nextStep); else if (['person', 'pony', 'time', 'mate'].includes(k)) button('Done', closePanel); $('shut').hidden = !!wizard; $('hud').hidden = !!wizard || !started; for (const i of ['acts', 'stick', 'near', 'map', 'far']) $(i).hidden = true; if (W < 1100) $('bar').hidden = true;
}
function closePanel(q) { if (!panelOpen || wizard) return; panelOpen = null; $('panel').hidden = true; for (const i of ['acts', 'stick', 'map', 'bar']) $(i).hidden = false; $('hud').hidden = false; if (q !== true) sfx.pop(); document.activeElement?.blur(); }
press('shut', () => closePanel());
function nextStep() { wizard++; if (wizard === 1) openPanel('person'); else if (wizard === 2) openPanel('pony'); else if (wizard === 3) openPanel('mate'); else { wizard = 0; S.fresh = false; save(); closePanel(true); begin(); } }
function begin(kept) { if (!kept) { const o = mine(); place(o, { x: 0, z: 62, h: Math.PI }); place(mate().pony, { x: 3.3, z: 62.6, h: Math.PI }); } started = playing = true; $('title').hidden = true; $('hud').hidden = false; camYaw = lead().h; snap = true; say(matchMedia('(pointer: coarse)').matches ? 'Push the round stick to ride!' : 'Use the arrow keys to ride. Space jumps, G gallops, E gets on and off, Q calls your pony.', 6); setTimeout(() => { if (!game) mate().p.wave = 2; }, 800); }
press('play', () => { sfx.neigh(); if (S.fresh) { $('title').hidden = true; started = true; nextStep(); } else begin(); });

// ---------- start ----------
let last = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; clock += dt; tick(dt); R.render(scene, cam);
}
function tick(dt) {
  if (playing) { if (S.flow && !panelOpen) S.hour = (S.hour + dt * .06) % 24; control(dt); }
  const l = lead(); focus.x = l.x; focus.z = l.z; if (playing) stepMine(dt, clock); if (game) stepGame(dt); crew.forEach(n => { if (n.mode !== 'race') stepNPC(n, dt, clock); });
  herd.forEach((o, i) => { if (i !== S.active) o.graze = lerp(o.graze, Math.max(0, Math.sin(clock * .3 + i * 2)) * .5, dt); if (o.nib > 0) { o.nib -= dt; o.graze = .8; } drawPony(o, dt, clock); }); crew.forEach(n => { drawPony(n.pony, dt, clock); drawPerson(n.p, dt, clock); }); drawPerson(me, dt, clock);
  ball.step(dt); spark.step(dt); heart.step(dt); camera(dt, clock); world.update(S.hour, { x: l.x, y: ground(l), z: l.z }, clock, cam.position); ui(dt);
}
async function boot(kept) {
  try { await Promise.race([document.fonts.load('40px Limelight'), new Promise(r => setTimeout(r, 2500))]); } catch (e) { }
  buildWorld(scene); paintMap(); me = newPerson(S.person); herd = S.ponies.map(newPony); herd.forEach((o, i) => { if (i !== S.active) place(o, stallPos(i)); }); place(mine(), { x: 0, z: 62, h: 0 }); sit(me, mine());
  crew = CAST.map(c => { const n = { ...c, p: newPerson(c.look), pony: newPony(c.pony), tag: document.createElement('b') }; n.tag.textContent = c.name; n.tag.hidden = true; $('tags').append(n.tag); homeNPC(n); return n; }); joinMe(mate()); place(mate().pony, { x: -3.3, z: 60.8, h: .1 }); edYaw = -.32;
  if (kept && kept.on) { place(mine(), kept.pony); if (!kept.riding) { stand(me); place(me, kept.me); } joinMe(mate()); begin(true); } $('play').disabled = false; $('play').textContent = 'Start riding'; requestAnimationFrame(frame);
}
const hot = window.claude?.hot, xy = e => ({ x: e.x, z: e.z, h: e.h }); hot?.snapshot?.(() => ({ on: playing, riding: !!me?.on, me: me && xy(me), pony: me && xy(mine()) }));
window.ponyGame = { S, tick, whistle, startGame, startTour, openPanel, closePanel, talk, setMate, goTo, rideBtn, keys, get me() { return me; }, get pony() { return mine(); }, get crew() { return crew; }, get game() { return game; }, get tour() { return tour; }, fast, jump: doJump, set camYaw(v) { camYaw = v; }, get camYaw() { return camYaw; } };
if (hot?.ready) hot.ready(boot); else boot(hot?.data);
}

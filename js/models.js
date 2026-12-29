// Ponies and people. Every model is built from code, coloured per vertex, facing +z.
const V3 = THREE.Vector3;
const SHARED_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72 });
const RAINBOW = ['#ff5d73', '#ff9d4d', '#ffd84d', '#5fd487', '#4db8ff', '#a77bff'];

// Collects coloured geometry and bakes it into one mesh, so each moving part is one draw call.
class Part {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.base = null; }
  add(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) {
    if (typeof scl === 'number') scl = [scl, scl, scl];
    const m = new THREE.Matrix4().compose(new V3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new V3(...scl));
    if (this.base) m.premultiply(this.base);
    const nm = new THREE.Matrix3().getNormalMatrix(m), P = geo.attributes.position, N = geo.attributes.normal;
    const off = this.p.length / 3, v = new V3(), fn = typeof color === 'function' ? color : null, col = fn ? null : new THREE.Color(color);
    for (let k = 0; k < P.count; k++) {
      v.fromBufferAttribute(P, k);
      const c = fn ? fn(v) : col;
      v.applyMatrix4(m); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, k).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      this.c.push(c.r, c.g, c.b);
    }
    if (geo.index) for (const q of geo.index.array) this.i.push(q + off);
    else for (let k = 0; k < P.count; k++) this.i.push(k + off);
    return this;
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i); return g;
  }
  mesh(mat = SHARED_MAT, shadow = true) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = shadow; m.receiveShadow = shadow; return m; }
}

const G = {
  ball: new THREE.SphereGeometry(1, 20, 14), box: new THREE.BoxGeometry(1, 1, 1),
  cyl: (a, b, h, s = 14) => new THREE.CylinderGeometry(a, b, h, s), cone: (r, h, s = 14) => new THREE.ConeGeometry(r, h, s),
  ring: (r, t, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 8, 28, arc)
};
{ // a chunky five-point star
  const s = new THREE.Shape();
  for (let k = 0; k < 10; k++) { const r = k % 2 ? .46 : 1, a = k * Math.PI / 5 + Math.PI / 2; s[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  G.star = new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: true, bevelSize: .08, bevelThickness: .08, bevelSegments: 2 }); G.star.center();
}

// Smooth tube through sections [y, z, halfWidth, halfHeight].
function loft(S, seg = 22, steps = 30, a0 = 0, a1 = Math.PI * 2) {
  const at = t => {
    const f = t * (S.length - 1), i = Math.min(S.length - 2, Math.floor(f)), u = f - i;
    const A = S[Math.max(0, i - 1)], B = S[i], C = S[i + 1], D = S[Math.min(S.length - 1, i + 2)];
    return B.map((b, k) => .5 * (2 * b + (C[k] - A[k]) * u + (2 * A[k] - 5 * b + 4 * C[k] - D[k]) * u * u + (3 * b - A[k] - 3 * C[k] + D[k]) * u * u * u));
  };
  const p = [], ix = [], W = seg + 1;
  for (let v = 0; v <= steps; v++) {
    const t = v / steps, [y, z, rx, ry] = at(t), q = at(Math.min(1, t + .01)), r = at(Math.max(0, t - .01));
    let ty = q[0] - r[0], tz = q[1] - r[1]; const L = Math.hypot(ty, tz) || 1; ty /= L; tz /= L;
    for (let u = 0; u <= seg; u++) {
      const a = a0 + (a1 - a0) * u / seg, h = Math.max(.002, ry) * Math.sin(a);
      p.push(Math.max(.002, rx) * Math.cos(a), y + tz * h, z - ty * h);
      if (v < steps && u < seg) { const k = v * W + u; ix.push(k, k + 1, k + W, k + 1, k + W + 1, k + W); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
  if (a1 - a0 > 6.2) {
    const N = g.attributes.normal;
    for (let v = 0; v <= steps; v++) {
      const a = v * W, b = a + seg, n = new V3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize();
      N.setXYZ(a, n.x, n.y, n.z); N.setXYZ(b, n.x, n.y, n.z);
    }
  }
  return g;
}

const COATS = [['Caramel', '#c98548'], ['Snow', '#f7f0e8'], ['Chocolate', '#6b3f2a'], ['Midnight', '#3a3550'], ['Honey', '#efc271'], ['Rose', '#f7a3bd'], ['Lilac', '#b9a0ea'], ['Sky', '#8fcdf0'], ['Mint', '#96dcbc'], ['Silver', '#a9abb8']];
const PATTERNS = [['Plain', 'plain'], ['Patches', 'patch'], ['Spots', 'spots'], ['Stripes', 'stripes'], ['Rainbow', 'rainbow']];
const MANES = [['Cream', '#fff0cf'], ['Brown', '#4b2a1c'], ['Black', '#2a2430'], ['Red', '#e8503f'], ['Gold', '#ffc83d'], ['Pink', '#ff6fa8'], ['Purple', '#8b5be0'], ['Teal', '#17b3ab'], ['White', '#ffffff'], ['Rainbow', 'rainbow']];
const TACKS = [['Pink', '#ff5f8f'], ['Red', '#d93a3a'], ['Teal', '#0fa7a3'], ['Purple', '#7a4fd0'], ['Gold', '#f4b52e'], ['Blue', '#3577e0'], ['White', '#fbf7f2'], ['None', 'none']];
const PONY_HATS = [['Nothing', 'none'], ['Bow', 'bow'], ['Flowers', 'flowers'], ['Crown', 'crown'], ['Unicorn horn', 'horn'], ['Cowboy hat', 'cowboy']];
const PONY_NECKS = [['Nothing', 'none'], ['Flower garland', 'lei'], ['Star medal', 'medal'], ['Golden bell', 'bell'], ['Scarf', 'scarf']];
const PONY_EXTRAS = [['Star glasses', 'glasses'], ['Wings', 'wings'], ['Leg wraps', 'wraps'], ['Tail bow', 'tailbow'], ['Sparkle trail', 'sparkle']];

const C = h => new THREE.Color(h);
const wobble = (x, y, z) => Math.sin(x * 4.1 + z * 3.3 + 1) + Math.sin(y * 5.2 - z * 2.7) + Math.sin(z * 5.9 + x * 2.2 + 4);
function coatFn(look) {
  const base = C(look.coat), hsl = {}; base.getHSL(hsl);
  const other = hsl.l > .6 ? base.clone().lerp(C('#7a4a3a'), .72) : C('#fff7ea');
  if (look.pattern === 'patch') return p => wobble(p.x, p.y, p.z) > .55 ? other : base;
  if (look.pattern === 'stripes') return p => Math.sin(p.z * 17 + p.y * 4 + Math.sin(p.y * 7)) > .35 ? other : base;
  if (look.pattern === 'rainbow') { const R = RAINBOW.map(C); return p => { const f = ((p.z + p.y * .6 + 3) * 2.6) % 6, i = Math.floor(f); return R[i].clone().lerp(R[(i + 1) % 6], f - i); }; }
  if (look.pattern === 'spots') {
    const dots = []; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 90; k++) dots.push([r() * 1 - .5, r() * 1.6 + .8, r() * 2.4 - 1.1, .05 + r() * .06]);
    return p => dots.some(d => Math.hypot(p.x - d[0], p.y - d[1], p.z - d[2]) < d[3] + .025) ? other : base;
  }
  return () => base;
}

function flowers(part, pts, r) {
  pts.forEach(([x, y, z], i) => {
    const c = ['#ff6fa8', '#ffd84d', '#ffffff', '#a77bff', '#ff8a5c'][i % 5];
    for (let k = 0; k < 5; k++) { const a = k * 1.257; part.add(G.ball, c, [x + Math.cos(a) * r * .62, y + Math.sin(a) * r * .62, z], [0, 0, 0], [r * .5, r * .5, r * .35]); }
    part.add(G.ball, c === '#ffd84d' ? '#ff8a5c' : '#ffd84d', [x, y, z + r * .2], [0, 0, 0], r * .34);
  });
}
function bow(part, c, pos, s, rot = [0, 0, 0]) {
  const q = new THREE.Matrix4().compose(new V3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new V3(s, s, s)), old = part.base;
  part.base = old ? old.clone().multiply(q) : q;
  for (const d of [-1, 1]) { part.add(G.ball, c, [d * .55, .08, 0], [0, 0, d * .35], [.5, .34, .2]); part.add(G.ball, c, [d * .25, -.45, 0], [0, 0, d * .4], [.15, .42, .1]); }
  part.add(G.ball, '#ffffff', [0, 0, .06], [0, 0, 0], .2); part.base = old;
}
function cowboyHat(part, c, pos, s, rot = [0, 0, 0]) {
  const q = new THREE.Matrix4().compose(new V3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new V3(s, s, s)), old = part.base;
  part.base = old ? old.clone().multiply(q) : q;
  const brim = G.cyl(1.05, 1, .07, 28), P = brim.attributes.position;
  for (let k = 0; k < P.count; k++) P.setY(k, P.getY(k) + P.getX(k) ** 2 * .32);
  brim.computeVertexNormals(); part.add(brim, c);
  part.add(G.cyl(.46, .58, .6, 20), c, [0, .3, 0]); part.add(G.ball, c, [0, .58, 0], [0, 0, 0], [.46, .16, .46]);
  part.add(G.cyl(.59, .6, .13, 20), '#ff5f8f', [0, .1, 0]); part.base = old;
}
function crown(part, pos, s) {
  part.add(G.cyl(s, s * .9, s * .5, 20), '#ffc83d', pos);
  for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283, x = pos[0] + Math.sin(a) * s * .9, z = pos[2] + Math.cos(a) * s * .9; part.add(G.cone(s * .26, s * .7, 6), '#ffc83d', [x, pos[1] + s * .5, z]); part.add(G.ball, RAINBOW[k % 6], [x, pos[1] + s * .92, z], [0, 0, 0], s * .13); }
}

function makePony(look) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const coat = coatFn(look), base = C(look.coat), dark = base.clone().lerp(C('#2a1a20'), .3), pale = base.clone().lerp(C('#fff4ea'), .62);
  const mane = k => look.mane === 'rainbow' ? RAINBOW[k % 6] : look.mane, tack = look.tack, tacked = tack !== 'none';

  const b = new Part();
  b.add(loft([[1.3, -1.0, .02, .02], [1.31, -.93, .25, .27], [1.3, -.66, .42, .42], [1.22, -.2, .42, .41], [1.22, .25, .42, .43], [1.3, .6, .36, .42], [1.38, .82, .2, .27], [1.4, .9, .02, .02]], 40, 60), coat);
  if (tacked) {
    const wrapY = [[1.23, -.42, .455, .45], [1.225, -.1, .455, .455], [1.225, .3, .455, .465]];
    b.add(loft(wrapY, 26, 8, -.35, Math.PI + .35), tack);
    b.add(loft([[1.23, -.44, .46, .455], [1.23, -.38, .465, .46]], 26, 2, -.38, Math.PI + .38), '#fff7ea');
    b.add(loft([[1.225, .26, .465, .47], [1.23, .32, .462, .472]], 26, 2, -.38, Math.PI + .38), '#fff7ea');
    b.add(loft([[1.225, -.02, .47, .475], [1.225, .07, .47, .475]], 26, 2), '#5b3326');
    b.add(G.ball, '#8a4b2f', [0, 1.69, -.03], [0, 0, 0], [.3, .1, .36]); b.add(G.ball, '#6f3a26', [0, 1.77, -.33], [.3, 0, 0], [.25, .12, .07]); b.add(G.ball, '#6f3a26', [0, 1.8, .28], [0, 0, 0], [.07, .12, .07]);
    for (const d of [-1, 1]) b.add(G.star, '#ffd84d', [d * .47, 1.12, -.26], [0, d * Math.PI / 2, 0], .09);
  }
  if (look.extras.includes('wings')) for (const d of [-1, 1]) for (let k = 0; k < 6; k++)
    b.add(G.ball, k % 2 ? '#ffffff' : '#ffe0ee', [d * (.5 + k * .09), 1.75 + k * .1 - (k > 3 ? .04 : 0), .28 - k * .13], [-.75, d * .35, -d * .5], [.05, .13, .52 - k * .045]);
  body.add(b.mesh());

  const neck = new THREE.Group(); neck.position.set(0, 1.4, .62); body.add(neck);
  const n = new Part(), N = (y, z) => [y - 1.4, z - .62], q = (y, z, a, c) => [...N(y, z), a, c];
  const shift = f => p => f(new V3(p.x, p.y + 1.4, p.z + .62));
  n.add(loft([q(1.2, .38, .2, .28), q(1.5, .66, .23, .31), q(1.82, .87, .18, .25), q(2.12, 1.02, .15, .2), q(2.3, 1.08, .06, .08)], 26, 28), shift(coat));
  const crest = [[1.6, .44], [1.76, .56], [1.92, .68], [2.08, .79], [2.24, .88], [2.4, .98]];
  crest.forEach(([y, z], k) => {
    n.add(G.ball, mane(k), [0, ...N(y + .02, z)], [.65, 0, 0], [.1, .19, .14]);
    n.add(loft([[0, 0, .05, .06], [-.12, .02, .06, .1], [-.3, .03, .05, .09], [-.46, .0, .005, .01]], 10, 10), mane(k), [.13, ...N(y - .02, z + .05)], [0, 0, .3 - k * .02]);
  });
  if (look.neck === 'lei') { const pts = []; for (let k = 0; k < 13; k++) { const a = k / 13 * 6.283; pts.push([Math.sin(a) * .33, .13 + Math.cos(a) * .27, .2 - Math.cos(a) * .24]); } flowers(n, pts, .1); }
  if (look.neck !== 'none' && look.neck !== 'lei') n.add(G.ring(.27, look.neck === 'scarf' ? .085 : .028), look.neck === 'scarf' ? '#ff5f8f' : '#d93a6a', [0, .1, .2], [-.86, 0, 0], [1.02, 1.3, 1]);
  if (look.neck === 'scarf') n.add(G.ball, '#ff5f8f', [.1, -.2, .42], [-.2, 0, .2], [.09, .24, .05]);
  if (look.neck === 'medal') n.add(G.star, '#ffc83d', [0, -.14, .47], [-.2, 0, 0], .13);
  if (look.neck === 'bell') { n.add(G.ball, '#ffc83d', [0, -.14, .46], [0, 0, 0], .1); n.add(G.cyl(.03, .03, .03), '#6b4a10', [0, -.23, .47]); }
  neck.add(n.mesh());

  const head = new THREE.Group(); head.position.set(0, .85, .43); head.scale.setScalar(1.24); neck.add(head);
  const h = new Part();
  h.add(loft([[.08, -.17, .02, .02], [.07, -.1, .16, .17], [.02, .08, .2, .22], [-.07, .27, .165, .175], [-.17, .46, .13, .13], [-.23, .58, .115, .105], [-.26, .67, .02, .02]], 26, 26), p => coat(new V3(p.x, p.y + 2.25, p.z + 1.1)));
  h.add(G.ball, pale, [0, -.215, .53], [.35, 0, 0], [.133, .125, .155]);
  if (look.pattern === 'plain') h.add(G.ball, '#fffaf0', [0, .185, .22], [.5, 0, 0], [.05, .02, .09]);
  for (const d of [-1, 1]) {
    h.add(G.ball, '#1d1420', [d * .172, .07, .17], [0, d * .3, 0], [.045, .083, .072]); h.add(G.ball, '#ffffff', [d * .207, .1, .195], [0, 0, 0], .024); h.add(G.ball, '#ffffff', [d * .211, .043, .16], [0, 0, 0], .011);
    for (let k = 0; k < 3; k++) h.add(G.cone(.009, .07, 5), '#1d1420', [d * .215, .15 - k * .005, .13 + k * .045], [0, 0, -d * 1.0]);
    h.add(G.ball, dark, [d * .06, -.17, .665], [0, 0, 0], [.02, .025, .014]);
    h.add(G.cone(.07, .22, 10), base, [d * .1, .3, -.03], [-.1, 0, -d * .22], [1, 1, .6]); h.add(G.cone(.042, .15, 8), '#f7a3b3', [d * .1, .285, -.004], [-.1, 0, -d * .22], [1, 1, .5]);
  }
  h.add(G.ring(.045, .009, 2.4), dark, [0, -.245, .66], [.2, 0, Math.PI + .37]);
  for (let k = 0; k < 3; k++) h.add(G.ball, mane(k + 1), [(k - 1) * .05, .2 - Math.abs(k - 1) * .01, .09], [.85, 0, (k - 1) * .3], [.05, .05, .17]);
  if (tacked) { h.add(G.ring(.15, .016), '#5b3326', [0, -.13, .38], [.45, 0, 0], [1, 1.02, 1]); for (const d of [-1, 1]) { h.add(G.box, '#5b3326', [d * .185, .0, .19], [1.15, -d * .22, 0], [.012, .025, .42]); h.add(G.ball, '#ffc83d', [d * .157, -.12, .38], [0, 0, 0], .027); } }
  const top = look.hat;
  if (top === 'bow') bow(h, '#ff5f8f', [0, .33, 0], .2, [-.2, 0, 0]);
  if (top === 'flowers') { const p = []; for (let k = 0; k < 7; k++) { const a = (k / 6 - .5) * 2.7; p.push([Math.sin(a) * .2, .1 + Math.cos(a) * .17, .06]); } flowers(h, p, .07); }
  if (top === 'crown') crown(h, [0, .29, -.02], .12);
  if (top === 'horn') { h.add(G.cone(.05, .5, 12), '#fff0b8', [0, .4, .17], [.45, 0, 0]); for (let k = 0; k < 4; k++) h.add(G.ring(.043 - k * .009, .008), RAINBOW[k + 1], [0, .25 + k * .085, .1 + k * .041], [Math.PI / 2 + .45, 0, 0]); }
  if (top === 'cowboy') cowboyHat(h, '#f3d9a4', [0, .28, -.0], .25, [-.12, 0, 0]);
  if (look.extras.includes('glasses')) { for (const d of [-1, 1]) { h.add(G.star, '#ff5f8f', [d * .2, .075, .2], [0, d * 1.25, 0], [.125, .125, .06]); h.add(G.star, '#3a2050', [d * .214, .075, .205], [0, d * 1.25, 0], [.08, .08, .05]); } h.add(G.box, '#ff5f8f', [0, .19, .22], [0, 0, 0], [.34, .022, .022]); }
  head.add(h.mesh());

  const tail = new THREE.Group(); tail.position.set(0, 1.52, -.88); body.add(tail);
  const t = new Part();
  for (let k = 0; k < 5; k++) t.add(loft([[0, .02, .03, .03], [.05, -.1, .07, .07], [-.12, -.27, .1, .1], [-.55, -.36, .11, .11], [-.95 - (k % 2) * .1, -.27, .008, .008]], 10, 16), mane(k), [(k - 2) * .045, 0, -(k % 2) * .05], [0, 0, (k - 2) * .1]);
  if (look.extras.includes('tailbow')) bow(t, '#a77bff', [0, -.03, -.33], .2, [0, Math.PI, 0]);
  tail.add(t.mesh());

  const legs = [];
  for (const [x, z, back] of [[-.23, .55, 0], [.23, .55, 0], [-.23, -.66, 1], [.23, -.66, 1]]) {
    const hip = new THREE.Group(), knee = new THREE.Group(), u = new Part(), l = new Part();
    hip.position.set(x, 1.12, z); knee.position.y = -.5; hip.add(knee);
    const cf = p => coat(new V3(x + p.x, 1.12 + p.y, z + p.z));
    u.add(loft([[.22, 0, .02, .02], [.12, 0, .15, back ? .24 : .17], [-.2, 0, .13, back ? .17 : .14], [-.5, 0, .088, .095], [-.56, 0, .02, .02]], 16, 14), cf);
    l.add(loft([[.07, 0, .02, .02], [0, 0, .088, .095], [-.25, 0, .07, .072], [-.45, 0, .088, .09], [-.5, 0, .08, .08]], 14, 12), look.pattern === 'plain' ? p => p.y < -.24 ? pale : base : cf);
    l.add(G.cyl(.092, .125, .14, 16), '#4a3540', [0, -.55, .015]);
    if (look.extras.includes('wraps')) { l.add(G.cyl(.093, .095, .24, 14), tacked ? tack : '#ff5f8f', [0, -.26, 0]); l.add(G.cyl(.098, .098, .04, 14), '#fff7ea', [0, -.15, 0]); }
    hip.add(u.mesh()); knee.add(l.mesh()); body.add(hip); legs.push({ hip, knee });
  }
  const seat = new THREE.Group(); seat.position.set(0, 1.09, -.04); body.add(seat);
  return { root, body, neck, head, tail, legs, seat, phase: Math.random() * 6, seed: Math.random() * 9 };
}

// speed in m/s; graze 0..1; air = off the ground
function animPony(m, speed, dt, time, graze = 0, air = false) {
  const run = THREE.MathUtils.smoothstep(speed, 7, 11), go = Math.min(1, speed / 2);
  m.phase += dt * (speed < .1 ? 0 : 3.2 + speed * .95);
  const amp = (.32 + Math.min(speed, 14) * .035) * go;
  const walk = [0, Math.PI, Math.PI * 1.5, Math.PI * .5], gal = [0, .5, Math.PI + .1, Math.PI + .6];
  m.legs.forEach((L, i) => {
    const f = m.phase + walk[i] * (1 - run) + gal[i] * run, s = Math.sin(f);
    let hip = -s * amp, knee = Math.max(0, Math.cos(f)) * (.35 + amp * 1.3) * go;
    if (air) { hip = i < 2 ? -.95 : .8; knee = i < 2 ? 1.35 : .45; }
    L.hip.rotation.x += (hip - L.hip.rotation.x) * Math.min(1, dt * 22); L.knee.rotation.x += (knee - L.knee.rotation.x) * Math.min(1, dt * 22);
  });
  m.body.position.y = (Math.abs(Math.sin(m.phase)) * .05 * (1 - run) + (Math.sin(m.phase * 1 + 1) * .1 + .06) * run) * go;
  const pitch = air ? -.12 : Math.sin(m.phase + 2) * .055 * run;
  m.body.rotation.x += (pitch - m.body.rotation.x) * Math.min(1, dt * 12);
  const nk = graze * 1.62 + run * .24 + Math.sin(m.phase + .6) * .07 * go + Math.sin(time * 1.1 + m.seed) * .03;
  m.neck.rotation.x += (nk - m.neck.rotation.x) * Math.min(1, dt * 5);
  m.head.rotation.x = -graze * .55 - run * .14 + (graze > .5 ? Math.sin(time * 7) * .05 : 0);
  m.tail.rotation.x = .1 + run * .75 + Math.sin(time * 2 + m.seed) * .06; m.tail.rotation.z = Math.sin(time * 1.7 + m.seed) * (.16 + go * .1);
}

const SKINS = [['1', '#ffdfc8'], ['2', '#f3c39c'], ['3', '#dba070'], ['4', '#b97a4c'], ['5', '#8a5434'], ['6', '#5a3523']];
const HAIRS = [['Long', 'long'], ['Ponytail', 'tail'], ['Braids', 'braids'], ['Buns', 'buns'], ['Curly', 'curly'], ['Short', 'short'], ['Bob', 'bob']];
const HAIR_COLORS = [['Black', '#2b2029'], ['Brown', '#6a3b22'], ['Chestnut', '#a8542c'], ['Blonde', '#f2c963'], ['Red', '#e0572f'], ['Pink', '#ff7eb0'], ['Purple', '#8b5be0'], ['Blue', '#3f8fe8'], ['Silver', '#d8d8e4']];
const OUTFITS = [['Cowgirl shirt', 'western'], ['Dress', 'dress'], ['Film star jacket', 'star'], ['T-shirt', 'tee'], ['Racing silks', 'silks']];
OUTFITS[0][0] = 'Western shirt';
const OUTFIT_COLORS = [['Pink', '#ff5f8f'], ['Teal', '#0fa7a3'], ['Yellow', '#ffc83d'], ['Purple', '#7a4fd0'], ['Red', '#e0433c'], ['Blue', '#3577e0'], ['Green', '#3fae62'], ['White', '#fbf7f2']];
const HATS = [['Nothing', 'none'], ['Riding helmet', 'helmet'], ['Cowboy hat', 'cowboy'], ['Crown', 'crown'], ['Bow', 'bow'], ['Flowers', 'flowers']];

function makePerson(L) {
  const root = new THREE.Group(), top = new THREE.Group(); root.add(top);
  const jeans = L.outfit === 'silks' ? '#fbf7f2' : L.outfit === 'dress' ? '#fff0e6' : '#3f5f9a', b = new Part();
  b.add(loft([[.64, 0, .02, .02], [.67, 0, .16, .125], [.76, 0, .165, .13]], 20, 8), L.outfit === 'dress' ? L.color : jeans);
  const shirt = L.outfit === 'silks' ? p => (Math.floor((Math.atan2(p.x, p.z) + 3.1416) / .7854) % 2 ? C('#fff7ea') : C(L.color)) : L.color;
  b.add(loft([[.73, 0, .163, .13], [.86, 0, .145, .115], [1.02, 0, .175, .12], [1.11, 0, .15, .1], [1.17, 0, .06, .06], [1.24, 0, .055, .055]], 24, 18), shirt);
  b.add(G.cyl(.055, .06, .14), L.skin, [0, 1.2, 0]);
  if (L.outfit === 'dress') { b.add(loft([[.84, 0, .148, .118], [.72, 0, .22, .2], [.55, 0, .33, .31], [.53, 0, .3, .28]], 26, 12), L.color); b.add(G.cyl(.156, .156, .05, 24), '#fff7ea', [0, .85, 0], [0, 0, 0], [1, 1, .82]); }
  else b.add(G.cyl(.168, .168, .045, 24), '#5b3326', [0, .755, 0], [0, 0, 0], [1, 1, .8]);
  if (L.outfit !== 'dress') b.add(G.box, '#ffc83d', [0, .755, .135], [0, 0, 0], [.06, .045, .015]);
  if (L.outfit === 'western') { b.add(G.cone(.12, .13, 3), '#fff7ea', [0, 1.09, .085], [Math.PI + .1, Math.PI, 0], [1.1, 1, .5]); for (let k = 0; k < 3; k++) b.add(G.ball, '#ffffff', [0, .98 - k * .07, .122 - k * .003], [0, 0, 0], .011); }
  if (L.outfit === 'star') { b.add(G.star, '#ffd84d', [0, .96, -.13], [0, 0, 0], [.09, .09, .05]); b.add(G.star, '#ffd84d', [.075, 1.02, .115], [0, 0, 0], [.035, .035, .04]); b.add(G.box, '#fff7ea', [0, .94, .118], [0, 0, 0], [.02, .32, .02]); }
  if (L.outfit === 'tee') { b.add(G.ball, '#fff7ea', [-.027, .98, .122], [0, 0, .6], [.045, .036, .015]); b.add(G.ball, '#fff7ea', [.027, .98, .122], [0, 0, -.6], [.045, .036, .015]); b.add(G.cone(.052, .075, 4), '#fff7ea', [0, .93, .121], [Math.PI, 0, 0], [1, 1, .25]); }
  top.add(b.mesh());

  const head = new THREE.Group(); head.position.y = 1.23; top.add(head);
  const h = new Part(), hc = L.hairColor, hat = L.hat;
  h.add(G.ball, L.skin, [0, .2, 0], [0, 0, 0], [.215, .225, .205]);
  for (const d of [-1, 1]) {
    h.add(G.ball, L.skin, [d * .21, .18, 0], [0, 0, 0], [.03, .045, .035]);
    h.add(G.ball, '#1d1420', [d * .078, .2, .186], [0, d * .3, 0], [.026, .037, .016]); h.add(G.ball, '#ffffff', [d * .078 + .009, .214, .203], [0, 0, 0], .009);
    h.add(G.ball, C(L.skin).lerp(C('#ff4f6a'), .35), [d * .125, .137, .157], [0, d * .6, 0], [.032, .02, .01]);
    h.add(G.box, hc, [d * .08, .262, .183], [0, d * .3, -d * .1], [.05, .011, .012]);
  }
  h.add(G.ball, C(L.skin).lerp(C('#c0503a'), .12), [0, .163, .205], [0, 0, 0], [.02, .017, .02]);
  h.add(G.ring(.045, .008, 2.3), '#a8323f', [0, .143, .184], [-.12, 0, Math.PI + .42]);
  const cap = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI * .5);
  if (L.hair !== 'curly') {
    h.add(cap, hc, [0, .215, -.018], [-.5, 0, 0], [.237, .24, .232]);
    h.add(G.ball, hc, [.07, .345, .125], [.6, .3, -.5], [.12, .05, .08]); h.add(G.ball, hc, [-.08, .345, .125], [.6, -.3, .5], [.11, .05, .08]);
  }
  if (L.hair === 'long') { h.add(loft([[.3, -.09, .15, .1], [.12, -.13, .22, .11], [-.1, -.15, .23, .085], [-.32, -.15, .17, .05], [-.4, -.14, .02, .01]], 20, 16), hc); }
  if (L.hair === 'bob') { h.add(loft([[.3, -.06, .17, .15], [.14, -.07, .25, .17], [.0, -.06, .25, .155], [-.03, -.06, .2, .12]], 20, 12), hc); }
  if (L.hair === 'short') h.add(loft([[.3, -.07, .17, .13], [.14, -.08, .215, .145], [.05, -.08, .15, .1]], 18, 10), hc);
  if (L.hair === 'tail') { h.add(G.ball, hc, [0, .3, -.23], [0, 0, 0], .07); h.add(G.ring(.05, .018), L.color, [0, .29, -.26], [.5, 0, 0]); h.add(loft([[.3, -.25, .04, .04], [.27, -.36, .085, .08], [.08, -.42, .09, .085], [-.12, -.38, .06, .05], [-.24, -.33, .005, .005]], 14, 16), hc); }
  if (L.hair === 'braids') for (const d of [-1, 1]) { for (let k = 0; k < 6; k++) h.add(G.ball, hc, [d * (.205 + k * .006), .1 - k * .066, .0 + k * .012], [0, 0, 0], [.052 - k * .003, .046, .052 - k * .003]); h.add(G.ball, L.color, [d * .24, -.29, .07], [0, 0, 0], [.04, .025, .04]); h.add(G.ball, hc, [d * .243, -.34, .075], [0, 0, 0], [.03, .04, .03]); }
  if (L.hair === 'buns') for (const d of [-1, 1]) { h.add(G.ball, hc, [d * .165, .4, -.04], [0, 0, 0], .095); h.add(G.ring(.06, .02), L.color, [d * .13, .35, -.03], [Math.PI / 2, d * .6, 0]); }
  if (L.hair === 'curly') { let k = 0; for (let v = 0; v < 5; v++) for (let u = 0; u < 11; u++) { const t = .15 + v * .4, a = u / 11 * 6.283 + v * .3, y = Math.cos(t), r = Math.sin(t), z = r * Math.cos(a); if (z > .35 && y < .62) continue; k++; h.add(G.ball, hc, [r * Math.sin(a) * .23, .23 + y * .22, z * .21 - .025], [0, 0, 0], .082 + (k % 3) * .008); } }
  if (hat === 'helmet') { h.add(cap, '#2e2440', [0, .245, -.01], [-.12, 0, 0], [.265, .24, .265]); h.add(G.ball, '#2e2440', [0, .27, .235], [.15, 0, 0], [.17, .018, .1]); h.add(G.ring(.262, .016), L.color, [0, .255, -.01], [Math.PI / 2 - .12, 0, 0]); h.add(G.ball, L.color, [0, .487, -.035], [0, 0, 0], [.03, .015, .03]); for (const d of [-1, 1]) h.add(G.box, '#2e2440', [d * .2, .09, .04], [0, 0, d * .28], [.014, .26, .02]); }
  if (hat === 'cowboy') cowboyHat(h, '#f3d9a4', [0, .37, -.02], .36, [-.1, 0, 0]);
  if (hat === 'crown') crown(h, [0, .455, -.02], .13);
  if (hat === 'bow') bow(h, L.color === '#ff5f8f' ? '#ffd84d' : '#ff5f8f', [.09, .45, .03], .13, [-.1, 0, -.25]);
  if (hat === 'flowers') { const p = []; for (let k = 0; k < 9; k++) { const a = (k / 8 - .5) * 2.9; p.push([Math.sin(a) * .235, .3 + Math.cos(a) * .06, Math.cos(a) * .2 + .0]); } flowers(h, p, .06); }
  head.add(h.mesh());

  const arms = [], legs = [], sleeve = L.outfit === 'silks' ? '#fff7ea' : L.color, bare = L.outfit === 'dress' || L.outfit === 'tee';
  for (const d of [-1, 1]) {
    const a = new THREE.Group(), e = new THREE.Group(), up = new Part(), lo = new Part();
    a.position.set(d * .175, 1.07, 0); e.position.y = -.2; a.add(e);
    up.add(loft([[.05, 0, .02, .02], [.02, 0, .06, .06], [-.1, 0, bare ? .062 : .055, bare ? .062 : .055], [-.2, 0, .046, .046], [-.23, 0, .01, .01]], 12, 10), bare ? p => p.y > -.11 ? C(L.color) : C(L.skin) : sleeve);
    lo.add(loft([[.03, 0, .01, .01], [0, 0, .045, .045], [-.16, 0, .037, .037], [-.18, 0, .03, .03]], 12, 8), bare ? L.skin : sleeve); lo.add(G.ball, L.skin, [0, -.205, .005], [0, 0, 0], [.042, .05, .045]);
    a.add(up.mesh()); e.add(lo.mesh()); top.add(a); arms.push({ a, e });
    const hip = new THREE.Group(), knee = new THREE.Group(), ul = new Part(), ll = new Part();
    hip.position.set(d * .085, .72, 0); knee.position.y = -.33; hip.add(knee);
    ul.add(loft([[.04, 0, .02, .02], [0, 0, .085, .095], [-.2, 0, .072, .078], [-.33, 0, .058, .06], [-.37, 0, .01, .01]], 14, 10), jeans);
    ll.add(loft([[.03, 0, .01, .01], [0, 0, .057, .06], [-.12, 0, .055, .058], [-.16, 0, .05, .05]], 12, 8), jeans);
    ll.add(loft([[-.1, 0, .068, .07], [-.2, 0, .06, .062], [-.32, 0, .058, .06], [-.375, 0, .055, .055]], 14, 8), '#8a4b2f'); ll.add(G.ball, '#8a4b2f', [0, -.345, .045], [0, 0, 0], [.058, .045, .11]); ll.add(G.cyl(.07, .07, .03, 14), L.color, [0, -.105, 0]);
    hip.add(ul.mesh()); knee.add(ll.mesh()); root.add(hip); legs.push({ hip, knee });
  }
  return { root, top, head, arms, legs, phase: 0 };
}

function animPerson(m, speed, dt, time, riding, wave = 0, hop = 0) {
  const k = Math.min(1, dt * 14), to = (o, a, v) => { o.rotation[a] += (v - o.rotation[a]) * k; };
  m.phase += dt * (speed < .1 ? 0 : 4 + speed * 1.5);
  const s = Math.sin(m.phase), g = Math.min(1, speed / 3);
  m.legs.forEach((L, i) => {
    const d = i ? 1 : -1;
    if (riding) { to(L.hip, 'x', -.62); to(L.hip, 'z', d * 1.12); to(L.knee, 'x', .75); to(L.knee, 'z', -d * .98); }
    else { to(L.hip, 'x', d * s * .75 * g); to(L.hip, 'z', 0); to(L.knee, 'x', Math.max(0, -d * Math.cos(m.phase)) * 1.0 * g); to(L.knee, 'z', 0); }
  });
  m.arms.forEach((A, i) => {
    const d = i ? 1 : -1, w = i === 1 && wave > 0;
    if (w) { to(A.a, 'x', -.2); to(A.a, 'z', 2.45); to(A.e, 'x', 0); A.e.rotation.z = Math.sin(time * 11) * .5; return; }
    A.e.rotation.z *= 1 - k;
    if (riding) { to(A.a, 'x', -.72 + Math.sin(time * 9) * .08 * hop); to(A.a, 'z', d * .1); to(A.e, 'x', -.55); }
    else { to(A.a, 'x', -d * s * .7 * g); to(A.a, 'z', d * .14); to(A.e, 'x', -.25 - g * .5); }
  });
  to(m.top, 'x', riding ? .05 + hop * .22 : g * .1);
  m.top.position.y = riding ? 0 : Math.abs(Math.cos(m.phase)) * .03 * g + Math.sin(time * 2) * .004;
}

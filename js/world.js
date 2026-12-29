// Hollywood: ground, streets, buildings, stables, sign, sky and lights.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, sstep = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
let _seed = 11; const rnd = () => (_seed = (_seed * 16807) % 2147483647) / 2147483647;
const BOUND = { x: 172, z0: -160, z1: 166 };
const LAKE = { x: -78, z: 96, r: 27 };
const STABLE = { x: 72, z: 82 };

function heightAt(x, z) {
  const hill = sstep(-98, -190, z) * (46 + 5 * Math.sin(x * .035) + 3 * Math.sin(x * .09 + 1));
  const rim = (sstep(178, 250, Math.abs(x)) + sstep(172, 245, z)) * (20 + 7 * Math.sin(x * .04 + z * .05));
  const out = sstep(32, 48, Math.abs(z)) * (1 - sstep(0, 14, 14 - Math.max(0, Math.hypot(x - STABLE.x, z - STABLE.z) - 24)));
  const roll = (Math.sin(x * .07) * Math.cos(z * .06)) * .45 * out;
  return hill + rim + roll - 1.0 * sstep(LAKE.r + 1, LAKE.r - 7, Math.hypot(x - LAKE.x, z - LAKE.z));
}
const curve = (pts, closed) => { const c = new THREE.CatmullRomCurve3(pts.map(p => new V3(p[0], 0, p[1])), closed, 'centripetal'); return c.getSpacedPoints(Math.round(c.getLength() / 2)); };
const PATHS = {
  loop: curve([[-14, 45], [45, 46], [112, 48], [142, 18], [140, -42], [108, -88], [40, -94], [-25, -92], [-92, -92], [-138, -48], [-141, 18], [-116, 50], [-70, 52], [-35, 45]], true),
  dash: curve([[0, 118], [0, 60], [0, 0], [0, -62], [14, -98], [-6, -128], [0, -154]], false),
  tour: curve([[0, 66], [38, 63], [70, 64], [80, 55], [44, 44], [8, 39], [0, 20], [16, 1], [60, 2], [112, 2], [139, -20], [128, -66], [84, -91], [20, -94], [0, -76], [0, -24], [-18, -1], [-60, -2], [-112, -2], [-139, 22], [-114, 50], [-70, 54], [-30, 60]], true)
};
const HURDLES = [.13, .34, .56, .8].map(t => { const P = PATHS.loop, i = Math.floor(t * P.length), a = P[i], b = P[i + 1]; return { x: a.x, z: a.z, h: Math.atan2(b.x - a.x, b.z - a.z), hit: 0 }; });
const SIGHTS = [
  ['Hollywood Boulevard', 0, 14, 'Real film stars get a star on the pavement here!'], ['The Picture Palace', 38, -14, 'This is where everybody comes to watch films.'],
  ['The Movie Studio', 78, -50, 'Films are made in those big round buildings.', 46], ['The Hollywood sign', 0, -150, 'Every letter is taller than a house.', 64],
  ['Palm Lake', LAKE.x, LAKE.z - 20, 'Ponies love to splash about in here.'], ['The Stables', STABLE.x, STABLE.z - 22, 'Your other ponies are snoozing in their stalls.'], ['Star Park', -14, 82, 'This is where we play Catch the Star.']];

const solids = []; // {x,z,hw,hd} boxes or {x,z,r} circles
const world = { glow: [], update: null };

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } return t;
}
function star2d(g, x, y, r) { g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, q = k % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); }

function buildWorld(scene) {
  const nightMat = new THREE.MeshStandardMaterial({ color: '#cfe9f2', emissive: '#ffcf7a', emissiveIntensity: 0, roughness: .25 });
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff3cf', emissive: '#ffd98a', emissiveIntensity: .4 });
  const W = new Part(), GL = new Part(), BU = new Part(), signs = [];

  // ground, painted from above
  const S = 600, px = 2048, tex = canvasTex(px, px, g => {
    const k = px / S, X = x => (x + S / 2) * k;
    g.fillStyle = '#8fc65c'; g.fillRect(0, 0, px, px);
    for (let i = 0; i < 2600; i++) { g.fillStyle = ['#9ad065', '#84bb52', '#a5d670', '#93c95a'][i % 4]; g.globalAlpha = .35; g.beginPath(); g.ellipse(rnd() * px, rnd() * px, 6 + rnd() * 34, 4 + rnd() * 18, rnd() * 3, 0, 7); g.fill(); }
    g.globalAlpha = 1; let gr = g.createLinearGradient(0, X(-90), 0, X(-190)); gr.addColorStop(0, 'rgba(222,178,104,0)'); gr.addColorStop(.5, 'rgba(222,178,104,.75)'); gr.addColorStop(1, '#d8a45c'); g.fillStyle = gr; g.fillRect(0, 0, px, X(-90));
    const line = (P, w, c, closed) => { g.strokeStyle = c; g.lineWidth = w * k; g.lineJoin = g.lineCap = 'round'; g.beginPath(); P.forEach(p => g.lineTo(X(p.x), X(p.z))); if (closed) g.closePath(); g.stroke(); };
    line(PATHS.dash.slice(0, -1), 10, '#d9b27a'); line(PATHS.dash, 8.6, '#efcf9c');
    line(PATHS.loop, 12, '#d9a868', true); line(PATHS.loop, 10.4, '#edc58c', true);
    g.fillStyle = '#f3dba6'; g.beginPath(); g.arc(X(LAKE.x), X(LAKE.z), (LAKE.r + 4) * k, 0, 7); g.fill();
    g.fillStyle = '#edc58c'; g.fillRect(X(STABLE.x - 24), X(STABLE.z - 24), 48 * k, 38 * k);
    g.fillStyle = '#e9d3b8'; g.fillRect(X(48), X(-76), 62 * k, 38 * k);
    g.fillStyle = '#f0b8a4'; g.fillRect(X(-128), X(-33), 256 * k, 66 * k); g.fillStyle = '#efcf9c'; g.fillRect(X(-5), X(-34), 10 * k, 68 * k);
  });
  const gg = new THREE.PlaneGeometry(S, S, 220, 220); gg.rotateX(-Math.PI / 2);
  const P = gg.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, heightAt(P.getX(i), P.getZ(i))); gg.computeVertexNormals();
  tex.anisotropy = 8; const ground = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ map: tex, roughness: 1 })); ground.receiveShadow = true; scene.add(ground);

  const flat = (w, d, x, z, y, map) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map, roughness: .9 })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); };
  flat(256, 14, 0, 0, .05, canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#6d6478'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = i % 2 ? '#776e83' : '#645b70'; g.fillRect(rnd() * w, rnd() * h, 3, 2); }
    g.fillStyle = '#fff3d6'; g.fillRect(40, h / 2 - 3, 130, 6); g.fillRect(0, 5, w, 4); g.fillRect(0, h - 9, w, 4);
  }, [18, 1]));
  for (const z of [-10, 10]) flat(256, 6, 0, z, .09, canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#4a3b52'; g.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { g.fillStyle = ['#6a5872', '#3b2e43', '#85708c'][i % 3]; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
    g.strokeStyle = '#d9b36a'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4); star2d(g, w / 2, h / 2 + 5, 86); g.fillStyle = '#f58a8f'; g.fill(); g.strokeStyle = '#ffd98a'; g.lineWidth = 6; g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2 + 8, 17, 0, 7); g.fillStyle = '#ffd98a'; g.fill();
  }, [42, 1]));

  const sign = (text, w, h, x, y, z, ry, bg, fg, vertical) => {
    const t = canvasTex(vertical ? 128 : 512, vertical ? 512 : Math.round(512 * h / w), (g, a, b) => {
      g.fillStyle = bg; g.fillRect(0, 0, a, b); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(9, 9, a - 18, b - 18); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      if (vertical) { const n = text.length; g.font = `${Math.min(76, 440 / n)}px Limelight, Georgia, serif`; [...text].forEach((c, i) => g.fillText(c, a / 2, 40 + (i + .5) * (b - 80) / n)); }
      else { let f = b * .62; do { g.font = `${f}px Limelight, Georgia, serif`; f -= 2; } while (g.measureText(text).width > a - 50); g.fillText(text, a / 2, b / 2 + 4); }
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: .15, side: vertical ? THREE.DoubleSide : THREE.FrontSide }));
    m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); signs.push(m.material);
  };
  const solid = (x, z, hw, hd) => solids.push({ x, z, hw, hd });

  // a street building with its front on the pavement; f = 1 faces south, -1 faces north
  const shop = (x, f, w, h, col, trim, name, bg, fg, kind) => {
    const d = 14, z = -f * (13.5 + d / 2); solid(x, z, w / 2, d / 2);
    const B = new THREE.Matrix4().makeRotationY(f > 0 ? 0 : Math.PI).setPosition(x, 0, z); W.base = GL.base = BU.base = B;
    const F = d / 2;
    W.add(G.box, col, [0, h / 2, 0], [0, 0, 0], [w, h, d]); W.add(G.box, trim, [0, .5, .05], [0, 0, 0], [w + .4, 1, d + .4]); W.add(G.box, trim, [0, h + .15, 0], [0, 0, 0], [w + .7, .5, d + .7]);
    for (const e of [-1, 1]) { W.add(G.box, trim, [e * (w / 2 - .5), h / 2, F + .1], [0, 0, 0], [1, h, .5]); W.add(G.ball, trim, [e * (w / 2 - .5), h + .9, F - .1], [0, 0, 0], .55); }
    if (kind === 'step') { W.add(G.box, col, [0, h + 1, F - 1.5], [0, 0, 0], [w * .55, 2.2, 3]); W.add(G.box, trim, [0, h + 2.2, F - 1.5], [0, 0, 0], [w * .58, .4, 3.3]); W.add(G.box, col, [0, h + 3, F - 1.5], [0, 0, 0], [w * .25, 1.6, 2.4]); W.add(G.ball, trim, [0, h + 4.2, F - 1.5], [0, 0, 0], .7); }
    if (kind === 'dome') { W.add(G.ball, trim, [0, h + .3, 0], [0, 0, 0], [w * .28, w * .24, w * .28]); W.add(G.cone(.3, 2.4), '#ffd84d', [0, h + w * .24 + 1, 0]); }
    if (kind === 'arch') W.add(G.cyl(w * .3, w * .3, 1.4, 28), col, [0, h, F - .7], [Math.PI / 2, 0, 0]);
    const n = Math.max(2, Math.round(w / 4.2));
    for (let i = 0; i < n; i++) {
      const wx = (i - (n - 1) / 2) * (w - 2.4) / n;
      GL.add(G.box, '#fff', [wx, h - 1.9, F + .02], [0, 0, 0], [1.7, 1.9, .16]); W.add(G.box, trim, [wx, h - 3, F + .15], [0, 0, 0], [2.1, .22, .5]); W.add(G.box, trim, [wx, h - 1.9, F + .1], [0, 0, 0], [.1, 1.9, .12]);
      if (Math.abs(wx) > 2.3) { GL.add(G.box, '#fff', [wx, 1.95, F + .02], [0, 0, 0], [2.6, 1.9, .14]); }
    }
    // backs and sides, which you see from the park and the trail
    for (let i = 0; i < n; i++) { const wx = (i - (n - 1) / 2) * (w - 2.4) / n; GL.add(G.box, '#fff', [wx, h - 2.2, -F - .02], [0, 0, 0], [1.6, 1.9, .16]); W.add(G.box, trim, [wx, h - 3.3, -F - .15], [0, 0, 0], [2, .22, .5]); W.add(G.box, trim, [wx, h - 2.2, -F - .1], [0, 0, 0], [.1, 1.9, .12]); if (i % 2) { GL.add(G.box, '#fff', [wx, 2.2, -F - .02], [0, 0, 0], [1.6, 1.7, .16]); W.add(G.box, bg, [wx, 3.35, -F - .5], [-.45, 0, 0], [2.3, .1, 1.2]); } }
    for (const e of [-1, 1]) for (const wz of [-4, 0, 4]) { GL.add(G.box, '#fff', [e * w / 2, h - 2.2, wz], [0, 0, 0], [.16, 1.9, 1.5]); W.add(G.box, trim, [e * w / 2, h - 3.3, wz], [0, 0, 0], [.6, .22, 1.9]); }
    W.add(G.box, bg, [0, 1.5, -F - .1], [0, 0, 0], [1.7, 3, .3]); W.add(G.box, trim, [0, h * .52, -F - .05], [0, 0, 0], [w, .3, .3]);
    W.add(G.box, '#6b2f3a', [0, 1.6, F + .06], [0, 0, 0], [2.2, 3.2, .2]); GL.add(G.box, '#fff', [0, 1.9, F + .14], [0, 0, 0], [1.4, 1.8, .12]);
    if (kind !== 'cinema') { const m = 10; for (let i = 0; i < m; i++) W.add(G.box, i % 2 ? '#fff7ea' : bg, [(i - (m - 1) / 2) * (w - 1.4) / m, 3.45, F + .85], [.42, 0, 0], [(w - 1.4) / m, .1, 1.9]); }
    W.base = GL.base = BU.base = null;
    const zf = z + f * (F + .3);
    if (kind === 'cinema') {
      W.base = BU.base = B; W.add(G.box, bg, [0, 4.6, F + 1.6], [0, 0, 0], [16, 1.9, 3.4]); W.add(G.box, '#ffd84d', [0, 5.6, F + 1.6], [0, 0, 0], [16.4, .2, 3.8]); W.add(G.box, '#ffd84d', [0, 3.6, F + 1.6], [0, 0, 0], [16.4, .2, 3.8]);
      for (let i = 0; i < 24; i++) { BU.add(G.ball, '#fff', [(i - 11.5) * .69, 5.62, F + 3.5], [0, 0, 0], .16); BU.add(G.ball, '#fff', [(i - 11.5) * .69, 3.62, F + 3.5], [0, 0, 0], .16); }
      W.add(G.box, bg, [0, 10.4, F + .8], [0, 0, 0], [2.5, 9, 1.5]); W.add(G.star, '#ffd84d', [0, 15.8, F + .8], [0, 0, 0], 1.3); for (let i = 0; i < 12; i++) for (const e of [-1, 1]) BU.add(G.ball, '#fff', [e * 1.3, 6.3 + i * .74, F + 1.6], [0, 0, 0], .13);
      W.base = BU.base = null; sign(name, 15, 1.6, x, 4.6, z + f * (F + 3.36), f > 0 ? 0 : Math.PI, '#fff7ea', '#8a1f45'); sign('PALACE', 2, 8.2, x, 10.4, z + f * (F + 1.6), f > 0 ? 0 : Math.PI, bg, '#ffe7a8', true);
    } else sign(name, Math.min(w - 3, 9.5), 1.35, x, 4.75, zf, f > 0 ? 0 : Math.PI, bg, fg);
  };
  shop(26, 1, 17, 8.5, '#ffb79b', '#fff1dc', 'Hats Hats Hats', '#0c8f8b', '#fff3d6', 'step');
  shop(50, 1, 25, 10.5, '#e8657a', '#ffe9c9', 'THE PICTURE PALACE', '#8a1f45', '#ffe7a8', 'cinema');
  shop(73.5, 1, 17, 7.5, '#8fd6cf', '#fff7ea', 'Carrot Café', '#e8703a', '#fff7ea', 'arch');
  shop(95, 1, 20, 9.5, '#ffd27a', '#fff7ea', 'Star Hotel', '#5b3a9a', '#ffe7a8', 'dome');
  shop(-26, 1, 17, 9, '#a6d3f0', '#fff7ea', 'Costume Shop', '#c23a6b', '#fff3d6', 'step');
  shop(-47, 1, 20, 7.5, '#ffd9e2', '#e8657a', 'Ice Cream', '#e8557a', '#fffaf0', 'arch');
  shop(-70, 1, 19, 10, '#f6a25e', '#fff1dc', 'Music Hall', '#0c6f7f', '#ffe7a8', 'dome');
  shop(-93, 1, 19, 8, '#c9b3ee', '#fff7ea', 'Toy Theatre', '#5b3a9a', '#ffe7a8', 'step');
  shop(27, -1, 19, 8, '#c9b3ee', '#fff7ea', 'Pony Tailor', '#7a2f8a', '#ffe7a8', 'arch');
  shop(49, -1, 18, 9.5, '#8fd6cf', '#fff1dc', 'Film School', '#0c6f7f', '#fff3d6', 'step');
  shop(72, -1, 20, 7.5, '#ffb79b', '#fff7ea', 'Bakery', '#c23a3a', '#fff3d6', 'arch');
  shop(95, -1, 18, 9, '#ffd9e2', '#e8657a', 'Photo Booth', '#c23a6b', '#fff3d6', 'step');
  shop(-27, -1, 19, 9.5, '#ffd27a', '#fff7ea', 'Grand Hotel', '#8a1f45', '#ffe7a8', 'dome');
  shop(-49, -1, 18, 7.5, '#e8657a', '#ffe9c9', 'Popcorn', '#8a1f45', '#ffe7a8', 'step');
  shop(-72, -1, 20, 9, '#a6d3f0', '#fff7ea', 'Book Shop', '#1f5fa8', '#fff3d6', 'arch');
  shop(-95, -1, 18, 8.5, '#f6a25e', '#fff1dc', 'Dance Studio', '#7a2f8a', '#ffe7a8', 'step');

  // studio lot
  for (const [x, c] of [[62, '#fff1dc'], [84, '#ffd9e2']]) {
    solid(x, -66, 9, 8); W.add(G.box, c, [x, 3, -66], [0, 0, 0], [18, 6, 16]); W.add(G.cyl(8.9, 8.9, 16, 32), '#e8a07c', [x, 5.9, -66], [Math.PI / 2, 0, 0], [1, 1, .5]);
    W.add(G.box, '#0c8f8b', [x, 2.5, -57.9], [0, 0, 0], [7, 5, .3]); for (let k = 0; k < 6; k++) W.add(G.box, '#0a7a77', [x - 3 + k * 1.2, 2.5, -57.7], [0, 0, 0], [.12, 5, .1]); sign('STUDIO ' + (x < 70 ? '1' : '2'), 6, 1.3, x, 6.9, -57.8, 0, '#8a1f45', '#ffe7a8');
  }
  for (const x of [66, 80]) { W.add(G.box, '#ffb79b', [x, 3.2, -45], [0, 0, 0], [1.6, 6.4, 1.6]); W.add(G.ball, '#fff1dc', [x, 6.9, -45], [0, 0, 0], .9); solids.push({ x, z: -45, r: 1.3 }); }
  W.add(G.box, '#ffb79b', [73, 6.6, -45], [0, 0, 0], [14, 1.9, 1]); sign('THE MOVIE STUDIO', 12, 1.5, 73, 6.6, -44.45, 0, '#fff7ea', '#8a1f45'); sign('THE MOVIE STUDIO', 12, 1.5, 73, 6.6, -45.55, Math.PI, '#fff7ea', '#8a1f45');
  // film camera prop and a painted castle set
  W.add(G.box, '#3a2c44', [96, 2.2, -51], [0, .6, 0], [1, 1.2, 1.9]); for (const d of [-.5, .5]) W.add(G.cyl(.65, .65, .3, 20), '#5b4668', [96 + d * .7, 3.3, -51 - d * .9], [0, .6, Math.PI / 2]); W.add(G.cyl(.35, .45, .8), '#5b4668', [96.65, 2.2, -50.1], [Math.PI / 2, 0, -.6]); for (let k = 0; k < 3; k++) W.add(G.cyl(.06, .06, 2), '#3a2c44', [96 + Math.sin(k * 2.1) * .5, .9, -51 + Math.cos(k * 2.1) * .5], [Math.cos(k * 2.1) * -.35, 0, Math.sin(k * 2.1) * .35]); solids.push({ x: 96, z: -51, r: 1.4 });
  for (const [x, h] of [[101, 7], [107, 9], [113, 7]]) { W.add(G.cyl(1.6, 1.7, h, 18), '#f3c7e0', [x, h / 2, -66]); W.add(G.cone(2.1, 3.6, 18), '#7a4fd0', [x, h + 1.8, -66]); W.add(G.ball, '#ffd84d', [x, h + 3.8, -66], [0, 0, 0], .35); } W.add(G.box, '#f9dcec', [107, 2.5, -66], [0, 0, 0], [12, 5, 1.6]); W.add(G.box, '#8a4b2f', [104, 1.5, -65.1], [0, 0, 0], [2, 3, .2]); solid(107, -66, 8, 1.8);

  // stables, open to the north (towards town)
  { const { x, z } = STABLE, w = 26, d = 9, wall = '#c8443f', T = '#fff7ea';
    W.base = new THREE.Matrix4().setPosition(x, heightAt(x, z), z);
    W.add(G.box, wall, [0, 2.4, d / 2], [0, 0, 0], [w, 4.8, .3]); W.add(G.box, '#ecd29a', [0, .06, 0], [0, 0, 0], [w, .16, d]);
    for (let k = 0; k < 5; k++) { const X = -w / 2 + k * w / 4; W.add(G.box, k % 4 ? '#a06a42' : wall, [X, k % 4 ? 1.3 : 2.4, 0], [0, 0, 0], [.25, k % 4 ? 2.6 : 4.8, d]); W.add(G.box, T, [X, 2.4, -d / 2], [0, 0, 0], [.45, 4.8, .45]); }
    for (let k = 0; k < 4; k++) { const X = -w / 2 + (k + .5) * w / 4; W.add(G.box, wall, [X, .62, -d / 2], [0, 0, 0], [w / 4 - .5, 1.05, .16]); W.add(G.box, T, [X, .62, -d / 2 - .1], [0, 0, .17], [w / 4 - .8, .13, .06]); W.add(G.box, T, [X, .62, -d / 2 - .1], [0, 0, -.17], [w / 4 - .8, .13, .06]); W.add(G.star, '#ffd84d', [X, 4.35, -d / 2 - .28], [0, 0, 0], .32); W.add(G.ball, '#e8c56a', [X + 2, .5, 3.4], [0, 0, 0], [1, .7, .7]); }
    W.add(G.box, T, [0, 4.75, -d / 2], [0, 0, 0], [w + .4, .4, .5]);
    const tri = new THREE.Shape(); tri.moveTo(-6, 0); tri.lineTo(0, 4.2); tri.lineTo(6, 0); const pr = new THREE.ExtrudeGeometry(tri, { depth: w + 1.6, bevelEnabled: false }); pr.translate(0, 0, -(w + 1.6) / 2); W.add(pr, '#7d3f4a', [0, 4.9, 0], [0, Math.PI / 2, 0]);
    W.add(G.box, wall, [0, 7, -4.4], [0, 0, 0], [8.6, 3.2, 1.6]); W.base = null; sign('THE STABLES', 8, 2.2, x, 7.1 + heightAt(x, z), z - 5.25, Math.PI, '#fff7ea', '#8a1f45');
    solid(x, z + 1, w / 2 + .3, d / 2 - .2);
    for (const [hx, hz, r] of [[-17, -2, .2], [-17.4, 1, -.1], [16.5, 1, .3]]) { const y = heightAt(x + hx, z + hz); W.add(G.box, '#efcb6b', [x + hx, y + .65, z + hz], [0, r, 0], [2.4, 1.3, 1.5]); W.add(G.box, '#d9a94c', [x + hx, y + .65, z + hz], [0, r, 0], [.12, 1.34, 1.54]); solids.push({ x: x + hx, z: z + hz, r: 1.5 }); }
    W.add(G.box, '#7a8fb0', [x + 16, .5, z - 6], [0, .1, 0], [3.4, .9, 1.2]); W.add(G.box, '#6fd3f0', [x + 16, .92, z - 6], [0, .1, 0], [3.1, .1, .9]); solids.push({ x: x + 16, z: z - 6, r: 1.7 });
    const fence = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 3), a = Math.atan2(x1 - x0, z1 - z0); for (let i = 0; i <= n; i++) { const t = i / n, fx = lerp(x0, x1, t), fz = lerp(z0, z1, t); W.add(G.box, T, [fx, heightAt(fx, fz) + .7, fz], [0, a, 0], [.22, 1.5, .22]); if (i < n) for (const y of [.55, 1.1]) W.add(G.box, T, [lerp(x0, x1, t + .5 / n), heightAt(fx, fz) + y, lerp(z0, z1, t + .5 / n)], [0, a, 0], [.1, .18, L / n]); } };
    fence(x - 24, z - 23, x - 24, z + 14); fence(x + 24, z - 23, x + 24, z + 14); fence(x - 24, z + 14, x + 24, z + 14); solid(x - 24, z - 4.5, .3, 18.5); solid(x + 24, z - 4.5, .3, 18.5); solid(x, z + 14, 24, .3);
  }

  // hurdles
  for (const h of HURDLES) { W.base = new THREE.Matrix4().makeRotationY(h.h).setPosition(h.x, heightAt(h.x, h.z), h.z); for (const e of [-1, 1]) { W.add(G.box, '#fff7ea', [e * 4.6, .7, 0], [0, 0, 0], [.35, 1.5, .5]); W.add(G.ball, '#ffd84d', [e * 4.6, 1.6, 0], [0, 0, 0], .28); } for (let k = 0; k < 8; k++) for (const y of [.35, .72]) W.add(G.cyl(.09, .09, 1.13, 8), (k + (y > .5)) % 2 ? '#ff5f8f' : '#fff7ea', [(k - 3.5) * 1.13, y, 0], [0, 0, Math.PI / 2]); } W.base = null;

  // the Hollywood sign
  { const box = (w, h, x, y, r = 0) => [w, h, x, y, r], H = 11;
    const L = { H: [box(2, 11, -2.7, 0), box(2, 11, 2.7, 0), box(4, 2, 0, 0)], L: [box(2, 11, -2.4, 0), box(6, 2, .4, -4.5)], Y: [box(2, 6.4, 0, -2.3), box(2, 6.4, -1.9, 2.9, .66), box(2, 6.4, 1.9, 2.9, -.66)], D: null, O: null, W: [box(1.8, 11, -3.4, 0, .13), box(1.8, 11, 3.4, 0, -.13), box(1.6, 8, -1.1, -1.4, -.2), box(1.6, 8, 1.1, -1.4, .2)] };
    const ringShape = d => { const s = new THREE.Shape(), h = new THREE.Path(); if (d) { s.moveTo(-3.4, -5.5); s.lineTo(-.4, -5.5); s.bezierCurveTo(5, -5.5, 5, 5.5, -.4, 5.5); s.lineTo(-3.4, 5.5); h.moveTo(-1.5, -3.5); h.lineTo(-.4, -3.5); h.bezierCurveTo(2.2, -3.5, 2.2, 3.5, -.4, 3.5); h.lineTo(-1.5, 3.5); } else { s.absellipse(0, 0, 4, 5.5, 0, Math.PI * 2, false); h.absellipse(0, 0, 2, 3.5, 0, Math.PI * 2, true); } s.holes.push(h); const g = new THREE.ExtrudeGeometry(s, { depth: .9, bevelEnabled: false, curveSegments: 18 }); g.translate(0, 0, -.45); return g; };
    const O = ringShape(0), D = ringShape(1);
    [...'HOLLYWOOD'].forEach((c, i) => { const x = (i - 4) * 9.4, y = heightAt(x, -166) + H / 2 + .8 + Math.sin(i * 2.4) * .5; if (L[c]) for (const [w, h, X, Y, r] of L[c]) W.add(G.box, '#ffffff', [x + X, y + Y, -166], [0, 0, r], [w, h, .9]); else W.add(c === 'O' ? O : D, '#ffffff', [x, y, -166]); for (const d of [-2.4, 2.4]) W.add(G.cyl(.15, .15, 9, 6), '#8a6a5a', [x + d, y - 3, -168.5], [-.45, 0, 0]); });
  }
  scene.add(W.mesh(), GL.mesh(nightMat, false), BU.mesh(bulbMat, false));

  // plants, drawn many at once
  const spread = (part, list) => { const m = new THREE.InstancedMesh(part.geo(), SHARED_MAT, list.length), o = new THREE.Object3D(); list.forEach(([x, z, s, y = 0], i) => { o.position.set(x, heightAt(x, z) + y, z); o.rotation.y = rnd() * 6; o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = true; m.frustumCulled = false; scene.add(m); return m; };
  const palm = new Part(); for (let k = 0; k < 9; k++) palm.add(G.cyl(.21 - k * .009, .27 - k * .009, 1.05, 9), k % 2 ? '#b98a5e' : '#a97a50', [Math.sin(k * .16) * .55, .5 + k * 1, 0], [0, 0, -.06]);
  for (let k = 0; k < 11; k++) { const a = k / 11 * 6.283, fr = new THREE.PlaneGeometry(.95, 4.2, 2, 7), Q = fr.attributes.position; for (let i = 0; i < Q.count; i++) { const t = (Q.getY(i) + 2.1) / 4.2, w = Q.getX(i) * Math.sin(Math.min(1, t * 1.1 + .12) * 3) * 1.15; Q.setXYZ(i, w, .5 + Math.sin(t * 2.2) * 1.0 - t * t * 2.3 - Math.abs(w) * .55, t * 3.6); } const idx = [...fr.index.array]; fr.computeVertexNormals(); palm.add(fr, k % 2 ? '#3f9a4e' : '#57b45a', [.54, 9.1, 0], [0, a, 0]); const back = fr.clone(); back.setIndex(idx.reverse()); const bn = back.attributes.normal; for (let i = 0; i < bn.count; i++) bn.setXYZ(i, -bn.getX(i), -bn.getY(i), -bn.getZ(i)); palm.add(back, '#3a8a48', [.54, 9.1, 0], [0, a, 0]); }
  for (let k = 0; k < 4; k++) palm.add(G.ball, '#8a5a34', [.54 + Math.sin(k * 1.6) * .28, 8.85, Math.cos(k * 1.6) * .28], [0, 0, 0], .2);
  const palms = []; for (let x = -118; x <= 118; x += 15.7) if (Math.abs(x) > 12) palms.push([x, -8, .95 + rnd() * .25], [x + 6, 8, .95 + rnd() * .25]);
  for (let k = 0; k < 11; k++) { const a = k / 11 * 6.283; palms.push([LAKE.x + Math.cos(a) * 33, LAKE.z + Math.sin(a) * 32, .8 + rnd() * .35]); } palms.push([-9, 38, 1], [9, 38, 1.1], [-10, -38, 1], [10, -38, 1.1], [60, -44, 1], [87, -44, 1.05]);
  palms.forEach(p => solids.push({ x: p[0], z: p[1], r: .5 })); spread(palm, palms);
  const free = (x, z, m) => ['loop', 'dash', 'tour'].every(k => PATHS[k].every(p => Math.hypot(p.x - x, p.z - z) > m)) && !(Math.abs(z) < 36 && Math.abs(x) < 134) && Math.hypot(x - LAKE.x, z - LAKE.z) > 35 && !(Math.abs(x - STABLE.x) < 28 && Math.abs(z - STABLE.z) < 30) && !(x > 46 && x < 120 && z > -80 && z < -36);
  const scatter = (n, m, s0, s1, ok = () => 1) => { const l = []; for (let t = 0; t < n * 12 && l.length < n; t++) { const x = (rnd() - .5) * 400, z = (rnd() - .5) * 400; if (free(x, z, m) && ok(x, z)) l.push([x, z, s0 + rnd() * (s1 - s0)]); } return l; };
  const tree = new Part(); tree.add(G.cyl(.25, .38, 2.6, 9), '#96653f', [0, 1.3, 0]); for (const [x, y, z, r, c] of [[0, 3.8, 0, 1.75, '#5fb25a'], [1.1, 3.2, .3, 1.15, '#4fa152'], [-1, 3.3, -.4, 1.2, '#6fbf62'], [.1, 4.9, -.2, 1.15, '#7cca6a']]) tree.add(G.ball, c, [x, y, z], [0, 0, 0], [r, r * .9, r]);
  for (let k = 0; k < 9; k++) tree.add(G.ball, '#ff9d4d', [Math.sin(k * 2.4) * 1.6, 3.2 + (k % 4) * .45, Math.cos(k * 2.4) * 1.5], [0, 0, 0], .17);
  const trees = scatter(95, 11, .8, 1.5, (x, z) => z > -150 && !(Math.abs(x) < 46 && z > 48 && z < 126)); trees.forEach(t => solids.push({ x: t[0], z: t[1], r: .7 * t[2] })); spread(tree, trees);
  const bush = new Part(); for (const [x, y, z, r, c] of [[0, .4, 0, .75, '#7fb552'], [.6, .3, .2, .5, '#94c45e'], [-.5, .3, -.2, .55, '#6fa84a']]) bush.add(G.ball, c, [x, y, z], [0, 0, 0], [r, r * .75, r]); spread(bush, scatter(170, 8, .7, 1.7));
  const flow = new Part(); for (let k = 0; k < 6; k++) { const x = Math.sin(k * 2.4) * .16 * k, z = Math.cos(k * 2.4) * .16 * k; flow.add(G.cyl(.018, .018, .4, 4), '#5da24a', [x, .2, z]); flow.add(new THREE.SphereGeometry(.1, 7, 5), ['#ff7eb0', '#ffffff', '#ffd84d'][k % 3], [x, .43, z], [0, 0, 0], [1, .6, 1]); } spread(flow, scatter(330, 6.5, .8, 1.5)).castShadow = false;
  const tuft = new Part(); for (let k = 0; k < 6; k++) tuft.add(G.cone(.05, .5, 4), k % 2 ? '#79b34a' : '#a2d468', [Math.sin(k * 1.05) * .14, .2, Math.cos(k * 1.05) * .14], [Math.cos(k * 1.05) * .35, 0, -Math.sin(k * 1.05) * .35]); spread(tuft, scatter(900, 6, .7, 1.4)).castShadow = false;

  // street lamps
  const lamp = new Part(), lb = new Part(); lamp.add(G.cyl(.09, .14, 4.2, 10), '#0c6f7f', [0, 2.1, 0]); lamp.add(G.cyl(.3, .36, .4, 12), '#0c6f7f', [0, .2, 0]); lamp.add(G.cone(.42, .35, 12), '#0c6f7f', [0, 5, 0]); lb.add(G.ball, '#fff', [0, 4.55, 0], [0, 0, 0], .36);
  const lamps = []; for (let x = -110; x <= 110; x += 22) for (const z of [-7.6, 7.6]) if (Math.abs(x) > 5) lamps.push([x, z, 1]); for (const [x, z] of [[-7, 60], [7, 60], [-7, 90], [7, 90], [50, 55], [94, 55], [-8, -60], [8, -60]]) lamps.push([x, z, 1]);
  spread(lamp, lamps); const lbm = spread(lb, lamps); lbm.material = bulbMat; lbm.castShadow = false; lamps.forEach(l => solids.push({ x: l[0], z: l[1], r: .35 }));
  const glowTex = canvasTex(64, 64, g => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,214,140,1)'); q.addColorStop(.4, 'rgba(255,190,110,.35)'); q.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }), lamps.length); { const o = new THREE.Object3D(); lamps.forEach(([x, z], i) => { o.position.set(x, heightAt(x, z) + .22, z); o.updateMatrix(); pool.setMatrixAt(i, o.matrix); }); } pool.frustumCulled = false; scene.add(pool);

  // lake
  const water = new THREE.Mesh(new THREE.CircleGeometry(LAKE.r + 1, 48), new THREE.MeshStandardMaterial({ color: '#4cc3e0', roughness: .12, metalness: .1, transparent: true, opacity: .82 })); water.rotation.x = -Math.PI / 2; water.position.set(LAKE.x, -.42, LAKE.z); scene.add(water);

  // sky
  const U = { top: { value: C('#4aa8e8') }, low: { value: C('#ffe6c4') }, sun: { value: new V3() }, sunC: { value: C('#fff') }, night: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(620, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U,
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 d;uniform vec3 top,low,sun,sunC;uniform float night;
      float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
      void main(){vec3 v=normalize(d);float y=clamp(v.y*1.7,0.,1.);vec3 c=mix(low,top,pow(y,.62));float s=max(dot(v,sun),0.);
      c+=sunC*(pow(s,900.)*2.5+pow(s,14.)*.28);vec3 g=floor(v*130.);vec3 f=fract(v*130.)-.5;float r=h(g);c+=night*step(.9935,r)*smoothstep(.42,.05,length(f))*step(.02,v.y)*vec3(1.,.95,.85);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }` })); sky.frustumCulled = false; scene.add(sky);
  const cloud = new Part(); for (const [x, y, z, r] of [[0, 0, 0, 7], [7, -1, 1, 5], [-7, -1, 0, 5.4], [2, 2, -2, 5], [12, -2, 0, 3], [-12, -2, 1, 3.2]]) cloud.add(G.ball, '#ffffff', [x, y, z], [0, 0, 0], [r, r * .62, r * .8]);
  const cm = new THREE.MeshLambertMaterial({ color: '#fff', emissive: '#fff', emissiveIntensity: .25, fog: false }), clouds = new THREE.Group(); for (let k = 0; k < 13; k++) { const m = new THREE.Mesh(cloud.geo(), cm), a = k * 2.4; m.position.set(Math.cos(a) * (190 + k * 14), 92 + (k % 4) * 13, Math.sin(a) * (190 + k * 14)); m.rotation.y = -a; m.scale.setScalar(.9 + (k % 3) * .4); clouds.add(m); } scene.add(clouds);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ color: '#fff6d8', fog: false })); scene.add(moon);
  const beams = []; for (const x of [40, 60]) { const g = new THREE.CylinderGeometry(9, .6, 150, 20, 1, true); g.translate(0, 75, 0); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffe9b8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.position.set(x, 10, -22); scene.add(m); beams.push(m); }

  const hemi = new THREE.HemisphereLight('#fff', '#b98', 1.6), sun = new THREE.DirectionalLight('#fff', 2.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = sc.bottom = -38; sc.right = sc.top = 38; sc.near = 10; sc.far = 220; sun.shadow.bias = -.0006; sun.shadow.normalBias = .05; scene.add(hemi, sun, sun.target); scene.fog = new THREE.Fog('#ffe6c4', 130, 520);

  // [hour, top, low, sun colour, sun power, hemi colour, hemi power, night]
  const K = [[0, '#141043', '#4b3a86', '#a9b8ff', 1.15, '#a9a4f0', 2.1, 1], [5, '#1d1650', '#7a4d92', '#a9b8ff', 1.0, '#a9a4f0', 2.1, .9], [7, '#6bb4e8', '#ffc9a8', '#ffd2a0', 2.3, '#ffe9dc', 1.6, .12], [10, '#3f9fe6', '#e2f3f2', '#fff4dc', 2.9, '#eef6ff', 1.75, 0], [15, '#3f9fe6', '#e8f3ea', '#fff4dc', 2.9, '#eef6ff', 1.75, 0], [18, '#7d63b8', '#ffae7a', '#ffbf8c', 2.7, '#ffc9b8', 1.5, .35], [20, '#2a1b63', '#c25f86', '#b9a8ff', 1.0, '#b8a4ea', 1.8, .85], [22, '#141043', '#4b3a86', '#a9b8ff', 1.15, '#a9a4f0', 2.1, 1], [24, '#141043', '#4b3a86', '#a9b8ff', 1.15, '#a9a4f0', 2.1, 1]].map(k => k.map((v, i) => typeof v === 'string' ? C(v) : v));
  world.update = (hour, p, time, cam) => {
    let i = 0; while (K[i + 1][0] < hour) i++; const A = K[i], B = K[i + 1], t = clamp((hour - A[0]) / (B[0] - A[0]), 0, 1), night = lerp(A[7], B[7], t);
    U.top.value.lerpColors(A[1], B[1], t); U.low.value.lerpColors(A[2], B[2], t); scene.fog.color.copy(U.low.value); U.night.value = sstep(.4, 1, night);
    const day = hour > 5.8 && hour < 19.2, a = day ? (hour - 5.5) / 14 * Math.PI : ((hour + 5) % 24) / 11 * Math.PI, dir = new V3(Math.cos(a) * .85, Math.max(.24, Math.sin(a)), day ? .42 : -.5).normalize();
    U.sun.value.copy(dir); U.sunC.value.copy(day ? A[3] : C('#000')); moon.visible = !day; moon.position.copy(cam).addScaledVector(dir.clone().setY(Math.max(.3, dir.y * .6)).normalize(), 540);
    const sg = 76 / 2048, sx = Math.round(p.x / sg / 8) * sg * 8, sz = Math.round(p.z / sg / 8) * sg * 8; sun.color.lerpColors(A[3], B[3], t); sun.intensity = lerp(A[4], B[4], t); sun.target.position.set(sx, p.y, sz); sun.position.set(sx, p.y, sz).addScaledVector(dir, 110);
    hemi.color.lerpColors(A[5], B[5], t); hemi.groundColor.lerpColors(A[2], B[2], t).multiplyScalar(.7); hemi.intensity = lerp(A[6], B[6], t);
    nightMat.emissiveIntensity = night * 1.5; bulbMat.emissiveIntensity = .3 + night * 1.9; pool.material.opacity = night * .65; signs.forEach(m => m.emissiveIntensity = .12 + night * .75);
    cm.color.lerpColors(C('#ffffff'), C('#5a4f8f'), night); cm.emissive.copy(U.low.value); cm.emissiveIntensity = .5 - night * .3; clouds.rotation.y = time * .004;
    beams.forEach((b, k) => { b.material.opacity = sstep(.4, 1, night) * .16; b.visible = night > .4; b.rotation.set(Math.sin(time * .3 + k * 2) * .35, 0, Math.cos(time * .23 + k * 3) * .45); });
    sky.position.copy(cam); water.position.y = -.42 + Math.sin(time * .9) * .03;
  };
}

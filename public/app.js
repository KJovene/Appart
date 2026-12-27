{
const $ = id => document.getElementById(id), V3 = THREE.Vector3, rad = Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), r3 = v => Math.round(v * 1000) / 1000;
const m2 = v => v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const uid = () => Math.random().toString(36).slice(2, 9);

/* ---------- État ---------- */
const SOLS = [['chene', 'Chêne clair', '#c9a273'], ['noyer', 'Bois foncé', '#80583a'], ['gris', 'Gris clair', '#b9bab6'], ['beton', 'Béton', '#8f9290']];
const MURS = [['#f4f4f1', 'Blanc'], ['#e6ddcd', 'Lin'], ['#c5d3cf', 'Vert d\'eau'], ['#b9cbd6', 'Bleu clair'], ['#dcb9a6', 'Terre rose'], ['#9aa3a6', 'Gris']];
const tactile = matchMedia('(pointer:coarse)').matches;
const pref = Object.assign({ coupe: 1.2, heure: 16, saison: 172, aimant: true, noms: true }, store.get('t2-prefs'));
const savePref = () => store.set('t2-prefs', pref);

function nouvelItem(type, x, y, r = 0, plus = {}) {
  const t = CAT[type]; return { id: uid(), type, nom: t.nom, x, y, r, w: t.w, d: t.d, h: t.h, z: t.o.z || 0, c: t.c, lock: 0, ...plus };
}
const duPlan = () => PLAN.mobilier.map(([t, x, y, r, p]) => nouvelItem(t, x, y, r, p));
const version = (nom, items) => ({ id: uid(), nom, t: 0, items, opt: { H: PLAN.H, sol: 'chene', mur: '#f4f4f1' } });
function propre(v) {                       // données venues du stockage : ne garder que ce qui est valide
  if (!v || !Array.isArray(v.items)) return null;
  const n = (x, a, b, d) => Number.isFinite(+x) ? clamp(+x, a, b) : d, o = v.opt || {};
  return {
    id: String(v.id), nom: String(v.nom || 'Version').slice(0, 40), t: +v.t || 0, sync: !!v.sync,
    opt: { H: n(o.H, 2.2, 3.2, 2.5), sol: SOLS.some(s => s[0] === o.sol) ? o.sol : 'chene', mur: MURS.some(m => m[0] === o.mur) ? o.mur : MURS[0][0] },
    items: v.items.filter(i => i && CAT[i.type]).slice(0, 300).map(i => { const t = CAT[i.type]; return { id: String(i.id || uid()), type: i.type, nom: String(i.nom || t.nom).slice(0, 40), x: n(i.x, -3, 11, 2), y: n(i.y, -2, 9, 2), r: n(i.r, -360, 360, 0), w: n(i.w, .02, 5, t.w), d: n(i.d, .02, 5, t.d), h: n(i.h, .005, 3.2, t.h), z: n(i.z, 0, 3, 0), c: /^#[0-9a-f]{6}$/i.test(i.c) ? i.c : t.c, lock: i.lock ? 1 : 0 }; })
  };
}
let S = { cur: '', v: [] };
{ const s = store.get('t2-amenagements'); if (s && Array.isArray(s.v)) S = { cur: s.cur, v: s.v.map(propre).filter(Boolean) }; }
if (!S.v.length) S.v = [version('Version 1', duPlan())];
if (!S.v.some(v => v.id === S.cur)) S.cur = S.v[0].id;
const cur = () => S.v.find(v => v.id === S.cur), items = () => cur().items, trouve = id => items().find(i => i.id === id);
let sel = null, vue = 'maquette';

/* ---------- Géométrie 2D ---------- */
const rectPoly = ([a, b, c, d]) => [[a, b], [c, b], [c, d], [a, d]];
function empreinte(it, e = 0) {
  const c = Math.cos(it.r * rad), s = Math.sin(it.r * rad), w = it.w / 2 - e, d = it.d / 2 - e, T = (u, v) => [it.x + u * c - v * s, it.y + u * s + v * c];
  if (CAT[it.type].o.rond) return Array.from({ length: 20 }, (_, i) => T(Math.cos(i * Math.PI / 10) * w, Math.sin(i * Math.PI / 10) * d));
  return [T(-w, -d), T(w, -d), T(w, d), T(-w, d)];
}
const boite = p => { let a = [1e9, 1e9, -1e9, -1e9]; for (const [x, y] of p) a = [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x), Math.max(a[3], y)]; return a; };
function croise(A, B) {                    // axes séparateurs, polygones convexes
  for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
    const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length], nx = y2 - y1, ny = x1 - x2; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const [x, y] of A) { const t = x * nx + y * ny; a0 = Math.min(a0, t); a1 = Math.max(a1, t); }
    for (const [x, y] of B) { const t = x * nx + y * ny; b0 = Math.min(b0, t); b1 = Math.max(b1, t); }
    if (a1 <= b0 || b1 <= a0) return false;
  }
  return true;
}
const dedans = (x, y, P) => P.every(([a, b], i) => { const [c, d] = P[(i + 1) % P.length]; return (c - a) * (y - b) - (d - b) * (x - a) >= -1e-6; });
const dansRect = (x, y, [a, b, c, d]) => x >= a && x <= c && y >= b && y <= d;
const OBST = [...PLAN.murs, ...PLAN.gaines].map(r => ({ r, z0: 0, z1: 9 }));
for (const o of PLAN.ouvertures) { if (o.bas) OBST.push({ r: o.r, z0: 0, z1: o.bas }); OBST.push({ r: o.r, z0: o.haut, z1: 9 }); if (o.type === 'coulissant') OBST.push({ r: o.r, z0: 0, z1: o.haut }); }
for (const r of PLAN.balcon.garde) OBST.push({ r, z0: 0, z1: PLAN.balcon.h });
const BATTANTS = PLAN.portes.map(p => { const P = [p.c.slice()]; for (let i = 0; i <= 6; i++) { const a = (p.a + p.s * 15 * i) * rad; P.push([p.c[0] + Math.cos(a) * p.w, p.c[1] + Math.sin(a) * p.w]); } return { nom: p.nom, P }; });
const hauteurs = (it, z0, z1) => it.z < z1 - .005 && it.z + it.h > z0 + .005;

function gene(it) {
  const o = CAT[it.type].o, P = empreinte(it, .006), out = [];
  if (it.z + it.h > cur().opt.H + .001) out.push('Plus haut que le plafond');
  if (o.plat) return out;
  if (OBST.some(b => hauteurs(it, b.z0, b.z1) && croise(P, rectPoly(b.r)))) out.push('Traverse un mur');
  for (const j of items()) {
    if (j.id === it.id || CAT[j.type].o.plat || !hauteurs(it, j.z, j.z + j.h)) continue;
    if (o.sous || CAT[j.type].o.sous) { if (/table|bureau|ilot|chaise|tabouret/.test(it.type) && /table|bureau|ilot|chaise|tabouret/.test(j.type)) continue; }
    if (croise(P, empreinte(j, .006))) { out.push('Chevauche : ' + j.nom); break; }
  }
  if (it.z < 2) for (const b of BATTANTS) if (croise(P, b.P)) { out.push('Gêne la ' + b.nom); break; }
  return out;
}
const portes = it => items().filter(j => j !== it && j.z > .05 && Math.abs(j.z - it.z - it.h) < .02 && dedans(j.x, j.y, empreinte(it)));
function hote(it) {
  const on = CAT[it.type].o.on; if (!on) return null;
  return items().filter(j => j !== it && on.includes(j.type) && dedans(it.x, it.y, empreinte(j))).sort((a, b) => b.z + b.h - a.z - a.h)[0] || null;
}

/* ---------- Scène ---------- */
const canvas = $('c'), scene = new THREE.Scene(), box = $('scene');
const rd = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
rd.outputEncoding = THREE.sRGBEncoding; rd.shadowMap.enabled = true; rd.shadowMap.type = THREE.PCFSoftShadowMap;
rd.setPixelRatio(Math.min(devicePixelRatio, 2));
scene.environment = new THREE.PMREMGenerator(rd).fromScene(new THREE.RoomEnvironment(), .04).texture;
const persp = new THREE.PerspectiveCamera(32, 1, .05, 120), ortho = new THREE.OrthographicCamera(-5, 5, 5, -5, .1, 60), marche = new THREE.PerspectiveCamera(68, 1, .04, 120);
let cam = persp, sale = true; const redessine = () => { sale = true; };
const co = new THREE.OrbitControls(persp, canvas), cp = new THREE.OrbitControls(ortho, canvas);
co.enableDamping = true; co.dampingFactor = .12; co.maxPolarAngle = 1.5; co.minDistance = 2; co.maxDistance = 40; co.screenSpacePanning = false;
cp.enableRotate = false; cp.screenSpacePanning = true; cp.enabled = false; cp.minZoom = .5; cp.maxZoom = 8;
cp.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }; cp.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };
for (const k of [co, cp]) k.addEventListener('change', redessine);

const hemi = new THREE.HemisphereLight('#ffffff', '#cfc6b8', .5), soleil = new THREE.DirectionalLight('#fff', 1.5);
soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048); soleil.shadow.bias = -.0004; soleil.shadow.normalBias = .02;
Object.assign(soleil.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 50 });
soleil.target.position.set(3.5, 0, -3.3); scene.add(hemi, soleil, soleil.target);
const lampes = [[2.2, 2], [6.6, 2.4], [2.2, 5.2], [5.8, 4.9]].map(([x, y]) => { const l = new THREE.PointLight('#ffdca8', 0, 7, 1.6); l.position.set(x, 2.2, -y); scene.add(l); return l; });

const toile = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; };
// Tapis de découpe gradué : un carreau = un mètre
{
  const W = 14.4, D = 10.6, k = 170, x0 = 3.1, y0 = 1.8;
  const t = toile(W * k, D * k, g => {
    g.fillStyle = '#1f6871'; g.fillRect(0, 0, W * k, D * k); g.strokeStyle = '#9fd0cf';
    const X = x => (x + x0) * k, Y = y => (D - y - y0) * k, ax = -2.7, bx = 10.9, ay = -1.4, by = 8.4, L = (a, b, c, d) => { g.beginPath(); g.moveTo(X(a), Y(b)); g.lineTo(X(c), Y(d)); g.stroke(); };
    for (let i = -5; i <= 21; i++) { const x = i / 2; g.globalAlpha = i % 2 ? .13 : .34; g.lineWidth = 2; L(x, ay, x, by); }
    for (let i = -2; i <= 16; i++) { const y = i / 2; g.globalAlpha = i % 2 ? .13 : .34; L(ax, y, bx, y); }
    g.globalAlpha = .85; g.lineWidth = 3; g.strokeRect(X(ax), Y(by), (bx - ax) * k, (by - ay) * k);
    for (let i = -26; i <= 108; i++) { const l = i % 10 ? (i % 5 ? .06 : .1) : .17; L(i / 10, ay, i / 10, ay + l); L(i / 10, by, i / 10, by - l); }
    for (let i = -13; i <= 83; i++) { const l = i % 10 ? (i % 5 ? .06 : .1) : .17; L(ax, i / 10, ax + l, i / 10); L(bx, i / 10, bx - l, i / 10); }
    g.fillStyle = '#c9e8e6'; g.font = `600 ${.2 * k}px Barlow, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i <= 10; i++) g.fillText(i ? i : '0 m', X(i), Y(ay + .3)); for (let i = 1; i <= 8; i++) g.fillText(i, X(ax + .3), Y(i));
    // nord
    g.save(); g.translate(X(8.6), Y(6.2)); g.rotate(PLAN.nord * rad); g.beginPath(); g.arc(0, 0, .42 * k, 0, 7); g.stroke(); g.beginPath(); g.moveTo(0, -.42 * k); g.lineTo(.16 * k, .3 * k); g.lineTo(0, .16 * k); g.lineTo(-.16 * k, .3 * k); g.fill(); g.fillText('N', 0, -.6 * k); g.restore();
  });
  const m = new THREE.Mesh(new THREE.BoxGeometry(W, .06, D), [0, 0, 1, 0, 0, 0].map(i => i ? new THREE.MeshStandardMaterial({ map: t, roughness: .95, envMapIntensity: .4 }) : mat('#134850')));
  m.position.set(W / 2 - x0, -.29, -(D / 2 - y0)); m.receiveShadow = true; m.name = 'tapis'; scene.add(m);
  var tapis = m;
}
const dehors = new THREE.Mesh(new THREE.CircleGeometry(90, 48), new THREE.MeshStandardMaterial({ color: '#5d7350', roughness: 1, envMapIntensity: .3 })); dehors.rotation.x = -Math.PI / 2; dehors.position.y = -3.2; dehors.visible = false; scene.add(dehors);

const bruit = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * a})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 90, 1); } };
const texBois = toile(1024, 1024, g => {   // 2 m × 2 m, lames de 20 cm ; la teinte vient du matériau
  for (let r = 0; r < 10; r++) { let x = -((r * 397) % 700); while (x < 1024) { const l = 620; const v = 224 + ((r * 31 + Math.round(x / 7) * 17) % 30); g.fillStyle = `rgb(${v},${v - 3},${v - 8})`; g.fillRect(x, r * 102.4, l, 102.4); g.fillStyle = '#0003'; g.fillRect(x, r * 102.4, 2, 102.4); x += l; } g.fillStyle = '#0003'; g.fillRect(0, r * 102.4, 1024, 2); }
  bruit(g, 1024, 1024, 5000, .06);
});
const texCarreau = toile(512, 512, g => { g.fillStyle = '#e4e6e4'; g.fillRect(0, 0, 512, 512); bruit(g, 512, 512, 900, .03); g.strokeStyle = '#a9aeac'; g.lineWidth = 5; g.strokeRect(0, 0, 512, 512); });
const texBeton = toile(512, 512, g => { g.fillStyle = '#d9d9d6'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '90,90,90' : '255,255,255'},.05)`; g.beginPath(); g.arc(Math.random() * 512, Math.random() * 512, 10 + Math.random() * 60, 0, 7); g.fill(); } });
for (const [t, s] of [[texBois, 2], [texCarreau, .45], [texBeton, 2.4]]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / s, 1 / s); }
const solSec = new THREE.MeshStandardMaterial({ roughness: .72, envMapIntensity: .5 }), solEau = new THREE.MeshStandardMaterial({ map: texCarreau, roughness: .45, envMapIntensity: .5 }), solBeton = new THREE.MeshStandardMaterial({ map: texBeton, color: '#c4c5c1', roughness: .95, envMapIntensity: .4 });
const murM = new THREE.MeshStandardMaterial({ roughness: .95, envMapIntensity: .16 }), poche = new THREE.MeshBasicMaterial({ color: '#131a1b' }), gaineM = new THREE.MeshBasicMaterial({ color: '#8f9a9a' });
const cadre = () => mat('#f0f1ef', .5), vitre = new THREE.MeshStandardMaterial({ color: '#cfe6ea', transparent: true, opacity: .2, roughness: .05, depthWrite: false, envMapIntensity: 1 });

const sols = new THREE.Group(), coque = new THREE.Group(), meublesG = new THREE.Group(), guides = new THREE.Group(); scene.add(sols, coque, meublesG, guides);
function plaque(x0, y0, x1, y1, m, y) { const s = new THREE.Shape([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(p => new THREE.Vector2(...p))); const o = new THREE.Mesh(new THREE.ShapeGeometry(s), m); o.rotation.x = -Math.PI / 2; o.position.y = y; o.receiveShadow = true; sols.add(o); return o; }
{
  const dalle = (x0, y0, x1, y1, h) => { const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h, y1 - y0), mat('#aeb3b1', .95)); o.position.set((x0 + x1) / 2, -h / 2 - .006, -(y0 + y1) / 2); o.castShadow = o.receiveShadow = true; sols.add(o); };
  dalle(-.37, -.19, 7.29, 6.9, .25); dalle(7.29, -.19, 9.09, 4.75, .25); dalle(...PLAN.balcon.dalle, .2);
  for (const p of PLAN.pieces) for (const r of p.r) plaque(...r, { sec: solSec, eau: solEau, beton: solBeton }[p.sol], p.sol === 'beton' ? -.004 : 0);
  plaque(3.27, 3.69, 4.17, 3.76, solSec, 0); plaque(4.78, 3.83, 4.86, 4.76, solEau, 0); plaque(5.11, 1.71, 6.02, 1.83, solEau, 0); plaque(4.13, 5, 4.21, 6.5, solSec, 0); plaque(7, 3.71, 8.04, 3.76, solSec, 0); plaque(8.70, 2.67, 9.09, 3.65, solSec, 0); plaque(-.37, .88, 0, 2.63, solBeton, 0);
}
// Débattement des portes au sol, comme sur le plan
for (const b of BATTANTS) { const pts = b.P.slice(1), c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new V3(x, .012, -y))); const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(c.getPoints(24)), new THREE.LineDashedMaterial({ color: '#4c5654', dashSize: .06, gapSize: .04 })); l.computeLineDistances(); sols.add(l); }

const vider = g => { for (const o of [...g.children]) { o.traverse(n => n.geometry && n.geometry.dispose()); g.remove(o); } };
const battants = [];
function bloc(g, x0, y0, x1, y1, z0, z1, m, haut) {
  if (z1 - z0 < .004) return; const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, z1 - z0, y1 - y0), haut ? [m, m, haut, m, m, m] : m);
  o.position.set((x0 + x1) / 2, (z0 + z1) / 2, -(y0 + y1) / 2); o.castShadow = o.receiveShadow = true; g.add(o); return o;
}
function monterCoque() {
  vider(coque); battants.length = 0;
  const H = cur().opt.H, dedansV = vue === 'visite', h = dedansV ? H + .12 : Math.min(vue === 'plan' ? 1.2 : pref.coupe, H);
  murM.color.set(cur().opt.mur);
  for (const r of PLAN.murs) bloc(coque, ...r, 0, h, murM, poche);
  for (const r of PLAN.gaines) bloc(coque, ...r, 0, h - .002, murM, gaineM);
  for (const o of PLAN.ouvertures) {
    const [x0, y0, x1, y1] = o.r;
    if (o.bas) bloc(coque, x0, y0, x1, y1, 0, Math.min(o.bas, h), murM, h <= o.bas ? poche : murM);
    if (h > o.haut) bloc(coque, x0, y0, x1, y1, o.haut, h, murM, poche);
    const t = Math.min(o.haut, h);
    if (o.type === 'fenetre' && t > o.bas + .02) {
      const x = o.x, e = .035, f = .055, n = o.vantaux, L = y1 - y0;
      bloc(coque, x - e, y0, x + e, y1, o.bas, Math.min(o.bas + f, t), cadre()); if (h > o.haut - .001) bloc(coque, x - e, y0, x + e, y1, o.haut - f, o.haut, cadre());
      for (let i = 0; i <= n; i++) { const y = y0 + L / n * i, k = i && i < n ? f : 0; bloc(coque, x - e, i ? y - f : y, x + e, i ? y + k : y + f, o.bas, t, cadre()); }
      const v = bloc(coque, x - .006, y0, x + .006, y1, o.bas, t, vitre); if (v) { v.castShadow = false; v.userData.verre = 1; }
    }
    if (o.type === 'coulissant') {
      const X = x1 - x0 > y1 - y0, m = X ? (x0 + x1) / 2 : (y0 + y1) / 2, c = mat('#eceeec', .6);
      if (X) { bloc(coque, x0, y0 + .034, m + .02, y0 + .056, .01, t, c); bloc(coque, m - .02, y0 + .004, x1, y0 + .026, .01, t, c); }
      else { bloc(coque, x0 + .034, y0, x0 + .056, m + .02, .01, t, c); bloc(coque, x0 + .004, m - .02, x0 + .026, y1, .01, t, c); }
    }
  }
  PLAN.portes.forEach((p, i) => {
    const g = new THREE.Group(), t = Math.min(2.03, h), f = new THREE.Mesh(new THREE.BoxGeometry(p.w, t - .01, .04), mat(i === 3 ? '#5b6a6d' : '#f0f0ed', .6)); f.position.set(p.w / 2, t / 2 + .005, 0); f.castShadow = f.receiveShadow = true; g.add(f);
    if (h > 1.06) for (const s of [-1, 1]) { const k = new THREE.Mesh(new THREE.BoxGeometry(.12, .018, .02), mat('#aeb4b8', .35, .7)); k.position.set(p.w - .1, 1.03, s * .045); g.add(k); }
    g.position.set(p.c[0], 0, -p.c[1]); g.userData.porte = i; g.rotation.y = (p.a + p.s * p.open) * rad; coque.add(g); battants.push(g);
  });
  const B = PLAN.balcon, gr = B.grille; bloc(coque, ...gr, 0, .012, mat('#59605f', .8));
  const alu = mat('#5d6869', .5, .4), barres = [];
  const [bx0, by0, bx1, by1] = B.dalle; for (let y = by0 + .04; y <= by1 - .03; y += .11) barres.push([bx0 + .04, y]); for (let x = bx0 + .15; x < bx1; x += .11) barres.push([x, by0 + .04], [x, by1 - .04]);
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(.014, B.h - .06, .014), alu, barres.length), M = new THREE.Matrix4(); barres.forEach(([x, y], i) => im.setMatrixAt(i, M.makeTranslation(x, (B.h - .06) / 2, -y))); im.castShadow = true; coque.add(im);
  for (const r of B.garde) bloc(coque, ...r, B.h - .05, B.h, alu);
  if (dedansV) { for (const r of [[-.37, -.19, 7.29, 6.9], [7.29, -.19, 9.09, 4.75]]) bloc(coque, ...r, H, H + .2, mat('#f7f7f4', 1, 0, { envMapIntensity: .16 })); }
  redessine();
}
function peindreSol() {
  const s = cur().opt.sol, c = SOLS.find(x => x[0] === s); solSec.map = s === 'beton' ? texBeton : s === 'gris' ? texCarreau : texBois; solSec.color.set(c[2]); solSec.needsUpdate = true; redessine();
}

/* ---------- Soleil ---------- */
function eclairer() {
  const n = +pref.saison, dec = 23.44 * Math.sin(rad * 360 / 365 * (284 + n)), hs = pref.heure - (n === 172 ? 2 : 1) + PLAN.lon / 15, H = (hs - 12) * 15 * rad, la = PLAN.lat * rad, de = dec * rad;
  const alt = Math.asin(Math.sin(la) * Math.sin(de) + Math.cos(la) * Math.cos(de) * Math.cos(H));
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(la) - Math.tan(de) * Math.cos(la)) + Math.PI + PLAN.nord * rad; // depuis le haut du plan, sens horaire
  const j = clamp((alt / rad + 3) / 14, 0, 1), chaud = clamp(alt / rad / 28, 0, 1), vis = vue === 'visite';
  soleil.position.set(3.5 + Math.sin(az) * Math.cos(alt) * 22, Math.max(Math.sin(alt), .02) * 22, -3.3 - Math.cos(az) * Math.cos(alt) * 22);
  soleil.color.set('#ff9d57').lerp(new THREE.Color('#fff4e3'), chaud); soleil.intensity = alt > 0 ? (vis ? 1.7 : .72) * clamp(alt / rad / 8, .15, 1) : 0;
  hemi.intensity = (vis ? .74 : .54) * (.25 + .75 * j); hemi.color.set('#8fa6d6').lerp(new THREE.Color('#ffffff'), j);
  for (const m of [...Object.values(matCache), murM, solSec, solEau, solBeton, tapis.material[2]]) m.envMapIntensity = (m.userData.e ??= m.envMapIntensity) * (.3 + .7 * j) * (vis ? .95 : .72);
  const nuit = 1 - clamp((alt / rad + 2) / 8, 0, 1); lampes.forEach(l => { l.intensity = nuit * (vis ? .8 : .6); });
  const ciel = new THREE.Color('#141f38').lerp(new THREE.Color('#a9cfe6'), j); if (alt > -.1 && alt < .2) ciel.lerp(new THREE.Color('#f0b48a'), .45 * (1 - Math.abs(alt - .05) / .15));
  scene.background = vis ? ciel : new THREE.Color('#17545c').multiplyScalar(.45 + .55 * j);
  tapis.visible = !vis; dehors.visible = vis; redessine();
}

/* ---------- Meubles ---------- */
const objets = new Map();
const jeter = o => { o.traverse(n => { if (n.geometry) n.geometry.dispose(); if (n.isReflector) n.dispose(); }); meublesG.remove(o); };
const reflets = new Set(); let enReflet = false;
function refleter(o) {                       // pose un vrai reflet devant chaque glace ; vue dans un autre miroir, elle reste une simple plaque claire
  if (!THREE.Reflector) return; const L = []; o.traverse(n => n.userData.glace && L.push(n));
  for (const n of L) {
    const t = tactile ? 768 : 1024, r = new THREE.Reflector(new THREE.PlaneGeometry(...n.userData.glace), { textureWidth: t, textureHeight: t, color: new THREE.Color().setRGB(.49, .5, .5) }), rendre = r.onBeforeRender, jeterR = r.dispose;
    r.position.copy(n.position); r.position.z += .004; reflets.add(r); r.dispose = () => { reflets.delete(r); jeterR(); };
    r.onBeforeRender = (a, b, c) => { if (enReflet || vue === 'plan') return; enReflet = true; for (const x of reflets) x.visible = false; try { rendre(a, b, c); } finally { for (const x of reflets) x.visible = true; enReflet = false; } };
    n.parent.add(r);
  }
}
function placer(it) {
  const k = [it.type, it.w, it.d, it.h, it.c].join(); let o = objets.get(it.id);
  if (!o || o.userData.k !== k) { if (o) { jeter(o); } o = construire(it); refleter(o); o.userData = { id: it.id, k }; objets.set(it.id, o); meublesG.add(o); }
  o.position.set(it.x, it.z, -it.y); o.rotation.y = it.r * rad;
}
function toutPlacer() { const ids = new Set(items().map(i => i.id)); for (const [id, o] of objets) if (!ids.has(id)) { jeter(o); objets.delete(id); } items().forEach(placer); redessine(); }

/* ---------- Sélection, cotes, poignées ---------- */
const ligneSel = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ depthTest: false, transparent: true })); ligneSel.renderOrder = 9;
const ligneCote = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#10201f', depthTest: false, transparent: true })); ligneCote.renderOrder = 8; ligneCote.frustumCulled = false; guides.add(ligneSel, ligneCote);
const ov = $('ov'), el = (c, h = '') => { const d = document.createElement('div'); d.className = c; d.innerHTML = h; ov.append(d); return d; };
const noms = PLAN.pieces.map(p => { const d = el('piece'); d.append(p.petit ? '' : p.nom, Object.assign(document.createElement('span'), { textContent: m2(p.aire) + ' m²' })); return { d, p: new V3(p.l[0], .02, -p.l[1]), petit: p.petit }; });
const cotes = [0, 1, 2, 3].map(() => ({ d: el('cote'), p: new V3(), on: false }));
const fl = '<svg viewBox="0 0 20 20"><path d="M3 10h14M6 6.5 2.8 10 6 13.5M14 6.5l3.2 3.5-3.2 3.5"/></svg>';
const POI = [['e', 1, 0], ['o', -1, 0], ['f', 0, 1], ['d', 0, -1], ['h', 0, 0], ['r', 1, 1]].map(([k, u, v]) => { const d = el('poignee' + (k === 'r' ? ' tourne' : ''), k === 'r' ? '<svg viewBox="0 0 20 20"><path d="M16 10a6 6 0 1 1-2-4.500M14.500 2v4h-4"/></svg>' : fl); d.title = k === 'r' ? 'Tourner' : 'Redimensionner'; d.onpointerdown = e => prendre(e, k, u, v); return { d, k, u, v, p: new V3() }; });
const axe = (it, u, v) => { const c = Math.cos(it.r * rad), s = Math.sin(it.r * rad); return [u * c + v * s, u * s - v * c]; }; // u : largeur, v : façade

let pbs = [];
function majSelection() {
  const it = sel && trouve(sel); ligneSel.visible = ligneCote.visible = !!it; $('fiche').hidden = !it; box.classList.toggle('ouvre', !!it); cotes.forEach(c => c.on = false);
  if (!it) { sel = null; pbs = []; majFiche(); redessine(); return; }
  pbs = gene(it); ligneSel.scale.set(it.w + .01, it.h + .01, it.d + .01); ligneSel.position.set(it.x, it.z + it.h / 2, -it.y); ligneSel.rotation.y = it.r * rad; ligneSel.material.color.set(pbs.length ? '#d4281c' : '#0a5a66');
  const b = boite(empreinte(it)), pts = [], cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, ob = PLAN.ouvertures.filter(o => o.type === 'fenetre' || o.r[2] > 9).map(o => o.r);
  for (const o of OBST) if (hauteurs(it, o.z0, o.z1)) ob.push(o.r);
  for (const j of items()) if (j !== it && !CAT[j.type].o.plat && hauteurs(it, j.z, j.z + j.h)) ob.push(boite(empreinte(j)));
  const dirs = [[b[2], 1e9, 0, 1], [b[0], -1e9, 0, -1], [b[3], 1e9, 1, 1], [b[1], -1e9, 1, -1]];
  dirs.forEach(([bord, , a, s], i) => {
    const t = a ? cx : cy; let m = 1e9; for (const r of ob) { if (r[1 - a] > t || r[3 - a] < t) continue; const q = s > 0 ? r[a] - bord : bord - r[a + 2]; if (q > -.02 && q < m) m = q; }
    if (m > .015 && m < 12) { const q = bord + s * m, y = it.z + .03, P = a ? [new V3(t, y, -bord), new V3(t, y, -q)] : [new V3(bord, y, -t), new V3(q, y, -t)]; pts.push(...P); const c = cotes[i]; c.on = true; c.p.lerpVectors(P[0], P[1], .5); c.a = P[0]; c.d.textContent = m < .995 ? Math.round(m * 100) + ' cm' : m2(m) + ' m'; }
  });
  ligneCote.geometry.dispose(); ligneCote.geometry = new THREE.BufferGeometry().setFromPoints(pts); majFiche(); redessine();
}
const tmp = new V3(); let W = 1, Ht = 1;
const ecran = p => { tmp.copy(p).project(cam); return [(tmp.x + 1) / 2 * W, (1 - tmp.y) / 2 * Ht, tmp.z < 1 && tmp.z > -1]; };
function majOverlay() {
  const put = (d, p, on) => { let v = on; if (v) { const [x, y, ok] = ecran(p); v = ok; if (ok) d.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)` + (d.classList.contains('poignee') ? '' : ' translate(-50%,-50%)'); } d.hidden = !v; };
  for (const n of noms) put(n.d, n.p, pref.noms && vue !== 'visite' && !(W < 700 && (n.petit || sel)) && !(sel && glisse));
  for (const c of cotes) {
    put(c.d, c.p, c.on); if (!c.on || c.d.hidden) continue; const o = trouve(sel), m = ecran(c.p), a = ecran(c.a), b = ecran(tmp2.set(o.x, c.a.y, -o.y)), l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, d = Math.hypot(m[0] - a[0], m[1] - a[1]);
    const g = Math.max(0, 34 - l);            // la poignée est à 34 px du centre au moins : l'étiquette passe derrière elle
    if (d < g + 44) c.d.style.transform = `translate(${(a[0] + (a[0] - b[0]) / l * (g + 44)).toFixed(1)}px,${(a[1] + (a[1] - b[1]) / l * (g + 30)).toFixed(1)}px) translate(-50%,-50%)`;
  }
  const it = sel && trouve(sel), on = it && !it.lock;
  for (const q of POI) {
    if (!on || (q.k === 'h' && vue === 'plan') || (q.v === -1 && CAT[it.type].o.rond) || (q.u === -1 && CAT[it.type].o.rond)) { q.d.hidden = true; continue; }
    const m = vue === 'visite' ? .08 : 0, k = q.k === 'r' ? 1 : 0, [ax, ay] = axe(it, q.u * (it.w / 2 + m + k * .12), q.v * (it.d / 2 + m + k * .12));
    q.p.set(it.x + ax, q.k === 'h' ? it.z + it.h : it.z + (vue === 'plan' ? it.h : Math.min(it.h, .02)), -(it.y + ay)); 
    const a = ecran(q.p), c = ecran(tmp2.set(it.x, q.k === 'h' ? it.z : q.p.y, -it.y)); q.d.hidden = !(a[2] && c[2]); if (q.d.hidden) continue;
    const X = a[0] - c[0], Y = a[1] - c[1], l = Math.hypot(X, Y) || 1, e = q.k === 'h' ? 1 + 34 / l : Math.max(1, (q.k === 'r' ? 54 : 34) / l); // petites pièces : laisser de quoi saisir le meuble
    q.d.style.transform = `translate(${(c[0] + X * e).toFixed(1)}px,${(c[1] + Y * e).toFixed(1)}px)`; if (q.k !== 'r') q.d.firstChild.style.transform = `rotate(${Math.atan2(Y, X)}rad)`;
  }
}
const tmp2 = new V3();

/* ---------- Historique et enregistrement ---------- */
let passe = [], futur = [], dernier = '';
const photoEtat = () => JSON.stringify({ items: items(), opt: cur().opt });
function repartir() { passe = []; futur = []; dernier = photoEtat(); majBoutons(); }
function valider() { const n = photoEtat(); if (n === dernier) return; passe.push(dernier); if (passe.length > 80) passe.shift(); futur = []; dernier = n; enregistrer(); majListe(); majBoutons(); }
function voyage(de, vers) { if (!de.length) return; vers.push(dernier); dernier = de.pop(); Object.assign(cur(), JSON.parse(dernier)); enregistrer(); toutRafraichir(); }
function majBoutons() { $('undo').disabled = !passe.length; $('redo').disabled = !futur.length; }
$('undo').onclick = () => voyage(passe, futur); $('redo').onclick = () => voyage(futur, passe);

let col = null, minuteur = 0, enCours = Promise.resolve();
const local = () => store.set('t2-amenagements', S);
const etatSync = t => { $('sync').textContent = t; };
function enregistrer() { cur().t = Date.now(); local(); aPousser.add(S.cur); clearTimeout(minuteur); minuteur = setTimeout(pousser, 900); }
const aPousser = new Set();
function pousser() {
  if (!col) return; const ids = [...aPousser]; aPousser.clear();
  for (const id of ids) enCours = enCours.then(async () => {
    const v = S.v.find(x => x.id === id); if (!v) return;
    try { await col.doc(id).set({ nom: v.nom, t: v.t, items: JSON.parse(JSON.stringify(v.items)), opt: { ...v.opt } }); v.sync = true; local(); etatSync('Enregistré. Vous le retrouvez sur vos autres appareils.'); }
    catch { etatSync('Enregistré dans ce navigateur seulement.'); }
  });
}
async function brancher() {
  let c = null; try { c = window.claude?.use ? (await claude.use('db'))?.collection('amenagements') : await collectionServeur(); } catch {} if (!c) return;
  c.onSnapshot(s => {
    if (s.metadata.fromCache || s.metadata.hasPendingWrites || glisse) return; const vus = new Set(); let change = false;
    for (const d of s.docs) { vus.add(d.id); const r = propre({ ...d.data(), id: d.id, sync: true }); if (!r || supprimes.has(d.id)) continue; const i = S.v.findIndex(v => v.id === d.id); if (i < 0) { S.v.push(r); change = true; } else if (r.t > S.v[i].t) { S.v[i] = r; change = true; } else if (r.t < S.v[i].t) aPousser.add(d.id); S.v.find(v => v.id === d.id).sync = true; }
    const avant = S.v.length; S.v = S.v.filter(v => vus.has(v.id) || (!v.sync && (v.t || !vus.size))); if (S.v.length !== avant) change = true;
    if (!S.v.length) S.v = [version('Version 1', duPlan())];
    if (!S.v.some(v => v.id === S.cur)) S.cur = S.v.slice().sort((a, b) => b.t - a.t)[0].id;
    for (const v of S.v) if (!v.sync && v.t) aPousser.add(v.id);
    const premier = !col; col = c; if (premier) etatSync('Enregistré. Vous le retrouvez sur vos autres appareils.');
    if (change) { local(); if (photoEtat() !== dernier) { repartir(); toutRafraichir(); } else majVersions(); } if (aPousser.size) pousser();
  }, () => { col = null; etatSync('Enregistré dans ce navigateur seulement.'); });
}
const supprimes = new Set();

/* ---------- Vues ---------- */
const AIDE = {
  maquette: 'Glissez un meuble pour le déplacer. Glissez le fond pour tourner autour, molette ou pincement pour zoomer.',
  plan: 'Vue de dessus à l\'échelle. Glissez un meuble pour le déplacer, le fond pour décaler la vue.',
  visite: 'Glissez pour regarder, cliquez au sol pour avancer. Au clavier : flèches ou ZQSD. Cliquez une porte pour l\'ouvrir.'
};
let cible = null, glisse = null;
const AIDE_T = {
  maquette: 'Touchez un meuble, puis glissez-le. Un doigt sur le fond pour tourner, deux pour zoomer.',
  plan: 'Touchez un meuble, puis glissez-le. Pincez pour zoomer.',
  visite: 'Glissez pour regarder, touchez le sol pour avancer ou une porte pour l\'ouvrir.'
};
const oeil = { x: 4.3, y: 3.35, a: 0, p: -.12 };
function regarder([x, y], [vx, vy]) { oeil.x = x; oeil.y = y; oeil.a = Math.atan2(vy - y, vx - x); oeil.p = -.14; cible = null; redessine(); }
function cadrer() {
  const as = W / Ht, serre = W < 860;
  const f = Math.tan(persp.fov * rad / 2), dist = Math.max(9.4 / 2 / f, 13.6 / 2 / (f * as)) * (serre ? 1.0 : 1.06), el2 = 58 * rad;
  co.target.set(3.5, 0, -3.1); persp.position.set(3.5 - Math.sin(.16) * Math.cos(el2) * dist, Math.sin(el2) * dist, -3.1 + Math.cos(.16) * Math.cos(el2) * dist); co.update();
  cp.target.set(3.5, 0, -3.3); ortho.position.set(3.5, 20, -3.3); ortho.zoom = 1; ortho.up.set(0, 0, -1); tailleOrtho(); cp.update();
}
function tailleOrtho() { const as = W / Ht, h = Math.max(9.2, 12.8 / as) / 2; Object.assign(ortho, { left: -h * as, right: h * as, top: h, bottom: -h }); ortho.updateProjectionMatrix(); }
function changerVue(v) {
  vue = v; cam = { maquette: persp, plan: ortho, visite: marche }[v]; co.enabled = v === 'maquette'; cp.enabled = v === 'plan';
  document.querySelectorAll('[data-vue]').forEach(b => b.setAttribute('aria-pressed', b.dataset.vue === v)); $('aide').textContent = (tactile ? AIDE_T : AIDE)[v]; $('aide').hidden = false; $('aller').hidden = v !== 'visite'; $('lcoupe').hidden = v !== 'maquette';
  monterCoque(); eclairer(); majSelection();
}
document.querySelectorAll('[data-vue]').forEach(b => b.onclick = () => changerVue(b.dataset.vue));
for (const v of PLAN.vues) { const b = document.createElement('button'); b.type = 'button'; b.textContent = v.nom; b.onclick = () => regarder(v.p, v.v); $('aller').append(b); }
regarder(PLAN.vues[0].p, PLAN.vues[0].v);
const mesurer = () => { const a = W; W = canvas.clientWidth || 1; Ht = canvas.clientHeight || 1; const part = Ht / (box.clientHeight || Ht); persp.fov = 2 * Math.atan(Math.tan(16 * rad) * part) / rad; marche.fov = 2 * Math.atan(Math.tan(34 * rad) * part) / rad; rd.setSize(W, Ht, false); for (const c of [persp, marche]) { c.aspect = W / Ht; c.updateProjectionMatrix(); } tailleOrtho(); if (a === 1 && W > 1) cadrer(); redessine(); };
const obs = new ResizeObserver(mesurer); obs.observe(box); obs.observe(canvas); mesurer();

/* ---------- Pointeur ---------- */
const ray = new THREE.Raycaster(), pt = new THREE.Vector2(), plan = new THREE.Plane(), hit = new V3();
const viser = e => { const r = canvas.getBoundingClientRect(); pt.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(pt, cam); };
const sol = (e, y) => { viser(e); plan.set(new V3(0, 1, 0), -y); return ray.ray.intersectPlane(plan, hit) ? [hit.x, -hit.z, hit.clone()] : null; };
function toucher(e) {
  viser(e); const L = vue === 'visite' ? [meublesG, coque, sols] : [meublesG, ...battants];
  for (const h of ray.intersectObjects(L, true)) { if (h.object.userData.verre) continue; let o = h.object; while (o && o.userData.id === undefined && o.userData.porte === undefined) o = o.parent; return { id: o?.userData.id, porte: o?.userData.porte, p: h.point, n: h.face?.normal.y }; }
  return null;
}
function aimanter(it) {
  if (!pref.aimant) return; const b = boite(empreinte(it)), S0 = .07; let dx = S0, dy = S0, bx = 0, by = 0;
  const R = OBST.filter(o => hauteurs(it, o.z0, o.z1)).map(o => o.r); for (const j of items()) if (j !== it && !glisse?.suite?.some(s => s.j === j) && !CAT[j.type].o.plat && !CAT[j.type].o.sous && !CAT[it.type].o.sous && hauteurs(it, j.z, j.z + j.h)) R.push(boite(empreinte(j)));
  for (const r of R) {
    if (r[1] < b[3] - .01 && r[3] > b[1] + .01) for (const q of [r[2] - b[0], r[0] - b[2]]) if (Math.abs(q) < dx) { dx = Math.abs(q); bx = q; }
    if (r[0] < b[2] - .01 && r[2] > b[0] + .01) for (const q of [r[3] - b[1], r[1] - b[3]]) if (Math.abs(q) < dy) { dy = Math.abs(q); by = q; }
  }
  it.x = r3(it.x + bx); it.y = r3(it.y + by);
}
function commencer(it, e, y) {
  const p = sol(e, y); if (!p) return; glisse = { k: 'm', it, y, p0: p, x0: it.x, y0: it.y, bouge: false, suite: portes(it).map(j => ({ j, dx: j.x - it.x, dy: j.y - it.y })), surHote: !!hote(it) };
}
function bouger(it, x, y) {
  it.x = clamp(x, -2.6, 9.6); it.y = clamp(y, -.6, 7.3);
  if (CAT[it.type].o.on) { const h = hote(it); if (h) { it.z = r3(h.z + h.h); glisse.surHote = true; } else if (glisse.surHote) { it.z = CAT[it.type].o.z || 0; glisse.surHote = false; } }
  aimanter(it); for (const s of glisse.suite) { s.j.x = r3(it.x + s.dx); s.j.y = r3(it.y + s.dy); placer(s.j); } placer(it); majSelection();
}
function prendre(e, k, u, v) {
  e.preventDefault(); e.stopPropagation(); const it = trouve(sel); if (!it) return; const g = glisse = { k, it, u, v, w: it.w, d: it.d, h: it.h, r: it.r, x: it.x, y: it.y, suite: portes(it), bouge: true };
  if (k === 'h') { const n = new V3().subVectors(cam.position, new V3(it.x, 0, -it.y)).setY(0).normalize(); g.pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, new V3(it.x, 0, -it.y)); viser(e); g.off = ray.ray.intersectPlane(g.pl, hit) ? hit.y - it.h : 0; }
  else { g.y0 = vue === 'plan' ? 0 : it.z; const p = sol(e, g.y0); if (!p) { glisse = null; return; } const [ax, ay] = axe(it, u, v); g.a = [ax, ay]; g.off = (p[0] - it.x) * ax + (p[1] - it.y) * ay - (u ? it.w : it.d) / 2; g.ang = Math.atan2(p[1] - it.y, p[0] - it.x) / rad - it.r; }
}
function etirer(e) {
  const g = glisse, it = g.it, o = CAT[it.type].o;
  if (g.k === 'h') { viser(e); if (ray.ray.intersectPlane(g.pl, hit)) dimension(it, 'h', Math.round((hit.y - g.off) * 100) / 100); }
  else {
    const p = sol(e, g.y0); if (!p) return;
    if (g.k === 'r') tourner(it, Math.round((Math.atan2(p[1] - it.y, p[0] - it.x) / rad - g.ang) / (e.shiftKey ? 1 : 5)) * (e.shiftKey ? 1 : 5));
    else {
      const c = g.u ? 'w' : 'd', t = (p[0] - g.x) * g.a[0] + (p[1] - g.y) * g.a[1] - g.off, n = clamp(Math.round((t + g[c] / 2) * 100) / 100, .05, 4.5);
      if (o.rond) { dimension(it, c, n); } else { it[c] = n; it.x = r3(g.x + g.a[0] * (n - g[c]) / 2); it.y = r3(g.y + g.a[1] * (n - g[c]) / 2); }
    }
  }
  placer(it); majSelection();
}
function dimension(it, c, v) {
  const suite = portes(it); v = clamp(v, c === 'h' ? .01 : .05, c === 'h' ? 3 : 4.5); it[c] = r3(v); if (CAT[it.type].o.rond && c !== 'h') it.w = it.d = r3(v); if (c === 'h') for (const j of suite) { j.z = r3(it.z + it.h); placer(j); }
}
function tourner(it, r) {
  r = ((Math.round(r) % 360) + 540) % 360 - 180; if (r === -180) r = 180; const a = (r - it.r) * rad, c = Math.cos(a), s = Math.sin(a);
  for (const j of portes(it)) { const x = j.x - it.x, y = j.y - it.y; j.x = r3(it.x + x * c - y * s); j.y = r3(it.y + x * s + y * c); j.r = ((j.r + r - it.r + 540) % 360) - 180; placer(j); } it.r = r;
}
let appui = null, doigts = 0;
box.addEventListener('pointerdown', e => {
  if (e.target !== canvas) return; $('versions').open = false; canvas.classList.add('souris'); if (W < 860) $('aide').hidden = true; doigts++; if (doigts > 1) { appui = null; if (glisse) { glisse = null; valider(); } return; } if (e.button) return;
  const t = toucher(e), it = t?.id && trouve(t.id); appui = { x: e.clientX, y: e.clientY, t, a: oeil.a, p: oeil.p, bouge: false };
  if (it && !it.lock && (e.pointerType === 'mouse' || sel === it.id)) { e.stopPropagation(); canvas.focus({ preventScroll: true }); select(it.id); commencer(it, e, vue === 'plan' ? 0 : t.p.y); }
}, true);
addEventListener('pointermove', e => {
  if (glisse) { if (glisse.k !== 'm') return etirer(e); if (!glisse.bouge && appui && Math.hypot(e.clientX - appui.x, e.clientY - appui.y) < 4) return; glisse.bouge = true; if (appui) appui.bouge = true; const p = sol(e, glisse.y); if (p && Math.abs(p[0]) < 40) bouger(glisse.it, r3(glisse.x0 + p[0] - glisse.p0[0]), r3(glisse.y0 + p[1] - glisse.p0[1])); return; }
  if (!appui) { if (e.target === canvas && e.pointerType === 'mouse' && !e.buttons) { const t = toucher(e); canvas.style.cursor = t?.id ? (trouve(t.id)?.lock ? 'pointer' : 'move') : t?.porte !== undefined ? 'pointer' : 'grab'; } return; }
  const dx = e.clientX - appui.x, dy = e.clientY - appui.y; if (Math.hypot(dx, dy) > (e.pointerType === 'touch' ? 12 : 5)) appui.bouge = true;
  if (vue === 'visite' && appui.bouge) { oeil.a = appui.a + dx * .0045; oeil.p = clamp(appui.p + dy * .0045, -1.3, 1.3); redessine(); }
});
const lacher = e => {
  doigts = Math.max(0, doigts - 1); if (glisse) { const g = glisse; glisse = null; if (g.nouveau && !g.pose) { retirer(g.it.id); } else valider(); majSelection(); coter(); appui = null; return; }
  if (!appui) return; const a = appui; appui = null; if (a.bouge || e.type === 'pointercancel') return;
  if (a.t?.id) select(a.t.id); else if (a.t?.porte !== undefined) ouvrir(a.t.porte); else if (vue === 'visite' && a.t && a.t.p.y < .1) cible = [a.t.p.x, -a.t.p.z]; else select(null);
};
addEventListener('pointerup', lacher); addEventListener('pointercancel', lacher);
let anims = []; function ouvrir(i) { const p = PLAN.portes[i]; p.open = p.open > 45 ? 0 : 90; anims = anims.filter(a => a !== i); anims.push(i); redessine(); }
function select(id) { if (sel === id) return; sel = id; if (id) $('panneau').classList.remove('ouvert'); majSelection(); majListe(); coter(); }
// La fiche se place du côté opposé au meuble
function coter() { const it = sel && trouve(sel); if (!it) return; cam.updateMatrixWorld(); const [x] = ecran(tmp2.set(it.x, it.z, -it.y)); $('fiche').classList.toggle('gauche', x > W - 420); }

/* ---------- Clavier ---------- */
const touches = new Set();
addEventListener('keydown', e => {
  if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox') return; const m = e.ctrlKey || e.metaKey;
  if (m && e.key.toLowerCase() === 'z') { e.preventDefault(); (e.shiftKey ? $('redo') : $('undo')).click(); return; } if (m && e.key.toLowerCase() === 'y') { e.preventDefault(); $('redo').click(); return; }
  const it = sel && trouve(sel); if (m && e.key.toLowerCase() === 'd' && it) { e.preventDefault(); $('fdup').click(); return; } if (m) return;
  if (e.key === 'Escape') { select(null); $('versions').open = false; return; }
  if (it && !it.lock && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); $('fdel').click(); return; }
  if (it && !it.lock && e.key.toLowerCase() === 'r') { tourner(it, it.r + (e.shiftKey ? -15 : 90)); fini(it); return; }
  if (e.target !== canvas && e.target !== document.body) return;
  if (vue === 'visite' && /^(Key[WASD]|Arrow)/.test(e.code)) { e.preventDefault(); touches.add(e.code); cible = null; redessine(); return; }
  const f = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (f && it && !it.lock) { e.preventDefault(); const p = e.shiftKey ? .1 : .01; for (const j of [...portes(it), it]) { j.x = r3(j.x + f[0] * p); j.y = r3(j.y + f[1] * p); placer(j); } fini(it); }
});
addEventListener('keydown', e => { if (e.key === 'Tab') canvas.classList.remove('souris'); });
addEventListener('keyup', e => touches.delete(e.code)); addEventListener('blur', () => touches.clear());
const fini = it => { placer(it); majSelection(); valider(); };

/* ---------- Marche ---------- */
const bute = (x, y) => { const q = .18; return OBST.some(o => o.z0 < 1.7 && o.z1 > .15 && x > o.r[0] - q && x < o.r[2] + q && y > o.r[1] - q && y < o.r[3] + q) || items().some(i => i.z < 1.6 && i.z + i.h > .3 && !CAT[i.type].o.plat && dansRect(x, y, boite(empreinte(i, -.1)))); };
function avancer(dt) {
  let vx = 0, vy = 0; const t = (...k) => k.some(c => touches.has(c)), f = t('KeyW', 'ArrowUp') - t('KeyS', 'ArrowDown'), l = t('KeyD') - t('KeyA'), rot = t('ArrowLeft') - t('ArrowRight');
  if (rot) oeil.a += rot * dt * 1.7; if (f || l) { vx = Math.cos(oeil.a) * f + Math.sin(oeil.a) * l; vy = Math.sin(oeil.a) * f - Math.cos(oeil.a) * l; }
  else if (cible) { const dx = cible[0] - oeil.x, dy = cible[1] - oeil.y, d = Math.hypot(dx, dy); if (d < .06) cible = null; else { vx = dx / d; vy = dy / d; } }
  if (!vx && !vy) return !!rot; const v = Math.min(dt, .05) * 1.9, coince = bute(oeil.x, oeil.y); let ok = false;
  if (coince || !bute(oeil.x + vx * v, oeil.y)) { oeil.x += vx * v; ok = Math.abs(vx) > .1; } if (coince || !bute(oeil.x, oeil.y + vy * v)) { oeil.y += vy * v; ok = ok || Math.abs(vy) > .1; } if (!ok) cible = null; return true;
}
let avant = 0;
function boucle(t) {
  requestAnimationFrame(boucle); const dt = Math.min((t - avant) / 1000, .1); avant = t;
  if (vue === 'maquette') co.update(); else if (vue === 'plan') cp.update(); else if (avancer(dt)) sale = true;
  if (anims.length) { sale = true; anims = anims.filter(i => { const p = PLAN.portes[i], g = battants[i], c = (p.a + p.s * p.open) * rad, d = c - g.rotation.y; g.rotation.y += d * Math.min(1, dt * 7); return Math.abs(d) > .005; }); }
  if (!sale) return; sale = false;
  if (vue === 'visite') { marche.position.set(oeil.x, 1.6, -oeil.y); marche.lookAt(oeil.x + Math.cos(oeil.a) * Math.cos(oeil.p), 1.6 + Math.sin(oeil.p), -(oeil.y + Math.sin(oeil.a) * Math.cos(oeil.p))); }
  cam.updateMatrixWorld(); rd.render(scene, cam); majOverlay();
}

/* ---------- Ajouter ---------- */
const dansAppart = (x, y) => PLAN.pieces.some(p => p.sol !== 'beton' && p.r.some(r => dansRect(x, y, r)));
function ajouter(type) {
  const it = nouvelItem(type, 2.3, 2.5), o = CAT[type].o; let c = vue === 'visite' ? [oeil.x + Math.cos(oeil.a) * 1.8, oeil.y + Math.sin(oeil.a) * 1.8] : vue === 'plan' ? [cp.target.x, -cp.target.z] : [co.target.x, -co.target.z];
  const h = o.on && o.on.slice(0, 4).map(t => items().find(j => j.type === t && !portes(j).length)).find(Boolean); items().push(it);
  if (h) Object.assign(it, { x: h.x, y: h.y, z: r3(h.z + h.h), r: h.r });
  else { let ok = false; for (let R = 0; R < 7 && !ok; R += .2) for (let a = 0; a < 16 && !ok; a++) { it.x = r3(c[0] + Math.cos(a * .3927) * R); it.y = r3(c[1] + Math.sin(a * .3927) * R); if (dansAppart(it.x, it.y) && !gene(it).length) ok = true; } if (!ok) { it.x = 2.3; it.y = 2.5; } }
  placer(it); sel = null; select(it.id); valider(); return it;
}
function retirer(id) { cur().items = items().filter(i => i.id !== id); if (sel === id) sel = null; toutPlacer(); majSelection(); }

const RAYONS = [...new Set(Object.values(CAT).map(t => t.rayon))], sansAccent = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const cm = v => Math.round(v * 100);
for (const r of RAYONS) {
  const s = document.createElement('div'); s.className = 'rayon'; s.append(Object.assign(document.createElement('h2'), { textContent: r })); const g = document.createElement('div'); g.className = 'tuiles'; s.append(g);
  for (const t of Object.values(CAT).filter(t => t.rayon === r)) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'tuile'; b.dataset.t = t.id; b.dataset.q = sansAccent(t.nom + ' ' + r + ' ' + (t.o.mots || '')); const c = document.createElement('canvas'); c.width = 240; c.height = 170;
    b.append(c, t.nom, Object.assign(document.createElement('small'), { textContent: `${cm(t.w)} × ${cm(t.d)} × ${cm(t.h)} cm` })); g.append(b);
    let tire = false;
    b.onclick = () => { if (tire) { tire = false; return; } ajouter(t.id); };
    b.onpointerdown = e => {               // à la souris : tirer la vignette jusque dans l'appartement
      if (e.pointerType !== 'mouse' || e.button) return; const x = e.clientX, y = e.clientY; tire = false;
      const mv = m => { if (glisse || Math.hypot(m.clientX - x, m.clientY - y) < 6) return; const R = canvas.getBoundingClientRect(); if (m.clientX < R.left || m.clientX > R.right || m.clientY < R.top) return; const p = sol(m, 0); if (!p) return; tire = true; const it = nouvelItem(t.id, r3(p[0]), r3(p[1])); items().push(it); placer(it); glisse = { k: 'm', it, y: 0, p0: p, x0: it.x, y0: it.y, bouge: true, suite: [], nouveau: true, pose: true, surHote: false }; sel = null; select(it.id); };
      const up = u => { removeEventListener('pointermove', mv, true); removeEventListener('pointerup', up, true); if (glisse?.nouveau) { const R = canvas.getBoundingClientRect(); glisse.pose = u.clientX >= R.left && u.clientX <= R.right; } setTimeout(() => { tire = false; }, 0); };
      addEventListener('pointermove', mv, true); addEventListener('pointerup', up, true);
    };
  }
  $('rayons').append(s);
}
const rien = Object.assign(document.createElement('p'), { className: 'note', textContent: 'Aucun modèle à ce nom. Utilisez « Volume sur mesure » et renommez-le.', hidden: true }); $('rayons').append(rien);
$('q').oninput = () => { const q = sansAccent($('q').value.trim()); let n = 0; document.querySelectorAll('.rayon').forEach(s => { let k = 0; s.querySelectorAll('.tuile').forEach(b => { b.hidden = !b.dataset.q.includes(q); if (!b.hidden) k++; }); s.hidden = !k; n += k; }); rien.hidden = n > 0; };
function vignettes() {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(240, 170, false); r.outputEncoding = THREE.sRGBEncoding; const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 240 / 170, .1, 50), l = new THREE.DirectionalLight('#fff', .8); l.position.set(3, 5, 4); s.add(new THREE.HemisphereLight('#fff', '#9fb0b0', .55), l);
  const L = [...document.querySelectorAll('.tuile')]; let i = 0;
  (function suite() {
    const fin = performance.now() + 30; while (i < L.length && performance.now() < fin) { const b = L[i++], t = CAT[b.dataset.t], o = construire(t2item(t)); s.add(o); const R = Math.hypot(t.w, t.d, t.h) / 2, d = R / Math.sin(12 * rad) * 1.02, y = t.h / 2; c.position.set(.62 * d, y + .46 * d, .64 * d); c.lookAt(0, y, 0); r.render(s, c); b.querySelector('canvas').getContext('2d').drawImage(r.domElement, 0, 0); s.remove(o); o.traverse(n => n.geometry && n.geometry.dispose()); }
    if (i < L.length) requestAnimationFrame(suite); else { r.dispose(); r.forceContextLoss(); eclairer(); }
  })();
}
const t2item = t => ({ type: t.id, w: t.w, d: t.d, h: t.h, c: t.c });

/* ---------- Fiche ---------- */
const DIM = [['w', 'Largeur', 5, 320], ['d', 'Profondeur', 2, 260], ['h', 'Hauteur', 1, 260], ['z', 'Hauteur du sol', 0, 220]].map(([k, nom, a, b]) => {
  const d = document.createElement('label'); d.className = 'dim'; d.innerHTML = `<span>${nom} (cm)</span><input type="number" id="f${k}" min="${a}" max="${b}" step="1" inputmode="numeric"><input type="range" id="g${k}" min="${a}" max="${b}" step="1" aria-label="${nom}">`; $('dims').append(d);
  const n = $('f' + k), g = $('g' + k), ap = v => { const it = trouve(sel); if (!it || !Number.isFinite(v)) return; if (k === 'z') { const s = portes(it); it.z = r3(clamp(v, 0, 300) / 100); s.forEach(j => { j.z = r3(it.z + it.h); placer(j); }); } else dimension(it, k, v / 100); placer(it); majSelection(); };
  g.oninput = () => ap(+g.value); g.onchange = valider; n.oninput = () => { if (n.value !== '' && +n.value >= a) ap(+n.value); }; n.onchange = () => { majFiche(true); valider(); }; return { k, d, n, g };
});
COUL.forEach(c => { const b = document.createElement('button'); b.type = 'button'; b.style.setProperty('--c', c); b.dataset.c = c; b.setAttribute('aria-label', 'Couleur ' + c); b.onclick = () => { const it = trouve(sel); it.c = c; fini(it); }; $('fcoul').append(b); });
function majFiche(force) {
  const it = sel && trouve(sel); if (!it) return; const o = CAT[it.type].o, A = document.activeElement, set = (e, v) => { if (force || e !== A) e.value = v; };
  set($('fnom'), it.nom); set($('frot'), Math.round(it.r)); for (const { k, d, n, g } of DIM) { set(n, Math.round(it[k] * 1000) / 10); g.value = it[k] * 100; n.disabled = g.disabled = !!it.lock; if (k === 'd') d.hidden = !!o.rond; if (k === 'w') d.firstChild.textContent = o.rond ? 'Diamètre (cm)' : 'Largeur (cm)'; }
  $('etat').textContent = it.lock ? 'Verrouillé à son emplacement du plan.' : pbs.length ? pbs.join('. ') + '.' : 'Ne gêne rien.'; $('etat').className = pbs.length && !it.lock ? 'mal' : '';
  $('fcoul').hidden = !!o.sansCouleur; $('fcoul').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === it.c)); $('flock').textContent = it.lock ? 'Déverrouiller' : 'Verrouiller'; for (const i of ['rg', 'rd', 'frot', 'fstd', 'fdel']) $(i).disabled = !!it.lock; for (const i of ['rg', 'rd', 'fstd', 'fdel']) $(i).style.opacity = it.lock ? .4 : '';
}
$('fiche').onsubmit = e => e.preventDefault(); $('ffermer').onclick = () => select(null);
$('fnom').onchange = () => { const it = trouve(sel); if (it) { it.nom = $('fnom').value.trim() || CAT[it.type].nom; majFiche(true); valider(); } };
$('rg').onclick = () => { const it = trouve(sel); tourner(it, it.r + 90); fini(it); }; $('rd').onclick = () => { const it = trouve(sel); tourner(it, it.r - 90); fini(it); };
$('frot').onchange = () => { const it = trouve(sel); if (it && $('frot').value !== '') { tourner(it, +$('frot').value); fini(it); } };
$('fdup').onclick = () => { const a = trouve(sel), n = { ...a, id: uid(), lock: 0 }; items().push(n); const [ux, uy] = axe(a, 1, 0); for (const [x, y] of [[ux * (a.w + .01), uy * (a.w + .01)], [-ux * (a.w + .01), -uy * (a.w + .01)], [uy * (a.d + .01), -ux * (a.d + .01)], [-uy * (a.d + .01), ux * (a.d + .01)]]) { n.x = r3(a.x + x); n.y = r3(a.y + y); if (!gene(n).length) break; } placer(n); select(n.id); valider(); };
$('flock').onclick = () => { const it = trouve(sel); it.lock = it.lock ? 0 : 1; fini(it); };
$('fstd').onclick = () => { const it = trouve(sel), t = CAT[it.type]; for (const k of ['w', 'd', 'h']) dimension(it, k, t[k]); fini(it); };
$('fdel').onclick = () => { retirer(sel); valider(); };

/* ---------- Panneau ---------- */
document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { document.querySelectorAll('[data-tab]').forEach(x => { x.setAttribute('aria-selected', x === b); $('t-' + x.dataset.tab).hidden = x !== b; }); });
$('ajouter').onclick = () => $('panneau').classList.add('ouvert'); $('fermer').onclick = () => $('panneau').classList.remove('ouvert');
function majListe() {
  $('nb').textContent = items().length; const u = $('liste'); u.replaceChildren(); if (!items().length) { const p = document.createElement('p'); p.className = 'note'; p.style.margin = 0; p.textContent = 'L\'appartement est vide. Choisissez un premier meuble dans « Ajouter ».'; u.append(p); }
  for (const it of items()) { const li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('small'), g = !it.lock && gene(it).length; b.type = 'button'; s.textContent = g ? 'à vérifier' : `${cm(it.w)} × ${cm(it.d)} cm`; if (g) s.className = 'rouge'; b.append(it.nom, s); if (it.id === sel) b.setAttribute('aria-current', true); b.onclick = () => select(it.id); li.append(b); u.append(li); }
}
const pastilles = (id, L, k) => L.forEach(([v, n, c = v]) => { const b = document.createElement('button'); b.type = 'button'; b.style.setProperty('--c', c); b.title = n; b.setAttribute('aria-label', n); b.dataset.v = v; b.onclick = () => { cur().opt[k] = v; valider(); majAppart(); }; $(id).append(b); });
pastilles('sols', SOLS, 'sol'); pastilles('murs', MURS, 'mur');
function majAppart() { const o = cur().opt; for (const [id, k] of [['sols', 'sol'], ['murs', 'mur']]) $(id).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === o[k])); $('haut').value = Math.round(o.H * 100); peindreSol(); monterCoque(); }
$('haut').onchange = () => { const v = +$('haut').value; cur().opt.H = v ? clamp(v, 220, 320) / 100 : PLAN.H; valider(); majAppart(); majSelection(); majListe(); };
function majReglages() {
  $('coupe').value = pref.coupe * 100; $('ocoupe').textContent = m2(pref.coupe) + ' m'; $('heure').value = pref.heure; $('oheure').textContent = Math.floor(pref.heure) + ' h ' + String(Math.round(pref.heure % 1 * 60)).padStart(2, '0'); $('saison').value = pref.saison; $('aimant').checked = pref.aimant; $('noms').checked = pref.noms;
}
$('coupe').oninput = () => { pref.coupe = $('coupe').value / 100; majReglages(); monterCoque(); savePref(); };
$('heure').oninput = () => { pref.heure = +$('heure').value; majReglages(); eclairer(); savePref(); }; $('saison').onchange = () => { pref.saison = +$('saison').value; eclairer(); savePref(); };
$('aimant').onchange = () => { pref.aimant = $('aimant').checked; savePref(); }; $('noms').onchange = () => { pref.noms = $('noms').checked; savePref(); redessine(); };

/* ---------- Versions ---------- */
function majVersions() { $('vnom').textContent = cur().nom; if (document.activeElement !== $('vrename')) $('vrename').value = cur().nom; $('vdel').hidden = S.v.length < 2; $('vdel').textContent = 'Supprimer cette version'; $('vliste').replaceChildren(...S.v.map(v => { const b = document.createElement('button'); b.type = 'button'; b.textContent = v.nom; b.setAttribute('aria-current', v.id === S.cur); b.onclick = () => ouvrirV(v.id); return b; })); }
function ouvrirV(id) { S.cur = id; sel = null; local(); repartir(); toutRafraichir(); }
function creerV(v) { v.nom = 'Version ' + (S.v.length + 1); S.v.push(v); S.cur = v.id; enregistrer(); ouvrirV(v.id); }
$('vdup').onclick = () => { const v = version('', JSON.parse(JSON.stringify(items()))); v.opt = { ...cur().opt }; creerV(v); }; $('vplan').onclick = () => creerV(version('', duPlan())); $('vvide').onclick = () => creerV(version('', duPlan().filter(i => i.lock)));
$('vrename').oninput = () => { cur().nom = $('vrename').value.trim() || 'Sans nom'; majVersions(); enregistrer(); };
$('vdel').onclick = async () => { if ($('vdel').textContent !== 'Confirmer la suppression') { $('vdel').textContent = 'Confirmer la suppression'; return; } const id = S.cur, sy = cur().sync; supprimes.add(id); S.v = S.v.filter(v => v.id !== id); ouvrirV(S.v[0].id); if (col && sy) try { await enCours; await col.doc(id).delete(); } catch { etatSync('La version n\'a pas pu être supprimée partout. Réessayez en ligne.'); } };

function toutRafraichir() { if (sel && !trouve(sel)) sel = null; toutPlacer(); majAppart(); majVersions(); majListe(); majSelection(); majBoutons(); }

/* ---------- Image ---------- */
{
  let dl = null; const f = async () => { const g = guides.visible; guides.visible = false; rd.render(scene, cam); guides.visible = g; const b = await new Promise(r => canvas.toBlob(r, 'image/png')); redessine(); const nom = 'appartement-' + vue + '.png'; if (dl) { try { await dl.save({ filename: nom, data: b }); } catch {} } else { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } };
  $('photo').onclick = f; if (window.claude?.use) claude.use('downloads').then(d => { dl = d; $('photo').hidden = !d; }).catch(() => {}); else $('photo').hidden = false;
}

majReglages(); repartir(); toutRafraichir(); changerVue('maquette'); requestAnimationFrame(t => { avant = t; boucle(t); $('attente').remove(); setTimeout(vignettes, 60); }); brancher();
window.maquette = { get S() { return S; }, items, gene, cur, PLAN };
}

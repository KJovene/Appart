// Catalogue. Chaque modèle est reconstruit à partir de ses dimensions (L, P, H en mètres) :
// redimensionner un meuble ne déforme donc pas ses pieds, accoudoirs ou poignées.
// Repère local : centré, posé sur y = 0, la façade regarde +z.
THREE.ColorManagement.legacyMode = false;
const matCache = {};
function mat(c, rough = .82, metal = 0, x = {}) {
  const k = c + rough + '|' + metal + JSON.stringify(x);
  return matCache[k] ??= new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, envMapIntensity: .36, ...x });
}
const BOIS = '#b98b5a', NOIR = '#24272a', BLANC = '#f3f3f0';
const inox = () => mat('#c3c8cc', .32, .75), noir = () => mat(NOIR, .5), blanc = () => mat(BLANC, .55), verre = () => mat('#0d1114', .12, .3);

function atelier() {
  const g = new THREE.Group();
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  return {
    g, add,
    box: (w, h, d, x, y, z, m, r = 0) => {
      w = Math.max(w, .003); h = Math.max(h, .003); d = Math.max(d, .003);
      const rr = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
      return add(rr > .004 ? new THREE.RoundedBoxGeometry(w, h, d, 3, rr) : new THREE.BoxGeometry(w, h, d), m, x, y + h / 2, z);
    },
    cyl: (r1, r2, h, x, y, z, m, s = 28) => add(new THREE.CylinderGeometry(r1, r2, Math.max(h, .003), s), m, x, y + h / 2, z),
    pieds(w, d, h, m, e = .04, marge = .02) {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.box(e, h, e, sx * (w / 2 - e / 2 - marge), 0, sz * (d / 2 - e / 2 - marge), m);
    }
  };
}

const F = {
  canape(a, w, d, h, c, o) {
    const n = Math.max(1, Math.round((w - .3) / .72)), b = Math.min(.18, w * .14), sh = h * .5, bk = d * .27, iw = w - 2 * b;
    a.pieds(w, d, .08, noir(), .04, .06);
    a.box(w - .02, sh * .5, d - .02, 0, .08, 0, c, .03);
    a.box(w, h - .1, bk * .8, 0, .1, -d / 2 + bk * .4, c, .06);
    for (const s of [-1, 1]) a.box(b, h * .72 - .08, d, s * (w / 2 - b / 2), .08, 0, c, .06);
    for (let i = 0; i < n; i++) {
      const x = -iw / 2 + iw / n * (i + .5);
      a.box(iw / n - .012, sh * .42, d - bk * .8 - .01, x, .08 + sh * .46, bk * .4, c, .05);
      a.box(iw / n - .03, h * .42, bk * .6, x, sh + .04, -d / 2 + bk * 1.02, c, .07).rotation.x = -.12;
    }
  },
  angle(a, w, d, h, c, o) {                 // méridienne à droite vue de face, à gauche avec l'option « gauche »
    const p = Math.min(.92, d * .62), l = Math.min(.95, w * .42), x = (o.gauche ? -1 : 1) * (w / 2 - l / 2);
    const g2 = atelier(); F.canape(g2, w, p, h, c); g2.g.position.z = -d / 2 + p / 2; a.g.add(g2.g);
    a.box(l, h * .26, d - p + .1, x, .08, p / 2 - .05, c, .03);
    a.box(l - .02, h * .22, d - p + .22, x, .08 + h * .24, p / 2 - .11, c, .05);
  },
  relax(a, w, d, h, c) {
    a.box(w * .8, .1, d * .7, 0, 0, 0, noir());
    a.box(w - .3, .34, d * .8, 0, .1, .05, c, .06);
    a.box(w - .28, h - .42, .24, 0, .4, -d / 2 + .16, c, .1).rotation.x = -.1;
    for (const s of [-1, 1]) a.box(.15, .54, d * .86, s * (w / 2 - .075), .08, .03, c, .06);
  },
  table(a, w, d, h, c) { a.box(w, .035, d, 0, h - .035, 0, c, .008); a.pieds(w, d, h - .035, c, .055, .03); },
  tableronde(a, w, d, h, c) {
    a.cyl(.5, .5, .03, 0, h - .03, 0, c, 56).scale.set(w, 1, d);
    a.cyl(.035, .045, h - .05, 0, .02, 0, noir()); a.cyl(.5, .5, .02, 0, 0, 0, noir(), 40).scale.set(w * .5, 1, d * .5);
  },
  basse(a, w, d, h, c) { a.box(w, .035, d, 0, h - .035, 0, c, .01); a.box(w - .1, .02, d - .1, 0, h * .35, 0, c); a.pieds(w, d, h - .035, noir(), .03, .03); },
  chaise(a, w, d, h, c) {
    const s = Math.min(.46, h * .54); a.pieds(w, d, s - .03, mat(BOIS), .035, .02);
    a.box(w, .05, d, 0, s - .04, 0, c, .02);
    a.box(w - .02, (h - s) * .62, .035, 0, h - (h - s) * .62, -d / 2 + .03, c, .015);
    for (const x of [-1, 1]) a.box(.03, h - s - .02, .03, x * (w / 2 - .06), s, -d / 2 + .035, mat(BOIS));
  },
  tabouret(a, w, d, h, c) { a.cyl(.5, .5, .05, 0, h - .05, 0, c, 32).scale.set(w, 1, d); a.pieds(w * .85, d * .85, h - .05, noir(), .025, .01); a.box(w * .7, .02, .02, 0, h * .3, d * .3, noir()); },
  bureauch(a, w, d, h, c) {
    for (let i = 0; i < 5; i++) { const r = i * 1.2566; a.box(w * .46, .03, .05, Math.cos(r) * w * .22, .04, Math.sin(r) * w * .22, noir()).rotation.y = -r; }
    a.cyl(.025, .03, .4, 0, .05, 0, inox()); a.box(w * .8, .08, d * .78, 0, .44, .02, c, .035); a.box(w * .74, h - .58, .07, 0, .56, -d * .4, c, .035).rotation.x = -.08;
  },
  meubletv(a, w, d, h, c) {
    a.box(w, h - .1, d, 0, .1, 0, c, .006); a.pieds(w, d, .1, noir(), .03, .06);
    const n = Math.max(2, Math.round(w / .5)); for (let i = 0; i < n; i++) a.box(w / n - .01, h - .14, .012, -w / 2 + w / n * (i + .5), .12, d / 2 + .004, i % 2 ? blanc() : c);
  },
  tele(a, w, d, h) {
    a.box(w, h - .07, .035, 0, .07, 0, noir(), .008); a.box(w - .02, h - .09, .004, 0, .08, .018, verre());
    for (const s of [-1, 1]) a.box(.03, .075, d, s * w * .32, 0, 0, noir());
  },
  biblio(a, w, d, h, c) {
    const n = Math.max(1, Math.round(h / .36)), t = .022;
    for (const s of [-1, 1]) a.box(t, h, d, s * (w / 2 - t / 2), 0, 0, c); a.box(w, h, .008, 0, 0, -d / 2 + .004, c);
    const teintes = ['#2f5d73', '#b5543c', '#d9a441', '#efece4', '#5a6b70', '#7d2f35'];
    for (let i = 0; i <= n; i++) {
      const y = (h - t) / n * i; a.box(w - .02, t, d, 0, y, 0, c);
      if (i < n) for (let x = -w / 2 + .05, k = i * 3; x < w / 2 - .1 - (i % 3) * w * .22; k++) { const e = .022 + (k * 7 % 5) * .006; a.box(e, Math.min((h / n) * (.58 + (k * 5 % 4) * .06), .3), d * .7, x + e / 2, y + t, 0, mat(teintes[k % 6])); x += e + .002; }
    }
  },
  rangement(a, w, d, h, c, o) {           // portes ou tiroirs
    const pl = o.pl ?? .06; a.box(w - .02, pl, d - .04, 0, 0, -.01, noir()); a.box(w, h - pl, d - .02, 0, pl, -.01, c, .004);
    const cols = Math.max(1, Math.round(w / (o.col || .5))), rows = o.tiroirs ? Math.max(1, Math.round((h - pl) / (o.pas || .22))) : 1, H = h - pl;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = -w / 2 + w / cols * (i + .5), hh = H / rows;
      a.box(w / cols - .008, hh - .008, .018, x, pl + hh * j + .004, d / 2 - .012, c, .003);
      if (o.tiroirs) a.box(Math.min(.16, w / cols * .4), .012, .02, x, pl + hh * (j + .5), d / 2 + .006, noir());
      else a.box(.012, Math.min(.3, hh * .3), .02, x + (i % 2 ? -1 : 1) * (w / cols / 2 - .04), pl + hh * .4, d / 2 + .006, noir());
    }
  },
  lit(a, w, d, h, c, o) {
    const b = Math.min(.3, h * .32), m = Math.min(.24, h * .28), drap = mat('#f7f6f2', .95);
    a.box(w, b, d, 0, .05, 0, mat(BOIS), .01); a.pieds(w, d, .05, noir(), .05, .04);
    a.box(w, h, .06, 0, 0, -d / 2 + .03, mat(BOIS), .015);
    a.box(w - .04, m, d - .1, 0, .05 + b, .02, drap, .06);
    a.box(w + .01, m * .8, d * .66, 0, .05 + b + m * .3, d * .165, c, .06);
    a.box(w, m * .18, .22, 0, .05 + b + m * 1.0, -d * .16, drap, .02);
    const n = w > 1.15 ? 2 : 1; for (let i = 0; i < n; i++) a.box(Math.min(.62, w / n - .1), .13, .4, n === 1 ? 0 : (i ? 1 : -1) * w / 4, .04 + b + m, -d / 2 + .3, drap, .06).rotation.x = .12;
  },
  tapis(a, w, d, h, c) { a.box(w, h, d, 0, 0, 0, c, .003); a.box(w - .16, .003, d - .16, 0, h, 0, mat('#f1eee6', 1)); a.box(w - .2, .003, d - .2, 0, h + .001, 0, c); },
  lampadaire(a, w, d, h) {
    a.cyl(w * .36, w * .36, .025, 0, 0, 0, noir()); a.cyl(.011, .011, h - .2, 0, .02, 0, noir());
    a.cyl(w * .36, w * .5, .26, 0, h - .26, 0, mat('#fff3da', .9, 0, { emissive: '#ffd89a', emissiveIntensity: .45, side: 2 }));
  },
  plante(a, w, d, h) {
    const ph = Math.min(.36, h * .3); a.cyl(w * .3, w * .22, ph, 0, 0, 0, mat('#e9e6df', .7)); a.cyl(w * .27, w * .27, .01, 0, ph - .01, 0, mat('#3a2c22'));
    a.cyl(.012, .016, h * .5, 0, ph, 0, mat('#6a4f36'));
    for (let i = 0; i < 22; i++) {
      const r = i * 2.4, t = i / 22, R = w * (.42 - .2 * t), f = a.add(new THREE.SphereGeometry(1, 10, 6), mat(i % 3 ? '#4d7a4b' : '#3a6540', .8), Math.cos(r) * R * .6, ph + (h - ph) * (.25 + .66 * t), Math.sin(r) * R * .6);
      f.scale.set(w * .24, .012, w * .1); f.rotation.set(0, -r, .5 + t * .5, 'YXZ');
    }
  },
  miroir(a, w, d, h, c, o) { a.box(w, h, d, 0, 0, 0, o.sansCouleur ? noir() : c, .01); a.box(w - .03, h - .03, .004, 0, .015, d / 2, mat('#dfe8ea', .04, 1, { envMapIntensity: 1.2 })).userData.glace = [w - .03, h - .03]; },
  frigo(a, w, d, h, c) {
    const f = h * .32; a.box(w, h - .03, d - .05, 0, .03, -.025, c, .008); a.box(w - .04, .03, d - .1, 0, 0, -.02, noir());
    a.box(w, f - .008, .05, 0, .035, d / 2 - .025, c, .012); a.box(w, h - f - .045, .05, 0, f + .04, d / 2 - .025, c, .012);
    a.box(.018, .3, .03, -w / 2 + .05, f - .34, d / 2 + .012, inox()); a.box(.018, .45, .03, -w / 2 + .05, f + .1, d / 2 + .012, inox());
  },
  americain(a, w, d, h, c) {
    a.box(w, h - .03, d - .06, 0, .03, -.03, c, .008); for (const s of [-1, 1]) { a.box(w / 2 - .005, h - .05, .06, s * w / 4, .04, d / 2 - .03, c, .014); a.box(.02, h * .55, .03, s * .045, h * .25, d / 2 + .012, inox()); }
    a.box(w * .22, .32, .01, -w / 4, h * .55, d / 2 + .002, verre());
  },
  hublot(a, w, d, h, c, o) {
    a.box(w, h, d - .02, 0, 0, -.01, c, .014); a.box(w - .02, h * .13, .012, 0, h * .85, d / 2 - .012, o.sec ? mat('#dfe2e4', .5) : mat('#e8eaeb', .5));
    const r = Math.min(w, h) * .29, y = h * .46; const t = a.add(new THREE.TorusGeometry(r, .026, 12, 40), o.sec ? blanc() : inox(), 0, y, d / 2 - .01);
    const v = a.cyl(r, r, .02, 0, y - .01, d / 2 - .012, verre(), 36); v.rotation.x = Math.PI / 2;
    const b = a.cyl(.026, .026, .02, w * .28, h * .91, d / 2 - .002, inox()); b.rotation.x = Math.PI / 2; a.box(w * .28, .035, .006, -w * .16, h * .895, d / 2 - .004, verre());
  },
  plan4(a, w, d, y) {
    a.box(w - .02, .01, d - .06, 0, y, 0, verre(), .003);
    for (const [x, z, r] of [[-.24, -.2, .095], [.24, -.2, .075], [-.24, .2, .075], [.24, .2, .095]]) { const t = a.add(new THREE.TorusGeometry(r, .004, 6, 36), mat('#8b9094', .5), x * w, y + .011, z * d); t.rotation.x = Math.PI / 2; }
  },
  cuisiniere(a, w, d, h, c) {
    a.box(w, h - .01, d - .03, 0, 0, -.015, c, .008); F.plan4(a, w, d, h - .01);
    a.box(w - .04, h * .55, .03, 0, h * .18, d / 2 - .02, verre(), .008); a.box(w * .8, .02, .035, 0, h * .7, d / 2 + .008, inox());
    for (let i = 0; i < 5; i++) { const k = a.cyl(.018, .018, .025, -w * .36 + w * .18 * i, h * .85, d / 2 - .01, inox(), 16); k.rotation.x = Math.PI / 2; }
  },
  plaque(a, w, d, h, c) { F.rangement(a, w, d, h - .04, blanc(), { col: .6 }); a.box(w, .03, d, 0, h - .04, 0, c, .004); F.plan4(a, w * .98, d, h - .01); },
  lavevaisselle(a, w, d, h, c) { a.box(w, h - .03, d - .03, 0, .03, -.015, c, .008); a.box(w - .04, .06, d - .1, 0, 0, -.02, noir()); a.box(w - .008, h * .74, .03, 0, .09, d / 2 - .017, c, .008); a.box(w - .008, h * .11, .03, 0, h * .87, d / 2 - .017, mat('#dcdfe1', .4), .006); a.box(w * .7, .018, .03, 0, h * .78, d / 2 + .01, inox()); },
  four(a, w, d, h, c) { a.box(w, h, d - .02, 0, 0, -.01, c, .004); const y = h * .42; a.box(w - .02, .58, .02, 0, y, d / 2 - .01, verre(), .006); a.box(w * .75, .02, .035, 0, y + .45, d / 2 + .01, inox()); a.box(w - .02, .36, .02, 0, y + .6, d / 2 - .01, verre(), .006); a.box(.01, y * .5, .02, w / 2 - .05, y * .3, d / 2, noir()); },
  microondes(a, w, d, h, c) { a.box(w, h, d - .02, 0, 0, -.01, c, .01); a.box(w * .7, h * .8, .015, -w * .12, h * .1, d / 2 - .012, verre(), .004); a.box(.014, h * .7, .025, w * .26, h * .15, d / 2 + .002, inox()); a.box(w * .16, h * .2, .006, w * .39, h * .66, d / 2 - .008, verre()); },
  hotte(a, w, d, h, c) { a.box(w, .06, d, 0, 0, 0, c, .006); a.box(w * .4, h - .06, d * .5, 0, .06, -d * .25, c, .004); },
  robinet(a, x, y, z, e = 1) { a.cyl(.014, .018, .2 * e, x, y, z, inox(), 14); const t = a.add(new THREE.TorusGeometry(.07 * e, .011, 8, 18, Math.PI), inox(), x, y + .2 * e, z + .07 * e); t.rotation.y = Math.PI / 2; },
  evier(a, w, d, h, c) {
    F.rangement(a, w, d, h - .035, c, { col: .6 }); a.box(w, .035, d, 0, h - .035, 0, inox(), .006);
    const bw = Math.min(.42, w * .4), x = w / 2 - bw / 2 - .06; a.box(bw, .004, d * .66, x, h - .002, .03, mat('#7d848a', .4, .6), 0); a.box(bw - .06, .004, d * .66 - .06, x, h + .0005, .03, mat('#565c61', .45, .6));
    for (let i = 0; i < 6; i++) a.box(w * .36, .004, .008, -w * .22, h, -d * .2 + i * d * .09, mat('#8d9499', .4, .6)); F.robinet(a, x, h, -d / 2 + .07);
  },
  bas(a, w, d, h, c) { F.rangement(a, w, d - .01, h - .035, c, { col: .6 }); a.box(w, .035, d, 0, h - .035, 0, mat('#4a4d50', .5), .003); },
  haut(a, w, d, h, c) { F.rangement(a, w, d, h, c, { col: .6, pl: 0 }); },
  ilot(a, w, d, h, c) { a.box(w - .06, h - .04, d - .3, 0, 0, -.12, c); a.box(w, .04, d, 0, h - .04, 0, mat(BOIS), .006); },
  wc(a, w, d, h, c) {
    a.box(w, h - .38, .18, 0, .38, -d / 2 + .09, c, .03); a.box(w * .55, .38, d * .55, 0, 0, -d * .15, c, .05);
    const L = d - .16; const b = a.cyl(.5, .36, .2, 0, .19, d / 2 - L / 2, c, 36); b.scale.set(w, 1, L); const l = a.cyl(.5, .5, .035, 0, .39, d / 2 - L / 2, blanc(), 36); l.scale.set(w * 1.02, 1, L);
    a.cyl(.02, .02, .01, 0, h, -d / 2 + .09, inox());
  },
  lavabo(a, w, d, h, c) { a.box(w * .3, h - .14, d * .4, 0, 0, -d * .28, c, .03); a.box(w, .14, d, 0, h - .14, 0, c, .06); a.cyl(.5, .5, .004, 0, h - .001, .03, mat('#d4d8da', .4), 36).scale.set(w * .74, 1, d * .62); F.robinet(a, 0, h, -d / 2 + .06, .6); },
  vasque(a, w, d, h, c) { F.rangement(a, w, d, h - .1, c, { tiroirs: 1, pas: .32, col: .8, pl: .1 }); a.box(w + .01, .1, d, 0, h - .1, 0, blanc(), .012); a.box(w * .6, .004, d * .6, 0, h - .001, .03, mat('#d4d8da', .4)); F.robinet(a, 0, h, -d / 2 + .06, .7); },
  vasquemiroir(a, w, d, h, c, o) {           // le meuble garde sa hauteur d'usage, le miroir prend le reste
    const b = Math.min(.86, h * .55), y = b + Math.min(.2, (h - b) * .2), m = atelier(); F.vasque(a, w, d, b, c, o);
    a.box(w, h - b, .02, 0, b, -d / 2 + .01, c, .004);
    F.miroir(m, w - .04, .025, h - y - .06, c, {}); m.g.position.set(0, y, -d / 2 + .0325); a.g.add(m.g);
    a.box(w * .6, .025, .07, 0, h - .035, -d / 2 + .055, mat('#fffdf5', .4, 0, { emissive: '#fff3d6', emissiveIntensity: .7 }), .006);
  },
  douche(a, w, d, h) {
    a.box(w, .04, d, 0, 0, 0, blanc(), .015); a.box(w - .1, .003, d - .1, 0, .04, 0, mat('#e3e6e7', .6)); a.cyl(.045, .045, .004, w / 2 - .14, .043, -d / 2 + .14, inox());
    const g = mat('#bfe0e4', .05, 0, { transparent: true, opacity: .28, depthWrite: false }); for (const s of [-1, 1]) { const v = a.box(w / 2 - .01, h - .05, .008, s * w / 4, .045, d / 2 - .012 - (s > 0 ? .02 : 0), g); v.castShadow = false; }
    a.box(w, .025, .04, 0, h - .025, d / 2 - .02, inox());
    a.cyl(.011, .011, h - 1, w / 2 - .06, .98, 0, inox()); a.box(.28, .02, .02, w / 2 - .19, h - .06, 0, inox()); a.cyl(.1, .1, .015, w / 2 - .32, h - .08, 0, inox());
  },
  baignoire(a, w, d, h, c) { a.box(w, h, d, 0, 0, 0, c, .04); a.box(w - .14, .004, d - .14, 0, h - .001, 0, mat('#cfd6d9', .3), 0); F.robinet(a, -w / 2 + .12, h, -d / 2 + .08, .7); },
  colonne(a, w, d, h, c) { F.rangement(a, w, d, h, c, { col: .5, pl: .05 }); },
  serviettes(a, w, d, h, c) { for (const s of [-1, 1]) a.box(.03, h, .03, s * (w / 2 - .015), 0, 0, c, .01); const n = Math.round(h / .09); for (let i = 0; i < n; i++) if (i % 5 !== 4) a.box(w - .04, .022, .022, 0, .04 + (h - .1) / (n - 1) * i, .008, c, .008); a.box(w * .8, .3, .05, 0, h * .55, .02, mat('#7ba3ab', .95), .015); },
  ballon(a, w, d, h, c) { a.cyl(.5, .5, h - .1, 0, .08, 0, c, 44).scale.set(w, 1, d); a.pieds(w * .7, d * .7, .1, noir(), .04, .01); a.cyl(.5, .46, .02, 0, h - .03, 0, mat('#55595d')).scale.set(w * .9, 1, d * .9); a.box(.16, .1, .02, 0, h * .62, d / 2, verre(), .005); },
  radiateur(a, w, d, h, c) { a.box(w, h, d - .02, 0, 0, -.01, c, .012); const n = Math.max(1, Math.round(w / .07)); for (let i = 0; i < n; i++) a.box(.045, h - .06, .02, -w / 2 + w / n * (i + .5), .03, d / 2 - .01, c, .008); },
  bloc(a, w, d, h, c) { a.box(w, h, d, 0, 0, 0, c, .006); }
};

// id, nom, rayon, L, P, H, couleur, modèle, options (z : hauteur du sol, on : se pose sur, sous : se glisse sous, mots : trouvé aussi avec ces mots)
const COUL = ['#f3f3f0', '#cfcac0', '#8d9297', '#2f3236', '#b98b5a', '#6e4a2f', '#33647a', '#5f7f63', '#b5543c', '#d9a441'];
const SUR = ['meubletv', 'buffet', 'commode', 'meublebas', 'lavevaisselle', 'table', 'bureau', 'ilot', 'lavelinge', 'chevet', 'congelateur', 'tablebasse', 'evier'];
const CAT = Object.fromEntries([
  ['canape2', 'Canapé 2 places', 'Salon', 1.60, .88, .82, '#33647a', 'canape'],
  ['canape3', 'Canapé 3 places', 'Salon', 2.15, .92, .84, '#8d9297', 'canape'],
  ['canapeangle', 'Canapé méridienne droite', 'Salon', 2.50, 1.65, .84, '#cfcac0', 'angle', { mots: 'angle' }],
  ['canapeangleg', 'Canapé méridienne gauche', 'Salon', 2.50, 1.65, .84, '#cfcac0', 'angle', { gauche: 1, mots: 'angle' }],
  ['fauteuil', 'Fauteuil', 'Salon', .82, .85, .82, '#d9a441', 'canape'],
  ['relax', 'Fauteuil relax', 'Salon', .80, .92, 1.08, '#6e4a2f', 'relax'],
  ['tablebasse', 'Table basse', 'Salon', 1.00, .60, .40, BOIS, 'basse'],
  ['meubletv', 'Meuble TV', 'Salon', 1.40, .40, .45, BOIS, 'meubletv'],
  ['tele', 'Téléviseur 50"', 'Salon', 1.12, .25, .71, NOIR, 'tele', { on: ['meubletv', 'buffet', 'commode', 'biblio', 'bureau', 'tablebasse'], sansCouleur: 1 }],
  ['biblio', 'Bibliothèque', 'Salon', .80, .30, 2.00, '#f3f3f0', 'biblio'],
  ['buffet', 'Buffet', 'Salon', 1.60, .45, .80, BOIS, 'rangement', { col: .53 }],
  ['tapis', 'Tapis', 'Salon', 2.00, 1.40, .012, '#33647a', 'tapis', { plat: 1 }],
  ['lampadaire', 'Lampadaire', 'Salon', .40, .40, 1.60, NOIR, 'lampadaire', { rond: 1, sansCouleur: 1 }],
  ['plante', 'Plante verte', 'Salon', .55, .55, 1.20, '#5f7f63', 'plante', { rond: 1, sansCouleur: 1 }],
  ['tableronde', 'Table ronde', 'Repas et bureau', 1.00, 1.00, .75, BOIS, 'tableronde', { rond: 1 }],
  ['table', 'Table rectangulaire', 'Repas et bureau', 1.40, .80, .75, BOIS, 'table'],
  ['chaise', 'Chaise', 'Repas et bureau', .43, .46, .84, '#f3f3f0', 'chaise', { sous: 1 }],
  ['tabouret', 'Tabouret haut', 'Repas et bureau', .36, .36, .68, BOIS, 'tabouret', { rond: 1, sous: 1 }],
  ['bureau', 'Bureau', 'Repas et bureau', 1.20, .60, .75, BOIS, 'table'],
  ['chaisebureau', 'Chaise de bureau', 'Repas et bureau', .62, .62, .98, '#2f3236', 'bureauch', { sous: 1 }],
  ['lit140', 'Lit 140 × 190', 'Chambre', 1.40, 1.90, .90, '#33647a', 'lit'],
  ['lit160', 'Lit 160 × 200', 'Chambre', 1.60, 2.00, .95, '#cfcac0', 'lit'],
  ['lit90', 'Lit simple 90 × 190', 'Chambre', .90, 1.90, .85, '#5f7f63', 'lit'],
  ['chevet', 'Table de chevet', 'Chambre', .45, .38, .50, BOIS, 'rangement', { tiroirs: 1, pas: .22 }],
  ['commode', 'Commode', 'Chambre', .90, .45, .85, '#f3f3f0', 'rangement', { tiroirs: 1, pas: .2, col: .9 }],
  ['armoire', 'Armoire', 'Chambre', 1.50, .60, 2.05, '#f3f3f0', 'rangement'],
  ['miroir', 'Miroir en pied', 'Chambre', .50, .04, 1.60, NOIR, 'miroir', { sansCouleur: 1 }],
  ['frigo', 'Réfrigérateur combiné', 'Électroménager', .60, .65, 1.86, '#f3f3f0', 'frigo'],
  ['americain', 'Réfrigérateur américain', 'Électroménager', .91, .73, 1.78, '#8d9297', 'americain'],
  ['congelateur', 'Petit congélateur', 'Électroménager', .55, .58, .85, '#f3f3f0', 'frigo'],
  ['cuisiniere', 'Cuisinière', 'Électroménager', .60, .60, .90, '#f3f3f0', 'cuisiniere'],
  ['plaque', 'Plaque sur meuble', 'Électroménager', .60, .60, .90, '#4a4d50', 'plaque'],
  ['four', 'Colonne four', 'Électroménager', .60, .60, 2.05, '#f3f3f0', 'four'],
  ['microondes', 'Micro-ondes', 'Électroménager', .49, .37, .28, '#8d9297', 'microondes', { on: ['meublebas', 'lavevaisselle', 'congelateur', 'buffet', ...SUR] }],
  ['hotte', 'Hotte aspirante', 'Électroménager', .60, .47, .80, '#8d9297', 'hotte', { z: 1.60 }],
  ['lavevaisselle', 'Lave-vaisselle', 'Électroménager', .60, .60, .85, '#f3f3f0', 'lavevaisselle'],
  ['lavelinge', 'Lave-linge', 'Électroménager', .60, .60, .85, '#f3f3f0', 'hublot'],
  ['sechelinge', 'Sèche-linge', 'Électroménager', .60, .60, .85, '#f3f3f0', 'hublot', { sec: 1, on: ['lavelinge'] }],
  ['evier', 'Évier sur meuble', 'Cuisine', 1.20, .60, .90, '#f3f3f0', 'evier'],
  ['meublebas', 'Meuble bas', 'Cuisine', .60, .60, .90, '#f3f3f0', 'bas'],
  ['meublehaut', 'Meuble haut', 'Cuisine', .60, .35, .70, '#f3f3f0', 'haut', { z: 1.45 }],
  ['ilot', 'Îlot avec plan', 'Cuisine', 1.20, .80, .90, '#33647a', 'ilot'],
  ['wc', 'WC', "Salle d'eau", .37, .64, .78, '#f3f3f0', 'wc'],
  ['lavabo', 'Lavabo', "Salle d'eau", .60, .45, .85, '#f3f3f0', 'lavabo'],
  ['vasque', 'Meuble vasque', "Salle d'eau", .80, .46, .86, BOIS, 'vasque'],
  ['vasquemiroir', 'Meuble vasque avec miroir', "Salle d'eau", .80, .46, 1.95, BOIS, 'vasquemiroir', { mots: 'salle de bain lavabo' }],
  ['miroirmural', 'Miroir mural', "Salle d'eau", .60, .03, .80, NOIR, 'miroir', { z: 1.10, mots: 'salle de bain' }],
  ['douche', 'Douche', "Salle d'eau", 1.20, .88, 2.00, '#f3f3f0', 'douche', { sansCouleur: 1 }],
  ['baignoire', 'Baignoire', "Salle d'eau", 1.70, .70, .56, '#f3f3f0', 'baignoire'],
  ['colonne', 'Colonne de rangement', "Salle d'eau", .35, .32, 1.70, '#f3f3f0', 'colonne'],
  ['serviettes', 'Sèche-serviettes', "Salle d'eau", .50, .08, 1.10, '#f3f3f0', 'serviettes', { z: .45 }],
  ['ballon', "Ballon d'eau chaude", 'Équipement', .60, .60, 1.70, '#f3f3f0', 'ballon', { rond: 1 }],
  ['radiateur', 'Radiateur', 'Équipement', 1.00, .10, .60, '#f3f3f0', 'radiateur', { z: .12 }],
  ['bloc', 'Volume sur mesure', 'Équipement', .80, .40, 1.00, '#d9a441', 'bloc']
].map(([id, nom, rayon, w, d, h, c, f, o = {}]) => [id, { id, nom, rayon, w, d, h, c, f, o }]));

function construire(it) {
  const t = CAT[it.type], a = atelier();
  F[t.f](a, it.w, it.d, it.h, mat(it.c || t.c, t.rayon === 'Salon' || t.rayon === 'Chambre' ? .9 : .5), t.o);
  return a.g;
}

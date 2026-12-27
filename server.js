// Serveur de la maquette : fichiers statiques et aménagements partagés entre appareils.
// Volontairement sans connexion : tout visiteur voit et modifie les mêmes aménagements. D'où la copie quotidienne.
// Aucune dépendance. Variables : PORT, DATA_DIR.
import http from 'node:http';
import { readFile, writeFile, rename, mkdir, readdir, copyFile, unlink } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const MAX_CORPS = 128 * 1024, MAX_DOCS = 100, MAX_MEUBLES = 300, COPIES = 14, ECRITURES = 120, FENETRE = 60e3;
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', png: 'image/png', webmanifest: 'application/manifest+json' };
// Liste fermée : rien d'autre n'est servi.
const FICHIERS = ['index.html', 'style.css', 'plan.js', 'meubles.js', 'app.js', 'serveur.js', 'manifest.webmanifest', 'icone-180.png', 'icone-192.png', 'icone-512.png'];
const ENTETES = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self' https://cdn.jsdelivr.net/npm/three@0.147.0/; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; manifest-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Robots-Tag': 'noindex, nofollow', 'Strict-Transport-Security': 'max-age=31536000'
};

const nb = v => Number.isFinite(v) ? v : 0, txt = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
function verifier(v) {                      // ne garder que les champs connus ; null si ce n'est pas un aménagement
  if (!v || typeof v !== 'object' || !Array.isArray(v.items) || v.items.length > MAX_MEUBLES || !Number.isFinite(v.t)) return null;
  const items = v.items.filter(i => i && typeof i === 'object').map(i => ({ id: txt(i.id, 24), type: txt(i.type, 24), nom: txt(i.nom, 40), x: nb(i.x), y: nb(i.y), r: nb(i.r), w: nb(i.w), d: nb(i.d), h: nb(i.h), z: nb(i.z), c: txt(i.c, 7), lock: i.lock ? 1 : 0 }));
  const opt = {}; for (const [k, x] of Object.entries(v.opt && typeof v.opt === 'object' ? v.opt : {}).slice(0, 12)) if (/^[a-zA-Z]{1,12}$/.test(k) && (typeof x === 'string' ? x.length <= 24 : Number.isFinite(x))) opt[k] = x;
  return { nom: txt(v.nom, 40), t: Math.min(v.t, Date.now() + 6e4), items, opt };   // une date trop lointaine bloquerait les suivantes
}

export function creerServeur({ donnees }) {
  const cache = Object.fromEntries(FICHIERS.map(f => [f, readFileSync(path.join(ICI, 'public', f))]));

  const compte = new Map();
  const ip = req => String(req.headers['x-real-ip'] || req.socket.remoteAddress);
  const trop = k => { const t = Date.now(); if (compte.size > 5000) for (const [i, e] of compte) if (e.fin < t) compte.delete(i); let e = compte.get(k); if (!e || e.fin < t) compte.set(k, e = { n: 0, fin: t + FENETRE }); return ++e.n > ECRITURES; };

  const fichier = path.join(donnees, 'amenagements.json');
  const lire = async () => { try { return JSON.parse(await readFile(fichier, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return {}; throw e; } };
  const copier = async () => {                // l'état d'avant la première modification du jour
    const d = path.join(donnees, 'copies'), f = new Date().toISOString().slice(0, 10) + '.json'; await mkdir(d, { recursive: true });
    const L = (await readdir(d)).filter(n => /^\d{4}-\d\d-\d\d\.json$/.test(n)).sort(); if (L.includes(f)) return;
    try { await copyFile(fichier, path.join(d, f)); } catch (e) { if (e.code === 'ENOENT') return; throw e; }
    for (const n of L.slice(0, Math.max(0, L.length + 1 - COPIES))) await unlink(path.join(d, n));
  };
  let file = Promise.resolve();
  const modifier = f => { const p = file.then(async () => { const d = await lire(), r = f(d); if (r === 200) { await copier(); await writeFile(fichier + '.tmp', JSON.stringify(d)); await rename(fichier + '.tmp', fichier); } return r; }); file = p.catch(() => {}); return p; };

  const repondre = (res, code, corps = '', tete = {}) => { res.writeHead(code, { ...ENTETES, 'Cache-Control': 'no-store', ...tete }); res.end(corps); };
  const json = (res, code, o) => repondre(res, code, JSON.stringify(o), { 'Content-Type': 'application/json; charset=utf-8' });
  const corps = req => new Promise((ok, ko) => { const m = []; let n = 0; req.on('data', c => { n += c.length; if (n > MAX_CORPS) { ko(Object.assign(new Error('trop gros'), { code: 413 })); req.resume(); } else m.push(c); }); req.on('end', () => ok(Buffer.concat(m).toString('utf8'))); req.on('error', ko); });
  const memeSite = req => { const o = req.headers.origin; if (!o) return true; try { return new URL(o).host === req.headers.host; } catch { return false; } };

  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://x'), p = url.pathname, M = req.method;
      if (p === '/sante') return json(res, 200, { ok: true });
      if (M !== 'GET' && M !== 'HEAD' && !memeSite(req)) return json(res, 403, { erreur: 'origine refusée' });

      if (p === '/api/amenagements' && M === 'GET') return json(res, 200, await lire());
      const m = /^\/api\/amenagements\/([a-z0-9]{1,24})$/.exec(p);
      if (m) {
        if (M !== 'PUT' && M !== 'DELETE') return json(res, 405, {});
        if (trop(ip(req))) return json(res, 429, {});
        if (M === 'DELETE') return json(res, await modifier(d => { delete d[m[1]]; return 200; }), {});
        let v; try { v = JSON.parse(await corps(req)); } catch (e) { if (e.code === 413) throw e; return json(res, 400, {}); }
        if (!(v = verifier(v))) return json(res, 400, {});             // 409 : un autre appareil a enregistré plus récemment
        return json(res, await modifier(d => { if (Object.hasOwn(d, m[1])) { if (d[m[1]].t > v.t) return 409; } else if (Object.keys(d).length >= MAX_DOCS) return 507; d[m[1]] = v; return 200; }), {});
      }

      if (M !== 'GET' && M !== 'HEAD') return json(res, 405, {});
      const f = p === '/' ? 'index.html' : p.slice(1);
      if (!FICHIERS.includes(f)) return repondre(res, 404, 'Page introuvable', { 'Content-Type': 'text/plain; charset=utf-8' });
      repondre(res, 200, M === 'HEAD' ? '' : cache[f], { 'Content-Type': TYPES[f.split('.').pop()], 'Cache-Control': f.endsWith('.png') ? 'public, max-age=86400' : 'no-cache' });
    } catch (e) {
      if (!e.code || e.code !== 413) console.error(e);
      if (!res.headersSent) json(res, e.code === 413 ? 413 : 500, {}); else res.end();
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = +process.env.PORT || 3000;
  const s = creerServeur({ donnees: process.env.DATA_DIR || path.join(ICI, 'data') });
  s.listen(port, () => console.log('Maquette disponible sur le port ' + port));
  process.on('SIGTERM', () => { s.close(() => process.exit(0)); s.closeIdleConnections(); });
}

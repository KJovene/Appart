import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { creerServeur } from './server.js';

const dossier = await mkdtemp(path.join(tmpdir(), 'appart-'));
const s = creerServeur({ donnees: dossier }); await new Promise(r => s.listen(0, '127.0.0.1', r)); test.after(() => s.close());
const base = 'http://127.0.0.1:' + s.address().port, f = (u, o) => fetch(base + u, { redirect: 'manual', ...o });
const chaise = { id: 'a1', type: 'chaise', nom: 'Chaise', x: 1, y: 2, r: 0, w: .45, d: .45, h: .9, z: 0, c: '#ffffff', lock: 0 };
const doc = (t, n = 1) => ({ nom: 'Essai', t, items: Array(n).fill(chaise), opt: { H: 2.5, sol: 'chene' } });
const put = (id, d, headers = {}) => f('/api/amenagements/' + id, { method: 'PUT', body: typeof d === 'string' ? d : JSON.stringify(d), headers });
const lire = async () => (await f('/api/amenagements')).json();

test('page ouverte sans connexion', async () => { for (const u of ['/', '/app.js', '/plan.js', '/meubles.js', '/serveur.js', '/style.css', '/icone-180.png', '/manifest.webmanifest', '/sante', '/api/amenagements']) assert.equal((await f(u)).status, 200, u); });
test('chaque fichier cité par la page est servi', async () => { const h = await (await f('/')).text(); for (const [, u] of h.matchAll(/(?:src|href)="(?!https?:|#)([^"]+)"/g)) assert.equal((await f('/' + u)).status, 200, u); });
test('enregistre, relit, garde le plus récent, supprime', async () => {
  assert.equal((await put('v1', doc(100))).status, 200); assert.equal((await put('v1', doc(200, 2))).status, 200); assert.equal((await put('v1', doc(150, 9))).status, 409);
  const { v1 } = await lire(); assert.equal(v1.items.length, 2); assert.deepEqual(v1.items[0], chaise); assert.deepEqual(v1.opt, { H: 2.5, sol: 'chene' });
  assert.equal(JSON.parse(await readFile(path.join(dossier, 'amenagements.json'), 'utf8')).v1.t, 200);
  await Promise.all(Array.from({ length: 20 }, (_, i) => put('p' + i, doc(1)))); assert.equal(Object.keys(await lire()).length, 21);
  assert.equal((await f('/api/amenagements/v1', { method: 'DELETE' })).status, 200); assert.equal((await lire()).v1, undefined);
});
test('données inconnues écartées, date lointaine ramenée à maintenant', async () => {
  assert.equal((await put('v3', { ...doc(9e15), pirate: 1, items: [{ ...chaise, html: '<b>', x: 'a' }, null] })).status, 200);
  const { v3 } = await lire(); assert.ok(v3.t <= Date.now() + 6e4); assert.equal(v3.pirate, undefined); assert.equal(v3.items.length, 1); assert.equal(v3.items[0].html, undefined); assert.equal(v3.items[0].x, 0);
});
test('entrées invalides refusées', async () => {
  assert.equal((await put('v2', '{')).status, 400); assert.equal((await put('v2', { t: 1 })).status, 400); assert.equal((await put('v2', doc(1, 301))).status, 400); assert.equal((await put('v2', 'x'.repeat(200000))).status, 413);
  assert.equal((await put('V_2', doc(1))).status, 405); assert.equal((await put('v2', doc(1), { origin: 'https://ailleurs.fr' })).status, 403); assert.equal((await put('v2', doc(1), { origin: base })).status, 200);
  for (const u of ['/server.js', '/package.json', '/..%2fserver.js', '/data/amenagements.json', '/constructor']) assert.equal((await f(u)).status, 404, u);
});
test('copie quotidienne de l\'état précédent, 14 gardées', async () => {
  const d = await mkdtemp(path.join(tmpdir(), 'appart-')), c = path.join(d, 'copies'); await mkdir(c); await writeFile(path.join(d, 'amenagements.json'), JSON.stringify({ avant: doc(1) }));
  for (let i = 10; i < 25; i++) await writeFile(path.join(c, `2020-01-${i}.json`), '{}');
  const s2 = creerServeur({ donnees: d }); await new Promise(r => s2.listen(0, '127.0.0.1', r));
  const u = `http://127.0.0.1:${s2.address().port}/api/amenagements/`; await fetch(u + 'avant', { method: 'DELETE' }); await fetch(u + 'apres', { method: 'PUT', body: JSON.stringify(doc(1)) }); s2.close();
  const L = (await readdir(c)).sort(); assert.equal(L.length, 14); assert.deepEqual(Object.keys(JSON.parse(await readFile(path.join(c, L.at(-1)), 'utf8'))), ['avant']);
});
test('trop d\'écritures d\'affilée freinées, par adresse', async () => {
  const h = { 'x-real-ip': '203.0.113.9' }; let r; for (let i = 0; i < 121; i++) r = await put('v4', doc(1), h); assert.equal(r.status, 429); assert.equal((await put('v4', doc(1), { 'x-real-ip': '203.0.113.10' })).status, 200);
});

// Hébergement personnel : enregistre les aménagements sur le serveur, donc les mêmes sur l'ordinateur et le téléphone.
// Même interface que la base des artefacts Claude (voir brancher() dans app.js).
async function collectionServeur() {
  const A = '/api/amenagements'; let abonne = null, gen = 0, vol = 0;
  const appel = async (u, o) => { const r = await fetch(u, o); if (!r.ok && r.status !== 409) throw new Error(r.status); return r; };
  const ecrire = async (id, o) => { gen++; vol++; try { await appel(A + '/' + id, o); } finally { vol--; gen++; } relever(); };
  const donner = d => abonne?.({ metadata: { fromCache: false, hasPendingWrites: false }, docs: Object.entries(d).map(([id, v]) => ({ id, exists: true, data: () => v })) });
  // Une lecture commencée avant une écriture est périmée : on l'ignore.
  const relever = async () => { const g = gen; if (vol) return; try { const d = await (await appel(A)).json(); if (g === gen && !vol) donner(d); } catch {} };
  const r = await fetch(A).catch(() => null); if (!r || !(r.headers.get('content-type') || '').includes('json') || !r.ok) return null;
  const premier = await r.json();
  setInterval(() => { if (!document.hidden) relever(); }, 10000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) relever(); }); addEventListener('online', relever);
  return {
    onSnapshot(f) { abonne = f; donner(premier); return () => { abonne = null; }; },
    doc: id => ({
      set: v => ecrire(id, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v) }),
      delete: () => ecrire(id, { method: 'DELETE' })
    })
  };
}

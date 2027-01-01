/* Jagdtagebuch: speichert am Gerät und gleicht sich mit einem privaten GitHub-Bereich ab. */
'use strict';
{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const NAMEN = {karl: 'Karl', sebastian: 'Sebastian'};
const name = s => NAMEN[s] || 'Unbekannt';
const ARTEN = ['Ansitz', 'Pirsch', 'Riegeljagd', 'Treibjagd', 'Lockjagd', 'Fallenjagd', 'Reviergang'];
const WILD = {
  Rehwild: ['Rehbock', 'Rehgeiß', 'Schmalgeiß', 'Rehkitz'],
  Rotwild: ['Rothirsch', 'Rottier', 'Schmaltier', 'Rotwildkalb'],
  Schwarzwild: ['Keiler', 'Bache', 'Überläufer', 'Frischling'],
  'Gams, Muffel, Damwild': ['Gamsbock', 'Gamsgeiß', 'Gamskitz', 'Muffelwidder', 'Muffelschaf', 'Damhirsch', 'Damtier'],
  Raubwild: ['Fuchs', 'Dachs', 'Steinmarder', 'Baummarder', 'Goldschakal', 'Waschbär', 'Marderhund'],
  Niederwild: ['Feldhase', 'Wildkaninchen', 'Murmeltier', 'Fasan', 'Rebhuhn', 'Stockente', 'Ringeltaube', 'Waldschnepfe', 'Auerhahn', 'Birkhahn', 'Rabenkrähe', 'Elster'],
};
const ALLE_ARTEN = Object.values(WILD).flat();
const WETTER = ['Klar', 'Leicht bewölkt', 'Bedeckt', 'Nebel', 'Regen', 'Schneefall', 'Gewitter'];
const WIND = ['Windstill', 'Nord', 'Nordost', 'Ost', 'Südost', 'Süd', 'Südwest', 'West', 'Nordwest'];

/* Merkhilfen nur für dieses Gerät: Entwürfe, Beginn des Jagdjahrs, zuletzt gewählter Nutzer */
const merk = {
  lies(k, sonst) { try { return JSON.parse(localStorage.getItem('jagd.' + k)) ?? sonst; } catch { return sonst; } },
  setz(k, v) { try { localStorage.setItem('jagd.' + k, JSON.stringify(v)); } catch {} },
};

const S = {slot: null, liste: [], geladen: false, offen: 0, wer: 'alle', suche: '', zeige: 60, jahr: null, beginn: merk.lies('beginn', 1), entwuerfe: merk.lies('entwuerfe', {})};
let E = null;          // Eintrag im Formular
let offen = null;      // Id im Detailfenster
let sichert = false, gewarnt = null;

/* ---------- Datum ---------- */
const zwei = n => String(n).padStart(2, '0');
const datumVon = d => `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
const heute = () => datumVon(new Date());
const tag = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y || 2000, (m || 1) - 1, d || 1); };
const fmt = (s, o) => tag(s).toLocaleDateString('de-AT', o);
const stunden = e => {
  if (!e.von || !e.bis) return 0;
  const m = t => { const [h, x] = t.split(':').map(Number); return h * 60 + x; };
  let d = m(e.bis) - m(e.von); if (d < 0) d += 1440;
  return d / 60 || 0;
};
const jagdjahr = s => { const d = tag(s); return d.getMonth() + 1 >= S.beginn ? d.getFullYear() : d.getFullYear() - 1; };
const jahrname = j => S.beginn === 1 ? String(j) : `${j}/${zwei((j + 1) % 100)}`;

/* ---------- Texte ---------- */
const wildname = w => (w.art === 'anderes' ? w.frei : w.art) || 'Unbekanntes Wild';
const wieviel = w => (w.anzahl > 1 ? w.anzahl + ' × ' : '') + wildname(w);
const kopf = e => {
  const wild = e.wild || [], a = wild.filter(w => w.erlegt), b = wild.filter(w => !w.erlegt), t = [];
  if (a.length) t.push(a.map(wieviel).join(', ') + ' erlegt');
  if (b.length) t.push(b.map(wieviel).join(', ') + ' gesehen');
  return t.join(', ') || 'Kein Anblick';
};
const zeit = e => e.von && e.bis ? `${e.von}–${e.bis}` : e.von ? `ab ${e.von}` : e.bis ? `bis ${e.bis}` : '';

/* ---------- Neu seit dem letzten Besuch ---------- */
let grenze = merk.lies('gesehen', null) || new Date().toISOString(), weg = 0;
const gesehen = () => merk.setz('gesehen', new Date().toISOString());
/* jaeger: wer geschossen hat. autor: wer den Eintrag angelegt hat (fehlt bei älteren Einträgen) */
const autor = e => e.autor || e.jaeger;
const istNeu = e => !!S.slot && autor(e) !== S.slot && e.ankunft > grenze;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { weg = Date.now(); gesehen(); stoppeOrt(); return; }
  if (P.an && !$('karte').hidden) { starteOrt(); maleOrt(); }
  if (SZ.heute !== heute()) maleSchuss();
  if (!$('wetter').hidden && SO.heute !== heute()) sonneHeute();
  ladeWetter();
  if (weg && Date.now() - weg > 60000) { grenze = new Date(weg).toISOString(); maleListe(); }
});

/* ---------- Speicher am Gerät (IndexedDB) ----------
   eintraege {id, d, sha, stand:'ok'|'offen'|'weg', nr, gesendet, ankunft, wegAm}
   fotos     {id, stand:'entwurf'|'neu'|'ok'|'weg', sha}   bytes, klein {id, daten} */
let dbZusage = null;
const oeffneDb = () => dbZusage ??= new Promise((ja, nein) => {
  const r = indexedDB.open('jagdtagebuch', 1);
  r.onupgradeneeded = () => { for (const n of ['eintraege', 'fotos', 'bytes', 'klein']) r.result.createObjectStore(n, {keyPath: 'id'}); };
  r.onsuccess = () => { const d = r.result; d.onclose = () => { dbZusage = null; }; d.onversionchange = () => { d.close(); dbZusage = null; }; ja(d); };
  r.onerror = () => { dbZusage = null; nein(r.error); };
});
const bitte = r => new Promise((ja, nein) => { r.onsuccess = () => ja(r.result); r.onerror = () => nein(r.error); });
async function tx(namen, modus, tu) {
  for (let versuch = 0; ; versuch++) {
    try {
      const d = await oeffneDb();
      return await new Promise((ja, nein) => {
        const t = d.transaction(namen, modus); let wert, fehler;
        t.oncomplete = () => ja(wert);
        t.onabort = () => nein(fehler || t.error || new Error('Speicher abgebrochen'));
        Promise.resolve(tu(n => t.objectStore(n))).then(w => { wert = w; }, f => { fehler = f; try { t.abort(); } catch { nein(f); } });
      });
    } catch (f) {
      /* iOS trennt den Speicher manchmal im Hintergrund: einmal neu öffnen */
      if (versuch || !['InvalidStateError', 'UnknownError'].includes(f?.name)) throw f;
      dbZusage = null;
    }
  }
}
const alleVon = n => tx([n], 'readonly', s => bitte(s(n).getAll()));
const einVon = (n, id) => tx([n], 'readonly', s => bitte(s(n).get(id)));
const LAGER = ['fotos', 'bytes', 'klein'];
const wirfFoto = (s, id) => LAGER.forEach(n => s(n).delete(id));

/* ---------- GitHub ---------- */
const API = 'https://api.github.com';
const ORT = (location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] : 'test') + '/jagdtagebuch-daten';
let schluessel = merk.lies('schluessel', '');
class Halt extends Error { constructor(art, status) { super(art); this.art = art; this.status = status; } }

async function gh(pfad, {methode = 'GET', koerper, annahme = 'application/vnd.github+json', als = 'json', key = schluessel} = {}) {
  const stopp = new AbortController(), uhr = setTimeout(() => stopp.abort(), koerper || als === 'arrayBuffer' ? 120000 : 45000);
  try {
    let r;
    try {
      r = await fetch(`${API}/repos/${ORT}${pfad}`, {method: methode, cache: 'no-store', signal: stopp.signal, body: koerper && JSON.stringify(koerper),
        headers: {Authorization: 'Bearer ' + key, Accept: annahme, 'X-GitHub-Api-Version': '2022-11-28', ...(koerper && {'Content-Type': 'application/json'})}});
      if (r.ok) return await r[als]();
    } catch { throw new Halt('netz'); }
    const s = r.status;
    if (s === 401) throw new Halt('schluessel', s);
    if (s === 429 || (s === 403 && (r.headers.get('x-ratelimit-remaining') === '0' || r.headers.get('retry-after')))) throw new Halt('grenze', s);
    if (s === 403) throw new Halt('recht', s);
    if (s === 404) throw new Halt('fehlt', s);
    if (s === 409 || s === 422) throw new Halt('konflikt', s);
    throw new Halt('server', s);
  } finally { clearTimeout(uhr); }
}
const warte = ms => new Promise(ja => setTimeout(ja, ms));
/* GitHub nimmt Änderungen nur nacheinander an; schreibt der andere gerade, kommt 409 */
async function schreibe(pfad, methode, koerper) {
  for (let i = 0; ; i++) try { return await gh('/contents/' + pfad, {methode, koerper}); }
  catch (f) { if (f.status !== 409 || i > 1) throw f; await warte(700 + Math.random() * 900); }
}
const zu64 = b => new Promise((ja, nein) => { const l = new FileReader(); l.onload = () => ja(l.result.slice(l.result.indexOf(',') + 1)); l.onerror = () => nein(l.error); l.readAsDataURL(b); });
const KENNUNG = /^[\w-]{1,64}$/;
const gueltig = d => d && typeof d === 'object' && /^\d{4}-\d\d-\d\d$/.test(d.datum) ? {...d, wild: Array.isArray(d.wild) ? d.wild : [], fotos: (Array.isArray(d.fotos) ? d.fotos : []).filter(f => KENNUNG.test(f))} : null;
const holeEintrag = sha => gh('/git/blobs/' + sha, {annahme: 'application/vnd.github.raw+json', als: 'text'}).then(t => { try { return gueltig(JSON.parse(t)); } catch { return null; } });
async function jeweils(liste, n, tu) { const q = [...liste]; await Promise.all(Array.from({length: n}, async () => { while (q.length) await tu(q.shift()); })); }

/* ---------- Abgleich ---------- */
const A = {laeuft: false, nochmal: false, halt: 0, kopf: null, fehler: null, fotos: 0, uhr: 0, konflikte: 0};
const plane = ms => { clearTimeout(A.uhr); A.uhr = setTimeout(abgleich, ms); };
const frisch = r => !!r.sha && Date.now() - (r.gesendet || 0) < 120000;   // GitHub zeigt Neues manchmal verzögert

async function abgleich() {
  if (!schluessel) return;
  if (A.laeuft) { A.nochmal = true; return; }
  if (Date.now() < A.halt) { plane(A.halt - Date.now() + 100); return; }
  A.laeuft = true; A.nochmal = false; maleStand();
  try {
    await (navigator.locks ? navigator.locks.request('jagd-abgleich', runde) : runde());
    A.fehler = null; A.konflikte = 0; merk.setz('zuletzt', Date.now());
  } catch (f) {
    A.fehler = f.art || 'unbekannt'; A.kopf = null;
    if (!f.art) console.error(f);
    if (f.art === 'konflikt' && ++A.konflikte < 5) { A.fehler = null; plane(1500); }
  }
  A.laeuft = false; A.fotos = 0;
  await lade();
  if (A.nochmal) plane(200);
}
async function holeKopf() {
  try { return (await gh('/commits/HEAD', {annahme: 'application/vnd.github.sha', als: 'text'})).trim(); }
  catch (f) {
    if (![404, 409, 422].includes(f.status)) throw f;
    await gh('');            // Bereich vorhanden? Sonst Meldung „fehlt“
    return null;             // vorhanden, aber noch leer
  }
}
async function runde() {
  const kopf = await holeKopf();
  let eintraege = await alleVon('eintraege'), fotos = await alleVon('fotos');
  const fehlend = () => { const da = new Set(fotos.map(f => f.id)); return eintraege.filter(r => r.stand !== 'weg').flatMap(r => r.d.fotos).filter(f => !da.has(f)); };
  const offen = () => spielOffen() || Object.values(merk.lies('staende', {})).some(r => r.stand !== 'ok') || eintraege.some(r => r.stand !== 'ok') || fotos.some(f => f.stand === 'neu' || f.stand === 'weg');
  if (kopf && kopf === A.kopf && !offen() && !fehlend().length) return;

  const baum = kopf ? await gh(`/git/trees/${kopf}?recursive=1`) : {tree: []};
  const fernE = new Map(), fernF = new Map();
  for (const t of baum.tree) {
    const e = /^eintraege\/([\w-]+)\.json$/.exec(t.path), f = /^fotos\/([\w-]+)\.jpg$/.exec(t.path);
    if (e) fernE.set(e[1], t.sha); else if (f) fernF.set(f[1], t.sha);
  }
  /* GitHub-Bereich leer, hier aber Einträge: nicht löschen, sondern von diesem Gerät wiederherstellen */
  if (!fernE.size && eintraege.filter(r => r.stand === 'ok' && !frisch(r)).length > 1) {
    await tx(['eintraege', 'fotos'], 'readwrite', async s => {
      for (const r of await bitte(s('eintraege').getAll())) if (r.stand === 'ok') s('eintraege').put({...r, stand: 'offen', sha: null});
      for (const f of await bitte(s('fotos').getAll())) if (f.stand === 'ok' && !fernF.has(f.id)) s('fotos').put({...f, stand: 'neu', sha: null});
    });
    for (const [id, r] of Object.entries(merk.lies('staende', {}))) if (r.stand === 'ok') setzStand(id, c => ({...c, stand: 'offen', sha: null}));
    eintraege = await alleVon('eintraege'); fotos = await alleVon('fotos');
  }
  let geschrieben = false, unklar = !!baum.truncated;

  /* 1. Neue Fotos senden, danach Einträge */
  const gebraucht = new Set(eintraege.filter(r => r.stand === 'offen').flatMap(r => r.d.fotos));   // hat der andere eines davon gelöscht, wieder hochladen
  for (const f of fotos.filter(f => f.stand === 'neu' || (f.stand === 'ok' && f.sha && gebraucht.has(f.id) && !fernF.has(f.id)))) {
    let sha = fernF.get(f.id);
    if (!sha) {
      const b = await einVon('bytes', f.id);
      if (!b) { await tx(['fotos'], 'readwrite', s => { s('fotos').delete(f.id); }); continue; }
      try { sha = (await schreibe(`fotos/${f.id}.jpg`, 'PUT', {message: 'Foto', content: await zu64(new Blob([b.daten]))})).content.sha; geschrieben = true; }
      catch (x) { if (x.status !== 422) throw x; sha = null; }   // 422: ist schon dort
    }
    if (sha) fernF.set(f.id, sha);
    await tx(['fotos'], 'readwrite', async s => { const c = await bitte(s('fotos').get(f.id)); if (c) s('fotos').put({...c, sha, stand: c.stand === 'neu' ? 'ok' : c.stand}); });
  }
  for (const r of eintraege.filter(r => r.stand !== 'ok')) {
    const pfad = `eintraege/${r.id}.json`, fern = frisch(r) ? r.sha : fernE.get(r.id) || null, was = `${name(r.d.jaeger)}, ${r.d.datum}${r.d.geaendertVon && r.d.geaendertVon !== r.d.jaeger ? `, von ${name(r.d.geaendertVon)}` : ''}`;
    const setz = neu => tx(['eintraege'], 'readwrite', async s => { const c = await bitte(s('eintraege').get(r.id)); const n = c && neu(c); if (n) s('eintraege').put(n); else if (n === null) s('eintraege').delete(r.id); });
    try {
      /* Auf einem anderen Gerät inzwischen geändert? Dann gilt die spätere Fassung */
      if (fern && fern !== r.sha) {
        const dort = await holeEintrag(fern), hier = r.stand === 'weg' ? r.wegAm : r.d.geaendert;
        if (dort && r.stand !== 'weg' && dort.geaendert === hier) { fernE.set(r.id, fern); await setz(c => ({...c, sha: fern, gesendet: Date.now(), stand: c.nr === r.nr ? 'ok' : c.stand})); continue; }
        if (dort && String(dort.geaendert) > String(hier)) { await setz(c => c.nr === r.nr ? {...c, d: dort, sha: fern, stand: 'ok', wegAm: null} : undefined); continue; }
      }
      if (r.stand === 'weg') {
        if (fern) { try { await schreibe(pfad, 'DELETE', {message: 'Gelöscht: ' + was, sha: fern}); } catch (x) { if (x.status !== 404) throw x; } geschrieben = true; }
        fernE.delete(r.id);
        await setz(c => c.stand === 'weg' ? null : {...c, sha: null, gesendet: 0});
      } else {
        const {content} = await schreibe(pfad, 'PUT', {message: 'Eintrag: ' + was, content: await zu64(new Blob([JSON.stringify(r.d, null, 1)])), ...(fern && {sha: fern})});
        geschrieben = true; fernE.set(r.id, content.sha);
        await setz(c => ({...c, sha: content.sha, gesendet: Date.now(), stand: c.stand === 'offen' && c.nr === r.nr ? 'ok' : c.stand}));
      }
    } catch (x) { if (x.art === 'konflikt') await setz(c => ({...c, gesendet: 0})); throw x; }
  }
  const benutzt = new Set((await alleVon('eintraege')).filter(r => r.stand !== 'weg').flatMap(r => r.d.fotos));
  for (const f of fotos.filter(f => f.stand === 'weg')) {
    if (benutzt.has(f.id)) { await tx(['fotos'], 'readwrite', s => { s('fotos').put({...f, stand: 'ok'}); }); continue; }   // die Fassung des anderen gilt und zeigt es noch
    const sha = fernF.get(f.id) || f.sha;
    if (sha) try { await schreibe(`fotos/${f.id}.jpg`, 'DELETE', {message: 'Foto gelöscht', sha}); geschrieben = true; } catch (x) { if (![404, 422].includes(x.status)) throw x; }
    fernF.delete(f.id);
    await tx(LAGER, 'readwrite', async s => { if ((await bitte(s('fotos').get(f.id)))?.stand === 'weg') wirfFoto(s, f.id); });
  }

  /* 2. Einträge des anderen holen */
  const hier = new Map((await alleVon('eintraege')).map(r => [r.id, r])), holen = [], erst = !merk.lies('eingerichtet', false);
  for (const [id, sha] of fernE) {
    const c = hier.get(id);
    if (c && (c.stand !== 'ok' || c.sha === sha)) continue;
    if (c && frisch(c)) { unklar = true; continue; }
    holen.push([id, sha]);
  }
  await jeweils(holen, 6, async ([id, sha]) => {
    const d = await holeEintrag(sha); if (!d) return;
    await tx(['eintraege'], 'readwrite', async s => {
      const c = await bitte(s('eintraege').get(id));
      if (!c || c.stand === 'ok') s('eintraege').put({...c, id, d, sha, stand: 'ok', nr: c?.nr || 0, ankunft: c ? c.ankunft : erst ? '' : new Date().toISOString()});
    });
  });
  for (const c of hier.values()) if (c.stand === 'ok' && !fernE.has(c.id)) {
    if (unklar || frisch(c)) { unklar = true; continue; }
    await tx(['eintraege', ...LAGER], 'readwrite', async s => {
      if ((await bitte(s('eintraege').get(c.id)))?.stand !== 'ok') return;
      s('eintraege').delete(c.id); c.d.fotos.forEach(f => wirfFoto(s, f));
    });
  }
  merk.setz('eingerichtet', true);
  if (holen.length || hier.size !== fernE.size) await lade();

  const st = await gleicheStaende(baum.tree, unklar);
  geschrieben ||= st.geschrieben; unklar ||= st.unklar;

  /* 3. Fotos für unterwegs holen */
  eintraege = (await alleVon('eintraege')).sort((a, b) => b.d.datum.localeCompare(a.d.datum)); fotos = await alleVon('fotos');
  const laden = fehlend().filter(f => fernF.has(f)); A.fotos = laden.length; maleStand();
  await jeweils(laden, 3, async f => {
    const daten = await gh('/git/blobs/' + fernF.get(f), {annahme: 'application/vnd.github.raw+json', als: 'arrayBuffer'});
    await legFotoAb(f, daten, 'ok', fernF.get(f));
    A.fotos--; maleStand(); fuelle(document);
  });
  /* 4. Karten fürs Revier holen */
  if (kopf && !baum.truncated) await holeKarten(baum.tree);
  /* 5. Bestleistungen im Laufspiel; ein Fehler dabei hält das Tagebuch nicht auf */
  if (!baum.truncated) try { geschrieben = await gleicheSpiel(baum.tree) || geschrieben; } catch (f) { if (!f.art) console.error(f); unklar = true; }
  A.kopf = geschrieben || unklar ? null : kopf;
}

/* ---------- Fotos ---------- */
const SORTE = {type: 'image/jpeg'}, kleinUrl = new Map(), kleinZusage = new Map(); let grossUrls = [];
async function verkleinere(datei, kante, quadrat) {
  const url = URL.createObjectURL(datei);
  try {
    const bild = await new Promise((ja, nein) => { const x = new Image(); x.onload = () => ja(x); x.onerror = () => nein(new Error('Bild nicht lesbar')); x.src = url; });
    const b = bild.naturalWidth, h = bild.naturalHeight, c = document.createElement('canvas'), s = Math.min(b, h), f = Math.min(1, kante / Math.max(b, h));
    c.width = quadrat ? kante : Math.round(b * f); c.height = quadrat ? kante : Math.round(h * f);
    c.getContext('2d').drawImage(bild, ...(quadrat ? [(b - s) / 2, (h - s) / 2, s, s] : [0, 0, b, h]), 0, 0, c.width, c.height);
    return Uint8Array.from(atob(c.toDataURL('image/jpeg', .82).split(',')[1]), z => z.charCodeAt(0)).buffer;
  } finally { URL.revokeObjectURL(url); }
}
async function legFotoAb(id, daten, stand, sha = null) {
  const k = await verkleinere(new Blob([daten], SORTE), 204, true).catch(() => null);
  await tx(LAGER, 'readwrite', s => { s('bytes').put({id, daten}); if (k) s('klein').put({id, daten: k}); s('fotos').put({id, stand, sha}); });
}
const bildUrl = (lager, id) => einVon(lager, id).then(r => r ? URL.createObjectURL(new Blob([r.daten], SORTE)) : null, () => null);
function holeKlein(id) {
  if (!kleinZusage.has(id)) kleinZusage.set(id, bildUrl('klein', id).then(u => { if (u) kleinUrl.set(id, u); else kleinZusage.delete(id); return u; }));
  return kleinZusage.get(id);
}
function fuelle(wo) {
  for (const b of wo.querySelectorAll('img[data-klein]:not([src]),img[data-gross]:not([src])')) {
    const gross = b.dataset.gross;
    (gross ? bildUrl('bytes', gross) : holeKlein(b.dataset.klein)).then(u => {
      if (gross && u) { if (b.isConnected && !b.src) grossUrls.push(u); else { URL.revokeObjectURL(u); return; } }
      b.classList.toggle('fehlt', !u); if (u) b.src = u;
    });
  }
}
const klein = (id, alt) => `<img data-klein="${esc(id)}"${kleinUrl.has(id) ? ` src="${kleinUrl.get(id)}"` : ''} alt="${esc(alt)}">`;

/* ---------- Liste und Zustand ---------- */
async function lade() {
  const alle = await alleVon('eintraege');
  S.liste = alle.filter(r => r.stand !== 'weg' && r.d?.datum).map(r => ({...r.d, id: r.id, wartet: r.stand !== 'ok', ankunft: r.ankunft || ''}))
    .sort((a, b) => (b.datum + (b.von || '')).localeCompare(a.datum + (a.von || '')) || String(b.erstellt).localeCompare(String(a.erstellt)));
  S.offen = alle.filter(r => r.stand !== 'ok').length;
  S.geladen = S.liste.length > 0 || merk.lies('eingerichtet', false);
  maleListe(); maleStrecke(); maleStand();
  if (!document.hidden) gesehen();
}
const MELDUNG = {
  schluessel: 'GitHub nimmt den Zugangsschlüssel nicht mehr an. Er ist abgelaufen oder wurde gelöscht. Deine Einträge sind auf diesem Gerät sicher.',
  recht: 'Der Zugangsschlüssel darf nur lesen. Er braucht bei „Contents“ das Recht „Read and write“. Deine Einträge sind auf diesem Gerät sicher.',
  fehlt: `Der Speicherort ${ORT} ist mit diesem Schlüssel nicht erreichbar. Deine Einträge sind auf diesem Gerät sicher.`,
  unbekannt: 'Der Abgleich hat nicht geklappt, der nächste Versuch folgt von selbst.',
};
function maleStand() {
  const n = S.offen || 0, ohne = !navigator.onLine || A.fehler === 'netz', wie = n === 1 ? 'Ein Eintrag wird' : n + ' Einträge werden';
  const fest = MELDUNG[A.fehler];
  $('stand').innerHTML = fest ? `<div class="hinweis"><span>${esc(fest)}</span>${A.fehler === 'unbekannt' ? '' : '<div><button type="button" class="knopf" data-schluessel>Schlüssel eingeben</button></div>'}</div>` : '';
  $('abgleich').textContent = fest ? '' : ohne ? (n ? `Kein Netz. ${wie} gesendet, sobald du wieder Netz hast.` : 'Kein Netz. Du siehst den letzten Stand.')
    : A.fotos > 0 ? (A.fotos === 1 ? 'Ein Foto wird geladen …' : `${A.fotos} Fotos werden geladen …`) : !S.geladen ? 'Einträge werden geladen …' : A.laeuft && n ? `${wie} gesendet …`
    : A.fehler ? 'GitHub ist gerade nicht erreichbar, der nächste Versuch folgt von selbst.' : n ? `${wie} gleich gesendet.` : '';
  $('abgleich').hidden = !$('abgleich').textContent;
  const z = merk.lies('zuletzt', 0);
  $('zuletzt').textContent = (z ? `Zuletzt abgeglichen: ${new Date(z).toLocaleString('de-AT', {day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit'})}.` : 'Noch nie abgeglichen.') + (n ? ` ${n === 1 ? 'Ein Eintrag wartet' : n + ' Einträge warten'} noch.` : '');
  $('jetzt').disabled = A.laeuft;
}

/* ---------- Tagebuch ---------- */
function maleListe() {
  const q = S.suche.trim().toLowerCase();
  const treffer = S.liste.filter(e => (S.wer === 'alle' || e.jaeger === S.wer) &&
    (!q || [kopf(e), e.jagdart, e.ort, e.notiz, e.waffe, e.wetter, name(e.jaeger), fmt(e.datum, {day: 'numeric', month: 'long', year: 'numeric'})].join(' ').toLowerCase().includes(q)));
  const neue = S.liste.filter(istNeu);
  $('neues').hidden = !neue.length;
  if (neue.length) $('neues').textContent = `${neue.length === 1 ? 'Ein neuer Eintrag' : neue.length + ' neue Einträge'} von ${name(autor(neue[0]))}`;
  if (!treffer.length) {
    $('liste').innerHTML = !S.geladen ? '' : S.liste.length
      ? '<div class="leer"><h2>Nichts gefunden</h2><p>Ändere die Suche oder wähle „Alle“.</p></div>'
      : '<div class="leer"><h2>Noch kein Eintrag</h2><p>Tippe unten auf „Eintrag“ und halte euren ersten Ausgang fest. Datum und Jagdart reichen, alles andere ist freiwillig.</p></div>';
    return;
  }
  const monate = new Map();
  for (const e of treffer.slice(0, S.zeige)) {
    const m = fmt(e.datum, {month: 'long', year: 'numeric'});
    if (!monate.has(m)) monate.set(m, []);
    monate.get(m).push(e);
  }
  $('liste').innerHTML = [...monate].map(([m, es]) => `<h2>${esc(m)}</h2><ul>${es.map(e => `
    <li><button type="button" class="karte" data-id="${esc(e.id)}">
      <time datetime="${esc(e.datum)}"><b>${tag(e.datum).getDate()}</b>${esc(fmt(e.datum, {weekday: 'short'}))}</time>
      <span><strong>${istNeu(e) ? '<em>Neu</em>' : ''}${esc(kopf(e))}</strong><small>${esc([name(e.jaeger), e.jagdart, zeit(e)].filter(Boolean).join(' · '))}</small>${e.ort ? `<small>${esc(e.ort)}</small>` : ''}${e.wartet ? '<small class="wartet">Noch nicht gesendet</small>' : ''}</span>
      ${e.fotos?.length ? klein(e.fotos[0], '') : ''}
    </button></li>`).join('')}</ul>`).join('') +
    (treffer.length > S.zeige ? '<div class="reihe"><button type="button" class="knopf" id="mehr">Ältere Einträge zeigen</button></div>' : '');
  fuelle($('liste'));
}
function maleEntwuerfe() {
  $('entwuerfe').innerHTML = Object.values(S.entwuerfe).map(d => `<div class="hinweis"><span>Nicht gespeichert: ${esc(d.jagdart || 'Eintrag')}, ${esc(fmt(d.datum, {day: 'numeric', month: 'long'}))}</span>
    <div><button type="button" class="knopf still" data-weg="${esc(d.id)}">Verwerfen</button><button type="button" class="knopf" data-weiter="${esc(d.id)}">Fortsetzen</button></div></div>`).join('');
}

/* ---------- Strecke ---------- */
function maleStrecke() {
  const jahre = [...new Set([jagdjahr(heute()), ...S.liste.map(e => jagdjahr(e.datum))])].sort((a, b) => b - a);
  if (!jahre.includes(S.jahr)) S.jahr = jahre[0];
  $('jahr').innerHTML = jahre.map(j => `<option value="${j}"${j === S.jahr ? ' selected' : ''}>${jahrname(j)}</option>`).join('');
  $('beginn').value = S.beginn;
  const es = S.liste.filter(e => jagdjahr(e.datum) === S.jahr), arten = new Map(), summe = {karl: 0, sebastian: 0};
  for (const e of es) for (const w of e.wild || []) if (w.erlegt) {
    const n = Number(w.anzahl) || 1, z = arten.get(wildname(w)) || {karl: 0, sebastian: 0};
    if (e.jaeger in z) { z[e.jaeger] += n; summe[e.jaeger] += n; }
    arten.set(wildname(w), z);
  }
  const alle = summe.karl + summe.sebastian;
  $('z-aus').textContent = es.length;
  $('z-std').textContent = Math.round(es.reduce((s, e) => s + stunden(e), 0)).toLocaleString('de-AT');
  $('z-erl').textContent = alle;
  $('tabelle').innerHTML = arten.size ? `<table><thead><tr><th>Wildart</th><th>Karl</th><th>Sebastian</th><th>Gesamt</th></tr></thead>
    <tbody>${[...arten].sort((a, b) => (b[1].karl + b[1].sebastian) - (a[1].karl + a[1].sebastian) || a[0].localeCompare(b[0], 'de')).map(([a, z]) => `<tr><td>${esc(a)}</td><td>${z.karl || '–'}</td><td>${z.sebastian || '–'}</td><td>${z.karl + z.sebastian}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td>Summe</td><td>${summe.karl}</td><td>${summe.sebastian}</td><td>${alle}</td></tr></tfoot></table>`
    : `<p>Im Jagdjahr ${esc(jahrname(S.jahr))} ist noch nichts erlegt eingetragen.</p>`;
  $('csv').hidden = !es.length;
  $('wer-bin-ich').textContent = S.slot ? `Du bist als ${name(S.slot)} angemeldet. Ihr könnt beide alle Einträge ändern.` : '';
}
async function csv() {
  const z = v => { let t = String(v ?? ''); if (/^[=+\-@\t]/.test(t) && !/^-?\d+([.,]\d+)?$/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
  const zeilen = [['Datum', 'Von', 'Bis', 'Jäger', 'Jagdart', 'Revier/Stand', 'Wild', 'Anzahl', 'Erlegt', 'Gewicht kg', 'Klasse/Alter', 'Waffe', 'Entfernung m', 'Wetter', 'Wind', 'Temperatur', 'Notiz']];
  for (const e of S.liste.filter(e => jagdjahr(e.datum) === S.jahr).reverse())
    for (const w of e.wild?.length ? e.wild : [null])
      zeilen.push([fmt(e.datum, {day: '2-digit', month: '2-digit', year: 'numeric'}), e.von, e.bis, name(e.jaeger), e.jagdart, e.ort, w ? wildname(w) : '', w ? w.anzahl : '', w ? (w.erlegt ? 'ja' : 'nein') : '', w?.gewicht, w?.klasse, e.waffe, e.distanz, e.wetter, e.wind, e.temp, e.notiz]);
  const datei = new File(['\ufeff' + zeilen.map(r => r.map(z).join(';')).join('\r\n')], `Jagdtagebuch-${jahrname(S.jahr).replace('/', '-')}.csv`, {type: 'text/csv'});
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({files: [datei]})) {
    try { await navigator.share({files: [datei]}); } catch (f) { if (f?.name !== 'AbortError') toast('Die Datei konnte hier nicht gespeichert werden'); }
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(datei); a.download = datei.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

/* ---------- Sonne ----------
   Rechnet am Gerät, braucht kein Netz. Formeln nach NOAA: Oberrand der Sonne am freien Horizont (−0,833°). */
const HORN = {breite: 48.665, laenge: 15.656};
const uhrzeit = new Intl.DateTimeFormat('de-AT', {timeZone: 'Europe/Vienna', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
/* Ort der Sonne: Länge in der Ekliptik, Schiefe der Erdachse, Höhe über dem Äquator, Zeitgleichung in Minuten */
function sonnenort(ms) {
  const g = Math.PI / 180, T = (ms - Date.UTC(2000, 0, 1, 12)) / 3155760000000;
  const L = (280.46646 + T * (36000.76983 + T * 0.0003032)) * g, M = (357.52911 + T * (35999.05029 - T * 0.0001537)) * g, e = 0.016708634 - T * 0.000042037;
  const mitte = ((1.914602 - T * 0.004817) * Math.sin(M) + (0.019993 - T * 0.000101) * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M)) * g, knoten = (125.04 - 1934.136 * T) * g;
  const lang = L + mitte - (0.00569 + 0.00478 * Math.sin(knoten)) * g, schief = (23.439291 - 0.0130042 * T + 0.00256 * Math.cos(knoten)) * g, y = Math.tan(schief / 2) ** 2;
  const gleichung = 4 / g * (y * Math.sin(2 * L) - 2 * e * Math.sin(M) + 4 * e * y * Math.sin(M) * Math.cos(2 * L) - y * y / 2 * Math.sin(4 * L) - 1.25 * e * e * Math.sin(2 * M));
  return {lang, schief, hoehe: Math.asin(Math.sin(schief) * Math.sin(lang)), gleichung};
}
function sonne(datum) {
  const g = Math.PI / 180, [j, m, t] = datum.split('-').map(Number), mittag = Date.UTC(j, m - 1, t, 12) - HORN.laenge * 240000;
  return [-1, 1].map(seite => {
    let ms = mittag;
    for (let i = 0; i < 4; i++) {
      const {hoehe, gleichung} = sonnenort(ms), b = HORN.breite * g;
      const bogen = Math.acos((Math.sin(-0.833 * g) - Math.sin(b) * Math.sin(hoehe)) / (Math.cos(b) * Math.cos(hoehe))) / g;
      ms = mittag + (seite * bogen * 4 - gleichung) * 60000;
    }
    return uhrzeit.format(Math.round(ms / 60000) * 60000);
  });
}

/* ---------- Schusszeiten ----------
   NÖ Jagdverordnung § 22, NÖ Jagdgesetz § 95 Abs. 1 Z 3 und Verordnungen der BH Horn 5/2024, 11/2024, 4/2026, 7/2026.
   Zeitraum als MMTT-MMTT, erster und letzter Tag zählen mit (§ 22 Abs. 2). mehr = Zusatzregel: mit kurz gilt sie nur auf
   bestimmten Flächen, mit jahre nur in diesen Jagdjahren (Jagdjahr = Kalenderjahr, § 11). nacht = von der Nachtruhe ausgenommen. */
const SCHUSS_STAND = '2026-12-29';
const beiWein = (z, wann) => ({z, text: `Bei Weingärten (bis 200 m) ${wann}`, kurz: 'Nur bei Weingärten'});
const SCHUSS = [
  ['Rehwild', [
    {n: 'Älterer Bock', z: ['0516-1015']},
    {n: 'Jährling', z: ['0416-1015'], mehr: [beiWein('0401-0415', 'ab 1. April')]},
    {n: 'Schmalgeiß', z: ['0416-1231'], mehr: [beiWein('0401-0415', 'ab 1. April')]},
    {n: 'Geiß und Kitz', z: ['0816-1231']}]],
  ['Schwarzwild', [
    {n: 'Keiler, nichtführende Bache, Frischling', z: ['0101-1231'], nacht: 1},
    {n: 'Führende Bache', z: ['0716-0215'], nacht: 1}]],
  ['Hase und Kaninchen', [
    {n: 'Feldhase', z: ['1001-1231'], mehr: [{z: '0101-0131', jahre: [2025, 2027], text: 'Bezirk Horn: auf Wiederbewaldungsflächen bis 31. Jänner 2027', kurz: 'Nur auf Wieder\u00adbewaldung'}, beiWein('0101-0131', 'bis 31. Jänner')]},
    {n: 'Wildkaninchen', z: ['0101-1231']}]],
  ['Raubwild', [
    {n: 'Fuchs, Steinmarder, Waldiltis, Wiesel, Marderhund, Waschbär', z: ['0101-1231'], nacht: 1},
    {n: 'Dachs', z: ['0616-0131'], nacht: 1},
    {n: 'Edelmarder (Baummarder)', z: ['1101-0228'], nacht: 1},
    {n: 'Goldschakal', z: ['0701-0331'], nacht: 1}]],
  ['Rotwild', [
    {n: 'Hirsch der Altersklassen I und II', z: ['0801-1130']},
    {n: 'Hirsch der Altersklasse III', z: ['0801-1231']},
    {n: 'Schmalspießer und Schmaltier', z: ['0501-1231']},
    {n: 'Tier und Kalb', z: ['0701-1231']}]],
  ['Damwild', [
    {n: 'Hirsch', z: ['0901-0115']},
    {n: 'Schmalspießer und Schmaltier', z: ['0501-0115'], mehr: [{z: '0416-0430', jahre: [2026, 2028], text: 'Bezirk Horn: schon ab 16. April (bis 2028)'}]},
    {n: 'Tier und Kalb', z: ['0901-0115']}]],
  ['Muffelwild', [
    {n: 'Widder, Schaf und Lamm', z: ['0601-1231']},
    {n: 'Einjähriger Widder und Schmalschaf', z: ['0601-1231'], mehr: [{z: '0416-0531', jahre: [2026, 2028], text: 'Bezirk Horn: schon ab 16. April (bis 2028)'}]}]],
  ['Fasan, Rebhuhn, Taube, Schnepfe', [
    {n: 'Fasan', z: ['1001-1231']},
    {n: 'Rebhuhn', z: ['0921-1130']},
    {n: 'Ringeltaube', z: ['0901-0131']},
    {n: 'Türkentaube', z: ['0915-0131']},
    {n: 'Waldschnepfe', z: ['0916-1231'], nacht: 1}]],
  ['Enten und Gänse', [
    {n: 'Stockente', z: ['0901-1231'], nacht: 1},
    {n: 'Krick-, Knäk-, Pfeif-, Schnatter-, Spieß-, Löffel-, Tafel-, Reiher- und Schellente', z: ['1001-1231'], nacht: 1},
    {n: 'Graugans und Saatgans', z: ['0801-0131'], nacht: 1},
    {n: 'Nilgans', z: ['0101-1231'], nacht: 1},
    {n: 'Blässhuhn', z: ['0801-0229']}]],
  ['Krähenvögel im Bezirk Horn', [
    {n: 'Raben- und Nebelkrähe', z: ['0701-0331'], text: 'Nur im Rahmen des Kontingents'},
    {n: 'Raben- und Nebelkrähe aus Junggesellentrupps', z: ['0101-1231'], text: 'Nur im Rahmen des Kontingents'},
    {n: 'Elster und Eichelhäher', z: ['0801-0315'], text: 'Nur im Rahmen des Kontingents'}]],
  ['Gams, Sika und seltenes Wild', [
    {n: 'Gamsbock und Gamsgeiß der Altersklasse III', z: ['0701-1231']},
    {n: 'Andere Gamsgeiß und Gamskitz', z: ['0801-1231']},
    {n: 'Sikahirsch', z: ['0901-0115']},
    {n: 'Sika-Schmalspießer und -Schmaltier', z: ['0501-0115']},
    {n: 'Sikatier und Sikakalb', z: ['0701-0115']},
    {n: 'Steinwild', z: ['0801-1231']},
    {n: 'Murmeltier', z: ['0816-1031']},
    {n: 'Haselhahn', z: ['0901-1031']},
    {n: 'Rackelhahn', z: ['0501-0531', '1001-0328']}]],
];
const SZ = {tag: '', heute: ''};
const plusTage = (s, n) => { const d = tag(s); d.setDate(d.getDate() + n); return datumVon(d); };
const inZeit = (z, s) => { const [a, b] = z.split('-'), t = s.slice(5, 7) + s.slice(8); return a <= b ? t >= a && t <= b : t >= a || t <= b; };
const giltIm = (m, jahr) => !m.jahre || jahr >= m.jahre[0] && jahr <= m.jahre[1];
/* 'frei', 'zu' oder 'teils' (nur auf bestimmten Flächen, dann mit kurz) */
function schussArt(w, s) {
  if (w.z.some(z => inZeit(z, s))) return {art: 'frei'};
  const m = (w.mehr || []).filter(m => inZeit(m.z, s) && giltIm(m, +s.slice(0, 4)));
  return !m.length ? {art: 'zu'} : m.some(x => !x.kurz) ? {art: 'frei'} : {art: 'teils', kurz: m[0].kurz};
}
/* Letzter Tag mit demselben Stand, null = das ganze Jahr */
function schussBis(w, s) { const {art} = schussArt(w, s); for (let i = 1; i <= 366; i++) if (schussArt(w, plusTage(s, i)).art !== art) return plusTage(s, i - 1); return null; }
const zeitraum = z => z === '0101-1231' ? 'Ganzjährig' : z.split('-').map(t => t === '0229' ? 'Ende Februar' : fmt(`2027-${t.slice(0, 2)}-${t.slice(2)}`, {day: 'numeric', month: 'long'})).join(' bis ');
/* Eine Stunde vor Sonnenaufgang bis eine Stunde nach Sonnenuntergang */
const jagdlicht = s => sonne(s).map((u, i) => { const [h, m] = u.split(':'); return `${zwei(+h + (i ? 1 : -1))}:${m}`; });
const kurzTag = s => fmt(s, {day: 'numeric', month: 'long'});
function maleSchuss() {
  const da = heute(); if (SZ.heute !== da) SZ.tag = SZ.heute = da;
  const reh = SCHUSS[0][1], frei = reh.filter(w => schussArt(w, da).art === 'frei').flatMap(w => w.n.split(' und '));
  $('sz-reh').textContent = 'Rehwild heute: ' + (frei.length ? `${frei.length > 1 ? frei.slice(0, -1).join(', ') + ' und ' + frei.at(-1) : frei[0]} frei` : `Schonzeit bis ${kurzTag(reh.map(w => schussBis({z: w.z}, da)).sort()[0])}`);
  $('sz-licht').textContent = `Jagd bei Tag: ${jagdlicht(da).join(' bis ')} Uhr`;
  if ($('schuss').hidden) return;
  const s = SZ.tag, [a, b] = jagdlicht(s);
  $('sz-tag').value = s;
  $('sz-regel').innerHTML = `<b>${s === da ? 'Heute, ' : ''}${fmt(s, {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'})}: Jagd bei Tag von ${a} bis ${b} Uhr.</b> Das ist eine Stunde vor Sonnenaufgang bis eine Stunde nach Sonnenuntergang. Nachts darf nur bejagt werden, was mit „auch nachts“ markiert ist.`;
  $('sz-liste').innerHTML = SCHUSS.map(([g, arten]) => `<h2>${g}</h2><ul class="sz">${arten.map(w => {
    const {art, kurz} = schussArt(w, s), bis = art === 'teils' ? null : schussBis(w, s), nah = bis && bis <= plusTage(s, 14);
    const dazu = (w.mehr || []).filter(m => giltIm(m, +s.slice(0, 4) + (s.slice(5, 7) + s.slice(8) > m.z.slice(5) ? 1 : 0))).map(m => m.text);
    return `<li class="${art}"><span><b>${w.n}</b><small>${w.z.map(zeitraum).join(' und ')}${w.nacht ? ', auch nachts' : ''}</small>${[w.text, ...dazu].filter(Boolean).map(t => `<small>${t}</small>`).join('')}</span><span class="stand"><em>${kurz || (art === 'frei' ? 'Frei' : 'Schonzeit')}</em>${nah ? `<small>${bis === s ? 'letzter Tag' : `nur noch bis ${fmt(bis, {day: 'numeric', month: 'numeric'})}`}</small>` : ''}</span></li>`;
  }).join('')}</ul>`).join('');
  $('sz-quelle').innerHTML = `${da > plusTage(SCHUSS_STAND, 365) ? '<b>Diese Zeiten sind über ein Jahr alt. Bitte vor der Jagd im RIS prüfen.</b> ' : ''}Geprüft am ${fmt(SCHUSS_STAND, {day: 'numeric', month: 'long', year: 'numeric'})}. Quellen: <a href="https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrNO&amp;Gesetzesnummer=20001057" target="_blank" rel="noopener">NÖ Jagdverordnung § 22</a>, <a href="https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=LrNO&amp;Gesetzesnummer=20000559" target="_blank" rel="noopener">NÖ Jagdgesetz § 95</a>, Verordnungen der Bezirkshauptmannschaft Horn 5/2024, 11/2024, 4/2026 und 7/2026.`;
}

/* ---------- Mond ----------
   Rechnet am Gerät, braucht kein Netz. Formeln nach Meeus, „Astronomical Algorithms“, Kapitel 47 (größte Glieder). */
const MOND_L = [[0,0,1,0,6288774,-20905355],[2,0,-1,0,1274027,-3699111],[2,0,0,0,658314,-2955968],[0,0,2,0,213618,-569925],[0,1,0,0,-185116,48888],[0,0,0,2,-114332,-3149],[2,0,-2,0,58793,246158],[2,-1,-1,0,57066,-152138],[2,0,1,0,53322,-170733],[2,-1,0,0,45758,-204586],[0,1,-1,0,-40923,-129620],[1,0,0,0,-34720,108743],[0,1,1,0,-30383,104755],[2,0,0,-2,15327,10321],[0,0,1,2,-12528,0],[0,0,1,-2,10980,79661],[4,0,-1,0,10675,-34782],[0,0,3,0,10034,-23210],[4,0,-2,0,8548,-21636],[2,1,-1,0,-7888,24208],[2,1,0,0,-6766,30824],[1,0,-1,0,-5163,-8379],[1,1,0,0,4987,-16675],[2,-1,1,0,4036,-12831],[2,0,2,0,3994,-10445],[4,0,0,0,3861,-11650],[2,0,-3,0,3665,14403]];
const MOND_B = [[0,0,0,1,5128122],[0,0,1,1,280602],[0,0,1,-1,277693],[2,0,0,-1,173237],[2,0,-1,1,55413],[2,0,-1,-1,46271],[2,0,0,1,32573],[0,0,2,1,17198],[2,0,1,-1,9266],[0,0,2,-1,8822],[2,-1,0,-1,8216],[2,0,-2,-1,4324],[2,0,1,1,4200],[2,1,0,-1,-3359],[2,-1,-1,1,2463],[2,-1,0,1,2211],[2,-1,-1,-1,2065],[0,1,-1,-1,-1870],[4,0,-1,-1,1828],[0,1,0,1,-1794]];
function mondort(ms) {
  const g = Math.PI / 180, T = (ms + 69000 - Date.UTC(2000, 0, 1, 12)) / 3155760000000, E = 1 - 0.002516 * T;
  const D = (297.8501921 + 445267.1114034 * T) * g, M = (357.5291092 + 35999.0502909 * T) * g, N = (134.9633964 + 477198.8675055 * T) * g, F = (93.272095 + 483202.0175233 * T) * g, L = 218.3164477 + 481267.88123421 * T;
  const summe = (liste, tu, i) => liste.reduce((s, z) => s + z[i] * (z[1] ? E : 1) * tu(z[0] * D + z[1] * M + z[2] * N + z[3] * F), 0);
  const lang = (L + (summe(MOND_L, Math.sin, 4) + 3958 * Math.sin((119.75 + 131.849 * T) * g) + 1962 * Math.sin(L * g - F)) / 1e6) * g;
  const breit = (summe(MOND_B, Math.sin, 4) - 2235 * Math.sin(L * g) + 382 * Math.sin((313.45 + 481266.484 * T) * g)) / 1e6 * g;
  return {lang, breit, weite: 385000.56 + summe(MOND_L, Math.cos, 5) / 1000};
}
/* Höhe des Mondes über dem Auf- und Untergangspunkt in Horn */
function mondhoehe(ms) {
  const g = Math.PI / 180, {lang, breit, weite} = mondort(ms), {schief} = sonnenort(ms), b = HORN.breite * g;
  const auf = Math.atan2(Math.sin(lang) * Math.cos(schief) - Math.tan(breit) * Math.sin(schief), Math.cos(lang)), hoch = Math.asin(Math.sin(breit) * Math.cos(schief) + Math.cos(breit) * Math.sin(schief) * Math.sin(lang));
  const stern = (280.46061837 + 360.98564736629 * (ms - Date.UTC(2000, 0, 1, 12)) / 86400000 + HORN.laenge) * g;
  return Math.asin(Math.sin(b) * Math.sin(hoch) + Math.cos(b) * Math.cos(hoch) * Math.cos(stern - auf)) / g - (0.7275 * Math.asin(6378.14 / weite) / g - 0.5667);
}
/* Winkel zwischen Mond und Sonne: 0 Neumond, 90 erstes Viertel, 180 Vollmond, 270 letztes Viertel */
const mondwinkel = ms => { const w = (mondort(ms).lang - sonnenort(ms + 69000).lang) * 180 / Math.PI % 360; return w < 0 ? w + 360 : w; };
function mondlicht(ms) {
  const {lang, breit, weite} = mondort(ms), w = Math.acos(Math.cos(breit) * Math.cos(lang - sonnenort(ms).lang)), R = 149597870;
  return (1 + Math.cos(Math.atan2(R * Math.sin(w), weite - R * Math.cos(w)))) / 2;
}
const halbiere = (f, a, b) => { const vor = f(a) > 0; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (f(m) > 0 === vor) a = m; else b = m; } return b; };
/* Tagesbeginn in Österreich, auch an den Tagen der Zeitumstellung */
const tagBeginn = datum => { const [j, m, t] = datum.split('-').map(Number), ms = Date.UTC(j, m - 1, t); return ms - parseInt(uhrzeit.format(ms)) * 3600000; };
const tagDanach = (datum, n = 1) => { const [j, m, t] = datum.split('-').map(Number); return datumVon(new Date(j, m - 1, t + n)); };
const PHASEN = ['Neumond', 'Erstes Viertel', 'Vollmond', 'Letztes Viertel'];
/* Zeitpunkt, an dem der Mond die Phase n (0–3) erreicht, gesucht in [a, b] */
function phase(n, a, b) {
  const f = ms => { const w = (mondwinkel(ms) - n * 90 + 540) % 360 - 180; return w; };
  for (let ms = a; ms < b; ms += 21600000) { const e = Math.min(b, ms + 21600000), v = f(ms), z = f(e); if (v < 0 && z >= 0 && z - v < 90) return halbiere(f, ms, e); }
  return null;
}
function mond(datum, genau) {
  const a = tagBeginn(datum), b = tagBeginn(tagDanach(datum)), abend = a + 75600000, r = {licht: mondlicht(abend), zu: mondwinkel(abend) < 180, phase: null, auf: null, unter: null};
  for (let n = 0; n < 4; n++) { const p = phase(n, a, b); if (p) { r.phase = PHASEN[n]; r.wann = p; } }
  if (genau) for (let ms = a, v = mondhoehe(a); ms < b; ms += 900000) {
    const z = mondhoehe(Math.min(b, ms + 900000));
    if (v > 0 !== z > 0) { const p = halbiere(mondhoehe, ms, Math.min(b, ms + 900000)); r[z > 0 ? 'auf' : 'unter'] ??= uhrzeit.format(Math.min(b - 60000, Math.round(p / 60000) * 60000)); }
    v = z;
  }
  return r;
}
const mondBild = ({licht, zu}, px) => `<svg width="${px}" height="${px}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.500" fill="#3c4a45" stroke="#8d9a94" stroke-width=".8"/><path fill="#ffe7a3" d="M12 1.500A10.500 10.500 0 0 1 12 22.500A${Math.max(.01, Math.abs(1 - 2 * licht) * 10.5).toFixed(2)} 10.500 0 0 ${licht < .5 ? 0 : 1} 12 1.500z"${zu ? '' : ' transform="matrix(-1 0 0 1 24 0)"'}/></svg>`;
function maleMond() {
  const m = mond(SO.tag, true), a = tagBeginn(SO.tag), naechste = n => phase(n, a, a + 31 * 86400000);
  $('mo-bild').innerHTML = mondBild(m, 58);
  $('mo-name').textContent = m.phase ? `${m.phase} um ${uhrzeit.format(m.wann)}` : (m.zu ? 'Zunehmender Mond, ' : 'Abnehmender Mond, ') + Math.round(m.licht * 100) + ' %';
  $('mo-zeiten').textContent = `Aufgang ${m.auf || 'keiner'}, Untergang ${m.unter || 'keiner'}`;
  $('mo-naechste').textContent = [2, 0].map(n => [n, naechste(n)]).filter(([, p]) => p).sort((x, y) => x[1] - y[1]).map(([n, p]) => `${PHASEN[n]} ${tagKurz.format(p)}`).join(', ');
}
const tagKurz = new Intl.DateTimeFormat('de-AT', {timeZone: 'Europe/Vienna', day: 'numeric', month: 'numeric'}), tagName = new Intl.DateTimeFormat('de-AT', {timeZone: 'Europe/Vienna', weekday: 'short'});

/* ---------- Wetter ----------
   Freie Daten von GeoSphere Austria, ohne Anmeldung. Übertragen wird nur ein auf rund einen Kilometer gerundeter Ort.
   Die letzten Werte bleiben am Gerät und werden ohne Netz mit ihrer Uhrzeit gezeigt. */
const GEO = 'https://dataset.api.hub.geosphere.at/v1/', W = {laeuft: false, zuletzt: 0, fehler: false};
async function geo(pfad) {
  const stopp = new AbortController(), uhr = setTimeout(() => stopp.abort(), 20000);
  try {
    const r = await fetch(GEO + pfad, {cache: 'no-store', signal: stopp.signal}); if (!r.ok) throw new Error('Wetterdienst ' + r.status);
    const d = await r.json(), p = d.features[0].properties.parameters;
    return {t: d.timestamps.map(z => Date.parse(z.replace('+00:00', 'Z'))), ...Object.fromEntries(Object.keys(p).map(k => [k, p[k].data]))};
  } finally { clearTimeout(uhr); }
}
async function holeWetter() {
  if (W.laeuft || Date.now() - W.zuletzt < 60000) return;
  W.laeuft = true;
  const u = (await lager().then(c => c.match('karten/revier.json')).then(r => r?.json()).catch(() => null))?.ursprung || {lat: HORN.breite, lon: HORN.laenge};
  const ort = `lat_lon=${u.lat.toFixed(2)},${u.lon.toFixed(2)}`, z = ms => new Date(ms).toISOString().slice(0, 16), jetzt = Date.now();
  const teile = await Promise.allSettled([
    geo(`station/historical/tawes-v1-10min?parameters=TL,RR,FFAM,FFX,DD&station_ids=11297&start=${z(jetzt - 86400000)}&end=${z(jetzt)}`),
    geo(`timeseries/forecast/nowcast-v1-15min-1km?parameters=rr&${ort}`),
    geo(`timeseries/forecast/ensemble-v2-1h-1km?parameters=2t_p50,tp_p50,tp_p90,sf_p50,tcc_p50,10u_p50,10v_p50&${ort}`)]);
  const w = merk.lies('wetter', {});
  teile.forEach((x, i) => { if (x.status === 'fulfilled') w[['station', 'bald', 'stunden'][i]] = x.value; });
  merk.setz('wetter', w);
  W.fehler = teile.some(x => x.status === 'rejected'); W.laeuft = false; if (!W.fehler) W.zuletzt = Date.now();
  maleWetter();
}
const zahl = (n, k = 0) => n.toLocaleString('de-AT', {minimumFractionDigits: k, maximumFractionDigits: k});
/* Pfeil zeigt, wohin der Wind weht */
const pfeil = grad => `<svg class="i pfeil" style="transform:rotate(${Math.round(grad + 180)}deg)" aria-hidden="true"><use href="#i-pfeil"/></svg>`;
function maleWetter() {
  if (!$('karte').hidden) maleWind();
  const {station: s, bald: b, stunden: v} = merk.lies('wetter', {}), jetzt = Date.now();
  let i = s ? s.TL.findLastIndex(x => x != null) : -1;
  $('w-zahlen').hidden = i < 0;
  if (i >= 0) {
    const alt = jetzt - s.t[i] > 3600000, tag = datumVon(new Date(s.t[i])) === heute() ? '' : tagKurz.format(s.t[i]) + ', ';
    $('w-stand').textContent = (alt || W.fehler ? 'Gerade keine neuen Werte. ' : '') + `Stand ${tag}${uhrzeit.format(s.t[i])}`;
    $('w-stand').classList.toggle('alt', alt);
    $('w-temp').textContent = zahl(s.TL[i], 1);
    const grad = s.DD[i], still = s.FFAM[i] == null || s.FFAM[i] < .3;
    $('w-wind').innerHTML = (s.FFAM[i] == null ? '–' : zahl(s.FFAM[i] * 3.6)) + (still || grad == null ? '' : ' ' + pfeil(grad));
    $('w-richtung').innerHTML = 'km/h ' + (still || grad == null ? 'Wind' : `aus ${WIND[Math.round(grad / 45) % 8 + 1]}`) + (s.FFX[i] == null ? '' : `, Böen ${zahl(s.FFX[i] * 3.6)}`);
    $('w-nass').textContent = zahl(s.RR.reduce((a, x) => a + (x || 0), 0), 1);
  } else $('w-stand').textContent = W.fehler ? 'Wetter braucht Netz. Sonne und Mond funktionieren auch ohne.' : 'Wetter wird geladen …';

  /* Nächste drei Stunden in Viertelstunden */
  const k = (b?.t || []).map((t, n) => [t, b.rr[n] || 0]).filter(([t]) => t > jetzt), erster = k.find(([, m]) => m >= .05), summe = k.reduce((a, [, m]) => a + m, 0);
  $('w-regen').hidden = !k.length; $('w-balken').hidden = !erster;
  if (k.length) {
    const bis = uhrzeit.format(k.at(-1)[0]);
    $('w-regen').textContent = !erster ? `Kein Niederschlag bis ${bis}` : `Niederschlag ${erster === k[0] ? 'jetzt' : 'ab ' + uhrzeit.format(erster[0] - 900000)}, bis ${bis} zusammen ${zahl(summe, 1)} mm`;
    const hoch = Math.max(1, ...k.map(([, m]) => m));
    $('w-balken').style.gridTemplateColumns = `repeat(${k.length},1fr)`;
    $('w-balken').innerHTML = k.map(([, m]) => `<i style="height:${Math.round(m / hoch * 64)}px"></i>`).join('') + k.map(([t], n) => `<small>${n % 4 ? '' : uhrzeit.format(t - 900000)}</small>`).join('');
  }

  /* Vorhersage Stunde für Stunde */
  let tag = '';
  $('w-kopf').hidden = !v || v.t.at(-1) < jetzt;
  $('w-streifen').innerHTML = (v?.t || []).map((t, n) => {
    if (t < jetzt - 1800000) return '';
    const name = tagName.format(t), neu = name !== tag; tag = name;
    const mm = v.tp_p50[n] || 0, viel = v.tp_p90[n] || 0, wolken = v.tcc_p50[n], u = v['10u_p50'][n], w = v['10v_p50'][n], grad = Math.atan2(-u, -w) * 180 / Math.PI, d = datumVon(new Date(t)), [auf, unter] = sonne(d), hell = uhrzeit.format(t) > auf && uhrzeit.format(t) < unter;
    const bild = mm >= .1 ? (v.sf_p50[n] > mm / 2 ? 'schnee' : 'regen') : wolken > 60 ? 'wolke' : hell ? (wolken > 25 ? 'wetter' : 'sonne') : 'nacht';
    return `<div><span class="tag">${neu ? name : '&nbsp;'}</span><span>${uhrzeit.format(t)}</span><svg class="i"><use href="#i-${bild}"/></svg><b>${zahl(v['2t_p50'][n]).replace('-', '−').replace(/^−0$/, '0')}°</b><span class="nass">${mm >= .05 ? zahl(mm, 1) + ' mm' : viel >= .2 ? 'bis ' + zahl(viel, 1) : ''}</span><span>${pfeil(grad)} ${zahl(Math.hypot(u, w) * 3.6)}</span></div>`;
  }).join('');
}

/* ---------- Wind für die Hochstände ----------
   Je Hochstand steht in wind, aus welchen Richtungen der Wind kommen darf: 0 = Nord, im Uhrzeigersinn bis 7 = Nordwest.
   „Jetzt“ ist die Messung in Horn, solange sie frisch ist, sonst gilt die Vorhersage fürs Revier. */
const KW = {zeit: 0, wind: null, html: ''};
const sektor = grad => Math.round((grad % 360 + 360) % 360 / 45) % 8;
const guteWinde = d => Array.isArray(d.wind) ? d.wind.filter(n => Number.isInteger(n) && n >= 0 && n < 8) : [];
function windUm() {
  const {station: s, stunden: v} = merk.lies('wetter', {}), jetzt = Date.now();
  if (KW.zeit < jetzt - 1800000) KW.zeit = 0;
  const i = s && !KW.zeit ? s.FFAM.findLastIndex(x => x != null) : -1;
  if (i >= 0 && jetzt - s.t[i] < 3600000) return {grad: s.DD[i], kmh: s.FFAM[i] * 3.6, woher: `Gemessen in Horn um ${uhrzeit.format(s.t[i])}`};
  const n = (v?.t || []).findIndex(t => Math.abs(t - (KW.zeit || jetzt)) <= 1800000), a = v?.['10u_p50'][n], b = v?.['10v_p50'][n];
  return a == null || b == null ? null : {grad: Math.atan2(-a, -b) * 180 / Math.PI, kmh: Math.hypot(a, b) * 3.6, woher: 'Vorhersage fürs Revier'};
}
/* 'gut', 'schlecht', 'schwach' (unter 3 km/h dreht der Wind leicht) oder null = nichts hinterlegt oder keine Werte */
const passtWind = (gut, w) => !gut.length || !w ? null : w.grad == null || w.kmh < 3 ? 'schwach' : gut.includes(sektor(w.grad)) ? 'gut' : 'schlecht';
const zeitName = t => { if (!t) return 'Jetzt'; const d = datumVon(new Date(t)); return `${d === heute() ? 'Heute' : d === plusTage(heute(), 1) ? 'Morgen' : tagName.format(t)} ${uhrzeit.format(t)}`; };
function maleWind() {
  $('k-wind').hidden = !K.d; if (!K.d) return;
  const w = KW.wind = windUm(), stunden = (merk.lies('wetter', {}).stunden?.t || []).filter(t => t > Date.now());
  const html = [0, ...stunden].map(t => `<option value="${t}">${zeitName(t)}</option>`).join('');
  if (html !== KW.html) $('k-zeit').innerHTML = KW.html = html;
  $('k-zeit').value = KW.zeit; $('k-zeit').hidden = !stunden.length;
  $('k-richtung').innerHTML = !w ? 'Kein aktueller Wind' : w.grad == null || w.kmh < 1 ? 'Windstill' : `${pfeil(w.grad)} Aus ${WIND[sektor(w.grad) + 1]}, ${zahl(w.kmh)} km/h`;
  $('k-woher').textContent = w ? w.woher : W.fehler ? 'Dafür braucht es Netz' : 'Wird geladen …';
  const alle = Object.values(K.staende).filter(r => r.stand !== 'weg').map(r => r.d), mit = alle.filter(d => guteWinde(d).length), gut = mit.filter(d => passtWind(guteWinde(d), w) === 'gut').map(d => d.name).sort((a, b) => a.localeCompare(b, 'de', {numeric: true}));
  $('k-passt').hidden = !alle.length || !w;
  $('k-passt').textContent = !mit.length ? 'Tippe einen Hochstand an und trag den guten Wind ein.' : w && passtWind([0], w) === 'schwach' ? 'Zu schwach für eine sichere Richtung.'
    : !gut.length ? 'Kein Hochstand passt.' : 'Passt: ' + (gut.length > 4 ? gut.slice(0, 3).join(', ') + ` und ${gut.length - 3} weitere` : gut.length > 1 ? gut.slice(0, -1).join(', ') + ' und ' + gut.at(-1) : gut[0]);
  if ($('hochstand').open) maleRose();
  male();
}
const gewaehlteWinde = () => [...$('h-rose').querySelectorAll('input:checked')].map(i => +i.value).sort();
function maleRose() {
  const w = KW.wind, still = !w || w.grad == null || w.kmh < 1, p = passtWind(gewaehlteWinde(), w), wann = zeitName(KW.zeit);
  $('h-pfeil').innerHTML = still ? '' : pfeil(w.grad);
  $('h-passt').textContent = !w ? '' : still ? `${wann}: windstill` : `${wann}: Wind aus ${WIND[sektor(w.grad) + 1]}${{gut: ', passt', schlecht: ', passt nicht', schwach: ', zu schwach für eine sichere Richtung'}[p] || ''}`;
}

function zeigeWetter() { maleWetter(); holeWetter().catch(f => { W.laeuft = false; console.error(f); }); }
/* Bei jedem Öffnen, egal welcher Reiter offen ist: so sind Wetter und Wind im Revier auch ohne Netz da */
function ladeWetter() { if (S.slot) zeigeWetter(); }
setInterval(() => { if (!document.hidden && !($('wetter').hidden && $('karte').hidden)) zeigeWetter(); }, 300000);

const SO = {tag: '', monat: '', heute: ''};
function sonneHeute() { SO.tag = SO.heute = heute(); SO.monat = SO.tag.slice(0, 7); maleSonne(); }
function maleSonne() {
  const [auf, unter] = sonne(SO.tag), [j, m] = SO.monat.split('-').map(Number);
  $('so-tag').value = SO.tag;
  $('so-name').textContent = (SO.tag === heute() ? 'Heute, ' : '') + fmt(SO.tag, {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'});
  $('so-auf').textContent = auf; $('so-unter').textContent = unter;
  $('so-jagd').innerHTML = `Jagd bei Tag: ${jagdlicht(SO.tag).join(' bis ')} Uhr. <a href="#schuss">Schusszeiten ansehen</a>`;
  maleMond();
  $('so-monat').textContent = fmt(SO.monat + '-01', {month: 'long', year: 'numeric'});
  /* Letzter Sonntag im März und Oktober: Uhren werden umgestellt */
  const umstellung = d => d.getDay() === 0 && d.getDate() > 24 ? {2: 'Sommerzeit beginnt', 9: 'Sommerzeit endet'}[d.getMonth()] : '';
  $('so-tabelle').innerHTML = `<table><thead><tr><th>Tag</th><th>Sonne auf</th><th>unter</th><th>Mond</th></tr></thead><tbody>${Array.from({length: new Date(j, m, 0).getDate()}, (_, i) => {
    const d = new Date(j, m - 1, i + 1), s = datumVon(d), [a, u] = sonne(s), mo = mond(s), hinweis = umstellung(d) || mo.phase || '';
    return `<tr data-tag="${s}"${s === SO.tag ? ' class="gewaehlt"' : ''}><td>${fmt(s, {weekday: 'short'})}, ${i + 1}.${hinweis ? `<small>${hinweis}</small>` : ''}</td><td>${a}</td><td>${u}</td><td>${mondBild(mo, 22)}${Math.round(mo.licht * 100)} %</td></tr>`;
  }).join('')}</tbody></table>`;
}
const blaettere = n => { const [j, m] = SO.monat.split('-').map(Number); SO.monat = datumVon(new Date(j, m - 1 + n, 1)).slice(0, 7); maleSonne(); };

/* ---------- Karte ----------
   Grenzen, Hochstände und Luftbilder liegen nur im privaten Bereich (karten/) und werden am Gerät abgelegt.
   Gerechnet wird in Metern ab einem Ursprung: x nach Osten, y nach Süden. s = Bildpunkte je Meter. */
const K = {d: null, bilder: new Map(), wahl: merk.lies('karte', ''), x: 0, y: 0, s: 0, b: 0, h: 0, dpr: 1, plan: 0, staende: merk.lies('staende', {})};
const lager = () => caches.open('jagd-karten');
async function holeKarten(baum) {
  const c = await lager(), hat = merk.lies('kartenstand', {}), fern = new Map();
  for (const t of baum) { const m = /^karten\/([\w-]+\.(?:json|jpg))$/.exec(t.path); if (m) fern.set(m[1], t.sha); }
  for (const [n, sha] of [...fern].sort((a, b) => b[0].endsWith('.json') - a[0].endsWith('.json'))) {
    if (hat[n] === sha && await c.match('karten/' + n)) continue;
    await c.put('karten/' + n, new Response(await gh('/git/blobs/' + sha, {annahme: 'application/vnd.github.raw+json', als: 'arrayBuffer'})));
    hat[n] = sha; merk.setz('kartenstand', hat);
    if (!$('karte').hidden) await ladeKarte();
  }
  for (const n in hat) if (!fern.has(n)) { await c.delete('karten/' + n); delete hat[n]; merk.setz('kartenstand', hat); }
}
async function ladeKarte() {
  const c = await lager(), stand = merk.lies('kartenstand', {}), d = await c.match('karten/revier.json').then(r => r?.json()).catch(() => null);
  K.d = d?.karten?.length ? d : null;
  $('k-leer').hidden = !!K.d; $('k-fuss').hidden = $('k-zoom').hidden = $('k-setzen').hidden = !K.d;
  maleWind();
  if (!K.d) return;
  $('k-quelle').textContent = d.quelle || '';
  if (!d.karten.some(k => k.id === K.wahl)) K.wahl = d.karten[0].id;
  $('k-wahl').innerHTML = d.karten.map(k => `<label><input type="radio" name="karte" value="${esc(k.id)}"${k.id === K.wahl ? ' checked' : ''}><span>${esc(k.name)}</span></label>`).join('');
  messe();
  for (const {bild} of d.karten) {
    if (K.bilder.get(bild)?.sha === stand[bild]) continue;
    const r = await c.match('karten/' + bild); if (!r) continue;
    const x = new Image(); x.onload = male; x.src = URL.createObjectURL(await r.blob());
    K.bilder.set(bild, {sha: stand[bild], x});
  }
}
const breite = k => k.rahmen[2] - k.rahmen[0];
const passt = ({ziel: [l, o, r, u]}) => Math.min(K.b / (r - l), K.h / (u - o));
const groesste = () => K.d.karten.reduce((a, b) => breite(b) > breite(a) ? b : a);
/* Größe der Zeichenfläche übernehmen; beim ersten Mal den gewählten Ausschnitt zeigen */
function messe() {
  const c = $('k-bild'), b = c.clientWidth, h = c.clientHeight, dpr = Math.min(devicePixelRatio || 1, 3);
  if (!b || !h) return;
  if (b !== K.b || h !== K.h || dpr !== K.dpr) { Object.assign(K, {b, h, dpr}); c.width = Math.round(b * dpr); c.height = Math.round(h * dpr); }
  if (K.d && !K.s) zeigeKarte(K.wahl); else begrenze();
}
function zeigeKarte(id) {
  const k = K.d.karten.find(k => k.id === id), [l, o, r, u] = k.ziel;
  K.wahl = id; merk.setz('karte', id);
  Object.assign(K, {x: (l + r) / 2, y: (o + u) / 2, s: passt(k)});
  begrenze();
}
function begrenze() {
  if (!K.d || !K.b) return;
  const g = groesste(), [l, o, r, u] = g.rahmen;
  K.s = Math.min(10, Math.max(passt(g), K.s));
  /* Der Rand des Luftbilds bleibt außerhalb des Bildschirms, solange es groß genug ist */
  const halt = (v, a, b, halb) => b - a <= 2 * halb ? (a + b) / 2 : Math.min(b - halb, Math.max(a + halb, v));
  K.x = halt(K.x, l, r, K.b / 2 / K.s); K.y = halt(K.y, o, u, K.h / 2 / K.s);
  male();
}
const schiebe = (dx, dy) => { K.x -= dx / K.s; K.y -= dy / K.s; begrenze(); };
function zoome(f, px = K.b / 2, py = K.h / 2) {
  if (!K.d) return;
  const s = Math.min(10, Math.max(passt(groesste()), K.s * f)), dx = px - K.b / 2, dy = py - K.h / 2;
  K.x += dx / K.s - dx / s; K.y += dy / K.s - dy / s; K.s = s; begrenze();
}
const male = () => { K.plan ||= requestAnimationFrame(() => { K.plan = 0; zeichne(); }); };
/* GPS-Ort in Meter ab Ursprung */
function inMeter({lat, lon}) {
  const {lat: a, lon: b} = K.d.ursprung, g = Math.PI / 180, umfang = 40075016.686 * Math.cos(a * g), m = w => Math.asinh(Math.tan(w * g)) / (2 * Math.PI);
  return [(lon - b) / 360 * umfang, (m(a) - m(lat)) * umfang];
}
function zeichne() {
  if (!K.d || !K.b) return;
  const x = $('k-bild').getContext('2d'), X = v => (v - K.x) * K.s + K.b / 2, Y = v => (v - K.y) * K.s + K.h / 2;
  x.setTransform(K.dpr, 0, 0, K.dpr, 0, 0); x.clearRect(0, 0, K.b, K.h);
  for (const k of [...K.d.karten].sort((a, b) => breite(b) - breite(a))) {
    const b = K.bilder.get(k.bild)?.x, [l, o, r, u] = k.rahmen;
    if (b?.complete && b.naturalWidth) x.drawImage(b, X(l), Y(o), (r - l) * K.s, (u - o) * K.s);
  }
  const linie = (ringe, farbe, dicke, fuellung) => {
    x.beginPath();
    for (const r of ringe) { r.forEach(([a, b], i) => i ? x.lineTo(X(a), Y(b)) : x.moveTo(X(a), Y(b))); x.closePath(); }
    if (fuellung) { x.fillStyle = fuellung; x.fill(); }
    x.lineJoin = 'round'; x.strokeStyle = 'rgb(0 0 0/.55)'; x.lineWidth = dicke + 2.5; x.stroke(); x.strokeStyle = farbe; x.lineWidth = dicke; x.stroke();
  };
  const schrift = (t, a, b, gr) => { x.font = `700 ${gr}px "Hanken Grotesk",system-ui,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 3.5; x.strokeStyle = 'rgb(0 0 0/.75)'; x.strokeText(t, a, b); x.fillStyle = '#fff'; x.fillText(t, a, b); };
  const gs = K.d.grundstuecke || [];
  linie(K.d.grenze || [], '#ffe08a', 3);
  linie(gs.flatMap(g => g.ringe), '#ff6a1f', K.s > .4 ? 2 : 1.2, 'rgb(255 106 31/.1)');
  const belegt = [], frei = (a, b, w, h) => !belegt.some(([p, q, i, j]) => Math.abs(a - p) < (w + i) / 2 && Math.abs(b - q) < (h + j) / 2);
  const ich = P.ort && inMeter(P.ort);
  if (ich) { x.beginPath(); x.arc(X(ich[0]), Y(ich[1]), Math.max(8, P.ort.genau * K.s), 0, 7); x.fillStyle = 'rgb(26 115 232/.18)'; x.fill(); }
  for (const {d: h} of Object.values(K.staende).filter(r => r.stand !== 'weg')) {
    const m = inMeter(h), a = X(m[0]), b = Y(m[1]);
    if (a < -80 || b < -40 || a > K.b + 80 || b > K.h + 40) continue;
    x.beginPath(); x.arc(a, b, 14, 0, 7); x.fillStyle = '#14392c'; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke();
    x.beginPath(); x.moveTo(a - 6, b - 5); x.lineTo(a + 6, b - 7); x.moveTo(a - 4, b - 5); x.lineTo(a - 4, b); x.lineTo(a + 4, b); x.lineTo(a + 4, b - 6); x.moveTo(a - 3, b); x.lineTo(a - 5, b + 8); x.moveTo(a + 3, b); x.lineTo(a + 5, b + 8); x.moveTo(a - 4, b + 4); x.lineTo(a + 4, b + 4); x.lineCap = 'round'; x.stroke();
    belegt.push([a, b, 30, 30]);
    const p = passtWind(guteWinde(h), KW.wind);
    if (p === 'gut' || p === 'schlecht') {
      x.beginPath(); x.arc(a + 13, b - 12, 9, 0, 7); x.fillStyle = p === 'gut' ? '#1d8a4e' : '#c2371b'; x.fill(); x.stroke();
      x.beginPath(); if (p === 'gut') { x.moveTo(a + 9, b - 12); x.lineTo(a + 12, b - 9); x.lineTo(a + 17, b - 15); } else { x.moveTo(a + 10, b - 15); x.lineTo(a + 16, b - 9); x.moveTo(a + 16, b - 15); x.lineTo(a + 10, b - 9); } x.stroke();
    }
    if (K.s > .25) { schrift(h.name, a, b + 25, 14); belegt.push([a, b + 25, x.measureText(h.name).width, 16]); }
  }
  /* Grundstücksnummern nur dort, wo Platz ist – näher heran erscheinen alle */
  if (K.s > .8) for (const g of gs) { const a = X(g.mitte[0]), b = Y(g.mitte[1]); if (frei(a, b, 48, 16)) { schrift(g.nr, a, b, 13); belegt.push([a, b, 48, 16]); } }
  if (ich) { x.beginPath(); x.arc(X(ich[0]), Y(ich[1]), 8, 0, 7); x.fillStyle = '#1a73e8'; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 3; x.stroke(); }
  const m = [1000, 500, 200, 100, 50, 20, 10, 5].find(n => n * K.s <= 110) || 5;
  $('k-mass').style.width = m * K.s + 'px'; $('k-meter').textContent = m >= 1000 ? m / 1000 + ' km' : m + ' m';
}

/* ---------- Eigener Standort ----------
   Läuft nur, solange die Karte offen ist. Der Standort bleibt am Gerät, gesendet wird nur ein gespeicherter Hochstand. */
const P = {an: false, uhr: null, ort: null, zeigen: false, fehler: ''};
function starteOrt() {
  if (P.uhr !== null || !K.d) return;
  if (!navigator.geolocation) { P.fehler = 'Dieses Gerät gibt keinen Standort her.'; maleOrt(); return; }
  P.fehler = '';
  P.uhr = navigator.geolocation.watchPosition(({coords: c}) => {
    P.ort = {lat: c.latitude, lon: c.longitude, genau: Math.max(1, Math.round(c.accuracy))}; P.fehler = '';
    if (P.zeigen) { P.zeigen = false; zeigeOrt(); }
    maleOrt();
  }, f => {
    if (f.code === 1) { stoppeOrt(); P.an = false; P.fehler = 'Der Standort ist gesperrt. Erlaube ihn in den iPhone-Einstellungen unter „Datenschutz & Sicherheit“, „Ortungsdienste“, „Safari-Websites“ und öffne die App neu.'; }
    else if (!P.ort) P.fehler = 'Noch kein Standort. Unter freiem Himmel geht es schneller.';
    maleOrt();
  }, {enableHighAccuracy: true, maximumAge: 5000, timeout: 30000});
}
function stoppeOrt() { if (P.uhr !== null) navigator.geolocation.clearWatch(P.uhr); P.uhr = P.ort = null; }
/* Meter bis zum Kartenrand, 0 = auf der Karte */
function abseits(ort) {
  const [a, b] = inMeter(ort), [l, o, r, u] = groesste().rahmen;
  return Math.hypot(Math.max(l - a, 0, a - r), Math.max(o - b, 0, b - u));
}
function zeigeOrt() {
  if (!P.ort || abseits(P.ort)) return;
  [K.x, K.y] = inMeter(P.ort); K.s = Math.max(K.s, 1.2); begrenze();
}
const ortText = () => {
  if (P.fehler) return P.fehler;
  if (!P.ort) return 'Standort wird gesucht …';
  const w = abseits(P.ort);
  return w ? `Du bist außerhalb der Karte, rund ${zahl(Math.max(.1, w / 1000), w < 10000 ? 1 : 0)} km entfernt.` : `Standort auf ${P.ort.genau} m genau`;
};
function maleOrt() {
  $('k-ort').hidden = !P.an && !P.fehler; $('k-ort').textContent = ortText();
  if ($('hochstand').open) maleStandInfo();
  male();
}
function sucheOrt(zeigen) { P.an = true; P.zeigen = zeigen && !P.ort; if (zeigen) zeigeOrt(); starteOrt(); maleOrt(); }

/* ---------- Hochstände ----------
   Am Gerät: {id: {d: {name, lat, lon, genau, autor, erstellt, geaendert}, sha, stand: 'ok'|'offen'|'weg', nr, gesendet}}
   Auf GitHub je Hochstand eine Datei staende/<id>.json, damit sich beide Handys nicht in die Quere kommen. */
let hoch = null;       // Id im Hochstand-Fenster, '' = neuer
function setzStand(id, neu) {
  const s = merk.lies('staende', {}), n = neu(s[id]);
  if (n) s[id] = n; else delete s[id];
  merk.setz('staende', s); K.staende = s;
  if (!$('karte').hidden) maleWind();
  return JSON.stringify(merk.lies('staende', {})[id]) === JSON.stringify(n || undefined);   // false: Speicher voll
}
const holeStand = sha => gh('/git/blobs/' + sha, {annahme: 'application/vnd.github.raw+json', als: 'text'}).then(t => { try { const d = JSON.parse(t); return typeof d.name === 'string' && isFinite(d.lat) && isFinite(d.lon) ? d : null; } catch { return null; } });
async function gleicheStaende(baum, unklar) {
  const fern = new Map(); let geschrieben = false;
  for (const t of baum) { const m = /^staende\/([\w-]+)\.json$/.exec(t.path); if (m) fern.set(m[1], t.sha); }
  for (const [id, r] of Object.entries(merk.lies('staende', {}))) {
    if (r.stand === 'ok') continue;
    const sha = frisch(r) ? r.sha : fern.get(id) || null, pfad = `staende/${id}.json`, was = `${r.d.name}, von ${name(r.d.geaendertVon || r.d.autor)}`;
    if (sha && sha !== r.sha) {          // vom anderen geändert: die spätere Fassung gilt
      const dort = await holeStand(sha);
      if (dort && String(dort.geaendert) > String(r.stand === 'weg' ? r.wegAm : r.d.geaendert)) { setzStand(id, c => c.nr === r.nr ? {d: dort, sha, stand: 'ok', nr: c.nr} : c); continue; }
    }
    if (r.stand === 'weg') {
      if (sha) { try { await schreibe(pfad, 'DELETE', {message: 'Hochstand gelöscht: ' + was, sha}); } catch (x) { if (x.status !== 404) throw x; } geschrieben = true; }
      fern.delete(id); setzStand(id, c => c.nr === r.nr ? null : {...c, sha: null, gesendet: 0});
    } else {
      const {content} = await schreibe(pfad, 'PUT', {message: 'Hochstand: ' + was, content: await zu64(new Blob([JSON.stringify(r.d, null, 1)])), ...(sha && {sha})});
      geschrieben = true; fern.set(id, content.sha);
      setzStand(id, c => ({...c, sha: content.sha, gesendet: Date.now(), stand: c.nr === r.nr ? 'ok' : c.stand}));
    }
  }
  const hier = merk.lies('staende', {});
  for (const [id, sha] of fern) {
    const c = hier[id];
    if (c && (c.stand !== 'ok' || c.sha === sha)) continue;
    if (c && frisch(c)) { unklar = true; continue; }
    const d = await holeStand(sha);
    if (d) setzStand(id, c => !c || c.stand === 'ok' ? {d, sha, stand: 'ok', nr: c?.nr || 0} : c);
  }
  for (const [id, c] of Object.entries(hier)) if (c.stand === 'ok' && !fern.has(id)) {
    if (unklar || frisch(c)) unklar = true; else setzStand(id, c => c?.stand === 'ok' ? null : c);
  }
  return {geschrieben, unklar};
}
function oeffneStand(id) {
  const r = K.staende[hoch = id];
  $('h-titel').textContent = r ? 'Hochstand' : 'Hochstand speichern';
  $('h-name').value = r?.d.name || ''; $('h-weg').hidden = !r;
  const da = new Set(Object.values(K.staende).filter(x => x.stand !== 'weg').map(x => x.d.name));
  $('h-orte').innerHTML = r ? '' : [...new Set(S.liste.map(e => e.ort).filter(o => o && o.length <= 40 && !da.has(o)))].slice(0, 6).map(o => `<button type="button" data-wert="${esc(o)}">${esc(o)}</button>`).join('');
  const gut = guteWinde(r?.d || {}); $('h-rose').querySelectorAll('input').forEach(i => { i.checked = gut.includes(+i.value); });
  maleStandInfo(); maleRose(); $('hochstand').showModal(); $('hochstand').querySelector('.inhalt').scrollTop = 0;
}
function maleStandInfo() {
  const r = K.staende[hoch];
  $('h-info').textContent = !r ? ortText() + (P.ort?.genau > 25 && !abseits(P.ort) ? '. Warte kurz, dann wird es genauer.' : '')
    : `Gespeichert von ${name(r.d.autor)} am ${fmt(datumVon(new Date(r.d.erstellt)), {day: 'numeric', month: 'long', year: 'numeric'})}${r.d.genau ? `, auf ${r.d.genau} m genau` : ''}`;
  $('h-sichern').disabled = !r && (!P.ort || abseits(P.ort) > 0);
}
function sichereStand() {
  const wie = $('h-name').value.trim(), r = K.staende[hoch], jetzt = new Date().toISOString();
  if (!wie) { $('h-info').textContent = 'Bitte gib einen Namen ein.'; $('h-name').focus(); return; }
  if (!r && (!P.ort || abseits(P.ort))) { maleStandInfo(); return; }
  const wind = gewaehlteWinde(), d = r ? {...r.d, name: wie, wind, geaendert: jetzt, geaendertVon: S.slot} : {name: wie, lat: +P.ort.lat.toFixed(6), lon: +P.ort.lon.toFixed(6), genau: P.ort.genau, wind, autor: S.slot, erstellt: jetzt, geaendert: jetzt};
  if (!setzStand(hoch || neueId(), c => ({...(c || {sha: null}), d, stand: 'offen', nr: (c?.nr || 0) + 1}))) { $('h-info').textContent = 'Speichern hat nicht geklappt. Auf dem Gerät ist kein Platz mehr.'; return; }
  $('hochstand').close();
  toast(navigator.onLine ? 'Hochstand gespeichert' : 'Gespeichert, wird bei Netz gesendet');
  abgleich();
}
function loescheStand() {
  const id = hoch, alt = K.staende[id]; if (!alt) return;
  A.halt = Date.now() + 8500;            // bis „Rückgängig“ weg ist, wird nichts an GitHub gesendet
  setzStand(id, c => ({...c, stand: 'weg', wegAm: new Date().toISOString(), nr: (c.nr || 0) + 1}));
  $('hochstand').close(); plane(8600);
  toast('Hochstand gelöscht', () => {
    setzStand(id, c => ({...(c || alt), stand: c ? alt.stand : 'offen', nr: (alt.nr || 0) + 2}));
    A.halt = 0; toast('Hochstand ist wieder da'); abgleich();
  });
}
/* Hochstand unter dem Finger */
function standBei(px, py) {
  if (!K.d) return null;
  let bester = null, weite = 26;
  for (const [id, r] of Object.entries(K.staende)) if (r.stand !== 'weg') {
    const [a, b] = inMeter(r.d), w = Math.hypot((a - K.x) * K.s + K.b / 2 - px, (b - K.y) * K.s + K.h / 2 - py);
    if (w < weite) { weite = w; bester = id; }
  }
  return bester;
}

/* ---------- Detail ---------- */
function zeigeDetail(id) {
  const e = S.liste.find(x => x.id === id); if (!e) return;
  offen = id;
  $('d-titel').textContent = fmt(e.datum, {weekday: 'short', day: 'numeric', month: 'long', year: 'numeric'});
  const h = stunden(e), fakten = [[(e.wild || []).some(w => w.erlegt) ? 'Geschossen von' : 'Jäger', name(e.jaeger)], ['Jagdart', e.jagdart], ['Revier', e.ort],
    ['Zeit', zeit(e) + (h ? ` (${h.toLocaleString('de-AT', {maximumFractionDigits: 1})} Std.)` : '')],
    ...(e.wild || []).filter(w => w.erlegt && (w.gewicht || w.klasse)).map(w => [wildname(w), [w.gewicht && w.gewicht + ' kg', w.klasse].filter(Boolean).join(', ')]),
    ['Wetter', [e.wetter, e.temp && e.temp + ' °C'].filter(Boolean).join(', ')], ['Wind', e.wind], ['Waffe', e.waffe], ['Entfernung', e.distanz && e.distanz + ' m'],
    ['Eingetragen von', autor(e) !== e.jaeger && name(autor(e))], ['Geändert von', e.geaendertVon && e.geaendertVon !== autor(e) && name(e.geaendertVon)]];
  $('d-inhalt').innerHTML = (e.fotos?.length ? `<div class="bilder" tabindex="0" aria-label="Fotos">${e.fotos.map((f, i) => `<img data-gross="${esc(f)}" alt="Foto ${i + 1} von ${e.fotos.length}">`).join('')}</div>` : '') +
    `<h3>${esc(kopf(e))}</h3><dl>${fakten.filter(f => f[1]).map(f => `<dt>${esc(f[0])}</dt><dd>${esc(f[1])}</dd>`).join('')}</dl>${e.notiz ? `<p>${esc(e.notiz)}</p>` : ''}`;
  $('d-weg').hidden = ![autor(e), e.jaeger].includes(S.slot);
  fuelle($('d-inhalt'));
  if (!$('detail').open) $('detail').showModal();
  $('d-inhalt').scrollTop = 0;
}
async function loesche() {
  const id = offen; if (!id) return;
  $('d-weg').disabled = true;
  try {
    A.halt = Date.now() + 8500;      // bis „Rückgängig“ weg ist, wird nichts an GitHub gesendet
    const alt = await tx(['eintraege', 'fotos'], 'readwrite', async s => {
      const c = await bitte(s('eintraege').get(id)), f = [];
      for (const x of c.d.fotos) { const m = await bitte(s('fotos').get(x)) || {id: x, stand: 'ok', sha: null, ohne: true}; f.push(m); s('fotos').put({...m, stand: 'weg'}); }
      s('eintraege').put({...c, stand: 'weg', wegAm: new Date().toISOString(), nr: (c.nr || 0) + 1});
      return {c, f};
    });
    $('detail').close(); await lade(); plane(8600);
    toast('Eintrag gelöscht', async () => {
      await tx(['eintraege', 'fotos'], 'readwrite', async s => {
        const c = await bitte(s('eintraege').get(id));
        s('eintraege').put({...(c || alt.c), stand: c ? alt.c.stand : 'offen', wegAm: null, nr: (alt.c.nr || 0) + 2});
        for (const m of alt.f) if (m.ohne) s('fotos').delete(m.id); else s('fotos').put(m);
      });
      A.halt = 0; await lade(); toast('Eintrag ist wieder da'); abgleich();
    });
  } catch (f) { console.error(f); toast('Löschen hat nicht geklappt'); }
  $('d-weg').disabled = false;
}

/* ---------- Formular ---------- */
const FELDER = ['datum', 'von', 'bis', 'ort', 'notiz', 'wetter', 'wind', 'temp', 'distanz', 'waffe'];
const neueId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const merke = () => { if (!E) return; S.entwuerfe[E.id] = E; merk.setz('entwuerfe', S.entwuerfe); };
const vergiss = id => { delete S.entwuerfe[id]; merk.setz('entwuerfe', S.entwuerfe); maleEntwuerfe(); };

function oeffneForm(e) {
  E = e; sichert = false; gewarnt = null; e.jaeger ||= S.slot;
  $('f-titel').textContent = e.neu ? 'Neuer Eintrag' : 'Eintrag ändern';
  $('f-wer').innerHTML = Object.entries(NAMEN).map(([k, n]) => `<label><input type="radio" name="jaeger" id="f-jaeger-${k}" value="${k}"${k === e.jaeger ? ' checked' : ''}><span>${esc(n)}</span></label>`).join('');
  $('f-arten').innerHTML = ARTEN.map((a, i) => `<label><input type="radio" name="jagdart" id="f-art-${i}" value="${a}"${a === e.jagdart ? ' checked' : ''}><span>${a}</span></label>`).join('');
  for (const f of FELDER) { const el = $('f-' + f), v = e[f] || ''; el.value = v; if (el.value !== v && el.tagName === 'SELECT') { el.add(new Option(v, v)); el.value = v; } }
  for (const k of ['ort', 'waffe']) $('s-' + k).innerHTML = [...new Set(S.liste.map(x => x[k]).filter(Boolean))].slice(0, 6).map(v => `<button type="button" data-feld="${k}" data-wert="${esc(v)}">${esc(v)}</button>`).join('');
  maleWild(); maleFotos(); melde(''); sperre(false);
  if (!$('form').open) $('form').showModal();
  $('f-inhalt').scrollTop = 0;
}
const neu = () => oeffneForm(Object.values(S.entwuerfe).find(d => d.neu) ||
  {id: neueId(), neu: true, jagdart: 'Ansitz', datum: heute(), wild: [], fotos: [], wegFotos: []});
function bearbeite(id) {
  const e = S.liste.find(x => x.id === id); if (!e) return;
  oeffneForm(S.entwuerfe[id] || {...JSON.parse(JSON.stringify(e)), wild: JSON.parse(JSON.stringify(e.wild || [])), fotos: [...(e.fotos || [])], wegFotos: [], autor: autor(e)});
}
function maleWild() {
  $('f-wild').innerHTML = E.wild.map((w, i) => `<div class="wild" data-i="${i}">
    <div class="oben"><select id="w-art-${i}" data-w="art" aria-label="Wildart"><option value="">Wildart wählen</option>${Object.entries(WILD).map(([g, a]) => `<optgroup label="${g}">${a.map(x => `<option${x === w.art ? ' selected' : ''}>${x}</option>`).join('')}</optgroup>`).join('')}<option value="anderes"${w.art === 'anderes' ? ' selected' : ''}>Anderes Wild …</option></select>
      <button type="button" data-tu="weg" aria-label="Wild entfernen"><svg class="i"><use href="#i-zu"/></svg></button></div>
    <input type="text" id="w-frei-${i}" data-w="frei" value="${esc(w.frei)}" placeholder="Wildart eingeben" aria-label="Wildart eingeben" autocomplete="off" enterkeyhint="done"${w.art === 'anderes' ? '' : ' hidden'}>
    <div class="zeile"><div class="chips" role="radiogroup" aria-label="Erlegt oder gesehen">
        <label><input type="radio" name="erlegt-${i}" id="w-ja-${i}" data-w="erlegt" value="1"${w.erlegt ? ' checked' : ''}><span>Erlegt</span></label>
        <label><input type="radio" name="erlegt-${i}" id="w-nein-${i}" data-w="erlegt" value=""${w.erlegt ? '' : ' checked'}><span>Gesehen</span></label></div>
      <div class="zaehler"><button type="button" data-tu="-" aria-label="Weniger"><svg class="i"><use href="#i-minus"/></svg></button><output aria-label="Anzahl">${w.anzahl}</output><button type="button" data-tu="+" aria-label="Mehr"><svg class="i"><use href="#i-plus"/></svg></button></div></div>
    <div class="zwei"${w.erlegt ? '' : ' hidden'}><label class="feld">Gewicht (kg)<input type="text" inputmode="decimal" id="w-gewicht-${i}" data-w="gewicht" value="${esc(w.gewicht)}" autocomplete="off" enterkeyhint="done"></label><label class="feld">Klasse oder Alter<input type="text" id="w-klasse-${i}" data-w="klasse" value="${esc(w.klasse)}" autocomplete="off" autocorrect="off" enterkeyhint="done"></label></div>
  </div>`).join('');
}
function maleFotos() {
  $('f-fotos').innerHTML = E.fotos.map((f, i) => `<div>${klein(f, `Foto ${i + 1}`)}<button type="button" data-foto="${i}" aria-label="Foto ${i + 1} entfernen"><svg class="i"><use href="#i-zu"/></svg></button></div>`).join('');
  fuelle($('f-fotos'));
}
const melde = t => { $('meldung').textContent = t; $('meldung').hidden = !t; };
const knoepfe = zu => { $('f-sichern').disabled = $('f-sichern2').disabled = zu; };
const sperre = an => { knoepfe(an); $('f-sichern2').textContent = an ? 'Wird gespeichert …' : 'Speichern'; };

async function ladeFotos(dateien) {
  const ziel = E; let n = 0;
  $('f-datei').disabled = true; knoepfe(true);
  for (const d of dateien) {
    $('f-fototext').textContent = `Foto ${++n} von ${dateien.length} wird vorbereitet …`;
    try {
      const id = neueId();
      await legFotoAb(id, await verkleinere(d, 1600), 'entwurf');
      ziel.fotos.push(id);
      if (E === ziel) { merke(); maleFotos(); }
    } catch (f) {
      melde(f?.name === 'QuotaExceededError' ? 'Auf dem Gerät ist kein Platz mehr für Fotos.' : 'Ein Foto konnte nicht gelesen werden. Versuche es noch einmal.');
    }
  }
  $('f-fototext').textContent = 'Foto aufnehmen oder wählen';
  $('f-datei').value = ''; $('f-datei').disabled = false; if (!sichert) knoepfe(false);
}

async function sichere() {
  if (sichert) return;
  if (!E.datum) { melde('Bitte wähle ein Datum.'); $('f-datum').focus(); return; }
  if (E.wild.some(w => !w.art || (w.art === 'anderes' && !w.frei?.trim()))) { melde('Bitte wähle bei jedem Wild die Wildart oder entferne die Zeile.'); return; }
  const e = E, jetzt = new Date().toISOString();
  const d = {jaeger: e.jaeger, autor: e.autor || (e.neu ? S.slot : e.jaeger), geaendertVon: S.slot, jagdart: e.jagdart, wild: e.wild.map(w => ({art: w.art, frei: w.art === 'anderes' ? w.frei.trim() : '', anzahl: w.anzahl, erlegt: !!w.erlegt, gewicht: w.erlegt ? w.gewicht || '' : '', klasse: w.erlegt ? w.klasse || '' : ''})), fotos: e.fotos, erstellt: e.erstellt || jetzt, geaendert: jetzt};
  for (const f of FELDER) d[f] = (e[f] || '').trim();
  merke(); melde(''); sichert = true; sperre(true);
  try {
    /* Hat der andere den Eintrag geändert, während das Formular oder ein Entwurf offen war? Einmal warnen */
    if (!e.neu) {
      const c = await einVon('eintraege', e.id), dort = c && c.stand !== 'weg' ? c.d.geaendert : '';
      if (dort !== e.geaendert && dort !== gewarnt) {
        gewarnt = dort;
        melde(dort ? `${name(c.d.geaendertVon || autor(c.d))} hat diesen Eintrag inzwischen geändert. Tippe noch einmal auf „Speichern“, damit deine Fassung gilt. Oder schließe das Formular und verwirf den Entwurf.` : 'Dieser Eintrag wurde inzwischen gelöscht. Tippe noch einmal auf „Speichern“, um ihn wieder anzulegen.');
        return;
      }
    }
    await tx(['eintraege', ...LAGER], 'readwrite', async s => {
      const c = await bitte(s('eintraege').get(e.id)) || {id: e.id, sha: null, ankunft: ''};
      s('eintraege').put({...c, d, stand: 'offen', nr: (c.nr || 0) + 1});
      for (const f of d.fotos) { const m = await bitte(s('fotos').get(f)); if (m?.stand === 'entwurf') s('fotos').put({...m, stand: 'neu'}); }
      for (const f of e.wegFotos || []) { const m = await bitte(s('fotos').get(f)); if (m?.stand === 'entwurf') wirfFoto(s, f); else s('fotos').put({...(m || {id: f, sha: null}), stand: 'weg'}); }
    });
    vergiss(e.id);
    if (E === e) { E = null; $('form').close(); }
    await lade();
    toast(navigator.onLine ? 'Eintrag gespeichert' : 'Gespeichert, wird bei Netz gesendet');
    abgleich();
  } catch (f) {
    console.error(f);
    melde(f?.name === 'QuotaExceededError' ? 'Auf dem Gerät ist kein Platz mehr.' : 'Speichern hat nicht geklappt. Der Entwurf bleibt auf diesem Gerät, versuche es noch einmal.');
  } finally { if (E === e || !E) { sichert = false; sperre(false); } maleEntwuerfe(); }
}

/* ---------- Laufspiel ----------
   Das Spiel selbst steht in spiel.js. Hier liegen nur die Bestleistungen, am Gerät und je Jäger in lauf/<name>.json:
   {karl: {d: {punkte, datum}, sha, fern: Punkte laut GitHub, gesendet}}. Es gilt immer die höhere Zahl. */
const spielOffen = () => { const r = merk.lies('lauf', {})[S.slot]; return !!r && r.d.punkte > r.fern; };
const besteSpiele = () => Object.fromEntries(Object.keys(NAMEN).map(w => [w, merk.lies('lauf', {})[w]?.d.punkte || 0]));
function setzSpiel(wer, neu) { const s = merk.lies('lauf', {}); s[wer] = neu(s[wer] || {d: {punkte: 0}, sha: null, fern: 0}); merk.setz('lauf', s); maleSpiel(); }
async function gleicheSpiel(baum) {
  let geschrieben = false;
  for (const wer of Object.keys(NAMEN)) {
    const pfad = `lauf/${wer}.json`, c = merk.lies('lauf', {})[wer], sha = c && frisch(c) ? c.sha : baum.find(t => t.path === pfad)?.sha || null;
    if (sha !== (c?.sha || null)) {
      const dort = sha && await gh('/git/blobs/' + sha, {annahme: 'application/vnd.github.raw+json', als: 'text'}).then(t => { try { const d = JSON.parse(t); return Number.isInteger(d.punkte) && d.punkte >= 0 ? d : null; } catch { return null; } });
      setzSpiel(wer, c => ({d: dort && dort.punkte >= c.d.punkte ? dort : c.d, sha, fern: dort?.punkte || 0}));
    }
    if (wer !== S.slot || !spielOffen()) continue;
    const {d} = merk.lies('lauf', {})[wer];
    try {
      const {content} = await schreibe(pfad, 'PUT', {message: `Laufspiel: ${name(wer)}, ${d.punkte} Punkte`, content: await zu64(new Blob([JSON.stringify(d, null, 1)])), ...(sha && {sha})});
      setzSpiel(wer, c => ({...c, sha: content.sha, gesendet: Date.now(), fern: d.punkte})); geschrieben = true;
    } catch (f) { setzSpiel(wer, c => ({...c, gesendet: 0})); throw f; }
  }
  return geschrieben;
}
function maleSpiel() {
  const r = Object.entries(besteSpiele()).filter(([, v]) => v).sort((a, b) => b[1] - a[1]);
  $('spiel-stand').textContent = r.length ? 'Laufspiel. ' + r.map(([w, v]) => `${name(w)} ${zahl(v)}`).join(', ') : 'Laufspiel zum Zeitvertreib';
}
/* Der Tag im Spiel ist der echte: Schusszeiten und Niederschlag kommen aus der App */
function oeffneSpiel() {
  const {station: s, bald: b} = merk.lies('wetter', {}), jetzt = Date.now(), i = (b?.t || []).findIndex(t => t > jetzt && t - jetzt < 1800000), kalt = s?.TL.findLast(x => x != null);
  KW.zeit = 0;
  $('app').inert = true;
  JagdSpiel.oeffne({heute: heute(), ich: S.slot, namen: NAMEN, best: besteSpiele, nass: i >= 0 && b.rr[i] >= .05 ? kalt != null && kalt < 1.5 ? 'schnee' : 'regen' : '',
    frei(gruppe, n, s) { const w = SCHUSS.find(([g]) => g === gruppe)?.[1].find(w => w.n === n); if (!w) console.error('Schusszeit fehlt im Spiel:', gruppe, n); return !!w && schussArt(w, s).art === 'frei'; },
    fertig(punkte) { if (punkte <= besteSpiele()[S.slot]) return false; setzSpiel(S.slot, c => ({...c, d: {punkte, datum: heute()}})); plane(300); return true; },
    ton: merk.lies('spielton', true), merkeTon: an => merk.setz('spielton', an),
    eier: () => merk.lies('eier', {})[S.slot] || [], merkeEi(n) { const e = merk.lies('eier', {}); e[S.slot] = [...new Set([...(e[S.slot] || []), n])]; merk.setz('eier', e); },
    geht() { melde('Das Spiel läuft auf diesem Gerät leider nicht.'); },
    zu() { $('app').inert = !$('start').hidden; $('spiel-auf').focus({preventScroll: true}); }});
}

/* ---------- Hinweis unten ---------- */
let toastUhr, toastEnde;
function toast(text, zurueck, ende) {
  clearTimeout(toastUhr); toastEnde?.(); toastEnde = ende || null;
  const t = $('toast'), k = t.querySelector('button');
  t.querySelector('span').textContent = text; k.hidden = !zurueck; t.hidden = false;
  k.onclick = () => { clearTimeout(toastUhr); toastEnde = null; t.hidden = true; zurueck(); };
  toastUhr = setTimeout(() => { t.hidden = true; toastEnde?.(); toastEnde = null; }, zurueck ? 8000 : 2800);
}

/* ---------- Anmeldung ---------- */
const alsApp = navigator.standalone || matchMedia('(display-mode:standalone)').matches;
const iPhone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let imBrowser = !iPhone || alsApp || !!schluessel, neuerSchluessel = false;
function maleStart() {
  const p = !imBrowser ? 'installieren' : !schluessel || neuerSchluessel ? 'schluessel' : !S.slot ? 'wer' : '';
  for (const n of ['installieren', 'schluessel', 'wer']) $('p-' + n).hidden = n !== p;
  $('start-frage').textContent = {installieren: 'Hol dir die App auf den Home-Bildschirm', schluessel: 'Mit GitHub verbinden', wer: 'Wer bist du?'}[p] || '';
  $('s-zurueck').hidden = !schluessel;
  $('start').hidden = !p; $('app').inert = !!p;
}
function melde_an(slot) {
  S.slot = Object.hasOwn(NAMEN, slot) ? slot : null;
  merk.setz('slot', S.slot);
  maleStart(); maleListe(); maleStrecke();
}
async function verbinde(ev) {
  ev.preventDefault();
  const key = $('schluessel').value.replace(/\s/g, ''), sag = t => { $('s-fehler').textContent = t; $('s-fehler').hidden = !t; };
  if (!/^(github_pat_|ghp_)\w{10,}$/.test(key)) { sag('Das ist kein vollständiger GitHub-Schlüssel. Er beginnt mit github_pat_.'); return; }
  sag(''); $('s-los').disabled = true; $('s-los').textContent = 'Wird geprüft …';
  try {
    const ort = await gh('', {key});
    if (!ort.private) { sag(`Der Speicherort ${ORT} ist öffentlich. Stelle ihn auf GitHub zuerst auf „Private“.`); return; }
    /* Schreibprobe: legt nur ein loses, leeres Objekt an, ändert nichts am Tagebuch */
    try { await gh('/git/blobs', {key, methode: 'POST', koerper: {content: '', encoding: 'utf-8'}}); } catch (f) { if (f.status !== 409) throw f; }
    schluessel = key; merk.setz('schluessel', key); neuerSchluessel = false; $('schluessel').value = '';
    Object.assign(A, {fehler: null, kopf: null, halt: 0});
    navigator.storage?.persist?.().catch(() => {});
    maleStart(); maleStand(); abgleich();
  } catch (f) {
    sag({netz: 'Kein Netz. Zum Verbinden brauchst du einmal eine Internetverbindung.', schluessel: 'GitHub kennt diesen Schlüssel nicht. Kopiere ihn noch einmal vollständig.',
      recht: 'Der Schlüssel darf nur lesen. Er braucht bei „Contents“ das Recht „Read and write“.', fehlt: `Der Schlüssel hat keinen Zugriff auf ${ORT}. Wähle beim Erstellen genau diesen Bereich aus.`}[f.art] || 'GitHub ist gerade nicht erreichbar. Versuche es noch einmal.');
  } finally { $('s-los').disabled = false; $('s-los').textContent = 'Verbinden'; }
}

/* ---------- Ansicht ---------- */
function route() {
  const seiten = {tagebuch: 'Jagdtagebuch', karte: 'Karte', wetter: 'Wetter', schuss: 'Schusszeiten', strecke: 'Strecke'}, da = Object.hasOwn(seiten, location.hash.slice(1)) ? location.hash.slice(1) : 'tagebuch';
  for (const n in seiten) $(n).hidden = n !== da;
  $('titel').textContent = seiten[da];
  $('rolle').classList.toggle('voll', da === 'karte');
  if (da === 'wetter') { sonneHeute(); zeigeWetter(); }
  if (da === 'schuss' || da === 'tagebuch') { SZ.heute = ''; maleSchuss(); }
  if (da === 'karte') ladeKarte().then(() => { if (P.an && !$('karte').hidden) { starteOrt(); maleOrt(); } }).catch(console.error); else stoppeOrt();
  if (da === 'karte') zeigeWetter();
  document.querySelectorAll('nav a').forEach(a => a.hash === '#' + (da === 'schuss' ? 'tagebuch' : da) ? a.setAttribute('aria-current', da === 'schuss' ? 'true' : 'page') : a.removeAttribute('aria-current'));
  $('rolle').scrollTop = 0;
}

/* ---------- Ereignisse ---------- */
addEventListener('hashchange', route);
document.addEventListener('error', ev => { if (ev.target.tagName === 'IMG') ev.target.style.visibility = 'hidden'; }, true);
$('start').addEventListener('click', ev => { const b = ev.target.closest('[data-slot]'); if (b) melde_an(b.dataset.slot); });
$('trotzdem').onclick = () => { imBrowser = true; maleStart(); };
$('p-schluessel').onsubmit = verbinde;
$('s-zurueck').onclick = () => { neuerSchluessel = false; maleStart(); };
$('jetzt').onclick = () => { A.halt = 0; A.kopf = null; abgleich(); };
document.addEventListener('click', ev => { if (ev.target.closest('[data-schluessel]')) { neuerSchluessel = true; $('s-fehler').hidden = true; maleStart(); $('schluessel').focus(); } });
$('wechseln').onclick = () => melde_an(null);
$('neu').onclick = neu;
$('spiel-auf').onclick = oeffneSpiel;
$('suche').oninput = ev => { S.suche = ev.target.value; S.zeige = 60; maleListe(); };
document.querySelectorAll('[name=wer]').forEach(r => r.onchange = () => { S.wer = r.value; S.zeige = 60; maleListe(); });
$('liste').addEventListener('click', ev => {
  if (ev.target.closest('#mehr')) { S.zeige += 60; maleListe(); return; }
  const k = ev.target.closest('.karte'); if (k) zeigeDetail(k.dataset.id);
});
$('entwuerfe').addEventListener('click', ev => {
  const {weg, weiter} = ev.target.dataset;
  if (weiter) oeffneForm(S.entwuerfe[weiter]);
  if (weg) {
    const d = S.entwuerfe[weg];
    vergiss(weg);
    toast('Entwurf verworfen', () => { S.entwuerfe[weg] = d; merk.setz('entwuerfe', S.entwuerfe); maleEntwuerfe(); },
      () => raeumeAuf());
  }
});
$('jahr').onchange = ev => { S.jahr = +ev.target.value; maleStrecke(); };
$('beginn').onchange = ev => { S.beginn = +ev.target.value; merk.setz('beginn', S.beginn); S.jahr = null; maleStrecke(); };
$('csv').onclick = csv;
/* Karte: ein Finger verschiebt, zwei Finger vergrößern, zweimal tippen vergrößert */
{
  const b = $('k-bild'), finger = new Map(); let weit = 0, letzter = 0;
  const wo = ev => { const r = b.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
  b.addEventListener('pointerdown', ev => { b.setPointerCapture(ev.pointerId); finger.set(ev.pointerId, wo(ev)); weit = finger.size > 1 ? 99 : 0; });
  b.addEventListener('pointermove', ev => {
    const alt = finger.get(ev.pointerId); if (!alt || !K.d) return;
    const neu = wo(ev), dx = neu[0] - alt[0], dy = neu[1] - alt[1], zweiter = [...finger].find(([i]) => i !== ev.pointerId)?.[1];
    finger.set(ev.pointerId, neu); weit += Math.hypot(dx, dy);
    if (!zweiter) { schiebe(dx, dy); return; }
    const vor = Math.hypot(alt[0] - zweiter[0], alt[1] - zweiter[1]), nach = Math.hypot(neu[0] - zweiter[0], neu[1] - zweiter[1]);
    schiebe(dx / 2, dy / 2);
    if (vor > 10 && nach > 10) zoome(nach / vor, (neu[0] + zweiter[0]) / 2, (neu[1] + zweiter[1]) / 2);
  });
  b.addEventListener('pointerup', ev => {
    finger.delete(ev.pointerId);
    if (weit > 12) { letzter = 0; return; }
    const st = standBei(...wo(ev)); if (st) { letzter = 0; oeffneStand(st); return; }
    if (ev.timeStamp - letzter < 350) { letzter = 0; zoome(2, ...wo(ev)); } else letzter = ev.timeStamp;
  });
  b.addEventListener('pointercancel', ev => finger.delete(ev.pointerId));
  b.addEventListener('wheel', ev => { ev.preventDefault(); zoome(Math.exp(-ev.deltaY * .002), ...wo(ev)); }, {passive: false});
  $('karte').addEventListener('gesturestart', ev => ev.preventDefault());
  $('k-ich').onclick = () => sucheOrt(true);
  $('k-setzen').onclick = () => { sucheOrt(true); oeffneStand(''); $('h-name').focus(); };
  $('k-zoom').onclick = ev => { const k = ev.target.closest('[data-zoom]'); if (k) zoome(+k.dataset.zoom); };
  $('k-wahl').onclick = ev => { if (ev.target.name === 'karte') zeigeKarte(ev.target.value); };
  new ResizeObserver(messe).observe(b);
}
$('h-zu').onclick = () => $('hochstand').close();
$('h-sichern').onclick = sichereStand;
$('h-weg').onclick = loescheStand;
$('h-rose').onchange = maleRose;
$('k-zeit').onchange = ev => { KW.zeit = +ev.target.value; maleWind(); };
/* Bei offener Tastatur bleibt „Speichern“ sichtbar */
window.visualViewport?.addEventListener('resize', () => $('hochstand').style.setProperty('--sicht', visualViewport.height * visualViewport.scale + 'px'));
$('h-orte').onclick = ev => { const b = ev.target.closest('[data-wert]'); if (b) { $('h-name').value = b.dataset.wert; $('h-name').blur(); } };
$('sz-tag').onchange = ev => { SZ.tag = ev.target.value || heute(); maleSchuss(); };
$('so-tag').onchange = ev => { if (ev.target.value) { SO.tag = ev.target.value; SO.monat = SO.tag.slice(0, 7); } maleSonne(); };
$('so-tabelle').onclick = ev => { const z = ev.target.closest('[data-tag]'); if (z) { SO.tag = z.dataset.tag; maleSonne(); $('so-kopf').scrollIntoView({block: 'start'}); } };
$('so-zurueck').onclick = () => blaettere(-1);
$('so-vor').onclick = () => blaettere(1);
$('d-zu').onclick = () => $('detail').close();
$('detail').addEventListener('close', () => { if ($('detail').open) return; offen = null; $('d-inhalt').innerHTML = ''; grossUrls.forEach(u => URL.revokeObjectURL(u)); grossUrls = []; });
$('d-weg').onclick = loesche;
$('d-bearbeiten').onclick = () => { const id = offen; $('detail').close(); bearbeite(id); };
$('f-zu').onclick = () => $('form').close();
$('form').addEventListener('close', () => { if (!$('form').open) E = null; maleEntwuerfe(); });   // „close“ kann verspätet kommen
$('f-sichern').onclick = $('f-sichern2').onclick = sichere;
$('f-inhalt').addEventListener('click', ev => {
  const b = ev.target.closest('[data-jetzt],[data-feld]'); if (!b || !E) return;
  const k = b.dataset.jetzt || b.dataset.feld, d = new Date();
  E[k] = $('f-' + k).value = b.dataset.jetzt ? `${zwei(d.getHours())}:${zwei(d.getMinutes())}` : b.dataset.wert;
  merke();
});
/* Tastatur: „Fertig“ schließt sie, das Feld bleibt darüber sichtbar */
const tippfeld = t => t.matches('textarea,input[type=text],input[type=search]');
document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.isComposing && ev.target.matches('input[type=text],input[type=search]')) { ev.preventDefault(); ev.target.blur(); } });
$('form').addEventListener('focusin', ev => {
  if (!tippfeld(ev.target) || !matchMedia('(pointer:coarse)').matches) return;
  $('form').classList.add('tippt');
  setTimeout(() => { if (document.activeElement === ev.target) ev.target.scrollIntoView({block: 'center', behavior: 'smooth'}); }, 300);
});
$('form').addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement || !tippfeld(document.activeElement)) $('form').classList.remove('tippt'); }, 100));
/* Fenster am Kopf nach unten ziehen, um es zu schließen */
for (const d of [$('form'), $('detail')]) {
  const k = d.querySelector('header'); let y0 = null, dy = 0;
  const ende = zu => { if (y0 === null) return; y0 = null; d.style.transition = d.style.transform = ''; if (zu && dy > 110) d.close(); };
  k.addEventListener('pointerdown', ev => { if (ev.pointerType === 'mouse' || ev.target.closest('button')) return; y0 = ev.clientY; dy = 0; k.setPointerCapture(ev.pointerId); d.style.transition = 'none'; });
  k.addEventListener('pointermove', ev => { if (y0 === null) return; dy = Math.max(0, ev.clientY - y0); d.style.transform = `translateY(${dy}px)`; });
  k.addEventListener('pointerup', () => ende(true));
  k.addEventListener('pointercancel', () => ende(false));
}
/* Aktiven Reiter antippen: zurück nach oben */
document.querySelectorAll('nav a').forEach(a => a.addEventListener('click', ev => { if (a.hasAttribute('aria-current')) { ev.preventDefault(); $('rolle').scrollTo({top: 0, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'}); } }));
$('f-mehrwild').onclick = () => { E.wild.push({art: '', frei: '', anzahl: 1, erlegt: false, gewicht: '', klasse: ''}); maleWild(); merke(); $('f-wild').lastElementChild.scrollIntoView({block: 'nearest'}); };
$('f-datei').onchange = ev => { if (ev.target.files.length) ladeFotos([...ev.target.files]); };
$('f-fotos').addEventListener('click', ev => { const b = ev.target.closest('[data-foto]'); if (b) { E.wegFotos.push(...E.fotos.splice(+b.dataset.foto, 1)); maleFotos(); merke(); } });
$('form').addEventListener('input', ev => {
  const t = ev.target; if (!E || t.type === 'file') return;
  if (t.name === 'jagdart' || t.name === 'jaeger') E[t.name] = t.value;
  else if (t.dataset.w) {
    const i = +t.closest('.wild').dataset.i, w = E.wild[i], k = t.dataset.w;
    w[k] = k === 'erlegt' ? !!t.value : t.value;
    if (k === 'erlegt') t.closest('.wild').querySelector('.zwei').hidden = !w.erlegt;
    if (k === 'art') $('w-frei-' + i).hidden = w.art !== 'anderes';
  } else if (t.id.startsWith('f-')) E[t.id.slice(2)] = t.value;
  if (!sichert) melde('');
  merke();
});
$('f-wild').addEventListener('click', ev => {
  const b = ev.target.closest('[data-tu]'); if (!b) return;
  const z = b.closest('.wild'), i = +z.dataset.i, w = E.wild[i];
  if (b.dataset.tu === 'weg') { E.wild.splice(i, 1); maleWild(); }
  else { w.anzahl = Math.max(1, Math.min(99, w.anzahl + (b.dataset.tu === '+' ? 1 : -1))); z.querySelector('output').textContent = w.anzahl; }
  merke();
});

/* ---------- Start ---------- */
/* Fotos verworfener Entwürfe entfernen */
async function raeumeAuf() {
  const da = new Set(Object.values(S.entwuerfe).concat(E || []).flatMap(d => d.fotos));
  await tx(LAGER, 'readwrite', async s => { for (const f of await bitte(s('fotos').getAll())) if (f.stand === 'entwurf' && !da.has(f.id)) wirfFoto(s, f.id); }).catch(console.error);
}
async function los() {
  $('f-wetter').innerHTML = '<option value=""></option>' + WETTER.map(w => `<option>${w}</option>`).join('');
  $('f-wind').innerHTML = '<option value=""></option>' + WIND.map(w => `<option>${w}</option>`).join('');
  $('f-temp').innerHTML = '<option value=""></option>' + Array.from({length: 66}, (_, i) => 35 - i).map(t => `<option value="${t}">${String(t).replace('-', '−')} °C</option>`).join('');
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
  route(); maleEntwuerfe(); maleSpiel(); melde_an(merk.lies('slot', null)); ladeWetter();
  try { await lade(); } catch (f) { console.error(f); $('stand').innerHTML = '<p class="hinweis">Der Speicher auf diesem Gerät ist nicht erreichbar. Schließe die App und öffne sie neu.</p>'; return; }
  await raeumeAuf();
  abgleich();
  addEventListener('online', () => { plane(500); setTimeout(ladeWetter, 500); });
  addEventListener('offline', maleStand);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { plane(300); navigator.serviceWorker?.getRegistration().then(r => r?.update()).catch(() => {}); } });
  setInterval(() => { if (!document.hidden) abgleich(); }, 60000);
}
los();
}

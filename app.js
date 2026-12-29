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
let sichert = false;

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
const istNeu = e => !!S.slot && e.jaeger !== S.slot && e.ankunft > grenze;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { weg = Date.now(); gesehen(); return; }
  if (!$('sonne').hidden && SO.heute !== heute()) sonneHeute();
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
  const stopp = new AbortController(), uhr = setTimeout(() => stopp.abort(), koerper ? 120000 : 45000);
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
  const offen = () => eintraege.some(r => r.stand !== 'ok') || fotos.some(f => f.stand === 'neu' || f.stand === 'weg');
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
    eintraege = await alleVon('eintraege'); fotos = await alleVon('fotos');
  }
  let geschrieben = false, unklar = !!baum.truncated;

  /* 1. Neue Fotos senden, danach Einträge */
  for (const f of fotos.filter(f => f.stand === 'neu')) {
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
    const pfad = `eintraege/${r.id}.json`, fern = frisch(r) ? r.sha : fernE.get(r.id) || null, was = `${name(r.d.jaeger)}, ${r.d.datum}`;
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
  for (const f of fotos.filter(f => f.stand === 'weg')) {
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

  /* 3. Fotos für unterwegs holen */
  eintraege = (await alleVon('eintraege')).sort((a, b) => b.d.datum.localeCompare(a.d.datum)); fotos = await alleVon('fotos');
  const laden = fehlend().filter(f => fernF.has(f)); A.fotos = laden.length; maleStand();
  await jeweils(laden, 3, async f => {
    const daten = await gh('/git/blobs/' + fernF.get(f), {annahme: 'application/vnd.github.raw+json', als: 'arrayBuffer'});
    await legFotoAb(f, daten, 'ok', fernF.get(f));
    A.fotos--; maleStand(); fuelle(document);
  });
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
  if (neue.length) $('neues').textContent = `${neue.length === 1 ? 'Ein neuer Eintrag' : neue.length + ' neue Einträge'} von ${name(neue[0].jaeger)}`;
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
  $('wer-bin-ich').textContent = S.slot ? `Du bist als ${name(S.slot)} angemeldet. Deine Einträge kannst nur du in der App ändern oder löschen.` : '';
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
function sonne(datum) {
  const g = Math.PI / 180, [j, m, t] = datum.split('-').map(Number), mittag = Date.UTC(j, m - 1, t, 12) - HORN.laenge * 240000;
  const lage = ms => {
    const T = (ms - Date.UTC(2000, 0, 1, 12)) / 3155760000000;
    const L = (280.46646 + T * (36000.76983 + T * 0.0003032)) * g, M = (357.52911 + T * (35999.05029 - T * 0.0001537)) * g, e = 0.016708634 - T * 0.000042037;
    const mitte = ((1.914602 - T * 0.004817) * Math.sin(M) + (0.019993 - T * 0.000101) * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M)) * g, knoten = (125.04 - 1934.136 * T) * g;
    const lang = L + mitte - (0.00569 + 0.00478 * Math.sin(knoten)) * g, schief = (23.439291 - 0.0130042 * T + 0.00256 * Math.cos(knoten)) * g, y = Math.tan(schief / 2) ** 2;
    const gleichung = 4 / g * (y * Math.sin(2 * L) - 2 * e * Math.sin(M) + 4 * e * y * Math.sin(M) * Math.cos(2 * L) - y * y / 2 * Math.sin(4 * L) - 1.25 * e * e * Math.sin(2 * M));
    return {hoehe: Math.asin(Math.sin(schief) * Math.sin(lang)), gleichung};
  };
  return [-1, 1].map(seite => {
    let ms = mittag;
    for (let i = 0; i < 4; i++) {
      const {hoehe, gleichung} = lage(ms), b = HORN.breite * g;
      const bogen = Math.acos((Math.sin(-0.833 * g) - Math.sin(b) * Math.sin(hoehe)) / (Math.cos(b) * Math.cos(hoehe))) / g;
      ms = mittag + (seite * bogen * 4 - gleichung) * 60000;
    }
    return uhrzeit.format(Math.round(ms / 60000) * 60000);
  });
}
const SO = {tag: '', monat: '', heute: ''};
/* Beim Öffnen: heute, vor dem Jahreswechsel der 1. Jänner 2027 */
function sonneHeute() { const h = SO.heute = heute(); SO.tag = h < '2027-01-01' ? '2027-01-01' : h; SO.monat = SO.tag.slice(0, 7); maleSonne(); }
function maleSonne() {
  const [auf, unter] = sonne(SO.tag), [j, m] = SO.monat.split('-').map(Number);
  $('so-tag').value = SO.tag;
  $('so-name').textContent = (SO.tag === heute() ? 'Heute, ' : '') + fmt(SO.tag, {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'});
  $('so-auf').textContent = auf; $('so-unter').textContent = unter;
  $('so-monat').textContent = fmt(SO.monat + '-01', {month: 'long', year: 'numeric'});
  /* Letzter Sonntag im März und Oktober: Uhren werden umgestellt */
  const umstellung = d => d.getDay() === 0 && d.getDate() > 24 ? {2: 'Sommerzeit beginnt', 9: 'Sommerzeit endet'}[d.getMonth()] : '';
  $('so-tabelle').innerHTML = `<table><thead><tr><th>Tag</th><th>Aufgang</th><th>Untergang</th></tr></thead><tbody>${Array.from({length: new Date(j, m, 0).getDate()}, (_, i) => {
    const d = new Date(j, m - 1, i + 1), s = datumVon(d), [a, u] = sonne(s), hinweis = umstellung(d);
    return `<tr${s === SO.tag ? ' class="gewaehlt"' : ''}><td>${fmt(s, {weekday: 'short'})}, ${i + 1}.${hinweis ? `<small>${hinweis}</small>` : ''}</td><td>${a}</td><td>${u}</td></tr>`;
  }).join('')}</tbody></table>`;
}
const blaettere = n => { const [j, m] = SO.monat.split('-').map(Number); SO.monat = datumVon(new Date(j, m - 1 + n, 1)).slice(0, 7); maleSonne(); };

/* ---------- Detail ---------- */
function zeigeDetail(id) {
  const e = S.liste.find(x => x.id === id); if (!e) return;
  offen = id;
  $('d-titel').textContent = fmt(e.datum, {weekday: 'short', day: 'numeric', month: 'long', year: 'numeric'});
  const h = stunden(e), fakten = [['Jäger', name(e.jaeger)], ['Jagdart', e.jagdart], ['Revier', e.ort],
    ['Zeit', zeit(e) + (h ? ` (${h.toLocaleString('de-AT', {maximumFractionDigits: 1})} Std.)` : '')],
    ...(e.wild || []).filter(w => w.erlegt && (w.gewicht || w.klasse)).map(w => [wildname(w), [w.gewicht && w.gewicht + ' kg', w.klasse].filter(Boolean).join(', ')]),
    ['Wetter', [e.wetter, e.temp && e.temp + ' °C'].filter(Boolean).join(', ')], ['Wind', e.wind], ['Waffe', e.waffe], ['Entfernung', e.distanz && e.distanz + ' m']];
  $('d-inhalt').innerHTML = (e.fotos?.length ? `<div class="bilder" tabindex="0" aria-label="Fotos">${e.fotos.map((f, i) => `<img data-gross="${esc(f)}" alt="Foto ${i + 1} von ${e.fotos.length}">`).join('')}</div>` : '') +
    `<h3>${esc(kopf(e))}</h3><dl>${fakten.filter(f => f[1]).map(f => `<dt>${esc(f[0])}</dt><dd>${esc(f[1])}</dd>`).join('')}</dl>${e.notiz ? `<p>${esc(e.notiz)}</p>` : ''}`;
  $('d-fuss').hidden = e.jaeger !== S.slot;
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
  E = e; sichert = false;
  $('f-titel').textContent = e.neu ? 'Neuer Eintrag' : 'Eintrag ändern';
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
  oeffneForm(S.entwuerfe[id] || {...JSON.parse(JSON.stringify(e)), wild: JSON.parse(JSON.stringify(e.wild || [])), fotos: [...(e.fotos || [])], wegFotos: []});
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
  const d = {jaeger: e.jaeger || S.slot, jagdart: e.jagdart, wild: e.wild.map(w => ({art: w.art, frei: w.art === 'anderes' ? w.frei.trim() : '', anzahl: w.anzahl, erlegt: !!w.erlegt, gewicht: w.erlegt ? w.gewicht || '' : '', klasse: w.erlegt ? w.klasse || '' : ''})), fotos: e.fotos, erstellt: e.erstellt || jetzt, geaendert: jetzt};
  for (const f of FELDER) d[f] = (e[f] || '').trim();
  merke(); melde(''); sichert = true; sperre(true);
  try {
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
  const seiten = {tagebuch: 'Jagdtagebuch', sonne: 'Sonne', strecke: 'Strecke'}, da = Object.hasOwn(seiten, location.hash.slice(1)) ? location.hash.slice(1) : 'tagebuch';
  for (const n in seiten) $(n).hidden = n !== da;
  $('titel').textContent = seiten[da];
  if (da === 'sonne') sonneHeute();
  document.querySelectorAll('nav a').forEach(a => a.hash === '#' + da ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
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
$('so-tag').onchange = ev => { if (ev.target.value) { SO.tag = ev.target.value; SO.monat = SO.tag.slice(0, 7); } maleSonne(); };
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
  if (t.name === 'jagdart') E.jagdart = t.value;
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
  route(); maleEntwuerfe(); melde_an(merk.lies('slot', null));
  try { await lade(); } catch (f) { console.error(f); $('stand').innerHTML = '<p class="hinweis">Der Speicher auf diesem Gerät ist nicht erreichbar. Schließe die App und öffne sie neu.</p>'; return; }
  await raeumeAuf();
  abgleich();
  addEventListener('online', () => plane(500));
  addEventListener('offline', maleStand);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { plane(300); navigator.serviceWorker?.getRegistration().then(r => r?.update()).catch(() => {}); } });
  setInterval(() => { if (!document.hidden) abgleich(); }, 60000);
}
los();
}

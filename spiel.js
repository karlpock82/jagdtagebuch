/* Laufspiel „Sau im Gnack“ im Jagdtagebuch: drei Spuren, hinten die Bache.
   Läuft ganz am Gerät, ohne Netz und ohne Bilddateien: Wald, Wild und Töne entstehen hier im Programm.
   app.js ruft JagdSpiel.oeffne(...) auf und gibt den Tag mit (Schusszeiten, Niederschlag, Bestleistungen). */
'use strict';
{
const KREIS = Math.PI * 2;
const klemm = (x, a, b) => Math.max(a, Math.min(b, x)), misch = (a, b, t) => a + (b - a) * t;
const zuf = (a, b) => a + Math.random() * (b - a), eins = l => l[Math.random() * l.length | 0];

/* ---------- Gezeichnetes Wild für Listen ---------- */
/* Glatte Linie durch Punkte */
function kurve(p, zu = true) {
  const w = new Path2D(), n = p.length, q = i => zu ? p[(i + n) % n] : p[klemm(i, 0, n - 1)];
  w.moveTo(...p[0]);
  for (let i = 0; i < (zu ? n : n - 1); i++) {
    const a = q(i - 1), b = q(i), c = q(i + 1), d = q(i + 2);
    w.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
  }
  if (zu) w.closePath();
  return w;
}
/* Verjüngte Glieder mit runden Gelenken */
function glied(c, p, br) {
  c.beginPath();
  for (let i = 0; i < p.length - 1; i++) {
    const [x, y] = p[i], [u, v] = p[i + 1], l = Math.hypot(u - x, v - y) || 1, nx = (y - v) / l, ny = (u - x) / l, a = br[i] / 2, b = br[i + 1] / 2;
    c.moveTo(x + nx * a, y + ny * a); c.lineTo(u + nx * b, v + ny * b); c.lineTo(u - nx * b, v - ny * b); c.lineTo(x - nx * a, y - ny * a); c.closePath();
    c.moveTo(u + b, v); c.arc(u, v, b, 0, KREIS, true);
  }
  c.fill();
}
const punkt = (c, x, y, r, f, ry = r, w = 0) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, r, ry, w, 0, KREIS); c.fill(); };
const strich = (c, f, b, ...linien) => { c.strokeStyle = f; c.lineWidth = b; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (const l of linien) { c.moveTo(l[0], l[1]); for (let i = 2; i < l.length; i += 4) c.quadraticCurveTo(l[i], l[i + 1], l[i + 2], l[i + 3]); } c.stroke(); };
const fuell = (c, f, p) => { c.fillStyle = f; c.fill(p); };
/* Knie zwischen Hüfte und Fuß: knick 1 = nach vorne, −1 = nach hinten */
function gelenk(ax, ay, fx, fy, l1, l2, knick) {
  const d = Math.min(Math.hypot(fx - ax, fy - ay), (l1 + l2) * .999) || 1, a = Math.atan2(fy - ay, fx - ax), w = Math.acos(klemm((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  return [[ax + l1 * Math.cos(a - knick * w), ay + l1 * Math.sin(a - knick * w)], [ax + d * Math.cos(a), ay + d * Math.sin(a)]];
}
/* Fuß im Gehzyklus u: erst am Boden nach hinten, dann gehoben nach vorne */
function tritt(u, weite, hoch, boden) {
  u = (u % 1 + 1) % 1;
  if (u < boden) return [(.5 - u / boden) * weite, 0];
  const v = (u - boden) / (1 - boden);
  return [-Math.cos(v * Math.PI) / 2 * weite, -Math.sin(v * Math.PI) * hoch];
}

/* ---------- Wild ----------
   Maße in Zentimetern, Blick nach rechts, Boden bei y = 0. z = Haltung:
   ph Gehzyklus, gang 0–1 wie stark es geht, renn Flucht, kopf 0 oben bis 1 am Boden, lieg 0–1, t Zeit, m Monat */
const LAUF = {schritt: {boden: .62}, galopp: {boden: .36}};
function vierbeiner(c, b, z) {
  const gang = z.gang * (1 - z.lieg), g = z.renn ? LAUF.galopp : LAUF.schritt, weite = (z.renn ? b.sprung : b.schritt) * gang, hoch = (z.renn ? .26 : .14) * b.h * gang;
  const sack = b.sack * z.lieg, wipp = sack + (z.renn ? Math.sin(z.ph * KREIS) * b.h * .05 : Math.sin(z.ph * KREIS * 2) * b.h * .008) * gang, nick = z.renn ? Math.cos(z.ph * KREIS) * .08 * gang : 0;
  const f = typeof b.farbe === 'function' ? b.farbe(z) : b.farbe, rumpf = b.rumpfweg ||= kurve(b.rumpf);
  const bein = (q, u, fern) => {
    const hx = q.x - q.y * nick, hy = q.y + q.x * nick + wipp, [dx, dy] = tritt(z.ph + u, weite, hoch, g.boden);
    const fx = q.x + (q.fuss || 0) + dx + (1 - gang) * (fern ? q.fern : 0) + z.lieg * b.h * .3, fy = dy - q.huf * .5, lang = q.knick > 0 ? (-q.y - q.huf * .5) * 1.012 / (q.l[0] + q.l[1]) : 1, k = Math.max(lang, Math.hypot(fx - hx, fy - hy) / (q.l[0] + q.l[1]) * 1.001), kn = gelenk(hx, hy, fx, fy, q.l[0] * k, q.l[1] * k, q.knick); if (z.lieg) kn[0][1] = Math.min(kn[0][1], -q.b[1] * .6);
    c.fillStyle = fern ? f.fern : f.bein || f.fell; glied(c, [[hx, hy], ...kn], q.b);
    if (f.socke) { c.fillStyle = fern ? f.sockeFern || f.socke : f.socke; const [j, e] = kn; glied(c, [[misch(j[0], e[0], f.ab || .2), misch(j[1], e[1], f.ab || .2)], e], [misch(q.b[1], q.b[2], .3) + .2, q.b[2] + .2]); }
    c.fillStyle = f.huf; c.beginPath(); const [ex, ey] = kn[1], h = q.huf; c.moveTo(ex - h * .55, ey - h * .5); c.lineTo(ex + h * .5, ey - h * .5); c.lineTo(ex + h * .95, ey + h * .5); c.lineTo(ex - h * .6, ey + h * .5); c.fill();
  };
  const vers = z.renn ? [.1, .6, 0, .5] : [.5, .75, 0, .25];   // hinten fern, vorne fern, hinten nah, vorne nah
  bein(b.hinten, vers[0], true); bein(b.vorn, vers[1], true);
  c.save(); c.translate(0, wipp); c.rotate(nick);
  /* Träger und Haupt: Winkel zwischen oben und Boden überblenden */
  const {o, u, auf, ab, d, kw} = b.hals, mx = (o[0] + u[0]) / 2, my = (o[1] + u[1]) / 2, wa = Math.atan2(auf[1] - my, auf[0] - mx), wb = Math.atan2(ab[1] - my, ab[0] - mx), w = misch(wa, wb, z.kopf), l = misch(Math.hypot(auf[0] - mx, auf[1] - my), Math.hypot(ab[0] - mx, ab[1] - my), z.kopf);
  const kx = mx + Math.cos(w) * l, ky = Math.min(my + Math.sin(w) * l, -sack - b.kopf.r * .8), dreh = misch(misch(kw[0], kw[1], z.kopf), .15, z.lieg) + Math.sin(z.t * 1.3) * .02, hw = Math.atan2(ky - my, kx - mx), nx = -Math.sin(hw) * d / 2, ny = Math.cos(hw) * d / 2, biege = b.hals.biege || 0;
  const hl = Math.hypot(o[0] - u[0], o[1] - u[1]) / 2, [ox, oy] = [misch(o[0], mx - nx / d * 2 * hl, z.kopf), misch(o[1], my - ny / d * 2 * hl, z.kopf)], [ux, uy] = [misch(u[0], mx + nx / d * 2 * hl, z.kopf), misch(u[1], my + ny / d * 2 * hl, z.kopf)];
  const hals = new Path2D(); hals.moveTo(ox, oy);
  hals.quadraticCurveTo((ox + kx - nx) / 2 + nx * biege, (oy + ky - ny) / 2 + ny * biege, kx + nx * -1, ky + ny * -1); hals.lineTo(kx + nx, ky + ny);
  hals.quadraticCurveTo((ux + kx + nx) / 2 - nx * biege, (uy + ky + ny) / 2 - ny * biege, ux, uy); hals.lineTo(mx - (kx - mx) * .3, my - (ky - my) * .3); hals.closePath();
  const kopf = b.kopf.weg ||= kurve(b.kopf.form), amKopf = tu => { c.save(); c.translate(kx, ky); c.rotate(dreh); tu(); c.restore(); };
  b.hinterm?.(c, f, z);
  amKopf(() => b.kopf.fern?.(c, f, z));
  if (z.rand) { c.save(); c.translate(0, -b.h * .016); c.fillStyle = z.rand; c.fill(rumpf); c.fill(hals); amKopf(() => c.fill(kopf)); c.restore(); }
  c.fillStyle = f.fell; c.fill(rumpf);
  c.save(); c.clip(rumpf);
  const v = c.createLinearGradient(0, b.ober, 0, b.unter); v.addColorStop(0, f.ruecken || 'rgba(0,0,0,.16)'); v.addColorStop(.4, 'rgba(0,0,0,0)'); v.addColorStop(.72, 'rgba(0,0,0,0)'); v.addColorStop(1, f.bauch);
  c.fillStyle = v; c.fillRect(-300, -300, 600, 600); b.muster?.(c, f, z); c.restore();
  c.fillStyle = f.hals || f.fell; c.fill(hals); b.amHals?.(c, f, z, {kx, ky, hals});
  c.restore();
  bein(b.hinten, vers[2], false); bein(b.vorn, vers[3], false);
  c.save(); c.translate(0, wipp); c.rotate(nick); b.davor?.(c, f, z);
  amKopf(() => { c.fillStyle = f.kopf || f.fell; c.fill(kopf); b.kopf.mal(c, f, z); });
  c.restore();
}
/* Trefferzonen in denselben Maßen: Blatt (Herz und Lunge) und der übrige Wildkörper */

const auge = (c, x, y, r = 1.3) => { punkt(c, x, y, r, '#120c08'); punkt(c, x + r * .3, y - r * .35, r * .32, '#fff'); };
const lauscher = (c, f, x, y, l, b, w, innen) => { c.save(); c.translate(x, y); c.rotate(w); const p = new Path2D(`M0 0C${l * .2} ${-b} ${l * .7} ${-b * .8} ${l} 0C${l * .6} ${b * .7} ${l * .2} ${b * .7} 0 0Z`); fuell(c, f, p); if (innen) { c.scale(.72, .55); c.translate(l * .2, 0); fuell(c, innen, p); } c.restore(); };
const sommer = m => m >= 5 && m <= 9;

/* Rehbock: fegt bis Mai, wirft im Spätherbst ab, schiebt im Winter neu im Bast */
function rehkrone(c, m, fern) {
  const bast = m <= 3, weg = m >= 11, f = fern ? '#3a2818' : bast ? '#8d7357' : '#54391f', b = bast ? 3.6 : 2.3;
  if (weg) { punkt(c, 3, -7, 1.8, f); return; }
  const k = bast ? .72 : 1, q = (...p) => p.map((x, i) => i % 2 ? -6 + (x + 6) * k : 3 + (x - 3) * k);
  strich(c, f, b, q(3, -6, -1, -17, 3, -30), q(1, -17, 7, -19, 10, -25), q(1.5, -23, -3, -26, -7, -28));
  if (!bast) strich(c, '#d9c49a', 1, q(3, -28, 3, -29, 3, -30), q(9.4, -24, 9.7, -24.5, 10, -25), q(-6, -27.5, -6.5, -28, -7, -28));
  punkt(c, 3, -6.5, 3, f, 2);
}
const rehFarbe = z => sommer(z.m) ? {fell: '#a8592b', fern: '#6f3a1c', bauch: 'rgba(224,176,128,.75)', huf: '#1d1410', spiegel: '#f0dcb8', kopf: '#a25a30', grau: '#7d4a2c'} : {fell: '#8b7460', fern: '#56473a', bauch: 'rgba(206,190,168,.7)', huf: '#1d1612', spiegel: '#fbf6ea', kopf: '#86705d', grau: '#5d4c40'};
const reh = bock => ({
  h: 68, sack: 31, schritt: 46, sprung: 120, ober: -72, unter: -34, farbe: rehFarbe,
  rumpf: [[-45, -60], [-33, -70], [-10, -66], [12, -66], [27, -70], [37, -61], [36, -47], [25, -37], [4, -36], [-16, -39], [-31, -41], [-43, -47], [-48, -54]],
  hals: {o: [18, -67], u: [37, -50], auf: [47, -99], ab: [72, -16], d: bock ? 13 : 10, kw: [.32, 1.15], biege: .5},
  vorn: {x: 27, y: -46, l: [24, 24], b: [12, 5, 3.3], knick: 1, huf: 4.5, fern: 7, fuss: 1}, hinten: {x: -33, y: -48, l: [25, 28], b: [20, 6.5, 3.4], knick: -1, huf: 4.5, fern: -8, fuss: -4},
  blatt: [25, -52, 9.5], leib: [-5, -54, 41, 17],
  hinterm(c, f) { punkt(c, -43, -57, 7.5, f.spiegel, 10, .25); if (!bock) punkt(c, -45, -47, 2.2, f.spiegel, 4); },
  davor(c, f) { c.save(); c.globalAlpha = .9; punkt(c, -45.5, -57, 3.2, f.spiegel, 8.5, .22); c.restore(); if (bock) strich(c, f.grau, 2, [-8, -37, -5, -33, -4, -34]); },
  kopf: {r: 11, form: [[-5, -5], [2, -8], [9, -7], [17, -2], [22, 1], [23, 4], [20, 7], [12, 8], [4, 9], [-4, 6]],
    fern(c, f, z) { lauscher(c, f.fern, -1, -5, 17, 5, -1.9); if (bock) { c.save(); c.translate(3, 0); rehkrone(c, z.m, true); c.restore(); } },
    mal(c, f, z) {
      c.save(); c.globalAlpha = .55; punkt(c, 15, -.5, 5, f.grau, 2.6, .45); c.restore();
      punkt(c, 18, 5.3, 3.2, '#f3e8d2', 1.7, .2); punkt(c, 22, 2, 1.9, '#15100d', 2.1); auge(c, 7.5, -2.2, 1.7);
      if (bock) rehkrone(c, z.m); lauscher(c, f.fell, -2, -4, 18, 5.5, -2.45 + Math.sin(z.t * 2.1) * .12, '#e8d8c0');
    }},
});
const geweih = (c, f, hell) => {
  strich(c, f, 5.5, [4, -14, -26, -44, -8, -84]); strich(c, f, 4.2, [-8, -84, -2, -96, 8, -104], [-9, -82, -16, -94, -14, -108], [-10, -80, -24, -88, -28, -98]);
  strich(c, f, 4, [2, -18, 20, -24, 30, -42], [-3, -28, 14, -36, 20, -52], [-12, -50, 4, -56, 12, -72]);
  if (hell) strich(c, hell, 1.7, [28, -38, 29, -40, 30, -42], [18.5, -48, 19.5, -50, 20, -52], [10.5, -68, 11.5, -70, 12, -72], [5, -101, 7, -103, 8, -104], [-14.5, -102, -14, -105, -14, -108], [-26, -94, -27, -96, -28, -98]);
};
const BAU = {
  rehbock: reh(true), rehgeiss: reh(false),
  hirsch: {
    h: 128, sack: 56, schritt: 84, sprung: 200, ober: -130, unter: -64, farbe: {fell: '#85583a', fern: '#4e3322', bauch: 'rgba(60,38,26,.6)', huf: '#1a120d', hals: '#6d4630', kopf: '#7d543a', spiegel: '#d9b27c', maehne: '#4f3323'},
    rumpf: [[-84, -108], [-62, -126], [-22, -121], [20, -124], [46, -132], [68, -116], [70, -88], [50, -66], [12, -63], [-28, -69], [-58, -75], [-82, -86], [-90, -98]],
    hals: {o: [28, -127], u: [70, -86], auf: [92, -176], ab: [136, -34], d: 29, kw: [.28, 1.05], biege: .25},
    vorn: {x: 52, y: -86, l: [45, 45], b: [24, 10, 6.5], knick: 1, huf: 9, fern: 13, fuss: 2}, hinten: {x: -60, y: -90, l: [46, 53], b: [38, 13, 6.8], knick: -1, huf: 9, fern: -15, fuss: -8},
    blatt: [48, -94, 17], leib: [-8, -97, 78, 32],
    hinterm(c, f) { punkt(c, -81, -104, 13, f.spiegel, 18, .3); strich(c, f.fern, 6, [-88, -112, -96, -106, -95, -94]); },
    davor(c, f) { c.save(); c.globalAlpha = .85; punkt(c, -86, -103, 5, f.spiegel, 14, .22); c.restore(); },
    amHals(c, f, z, {kx, ky, hals}) { if (z.kopf > .4) { c.globalAlpha = .7; fuell(c, f.maehne, hals); c.globalAlpha = 1; return; } c.fillStyle = f.maehne; c.beginPath(); c.moveTo(74, -84); const n = 7; for (let i = 0; i <= n; i++) { const t = i / n, x = misch(74, kx + 8, t), y = misch(-84, ky + 14, t); c.lineTo(x + 7 * (1 - t * .5) + Math.sin(i * 2.3 + z.t) * .8, y + 8 * (1 - t * .6)); c.lineTo(x - 2, y - 3); } c.lineTo(misch(28, kx, .8), misch(-112, ky, .8)); c.lineTo(46, -104); c.closePath(); c.globalAlpha = .7; c.fill(); c.globalAlpha = 1; },
    kopf: {r: 21, form: [[-9, -10], [4, -16], [18, -13], [34, -4], [43, 1], [46, 7], [41, 13], [26, 15], [8, 18], [-8, 13]],
      fern(c, f) { lauscher(c, f.fern, -3, -10, 27, 8, -2); c.save(); c.translate(8, 2); geweih(c, '#3b2716'); c.restore(); },
      mal(c, f, z) { punkt(c, 37, 10, 6, '#cdb08a', 3.2, .2); punkt(c, 43.5, 4, 3.6, '#15100d', 4); auge(c, 15, -5, 3); geweih(c, '#59402a', '#eadbb8'); lauscher(c, f.fell, -5, -9, 29, 8.5, -2.6 + Math.sin(z.t * 1.7) * .1, '#b99772'); }},
  },
  keiler: {
    h: 96, sack: 34, schritt: 50, sprung: 130, ober: -106, unter: -32, farbe: {fell: '#3b342f', fern: '#1e1a17', bauch: 'rgba(20,16,14,.6)', huf: '#0d0b09', ruecken: 'rgba(120,104,88,.35)', kopf: '#37302b', borste: '#17130f', bein: '#2a2420'},
    rumpf: [[-76, -62], [-64, -80], [-36, -90], [0, -99], [34, -105], [62, -95], [78, -78], [76, -54], [56, -36], [20, -31], [-20, -34], [-52, -40], [-72, -47], [-80, -55]],
    hals: {o: [40, -103], u: [70, -42], auf: [84, -70], ab: [86, -40], d: 50, kw: [.3, .62]},
    vorn: {x: 46, y: -50, l: [26, 26], b: [24, 11, 7], knick: 1, huf: 8, fern: 9, fuss: 0}, hinten: {x: -52, y: -54, l: [28, 30], b: [32, 12, 7], knick: -1, huf: 8, fern: -10, fuss: -5},
    blatt: [44, -62, 15], leib: [-2, -66, 75, 32],
    hinterm(c, f, z) { strich(c, f.fern, 3.5, [-78, -62, -90, -54 + Math.sin(z.t * 5) * 3, -87, -38]); punkt(c, -87, -34, 3, f.borste, 6); },
    davor(c, f) { c.fillStyle = f.borste; c.beginPath(); c.moveTo(-40, -87); for (let i = 0; i <= 17; i++) { const x = -38 + i * 7, y = -88 - 14 * Math.sin((i + 2) / 19 * Math.PI) - (x > 0 ? 3 : 0); c.lineTo(x - 5, y - 8); c.lineTo(x, y); } c.lineTo(72, -80); c.lineTo(30, -96); c.closePath(); c.fill(); },
    kopf: {r: 24, form: [[-16, -28], [0, -26], [14, -14], [32, -5], [46, 0], [51, 5], [51, 13], [45, 17], [28, 18], [12, 25], [-12, 27], [-20, 0]],
      fern(c, f) { lauscher(c, f.fern, 2, -22, 18, 7, -1.7); },
      mal(c, f) { punkt(c, 50, 8, 3.2, '#5b4a40', 6.2); punkt(c, 51, 6.5, 1, '#120d0a', 1.6); punkt(c, 51, 10.5, 1, '#120d0a', 1.6); c.save(); c.globalAlpha = .4; punkt(c, 30, 7, 15, '#8d7a68', 5, .25); c.restore(); auge(c, 14, -7, 2);
        strich(c, '#f4ead2', 3, [36, 15, 41, 12, 38, 3]); lauscher(c, f.fell, -3, -20, 21, 8, -2, '#6b5a4d'); }},
  },
  fuchs: {
    h: 38, sack: 16, schritt: 34, sprung: 84, ober: -41, unter: -18, farbe: {fell: '#c4622a', fern: '#6e3518', bauch: 'rgba(240,226,206,.9)', huf: '#1b120d', socke: '#2a1a12', ab: .05, kopf: '#c86a30', weiss: '#f6ecdc'},
    rumpf: [[-32, -33], [-24, -39], [-5, -38], [13, -39], [24, -38], [30, -29], [26, -21], [12, -18], [-8, -21], [-22, -22], [-33, -26]],
    hals: {o: [13, -39], u: [30, -26], auf: [37, -47], ab: [44, -17], d: 13, kw: [.12, .75]},
    vorn: {x: 20, y: -27, l: [14, 14.5], b: [8, 4.2, 3.2], knick: 1, huf: 3.4, fern: 5, fuss: 0}, hinten: {x: -24, y: -29, l: [15, 17], b: [13, 5, 3.3], knick: -1, huf: 3.4, fern: -6, fuss: -3},
    blatt: [18, -29, 6.5], leib: [-3, -30, 31, 11],
    hinterm(c, f, z) { c.save(); c.translate(-30, -32); c.rotate(z.renn ? .12 : -.28 + Math.sin(z.t * 1.5) * .05); fuell(c, f.fell, this.lunte ||= kurve([[2, -4], [-14, -8], [-32, -8], [-46, -2], [-52, 1], [-44, 5], [-28, 7], [-12, 5], [2, 4]])); fuell(c, f.weiss, this.blume ||= kurve([[-42, -4], [-48, -1], [-53, 1], [-45, 5], [-40, 4], [-43, 0]])); c.restore(); },
    kopf: {r: 9, form: [[-6, -4], [0, -8], [7, -6], [12, -1], [20, 2.5], [20.5, 4.5], [16, 6.5], [6, 8], [-4, 7]],
      fern(c, f) { lauscher(c, f.fern, 1, -6, 11, 4, -1.45); },
      mal(c, f) { fuell(c, f.weiss, this.backe ||= kurve([[-3, 7.5], [3, 3.5], [11, 3], [19, 4.8], [15, 6.8], [6, 8.3]])); punkt(c, 20, 3.2, 1.5, '#120c09'); auge(c, 7.2, -1, 1.15); lauscher(c, f.fell, -2, -5, 12.5, 4.6, -1.75, '#2a1a12'); }},
  },
  dachs: {
    h: 32, sack: 9, schritt: 24, sprung: 50, ober: -39, unter: -8, farbe: {fell: '#8c8a83', fern: '#26231f', bauch: 'rgba(28,24,20,.95)', huf: '#0e0c0a', bein: '#25211d', ruecken: 'rgba(210,208,198,.4)', kopf: '#f0ece2', hals: '#6c6a64'},
    rumpf: [[-38, -19], [-32, -31], [-12, -38], [12, -36], [28, -30], [38, -20], [34, -10], [12, -7], [-16, -7], [-34, -10]],
    hals: {o: [22, -32], u: [34, -10], auf: [42, -22], ab: [43, -13], d: 17, kw: [.15, .5]},
    vorn: {x: 24, y: -14, l: [8, 8.5], b: [11, 8, 6], knick: 1, huf: 5, fern: 5, fuss: 1}, hinten: {x: -24, y: -15, l: [9, 9], b: [14, 8, 6], knick: -1, huf: 5, fern: -5, fuss: -2},
    blatt: [22, -20, 7], leib: [-1, -22, 36, 14],
    hinterm(c, f) { fuell(c, '#a9a69d', this.pinsel ||= kurve([[-34, -26], [-44, -24], [-51, -16], [-44, -14], [-34, -16]])); },
    kopf: {r: 9, form: [[-6, -9], [3, -8], [12, -3], [20, 1.5], [21, 4], [17, 6.5], [6, 7.5], [-6, 8]],
      fern(c) { punkt(c, 0, -9, 3, '#4a4740'); },
      mal(c) { fuell(c, '#191614', this.zuegel ||= kurve([[-7, -6], [3, -5], [12, -1], [18, 1.5], [13, 3], [4, 1.5], [-7, 2]])); punkt(c, 20.5, 2.5, 1.8, '#120e0c'); punkt(c, 9, -1.3, 1.2, '#000'); punkt(c, 9.4, -1.7, .45, '#fff'); punkt(c, -3.5, -7.5, 3.4, '#2b2723', 2.8); punkt(c, -3.7, -8.8, 2, '#f4f0e6', 1); }},
  },
  luchs: {
    h: 66, sack: 27, schritt: 48, sprung: 130, ober: -68, unter: -34, farbe: {fell: '#b58d62', fern: '#6e5439', bauch: 'rgba(240,228,206,.85)', huf: '#94714c', kopf: '#ba9369', fleck: '#4c3623', weiss: '#f3e8d4'},
    rumpf: [[-44, -56], [-34, -67], [-10, -62], [12, -61], [27, -64], [38, -55], [36, -42], [20, -36], [-8, -38], [-27, -41], [-42, -46]],
    hals: {o: [18, -63], u: [37, -46], auf: [46, -73], ab: [54, -30], d: 20, kw: [.05, .6]},
    vorn: {x: 27, y: -46, l: [24, 24], b: [14, 9, 7.5], knick: 1, huf: 7.5, fern: 8, fuss: 1}, hinten: {x: -32, y: -49, l: [25, 28], b: [22, 10, 7.5], knick: -1, huf: 7.5, fern: -9, fuss: -4},
    blatt: [24, -50, 10], leib: [-4, -51, 40, 15],
    hinterm(c, f) { strich(c, f.fell, 7, [-42, -60, -50, -62, -54, -54]); punkt(c, -54.5, -51.5, 4, '#1c130c', 5); },
    muster(c, f) { for (const [x, y] of [[-36, -58], [-28, -50], [-24, -61], [-14, -53], [-10, -44], [-4, -58], [4, -49], [10, -58], [16, -46], [22, -56], [-34, -47], [28, -50], [-18, -46]]) punkt(c, x, y, 2.3, f.fleck, 1.5, .4); },
    davor(c, f) { for (const [x, y] of [[-33, -44], [-29, -36], [-36, -38], [25, -38], [29, -32], [26, -26]]) punkt(c, x, y, 1.7, f.fleck, 1.2); },
    kopf: {r: 13, form: [[-9, -6], [-2, -13], [8, -12], [14, -5], [17, 1], [15, 7], [7, 10], [-4, 10], [-10, 3]],
      fern(c, f) { lauscher(c, f.fern, 3, -10, 12, 4.5, -1.35); strich(c, '#0f0a06', 1.4, [5.5, -21, 6.5, -25, 7, -29]); },
      mal(c, f) { fuell(c, f.weiss, this.bart ||= kurve([[-9, 2], [-2, 4], [6, 3], [5, 10], [-2, 13], [-5, 19], [-10, 12], [-12, 6]])); strich(c, f.fleck, 1, [-9, 4, -7, 9, -7, 14], [-5, 5, -3, 9, -4, 12]); punkt(c, 13, 4.5, 4, f.weiss, 3.2); punkt(c, 16.5, 1.5, 1.7, '#7a4338', 1.3); punkt(c, 8.5, -3, 2, '#d9b33c', 1.7); punkt(c, 8.9, -3, .8, '#120c08', 1.5); strich(c, f.fleck, 1.3, [5, -6.5, 8, -8, 11, -6.5]);
        lauscher(c, f.fell, -4, -9, 14, 5.5, -1.7, '#e6d5bb'); strich(c, '#0f0a06', 1.7, [-5.5, -22, -6, -28, -5, -33]); }},
  },
  kuh: {
    h: 140, sack: 60, schritt: 80, sprung: 150, ober: -142, unter: -56, farbe: {fell: '#a5582c', fern: '#5f3118', bauch: 'rgba(245,238,226,.85)', huf: '#201712', bein: '#efe7da', kopf: '#f2ebe0', hals: '#a5582c'},
    rumpf: [[-90, -124], [-74, -139], [-30, -137], [20, -138], [56, -140], [78, -128], [84, -98], [70, -70], [30, -58], [-26, -56], [-62, -64], [-86, -80], [-95, -102]],
    hals: {o: [44, -139], u: [82, -88], auf: [110, -136], ab: [132, -30], d: 36, kw: [.5, 1.1]},
    vorn: {x: 58, y: -78, l: [40, 40], b: [26, 15, 11], knick: 1, huf: 13, fern: 14, fuss: 0}, hinten: {x: -70, y: -84, l: [42, 46], b: [38, 17, 11], knick: -1, huf: 13, fern: -14, fuss: -5},
    blatt: [52, -98, 18], leib: [-5, -98, 88, 40],
    hinterm(c, f, z) { strich(c, '#8a4722', 5, [-92, -124, -104 + Math.sin(z.t * 1.8) * 7, -96, -98 + Math.sin(z.t * 1.8) * 12, -62]); punkt(c, -98 + Math.sin(z.t * 1.8) * 12, -56, 5, '#f2ebe0', 10); punkt(c, -46, -56, 15, '#e5aa9b', 11); },
    muster(c) { c.fillStyle = '#f5efe5'; c.fill(this.fleck ||= kurve([[-40, -142], [-18, -128], [-6, -104], [-20, -78], [-44, -84], [-58, -112]])); c.fill(this.fleck2 ||= kurve([[28, -146], [44, -130], [40, -112], [24, -116], [14, -134]])); },
    amHals(c, f, z, {kx, ky}) { const x = misch(82, kx, .45), y = misch(-88, ky, .45) + 9; strich(c, '#3a2517', 4, [misch(44, kx, .45), misch(-139, ky, .45), x - 2, y - 10, x, y]); c.fillStyle = '#d8a63a'; c.beginPath(); c.moveTo(x - 5, y); c.lineTo(x + 6, y); c.lineTo(x + 10, y + 15); c.lineTo(x - 9, y + 15); c.fill(); },
    kopf: {r: 24, form: [[-12, -12], [2, -20], [18, -16], [36, -4], [47, 4], [48, 14], [40, 20], [22, 19], [4, 20], [-10, 14]],
      fern(c) { strich(c, '#c9bda6', 5, [4, -17, 10, -28, 18, -29]); },
      mal(c, f, z) { punkt(c, 43, 10, 8, '#d79a8b', 9); punkt(c, 46, 7, 1.6, '#4b2a24', 2.4); auge(c, 15, -5, 3); strich(c, '#e6dcc8', 5.5, [-2, -17, 0, -30, 10, -33]); lauscher(c, f.fell, -8, -9, 24, 8, -3 + Math.sin(z.t * 2) * .15, '#d79a8b'); c.fillStyle = '#f2c230'; c.fillRect(-26, -11, 7, 8); }},
  },
};
/* Abwandlungen aus denselben Bauplänen */
const neuerBau = (a, x) => { const {rumpfweg, ...r} = a; return {...r, ...x, kopf: {...a.kopf, weg: null, ...x.kopf}, hals: {...a.hals, ...x.hals}, vorn: {...a.vorn, ...x.vorn}, hinten: {...a.hinten, ...x.hinten}}; };
BAU.ueberlaeufer = neuerBau(BAU.keiler, {farbe: {fell: '#6a4f3b', fern: '#35271d', bauch: 'rgba(40,28,20,.55)', huf: '#0d0b09', ruecken: 'rgba(150,120,90,.35)', kopf: '#64493a', borste: '#33251b', bein: '#4a372a'},
  rumpf: [[-74, -66], [-62, -82], [-36, -88], [0, -92], [32, -95], [58, -88], [72, -74], [72, -56], [54, -42], [20, -38], [-20, -40], [-52, -46], [-70, -52], [-77, -58]],
  kopf: {mal(c, f) { punkt(c, 50, 8, 3, '#7a6252', 6); punkt(c, 51, 6.5, 1, '#120d0a', 1.6); punkt(c, 51, 10.5, 1, '#120d0a', 1.6); auge(c, 14, -7, 2.3); lauscher(c, f.fell, -3, -20, 22, 8, -2, '#8a705c'); }}});
BAU.bache = neuerBau(BAU.ueberlaeufer, {farbe: {...BAU.ueberlaeufer.farbe, fell: '#53483f', kopf: '#4d433b', bein: '#3b332c', borste: '#262019', fern: '#2a241f'},
  davor(c, f, z) { BAU.keiler.davor(c, f); c.fillStyle = '#8f6f61'; for (const x of [-26, -12, 2]) { c.beginPath(); c.ellipse(x, -36, 3.5, 5, 0, 0, KREIS); c.fill(); } }});
BAU.frischling = {h: 30, sack: 9, schritt: 17, sprung: 40, ober: -33, unter: -11, farbe: {fell: '#a9713c', fern: '#5d3c20', bauch: 'rgba(225,190,140,.7)', huf: '#1b130d', kopf: '#a06b3a', streif: '#f0d6a0'},
  rumpf: [[-24, -21], [-18, -29], [-2, -32], [14, -31], [24, -24], [21, -14], [4, -11], [-16, -13]], hals: {o: [10, -31], u: [22, -14], auf: [26, -22], ab: [27, -12], d: 14, kw: [.3, .6]},
  vorn: {x: 14, y: -15, l: [8, 8], b: [7, 3.6, 2.7], knick: 1, huf: 3, fern: 4, fuss: 0}, hinten: {x: -14, y: -16, l: [8.5, 9], b: [9, 4, 2.7], knick: -1, huf: 3, fern: -4, fuss: -2}, blatt: [12, -20, 5], leib: [0, -21, 24, 11],
  hinterm(c, f, z) { strich(c, f.fern, 1.3, [-23, -21, -28, -20 + Math.sin(z.t * 9) * 2, -27, -14]); },
  muster(c, f) { c.globalAlpha = .9; strich(c, f.streif, 2.2, [-24, -24, 0, -31, 24, -25], [-24, -19, 0, -26, 24, -20], [-20, -15, 0, -20, 20, -16]); c.globalAlpha = 1; },
  kopf: {r: 7, form: [[-5, -8], [1, -7], [7, -2], [15, 1], [16, 4], [13, 6], [4, 7], [-5, 7]], mal(c, f) { punkt(c, 15.5, 2.8, 1.2, '#5b3a2a', 2); auge(c, 5, -1.5, 1); lauscher(c, f.fern, -1, -6, 6.5, 2.6, -1.9); }}};
const groesser = (b, k) => { const p = l => l.map(([x, y]) => [x * k, y * k]), q = v => v.map(x => x * k), bein = l => ({...l, x: l.x * k, y: l.y * k, l: q(l.l), b: q(l.b), huf: l.huf * k, fern: l.fern * k, fuss: l.fuss * k}); return {...b, rumpfweg: null, h: b.h * k, sack: b.sack * k, schritt: b.schritt * k, sprung: b.sprung * k, ober: b.ober * k, unter: b.unter * k, rumpf: p(b.rumpf), hals: {...b.hals, o: q(b.hals.o), u: q(b.hals.u), auf: q(b.hals.auf), ab: q(b.hals.ab), d: b.hals.d * k}, vorn: bein(b.vorn), hinten: bein(b.hinten), blatt: q(b.blatt), leib: q(b.leib), kopf: {...b.kopf, r: b.kopf.r * k, weg: null, form: p(b.kopf.form)}}; };
const rute = (x, y, l, d, w, spitze) => function (c, f, z) { c.save(); c.translate(x, y); c.rotate(w + (z.renn ? .9 : 0) + Math.sin(z.t * 1.6) * .06); fuell(c, f.fell, this.rute1 ||= kurve([[3, -d * .4], [-l * .35, -d * .55], [-l * .8, -d * .45], [-l, 0], [-l * .8, d * .5], [-l * .35, d * .55], [3, d * .4]])); if (spitze) fuell(c, spitze, this.rute2 ||= kurve([[-l * .78, -d * .4], [-l, 0], [-l * .78, d * .45]])); c.restore(); };
{
  const hund = (k, farbe, rest, kopfform) => { const b = groesser(BAU.fuchs, k); return {...b, farbe, ...rest(k), kopf: {...b.kopf, form: kopfform.map(([x, y]) => [x * k, y * k]),
    fern(c, f) { c.save(); c.scale(k, k); lauscher(c, f.fern, 1, -6, 9, 4, -1.4); c.restore(); },
    mal(c, f) { c.save(); c.scale(k, k); fuell(c, f.weiss, this.backe ||= kurve([[-3, 8], [3, 4], [11, 3.2], [18, 4.8], [14, 7.5], [6, 9]])); punkt(c, 19, 2.8, 1.7, '#120c09'); punkt(c, 7, -1, 1.1, f.auge); punkt(c, 7.2, -1, .6, '#0b0705'); lauscher(c, f.fell, -2, -5, 10, 4.6, -1.7, f.innen); c.restore(); }}}; };
  BAU.schakal = hund(1.24, {fell: '#b08a55', fern: '#6a5030', bauch: 'rgba(238,222,190,.85)', huf: '#1b120d', kopf: '#b18752', weiss: '#f1e4c8', ruecken: 'rgba(50,40,32,.55)', auge: '#8a5a20', innen: '#6a4c30'}, k => ({hinterm: rute(-37, -41, 34, 13, -.95, '#241a12')}), [[-6, -4], [0, -8.5], [7, -6.5], [12, -1.5], [19, 1.8], [19.5, 4.3], [15, 7], [6, 8.5], [-4, 7.5]]);
  BAU.wolf = hund(2.02, {fell: '#8b857a', fern: '#4f4b45', bauch: 'rgba(222,216,202,.85)', huf: '#5f5a51', kopf: '#8f887a', weiss: '#ebe5d8', ruecken: 'rgba(38,36,34,.6)', auge: '#e0a92e', innen: '#55504a'}, k => ({hinterm: rute(-62, -68, 54, 20, -1.15, '#2a2724'),
    amHals(c, f, z, {hals}) { c.save(); c.clip(hals); c.globalAlpha = .5; strich(c, '#4a4640', 4, [20, -84, 40, -96, 62, -106], [30, -76, 48, -84, 66, -94]); c.restore(); }}), [[-7, -5], [0, -9.5], [7, -7.5], [12, -3], [19, 0], [20, 4], [16, 8], [6, 9.5], [-5, 9]]);
  BAU.wolf.hals.d = 34;
}
BAU.dackel = {h: 25, sack: 7, schritt: 18, sprung: 40, ober: -28, unter: -9, farbe: {fell: '#7a3f1e', fern: '#47230f', bauch: 'rgba(150,88,48,.6)', huf: '#1b120d', kopf: '#7d4220', ohr: '#4f2812'},
  rumpf: [[-30, -18], [-24, -25], [-4, -25], [16, -26], [26, -24], [31, -16], [26, -9], [4, -9], [-18, -10], [-29, -12]], hals: {o: [17, -26], u: [30, -14], auf: [35, -33], ab: [41, -11], d: 9, kw: [.1, .55]},
  vorn: {x: 22, y: -13, l: [7, 7], b: [8, 5, 4], knick: 1, huf: 4, fern: 4, fuss: 0}, hinten: {x: -22, y: -14, l: [7, 8], b: [10, 5, 4], knick: -1, huf: 4, fern: -4, fuss: -2}, blatt: [20, -18, 5], leib: [0, -18, 30, 9],
  hinterm(c, f, z) { strich(c, f.fell, 3, [-28, -22, -38, -26, -42, -33 + Math.sin(z.t * 14) * 4]); },
  amHals(c, f, z, {kx, ky}) { strich(c, '#e23b1f', 2.6, [misch(17, kx, .55), misch(-26, ky, .55), misch(24, kx, .6), misch(-20, ky, .6), misch(31, kx, .5), misch(-14, ky, .5)]); },
  kopf: {r: 7, form: [[-6, -4], [0, -7], [6, -5.5], [11, -1], [20, 1], [20.5, 4], [15, 5.5], [5, 6.5], [-4, 6]], mal(c, f) { punkt(c, 20, 1.8, 1.6, '#120c09'); auge(c, 7, -2, 1.15); fuell(c, f.ohr, this.ohr ||= kurve([[-3, -5], [1, -4], [2, 3], [0, 10], [-5, 10], [-7, 3]])); }}};
/* Feldhase: sitzt als Kugel, flüchtet gestreckt */
const hasenlauf = {h: 30, sack: 11, schritt: 30, sprung: 92, ober: -30, unter: -12, farbe: {fell: '#9a7448', fern: '#5f4629', bauch: 'rgba(244,234,214,.9)', huf: '#5b432a', kopf: '#9c774c'},
  rumpf: [[-31, -22], [-22, -31], [-4, -29], [14, -27], [25, -23], [23, -15], [6, -12], [-16, -12], [-30, -15]], hals: {o: [14, -28], u: [25, -17], auf: [31, -30], ab: [33, -14], d: 11, kw: [.1, .6]},
  vorn: {x: 18, y: -18, l: [10, 10], b: [6, 3.6, 3], knick: 1, huf: 3, fern: 4, fuss: 0}, hinten: {x: -20, y: -20, l: [13, 16], b: [14, 5, 3.6], knick: -1, huf: 4, fern: -4, fuss: 2}, blatt: [14, -21, 6], leib: [-3, -21, 29, 10],
  hinterm(c) { punkt(c, -32, -23, 5, '#f7f1e3', 4); punkt(c, -33, -26, 4, '#2a1d12', 2); }, kopf: {r: 7, form: [[-6, -3], [0, -7], [7, -5], [11, 0], [10, 4], [4, 6], [-5, 5]], mal(c, f, z) { loeffel(c, f, z.renn ? 2.85 : 1.85); hasengesicht(c, f); }}};
const loeffel = (c, f, w) => { for (const [dx, d, fa] of [[2, .18, f.fern], [0, 0, f.fell]]) { c.save(); c.translate(-2 + dx, -4); c.rotate(-w + d); fuell(c, fa, new Path2D('M0 -2C8 -5 18 -4 23 0 18 4 8 4 0 2Z')); fuell(c, '#1b120b', new Path2D('M18 -2.800C21 -2 22 -1 23 0 22 1 21 2 18 2.600Z')); c.restore(); } };
const hasengesicht = (c, f) => { fuell(c, f.kopf, kurve(hasenlauf.kopf.form)); punkt(c, 4, 4, 5, '#e9dcc0', 2, -.1); punkt(c, 10.8, .5, 1, '#3b241a'); auge(c, 4, -1.8, 1.6); };
function hase(c, z, zauber) {
  const f = hasenlauf.farbe, tu = z.gang > .15 || z.lieg > .05;
  if (zauber) fluegel(c, z, tu ? -6 : -4, tu ? -26 : -26);
  if (tu) vierbeiner(c, hasenlauf, {...z, renn: z.renn || z.gang > .15});
  else {
    punkt(c, -19, -7, 5, '#f7f1e3', 4.5);
    if (z.rand) { c.save(); c.translate(0, -.8); fuell(c, z.rand, sitz.koerper); c.restore(); }
    fuell(c, f.fell, sitz.koerper); c.save(); c.clip(sitz.koerper); punkt(c, 10, -6, 9, '#efe3cb', 16); c.restore();
    c.save(); c.globalAlpha = .3; punkt(c, -7, -12, 11, '#3b2814', 11); c.restore(); punkt(c, -6, -12, 10, f.fell, 11);
    c.fillStyle = f.fell; glied(c, [[9, -17], [11, -8], [13, -2]], [6, 4, 3.6]); punkt(c, -6, -2.3, 10, f.fern, 2.6); punkt(c, 14, -1.8, 4, f.fell, 1.9);
    c.save(); c.translate(13, misch(-37, -15, z.kopf)); c.rotate(z.kopf * .5); loeffel(c, f, 1.75 + Math.sin(z.t * 1.9) * .12); hasengesicht(c, f); c.restore();
  }
  if (zauber) { const [x, y, w] = tu ? [31, -30, .1] : [13, misch(-37, -15, z.kopf), z.kopf * .5]; c.save(); c.translate(x, y); c.rotate(w); strich(c, '#4a3018', 1.7, [3, -6, 4, -14, 9, -19], [4.5, -12, 9, -13, 12, -12], [0, -6, -2, -14, 2, -21], [-.5, -13, -5, -15, -6, -19]); fuell(c, '#fff', new Path2D('M8 3.5 9.2 8 10.3 3.400Z')); c.restore(); }
}
const sitz = {koerper: kurve([[-20, -4], [-21, -15], [-14, -27], [-2, -31], [8, -34], [16, -32], [17, -20], [14, -8], [13, 0], [-12, 0]])};
const fluegel = (c, z, x, y) => { c.save(); c.translate(x, y); c.rotate(-.5 + Math.sin(z.t * (z.renn ? 22 : 4)) * (z.renn ? .5 : .12)); for (let i = 0; i < 6; i++) { c.save(); c.rotate(-i * .19); fuell(c, i % 2 ? '#3f6f86' : '#2c5063', new Path2D(`M0 0C-10 -4 -${24 + i * 2} -4 -${31 + i * 2} 2 -${22 + i} 5 -8 5 0 0Z`)); c.restore(); } c.restore(); };

/* Vögel */
function schreitvogel(c, z, reiher) {
  const f = reiher ? {leib: '#8f9aa3', schwinge: '#3e474e', kopf: '#eef0f0', schnabel: '#e0a92a', bein: '#8b7a45'} : {leib: '#f6f3ea', schwinge: '#16130f', kopf: '#f6f3ea', schnabel: '#e0401c', bein: '#d23c1c'};
  const bein = (u, x) => { const [dx, dy] = tritt(z.ph + u, 40 * z.gang, 22 * z.gang, .6), k = gelenk(x, -44 + z.lieg * 34, x + dx + z.lieg * 22, dy, 23, 24, -1); c.fillStyle = f.bein; glied(c, [[x, -44 + z.lieg * 34], ...k], [3.4, 2.8, 2]); strich(c, f.bein, 1.7, [k[1][0], k[1][1], k[1][0] + 4, k[1][1], k[1][0] + 8, k[1][1] + 1]); };
  bein(.5, -3); bein(0, 3);
  c.save(); c.translate(0, z.lieg * 34);
  const k = z.kopf, kx = misch(28, 44, k), ky = misch(-98, -22, k), w = misch(.12, 1.05, k);
  c.strokeStyle = f.kopf; c.lineCap = 'round'; c.lineWidth = 7.5; c.beginPath(); c.moveTo(18, -62); if (reiher) c.bezierCurveTo(44, -72, 8, -88, kx, ky); else c.quadraticCurveTo(misch(30, 40, k), misch(-78, -60, k), kx, ky); c.stroke();
  fuell(c, f.leib, vogelleib); fuell(c, f.schwinge, vogelschwinge);
  c.save(); c.translate(kx, ky); c.rotate(w); c.fillStyle = f.schnabel; c.beginPath(); c.moveTo(3, -3); c.lineTo(31, 1.5); c.lineTo(3, 3); c.fill(); punkt(c, 0, 0, 6, f.kopf, 5); if (reiher) strich(c, '#14181a', 2, [1, -4, -8, -6, -18, 0]); auge(c, 2, -1, 1.1); c.restore();
  c.restore();
}
const vogelleib = kurve([[-30, -44], [-22, -58], [0, -66], [18, -66], [25, -57], [14, -45], [-8, -41]]), vogelschwinge = kurve([[-36, -42], [-26, -56], [-4, -61], [6, -54], [-8, -46], [-24, -42]]);
function uhu(c, z) {
  c.fillStyle = '#4a3828'; c.fillRect(-7, -112, 14, 112); punkt(c, 0, -112, 7, '#6d543c', 2.5);
  c.save(); c.translate(0, -112 + z.lieg * 90);
  const f = '#8a6238';
  fuell(c, '#5d4022', kurve([[-9, -6], [-5, 14], [5, 14], [9, -6]])); fuell(c, f, kurve([[-17, -22], [-14, -46], [0, -52], [14, -46], [17, -22], [9, -2], [-9, -2]]));
  for (let i = 0; i < 4; i++) for (let j = -1; j < 2; j++) strich(c, '#3b2714', 1.9, [j * 7 + (i % 2) * 3 - 1, -38 + i * 9, j * 7 + (i % 2) * 3, -35 + i * 9, j * 7 + (i % 2) * 3, -32 + i * 9]);
  fuell(c, '#5d4022', kurve([[-18, -24], [-15, -44], [-10, -40], [-10, -12], [-14, -6]])); fuell(c, '#5d4022', kurve([[18, -24], [15, -44], [10, -40], [10, -12], [14, -6]]));
  const d = Math.sin(z.t * .7) * 5, zu = z.t % 4.3 < .16;
  c.translate(d, -54); punkt(c, 0, 0, 16, f, 13); for (const s of [-1, 1]) { fuell(c, '#3b2714', new Path2D(`M${s * 5} -9 ${s * 16} -24 ${s * 14} -5Z`)); punkt(c, s * 6.5 + d * .3, 0, 6.2, '#c79a63'); punkt(c, s * 6.5 + d * .3, 0, 4.2, zu ? '#6d4d2a' : '#ff9a1c'); if (!zu) punkt(c, s * 6.5 + d * .3, 0, 2, '#0c0703'); }
  c.fillStyle = '#1d140b'; c.beginPath(); c.moveTo(-2 + d * .3, 2); c.lineTo(2 + d * .3, 2); c.lineTo(d * .3, 9); c.fill();
  c.restore();
  for (const x of [-5, 1]) strich(c, '#d9a441', 2, [x, -113, x + 2, -110, x + 4, -113]);
}

/* ---------- Schwammerlsucher ----------
   beuge 0 aufrecht bis 1 gebückt, arm: 'korb', 'pilz' (zeigt einen Fund her), 'faust' (schimpft), leer = Korb ist weg */
function sucher(c, z) {
  const frau = z.frau, j = frau ? {rock: '#4f5a6e', jacke: '#7d4f5b', dunkel: '#51333c', hose: '#4f5a6e', schuh: '#3a2a1c'} : {jacke: '#6b5234', dunkel: '#44341f', hose: '#4b5240', schuh: '#2b1f15'};
  const b = z.beuge, hx = misch(0, -14, b), hy = misch(-88, -58, b), w = misch(.05, 1.25, b) + (z.renn ? .25 : 0), lauf = z.renn ? 1.4 : 1;
  const sx = hx + Math.sin(w) * 50, sy = hy - Math.cos(w) * 50;
  const bein = (u, fern) => { const [dx, dy] = tritt(z.ph + u, 58 * lauf * z.gang, 15 * lauf * z.gang, .6), fx = hx * .3 + dx + (1 - z.gang) * (fern ? 9 : -6), l = Math.max(42.3, Math.hypot(fx - hx, dy - 4 - hy) / 2 * 1.001), k = gelenk(hx, hy, fx, dy - 4, l, l, 1); c.fillStyle = fern ? '#2f3329' : j.hose; glied(c, [[hx, hy], ...k], [18, 14, 10]); c.fillStyle = j.schuh; c.beginPath(); c.ellipse(k[1][0] + 5, k[1][1] + 1, 10, 4.5, 0, 0, KREIS); c.fill(); };
  const arm = (x, y, fern) => { const k = gelenk(sx, sy + 5, x, y, 27, 27, y < sy ? 1 : -1); c.fillStyle = fern ? j.dunkel : j.jacke; glied(c, [[sx, sy + 5], ...k], [13, 10, 8]); punkt(c, k[1][0], k[1][1], 4.5, '#dba27c'); return k[1]; };
  const schwung = Math.sin(z.ph * KREIS) * 16 * z.gang;
  /* ferne Hand: Korb */
  const korb = (x, y) => { strich(c, '#5b3d20', 2.2, [x - 13, y + 17, x, y - 12, x + 13, y + 17]); if (!z.leer) for (const [dx, dy, r, f] of [[-7, 14, 6, '#8a5226'], [2, 12, 7, '#a5632e'], [9, 15, 5, '#e0a13a']]) { c.fillStyle = '#efe2c6'; c.fillRect(x + dx - 2, y + dy, 4, 7); c.fillStyle = f; c.beginPath(); c.ellipse(x + dx, y + dy + 1, r, r * .75, 0, Math.PI, 0); c.fill(); } c.fillStyle = '#9a6a35'; c.beginPath(); c.moveTo(x - 16, y + 16); c.lineTo(x + 16, y + 16); c.lineTo(x + 12, y + 32); c.lineTo(x - 12, y + 32); c.fill(); strich(c, '#6f4820', 1.5, [x - 15, y + 21, x, y + 21, x + 15, y + 21], [x - 14, y + 26, x, y + 26, x + 14, y + 26]); };
  if (!z.leer) { const h = b > .5 ? [sx - 22, -24] : arm(sx + 14 - schwung, hy - 2, true); korb(...(b > .5 ? [hx - 34, -32] : h)); if (b > .5) arm(sx - 2, -6, true); } else arm(z.arm === 'faust' ? sx + 20 : sx + 12 - schwung, z.arm === 'faust' ? sy - 44 + Math.sin(z.t * 15) * 5 : hy, true);
  bein(.5, true); bein(0, false);
  if (frau) { c.fillStyle = j.rock; c.beginPath(); c.moveTo(hx - 13, hy - 8); c.lineTo(hx + 13, hy - 8); c.lineTo(hx + 20 + schwung * .3, hy + 44); c.lineTo(hx - 20 + schwung * .3, hy + 44); c.fill(); }
  c.fillStyle = z.rand || j.jacke; glied(c, [[hx - .8, hy - 1], [sx - .8, sy - 1.5]], [29, 35]);
  c.fillStyle = j.jacke; glied(c, [[hx, hy + 2], [sx, sy]], [28, 34]); punkt(c, hx, hy + 2, 14, j.jacke, 11);
  strich(c, j.dunkel, 1.6, [hx + Math.cos(w) * 8, hy + Math.sin(w) * 8, (hx + sx) / 2 + Math.cos(w) * 10, (hy + sy) / 2 + Math.sin(w) * 10, sx + Math.cos(w) * 9, sy + Math.sin(w) * 9]);
  const kw = w * .72, kx = sx + Math.sin(kw) * 27 + 2, ky = sy - Math.cos(kw) * 27;
  c.fillStyle = '#c98f6b'; glied(c, [[sx, sy - 6], [kx, ky + 4]], [11, 10]);
  c.save(); c.translate(kx, ky); c.rotate(kw * .8);
  punkt(c, 0, 0, 11, '#dfa983', 12.5); punkt(c, 11.5, 1.5, 3.3, '#d4946d', 2.6); auge(c, 6, -2, 1.3); strich(c, '#6a4a35', 1.6, [3.5, -5.5, 6, -7.2, 9, -5.8]);
  if (frau) { fuell(c, '#c23b2a', kurve([[5, -12], [-4, -15], [-13, -8], [-14, 4], [-9, 12], [-2, 12], [-5, 2], [-1, -8]])); for (const [x, y] of [[-8, -8], [-10, 1], [-7, 7], [-2, -12]]) punkt(c, x, y, 1.3, '#fff'); strich(c, '#8c3a2c', 1.7, [6, 6, 8, 7.5, 10, 6]); }
  else { fuell(c, '#d8d2c4', kurve([[-5, 3], [2, 4], [9, 4.5], [10, 9], [4, 15], [-5, 12]])); strich(c, '#7e3a2a', 1.5, [5, 6, 7.5, 7, 9.5, 6]); fuell(c, '#54462c', kurve([[-10, -7], [-8, -17], [2, -20], [9, -16], [11, -8]])); c.fillStyle = '#463a24'; c.beginPath(); c.ellipse(1, -7.5, 18, 3.4, .06, 0, KREIS); c.fill(); strich(c, '#9c3a22', 2.2, [-9.5, -10, 1, -12, 10.5, -10]); }
  c.restore();
  if (z.arm === 'pilz') { const [x, y] = arm(sx + 26, sy - 32, false); c.fillStyle = '#f2e6cb'; c.beginPath(); c.ellipse(x, y - 7, 5, 8, 0, 0, KREIS); c.fill(); c.fillStyle = '#8c5326'; c.beginPath(); c.ellipse(x, y - 13, 13, 9, 0, Math.PI, 0); c.fill(); }
  else if (z.arm === 'faust') arm(sx + 27 + Math.sin(z.t * 17) * 4, sy - 34 + Math.cos(z.t * 17) * 5, false);
  else if (b > .5) arm(sx + 12 + Math.sin(z.t * 4) * 6, -5, false);
  else arm(sx + 6 + schwung, hy - 1, false);
}

/* Alles, was sich zeigt. frei: Gruppe und Name in den Schusszeiten der App. p = Punkte, l = Länge, v = Tempo in cm/s */
const WILD = {
  rehbock: {n: 'Rehbock', frei: ['Rehwild', 'Älterer Bock'], p: 150, l: 130, v: 85, f: 480},
  rehgeiss: {n: 'Rehgeiß', frei: ['Rehwild', 'Geiß und Kitz'], p: 100, l: 130, v: 85, f: 480},
  hirsch: {n: 'Rothirsch', frei: ['Rotwild', 'Hirsch der Altersklassen I und II'], p: 250, l: 240, v: 110, f: 560, monate: [8, 9, 10, 11, 12, 1, 2]},
  keiler: {n: 'Keiler', frei: ['Schwarzwild', 'Keiler, nichtführende Bache, Frischling'], p: 200, l: 220, v: 90, f: 480},
  ueberlaeufer: {n: 'Überläufer', frei: ['Schwarzwild', 'Keiler, nichtführende Bache, Frischling'], p: 120, l: 160, g: .72, v: 90, f: 480},
  fuchs: {n: 'Fuchs', frei: ['Raubwild', 'Fuchs, Steinmarder, Waldiltis, Wiesel, Marderhund, Waschbär'], p: 130, l: 120, v: 125, f: 460},
  dachs: {n: 'Dachs', frei: ['Raubwild', 'Dachs'], p: 140, l: 90, v: 60, f: 260},
  schakal: {n: 'Goldschakal', frei: ['Raubwild', 'Goldschakal'], p: 180, l: 120, v: 130, f: 480},
  hase: {n: 'Feldhase', frei: ['Hase und Kaninchen', 'Feldhase'], p: 160, l: 65, v: 150, f: 520, mal: hase},
  raurackl: {n: 'Raurackl', p: 600, l: 70, v: 120, f: 560, mal: (c, z) => hase(c, z, true)},
  bache: {n: 'Bache', tabu: 'Führende Bache! Die Frischlinge brauchen sie.', p: -400, l: 330, g: .9, v: 70, f: 400},
  luchs: {n: 'Luchs', tabu: 'Luchs! Streng geschützt.', p: -500, l: 110, v: 80, f: 520},
  wolf: {n: 'Wolf', tabu: 'Wolf! Das gibt viel Papierkram.', p: -500, l: 170, v: 130, f: 560},
  storch: {n: 'Storch', tabu: 'Der Storch! Wer bringt jetzt die Kinder?', p: -400, l: 80, v: 45, f: 200, monate: [4, 5, 6, 7, 8], mal: (c, z) => schreitvogel(c, z)},
  reiher: {n: 'Graureiher', tabu: 'Graureiher! Der war nicht frei.', p: -300, l: 80, v: 40, f: 200, monate: [9, 10, 11, 12, 1, 2, 3], mal: (c, z) => schreitvogel(c, z, true)},
  uhu: {n: 'Uhu', tabu: 'Uhu! Der jagt hier länger als du.', p: -500, l: 40, v: 0, f: 0, mal: uhu},
  kuh: {n: 'Kuh', tabu: 'Die Kuh vom Nachbarn! Die Rechnung kommt.', p: -400, l: 260, v: 45, f: 160, monate: [5, 6, 7, 8, 9, 10]},
  dackel: {n: 'Dackel', tabu: 'Knapp vorbei am Waldi! Das ist ein Dackel.', p: -400, l: 80, v: 150, f: 330},
  sucher: {n: 'Schwammerlsucher', l: 90, v: 70, f: 260, mal: sucher},
};
const ruhe = (x = {}) => ({ph: 0, gang: 0, renn: false, kopf: 0, lieg: 0, t: 0, m: 7, beuge: 0, ...x});
/* Zeichnet ein Stück mit den Füßen am Ursprung, Maße in Zentimetern */
function malWild(c, art, z) {
  const w = WILD[art], g = w.g || 1;
  c.save(); if (g !== 1) c.scale(g, g);
  if (w.mal) w.mal(c, z); else vierbeiner(c, BAU[art], z);
  if (art === 'bache') for (let i = 0; i < 4; i++) { c.save(); c.translate(-128 - i * 46 + Math.sin(z.t * 1.3 + i * 2) * 7, (i % 2) * 5); vierbeiner(c, BAU.frischling, {...z, ph: z.ph * 2.4 + i * .37, t: z.t + i * 1.7, kopf: z.gang > .3 ? 0 : (i % 2 ? z.kopf : 1 - z.kopf)}); c.restore(); }
  c.restore();
}
/* Kleines Bild für Listen */
function portrait(c, art, b, h, m, boden = .94) {
  const w = WILD[art], hoch = {rehbock: 138, rehgeiss: 122, hirsch: 290, keiler: 120, ueberlaeufer: 88, fuchs: 64, dachs: 46, schakal: 78, hase: 68, raurackl: 68, sucher: 190, luchs: 112, wolf: 126}[art] || 150, links = {fuchs: 84, dachs: 52, hirsch: 95, keiler: 90, ueberlaeufer: 64, hase: 24, raurackl: 40, sucher: 40, schakal: 60, wolf: 90}[art] || 52, breit = links + ({hirsch: 142, keiler: 138, ueberlaeufer: 100, fuchs: 58, dachs: 64, hase: 28, raurackl: 28, sucher: 50, schakal: 74, wolf: 118}[art] || 74);
  const k = Math.min(b / breit, h * boden / hoch);
  c.save(); c.translate((b - breit * k) / 2 + links * k, h * boden); c.scale(k, k); malWild(c, art, ruhe({m, kopf: 0, t: .4})); c.restore();
}
/* ---------- Kleines 3D ----------
   x rechts, y hoch, gelaufen wird nach -z. Jede Ecke hat Ort, Richtung, Farbe, Stoff und zwei Beiwerte (Bildort oder Gelenk). */
const farben = new Map();
const rgb = f => { if (typeof f !== 'string') return f; let c = farben.get(f); if (!c) farben.set(f, c = [1, 3, 5].map(i => parseInt(f.slice(i, i + 2), 16) / 255)); return c; };
const ton = (f, k) => rgb(f).map(x => Math.min(1, x * k));
const misch3 = (a, b, t) => { a = rgb(a); b = rgb(b); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
const weich = (a, b, x) => { x = klemm((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
/* Ort, dann Drehung um y, x und z, dann Größe */
const mat = (x, y, z, ry = 0, rx = 0, rz = 0, g = 1, gy = g, gz = g) => {
  const a = Math.cos(ry), b = Math.sin(ry), c = Math.cos(rx), d = Math.sin(rx), e = Math.cos(rz), f = Math.sin(rz);
  return [g * (a * e + b * d * f), g * c * f, g * (a * d * f - b * e), 0, gy * (b * d * e - a * f), gy * c * e, gy * (b * f + a * d * e), 0, gz * b * c, -gz * d, gz * a * c, 0, x, y, z, 1];
};
const mul = (a, b) => { const o = new Array(16); for (let s = 0; s < 4; s++) for (let z = 0; z < 4; z++) o[s * 4 + z] = a[z] * b[s * 4] + a[4 + z] * b[s * 4 + 1] + a[8 + z] * b[s * 4 + 2] + a[12 + z] * b[s * 4 + 3]; return o; };
const mal4 = (m, x, y, z, w = 1) => [0, 1, 2, 3].map(i => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i] * w);
const einheit = ([x, y, z]) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
const kreuz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const wuerfel = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* ---------- Stoffe ---------- Nummern gelten im Programm und im Shader; 1 bis 12 sind zugleich Bildlagen */
const GLATT = 0, KIES = 1, GRAS = 2, FELL = 3, RINDE = 4, HOLZ = 5, TUCH = 6, STEIN = 7, SCHNEE = 8, ZWEIG = 9, LAUB = 10, HALM = 11, KAHL = 12, BODEN = 13, WASSER = 14, LICHTSTOFF = 15, RINGE = 16, LACK = 17, LEDER = 18, AUGE = 19, HAUTSTOFF = 20, FLOCKE = 21;
const BILD = 256, LAGEN = 13;
/* Alle Oberflächen entstehen beim Start im Gerät: kachelbares Rauschen, Steinchen und gezeichnete Zweige. Mittelgrau lässt die Farbe unverändert. */
function bilder() {
  const N = BILD, alles = new Uint8Array(N * N * 4 * LAGEN);
  const wolke = (px, py, okt, saat, rau = .5) => { const o = new Float32Array(N * N); let st = 1, su = 0; for (let k = 0; k < okt; k++) { const a = Math.min(N, px << k), b = Math.min(N, py << k), r = wuerfel(saat + k * 91), t = new Float32Array(a * b); for (let i = 0; i < t.length; i++) t[i] = r(); for (let y = 0; y < N; y++) { const v = y * b / N, j = v | 0, f = v - j, fy = f * f * (3 - 2 * f), z0 = j * a, z1 = (j + 1) % b * a; for (let x = 0; x < N; x++) { const u = x * a / N, i = u | 0, e = u - i, fx = e * e * (3 - 2 * e), i1 = (i + 1) % a, p = t[z0 + i] + (t[z0 + i1] - t[z0 + i]) * fx, q = t[z1 + i] + (t[z1 + i1] - t[z1 + i]) * fx; o[y * N + x] += st * (p + (q - p) * fy); } } su += st; st *= rau; } for (let i = 0; i < o.length; i++) o[i] = klemm((o[i] / su - .5) * 1.5 + .5, 0, 1); return o; };
  /* Steinchen: Abstand zur nächsten und übernächsten Zelle */
  const zellen = (z, saat) => { const r = wuerfel(saat), P = new Float32Array(z * z * 3), h = new Float32Array(N * N), t = new Float32Array(N * N); for (let i = 0; i < P.length; i++) P[i] = r(); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x * z / N, v = y * z / N, i = u | 0, j = v | 0; let a = 9, b = 9, n = 0; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const k = ((j + q + z) % z * z + (i + p + z) % z) * 3, dx = i + p + .15 + P[k] * .7 - u, dy = j + q + .15 + P[k + 1] * .7 - v, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; n = P[k + 2]; } else if (d < b) b = d; } const R = .2 + .36 * n; h[y * N + x] = Math.sqrt(Math.max(0, 1 - a / (R * R))); t[y * N + x] = n; } return [h, t]; };
  const lage = (l, f) => { const a = l * N * N * 4; for (let i = 0; i < N * N; i++) { const q = f(i, i % N, i / N | 0); for (let k = 0; k < 4; k++) alles[a + i * 4 + k] = klemm(q[k], 0, 1) * 255; } };
  const g1 = wolke(4, 4, 5, 11), g2 = wolke(8, 8, 4, 23), g3 = wolke(32, 32, 3, 37), g4 = wolke(64, 64, 2, 41);
  lage(0, i => [g1[i], g2[i], g3[i], g4[i]]);
  { const [a, at] = zellen(36, 5), [b, bt] = zellen(15, 9), [c, ct] = zellen(58, 13); lage(KIES, i => { const gr = bt[i] > .7 ? b[i] * .9 : 0, h = Math.max(a[i] * .62, gr, c[i] * .34), t = gr >= h ? bt[i] * 2.6 - 1.9 : a[i] * .62 >= h ? at[i] : ct[i], k = h > .05 ? .36 + .07 * h + .25 * (t - .45) : .35 + .08 * (g4[i] - .5), q = k + .1 * (g2[i] - .5) + .05 * (g4[i] - .5); return [q * 1.03, q, q * (.92 + (h > .05 ? t * .13 : 0)), h]; }); }
  { const a = wolke(128, 26, 2, 51), b = wolke(200, 44, 1, 53), c = wolke(22, 9, 3, 57); lage(FELL, i => { const h = .5 * a[i] + .25 * b[i] + .25 * c[i], k = .5 + (a[i] - .5) * .26 + (b[i] - .5) * .14 + (c[i] - .5) * .13; return [k, k * .99, k * .97, h]; }); }
  { const a = wolke(18, 5, 4, 61), b = wolke(40, 10, 3, 67); lage(RINDE, i => { const q = Math.abs(a[i] - .5) * 2, h = weich(.02, .42, q) * .8 + b[i] * .2, k = .2 + h * .34 + (b[i] - .5) * .25; return [k * 1.02, k, k * .97, h]; }); }
  { const a = wolke(26, 3, 4, 71), b = wolke(90, 4, 2, 73); lage(HOLZ, (i, x) => { const s = Math.sin((x / N * 9 + a[i] * 3.2) * KREIS) * .5 + .5, k = .44 + a[i] * .14 - s * s * s * .13 + (b[i] - .5) * .14; return [k * 1.03, k, k * .95, k * 1.2]; }); }
  { const a = wolke(90, 90, 2, 81), b = wolke(12, 12, 4, 83); lage(TUCH, (i, x, y) => { const w = (Math.sin(x / N * KREIS * 64) * Math.sin(y / N * KREIS * 64)) * .5 + .5, k = .42 + a[i] * .1 + (b[i] - .5) * .2 + w * .06; return [k, k, k, .5 + (a[i] - .5) * .5 + w * .3]; }); }
  { const a = wolke(5, 5, 6, 91, .6), b = wolke(20, 20, 4, 93); lage(STEIN, i => { const r = weich(0, .12, Math.abs(b[i] - .5)), k = .28 + a[i] * .36 - (1 - r) * .1; return [k, k, k * .99, a[i] * .8 + r * .2]; }); }
  lage(SCHNEE, i => { const k = .48 + (g2[i] - .5) * .07 + (g4[i] > .93 ? .05 : 0); return [k, k * 1.003, k * 1.012, g1[i] * .6 + g3[i] * .4]; });
  /* Gezeichnet: Wiese von oben, Zweige, Laub, Halme */
  const c = Object.assign(document.createElement('canvas'), {width: N, height: N}), x = c.getContext('2d', {willReadFrequently: true}), grau = (k, a = 1) => `rgba(${k | 0},${k * 1.01 | 0},${k * .9 | 0},${a})`;
  const fertig = (l, karte) => { const d = x.getImageData(0, 0, N, N).data; lage(l, i => { const a = d[i * 4 + 3] / 255, k = a > .02 ? [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]].map(v => v / 255) : [.42, .42, .38]; return [...k, karte ? a : klemm((k[1] - .2) * 1.7, 0, 1)]; }); x.clearRect(0, 0, N, N); };
  const strich = (x0, y0, x1, y1, b, f, kx = (x0 + x1) / 2, ky = (y0 + y1) / 2) => { x.strokeStyle = f; x.lineWidth = b; x.beginPath(); x.moveTo(x0, y0); x.quadraticCurveTo(kx, ky, x1, y1); x.stroke(); };
  { const r = wuerfel(7); x.fillStyle = grau(84); x.fillRect(0, 0, N, N); x.lineCap = 'round'; for (let i = 0; i < 6500; i++) { const a = r() * N, b = r() * N, w = r() * KREIS, l = 5 + r() * 11, k = 72 + 82 * i / 6500 * (.5 + r() * .85), p = Math.cos(w) * l, q = Math.sin(w) * l; for (const [u, v] of [[0, 0], [a > N - 24 ? -N : a < 24 ? N : 0, 0], [0, b > N - 24 ? -N : b < 24 ? N : 0]]) { if ((u || v) || (!u && !v)) strich(a + u, b + v, a + p + u, b + q + v,   .7 + r() * .7, grau(k)); } } fertig(GRAS); }
  { const r = wuerfel(17); x.lineCap = 'round'; const ast = (x0, y0, w, l, nadel) => { const x1 = x0 + Math.cos(w) * l, y1 = y0 + Math.sin(w) * l; strich(x0, y0, x1, y1, 1.6, grau(72)); for (let t = 0; t < 1; t += 2.1 / l) { const a = x0 + (x1 - x0) * t, b = y0 + (y1 - y0) * t; for (const s of [-1, 1]) { const q = w + s * (.75 + r() * .45), n = nadel * (1 - t * .35) * (.75 + r() * .4); strich(a, b, a + Math.cos(q) * n, b + Math.sin(q) * n, 1.5, grau(66 + 70 * r() + 46 * t)); } } };
    strich(0, 128, 236, 128, 4, grau(70)); for (let i = 0; i < 17; i++) { const a = 4 + i * 13.4, l = Math.min(112, 34 + a * .9, (252 - a) * .98) * (.86 + r() * .2); for (const s of [-1, 1]) ast(a + r() * 5, 128, s * (.78 + r() * .2), l, 13); } ast(150, 128, 0, 96, 13); fertig(ZWEIG, true); }
  { const r = wuerfel(27), blatt = (a, b, w, l, k) => { x.save(); x.translate(a, b); x.rotate(w); x.fillStyle = grau(k); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(l * .45, -l * .46, l, 0); x.quadraticCurveTo(l * .45, l * .46, 0, 0); x.fill(); strich(0, 0, l * .9, 0, .8, grau(k * .72)); x.restore(); };
    for (let i = 0; i < 9; i++) { const w = i * .7 + r(); strich(128, 128, 128 + Math.cos(w) * 92, 128 + Math.sin(w) * 92, 2, grau(70)); } for (let i = 0; i < 150; i++) { const w = r() * KREIS, d = Math.sqrt(r()) * 98; blatt(128 + Math.cos(w) * d, 128 + Math.sin(w) * d, w + (r() - .5) * 2.4, 19 + r() * 10, 78 + 82 * i / 150 * (.7 + r() * .6)); } fertig(LAUB, true); }
  { const r = wuerfel(37); x.lineCap = 'round'; for (let i = 0; i < 30; i++) { const a = 128 + (r() - .5) * 74, h = 110 + r() * 138, z = (r() - .5) * 170; for (let k = 0; k < 2; k++) strich(a, 256, a + z, 256 - h * (1 - Math.abs(z) / 420), k ? 2.2 : 5 - r() * 1.5, grau((k ? 132 : 96) + 60 * r()), a + z * .12, 256 - h * .62); } fertig(HALM, true); }
  { const r = wuerfel(47); x.lineCap = 'round'; const zw = (a, b, w, l, d) => { const a1 = a + Math.cos(w) * l, b1 = b + Math.sin(w) * l; strich(a, b, a1, b1, d, grau(104 + r() * 36)); if (d > .9) for (let i = 0; i < 4; i++) { const t = .3 + .7 * i / 3; zw(a + (a1 - a) * t, b + (b1 - b) * t, w + (i % 2 ? 1 : -1) * (.35 + r() * .45), l * (.66 - i * .06), d * .62); } }; zw(0, 128, 0, 120, 6); zw(60, 128, .45, 90, 4); zw(70, 128, -.45, 90, 4); fertig(KAHL, true); }
  return alles;
}

/* ---------- Netze ---------- */
class Netz {
  constructor(tu) { this.d = []; this.m = null; this.s = GLATT; this.w = 0; this.t = [0, 0]; tu?.(this); }
  st(s, w = 0) { this.s = s; this.w = w; return this; }
  rein(x, y, z, tu, ry = 0, rx = 0, rz = 0, g = 1) { const alt = this.m, s = this.s, m = mat(x, y, z, ry, rx, rz, g); this.m = alt ? mul(alt, m) : m; tu(this); this.m = alt; this.s = s; return this; }
  ecke(p, n, f, t = this.t) { if (this.s === HOLZ && t === this.t && !t[0]) t = [p[0] + p[1] * .7, p[2]]; if (this.m) { p = mal4(this.m, p[0], p[1], p[2]); n = einheit(mal4(this.m, n[0], n[1], n[2], 0)); } this.d.push(p[0], p[1], p[2], n[0], n[1], n[2], this.w, f[0], f[1], f[2], this.s, t[0], t[1]); }
  drei(a, b, c, f, na, nb, nc, ta, tb, tc) { f = rgb(f); if (!na) na = nb = nc = einheit(kreuz(minus(b, a), minus(c, a))); this.ecke(a, na, f, ta); this.ecke(b, nb, f, tb); this.ecke(c, nc, f, tc); return this; }
  vier(a, b, c, d, f, n) { const k = n || einheit(kreuz(minus(b, a), minus(c, a))); this.drei(a, b, c, f, k, k, k); return this.drei(a, c, d, f, k, k, k); }
  /* Gitter aus Ringen: q(i, j) → [Ort, Richtung, Farbe, Beiwerte] */
  gitter(nu, nv, q) { const v = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) v.push(q(i / nu, j / nv, i, j)); const e = k => this.ecke(v[k][0], v[k][1], rgb(v[k][2]), v[k][3]); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; e(a); e(b); e(d); e(a); e(d); e(c); } return this; }
  /* Farbe darf von der Richtung abhängen: f(nx, ny, nz) */
  kugel(x, y, z, rx, ry, rz, f, {s = 12, r = 8} = {}) { return this.gitter(s, r, (u, v) => { const a = Math.PI * v, b = KREIS * u, n = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)]; return [[x + n[0] * rx, y + n[1] * ry, z + n[2] * rz], einheit([n[0] / rx, n[1] / ry, n[2] / rz]), typeof f === 'function' ? f(...n) : f]; }); }
  /* Rohr durch viele Punkte [x, y, z, r], mit weichem Übergang; bei() gibt Gelenk und Gewicht */
  schlauch(p, f, {s = 8, zu = true, platt = 1, bei, deckel = f} = {}) {
    const r = p.map((a, i) => { const v = p[Math.max(0, i - 1)], h = p[Math.min(p.length - 1, i + 1)], w = einheit(minus(h, v)), u = einheit(kreuz(w, Math.abs(w[1]) > .93 ? [0, 0, 1] : [0, 1, 0])), q = kreuz(w, u), nr = (h[3] - v[3]) / (Math.hypot(...minus(h, v)) || 1); return {a, w, u, q, nr}; });
    const rm = Math.max(1, Math.round(KREIS * Math.max(...p.map(a => a[3])) * 1.15)), lg = [0]; for (let i = 1; i < p.length; i++) lg.push(lg[i - 1] + Math.hypot(...minus(p[i], p[i - 1]))); const fas = !bei && !this.t[0] && (this.s === RINDE || this.s === HOLZ), vs = p[0][0] * .37 + p[0][2] * .61;
    const pu = (i, k) => { const {a, w, u, q, nr} = r[i], b = KREIS * k, c = Math.cos(b), d = Math.sin(b), n = [0, 1, 2].map(j => u[j] * c + q[j] * d); return [[0, 1, 2].map(j => a[j] + n[j] * a[3] * (j ? 1 : platt)), einheit([0, 1, 2].map(j => n[j] - w[j] * nr)), typeof f === 'function' ? f(i / (r.length - 1), c, d) : f, fas ? [k * rm, lg[i] * 1.1 + vs] : bei?.(i, a)]; };
    this.gitter(s, r.length - 1, (u, v, i, j) => pu(j, u));
    if (zu) for (const [i, k] of [[0, -1], [r.length - 1, 1]]) if (r[i].a[3] > .004) { const n = r[i].w.map(x => x * k), t = bei?.(i, r[i].a), st = this.s; if (deckel !== f) this.s = RINGE; for (let j = 0; j < s; j++) { const a = pu(i, j / s), b = pu(i, (j + 1) / s), e = k > 0 ? [a, b] : [b, a], uv = q => deckel !== f ? [Math.cos(KREIS * q / s) * r[i].a[3], Math.sin(KREIS * q / s) * r[i].a[3]] : t; this.drei(r[i].a, e[0][0], e[1][0], typeof deckel === 'function' ? e[0][2] : deckel, n, n, n, deckel !== f ? [0, 0] : t, uv(k > 0 ? j : j + 1), uv(k > 0 ? j + 1 : j)); } this.s = st; }
    return this;
  }
  rohr(x0, y0, z0, x1, y1, z1, r0, r1, f, mehr = {}) { return this.schlauch([[x0, y0, z0, r0], [x1, y1, z1, r1]], f, mehr); }
  /* Kasten mit leicht gebrochenen Kanten, die das Licht fangen */
  kasten(x, y, z, b, h, t, f, oben = f) {
    const H = [b / 2, h / 2, t / 2], k = Math.min(.035, b * .22, h * .22, t * .22), S = [-1, 1], L0 = H.indexOf(Math.max(...H)), vz = Math.abs(Math.sin(x * 7.3 + y * 13.7 + z * 5.1)) * 3;
    for (let a = 0; a < 3; a++) { const u = (a + 1) % 3, v = (a + 2) % 3; for (const s of S) { const n = [0, 0, 0]; n[a] = s; const e = (i, j) => { const q = [x, y, z]; q[a] += s * H[a]; q[u] += i * (H[u] - k); q[v] += j * (H[v] - k); return q; }, P = s > 0 ? [e(-1, -1), e(1, -1), e(1, 1), e(-1, 1)] : [e(-1, 1), e(1, 1), e(1, -1), e(-1, -1)], g = rgb(a === 1 && s > 0 ? oben : f), T = this.s === HOLZ ? P.map(q => [q[(L0 + 1) % 3] + q[(L0 + 2) % 3] * .8 + vz, q[L0] + vz * 3]) : []; for (const i of [0, 1, 2, 0, 2, 3]) this.ecke(P[i], n, g, T[i]); } }
    for (let a = 0; a < 3; a++) { const u = (a + 1) % 3, v = (a + 2) % 3; for (const i of S) for (const j of S) { const n1 = [0, 0, 0], n2 = [0, 0, 0]; n1[u] = i; n2[v] = j; const e = (l, q) => { const p = [x, y, z]; p[a] += l * (H[a] - k); p[u] += i * (H[u] - (q ? k : 0)); p[v] += j * (H[v] - (q ? 0 : k)); return p; }; const A = e(-1, 0), B = e(1, 0), C = e(1, 1), E = e(-1, 1), g = rgb(f); this.drei(A, B, C, g, n1, n1, n2); this.drei(A, C, E, g, n1, n2, n2); } }
    return this;
  }
  /* Drehkörper um y: Profil [r, y], von oben nach unten */
  dreh(x, y, z, p, f, s = 16, mehr = {}) { const n = p.map((a, i) => { const v = p[Math.max(0, i - 1)], h = p[Math.min(p.length - 1, i + 1)]; return einheit([v[1] - h[1], h[0] - v[0], 0]); }); return this.gitter(s, p.length - 1, (u, v, i, j) => { const w = KREIS * u, c = Math.cos(w), d = Math.sin(w), q = mehr.welle ? 1 + mehr.welle * Math.sin(w * (mehr.n || 5)) * (1 - v) : 1; return [[x + c * p[j][0] * q, y + p[j][1], z + d * p[j][0] * q * (mehr.oval || 1)], [n[j][0] * c, n[j][1], n[j][0] * d], typeof f === 'function' ? f(v, u) : f]; }); }
  /* Karte mit Bild: vier Ecken, u läuft von a nach b, v von a nach d */
  karte(a, b, c, d, f, n, fb = f) { const g = rgb(f), h = rgb(fb), N = Array.isArray(n[0]) ? n : [n, n, n, n]; this.ecke(a, N[0], g, [.01, .99]); this.ecke(b, N[1], h, [.99, .99]); this.ecke(c, N[2], h, [.99, .01]); this.ecke(a, N[0], g, [.01, .99]); this.ecke(c, N[2], h, [.99, .01]); this.ecke(d, N[3], g, [.01, .01]); return this; }
}
/* ---------- Gewachsene Körper ----------
   Kegelstümpfe mit runden Enden fließen ineinander; daraus wird ein glattes Netz gerechnet.
   Teil: [x0,y0,z0,r0, x1,y1,z1,r1, Gruppe, Breite]. x zählt beidseitig. Gruppen: 0 Leib, 1 vorn, 2 hinten, 3 Hals und Kopf, 4 Rute */
const GELENK = [0, 1, 3, 5, 6];
function wachse(n, teile, {zelle = .03, k = .05, farbe, stoff = FELL, bein, knie, flach = 0}) {
  const T = teile.map(t => { const [a, b, c, r, d, e, f, q, g = 0, w = 1] = t, l = (d - a) ** 2 + (e - b) ** 2 + (f - c) ** 2 || 1e-9; return {a, b, c, r, dx: d - a, dy: e - b, dz: f - c, dr: q - r, l, g, w}; });
  const dg = [9, 9, 9, 9, 9], smin = (a, b, h) => { const q = Math.max(h - Math.abs(a - b), 0) / h; return Math.min(a, b) - q * q * h * .25; };
  const feld = (x, y, z) => { x = Math.abs(x); dg[0] = dg[1] = dg[2] = dg[3] = dg[4] = 9; for (const t of T) { const px = (x - t.a) / t.w, py = y - t.b, pz = z - t.c, h = klemm((px * t.dx + py * t.dy + pz * t.dz) / t.l, 0, 1), ex = px - h * t.dx, ey = py - h * t.dy, ez = pz - h * t.dz, d = (Math.sqrt(ex * ex + ey * ey + ez * ez) - t.r - h * t.dr) * (t.w < 1 ? t.w * .4 + .6 : 1); dg[t.g] = smin(dg[t.g], d, k); } return smin(smin(smin(smin(dg[0], dg[1], k), dg[2], k), dg[3], k), dg[4], k); };
  let lo = [9, 9, 9], hi = [-9, -9, -9]; for (const t of T) { const r = Math.max(t.r, t.r + t.dr) * Math.max(1, t.w) + zelle * 2, q = [[t.a, t.b, t.c], [t.a + t.dx * t.w, t.b + t.dy, t.c + t.dz]]; for (const p of q) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i] - r); hi[i] = Math.max(hi[i], p[i] + r); } }
  const H = Math.ceil(Math.max(hi[0], -lo[0]) / zelle) + 1, X = H * 2 + 1, Y = Math.ceil((hi[1] - lo[1]) / zelle) + 1, Z = Math.ceil((hi[2] - lo[2]) / zelle) + 1, F = new Float32Array(X * Y * Z), id = (i, j, l) => (l * Y + j) * X + i;
  for (let l = 0; l < Z; l++) for (let j = 0; j < Y; j++) for (let i = 0; i <= H; i++) F[id(H + i, j, l)] = F[id(H - i, j, l)] = feld(i * zelle, lo[1] + j * zelle, lo[2] + l * zelle);
  const nr = new Int32Array(X * Y * Z).fill(-1), E = [], e = zelle * .35;
  for (let l = 0; l < Z - 1; l++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
    let m = 0, sx = 0, sy = 0, sz = 0; const w = c => F[id(i + (c & 1), j + (c >> 1 & 1), l + (c >> 2))];
    for (let c = 0; c < 8; c++) for (const a of [1, 2, 4]) if (!(c & a)) { const p = w(c), q = w(c | a); if (p < 0 !== q < 0) { const t = p / (p - q); m++; sx += (c & 1) + (a === 1 ? t : 0); sy += (c >> 1 & 1) + (a === 2 ? t : 0); sz += (c >> 2) + (a === 4 ? t : 0); } }
    if (!m) continue; let x = (i - H + sx / m) * zelle, y = lo[1] + (j + sy / m) * zelle, z = lo[2] + (l + sz / m) * zelle, g;
    for (let q = 0; q < 2; q++) { const d = feld(x, y, z); g = einheit([feld(x + e, y, z) - feld(x - e, y, z), feld(x, y + e, z) - feld(x, y - e, z), feld(x, y, z + e) - feld(x, y, z - e)]); if (!q) { x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; } }
    feld(x, y, z); let b = 0, bw = 0, gr = 0; for (let q = 1; q < 5; q++) { const u = klemm(.5 + .5 * (dg[0] - dg[q]) / (k * 1.6), 0, 1); if (u > bw) { bw = u; b = GELENK[q]; gr = q; } } if (b && b < 5 && x < 0) b++;
    const kw = b && b < 5 && knie ? weich(knie[gr - 1][0] + .05, knie[gr - 1][0] - .05, y) * bw : 0;
    nr[id(i, j, l)] = E.length; E.push([[x, y, z], g, rgb(farbe(x, y, z, g, dg[1] < dg[0] && dg[1] < dg[2] ? 1 : dg[2] < dg[0] ? 2 : dg[3] < dg[0] ? 3 : dg[4] < dg[0] ? 4 : 0)), b ? [b + bw * .99, kw] : [0, 0]]);
  }
  const alt = n.s; n.s = stoff; const q = (a, b, c, d, u) => { const v = [nr[a], nr[b], nr[c], nr[d]]; if (v.some(x => x < 0)) return; if (u) v.reverse(); for (const i of [0, 1, 2, 0, 2, 3]) { const o = E[v[i]]; n.ecke(o[0], o[1], o[2], o[3]); } };
  for (let l = 1; l < Z - 1; l++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) { const a = F[id(i, j, l)] < 0;
    if (a !== F[id(i + 1, j, l)] < 0) q(id(i, j - 1, l - 1), id(i, j, l - 1), id(i, j, l), id(i, j - 1, l), !a); if (a !== F[id(i, j + 1, l)] < 0) q(id(i - 1, j, l - 1), id(i - 1, j, l), id(i, j, l), id(i, j, l - 1), !a); if (a !== F[id(i, j, l + 1)] < 0) q(id(i - 1, j - 1, l), id(i, j - 1, l), id(i, j, l), id(i - 1, j, l), !a); }
  n.s = alt; return n;
}

/* ---------- Shader ---------- */
const STELLE = `#version 300 es
precision highp float;precision highp int;
layout(location=0) in vec3 p;layout(location=1) in vec4 n;layout(location=2) in vec4 c;layout(location=3) in vec2 t;layout(location=4) in vec4 i;layout(location=5) in vec4 j;
uniform mat4 m;uniform float ze;uniform int ge;uniform vec4 kn[7];uniform vec2 kk[7];
vec2 dr(vec2 a,vec2 o,float w){a-=o;float x=cos(w),y=sin(w);return o+vec2(x*a.x-y*a.y,y*a.x+x*a.y);}
void stelle(out vec3 o,out vec3 w,out vec3 r,out int s){s=int(c.a*255.+.5);vec3 q=p,k=n.xyz;
if(ge==1&&t.x>=1.){int b=int(t.x);float g=fract(t.x)/.99;vec4 a=kn[b];q.yz=dr(q.yz,kk[b],a.w*t.y);k.yz=dr(k.yz,vec2(0.),a.w*t.y);q.yz=dr(q.yz,a.xy,a.z*g);k.yz=dr(k.yz,vec2(0.),a.z*g);}
o=q*i.w;k=vec3(k.x*j.x+k.z*j.y,k.y,k.z*j.x-k.x*j.y);q=vec3(o.x*j.x+o.z*j.y,o.y,o.z*j.x-o.x*j.y)+i.xyz;
if(n.w>0.){float f=j.w+q.x*.3+q.z*.23;q.xz+=n.w*i.w*vec2(sin(ze*1.7+f)+.4*sin(ze*4.3+f*3.),cos(ze*1.3+f)*.6)*.5;}
w=(m*vec4(q,1.)).xyz;r=normalize(mat3(m)*k);}`;
const VERTEX = STELLE + `
uniform mat4 v,ls;uniform vec2 b;out vec3 o,w,q,r,on;out vec4 f,l;out vec2 u;flat out int s;
void main(){stelle(o,w,r,s);on=n.xyz;q=w;float z=w.z*w.z;q.x+=b.x*z;q.y-=b.y*z;gl_Position=v*vec4(q,1.);f=vec4(pow(c.rgb,vec3(2.2))*j.z,1.);l=ls*vec4(w+r*.05,1.);u=t;}`;
const FRAGMENT = `#version 300 es
precision highp float;precision highp int;precision highp sampler2DArray;precision highp sampler2DShadow;
uniform sampler2DArray tx;uniform sampler2DShadow sh;uniform vec3 au,so,li,hi,bo,ho,sf,we;uniform vec4 ti,wt;uniform vec2 ne;uniform float al,ze,gn;uniform mat3 fa;
in vec3 o,w,q,r,on;in vec4 f,l;in vec2 u;flat in int s;out vec4 aus;
vec4 drei(vec3 p,vec3 a,float g,float n){vec3 k=pow(abs(a),vec3(5.));k/=k.x+k.y+k.z;return texture(tx,vec3(p.zy*g,n))*k.x+texture(tx,vec3(p.xz*g,n))*k.y+texture(tx,vec3(p.xy*g,n))*k.z;}
vec3 beule(vec3 N,float h,float k){vec3 a=dFdx(q),b=dFdy(q),x=cross(b,N),y=cross(N,a);float d=dot(a,x);vec3 g=sign(d)*(dFdx(h)*x+dFdy(h)*y);return normalize(abs(d)*N-k*g);}
float schatten(float nl){vec3 k=l.xyz*.5+.5;vec2 e=abs(l.xy);float rand=max(max(e.x,e.y),abs(l.z));if(rand>=1.||gn<.5)return 1.;k.z-=.0009+.0016*(1.-nl);float a=0.;if(gn>1.5){const vec2 P[6]=vec2[6](vec2(-.94,.1),vec2(.35,.86),vec2(.75,-.52),vec2(-.3,-.8),vec2(.1,.05),vec2(-.45,.6));float w=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*6.283,c=cos(w),d=sin(w);for(int i=0;i<6;i++){vec2 g=P[i]*1.5/1536.;a+=texture(sh,vec3(k.xy+vec2(g.x*c-g.y*d,g.x*d+g.y*c),k.z));}a/=6.;}else a=texture(sh,k);return mix(a,1.,smoothstep(.82,1.,rand));}
void main(){vec3 N=normalize(r),V=normalize(au-q),K=f.rgb;float gz=0.,gs=20.,du=0.,ao=1.,rim=0.,entf=length(au-q);
if(!gl_FrontFacing&&(s<9||s>12))N=-N;
if(s>=9&&s<=12){vec4 x=texture(tx,vec3(u,float(s)));vec2 g=fwidth(u)*256.;float a=x.a*(1.+max(0.,log2(max(g.x,g.y)))*.28);a=(a-.45)/max(fwidth(a),.0005)+.5;
#ifdef BLATT
if(a<.12)discard;
#endif
aus.a=clamp(a,0.,1.);K*=x.rgb*2.1;du=s==9?.35:s==12?0.:.8;}
else aus.a=1.;
if(s==13){vec4 m=texture(tx,vec3(w.xz*vec2(.043,.0)+vec2(0.,o.z*.0416667),0.)),m2=texture(tx,vec3(o.xz/6.,0.));vec2 e=vec2(o.x/1.5,o.z/1.5);float d=smoothstep(.34,.66,u.x+(m2.b*.55+m2.g*.45-.5)*.9);vec4 a=texture(tx,vec3(e,1.)),b=mix(texture(tx,vec3(e*.5+.3,1.)),a,.6);
 vec3 kies=we*b.rgb*2.3*(.82+.36*m2.g);float h=b.a*.0075;
 vec4 g=texture(tx,vec3(e*(wt.x>0.?.75:1.125),wt.x>0.?8.:2.)),g2=texture(tx,vec3(e.yx*.375,wt.x>0.?8.:2.));vec3 gr=K*(g.rgb*1.25+g2.rgb*.8)*(.72+.56*m2.r)*mix(vec3(1.06,.97,.8),vec3(.96,1.03,1.),m2.g);
 if(wt.x>0.)kies=mix(kies*.9,K*.9,smoothstep(.3,.6,m2.b*.3+m2.r*.7+.1)*.88);
 K=mix(kies,gr,d);N=beule(N,mix(h,g.a*(wt.x>0.?.011:.02),d),1.);ao=mix(.86+.2*b.a,.72+.4*g.a,d);gz=mix(.05,wt.x>0.?.25:.02,d);gs=wt.x>0.?60.:12.;if(wt.y>0.){gz+=wt.y*.6*(1.-d);gs=40.;K*=1.-.35*wt.y;}}
else if(s==3){vec4 x=drei(o,on,2.7,3.);K*=x.rgb*1.7+.15;N=beule(N,x.a*.004,1.);rim=.45;gz=.06;gs=14.;}
else if(s==4){vec4 x=texture(tx,vec3(u,4.));K*=x.rgb*2.4;N=beule(N,x.a*.03,1.);ao=.6+.45*x.a;}
else if(s==5){vec4 x=texture(tx,vec3(u*.8,5.));K*=x.rgb*1.95;N=beule(N,x.a*.005,1.);gz=.08;}
else if(s==6){vec4 x=drei(o,on,3.2,6.);K*=x.rgb*2.05;N=beule(N,x.a*.006,1.);rim=.32;}
else if(s==7){vec4 x=drei(o,on,.7,7.);K*=x.rgb*2.2;N=beule(N,x.a*.08,1.);ao=.6+.5*x.a;gz=.05;}
else if(s==8){vec4 x=drei(o,on,.5,8.);K*=x.rgb*2.05;N=beule(N,x.a*.05,1.);gz=.2;gs=50.;}
else if(s==14){vec2 a=w.xz*.4;a.y=o.z*.4;float h=texture(tx,vec3(a+vec2(ze*.11,0.),0.)).g+texture(tx,vec3(a*1.9-vec2(ze*.16,.3),0.)).g;N=beule(N,h*.05,1.);float e=pow(1.-max(dot(N,V),0.),3.);K=mix(K*.5,hi*.55,.25+.7*e);gz=1.4;gs=90.;}
else if(s==16){float d=length(u),e=texture(tx,vec3(u*1.7,0.)).r;K*=.78+.3*(.5+.5*sin((d+e*.03)*150.))+.18*(e-.5);K*=1.-.35*smoothstep(.1,.0,d)*.6;}
else if(s==17){gz=.7;gs=70.;rim=.25;}else if(s==18){vec4 x=drei(o,on,2.2,7.);K*=x.rgb*1.1+.5;N=beule(N,x.a*.008,1.);gz=.22;gs=24.;}else if(s==19){gz=3.;gs=120.;}else if(s==20){rim=.25;gz=.07;gs=16.;}
if(s==21){aus.rgb=fa*pow(K,vec3(1./2.2));aus.a=al*smoothstep(1.,.45,length(u));return;}
if(s==15){aus.rgb=fa*mix(pow(K,vec3(1./2.2)),ti.rgb,ti.a);aus.a=al*(1.-u.x);return;}
float nl=dot(N,so),d=max(nl,0.);if(du>0.)d=mix(d,nl*.5+.5,.55);float sc=schatten(max(dot(normalize(r),so),0.));
vec3 um=mix(bo,hi,N.y*.5+.5)*ao,lx=li*sc,F=K*(um+lx*d);
if(du>0.)F+=K*lx*du*pow(max(dot(-V,so),0.),3.)*.6;
float e=pow(1.-max(dot(N,V),0.),3.);F+=(hi*.35*(N.y*.5+.5)+lx*.35*max(dot(-V,so),0.))*e*rim*(K+.06);
if(gz>0.){vec3 H=normalize(V+so);F+=lx*gz*pow(max(dot(N,H),0.),gs)*step(0.,nl);F+=hi*gz*.12*e;}
float di=max(0.,entf-ne.x),n1=1.-exp(-di*ne.y*(1.+1.6*exp(-max(w.y,0.)*.45)));vec3 nf=mix(ho,sf,pow(max(dot(-V,so),0.),6.)*.55);F=mix(F,nf,clamp(n1,0.,1.));
F=mix(vec3(dot(F,vec3(.25,.65,.1))),F,.84);F=F*(2.51*F+.03)/(F*(2.43*F+.59)+.14);F=pow(clamp(F,0.,1.),vec3(1./2.2));aus.rgb=fa*mix(F,ti.rgb,ti.a);aus.a*=al;}`;
const SVERTEX = STELLE + `uniform mat4 ls;out vec2 u;flat out int s;void main(){vec3 o,w,r;stelle(o,w,r,s);gl_Position=ls*vec4(w,1.);u=t;}`;
const SFRAGMENT = `#version 300 es
precision mediump float;precision highp int;precision mediump sampler2DArray;uniform sampler2DArray tx;in vec2 u;flat in int s;void main(){
#ifdef BLATT
if(s>=9&&s<=12&&texture(tx,vec3(u,float(s))).a<.4)discard;
#endif
}`;
const HVERTEX = `#version 300 es
layout(location=0) in vec2 p;out vec2 u;void main(){u=p;gl_Position=vec4(p,1.,1.);}`;
/* Himmel: Sonne, Mond und Wolken stehen dort, wo auch das Licht herkommt */
const HFRAGMENT = `#version 300 es
precision highp float;precision highp sampler2DArray;uniform sampler2DArray tx;in vec2 u;uniform vec3 ob,un,ho,h1,h2,sf,so,rx,ry,rz;uniform vec4 k;uniform vec2 wk;uniform mat3 fa;out vec4 aus;
float r1(float x){return texture(tx,vec3(x,.37,0.)).r;}
void main(){vec3 d=normalize(rx*u.x+ry*u.y+rz);float y=u.y-k.x,hh=max(d.y+k.z,0.);vec3 f=mix(ho,un,smoothstep(0.,.16,hh));f=mix(f,ob,smoothstep(.06,.75,hh));
float a=max(dot(d,so),0.);f+=sf*(pow(a,6.)*.16+pow(a,60.)*.35+pow(a,700.)*.9)*(1.-.75*k.w);f=mix(f,sf*(k.w>0.?1.15:3.2),smoothstep(k.w>0.?.99955:.99972,k.w>0.?.99966:.99982,a));
if(k.w>0.){vec2 q=vec2(atan(d.x,-d.z),d.y)*70.;vec2 g=floor(q);float z=fract(sin(dot(g,vec2(12.98,78.23)))*43758.5);f+=k.w*step(.93,z)*smoothstep(.13,.0,distance(fract(q),vec2(.3+.4*fract(z*57.),.3+.4*fract(z*91.))))*hh*1.6*fract(z*33.);}
if(hh>.015){vec2 q=d.xz/(hh+.12)*.16+vec2(k.y*.25,-k.y*.06);float c=texture(tx,vec3(q,0.)).r*.58+texture(tx,vec3(q*2.7+.3,0.)).r*.27+texture(tx,vec3(q*7.1,0.)).g*.15,e=texture(tx,vec3(q+so.xz*.02,0.)).r*.58+.21;float w=smoothstep(wk.x,wk.x+.26,c)*smoothstep(.015,.14,hh);vec3 wf=mix(mix(un,ob,.35)*.78+.06,sf*1.02+.1*k.w,clamp(.62+(c-e)*-2.2+.5*a*a,0.,1.));f=mix(f,wf,w*wk.y);}
float x=atan(d.x,-d.z)*1.2+k.y*.02;
float g1=.075+.09*(r1(x*.21)-.35)+.03*(r1(x*.77+.2)-.5),w2=r1(x*.43+.6),g2=.028+.075*(w2-.4)+.018*(r1(x*1.7)-.5);float t=abs(fract(x*46.)-.5)*.007*r1(x*5.3)+abs(fract(x*103.+.4)-.5)*.005;
f=mix(f,mix(h1,ho,.35+.45*smoothstep(g1,0.,y)),smoothstep(.002,-.002,y-g1));f=mix(f,mix(h2,ho,.42+.45*smoothstep(g2,-.02,y)),smoothstep(.002,-.002,y-g2-t));f=mix(f,ho,smoothstep(.02,-.03,y));
f=f*(2.51*f+.03)/(f*(2.43*f+.59)+.14);aus=vec4(fa*pow(clamp(f,0.,1.),vec3(1./2.2)),1.);}`;

/* gl, Programme, Bilder und Puffer; nach einem Kontextverlust (iPhone im Hintergrund) wird alles neu aufgebaut */
const D = {gl: null, gen: 0, haupt: null, himmel: null, schatten: null, u: null, mal: 0, ecken: 0, guete: 2, bilder: null};
/* Alles, was für beide Fassungen gilt; danach wählt nimm() je Netz die passende */
const beide = (p, tu) => { for (const q of p) { D.gl.useProgram(q.p); tu(q.u); } D.satz = p; D.jetzt = p[1]; D.u = p[1].u; };
const nimmProg = k => { const p = D.satz[k ? 1 : 0]; if (D.jetzt !== p) { D.jetzt = p; D.gl.useProgram(p.p); D.u = p.u; } return D.u; };
const EINS = mat(0, 0, 0), SCHATTENBILD = 1536;
function glAuf(canvas) {
  const gl = canvas.getContext('webgl2', {alpha: false, antialias: true, powerPreference: 'high-performance'}); if (!gl) return false;
  D.gl = gl; D.bilder = bilder();
  const neu = () => {
    D.gen++;
    const prog = (v, f) => { const p = gl.createProgram(); for (const [a, t] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(a); gl.shaderSource(s, t); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); } gl.linkProgram(p); const u = {}; for (let i = 0, z = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < z; i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); } gl.useProgram(p); if (u.tx) gl.uniform1i(u.tx, 0); if (u.sh) gl.uniform1i(u.sh, 1); return {p, u}; };
    const blatt = f => f.replace('\n', '\n#define BLATT\n'); D.haupt = [prog(VERTEX, FRAGMENT), prog(VERTEX, blatt(FRAGMENT))]; D.schatten = [prog(SVERTEX, SFRAGMENT), prog(SVERTEX, blatt(SFRAGMENT))]; D.himmel = prog(HVERTEX, HFRAGMENT);
    const t = gl.createTexture(), A = gl.TEXTURE_2D_ARRAY; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(A, t); gl.texImage3D(A, 0, gl.RGBA8, BILD, BILD, LAGEN, 0, gl.RGBA, gl.UNSIGNED_BYTE, D.bilder); gl.generateMipmap(A); gl.texParameteri(A, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(A, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(A, gl.TEXTURE_WRAP_T, gl.REPEAT); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(A, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    const s = gl.createTexture(), B = gl.TEXTURE_2D; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(B, s); gl.texStorage2D(B, 1, gl.DEPTH_COMPONENT24, SCHATTENBILD, SCHATTENBILD); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(B, a, b);
    D.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, D.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, B, s, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    D.flaeche = gl.createVertexArray(); gl.bindVertexArray(D.flaeche); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  };
  canvas.addEventListener('webglcontextlost', ev => { ev.preventDefault(); D.weg = true; }); canvas.addEventListener('webglcontextrestored', () => { D.weg = false; neu(); });
  neu(); return true;
}
/* Netz packen (28 Byte je Ecke) und ans Gerät geben */
function packe(d, netz) { if (netz) { netz.karten = false; for (let i = 10; i < d.length; i += 13) if (d[i] >= 9 && d[i] <= 12) { netz.karten = true; break; } } const z = d.length / 13, b = new ArrayBuffer(z * 28), f = new Float32Array(b), n = new Int8Array(b), u = new Uint8Array(b); for (let i = 0; i < z; i++) { const a = i * 13, k = i * 7, o = i * 28; f[k] = d[a]; f[k + 1] = d[a + 1]; f[k + 2] = d[a + 2]; for (let j = 0; j < 4; j++) n[o + 12 + j] = klemm(d[a + 3 + j], -1, 1) * 127; for (let j = 0; j < 3; j++) u[o + 16 + j] = klemm(d[a + 7 + j], 0, 1) * 255 + .5; u[o + 19] = d[a + 10]; f[k + 5] = d[a + 11]; f[k + 6] = d[a + 12]; } return b; }
const ZEIGER = gl => { for (const [i, n, t, w, o] of [[0, 3, gl.FLOAT, false, 0], [1, 4, gl.BYTE, true, 12], [2, 4, gl.UNSIGNED_BYTE, true, 16], [3, 2, gl.FLOAT, false, 20]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, w, 28, o); } };
function binde(n) {
  const gl = D.gl; if (n.gen === D.gen) return; n.f ??= packe(n.d, n); n.d = null; n.zahl = n.f.byteLength / 28; n.gen = D.gen; n.scharen = null;
  n.b = gl.createBuffer(); n.v = gl.createVertexArray(); gl.bindVertexArray(n.v); gl.bindBuffer(gl.ARRAY_BUFFER, n.b); gl.bufferData(gl.ARRAY_BUFFER, n.f, gl.STATIC_DRAW); ZEIGER(gl);
}
/* Viele gleiche auf einmal: je Stück acht Zahlen [x, y, z, Größe, cos, sin, Helligkeit, Wind] */
function schar(n, name, liste) { const gl = D.gl; binde(n); n.scharen ??= {}; let s = n.scharen[name]; if (!s) { s = n.scharen[name] = {v: gl.createVertexArray(), b: gl.createBuffer(), zahl: 0}; gl.bindVertexArray(s.v); gl.bindBuffer(gl.ARRAY_BUFFER, n.b); ZEIGER(gl); gl.bindBuffer(gl.ARRAY_BUFFER, s.b); for (const i of [4, 5]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 4) * 16); gl.vertexAttribDivisor(i, 1); } } gl.bindBuffer(gl.ARRAY_BUFFER, s.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(liste), gl.DYNAMIC_DRAW); s.zahl = liste.length / 8; }
const OHNE = [0, 0, 0, 0];
function einzeln() { const gl = D.gl; gl.vertexAttrib4f(4, 0, 0, 0, 1); gl.vertexAttrib4f(5, 1, 0, 1, 0); }
function zeig(n, m, tint = OHNE, al = 1, gelenke = null) { const gl = D.gl; binde(n); const u = nimmProg(n.karten); gl.bindVertexArray(n.v); gl.uniformMatrix4fv(u.m, false, m); if (u.ti) { gl.uniform4fv(u.ti, tint); gl.uniform1f(u.al, al); } gl.uniform1i(u.ge, gelenke ? 1 : 0); if (gelenke) { gl.uniform4fv(u.kn, gelenke[0]); gl.uniform2fv(u.kk, gelenke[1]); } gl.drawArrays(gl.TRIANGLES, 0, n.zahl); D.mal++; D.ecken += n.zahl; }
function zeigSchar(n, name, m) { const gl = D.gl, s = n.gen === D.gen && n.scharen?.[name]; if (!s || !s.zahl) return; const u = nimmProg(n.karten); gl.bindVertexArray(s.v); gl.uniformMatrix4fv(u.m, false, m); if (u.ti) { gl.uniform4fv(u.ti, OHNE); gl.uniform1f(u.al, 1); } gl.uniform1i(u.ge, 0); gl.drawArraysInstanced(gl.TRIANGLES, 0, n.zahl, s.zahl); D.mal++; D.ecken += n.zahl * s.zahl; }
function linse(von, nach, weit, asp, kipp = 0) {
  const z = einheit(minus(von, nach)), x0 = einheit(kreuz([Math.sin(kipp), Math.cos(kipp), 0], z)), y = kreuz(z, x0), f = 1 / Math.tan(weit / 2), n = .3, w = 220, d = (a, b) => -(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]);
  const m = mul([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (w + n) / (n - w), -1, 0, 0, 2 * w * n / (n - w), 0], [x0[0], y[0], z[0], 0, x0[1], y[1], z[1], 0, x0[2], y[2], z[2], 0, d(x0, von), d(y, von), d(z, von), 1]);
  m.achsen = [x0.map(v => v * asp / f), y.map(v => v / f), z.map(v => -v)]; m.von = von; return m;
}
/* Blick der Sonne auf das Stück Straße um den Jäger; rastet am Boden ein, damit Schatten beim Laufen nicht flimmern */
function sonnenblick(so, s, mitte, halb) {
  const z = einheit(so), x = einheit(kreuz([0, 1, 0], z)), y = kreuz(z, x), t = 2 * halb / SCHATTENBILD, d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], rast = a => { const w = d(a, [0, 0, s % 1000]), k = d(a, mitte) - w; return Math.round(k / t) * t + w; };
  return [x[0] / halb, y[0] / halb, -z[0] / 60, 0, x[1] / halb, y[1] / halb, -z[1] / 60, 0, x[2] / halb, y[2] / halb, -z[2] / 60, 0, -rast(x) / halb, -rast(y) / halb, d(z, mitte) / 60, 1];
}
/* ---------- Figuren ---------- in Metern, Blick nach -z, Füße bei y = 0 */
const HAUT = '#c98f6c', FORMEN = new Map();
const form = (name, ...mit) => { const k = [name, ...mit].join(); let f = FORMEN.get(k); if (!f) FORMEN.set(k, f = FORM[name](...mit)); return f; };
/* Unregelmäßigkeit im Fell, damit nichts einfarbig wirkt */
const fleck = (x, y, z) => Math.sin(x * 13 + z * 7) * Math.sin(y * 11 - z * 5) * .5 + Math.sin(x * 29 + y * 23 + z * 19) * .25;
const PAAR = [-1, 1];
const augen = (n, b, y, z, r, f = '#0d0805', lid) => { for (const s of PAAR) { n.st(AUGE).kugel(s * b, y, z, r * .8, r, r, f, {s: 10, r: 7}); if (lid) n.st(FELL).kugel(s * b * .97, y + r * .35, z + r * .25, r * 1.05, r * .95, r * 1.25, lid, {s: 8, r: 6}); } n.st(FELL); };
/* Ohr als gewölbtes Blatt: hinten Fell, vorn hell */
const ohren = (n, a, b, br, f, innen, {spitz = .9, tief = .5, vor: vo} = {}) => { for (const s of PAAR) { const vor = vo || [s * .75, 0, -.8], A = [a[0] * s, a[1], a[2]], w = minus([b[0] * s, b[1], b[2]], A), q = einheit(kreuz(w, vor)), h = einheit(kreuz(q, w)), l = Math.hypot(...w), lage = (d, g, fa) => n.st(FELL).gitter(6, 7, (u, v) => { const k = u * 2 - 1, p = Math.sin(Math.PI * Math.min(1, .16 + v * spitz)) ** .8 * br * g * (v > .97 ? .05 : 1), t = (1 - k * k) * tief * p + d; return [[0, 1, 2].map(i => A[i] + w[i] * v * (g < 1 ? .96 : 1) + q[i] * k * p + h[i] * t), einheit([0, 1, 2].map(i => h[i] * (d < 0 ? -1 : 1) + q[i] * k * .7 * (d < 0 ? 1 : -1))), v > .85 && fa === f ? ton(f, .7) : fa]; }); lage(br * .1, 1, f); if (innen) lage(-br * .05, .84, innen); } };
const stange = (n, f, r, p, hell) => n.schlauch(p.map((a, i) => [...a, r * (1 - .78 * (i / (p.length - 1)) ** 1.3)]), hell ? t => misch3(f, hell, weich(.55, 1, t)) : f, {s: 7});
const borsten = (n, zahl, ort, f, saat = 5) => { const r = wuerfel(saat); n.st(FELL); for (let i = 0; i < zahl; i++) { const [x, y, z, dx, dy, dz, b] = ort(r() , r), q = (r() - .5) * .6; n.drei([x - b, y, z - b * q], [x + b, y, z + b * q], [x + dx, y + dy, z + dz], ton(f, .75 + r() * .7), [dx * 2, .8, .3], [dx * 2, .8, .3], [0, 1, .4]); } };
/* Vierbeiner: Leib aus einem Guss, Unterschenkel als Rohre, sechs Gelenke (vier Beine, Hals, Rute) */
function tier({teile, vorn, hinten, hals, rute = [0, 0], zelle, k = .06, farbe, lauf, huf, hufe = true, mehr, ...rest}) {
  const n = new Netz(), glieder = [vorn, hinten].map((p, q) => { const [a, b, c] = p, t = .55, m = [0, 1, 2].map(i => b[i] + (c[i] - b[i]) * t), r = Math.max(b[3] + (c[3] - b[3]) * t, zelle * .8); return [[...a, ...b, q + 1], [...b, ...m, r, q + 1]]; }).flat();
  wachse(n, [...teile, ...glieder], {zelle, k, farbe, knie: [[vorn[2][1]], [hinten[2][1]]]});
  for (const [q, p] of [vorn, hinten].entries()) for (const s of PAAR) {
    const [, b, c, d, e] = p, g = (q ? 3 : 1) + (s < 0 ? 1 : 0), t = .3, r0 = b[3] + (c[3] - b[3]) * t, pkt = [[b[0] + (c[0] - b[0]) * t, b[1] + (c[1] - b[1]) * t, b[2] + (c[2] - b[2]) * t, r0 * .86], [b[0] + (c[0] - b[0]) * .7, b[1] + (c[1] - b[1]) * .7, b[2] + (c[2] - b[2]) * .7, c[3] * 1.06], [c[0], c[1] + .01, c[2], c[3] * 1.12], [(c[0] * 2 + d[0]) / 3, (c[1] * 2 + d[1]) / 3, (c[2] * 2 + d[2]) / 3, d[3] * .98], [(c[0] + d[0] * 3) / 4, (c[1] + d[1] * 3) / 4, (c[2] + d[2] * 3) / 4, d[3] * .92], [...d.slice(0, 3), d[3] * 1.14], [(d[0] + e[0]) / 2, (d[1] + e[1]) / 2 + .01, (d[2] + e[2]) / 2, d[3] * .95]].map(a => [a[0] * s, a[1], a[2], a[3]]);
    const bei = (i, a) => [g + .99, weich(c[1] + .05, c[1] - .05, a[1])]; n.st(FELL).schlauch(pkt, t => lauf(t, q), {s: 9, bei}); n.t = [g + .99, 1];
    if (hufe) for (const z of PAAR) n.st(LEDER).schlauch([[s * e[0] + z * e[3] * .45, e[1] + e[3] * 1.5, e[2] + e[3] * .55, e[3] * .55], [s * e[0] + z * e[3] * .5, e[1] + e[3] * .7, e[2], e[3] * .68], [s * e[0] + z * e[3] * .5, e[1], e[2] - e[3] * .35, e[3] * .74]], huf, {s: 7}); else { n.st(FELL).kugel(s * e[0], e[1] + e[3] * .75, e[2], e[3] * 1.05, e[3] * .85, e[3] * 1.5, huf, {s: 9, r: 6}); for (const z of [-1, 0, 1]) n.st(LEDER).kugel(s * e[0] + z * e[3] * .55, e[1] + e[3] * .4, e[2] - e[3] * 1.45, e[3] * .14, e[3] * .18, e[3] * .32, '#171210', {s: 5, r: 4}); } n.t = [0, 0]; }
  n.t = [5.99, 0]; mehr?.(n); n.t = [0, 0];
  const kk = new Float32Array(14), h = [vorn, hinten]; for (let b = 1; b < 5; b++) { const p = h[b > 2 ? 1 : 0]; kk[b * 2] = p[2][1]; kk[b * 2 + 1] = p[2][2]; }
  return {leib: n, kk, huefte: [[vorn[0][1], vorn[0][2]], [hinten[0][1], hinten[0][2]], hals, rute], hoch: 1, weite: 1, ...rest};
}
/* Vogel: Leib, geschwungener Hals, Schnabel, lange Ständer */
function vogel(n, {f, k, s, grau}) { wachse(n, [[0, .95, -.16, .12, 0, .9, .18, .1, 0, .85], [0, .88, .2, .09, 0, .8, .44, .025, 0, .9]], {zelle: .022, k: .05, farbe: (x, y, z) => z > .1 - y * .1 && y < .93 + (z > .3 ? .2 : 0) && Math.abs(x) > .03 ? k : f}); n.t = [5.99, 0]; n.st(FELL).schlauch([[0, .96, -.22, .075], [0, 1.05, -.32, .05], [0, 1.18, -.3, .036], [0, 1.32, -.25, .033], [0, 1.42, -.28, .04], [0, 1.46, -.34, .048], [0, 1.45, -.4, .036]], f, {s: 10}).st(LACK).schlauch([[0, 1.455, -.4, .024], [0, 1.44, -.55, .015], [0, 1.415, -.74, .003]], s, {s: 8}); augen(n, .037, 1.475, -.365, .011); if (grau) n.st(FELL).schlauch([[0, 1.5, -.34, .016], [0, 1.52, -.22, .012], [0, 1.47, -.06, .002]], k, {s: 5}); n.t = [0, 0]; }
const FORM = {
  reh: (bock, sommerlich) => { const f = sommerlich ? '#99582b' : '#6f5f50', hell = sommerlich ? '#c08a55' : '#a08e7a', dunkel = sommerlich ? '#6e3d1f' : '#4f443b';
    return tier({zelle: .032, k: .07, hals: [.97, -.32], rute: [.95, .45], hoch: 1, weite: 1, huf: '#16110e',
      teile: [[0, .87, -.24, .165, 0, .9, .1, .165, 0, .82], [0, .89, .08, .16, 0, .94, .32, .17, 0, .84], [0, .95, -.28, .125, 0, 1.28, -.5, .066, 3, .82], [0, 1.36, -.55, .07, 0, 1.31, -.68, .046, 3, .92], [0, 1.31, -.66, .045, 0, 1.265, -.79, .03, 3, .9], [0, .96, .44, .03, 0, .9, .5, .02, 4]],
      vorn: [[.075, .84, -.25, .1], [.09, .62, -.22, .052], [.085, .38, -.25, .026], [.085, .11, -.25, .019], [.085, .005, -.29, .024]], hinten: [[.07, .88, .3, .15], [.1, .68, .2, .085], [.085, .44, .42, .03], [.085, .12, .37, .02], [.085, .005, .33, .025]],
      farbe: (x, y, z, g, q) => { const u = weich(.2, -.75, g[1]) * weich(1, .78, y); if (q !== 3 && z > .4 && g[2] > .55 && y > .78 && y < 1.02) return '#efe3cc'; if (q === 3 && z < -.765) return '#171110'; if (q === 3 && z < -.68 && y < 1.285) return '#e9dcc6'; if (q === 3 && z < -.7) return misch3(f, '#2a1c14', .6); return ton(misch3(misch3(f, dunkel, weich(.5, 1, g[1]) * .5), hell, u), 1 + fleck(x, y, z) * .1); },
      lauf: (t) => misch3(f, hell, t * .5), mehr: n => { augen(n, .056, 1.365, -.61, .019, '#0d0805', dunkel); ohren(n, [.045, 1.41, -.5], [.15, 1.58, -.46], .048, f, '#cdb798'); n.st(LEDER).kugel(0, 1.272, -.806, .026, .021, .018, '#120d0c', {s: 9, r: 6});
        if (bock) for (const s of PAAR) { n.st(LEDER); stange(n, '#4b3625', .021, [[s * .034, 1.42, -.535], [s * .055, 1.52, -.55], [s * .075, 1.63, -.53], [s * .07, 1.76, -.49]], '#cbb694'); stange(n, '#4b3625', .013, [[s * .068, 1.57, -.545], [s * .08, 1.63, -.6], [s * .085, 1.7, -.63]], '#cbb694'); stange(n, '#4b3625', .012, [[s * .074, 1.65, -.52], [s * .09, 1.69, -.46], [s * .1, 1.74, -.43]], '#cbb694'); n.kugel(s * .035, 1.43, -.535, .03, .014, .03, '#5a432f', {s: 9, r: 5}); } }}); },
  hirsch: () => { const f = '#6f4630', d = '#3f281c', hell = '#96704e';
    return tier({zelle: .042, k: .09, hals: [1.3, -.45], rute: [1.3, .66], hoch: 1.35, weite: 1.3, huf: '#16110e',
      teile: [[0, 1.16, -.34, .25, 0, 1.17, .1, .235, 0, .8], [0, 1.17, .08, .23, 0, 1.24, .46, .225, 0, .84], [0, 1.25, -.4, .22, 0, 1.68, -.72, .125, 3, .82], [0, 1.28, -.58, .14, 0, 1.52, -.76, .1, 3, .8], [0, 1.81, -.79, .1, 0, 1.75, -.97, .07, 3, .9], [0, 1.75, -.95, .068, 0, 1.68, -1.16, .046, 3, .88], [0, 1.27, .64, .045, 0, 1.15, .72, .03, 4]],
      vorn: [[.11, 1.14, -.35, .15], [.13, .84, -.3, .078], [.12, .52, -.34, .04], [.12, .15, -.34, .029], [.12, .006, -.39, .037]], hinten: [[.1, 1.17, .42, .2], [.14, .9, .28, .115], [.12, .6, .58, .045], [.12, .16, .51, .03], [.12, .006, .46, .038]],
      farbe: (x, y, z, g, q) => q !== 3 && z > .6 && g[2] > .5 && y > 1 ? '#c69c69' : q === 3 && z < -1.13 ? '#15100e' : q === 3 && y < 1.62 && z < -.3 ? ton(misch3(d, f, weich(1.1, 1.7, y) * .5), 1 + fleck(x, y, z) * .25) : ton(misch3(misch3(f, d, weich(.55, 1, g[1]) * .4), hell, weich(-.1, -.8, g[1]) * weich(1.3, 1, y) * .7), 1 + fleck(x, y, z) * .1),
      lauf: t => misch3(d, f, .3 + t * .2), mehr: n => { augen(n, .083, 1.805, -.885, .024, '#0d0805', d); ohren(n, [.07, 1.86, -.72], [.25, 1.98, -.66], .058, f, '#b69a78'); n.st(LEDER).kugel(0, 1.685, -1.185, .04, .032, .026, '#120d0c', {s: 9, r: 6});
        borsten(n, 130, (a, r) => { const z = -.42 - r() * .36, t = (-.42 - z) / .36, w = (r() - .5) * 2.4; return [Math.sin(w) * .17, 1.2 + t * .3 - .05 * Math.cos(w), z - Math.cos(w) * .12, Math.sin(w) * .03, -.1 - r() * .07, -.03, .014]; }, d);
        for (const s of PAAR) { n.st(LEDER); stange(n, '#4a3423', .04, [[s * .05, 1.89, -.77], [s * .15, 2.02, -.72], [s * .32, 2.2, -.66], [s * .44, 2.45, -.64], [s * .45, 2.7, -.68], [s * .36, 2.92, -.74]], '#8b7252'); for (const p of [[[s * .07, 1.92, -.77], [s * .1, 1.97, -.93], [s * .13, 2.12, -1.08]], [[s * .13, 2, -.73], [s * .19, 2.03, -.89], [s * .24, 2.16, -1]], [[s * .32, 2.2, -.66], [s * .4, 2.24, -.8], [s * .44, 2.38, -.9]], [[s * .445, 2.55, -.65], [s * .56, 2.68, -.68], [s * .6, 2.86, -.73]], [[s * .45, 2.64, -.67], [s * .5, 2.82, -.6], [s * .5, 2.98, -.56]]]) stange(n, '#5a4230', .024, p, '#ddd0b4'); n.kugel(s * .05, 1.9, -.77, .055, .022, .055, '#5a432f', {s: 10, r: 5}); } }}); },
  sau: art => { const [f, g0, d, hell] = {keiler: ['#332c28', 1.05, '#1c1816', '#5d5148'], bache: ['#43382f', 1, '#241e1a', '#6e5d4e'], ueberlaeufer: ['#6a4e38', .74, '#3c2b20', '#8f7152']}[art];
    return tier({zelle: .036, k: .1, hals: [.68, -.42], rute: [.74, .68], g: g0, hoch: .75 * g0, weite: 1.1 * g0, huf: '#14100e',
      teile: [[0, .69, -.3, .3, 0, .66, .08, .29, 0, .74], [0, .66, .06, .285, 0, .66, .44, .235, 0, .78], [0, .84, -.26, .17, 0, .8, .1, .16, 0, .6], [0, .71, -.44, .235, 0, .62, -.72, .165, 3, .8], [0, .62, -.72, .155, 0, .49, -.98, .09, 3, .82], [0, .5, -.96, .088, 0, .415, -1.2, .058, 3, .92], [0, .5, -.68, .11, 0, .42, -1.0, .055, 3, .86]],
      vorn: [[.13, .6, -.32, .17], [.15, .4, -.28, .085], [.14, .22, -.31, .045], [.14, .08, -.3, .034], [.14, .005, -.34, .04]], hinten: [[.12, .62, .4, .2], [.16, .43, .3, .11], [.14, .26, .5, .046], [.14, .09, .44, .034], [.14, .005, .4, .04]],
      farbe: (x, y, z, g, q) => q === 3 && z < -1.19 ? '#7d5a50' : ton(misch3(misch3(f, d, weich(.3, 1, g[1]) * .7 + (q === 3 && z < -.9 ? .25 : 0)), hell, (q === 3 && z > -1.05 && g[1] < .3 ? .35 : .12) + weich(.2, -.6, g[1]) * .3), 1 + fleck(x * 1.5, y, z) * .22),
      lauf: t => misch3(d, '#120f0d', t), mehr: n => { n.st(LEDER).schlauch([[0, .418, -1.19, .058], [0, .41, -1.225, .064], [0, .408, -1.235, .05]], '#6e4d45', {s: 14}); for (const s of PAAR) n.st(GLATT).kugel(s * .024, .412, -1.236, .012, .016, .006, '#1d1210', {s: 7, r: 5}); augen(n, .118, .675, -.83, .017, '#0a0605', d); ohren(n, [.095, .8, -.62], [.17, 1, -.57], .062, d, '#54433a', {spitz: .84});
        if (art !== 'ueberlaeufer') for (const s of PAAR) { n.st(LACK); stange(n, '#d8ccb0', art === 'keiler' ? .019 : .009, [[s * .06, .43, -1.05], [s * .1, .46, -1.09], [s * .115, .53, -1.08], [s * .1, .58, -1.05]]); }
        n.st(FELL); n.t = [6.99, 0]; stange(n, d, .018, [[0, .74, .65], [0, .66, .74], [.02, .5, .77], [0, .4, .76]]); borsten(n, 22, (a, r) => [(r() - .5) * .02, .42 + r() * .06, .76, (r() - .5) * .05, -.12, (r() - .5) * .06, .006], d); n.t = [0, 0];
        borsten(n, art === 'ueberlaeufer' ? 120 : 330, (a, r) => { const t = r(), z = -.74 + t * 1.0, y = z < -.42 ? .8 + (z + .74) * .7 : 1.0 - Math.max(0, z + .1) * .13, x = (r() - .5) * .15; return [x, y - .03 - Math.abs(x) * .35, z, x * .4, .075 + r() * .07 * (1 - t * .5), .09 + r() * .05, .007]; }, misch3(d, '#5a4a3c', .25), 8); borsten(n, 260, (a, r) => { const z = -.6 + r() * 1.1, w = (r() - .5) * 2.6, R = .25; return [Math.sin(w) * R * .9, .68 + Math.cos(w) * R * 1.02, z, Math.sin(w) * .02, -.01, .09, .005]; }, f, 9); }}); },
  frischling: () => tier({zelle: .018, k: .035, hals: [.3, -.16], rute: [.33, .25], hoch: .4, weite: .4, huf: '#1d1512', teile: [[0, .3, -.1, .105, 0, .3, .14, .1, 0, .82], [0, .3, -.18, .085, 0, .26, -.34, .045, 3, .85], [0, .265, -.32, .042, 0, .245, -.42, .028, 3]], vorn: [[.05, .27, -.12, .06], [.055, .17, -.1, .034], [.05, .1, -.12, .019], [.05, .035, -.12, .015], [.05, .003, -.135, .017]], hinten: [[.05, .28, .13, .075], [.06, .19, .1, .042], [.05, .11, .17, .019], [.05, .035, .15, .015], [.05, .003, .135, .017]],
      farbe: (x, y, z, g, q) => q < 3 && y > .22 && Math.sin(Math.atan2(g[1], Math.abs(g[0]) + .01) * 7.5 + 1) > .15 ? '#c9a877' : q === 3 && z < -.41 ? '#8a6257' : ton('#6d4a2f', 1 + fleck(x * 3, y * 3, z * 3) * .2), lauf: () => '#5b3d28', mehr: n => { augen(n, .04, .3, -.28, .009, '#0a0605', '#4a3222'); ohren(n, [.04, .345, -.2], [.075, .42, -.18], .026, '#54392a', null); }}),
  fuchs: (art = 'fuchs') => { const [f, k, spitze, b, ruecken] = {fuchs: ['#b2602a', '#1f1511', '#e9e0d2', '#e5dccd', '#8d4a24'], schakal: ['#a3814f', '#7d5d39', '#2b211a', '#d3bf98', '#5f4c35'], wolf: ['#7a746b', '#8b7d69', '#35322f', '#c4bcae', '#45413c']}[art], G = art === 'wolf' ? 1.5 : art === 'schakal' ? 1.2 : 1.15, hoch = art === 'fuchs' ? 0 : .06;
    return tier({zelle: .024, k: .05, hals: [.5 + hoch, -.24], rute: [.5 + hoch, .34], g: G, hoch: art === 'wolf' ? .95 : .7, weite: art === 'wolf' ? 1.2 : .8, huf: art === 'fuchs' ? k : f, hufe: false,
      teile: [[0, .46 + hoch, -.2, .118, 0, .475 + hoch, .1, .1, 0, .84], [0, .475 + hoch, .08, .098, 0, .49 + hoch, .27, .1, 0, .84], [0, .52 + hoch, -.24, .096, 0, .65 + hoch, -.41, .078, 3, .9], [0, .69 + hoch, -.45, .077, 0, .665 + hoch, -.52, .06, 3, 1.05], [0, .655 + hoch, -.52, .045, 0, .625 + hoch, -.68, .02, 3, .95], ...(art === 'fuchs' ? [[0, .5, .35, .035, 0, .42, .52, .075, 4], [0, .42, .52, .075, 0, .33, .76, .07, 4], [0, .33, .76, .07, 0, .31, .94, .015, 4]] : [[0, .5 + hoch, .34, .035, 0, .4 + hoch, .46, .055, 4], [0, .4 + hoch, .46, .055, 0, .24 + hoch, .56, .045, 4], [0, .24 + hoch, .56, .045, 0, .13 + hoch, .58, .012, 4]])],
      vorn: [[.055, .43 + hoch, -.2, .075], [.065, .29 + hoch, -.17, .04], [.06, .16, -.2, .024], [.06, .045, -.2, .019], [.06, .004, -.225, .025]], hinten: [[.055, .47 + hoch, .25, .095], [.07, .32 + hoch * .6, .16, .055], [.06, .18, .31, .022], [.06, .045, .28, .019], [.06, .004, .25, .025]],
      farbe: (x, y, z, g, q) => { const v = 1 + fleck(x * 2, y * 2, z * 2) * .16; if (q === 4) return z > (art === 'fuchs' ? .84 : 9) || art !== 'fuchs' && y < .24 + hoch ? spitze : ton(misch3(f, ruecken, .35 + .4 * g[1]), v); if (q === 3 && z < -.5 && y < .655 + hoch - (z + .5) * -.13 && g[1] < .35) return b; if (q === 3 && y < .62 + hoch && g[2] < -.2) return b; if (g[1] < -.55) return q === 1 || q === 2 ? f : b; if (q === 1 && y < .27 || q === 2 && y < .22) return misch3(f, k, art === 'fuchs' ? .85 : .2); return ton(misch3(f, ruecken, weich(.2, .95, g[1]) * (art === 'fuchs' ? .55 : .9)), v); },
      lauf: () => k, mehr: n => { const y = hoch; augen(n, .05, .69 + y, -.525, .012, art === 'fuchs' ? '#5a3208' : '#6a4a12', ruecken); ohren(n, [.045, .735 + y, -.43], [.078, .87 + y, -.415], .04, art === 'fuchs' ? k : ruecken, '#c9b79c', {spitz: .84}); n.st(LEDER).kugel(0, .635 + y, -.7, .016, .014, .014, '#0d0908', {s: 8, r: 6}); if (art === 'wolf') borsten(n, 150, (a, r) => { const w = (r() - .5) * 3.4, z = -.26 - r() * .13; return [Math.sin(w) * .1, .61 + Math.cos(w) * .09, z, Math.sin(w) * .035, -.02, .07, .008]; }, ruecken); }}); },
  dachs: () => tier({zelle: .024, k: .06, hals: [.33, -.28], rute: [.34, .36], g: 1.35, hoch: .55, weite: .75, hufe: false, huf: '#15100e', teile: [[0, .31, -.2, .165, 0, .33, .2, .19, 0, 1.12], [0, .32, -.3, .12, 0, .31, -.44, .08, 3], [0, .31, -.43, .076, 0, .265, -.62, .028, 3], [0, .33, .36, .05, 0, .27, .5, .03, 4]], vorn: [[.11, .25, -.2, .08], [.13, .15, -.19, .055], [.13, .09, -.2, .036], [.13, .035, -.21, .03], [.13, .004, -.24, .036]], hinten: [[.11, .26, .22, .09], [.13, .16, .18, .06], [.13, .09, .25, .034], [.13, .035, .23, .03], [.13, .004, .2, .036]],
      farbe: (x, y, z, g, q) => { const a = Math.abs(x); if (q === 3) return z < -.6 ? '#15100e' : y > .25 && (a < .022 || a > .068 || y < .275) ? '#e6e0d4' : '#15120f'; return y < .22 || g[1] < -.35 || q === 1 || q === 2 ? '#1b1715' : ton(misch3('#77716a', '#b1aaa0', .5 + fleck(x * 3, y * 3, z * 4) * .8), .95); }, lauf: () => '#171311', mehr: n => { augen(n, .043, .325, -.5, .009, '#050303'); ohren(n, [.07, .375, -.4], [.095, .425, -.39], .026, '#1b1715', '#e6e0d4', {spitz: .7}); n.st(LEDER).kugel(0, .268, -.64, .02, .017, .014, '#0d0908', {s: 8, r: 6}); borsten(n, 260, (a, r) => { const z = -.25 + r() * .55, w = (r() - .5) * 2.7; return [Math.sin(w) * .2, .33 + Math.cos(w) * .17, z, Math.sin(w) * .02, 0, .08, .006]; }, '#8f887f'); }}),
  hase: zauber => tier({zelle: .018, k: .045, hals: [.34, -.1], rute: [.3, .25], g: zauber ? 1.75 : 1.6, hoch: .6, weite: .6, hops: true, hufe: false, huf: '#a58a66', teile: [[0, .27, -.08, .085, 0, .31, .1, .115, 0, .86], [0, .31, .08, .11, 0, .28, .17, .1, 0, .88], [0, .33, -.13, .062, 0, .42, -.2, .052, 3], [0, .45, -.22, .06, 0, .42, -.3, .04, 3, .88], [0, .29, .26, .04, 0, .32, .31, .03, 4]], vorn: [[.04, .25, -.1, .05], [.045, .15, -.1, .028], [.042, .09, -.12, .017], [.042, .03, -.12, .015], [.042, .003, -.14, .019]], hinten: [[.065, .27, .12, .1], [.085, .15, .03, .05], [.08, .07, .2, .024], [.08, .03, .12, .021], [.08, .003, .05, .024]],
      farbe: (x, y, z, g, q) => q === 4 ? g[1] > .2 ? '#2b221b' : '#f0eadf' : g[1] < -.5 && q !== 2 ? '#ddd2bf' : ton(misch3('#8a6a47', '#4f3b29', weich(.1, 1, g[1]) * .6 + fleck(x * 5, y * 5, z * 5) * .35), 1), lauf: t => misch3('#8a6a47', '#b59a77', t), mehr: n => { augen(n, .05, .46, -.255, .014, '#2a1605', '#7a5c3d'); ohren(n, [.022, .495, -.19], [.05, .76, -.1], .03, '#7f6142', '#b79c80', {spitz: .84, tief: .7}); n.st(LEDER).kugel(0, .425, -.34, .011, .009, .008, '#5a3a33', {s: 7, r: 5}); for (const s of PAAR) for (let i = 0; i < 4; i++) n.st(GLATT).schlauch([[s * .02, .415, -.325, .0016], [s * (.07 + i * .01), .41 + i * .012, -.31, .0006]], '#ded5c5', {s: 3});
        if (zauber) for (const s of PAAR) { n.st(LEDER); stange(n, '#4b3625', .014, [[s * .022, .5, -.225], [s * .04, .6, -.24], [s * .06, .7, -.22], [s * .055, .79, -.19]], '#cbb694'); stange(n, '#4b3625', .009, [[s * .05, .64, -.235], [s * .06, .68, -.28], [s * .065, .73, -.3]], '#cbb694'); n.st(LACK); stange(n, '#efe6d2', .007, [[s * .012, .405, -.33], [s * .014, .37, -.337], [s * .012, .345, -.33]]); n.t = [0, 0]; n.st(FELL); for (let i = 0; i < 9; i++) { const a = .35 + i * .13, l = .3 - Math.abs(i - 5) * .014; n.gitter(2, 6, (u, v) => { const k = (u - .5) * .07 * Math.sin(Math.PI * Math.min(1, .15 + v * .86)), x = .07 + Math.cos(a) * l * v, y = .36 + Math.sin(a) * l * v, z = .02 + v * .16 + k; return [[s * (x - Math.sin(a) * k), y + Math.cos(a) * k, z], [0, .5, -.8], i % 2 ? ton('#4c5f78', .8 + v * .5) : misch3('#7c8fa6', '#22303f', v)]; }); } n.t = [5.99, 0]; } }}),
  luchs: () => tier({zelle: .027, k: .055, hals: [.68, -.24], rute: [.68, .38], g: 1.25, hoch: .9, weite: .95, hufe: false, huf: '#b99f7c', teile: [[0, .62, -.2, .135, 0, .62, .1, .125, 0, .82], [0, .62, .08, .12, 0, .66, .3, .13, 0, .84], [0, .68, -.24, .11, 0, .79, -.4, .088, 3, .92], [0, .84, -.45, .098, 0, .82, -.5, .088, 3, 1.04], [0, .79, -.53, .05, 0, .785, -.57, .036, 3, 1.2], [0, .76, -.44, .07, 0, .76, -.5, .05, 3, 1.5], [0, .69, .4, .035, 0, .65, .53, .032, 4]], vorn: [[.07, .58, -.21, .09], [.08, .38, -.18, .05], [.075, .2, -.21, .033], [.075, .055, -.21, .028], [.075, .005, -.24, .04]], hinten: [[.07, .63, .28, .125], [.09, .43, .17, .072], [.08, .24, .36, .032], [.08, .055, .32, .028], [.08, .005, .28, .041]],
      farbe: (x, y, z, g, q) => { if (q === 4 && z > .47) return '#17120f'; if (g[1] < -.5 || q === 3 && z < -.5 && y < .8 || q === 3 && g[2] < -.3 && y < .74) return '#e2d6c2'; const s = Math.sin(x * 46 + y * 21) * Math.sin(y * 44 + z * 9) * Math.sin(z * 41 - x * 8); return s > .2 && q !== 3 ? '#3a2b20' : ton(misch3('#9c7850', '#6f5639', weich(.3, 1, g[1]) * .6), 1 + fleck(x * 2, y * 2, z * 2) * .15); }, lauf: t => Math.sin(t * 40) > .5 ? '#5c452f' : '#a98b64', mehr: n => { augen(n, .046, .85, -.535, .015, '#6f6a1f', '#4a3626'); ohren(n, [.055, .915, -.42], [.088, 1.03, -.41], .042, '#54432f', '#d8cab2', {spitz: .84}); n.st(LEDER).kugel(0, .805, -.6, .016, .012, .01, '#6a4038', {s: 8, r: 6}); borsten(n, 26, (a, r) => { const s = r() < .5 ? -1 : 1; return [s * .088 + (r() - .5) * .006, 1.015, -.41, s * .008, .08, .01, .003]; }, '#0d0a08'); borsten(n, 90, (a, r) => { const s = r() < .5 ? -1 : 1; return [s * (.085 + r() * .02), .8 - r() * .05, -.47 + r() * .04, s * .03, -.08, .02, .006]; }, '#cdbda2'); }}),
  storch: grau => { const f = grau ? '#8e979d' : '#e9e6de', k = grau ? '#353c42' : '#191718', s = grau ? '#c29a45' : '#b5341f', b = grau ? '#7d7650' : '#b5341f', n = new Netz(), kk = new Float32Array(14); vogel(n, {f, k, s, grau}); for (const q of PAAR) { const g = q > 0 ? 1 : 2; n.st(LEDER).schlauch([[q * .045, .84, .02, .03], [q * .045, .66, .0, .014], [q * .045, .42, .05, .015], [q * .045, .4, .05, .011], [q * .045, .03, .0, .009]], t => t < .2 ? f : b, {s: 7, bei: (i, a) => [g + .99, weich(.45, .38, a[1])]}); n.t = [g + .99, 1]; for (const a of [-.5, 0, .5]) n.schlauch([[q * .045, .02, 0, .008], [q * .045 + Math.sin(a) * .1, .006, -Math.cos(a) * .1, .004]], b, {s: 4}); n.t = [0, 0]; } for (const g of [1, 2]) { kk[g * 2] = .41; kk[g * 2 + 1] = .05; } return {leib: n, kk, huefte: [[.84, .02], [.84, .02], [.96, -.2], [.85, .3]], zwei: true, hoch: 1, weite: .7, g: 1.15}; },
  kuh: () => { const fl = (x, y, z) => Math.sin(x * 5 + z * 4.2 + 1.3) + Math.sin(y * 4.4 - z * 5.3 + .4) + fleck(x, y, z) * .4 > .25 ? '#e6ddcf' : ton('#7c3f22', 1 + fleck(x * 2, y * 2, z * 2) * .14); return tier({zelle: .05, k: .11, hals: [1.18, -.66], rute: [1.3, .86], hoch: 1.1, weite: 1.3, huf: '#2b2320', teile: [[0, 1.0, -.5, .31, 0, .96, .1, .35, 0, .86], [0, .97, .08, .35, 0, 1.03, .58, .31, 0, .88], [0, 1.18, -.5, .16, 0, 1.24, .7, .15, 0, 1.1], [0, 1.1, -.66, .22, 0, 1.3, -.98, .15, 3, .74], [0, .96, -.74, .1, 0, 1.18, -1.0, .07, 3, .5], [0, 1.38, -1.06, .135, 0, 1.3, -1.2, .115, 3, .95], [0, 1.29, -1.18, .1, 0, 1.14, -1.42, .085, 3, .98], [0, .72, .42, .13, 0, .68, .5, .1, 0, 1]], vorn: [[.16, .92, -.5, .17], [.19, .64, -.46, .085], [.18, .42, -.48, .055], [.18, .13, -.48, .042], [.18, .008, -.52, .058]], hinten: [[.16, 1.05, .6, .24], [.21, .74, .46, .125], [.19, .5, .74, .055], [.19, .14, .68, .042], [.19, .008, .63, .058]],
      farbe: (x, y, z, g, q) => z < -1.4 && q === 3 ? '#b98b7c' : q === 3 && Math.abs(x) < .06 && z < -1 || q === 3 && z < -1.28 ? '#e9e0d2' : q !== 3 && y < .72 && z > .3 && z < .62 && Math.abs(x) < .16 ? '#cf9f8c' : fl(x, y, z), lauf: () => '#dcd2c3', mehr: n => { augen(n, .118, 1.37, -1.17, .025, '#0d0805', '#6b3720'); ohren(n, [.12, 1.4, -1.0], [.32, 1.38, -.98], .065, '#7c3f22', '#c79d84', {vor: [0, -.3, -1]}); for (const s of PAAR) { n.st(LACK); stange(n, '#cfc3a6', .032, [[s * .09, 1.48, -1.04], [s * .2, 1.54, -1.05], [s * .28, 1.63, -1.08], [s * .29, 1.74, -1.12]], '#3a3027'); n.st(GLATT).kugel(s * .04, 1.15, -1.5, .016, .02, .01, '#3a211c', {s: 7, r: 5}); } n.st(LEDER).schlauch([[-.15, 1.26, -.9, .018], [-.1, 1.02, -.96, .018], [.1, 1.02, -.96, .018], [.15, 1.26, -.9, .018]], '#3a2416', {s: 6}).st(LACK).dreh(0, .86, -.97, [[.03, .15], [.065, .13], [.08, .05], [.11, 0]], '#a8853a', 14); n.st(FELL); n.t = [6.99, 0]; stange(n, '#7c3f22', .03, [[0, 1.3, .86], [0, 1.1, .97], [0, .8, .99], [0, .58, .98]]); borsten(n, 50, (a, r) => [(r() - .5) * .04, .6 - r() * .06, .98, (r() - .5) * .08, -.2, (r() - .5) * .08, .01], '#e6ddcf'); n.t = [5.99, 0]; }}); },
  dackel: () => tier({zelle: .02, k: .045, hals: [.32, -.26], rute: [.33, .3], g: 1.25, hoch: .5, weite: .7, hufe: false, huf: '#8d5a30', teile: [[0, .245, -.22, .1, 0, .255, .1, .088, 0, .9], [0, .255, .08, .088, 0, .265, .24, .086, 0, .9], [0, .3, -.26, .075, 0, .42, -.36, .055, 3, .92], [0, .47, -.4, .06, 0, .455, -.46, .05, 3], [0, .445, -.46, .04, 0, .415, -.6, .024, 3, .95]], vorn: [[.06, .23, -.22, .06], [.065, .14, -.2, .036], [.06, .08, -.21, .023], [.06, .03, -.21, .02], [.06, .003, -.235, .027]], hinten: [[.055, .24, .22, .075], [.065, .15, .17, .045], [.06, .09, .26, .021], [.06, .03, .24, .02], [.06, .003, .22, .027]],
      farbe: (x, y, z, g, q) => q === 3 && z < -.48 && g[1] < .2 || g[1] < -.6 ? '#8d5a30' : ton(misch3('#6a3319', '#3d1c0e', weich(.4, 1, g[1]) * .5), 1 + fleck(x * 3, y * 3, z * 3) * .1), lauf: t => misch3('#6a3319', '#8d5a30', t), mehr: n => { augen(n, .042, .485, -.46, .0115, '#1a0c04', '#4a2312'); n.st(LEDER).kugel(0, .425, -.618, .017, .015, .013, '#0d0908', {s: 8, r: 6}); for (const s of PAAR) n.st(FELL).gitter(6, 6, (u, v) => { const k = u * 2 - 1, p = .045 * Math.sin(Math.PI * (.22 + v * .62)); return [[s * (.055 + .022 * Math.sin(v * 2.6) + (1 - k * k) * .012), .5 - v * .15, -.4 + k * p + v * .01], [s, .2, 0], '#45210f']; }); n.st(LEDER).schlauch([[0, .365, -.3, .066], [0, .345, -.325, .07]], '#c8541a', {s: 14}); n.st(FELL); n.t = [6.99, 0]; stange(n, '#5a2b15', .022, [[0, .31, .3], [0, .34, .4], [0, .42, .5], [0, .52, .55]]); n.t = [5.99, 0]; }}),
  /* Jäger: Lodenrock, Rucksack, Lederhose, Stutzen. Von hinten gut zu erkennen */
  rumpf: () => new Netz(n => { const loden = (x, y, z) => y < .03 ? ton('#5b3f29', .95 + fleck(x * 4, y * 4, z * 4) * .2) : ton('#4b5241', 1 + fleck(x * 3, y * 2, z * 3) * .1), kalb = (x, y, z) => ton('#5b3f29', .9 + fleck(x * 4, y * 4, z * 4) * .25);
    wachse(n, [[.0, .3, .0, .13, 0, .44, .0, .135, 0, 1.35], [.06, .47, .0, .085, .155, .485, .005, .07, 0], [0, .05, 0, .12, 0, .3, 0, .125, 0, 1.28], [0, -.1, 0, .125, 0, .04, 0, .12, 0, 1.36]], {zelle: .026, k: .05, farbe: loden, stoff: TUCH});
    wachse(n, [[0, -.04, 0, .118, 0, .0, 0, .116, 0, 1.3]], {zelle: .026, k: .04, farbe: kalb, stoff: LEDER}); n.st(LEDER).dreh(0, .05, 0, [[.17, .025], [.173, 0], [.17, -.025]], '#2b1a10', 20, {oval: .78}); n.st(LACK).kasten(0, .05, -.137, .05, .045, .012, '#b09a5e');
    n.st(TUCH).schlauch([[0, .5, -.02, .09], [0, .56, -.01, .07], [0, .59, -.01, .073]], '#39462f', {s: 14}); n.st(HAUTSTOFF).schlauch([[0, .52, 0, .055], [0, .66, -.01, .052]], HAUT, {s: 12});
    wachse(n, [[.07, .18, .2, .075, .07, .38, .2, .07, 0], [0, .17, .2, .085, 0, .36, .21, .085, 0, 1.3], [.13, .17, .17, .05, .13, .26, .17, .048, 0]], {zelle: .025, k: .05, farbe: (x, y, z) => ton('#6e6146', .95 + fleck(x * 5, y * 4, z * 4) * .2), stoff: TUCH});
    n.st(LEDER).gitter(8, 5, (u, v) => { const x = (.5 - u) * .27, y = .47 - v * .17, z = .24 + Math.sin(Math.min(1, v * 1.5) * 1.5) * .065 - x * x * .6; return [[x, y, z], [x * 2, .35, 1], kalb(x, y, z)]; }); for (const s of PAAR) { n.st(LEDER).kasten(s * .065, .31, .315, .022, .15, .012, '#3a2416').schlauch([[s * .085, .46, .16, .016], [s * .1, .54, .07, .018], [s * .11, .53, -.05, .018], [s * .12, .4, -.13, .016], [s * .14, .24, -.1, .014], [s * .13, .16, .1, .014]], '#4a3020', {s: 6}); n.st(LACK).kasten(s * .065, .27, .324, .03, .028, .01, '#a08a52'); }
    n.st(TUCH).schlauch([[-.19, .5, .2, .052], [-.1, .505, .205, .057], [.1, .505, .205, .057], [.19, .5, .2, .052]], (t, c) => Math.sin(t * 40) > .75 ? '#39462f' : '#7a3a30', {s: 12}); }),
  kopf: muetze => new Netz(n => { const bart = '#3b2a1c';
    wachse(n, [[0, .15, .01, .1, 0, .13, -.02, .093, 0, .86], [0, .075, -.05, .06, 0, .06, -.06, .05, 0, .95], [0, .12, -.09, .02, 0, .1, -.112, .018, 0, .8], [.1, .115, .005, .018, .1, .13, .01, .018, 0, .9], [.03, .09, -.075, .03, .035, .085, -.07, .03, 0]], {zelle: .016, k: .028, farbe: (x, y, z, g) => g[1] < -.2 && z < -.05 && y > .08 ? ton(HAUT, .85) : Math.abs(x) > .03 && z < -.06 && y < .11 ? '#c2806a' : HAUT, stoff: HAUTSTOFF});
    wachse(n, [[0, .055, -.06, .062, 0, .02, -.065, .05, 0, 1.15], [.055, .075, -.045, .038, .08, .12, .0, .022, 0]], {zelle: .018, k: .035, farbe: (x, y, z) => ton(bart, .9 + fleck(x * 9, y * 9, z * 9) * .5)}); wachse(n, [[0, .15, .03, .102, 0, .1, .055, .078, 0, .92]], {zelle: .022, k: .03, farbe: () => bart}); n.st(FELL).schlauch([[-.055, .078, -.118, .009], [-.025, .09, -.132, .015], [.025, .09, -.132, .015], [.055, .078, -.118, .009]], bart, {s: 7}); for (const s of PAAR) { n.st(AUGE).kugel(s * .034, .147, -.098, .012, .011, .009, '#e8e2da', {s: 9, r: 6}).kugel(s * .034, .147, -.1055, .006, .0065, .004, '#2c1c10', {s: 8, r: 5}); n.st(FELL).schlauch([[s * .018, .166, -.109, .006], [s * .05, .168, -.1, .005]], bart, {s: 5}); }
    if (muetze) { n.st(TUCH).schlauch([[0, .2, .01, .118], [0, .25, .01, .112], [.01, .33, .03, .08], [.05, .39, .07, .05], [.1, .37, .11, .032], [.13, .3, .13, .02]], '#a3201c', {s: 18}).schlauch(Array.from({length: 17}, (_, i) => { const a = KREIS * i / 16; return [Math.cos(a) * .112, .195, .008 + Math.sin(a) * .122, .026]; }), '#ece8e0', {s: 8, zu: false}).kugel(.135, .285, .135, .035, .035, .035, '#ece8e0', {s: 10, r: 8}); return; }
    const filz = (v, u) => ton('#3c4a33', .92 + .1 * Math.sin(u * 40 + v * 9)); n.st(TUCH).dreh(0, .175, .005, [[.0, .145], [.045, .15], [.082, .135], [.1, .09], [.108, .03], [.112, .01]], filz, 24, {oval: 1.12}).dreh(0, .175, .005, [[.11, .012], [.14, .008], [.175, .012], [.2, .03], [.203, .026], [.172, .004], [.11, .0]], filz, 28, {oval: 1.1}); n.st(LEDER).dreh(0, .175, .005, [[.113, .045], [.117, .03], [.116, .01]], '#57704a', 24, {oval: 1.12}); n.st(TUCH).schlauch(Array.from({length: 13}, (_, i) => { const a = KREIS * i / 12; return [Math.cos(a) * .118, .2, .005 + Math.sin(a) * .131, .006]; }), '#8f8256', {s: 6, zu: false});
    borsten(n, 150, (a, r) => { const w = (r() - .5) * 1.7, q = (r() - .5) * .8; return [.06 + w * .008, .225, .115, w * .1, .155 - Math.abs(w) * .05, .025 + q * .06, .0035]; }, '#2a1f17', 4); borsten(n, 50, (a, r) => { const w = (r() - .5) * 1.8; return [.06 + w * .07, .355 - Math.abs(w) * .03, .138, w * .03, .035, .005, .003]; }, '#d9cfbd', 6); n.st(LACK).kugel(.06, .222, .128, .016, .024, .01, '#a9a293', {s: 9, r: 6}); }),
  /* bieg: wie weit der Ellbogen gebeugt ist */
  arm: (bieg = 1.45) => new Netz(n => { const f = (x, y, z) => ton('#4b5241', 1 + fleck(x * 4, y * 3, z * 4) * .12), c = Math.cos(bieg), d = Math.sin(bieg); wachse(n, [[0, 0, 0, .072, 0, -.27, .02, .05, 0], [0, -.27, .02, .052, 0, -.27 - .21 * c, .02 - .21 * d, .044, 0]], {zelle: .022, k: .04, farbe: f, stoff: TUCH}); n.rein(0, -.27, .02, m => { m.st(TUCH).schlauch([[0, -.19, 0, .047], [0, -.225, 0, .05], [0, -.23, 0, .04]], '#39462f', {s: 12}); wachse(m, [[0, -.22, 0, .027, 0, -.27, 0, .032, 0], [0, -.27, 0, .032, 0, -.32, .01, .024, 0, 1.25], [.03, -.26, -.01, .014, .034, -.3, -.015, .012, 0]], {zelle: .014, k: .02, farbe: () => HAUT, stoff: HAUTSTOFF}); }, 0, bieg); }),
  schenkel: () => new Netz(n => { const f = (x, y, z) => ton('#5b3f29', .92 + fleck(x * 5, y * 4, z * 5) * .28); wachse(n, [[0, .0, 0, .1, 0, -.3, .0, .082, 0]], {zelle: .025, k: .04, farbe: f, stoff: LEDER}); n.st(LEDER).schlauch([[0, -.33, 0, .084], [0, -.365, 0, .083], [0, -.37, 0, .07]], '#3f2a1a', {s: 14}); for (const s of PAAR) n.st(TUCH).kasten(s * .084, -.32, 0, .01, .07, .02, '#8a7d4a'); n.st(HAUTSTOFF).schlauch([[0, -.3, 0, .06], [0, -.4, -.005, .054], [0, -.46, -.004, .055]], HAUT, {s: 12}); }),
  wade: () => new Netz(n => { n.st(HAUTSTOFF).schlauch([[0, .03, 0, .053], [0, -.03, 0, .054], [0, -.08, .006, .052]], HAUT, {s: 12}); n.st(TUCH).schlauch([[0, -.06, .004, .06], [0, -.065, .004, .067], [0, -.11, .007, .068], [0, -.115, .008, .061], [0, -.19, .014, .063], [0, -.28, .006, .05], [0, -.38, .0, .041]], t => t < .45 ? '#8d8a72' : '#66705a', {s: 14}); wachse(n, [[0, -.34, .0, .05, 0, -.4, .0, .05, 0], [0, -.42, .02, .046, 0, -.425, -.12, .045, 0, 1.0], [0, -.43, .03, .04, 0, -.43, .03, .04, 0]], {zelle: .018, k: .03, farbe: (x, y, z) => ton('#3a2618', .9 + fleck(x * 7, y * 7, z * 7) * .3), stoff: LEDER}); n.st(LEDER).kasten(0, -.462, -.048, .096, .026, .25, '#17110d').schlauch([[0, -.335, 0, .053], [0, -.345, 0, .053]], '#6b5a3c', {s: 12}); for (let i = 0; i < 4; i++) n.schlauch([[-.025, -.385 - i * .012, -.045 - i * .02, .0035], [.025, -.385 - i * .012, -.045 - i * .02, .0035]], '#8a7a55', {s: 4}); }),
  gewehr: () => new Netz(n => { n.st(LACK).rohr(0, .008, .02, 0, .012, -.72, .0125, .0095, '#1b1d1f', {s: 10}).kasten(0, .0, -.02, .034, .036, .2, '#202326').rohr(.02, .0, .05, .055, -.02, .06, .005, .005, '#303436', {s: 6}).kugel(.06, -.022, .062, .011, .011, .011, '#303436', {s: 8, r: 6}); n.schlauch([[0, .062, .1, .019], [0, .062, .05, .019], [0, .062, .04, .014], [0, .062, -.12, .014], [0, .062, -.15, .024], [0, .062, -.2, .024]], '#17191a', {s: 12}); for (const z of [.0, -.1]) n.kasten(0, .035, z, .02, .03, .025, '#17191a'); n.st(HOLZ); wachse(n, [[0, -.018, .05, .024, 0, -.014, -.42, .017, 0, .85], [0, -.02, .05, .024, 0, -.055, .15, .022, 0, .8], [0, -.055, .14, .022, 0, -.075, .4, .04, 0, .55], [0, -.03, .3, .03, 0, -.045, .4, .03, 0, .6]], {zelle: .014, k: .03, farbe: (x, y, z) => ton('#6a4223', 1 + fleck(x * 9, y * 9, z * 5) * .2), stoff: HOLZ}); n.st(LEDER).kasten(0, -.062, .435, .038, .11, .02, '#17110d').schlauch([[0, -.03, -.4, .006], [0, -.16, -.15, .007], [0, -.17, .15, .007], [0, -.1, .36, .006]], '#3a2416', {s: 5}); }),
  sucher: (frau, auf) => new Netz(n => { const j = frau ? '#7d3346' : '#3f566f', h = frau ? '#3c3e4c' : '#55503f', jf = (x, y, z) => ton(j, .95 + fleck(x * 4, y * 3, z * 4) * .18), hf = (x, y, z) => ton(h, .95 + fleck(x * 5, y * 3, z * 5) * .15);
    wachse(n, [[.085, .84, .07, .1, .1, .48, .0, .07, 0], [.1, .48, 0, .07, .11, .16, .04, .055, 0]], {zelle: .03, k: .05, farbe: hf, stoff: TUCH}); wachse(n, [[.11, .3, .03, .062, .11, .07, .03, .055, 0], [.11, .055, .04, .05, .115, .05, -.11, .046, 0]], {zelle: .024, k: .035, farbe: () => frau ? '#3f5a3c' : '#2b3a2c', stoff: LACK});
    const kopf = m => { wachse(m, [[0, .15, .01, .1, 0, .13, -.02, .092, 0, .86], [0, .075, -.05, .058, 0, .062, -.06, .048, 0, .9], [0, .12, -.09, .019, 0, .1, -.112, .017, 0, .8]], {zelle: .018, k: .028, farbe: (x, y, z) => Math.abs(x) > .025 && z < -.05 && y < .11 && y > .07 ? '#c87f6c' : HAUT, stoff: HAUTSTOFF}); m.st(HAUTSTOFF).schlauch([[0, .07, .0, .052], [0, -.06, .02, .056]], HAUT, {s: 10}); for (const s of PAAR) m.st(AUGE).kugel(s * .034, .147, -.096, .012, .011, .009, '#e8e2da', {s: 8, r: 6}).kugel(s * .034, .147, -.1035, .006, .0065, .004, '#22303a', {s: 7, r: 5});
      if (frau) { wachse(m, [[0, .165, .025, .106, 0, .1, .07, .09, 0, .95]], {zelle: .02, k: .03, farbe: (x, y, z) => Math.sin(x * 75) * Math.sin(y * 75) * Math.sin(z * 75) > .25 ? '#e5d8c4' : '#9e2f25', stoff: TUCH}); m.st(TUCH).kugel(0, .045, .1, .03, .025, .025, '#9e2f25'); } else { m.st(TUCH).dreh(0, .18, .01, [[0, .09], [.07, .085], [.108, .05], [.112, .0]], '#7c6a3f', 20, {oval: 1.1}).gitter(10, 3, (u, v) => { const a = -Math.PI * (.2 + u * .6), q = .105 + v * .07; return [[Math.cos(a) * q * .95, .19 - v * .02, .01 + Math.sin(a) * q * 1.1], [0, 1, 0], '#6a5a35']; }); wachse(m, [[0, .06, -.07, .05, 0, .035, -.06, .05, 0, 1.15], [.05, .075, -.05, .03, .08, .13, .01, .018, 0]], {zelle: .02, k: .03, farbe: () => '#b9b3a8'}); } };
    const rumpf = m => wachse(m, [[0, .06, 0, .15, 0, .38, 0, .15, 0, 1.2], [.07, .46, 0, .085, .16, .46, 0, .068, 0]], {zelle: .03, k: .05, farbe: jf, stoff: TUCH});
    if (auf) { n.rein(0, .86, .06, rumpf); n.rein(0, 1.46, .05, kopf); n.st(TUCH).schlauch([[.17, 1.33, .06, .065], [.3, 1.46, .02, .055], [.38, 1.58, -.06, .05], [.37, 1.72, -.13, .045], [.35, 1.84, -.17, .04]], jf(.3, 1.5, 0), {s: 12}).st(HAUTSTOFF).kugel(.35, 1.88, -.18, .036, .05, .036, HAUT); n.rein(.35, 1.9, -.2, m => FORM.steinpilz(m), 0, .2, 0, .62); n.st(TUCH).schlauch([[-.17, 1.33, .06, .065], [-.27, 1.12, .07, .054], [-.31, .9, .0, .045], [-.32, .84, -.03, .04]], jf(-.3, 1, 0), {s: 12}).st(HAUTSTOFF).kugel(-.32, .8, -.03, .034, .045, .036, HAUT); }
    else { n.rein(0, .86, .08, m => { rumpf(m); m.rein(0, .58, -.02, kopf, 0, .55); }, 0, -1.15); for (const s of PAAR) n.st(TUCH).schlauch([[s * .18, 1.02, -.34, .064], [s * .2, .76, -.44, .052], [s * .17, .5, -.52, .042]], jf(s * .2, .8, 0), {s: 12}).st(HAUTSTOFF).kugel(s * .165, .45, -.53, .035, .05, .035, HAUT); }
    n.rein(auf ? -.33 : .5, auf ? .5 : 0, auf ? -.02 : -.34, m => { m.st(HOLZ).dreh(0, 0, 0, [[.2, .24], [.205, .22], [.18, .1], [.14, 0], [0, 0]], (v, u) => ton('#8a6436', .8 + .35 * (Math.sin(u * 150) * Math.sin(v * 26) > 0)), 26); m.schlauch(Array.from({length: 9}, (_, i) => { const a = Math.PI * i / 8; return [Math.cos(a) * .19, .23 + Math.sin(a) * .24, 0, .011]; }), '#7a5730', {s: 6}); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .045 * Math.sqrt(i) * 1.15; i % 3 === 2 ? m.rein(Math.cos(a) * r, .13, Math.sin(a) * r, q => FORM.eier(q), a, .3, 0, .42) : m.rein(Math.cos(a) * r, .12, Math.sin(a) * r, q => FORM.steinpilz(q), a, .35, .2, .42); } }); }),
  /* Was am Weg liegt. Wird auch in Körbe und Hände gelegt, darum mit eigenem Netz */
  steinpilz: (n = new Netz()) => n.st(GLATT).dreh(0, 0, 0, [[.07, .27], [.075, .22], [.1, .12], [.125, .05], [.11, 0], [0, -.01]], v => misch3('#d9c6a4', '#b99b70', v), 16).st(LEDER).dreh(0, .24, 0, [[0, .19], [.09, .175], [.17, .125], [.215, .055], [.222, .015], [.205, -.01]], v => misch3('#70431f', '#9c6a38', v * v), 22, {welle: .02}).st(GLATT).dreh(0, .24, 0, [[.205, -.01], [.13, .002], [.06, .01]], '#cfc08a', 22),
  eier: (n = new Netz()) => n.st(GLATT).dreh(0, .0, 0, [[0, .3], [.07, .285], [.14, .315], [.205, .36], [.215, .345], [.16, .27], [.09, .17], [.055, .07], [.04, 0]], (v, u) => ton(misch3('#d98a14', '#e9ae3c', v), v > .5 ? .8 + .25 * (Math.sin(u * KREIS * 22) > 0) : 1), 44, {welle: .1, n: 6}),
  fliegen: () => new Netz(n => { n.st(GLATT).dreh(0, 0, 0, [[.05, .3], [.055, .2], [.065, .1], [.095, .03], [.09, 0]], '#e9e3d4', 16).dreh(0, .19, 0, [[.055, .03], [.1, .0], [.115, -.03]], '#efe9da', 18, {welle: .06, n: 9}).st(LACK).dreh(0, .28, 0, [[0, .16], [.09, .145], [.17, .1], [.225, .035], [.23, .005], [.215, -.01]], v => misch3('#b3170c', '#c8340f', v), 24).st(GLATT).dreh(0, .28, 0, [[.215, -.01], [.05, .01]], '#ece5d2', 24); const r = wuerfel(3); for (let i = 0; i < 34; i++) { const a = i * 2.4, b = .12 + i * .037, q = .011 + r() * .012; n.kugel(Math.sin(b) * Math.cos(a) * .223, .285 + Math.cos(b) * .157, Math.sin(b) * Math.sin(a) * .223, q, q * .6, q, '#eee8da', {s: 6, r: 4}); } }),
  osterei: nr => new Netz(n => { const p = [['#c8302a', '#f2d35a', '#f7efe0'], ['#2f6db0', '#f7efe0', '#f2b134'], ['#3f8f4a', '#f2d35a', '#c8302a'], ['#7d4a9c', '#f7efe0', '#8fd0c8']][nr % 4]; n.st(LACK).dreh(0, .0, 0, Array.from({length: 25}, (_, i) => { const a = Math.PI * i / 24; return [Math.sin(a) * .15 * (1 - .12 * Math.cos(a)), .2 + Math.cos(a) * .2]; }), (v, u) => { const b = v * 7 | 0, z = Math.sin(u * KREIS * 9); return b === 3 ? z > Math.sin(v * 44) ? p[1] : p[2] : b % 2 ? (Math.abs(z) > .8 && b !== 1 ? p[2] : p[0]) : b === 2 || b === 4 ? p[1] : p[0]; }, 54); }),
  patronen: () => new Netz(n => { for (const [x, y, z, k] of [[-.14, 0, .02, -.12], [0, .02, -.04, .04], [.14, 0, .02, .14]]) n.rein(x, y, z, m => m.st(LACK).dreh(0, 0, 0, [[0, .4], [.045, .398], [.066, .385], [.07, .36], [.07, .11]], (v, u) => v < .3 ? '#7d1712' : '#9c1f18', 18).dreh(0, 0, 0, [[.0715, .12], [.0715, .025], [.082, .02], [.082, 0], [0, 0]], '#b08a3a', 18), 0, 0, k); }),
  brot: () => new Netz(n => { const s = k => v => { const a = KREIS * v; return [Math.cos(a) * .3 * k, .23 + Math.sin(a) * .2 * k * (Math.sin(a) > 0 ? 1.1 : .9)]; }; for (const [z, k, f, t] of [[-.055, 1, '#5a3418', .02], [.055, 1, '#5a3418', .02]]) { const p = Array.from({length: 27}, (_, i) => [...s(k)(i / 26), z]); n.st(LEDER).schlauch(p.map(a => [...a, t * 1.3]), f, {s: 7, zu: false}); n.st(STEIN); for (let i = 0; i < 26; i++) { n.drei([0, .23, z - .022], p[i], p[i + 1], '#b98f5a', [0, 0, -1], [0, .2, -1], [0, .2, -1]); n.drei([0, .23, z + .022], p[i], p[i + 1], '#b98f5a', [0, 0, 1], [0, .2, 1], [0, .2, 1]); } } n.st(LACK); for (const [y, h, f] of [[.33, .05, '#8d2f24'], [.285, .035, '#e5cbb5'], [.245, .05, '#9c3427'], [.2, .035, '#e5cbb5'], [.16, .04, '#8d2f24']]) n.kasten(0, y, 0, .5 - Math.abs(y - .25) * .6, h, .1, f); }),
  ring: () => new Netz(n => { n.st(LICHTSTOFF); const s = 40, r = (i, k) => { const a = KREIS * i / s; return [Math.cos(a) * k, Math.sin(a) * k, 0]; }; for (let i = 0; i < s; i++) n.vier(r(i, .92), r(i, 1), r(i + 1, 1), r(i + 1, .92), '#ffffff', [0, 1, 0]); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, c = Math.cos(a), d = Math.sin(a), q = (k, w) => [c * k - d * w, d * k + c * w, 0]; n.vier(q(.62, -.03), q(1.15, -.03), q(1.15, .03), q(.62, .03), '#ffffff', [0, 1, 0]); } }),
  /* Dunkler Fleck unter den Füßen, zum Rand hin durchsichtig */
  schatten: () => new Netz(n => { n.st(LICHTSTOFF); for (let i = 0; i < 20; i++) { const p = k => [Math.cos(KREIS * k / 20), 0, Math.sin(KREIS * k / 20)]; n.drei([0, 0, 0], p(i + 1), p(i), '#0a0d08', [0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 0], [1, 0], [1, 0]); } }),
  strahl: () => new Netz(n => n.st(LICHTSTOFF).kasten(0, 0, -.5, .03, .03, 1, '#fff2b0')), blitz: () => new Netz(n => { n.st(LICHTSTOFF); for (let i = 0; i < 9; i++) { const a = KREIS * i / 9, r = i % 2 ? .12 : .3; n.drei([0, 0, 0], [Math.cos(a) * r, Math.sin(a) * r, 0], [Math.cos(a + .5) * .09, Math.sin(a + .5) * .09, 0], '#ffe9a0', [0, 1, 0], [0, 1, 0], [0, 1, 0]); } }),
  /* Hindernisse */
  stamm: breit => new Netz(n => { const b = breit / 2, r = .33, w = wuerfel(breit * 10), p = Array.from({length: 7}, (_, i) => [-b + breit * i / 6, r + (w() - .5) * .03, (w() - .5) * .04, r * (1 - i * .012) + (w() - .5) * .02]); n.st(RINDE).schlauch(p, (t, c, d) => d > .55 && Math.sin(t * 37) > -.3 ? '#5b6b35' : ton('#7a6450', .9 + .2 * Math.sin(t * 50 + c * 4)), {s: 18, deckel: '#c9a271'}); for (let i = 0; i < breit * 1.1; i++) { const x = -b + .5 + i * .85, a = (w() - .3) * 1.6; n.st(RINDE).schlauch([[x, r + Math.cos(a) * .2, Math.sin(a) * .2, .05], [x + .05, r + Math.cos(a) * .46, Math.sin(a) * .46, .034]], '#6b5644', {s: 8, deckel: '#c9a271'}); } for (let i = 0; i < breit * 2; i++) { const x = -b + .25 + w() * (breit - .5), y = r * 1.75; n.st(HALM).rein(x, y, (w() - .5) * .2, m => m.karte([-.16, 0, 0], [.16, 0, 0], [.16, .2, 0], [-.16, .2, 0], '#5d7030', [0, 1, .3]), w() * 3); } }),
  ast: () => new Netz(n => { n.st(RINDE).schlauch([[-5.8, 1.42, 0, .31], [-3, 1.62, .03, .28], [0, 1.78, 0, .25], [3, 1.9, -.03, .22], [5.9, 2.06, 0, .18]], (t, c, d) => ton(d > .6 ? '#5f6a3c' : '#77614d', .9 + .15 * Math.sin(t * 60)), {s: 16, deckel: '#c9a271'}); for (const [x, h] of [[-4.3, 1.5], [4.4, 1.95]]) for (const s of PAAR) n.schlauch([[x + s * .55, 0, s * .25, .13], [x - s * .05, h + .12, s * .04, .09]], '#665240', {s: 9, deckel: '#c9a271'}); const w = wuerfel(9); for (let i = 0; i < 46; i++) { const x = -3.9 + i * .17 + w() * .1, y = 1.6 + (x + 3.9) * .05, l = .34 + w() * .3, q = (w() - .5) * .8, z = (w() - .5) * .3, c = Math.cos(q * 2), d = Math.sin(q * 2), f = ton('#3f5a35', .8 + w() * .5); n.st(ZWEIG, .02).karte([x - .15 * c, y, z - .15 * d], [x + q * .3 - .15 * c, y - l, z - .15 * d], [x + q * .3 + .15 * c, y - l, z + .15 * d], [x + .15 * c, y, z + .15 * d], f, [0, .4, 1]); } }),
  schranken: () => new Netz(n => { for (const s of PAAR) n.st(HOLZ).rohr(s * .97, 0, 0, s * .97, 1.34, 0, .075, .07, '#8d7a62', {s: 12, deckel: '#c9a271'}); n.st(LACK); for (let i = 0; i < 6; i++) n.rohr(-1.02 + i * .34, 1.27, 0, -.68 + i * .34, 1.27, 0, .085, .085, i % 2 ? '#d9d3c6' : '#a8241b', {s: 14}); n.dreh(0, 1.27, .1, [[0, .0]], '#a8241b', 4); n.rein(0, 1.27, .1, m => m.st(LACK).dreh(0, 0, 0, [[0, .012], [.17, .012], [.18, 0]], (v, u) => v < .5 ? '#a8241b' : '#d9d3c6', 28), 0, Math.PI / 2).kasten(0, 1.27, .118, .2, .05, .01, '#e6e0d3'); n.st(STEIN).kasten(-.97, .08, 0, .3, .2, .3, '#8b8780').kasten(.97, .08, 0, .3, .2, .3, '#8b8780'); }),
  stoss: l => new Netz(n => { const r = .27, w = wuerfel(31); for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { const X = (x - 1) * .57 + (y % 2 ? .05 : 0), Y = r + y * .525, q = w() * .28, R = r * (.93 + w() * .09), f = ['#7d6650', '#6f5a47', '#8a705a'][(x + y) % 3]; n.st(RINDE).schlauch([[X, Y, q, R], [X + (w() - .5) * .04, Y, -l / 2, R * .99], [X, Y, -l + q, R * .96]], f, {s: 16, deckel: ['#cfa878', '#c39a68', '#d8b487'][(x * 2 + y) % 3]}); } for (const z of [-.8, -l / 2, -l + .8]) for (const s of PAAR) n.st(RINDE).rohr(s * .93, 0, z, s * .95, 1.95, z, .05, .042, '#6b5644', {s: 9, deckel: '#c9a271'}); }),
  rampe: () => new Netz(n => { const w = wuerfel(21); for (let i = 0; i < 6; i++) { const x = -.76 + i * .304, h = w() * .02, f = ton('#a58a66', .82 + w() * .35), a = [x - .145, .05 + h, .05], b = [x + .145, .05 + h, .05], c = [x + .145, 1.63 + h, -3.35], d = [x - .145, 1.63 + h, -3.35], u = p => [p[0], p[1] - .05, p[2]]; n.st(HOLZ).vier(a, b, c, d, f, einheit([0, 1, .48])).vier(u(a), u(b), b, a, ton(f, .8), [0, 0, 1]).vier(u(b), u(c), c, b, ton(f, .7), [1, 0, 0]).vier(u(a), a, d, u(d), ton(f, .7), [-1, 0, 0]); } for (let i = 1; i < 8; i++) { const k = i / 8; n.kasten(0, 1.6 * k + .085, -3.35 * k, 1.82, .035, .06, '#8a7050'); } for (const s of PAAR) for (const k of [.35, .65, .95]) n.st(RINDE).rohr(s * .78, 0, -3.35 * k, s * .78, 1.58 * k, -3.35 * k, .055, .05, '#6b5644', {s: 8}); n.st(HOLZ); for (const s of PAAR) n.rohr(s * .78, .02, -.1, s * .78, 1.52, -3.3, .05, .05, '#7d6650', {s: 7}); }),
/* ---------- Gäste ---------- */
  krampus: () => new Netz(n => { const r = wuerfel(66), f = (x, y, z) => z < -.13 && y > 1.6 && Math.abs(x) < .1 ? ton('#5b3228', .9 + fleck(x * 9, y * 9, z * 9) * .4) : ton('#2c231e', 1 + fleck(x * 3, y * 3, z * 3) * .35);
    wachse(n, [[.13, .95, .02, .16, .17, .52, -.05, .105, 0], [.17, .52, -.05, .1, .15, .12, .05, .062, 0], [0, .98, 0, .2, 0, 1.45, 0, .21, 0, 1.25], [.1, 1.54, 0, .13, .29, 1.54, 0, .1, 0], [.29, 1.54, 0, .095, .5, 1.5, -.12, .07, 0], [.5, 1.5, -.12, .07, .58, 1.79, -.25, .048, 0], [.58, 1.79, -.25, .05, .59, 1.86, -.27, .045, 0], [0, 1.6, 0, .13, 0, 1.76, -.05, .125, 0, .9], [0, 1.7, -.13, .075, 0, 1.64, -.25, .052, 0, .9]], {zelle: .034, k: .07, farbe: f});
    for (const s of PAAR) { n.st(LEDER).schlauch([[s * .15, .12, .05, .07], [s * .15, .06, .02, .078], [s * .15, 0, -.03, .088]], '#14100e', {s: 9}).st(LACK); stange(n, '#4a4036', .04, [[s * .07, 1.84, -.03], [s * .15, 2.0, .02], [s * .23, 2.18, .0], [s * .22, 2.35, -.1], [s * .14, 2.44, -.17]], '#1d1814'); n.st(LICHTSTOFF).kugel(s * .052, 1.755, -.168, .017, .014, .012, '#ffc832', {s: 8, r: 6}); n.st(FELL).rein(s * .12, 1.79, -.02, m => m.gitter(4, 5, (u, v) => { const k = (u - .5) * .09 * Math.sin(Math.PI * (.2 + v * .75)); return [[s * v * .2, v * .05 + k, .02 * v], [0, .3, -1], '#3a2c25']; })); n.st(LACK); stange(n, '#e0d6b8', .011, [[s * .03, 1.625, -.285], [s * .035, 1.585, -.3], [s * .032, 1.555, -.298]]); }
    n.st(LACK).schlauch([[0, 1.61, -.26, .02], [0, 1.52, -.31, .024], [.01, 1.4, -.32, .024], [.02, 1.28, -.29, .012]], '#a51d1d', {s: 9, platt: 1.5}); n.st(LEDER).dreh(0, 1.06, 0, [[.255, .045], [.262, 0], [.255, -.045]], '#3a2013', 22, {oval: .84}); for (let i = 0; i < 9; i++) { const a = KREIS * i / 9; n.st(LACK).kugel(Math.cos(a) * .27, 1.0, Math.sin(a) * .23, .042, .046, .042, '#b08c3c', {s: 9, r: 7}); }
    for (let i = 0; i < 12; i++) n.st(LACK).schlauch(Array.from({length: 9}, (_, k) => { const a = KREIS * k / 8, x = Math.cos(a) * .021, y = Math.sin(a) * .036; return [.6 + (i % 2 ? x : 0) + Math.sin(i * .7) * .02, 1.84 - i * .062 + y, -.28 + (i % 2 ? 0 : x), .0075]; }), '#8a8d90', {s: 5, zu: false}); for (let i = 0; i < 22; i++) { const a = (r() - .5) * .5, b = (r() - .5) * .4; n.st(HOLZ).schlauch([[-.59, 1.72, -.24, .008], [-.6 + a * .15, 1.98, -.3 + b * .1, .007], [-.63 + a * .8, 2.45 + r() * .15, -.4 + b * .7, .003]], '#5b4430', {s: 4, zu: false}); } n.st(LEDER).rohr(-.592, 1.8, -.255, -.6, 1.94, -.29, .026, .026, '#7d1d17', {s: 9});
    borsten(n, 900, (a, q) => { const y = .25 + q() * 1.35, w = q() * KREIS, b = y < .85 ? 1 : 0, s = q() < .5 ? -1 : 1, R = b ? .12 : y > 1.45 ? .2 : .225, cx = b ? s * .15 : 0; return [cx + Math.cos(w) * R * (b ? 1 : 1.18), y, Math.sin(w) * R * .92 + (b ? -.02 : 0), Math.cos(w) * .045, -.13 - q() * .07, Math.sin(w) * .045, .012]; }, '#3b2f28', 7); }),
  ufo: () => new Netz(n => { n.st(LACK).dreh(0, 0, 0, [[.75, .46], [1.0, .34], [1.7, .16], [2.3, .02], [2.34, -.03], [2.2, -.09], [1.3, -.26], [.7, -.34], [0, -.36]], '#9aa4ac', 40).kugel(0, .42, 0, .74, .58, .74, '#5fa9a0', {s: 24, r: 14}); n.st(LICHTSTOFF); for (let i = 0; i < 14; i++) { const a = KREIS * i / 14; n.kugel(Math.cos(a) * 2.02, .1, Math.sin(a) * 2.02, .09, .07, .09, ['#ff6a4a', '#ffe27a', '#7affb0'][i % 3], {s: 8, r: 6}); } n.dreh(0, -.37, 0, [[.6, .01], [0, 0]], '#dcffe8', 20); }),
  kegel: () => new Netz(n => n.st(LICHTSTOFF).gitter(26, 6, (u, v) => { const a = KREIS * u, R = .55 + v * 1.7; return [[Math.cos(a) * R, -v * 8.5, Math.sin(a) * R], [0, 1, 0], '#c8ffe0', [.25 + v * .7, 0]]; })),
  kreuz: () => new Netz(n => n.st(LICHTSTOFF).kasten(0, 0, 0, .07, .62, .03, '#fff6cf').kasten(0, .1, 0, .4, .07, .03, '#fff6cf')),
  schein: () => new Netz(n => { n.st(LICHTSTOFF); for (let i = 0; i < 24; i++) { const p = k => [Math.cos(KREIS * k / 24), Math.sin(KREIS * k / 24), 0]; n.drei([0, 0, 0], p(i), p(i + 1), '#ffe9a6', [0, 1, 0], [0, 1, 0], [0, 1, 0], [.25, 0], [1, 0], [1, 0]); } }),
  traktor: () => new Netz(n => { const g = '#2f6d34', k = '#224f27', s0 = '#1c1e1f', gelb = '#c9a22c'; n.st(LACK); wachse(n, [[0, 1.02, .35, .28, 0, .98, 1.55, .24, 0, 1.12], [0, .9, 1.5, .2, 0, .9, 1.62, .18, 0, 1.3]], {zelle: .05, k: .08, farbe: (x, y, z) => z > 1.74 ? s0 : g, stoff: LACK}); n.st(LACK).kasten(0, .98, 1.82, .5, .44, .05, s0).kasten(0, .78, .5, .46, .5, 2.3, s0).kasten(0, .95, -.45, 1.0, .42, 1.15, k); for (let i = 0; i < 5; i++) n.kasten(0, .82 + i * .08, 1.85, .44, .018, .02, '#4a4d4f');
      const rad = (x, y, z, R, b) => { for (const s of PAAR) n.rein(s * x, y, z, m => { m.st(LEDER).dreh(0, 0, 0, [[R * .6, b / 2], [R * .9, b / 2], [R, b * .36], [R * 1.01, 0], [R, -b * .36], [R * .9, -b / 2], [R * .6, -b / 2]], '#1d1c1b', 30); for (let i = 0; i < 22; i++) for (const q of PAAR) { const a = KREIS * (i + (q > 0 ? .5 : 0)) / 22; m.rein(Math.cos(a) * R * 1.0, q * b * .22, Math.sin(a) * R * 1.0, e => e.kasten(0, 0, 0, .05, b * .46, .05, '#1d1c1b'), -a, q * .45); } m.st(LACK).dreh(0, 0, 0, [[0, b * .2], [R * .2, b * .22], [R * .26, b * .1], [R * .5, b * .12], [R * .6, b * .42], [R * .63, b * .42]], gelb, 26).dreh(0, 0, 0, [[R * .63, -b * .42], [R * .5, -b * .12], [0, -b * .14]], gelb, 26); }, 0, 0, -s * Math.PI / 2); }; rad(.7, .74, -.55, .74, .42); rad(.62, .44, 1.28, .44, .28);
      for (const s of PAAR) { n.st(LACK).schlauch([[s * .5, 1.2, .1, .03], [s * .48, 1.9, .06, .028], [s * .46, 2.28, -.02, .028]], s0, {s: 8}).schlauch([[s * .5, 1.2, -1.0, .03], [s * .48, 2.28, -.92, .028]], s0, {s: 8}).gitter(4, 8, (u, v) => { const a = Math.PI * (.12 + v * .76); return [[s * (.5 + u * .42), .76 + Math.sin(a) * .84, -.55 - Math.cos(a) * .84], [0, Math.sin(a), -Math.cos(a)], g]; }); n.st(LICHTSTOFF).kugel(s * .2, 1.13, 1.83, .07, .06, .03, '#fff3cf'); n.st(LACK).schlauch([[s * .5, 1.3, .1, .012], [s * .72, 1.55, .2, .012]], s0, {s: 5}).kasten(s * .76, 1.62, .2, .14, .22, .03, s0); } n.st(LACK).kasten(0, 2.32, -.45, 1.14, .07, 1.25, '#c7c2b6').rohr(.22, 1.2, 1.2, .22, 1.95, 1.2, .034, .03, s0, {s: 10}).rohr(.22, 1.5, 1.2, .22, 1.8, 1.2, .05, .05, '#3a3d3f', {s: 10}); n.st(LEDER).kasten(0, 1.25, -.62, .5, .12, .45, s0).kasten(0, 1.5, -.84, .5, .5, .1, s0);
      n.rein(0, 1.28, -.55, m => { wachse(m, [[0, .06, 0, .14, 0, .36, 0, .14, 0, 1.2], [.07, .42, 0, .08, .16, .42, 0, .065, 0]], {zelle: .035, k: .05, farbe: () => '#37506e', stoff: TUCH}); for (const s of PAAR) m.st(TUCH).schlauch([[s * .17, .42, 0, .06], [s * .24, .2, .12, .05], [s * .12, .14, .4, .04]], '#37506e', {s: 9}).st(HAUTSTOFF).kugel(s * .11, .14, .43, .04, .04, .04, HAUT); m.rein(0, .54, 0, q => { q.st(HAUTSTOFF).kugel(0, .12, 0, .088, .115, .1, HAUT).kugel(0, .1, .1, .018, .025, .02, HAUT); q.st(TUCH).dreh(0, .17, 0, [[0, .09], [.07, .08], [.1, .03], [.17, 0], [.165, -.012]], '#8a7a4a', 20); for (const s of PAAR) q.st(GLATT).kugel(s * .034, .135, .09, .009, .009, .006, '#14100c', {s: 6, r: 5}); }); }); n.st(LACK).rein(0, 1.46, -.1, m => m.schlauch(Array.from({length: 17}, (_, i) => { const a = KREIS * i / 16; return [Math.cos(a) * .17, 0, Math.sin(a) * .17, .014]; }), s0, {s: 6, zu: false}), 0, .5); }),
};
/* ---------- Wald und Forststraße ----------
   Ein Stück ist 24 m lang und reicht von z = 0 bis -24. Je Jahreszeit gibt es sechs, gebaut werden sie beim ersten Bedarf.
   Bäume, Büsche, Steine und Gräser sind je Jahreszeit nur einmal da und werden vielfach aufgestellt. */
const LANG = 24, SPUR = 2;
const LAND = {
  winter: {gras: ['#e6edf3', '#d9e3ec'], wald: '#d5dee6', weg: '#8f857a', fichte: ['#3d5546', '#354a3d', '#465d4b'], schnee: '#eef3f8', laub: null, zweig: '#8b7b6c', halm: '#a4946e', farn: null, h: ['#8ea3b5', '#6c8193'], feld: '#e6edf3'},
  fruehling: {gras: ['#6c7f40', '#7e904c'], wald: '#686740', weg: '#a3907a', fichte: ['#456339', '#3a5631', '#527141'], laub: ['#8caf48', '#a2bf5c', '#7ba041', '#eadfe3'], halm: '#7f9450', farn: '#7a9a45', blume: ['#e6c92f', '#efece2', '#b493cf'], h: ['#7f9c9a', '#56764f'], feld: '#82964e'},
  sommer: {gras: ['#66713f', '#78814a'], wald: '#5e5a3a', weg: '#a8937a', fichte: ['#385533', '#2f4a2b', '#43603a'], laub: ['#50752f', '#61873a', '#466b2b', '#6d8f42'], halm: '#7a8448', farn: '#5c7a38', blume: ['#c8372a', '#ebe7db', '#5f7cc0'], h: ['#7b98a0', '#4b6a4b'], feld: '#a8945a'},
  herbst: {gras: ['#7c7b3f', '#8d8449'], wald: '#7b5a34', weg: '#8d7a64', fichte: ['#3d5734', '#344c2d', '#4a643c'], laub: ['#c17c25', '#a9501f', '#d2a130', '#8e3a1f'], halm: '#94834f', farn: '#8a6433', blume: null, h: ['#96969a', '#7a6a4a'], feld: '#967b4c'},
};
const jahreszeit = m => m === 12 || m <= 2 ? 'winter' : m <= 5 ? 'fruehling' : m <= 8 ? 'sommer' : 'herbst';
const hang = x => { const a = Math.max(0, Math.abs(x) - 3.7); return a * .05 + a * a * .011; };
const gelaende = (x, z) => hang(x) + weich(4.2, 9, Math.abs(x)) * (.22 * Math.sin(KREIS * z / 24 + x * .45) + .13 * Math.sin(KREIS * z / 8 - x * .8));
const ARTEN = ['wald', 'wiese', 'wald', 'schlag', 'bach', 'wiese'], BACH = [-10.3, -13.7], HOCHSITZ = {1: [-7.6, -9], 2: [7.4, -6]}, MARTERL = {0: [-5.4, -16]};

/* ---------- Gewächse ---------- */
const voll = (n, p, N, f, t, w) => { n.w = w; n.ecke(p, N, rgb(f), t); };
/* Zweig als Dächlein: Rippe in der Mitte oben, beide Seiten hängen */
function zweig(n, a, e, s, fall, N0, N1, f0, f1, g0, g1, w0, w1) {
  for (const q of PAAR) { const p = (m, k) => [m[0] + s[0] * q * k, m[1] - fall * k, m[2] + s[2] * q * k], A = p(a, .55), E = p(e, .8), v = .5 + q * .49; voll(n, a, N0, f0, [.01, .5], w0); voll(n, e, N1, f1, [.99, .5], w1); voll(n, E, N1, g1, [.99, v], w1); voll(n, a, N0, f0, [.01, .5], w0); voll(n, E, N1, g1, [.99, v], w1); voll(n, A, N0, g0, [.01, v], w0); }
}
function nadelbaum(n, h, q, f, r, {stufen = 13, zweige = 7, schnee} = {}) {
  n.st(RINDE).schlauch([[0, -.3, 0, h * .024], [0, h * .1, 0, h * .018], [0, h * .5, 0, h * .012], [0, h * .97, 0, .012]], '#5f4e40', {s: 7}); n.st(ZWEIG);
  for (let i = 0; i < stufen; i++) { const t = (i + .4 * r()) / (stufen - .6), y0 = h * (.09 + .87 * t), R = h * q * (1 - t) ** .82 + h * .022, m = Math.max(4, Math.round(zweige * (1 - t * .45)));
    for (let j = 0; j < m; j++) { const a = KREIS * (j + r() * .6) / m + i * 1.3, c = Math.cos(a), d = Math.sin(a), l = R * (.78 + r() * .4), y = y0 + (r() - .5) * h * .03, ne = .5 * (1 - t) ** 1.2 - .22 * t + .06, b = l * .42 + .06, g = .72 + r() * .5, in_ = ton(f, .42 * g), aus = ton(f, 1.12 * g), w = .05 * (y / h);
      zweig(n, [c * .02 * h * (1 - t), y, d * .02 * h * (1 - t)], [c * l, y - l * ne, d * l], [-d * b, 0, c * b], b * .62, einheit([c * .5, .55, d * .5]), einheit([c * .8, .75, d * .8]), schnee ? misch3(f, schnee, .5) : in_, schnee ? misch3(f, schnee, .55 + r() * .45) : aus, ton(in_, .9), schnee ? misch3(aus, schnee, r() * .4) : aus, w * .6, w + .02); } }
  const g = schnee ? misch3(f, schnee, .5) : ton(f, 1.15); for (let j = 0; j < 3; j++) { const a = j * 1.05, c = Math.cos(a) * .035 * h, d = Math.sin(a) * .035 * h; for (const [p, t] of [[[-c, h * .88, -d], [.3, .05]], [[c, h * .88, d], [.3, .95]], [[0, h * 1.03, 0], [.99, .5]]]) voll(n, p, [0, 1, 0], g, t, .06); }
  n.w = 0; return n;
}
const blattkarte = (n, p, a, g, f, N, w, dreh) => { const u = einheit(kreuz(a, Math.abs(a[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), v = kreuz(u, a), c = Math.cos(dreh) * g, d = Math.sin(dreh) * g, e = (i, j) => [0, 1, 2].map(k => p[k] + u[k] * (i * c - j * d) + v[k] * (i * d + j * c)); n.w = w; n.karte(e(-1, -1), e(1, -1), e(1, 1), e(-1, 1), f, N); n.w = 0; };
function laubbaum(n, h, f, r, {stamm = '#6f6154', blatt = true, schmal = 1, zahl = 66, schnee} = {}) {
  const my = h * .64, R = h * .27 * schmal, H = h * .34, schief = (r() - .5) * .06 * h; n.st(RINDE).schlauch([[0, -.3, 0, h * .034], [0, h * .03, 0, h * .024], [schief * .4, h * .3, 0, h * .018], [schief, h * .62, schief * .3, h * .011], [schief * 1.2, h * .9, 0, h * .003]], stamm, {s: 8});
  for (let i = 0; i < 7; i++) { const a = i * 2.4 + r(), y = h * (.3 + i * .065), l = R * (.75 + r() * .3), c = Math.cos(a), d = Math.sin(a); n.schlauch([[schief * y / h, y, 0, h * .009], [c * l * .5, y + l * .42, d * l * .5, h * .006], [c * l, y + l * 1.0, d * l, h * .002]], ton(stamm, .9), {s: 5, zu: false}); }
  const k = blatt ? zahl : 30;
  for (let i = 0; i < k; i++) { const y = 1 - 2 * (i + .5) / k, a = i * 2.39996 + r() * .6, q = Math.sqrt(1 - y * y), D0 = [Math.cos(a) * q, y, Math.sin(a) * q], t = .55 + .5 * Math.sqrt(r()), p = [schief + D0[0] * R * t, my + y * H * t, D0[2] * R * t];
    if (blatt) { const N = einheit([D0[0], D0[1] * .8 + .35, D0[2]]), hell = (.5 + .34 * (t - .5) * 2 + .22 * (y * .5 + .5)) * (.82 + r() * .4); n.st(LAUB); blattkarte(n, p, einheit([D0[0] + (r() - .5) * 1.3, D0[1] + (r() - .5) * 1.3, D0[2] + (r() - .5) * 1.3]), h * (.088 + r() * .04), ton(f, hell), N, .06 + .04 * r(), r() * 6); }
    else { const w = einheit([D0[0], D0[1] * .7 + .5, D0[2]]), s = einheit(kreuz(w, [r() - .5, r() - .5, r() - .5])), b = R * .42, e = [0, 1, 2].map(j => (j === 1 ? my - H * .25 : 0) + D0[j] * R * .15), l = R * (.95 + r() * .35), z = e.map((v, j) => v + w[j] * l * (j === 1 ? 1.25 : 1)); n.st(KAHL); n.w = .03; n.karte(...[[-1, 0], [-1, 1], [1, 1], [1, 0]].map(([q, m]) => (m ? z : e).map((v, j) => v + s[j] * q * b)), ton(f, .8), [0, .8, .2], schnee ? misch3(f, schnee, .25 + r() * .6) : f); n.w = 0; }
  }
  return n;
}
/* Die Karte legt u entlang von a nach b: hier also vom Ast zur Spitze */
const MODELLE = new Map(), SORTEN = {
  fichte: [3, (n, L, i, r) => nadelbaum(n, [7.5, 9.5, 6][i], [.19, .165, .22][i], L.fichte[i], r, {stufen: [13, 15, 11][i], schnee: L.schnee})],
  ferne: [2, (n, L, i, r) => nadelbaum(n, [9, 11][i], [.18, .16][i], L.fichte[i + 1], r, {stufen: 9, zweige: 5, schnee: L.schnee})],
  laub: [4, (n, L, i, r) => laubbaum(n, [7, 8.5, 6, 7.5][i], L.laub ? L.laub[i] : L.zweig, r, {stamm: i === 1 ? '#cfc9bd' : ['#75675a', 0, '#5f5348', '#7d7266'][i], blatt: !!L.laub, schmal: i === 1 ? .78 : 1, schnee: L.schnee})],
  busch: [2, (n, L, i, r) => { const f = L.laub ? L.laub[i] : L.zweig; for (let k = 0; k < (L.laub ? 20 : 11); k++) { const a = k * 2.4, y = r(), q = Math.sqrt(1 - y * y * .8) * .62, c = Math.cos(a), d = Math.sin(a); if (L.laub) { n.st(LAUB); blattkarte(n, [c * q * .85, .12 + y * .8, d * q * .85], einheit([c + r() - .5, y + .2, d + r() - .5]), .3 + r() * .12, ton(f, (.5 + .55 * y) * (.85 + r() * .3)), einheit([c, .9, d]), .05, r() * 6); } else { n.st(KAHL); n.w = .03; const l = .8 + r() * .45, e = [c * .55 * l, l * (.75 + r() * .3), d * .55 * l]; n.karte([d * .3, 0, -c * .3], [e[0] + d * .35, e[1], e[2] - c * .35], [e[0] - d * .35, e[1], e[2] + c * .35], [-d * .3, 0, c * .3], ton(f, .7), [0, .9, .2], misch3(f, L.schnee, .2 + r() * .5)); n.w = 0; } } }],
  stein: [3, (n, L, i, r) => { const a = r() * 9, b = r() * 9; n.st(STEIN).gitter(14, 9, (u, v) => { const t = Math.PI * v, w = KREIS * u, D0 = [Math.sin(t) * Math.cos(w), Math.cos(t), Math.sin(t) * Math.sin(w)], q = 1 + .16 * Math.sin(D0[0] * 3.1 + a) + .13 * Math.sin(D0[2] * 4.3 + b) + .07 * Math.sin(D0[1] * 7 + D0[0] * 6), m = weich(.35, .8, D0[1] + .25 * Math.sin(D0[0] * 7 + a)); return [[D0[0] * .62 * q, D0[1] * .42 * q + .16, D0[2] * .5 * q], einheit([D0[0] / .62, D0[1] / .42, D0[2] / .5]), misch3(['#8f8d86', '#7d7c77', '#9a958a'][i], L.schnee || '#6a7a3a', m * (L.schnee ? 1 : .65))]; }); }],
  stock: [1, (n, L) => { n.st(RINDE).schlauch([[0, -.1, 0, .46], [0, .1, 0, .33], [0, .46, 0, .29]], '#6f5c4b', {s: 14, deckel: L.schnee || '#c9a271'}); for (let i = 0; i < 5; i++) { const a = i * 1.27; n.schlauch([[Math.cos(a) * .25, .12, Math.sin(a) * .25, .1], [Math.cos(a) * .62, -.05, Math.sin(a) * .62, .05]], '#6f5c4b', {s: 7}); } }],
  gras: [2, (n, L, i, r) => { n.st(HALM); for (let k = 0; k < 3; k++) { const a = k * 1.05 + r() * .4, b = i ? .2 : .3, h = i ? .26 : .46, c = Math.cos(a) * b, d = Math.sin(a) * b, x = (r() - .5) * .12, z = (r() - .5) * .12, f = ton(L.halm, .62), g = L.schnee ? misch3(L.halm, L.schnee, .45) : ton(L.halm, .84), N = [0, 1, 0]; const P = [[x - c, -.02, z - d], [x + c, -.02, z + d], [x + c * 1.1, h, z + d * 1.1], [x - c * 1.1, h, z - d * 1.1]], T = [[.1, .99], [.9, .99], [.9, .03], [.1, .03]]; for (const j of [0, 1, 2, 0, 2, 3]) voll(n, P[j], N, j < 2 ? f : g, T[j], j < 2 ? 0 : .09); } n.w = 0; }],
  farn: [1, (n, L, i, r) => { n.st(ZWEIG); for (let k = 0; k < 9; k++) { const a = KREIS * k / 9 + r() * .4, c = Math.cos(a), d = Math.sin(a), l = .5 + r() * .22, b = .15, f = L.farn || L.halm, m = [c * l * .55, .36 + r() * .1, d * l * .55]; zweig(n, [0, .03, 0], m, [-d * b, 0, c * b], .03, [0, 1, 0], [0, 1, 0], ton(f, .5), f, ton(f, .5), f, 0, .05); zweig(n, m, [c * l, .2, d * l], [-d * b * .7, 0, c * b * .7], .04, [0, 1, 0], [c * .4, .9, d * .4], f, ton(f, 1.15), f, ton(f, 1.15), .05, .07); } n.w = 0; }],
  blume: [3, (n, L, i, r) => { if (!L.blume) return; for (let k = 0; k < 4; k++) { const x = (r() - .5) * .5, z = (r() - .5) * .5, h = .24 + r() * .2; n.st(GLATT, .06).schlauch([[x, 0, z, .006], [x + .02, h, z, .005]], ton(L.halm, .8), {s: 3, zu: false}); for (let b = 0; b < 6; b++) { const a = KREIS * b / 6, c = Math.cos(a), d = Math.sin(a), g = .042; n.drei([x + .02, h, z], [x + .02 + c * g - d * g * .5, h + .012, z + d * g + c * g * .5], [x + .02 + c * g + d * g * .5, h + .012, z + d * g - c * g * .5], ton(L.blume[i], .9 + .2 * r()), [0, 1, 0], [0, 1, .1], [0, 1, .1]); } n.kugel(x + .02, h + .008, z, .014, .01, .014, i === 0 ? '#3a2a14' : '#d9a92a', {s: 5, r: 3}); } n.w = 0; }],
};
const modell = (zeit, sorte, i) => { const k = zeit + sorte + i; let n = MODELLE.get(k); if (!n) { n = new Netz(); SORTEN[sorte][1](n, LAND[zeit], i, wuerfel(i * 31 + sorte.length * 7 + 3)); MODELLE.set(k, n); } return n; };

/* ---------- Gebautes ---------- */
const GEBAUT = {
  hochstand: (m, L) => { const st = '#77644f', br = '#8f7658'; m.st(RINDE); for (const [x, z] of [[-.9, -.8], [.9, -.8], [-.9, .8], [.9, .8]]) m.rohr(x * 1.3, -.3, z * 1.3, x, 5.5, z, .1, .07, st, {s: 9}); for (const s of PAAR) m.rohr(-1.12 * s, .5, 1, .95 * s, 2.9, .85, .05, .045, st, {s: 7}).rohr(1.12, .5, s, .95, 2.9, -s * .85, .05, .045, st, {s: 7}).rohr(-1.12, .5, s, -.95, 2.9, -s * .85, .05, .045, st, {s: 7});
    m.st(HOLZ); for (let i = 0; i < 9; i++) m.kasten(-1.02 + i * .255, 3.45, 0, .24, .06, 2.1, ton(br, .8 + (i * 37 % 10) * .04)); for (let i = 0; i < 5; i++) { const y = 3.62 + i * .2, f = ton(br, .82 + (i * 53 % 10) * .04); m.kasten(0, y, .9, 1.95, .185, .035, f).kasten(0, y, -.9, 1.95, .185, .035, f).kasten(-.96, y, 0, .035, .185, 1.8, f).kasten(.96, y, 0, .035, .185, 1.8, f); } m.st(RINDE).rohr(-1.1, 4.62, .92, 1.1, 4.62, .92, .05, .05, st, {s: 8}); m.st(HOLZ).kasten(0, 3.95, -.45, 1.7, .05, .36, br);
    for (let i = 0; i < 8; i++) { const z = 1.25 - i * .36; m.st(L.schnee ? SCHNEE : HOLZ).rein(0, 5.55 + i * .055, z, k => k.kasten(0, 0, 0, 2.7, L.schnee ? .1 : .035, .42, L.schnee || ton('#6a5a4a', .85 + (i % 3) * .1)), 0, .1); } m.st(RINDE); for (let i = 0; i < 9; i++) m.rohr(-.34, .35 + i * .36, 1.72 - i * .075, .34, .35 + i * .36, 1.72 - i * .075, .034, .034, br, {s: 7}); for (const s of PAAR) m.rohr(s * .3, -.1, 1.8, s * .3, 3.6, 1.02, .05, .045, st, {s: 7}); },
  huette: (m, L) => { m.st(STEIN).kasten(0, .1, 0, 4.5, .7, 3.7, '#8c8980'); const r = wuerfel(8); for (let i = 0; i < 9; i++) { const y = .58 + i * .25, f = ton('#7b5f45', .82 + r() * .3); m.st(RINDE); for (const s of PAAR) m.rohr(-2.35, y, s * 1.65, 2.35, y, s * 1.65, .135, .135, f, {s: 9, deckel: '#c9a271'}).rohr(s * 2.05, y + .12, -1.95, s * 2.05, y + .12, 1.95, .135, .135, f, {s: 9, deckel: '#c9a271'}); }
    m.st(HOLZ).kasten(-.95, 1.35, 1.8, 1.0, 1.85, .1, '#5e432c').st(LACK).kasten(.95, 1.65, 1.79, .8, .75, .08, '#e2bf7a').st(HOLZ).kasten(.95, 1.65, 1.84, .05, .75, .03, '#6b4c33').kasten(.95, 1.65, 1.84, .8, .05, .03, '#6b4c33').kasten(.95, 2.07, 1.84, .95, .09, .07, '#6b4c33').kasten(.95, 1.2, 1.9, 1.0, .18, .22, '#6b4c33'); for (const s of PAAR) m.kasten(.95 + s * .62, 1.65, 1.82, .36, .8, .05, '#3f5a3c'); if (!L.schnee) for (let i = 0; i < 9; i++) m.st(LAUB).kugel(.55 + i * .1, 1.36, 1.93, .07, .07, .07, i % 2 ? '#b8322a' : '#c9506a', {s: 6, r: 4});
    m.st(HOLZ); for (const s of PAAR) for (let i = 0; i < 9; i++) { const k = i / 9, x = s * (2.75 - k * 2.72), y = 2.55 + k * 1.75, f = L.schnee || ton('#6e5f50', .78 + r() * .35); m.st(L.schnee ? SCHNEE : HOLZ).rein(x, y, 0, q => q.kasten(0, 0, 0, .4, L.schnee ? .14 : .05, 4.5, f), 0, 0, -s * .58); } m.st(HOLZ); for (let i = 0; i < 8; i++) { const h = 1.55 * (1 - i / 8), y = 2.75 + i * .2; for (const s of PAAR) m.kasten(0, y, s * 1.7, h * 2.75, .19, .06, ton('#7d6248', .85 + r() * .25)); }
    m.st(STEIN).kasten(1.15, 4.1, -.6, .55, 1.3, .55, '#8b7a6c').kasten(1.15, 4.8, -.6, .68, .12, .68, '#77695d'); m.st(KAHL); for (const s of PAAR) m.rein(0, 3.72, 1.77, q => q.karte([0, -.09, 0], [.55, .12, 0], [.55, .42, 0], [0, .2, 0], '#d8cbb0', [0, .3, 1]), s > 0 ? 0 : Math.PI); m.st(HOLZ).kasten(-2.9, .45, 1.2, .5, .07, 1.3, '#8f7658'); },
  marterl: (m, L) => { m.st(STEIN).kasten(0, .12, 0, .86, .5, .86, '#8c8980').kasten(0, 1.05, 0, .44, 1.5, .44, '#d9d4c8').kasten(0, 1.82, 0, .66, .1, .62, '#c9c3b6').kasten(0, 2.25, 0, .58, .78, .5, '#ddd8cc'); m.st(GLATT).kasten(0, 2.25, .25, .4, .56, .02, '#3c5876').st(HOLZ).kasten(0, 2.25, .285, .045, .46, .03, '#6b4a2e').kasten(0, 2.35, .285, .28, .045, .03, '#6b4a2e'); m.st(HAUTSTOFF).schlauch([[0, 2.36, .31, .016], [0, 2.24, .315, .02], [0, 2.1, .305, .012]], '#d8b694', {s: 6}).schlauch([[-.12, 2.37, .305, .007], [0, 2.34, .31, .01], [.12, 2.37, .305, .007]], '#d8b694', {s: 5}).kugel(0, 2.39, .31, .024, .03, .024, '#a98563', {s: 7, r: 5}); for (const s of PAAR) { m.st(L.schnee ? SCHNEE : HOLZ); for (let i = 0; i < 4; i++) m.rein(s * (.42 - i * .115), 2.72 + i * .085, 0, q => q.kasten(0, 0, 0, .16, L.schnee ? .07 : .03, .78, L.schnee || ton('#6a5a4a', .8 + i * .09)), 0, 0, -s * .63); } m.st(STEIN).drei([-.3, 2.64, .25], [.3, 2.64, .25], [0, 2.9, .25], '#ddd8cc'); m.st(LACK).dreh(.15, .37, .36, [[.03, .16], [.045, .15], [.045, 0]], '#a8241b', 10).st(LAUB); for (let i = 0; i < 6; i++) blattkarte(m, [-.2 + i * .03, .5 + (i % 3) * .05, .36], [0, .3, 1], .11, L.blume ? L.blume[i % 3] : '#7a8a5a', [0, .6, .8], 0, i); m.st(GLATT); },
  polter: (m, L) => { const r = wuerfel(12), f = ['#7d6650', '#6f5a47', '#8a705a']; m.st(RINDE); for (let y = 0; y < 4; y++) for (let x = 0; x < 6 - y; x++) { const R = .26 + r() * .05, z = (x - (6 - y) / 2) * .6 + .3, e = (r() - .5) * .35; m.schlauch([[-2.5 + e, .3 + y * .5, z, R], [0, .3 + y * .5, z + .02, R], [2.5 + e, .3 + y * .5, z, R * .95]], f[r() * 3 | 0], {s: 13, deckel: ['#cfa878', '#c39a68', '#d8b487'][r() * 3 | 0]}); } if (L.schnee) m.st(SCHNEE).kasten(0, 2.06, 0, 4.6, .12, 1.7, L.schnee); },
  krippe: (m, L) => { m.st(RINDE); for (const s of PAAR) for (const q of PAAR) m.rohr(s * 1.15, -.2, q * .55, s * 1.0, 2.1, q * .1, .07, .06, '#77644f', {s: 8}); m.st(HOLZ).kasten(0, .62, 0, 2.3, .06, .5, '#8f7658'); for (let i = 0; i < 12; i++) for (const s of PAAR) m.rohr(-1.02 + i * .186, .64, s * .2, -1.02 + i * .186, 1.55, s * .52, .018, .018, '#8f7658', {s: 5}); m.st(HALM); const r = wuerfel(4); for (let i = 0; i < 34; i++) { const x = -.95 + r() * 1.9, a = r() * 3; m.rein(x, .85 + r() * .45, (r() - .5) * .5, k => k.karte([-.22, -.22, 0], [.22, -.22, 0], [.22, .3, 0], [-.22, .3, 0], ton('#b5a263', .7 + r() * .5), [0, .8, .5]), a, r() - .5, r() * 3); } for (const s of PAAR) for (let i = 0; i < 4; i++) m.st(L.schnee ? SCHNEE : HOLZ).rein(0, 2.5 - i * .17, s * (.16 + i * .27), k => k.kasten(0, 0, 0, 3.0, L.schnee ? .09 : .035, .34, L.schnee || ton('#6a5a4a', .8 + i * .08)), 0, s * .56); },
  ballen: m => { m.st(FELL).schlauch([[-.62, .72, 0, .7], [-.58, .72, 0, .74], [0, .72, 0, .75], [.58, .72, 0, .74], [.62, .72, 0, .7]], t => ton('#b79c55', .9 + .12 * Math.sin(t * 40)), {s: 22, deckel: '#a98e4b'}); },
};

/* ---------- Ein Stück Revier ---------- */
const STUECKE = new Map(), QUER = [0, .35, .7, 1, 1.3, 1.7, 2.4, 2.9, 3.3, 3.8, 4.6, 5.6, 7, 9, 12, 16, 22, 31, 46], REIHEN = [...QUER.slice(1).map(x => -x).reverse(), ...QUER];
function stueck(zeit, nr) {
  const k = zeit + nr; if (STUECKE.has(k)) return STUECKE.get(k);
  const L = LAND[zeit], r = wuerfel(nr * 77 + zeit.length * 13), art = ARTEN[nr], grund = new Netz(), n = new Netz(), scharen = new Map(), z2 = (a, b) => a + (b - a) * r(), bach = art === 'bach', imBach = (z, d = 1.3) => bach && z < BACH[0] + d && z > BACH[1] - d;
  const furche = (x, z) => bach ? weich(1.1, .1, Math.max(0, Math.abs(z + 12) - 1.2)) * weich(20, 15, Math.abs(x)) : 0, hoch = (x, z) => { const f = furche(x, z); return misch(gelaende(x, z), -.75, f); };
  const auf = (sorte, x, z, g = 1, dreh = r() * KREIS, tief = .04) => { const m = modell(zeit, sorte, r() * SORTEN[sorte][0] | 0); if (!scharen.has(m)) scharen.set(m, []); scharen.get(m).push(x, hoch(x, z) - tief * g, z, g, Math.cos(dreh), Math.sin(dreh), z2(.82, 1.14), r() * 6.28); }, bau = (was, x, z, ry) => n.rein(x, hoch(x, z), z, m => GEBAUT[was](m, L), ry);
  /* Boden: Schotter mit Grasstreifen zwischen den Spuren, daneben Wiese oder Waldboden */
  const zs = bach ? [0, -2.5, -5, -7.5, -9.3, -9.9, -10.5, -11, -12, -13, -13.5, -14.1, -14.7, -16.5, -19, -21.5, -24] : Array.from({length: 13}, (_, i) => -i * 2), e = .06, wald = art === 'wiese' ? 0 : art === 'bach' ? .6 : 1;
  const gruen = x => { const a = Math.abs(x); return a < 2.9 ? .06 + .5 * Math.exp(-(((a - 1) / .26) ** 2)) : misch(.12, 1, weich(2.85, 3.75, a)); };
  grund.st(BODEN).gitter(REIHEN.length - 1, zs.length - 1, (u, v, i, j) => { const x = REIHEN[i], z = zs[j], a = Math.abs(x), N = einheit([hoch(x - e, z) - hoch(x + e, z), 2 * e, hoch(x, z - e) - hoch(x, z + e)]), s = .5 + .5 * Math.sin(x * .8 + KREIS * z / 12 + nr), f = misch3(misch3(L.gras[0], L.gras[1], s), art === 'wiese' ? L.feld : L.wald, art === 'wiese' ? weich(8, 12, a) * .85 : weich(4.6, 8, a) * wald); return [[x, hoch(x, z), z], N, misch3(f, zeit === 'winter' ? '#b9c3cc' : '#5a5040', furche(x, z) * .7), [gruen(x), 0]]; });
  if (bach) { n.st(WASSER).gitter(8, 1, (u, v) => [[-17 + 34 * u, -.34, -10 - 4 * v], [0, 1, 0], zeit === 'winter' ? '#7f99a8' : '#4c5f52', [0, 0]]); for (let i = 0; i < 26; i++) { const x = (i % 2 ? 1 : -1) * z2(3.9, 14), z = (r() < .5 ? BACH[0] : BACH[1]) + z2(-.5, .5); auf('stein', x, z, z2(.35, .95), r() * 6, .1); }
    for (let i = 0; i < 15; i++) n.st(HOLZ).kasten((r() - .5) * .06, -.035, -10.05 - i * .28, 7.4, .07, .265, ton('#8a7355', .78 + r() * .4)); for (const x of [-3, 0, 3]) n.st(RINDE).rohr(x, -.25, -9.6, x, -.25, -14.4, .17, .17, '#6b5644', {s: 9}); for (const s of PAAR) { n.st(RINDE); for (let i = 0; i < 4; i++) n.rohr(s * 3.72, -.5, -10.1 - i * 1.27, s * 3.72, 1.05, -10.1 - i * 1.27, .075, .065, '#77644f', {s: 9, deckel: '#c9a271'}); n.rohr(s * 3.72, 1.02, -9.8, s * 3.72, 1.02, -14.2, .06, .055, '#8a7355', {s: 8}).rohr(s * 3.72, .58, -9.8, s * 3.72, .58, -14.2, .045, .045, '#8a7355', {s: 8}); } }
  const seite = nr % 2 ? 1 : -1, frei = []; /* Plätze, die offen bleiben */
  if (art === 'wiese') { n.st(RINDE); for (let i = 0; i < 8; i++) { const z = -1.5 - i * 3, x = seite * 5.9, y = hoch(x, z), y2 = hoch(x, z - 3); n.rohr(x, y - .2, z, x, y + 1.15, z, .075, .065, '#7d6a55', {s: 9, deckel: '#b89468'}).rohr(x, y + .95, z, x, (i === 7 ? hoch(x, -1.5) : y2) + .95, z - 3, .045, .04, '#8a7763', {s: 7}).rohr(x, y + .55, z, x, (i === 7 ? hoch(x, -1.5) : y2) + .55, z - 3, .045, .04, '#8a7763', {s: 7}); } if (nr === 1) { bau('hochstand', ...HOCHSITZ[1], 0); frei.push([...HOCHSITZ[1], 2.6]); } else { bau('krippe', -seite * 7.6, -9, .5); frei.push([-seite * 7.6, -9, 2.4]); bau('huette', seite * 15, -12, -seite * .7); frei.push([seite * 15, -12, 4.6]); } if (zeit === 'sommer' || zeit === 'herbst') for (const [x, z] of [[seite * 11, -4], [seite * 12.5, -19.5]]) { n.rein(x, hoch(x, z), z, GEBAUT.ballen, r() * 6); frei.push([x, z, 1.6]); } }
  if (art === 'schlag') { bau('polter', seite * 7.4, -8, 0); frei.push([seite * 7.4, -8, 3.4]); for (let i = 0; i < 12; i++) auf('stock', (i % 2 ? 1 : -1) * z2(5, 13), -r() * LANG, z2(.7, 1.1)); }
  if (nr === 0) { bau('marterl', ...MARTERL[0], .5); frei.push([...MARTERL[0], 1.5]); } if (nr === 2) { bau('hochstand', ...HOCHSITZ[2], 0); frei.push([...HOCHSITZ[2], 2.6]); }
  const geht = (x, z, d = .8) => !imBach(z) && frei.every(([a, b, c]) => Math.hypot(a - x, b - z) > c + d);
  /* Bepflanzen: am Rand Büsche und Gras, dahinter wird der Wald dichter */
  const dicht = {wald: 58, schlag: 26, bach: 44, wiese: 24}[art], nadel = {wald: .74, schlag: .55, bach: .55, wiese: .5}[art];
  for (let i = 0; i < dicht; i++) { const s = i % 2 ? 1 : -1, t = i / dicht, x = s * (art === 'wiese' ? z2(19, 36) : 6.4 + 26 * t ** 1.5 + r() * 2.4), z = -r() * LANG; if (!geht(x, z, 1)) continue; const fern = Math.abs(x) > 15; auf(r() < nadel ? fern ? 'ferne' : 'fichte' : 'laub', x, z, z2(.78, 1.16) * (Math.abs(x) < 9 ? .88 : 1)); }
  for (let i = 0; i < (art === 'wiese' ? 8 : 16); i++) { const x = (i % 2 ? 1 : -1) * z2(4.9, 12), z = -r() * LANG; if (geht(x, z)) auf(r() < .68 ? 'busch' : 'stein', x, z, z2(.6, 1.15)); }
  if (L.farn && art !== 'wiese') for (let i = 0; i < 26; i++) { const x = (i % 2 ? 1 : -1) * z2(4.6, 13), z = -r() * LANG; if (geht(x, z, .2)) auf('farn', x, z, z2(.7, 1.3)); }
  const halme = zeit === 'winter' ? 70 : 430; for (let i = 0; i < halme; i++) { const a = r(), x = (r() < .5 ? -1 : 1) * (3.35 + a * a * 9), z = -r() * LANG; if (geht(x, z, -.3)) auf('gras', x, z, z2(.55, 1.15) * (Math.abs(x) < 4 ? .7 : 1)); }
  if (zeit !== 'winter') for (let i = 0; i < 90; i++) { const x = (i % 2 ? 1 : -1) + z2(-.16, .16), z = -r() * LANG; if (!imBach(z, .3)) auf('gras', x, z, z2(.28, .5)); }
  if (L.blume) for (let i = 0; i < (art === 'wiese' ? 70 : 34); i++) { const x = (r() < .5 ? -1 : 1) * z2(3.8, 11), z = -r() * LANG; if (geht(x, z, 0)) auf('blume', x, z, z2(.8, 1.3)); }
  const st = {grund, n, zeit, nr, key: k, gen: 0, scharen: [...scharen].map(([m, l]) => [m, new Float32Array(l)]), we: lin(L.weg), wt: [L.schnee ? 1 : 0, 0, 0, 0]}; STUECKE.set(k, st); return st;
}
/* Wirft Schatten: Bäume, Büsche, Steine; Gras und Blumen nicht */
const ruest = st => { if (st.gen === D.gen) return; binde(st.grund); if (st.n.d?.length || st.n.f) binde(st.n); else st.n = null; for (const [m, l] of st.scharen) schar(m, st.key, l); st.gen = D.gen; st.wirft = st.scharen.filter(([m]) => ![['gras', 2], ['blume', 3], ['farn', 1]].some(([s, z]) => Array.from({length: z}, (_, i) => MODELLE.get(st.zeit + s + i)).includes(m))); };
function zeigStueck(st, z, schatten, nass, fern) { ruest(st); const m = mat(0, 0, z), gl = D.gl; if (!schatten) { const u = nimmProg(0); gl.uniform3fv(u.we, st.we); gl.uniform4fv(u.wt, nass ? [st.wt[0], nass, 0, 0] : st.wt); zeig(st.grund, m); } if (st.n) zeig(st.n, m); for (const [n] of schatten || fern ? st.wirft : st.scharen) zeigSchar(n, st.key, m); }

/* ---------- Licht ---------- Tag, Abend, Nacht, Morgen; dazwischen wird weich übergeblendet. Werte sind Lichtmengen, keine Bildschirmfarben. */
const lin = (f, k = 1) => rgb(f).map(x => x ** 2.2 * k);
const LICHT = [
  {so: [.5, .74, .42], li: lin('#ffefd9', 1.35), hi: lin('#a8c4e6', .5), bo: lin('#8a8468', .3), ob: lin('#2e68b4', .95), un: lin('#7fb0e0', .95), ho: lin('#c3d5e2', .8), sf: lin('#fff2d8', .9), ne: [26, .013], wk: [.5, .92], st: 0},
  {so: [-.2, .2, -.95], li: lin('#ffc488', 1.85), hi: lin('#a3a2c8', .66), bo: lin('#9a7a62', .45), ob: lin('#3b5690', .85), un: lin('#d9a27c', .85), ho: lin('#eab78d', .8), sf: lin('#ffa858', 1.3), ne: [20, .014], wk: [.46, .95], st: 0},
  {so: [.17, .3, -.93], li: lin('#bccdf0', .9), hi: lin('#7a90bc', .56), bo: lin('#525f7c', .46), ob: lin('#0d1738', .8), un: lin('#26375f', .9), ho: lin('#425579', .8), sf: lin('#dfe8ff', .55), ne: [14, .018], wk: [.56, .6], st: .9},
  {so: [.72, .34, -.5], li: lin('#ffd6a8', 1.75), hi: lin('#a9bcd8', .66), bo: lin('#8a8070', .34), ob: lin('#5588c4', .9), un: lin('#c9cfdc', .9), ho: lin('#e6d6ca', .85), sf: lin('#ffdfae', 1.1), ne: [18, .011], wk: [.52, .8], st: 0},
];
function lichtbei(t) { const i = Math.floor(t) % 4, a = LICHT[i], b = LICHT[(i + 1) % 4], k = klemm((t % 1 - .68) / .32, 0, 1), o = {}; if (!k) return {...a, so: einheit(a.so)}; for (const n in a) o[n] = Array.isArray(a[n]) ? a[n].map((v, j) => misch(v, b[n][j], k)) : misch(a[n], b[n], k); const w = 1 - .72 * Math.sin(Math.PI * k); o.li = o.li.map(v => v * w); o.so = einheit(o.so); return o; }
/* Horizont auf dem Bildschirm: die Straße krümmt sich weg */
function horizont(v, bx, by, hin = -1) { let h = -1; for (let z = 0; z < 115; z += 5) { const p = mal4(v, bx * z * z, -by * z * z, hin * z); if (p[3] > .5) h = Math.max(h, p[1] / p[3]); } return h; }
function malHimmel(v, L, h, zug, hg, fa) { const gl = D.gl, q = D.himmel.u, [x, y, z] = v.achsen, d = einheit([0, 1, 2].map(i => y[i] * h + z[i])), hu = hg.map((f, j) => lin(f).map((c, i) => c * (L.hi[i] * .55 + L.li[i] * (.16 - j * .05) + .05)));
  gl.depthMask(false); gl.disable(gl.DEPTH_TEST); gl.useProgram(D.himmel.p); for (const n of ['ob', 'un', 'ho', 'sf', 'so']) gl.uniform3fv(q[n], L[n]); gl.uniform3fv(q.h1, hu[0]); gl.uniform3fv(q.h2, hu[1]); gl.uniform3fv(q.rx, x); gl.uniform3fv(q.ry, y); gl.uniform3fv(q.rz, z); gl.uniform4f(q.k, h, zug, -d[1], L.st); gl.uniform2fv(q.wk, L.wk); gl.uniformMatrix3fv(q.fa, false, fa); gl.bindVertexArray(D.flaeche); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); }
/* Schattenbild aus Sicht der Sonne; malen() zeichnet alles, was Schatten wirft */
function malSchatten(L, s, mitte, halb, malen) { const gl = D.gl, so = einheit([L.so[0], Math.max(.3, L.so[1]), L.so[2]]), ls = sonnenblick(so, s, mitte, halb); D.ls = ls; if (D.guete < 1) return; gl.bindFramebuffer(gl.FRAMEBUFFER, D.fb); gl.viewport(0, 0, SCHATTENBILD, SCHATTENBILD); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 2); beide(D.schatten, u => { gl.uniformMatrix4fv(u.ls, false, ls); gl.uniform1f(u.ze, D.ze); }); einzeln(); malen(); gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
function beginneBild(v, L, bx, by, fa) { const gl = D.gl; beide(D.haupt, u => { gl.uniformMatrix4fv(u.v, false, v); gl.uniformMatrix4fv(u.ls, false, D.ls); gl.uniform2f(u.b, bx, by); gl.uniform3fv(u.au, v.von); for (const n of ['so', 'li', 'hi', 'bo', 'ho', 'sf']) gl.uniform3fv(u[n], L[n]); gl.uniform2fv(u.ne, L.ne); gl.uniform1f(u.ze, D.ze); gl.uniform1f(u.gn, D.guete); gl.uniformMatrix3fv(u.fa, false, fa); gl.uniform3fv(u.we, [.3, .3, .3]); gl.uniform4fv(u.wt, OHNE); }); einzeln(); }
/* Gelenke für einen Schritt: w = [vorn rechts, vorn links, hinten rechts, hinten links] je [Hüfte, Knie], dann Hals und Rute */
const KN = new Float32Array(28);
function gelenke(t, w, hals = 0, rute = 0) { for (let b = 1; b < 7; b++) { const h = t.huefte[b < 3 ? 0 : b < 5 ? 1 : b - 3]; KN[b * 4] = h[0]; KN[b * 4 + 1] = h[1]; KN[b * 4 + 2] = b < 5 ? w[b - 1][0] : b === 5 ? hals : rute; KN[b * 4 + 3] = b < 5 ? w[b - 1][1] : 0; } return [KN, t.kk]; }
/* ---------- Töne ---------- entstehen im Gerät, keine Dateien */
const Ton = {
  an: true, c: null, aus: null,
  start() { if (!this.an) return; try { if (!this.c) { const c = this.c = new (window.AudioContext || window.webkitAudioContext)(); this.aus = c.createGain(); this.aus.gain.value = .7; this.aus.connect(c.destination); const n = this.rausch = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } this.c.resume?.(); } catch { this.c = null; } },
  ruhe() { this.c?.suspend?.(); },
  zisch(wann, dauer, laut, art, von, bis = von, q = 1) { const c = this.c, t = c.currentTime + wann, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.rausch; s.loop = true; f.type = art; f.Q.value = q; f.frequency.setValueAtTime(von, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, bis), t + dauer); g.gain.setValueAtTime(laut, t); g.gain.exponentialRampToValueAtTime(.0008, t + dauer); s.connect(f).connect(g).connect(this.aus); s.start(t, Math.random()); s.stop(t + dauer); },
  note(wann, dauer, laut, art, ...hz) { const c = this.c, t = c.currentTime + wann, o = c.createOscillator(), g = c.createGain(); o.type = art; hz.forEach((h, i) => i ? o.frequency.linearRampToValueAtTime(h, t + dauer * i / (hz.length - 1)) : o.frequency.setValueAtTime(h, t)); g.gain.setValueAtTime(.0008, t); g.gain.exponentialRampToValueAtTime(laut, t + Math.min(.05, dauer / 4)); g.gain.setValueAtTime(laut, t + dauer * .6); g.gain.exponentialRampToValueAtTime(.0008, t + dauer); o.connect(g).connect(this.aus); o.start(t); o.stop(t + dauer); },
  /* Musik: eine kleine Polka, immer ein Stück vorausgeplant */
  musik(an) { clearInterval(this.uhr); this.uhr = 0; if (!an || !this.an || !this.c) return; this.takt = 0; this.wann = this.c.currentTime + .15; this.uhr = setInterval(() => { try { while (this.c.state === 'running' && this.wann < this.c.currentTime + .35) { this.polka(this.takt++, this.wann - this.c.currentTime); this.wann += this.achtel; } } catch {} }, 90); },
  achtel: .2,
  polka(i, w) { const t = i % 64, [grund, ...rest] = [[131, 330, 392], [131, 330, 392], [98, 294, 349], [98, 294, 349], [98, 294, 349], [98, 294, 349], [131, 330, 392], [131, 330, 392], [175, 349, 440], [175, 349, 440], [131, 330, 392], [131, 330, 392], [98, 294, 349], [98, 294, 349], [131, 330, 392], [131, 330, 392]][t >> 2];
    if (t % 2 === 0) this.note(w, .16, .12, 'triangle', t % 4 ? grund * .75 : grund); else for (const h of rest) this.note(w, .07, .028, 'square', h);
    const m = [659, 0, 784, 659, 523, 0, 659, 0, 587, 659, 587, 494, 392, 0, 494, 0, 587, 0, 698, 587, 494, 0, 587, 0, 523, 587, 659, 784, 1047, 0, 784, 0, 880, 0, 698, 880, 1047, 0, 880, 0, 784, 0, 659, 784, 1047, 0, 784, 0, 698, 659, 587, 698, 784, 698, 587, 494, 523, 0, 659, 523, 1047, 0, 523, 0][t]; if (m && i >= 32) this.note(w, .15, .05, 'triangle', m); },
  spiel(was, x = 0) {
    if (!this.an || !this.c || this.c.state === 'closed') return;
    try { ({
      knall: () => { this.zisch(0, .5, 1, 'lowpass', 5200, 160); this.note(0, .28, .8, 'sine', 130, 38); this.zisch(.3, .9, .16, 'lowpass', 900, 180); this.zisch(.72, 1.1, .07, 'lowpass', 600, 140); for (const [t, f] of [[.55, 2600], [.66, 1900], [.9, 2300], [.98, 3000]]) this.zisch(t, .05, .28, 'bandpass', f, f, 4); },
      sprung: () => this.note(0, .17, .1, 'sine', 250, 540), rolle: () => this.zisch(0, .28, .14, 'bandpass', 420, 1300), spur: () => this.zisch(0, .1, .07, 'bandpass', 900, 1700),
      pilz: () => this.note(0, .1, .1, 'triangle', 523 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21][x % 10] / 12)), gabe: () => [523, 659, 784, 1047].forEach((h, i) => this.note(i * .07, .13, .1, 'triangle', h)),
      stolper: () => { this.zisch(0, .22, .6, 'lowpass', 700, 90); this.note(0, .25, .25, 'sine', 170, 60); }, grunz: () => { for (const t of [0, .27]) { this.note(t, .22, .22, 'sawtooth', 92, 66, 84, 58); this.zisch(t, .2, .16, 'lowpass', 500, 180, 3); } }, muh: () => this.note(0, .95, .16, 'sawtooth', 120, 165, 158, 112), rausch: () => this.note(0, .9, .1, 'sine', 880, 440, 990, 330),
      klick: () => this.zisch(0, .04, .3, 'bandpass', 2600, 2600, 5),
      pfiff: () => { this.note(0, .42, .22, 'sine', 1750, 2650, 2500, 1900); this.zisch(0, .4, .04, 'bandpass', 2400, 2200, 3); },
      treffer: () => this.zisch(.14, .12, .5, 'lowpass', 420, 120),
      gut: () => { this.note(.32, .16, .13, 'triangle', 587); this.note(.46, .34, .13, 'triangle', 880); },
      schlecht: () => { for (const [i, h] of [311, 294, 277].entries()) this.note(.35 + i * .2, i === 2 ? .7 : .19, .12, 'sawtooth', h, h * (i === 2 ? .93 : 1)); },
      horn: () => { for (const [t, d, h] of [[0, .16, 392], [.18, .16, 392], [.36, .3, 523], [.7, .16, 392], [.88, .16, 523], [1.06, .6, 659]]) { this.note(t, d, .13, 'sawtooth', h); this.note(t, d, .12, 'triangle', h * 1.002); } },
      ei: () => { [784, 988, 1175, 1568, 1976].forEach((h, i) => { this.note(.1 + i * .08, .3, .07, 'sine', h); this.note(.1 + i * .08, .18, .04, 'triangle', h * 2); }); },
      lach: () => { for (let i = 0; i < 5; i++) { this.note(i * .15, .1, .12, 'sawtooth', 520 - i * 28, 380 - i * 24); this.zisch(i * .15, .08, .12, 'bandpass', 1300, 900, 3); } }, wau: () => { for (const t of [0, .2]) { this.note(t, .11, .14, 'sawtooth', 430, 260); this.zisch(t, .09, .2, 'bandpass', 1200, 600, 2); } },
      kette: () => { for (let i = 0; i < 9; i++) this.note(i * .09 + Math.random() * .04, .12, .035, 'square', 2100 + Math.random() * 1700); for (const t of [0, .5]) { this.note(t, .42, .2, 'sawtooth', 74, 52, 66, 44); this.zisch(t, .4, .2, 'lowpass', 420, 160, 3); } },
      ufo: () => this.note(0, 1.8, .07, 'sine', 420, 760, 430, 820, 400, 900), glocke: () => { for (const [h, l] of [[660, .1], [1320, .05], [1785, .03]]) this.note(0, 1.5, l, 'sine', h); }, rakete: () => { this.zisch(0, .9, .12, 'lowpass', 800, 90); for (let i = 0; i < 7; i++) this.zisch(.15 + Math.random() * .6, .05, .05, 'bandpass', 2800, 2200, 4); },
      kauz: () => { this.note(0, .3, .05, 'sine', 410, 400); this.note(.55, .7, .06, 'sine', 400, 425, 390); },
    })[was]?.(); } catch {}
  },
};
/* ---------- Oberfläche ---------- */
const PILZ = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 12h6l1.200 7.500c.2 1.300-1.500 2.500-4.200 2.500s-4.400-1.200-4.200-2.500z" fill="#f3dcae"/><path d="M2 12.500C2 6.500 6.500 3 12 3s10 3.500 10 9.500c0 1.500-4.500 2-10 2s-10-.5-10-2z" fill="#8f5426"/></svg>';
const PFEIL = d => `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const ZEICHEN = {seite: PFEIL('M8 7l-5 5 5 5M3 12h18M16 7l5 5-5 5'), hoch: PFEIL('M12 21V4M5 11l7-7 7 7'), runter: PFEIL('M12 3v17M5 13l7 7 7-7'), tipp: PFEIL('M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10M12 2v3M12 19v3M2 12h3M19 12h3')};
const TONBILD = an => `<svg class="i" aria-hidden="true" viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z${an ? 'M15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11' : 'M16 9.500l5 5M21 9.500l-5 5'}"/></svg>`;
const STIL = `
#spiel{position:fixed;inset:0;z-index:4;background:#d3edf3;color:#10211a;overflow:hidden;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;overscroll-behavior:none;touch-action:none}
#spiel button{color:inherit;min-width:44px;min-height:44px}
#sl-bild{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none}
#sl-hud{position:absolute;inset:0;pointer-events:none;padding:calc(6px + var(--oben)) var(--rechts) var(--unten) var(--links)}
#sl-kopf{display:grid;grid-template-columns:46px 1fr 46px;align-items:center;gap:8px}
#sl-kopf button,#sl-zu{pointer-events:auto;display:grid;place-items:center;width:46px;height:46px;border-radius:50%;background:#fffaf0}
#sl-stand{justify-self:center;display:flex;align-items:center;gap:10px;height:46px;padding:0 8px 0 18px;border-radius:23px;background:#fffaf0}
#sl-punkte{font:700 30px/1 "Zilla Slab",Rockwell,serif;font-variant-numeric:lining-nums tabular-nums}
#sl-mal{min-width:40px;height:32px;padding:0 8px;border-radius:16px;background:#14392c;color:#fffaf0;font-weight:700;display:grid;place-items:center}
#sl-mal.viel{background:#ff6a1f;color:#1f0c00}
#sl-werte{display:flex;justify-content:center;gap:8px;margin-top:8px}
#sl-werte>span{display:flex;align-items:center;gap:6px;height:34px;padding:0 12px;border-radius:17px;background:#fffaf0;font-weight:700;font-variant-numeric:tabular-nums}
#sl-patronen i{width:6px;height:20px;border-radius:3px 3px 1px 1px;background:linear-gradient(#e0452b 68%,#e0a93a 68%)}
#sl-patronen i.aus{background:none;box-shadow:inset 0 0 0 1.500px #b9b19f}
#sl-patronen.knapp{box-shadow:0 0 0 3px #e0452b}
#sl-frei{display:flex;justify-content:center;align-items:center;flex-wrap:wrap;gap:4px;width:fit-content;max-width:100%;margin:8px auto 0;padding:4px 10px;border-radius:14px;background:#fffaf0;font-size:14px;font-weight:600}
#sl-frei b{margin-right:4px}
#sl-frei canvas{width:32px;height:25px;border-radius:6px;background:#bfd09c}
#sl-kraft{display:flex;justify-content:center;gap:8px;margin-top:8px}
#sl-kraft span{position:relative;overflow:hidden;padding:5px 14px 9px;border-radius:14px;background:#14392c;color:#fffaf0;font-size:15px;font-weight:700}
#sl-kraft i{position:absolute;left:0;bottom:0;height:5px;width:100%;background:#ff6a1f;transform-origin:left}
#sl-ruf{margin:14px 0 0;text-align:center;color:#fffaf0;line-height:1.15;opacity:0;transition:opacity .18s;text-shadow:0 2px 0 #14392c,0 0 2px #14392c,0 0 2px #14392c,0 0 12px rgba(10,30,22,.8)}
#sl-ruf.da{opacity:1}
#sl-ruf b{display:block;font:700 38px/1.050 "Zilla Slab",Rockwell,serif}
#sl-ruf span{font-size:18px;font-weight:700}
#sl-ruf.gut b{color:#ffe07a}#sl-ruf.schlecht b{color:#ffb39a}
#sl-hinweis{position:absolute;left:50%;bottom:calc(7% + var(--unten));transform:translateX(-50%);display:flex;align-items:center;gap:10px;padding:12px 20px;border-radius:18px;background:#14392c;color:#fffaf0;font-size:19px;font-weight:700;white-space:nowrap}
#sl-hinweis svg{color:#ffb183}
#sl-flug{position:absolute;inset:0;pointer-events:none;overflow:hidden}
#sl-flug span{position:absolute;left:0;top:0;white-space:nowrap;will-change:transform}
#sl-flug .zahl{font:700 27px/1 "Zilla Slab",Rockwell,serif;color:#fffaf0;text-shadow:0 2px 0 #14392c,0 0 3px #14392c,0 0 3px #14392c}
#sl-flug .zahl.weg{color:#ffb39a}
#sl-flug .blase{padding:7px 12px;border-radius:14px 14px 14px 3px;background:#fff;font-size:16px;font-weight:600;box-shadow:0 2px 0 #b9c4bb}
.sl-blatt{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:flex-end;padding:calc(10px + var(--oben)) var(--rechts) max(14px,var(--unten)) var(--links);touch-action:manipulation}
.sl-karte{width:100%;max-width:520px;margin:0 auto;padding:18px 18px 16px;border-radius:24px;background:#fffaf0;display:grid;gap:12px;max-height:100%;overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y}
.sl-karte h2{font-size:30px;line-height:1.1}
.sl-karte p{margin:0;line-height:1.4}
.sl-karte button{min-height:48px;border-radius:14px;font-weight:700;font-size:16px;background:#e4ecdb}
.sl-karte .los{min-height:60px;font-size:20px;background:#ff6a1f;color:#1f0c00!important}
.sl-zwei{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#sl-titel{position:absolute;left:0;right:0;top:calc(62px + var(--oben));padding:0 10px;text-align:center;pointer-events:none}
#sl-titel h2{display:inline-block;transform:rotate(-4deg);font:700 clamp(46px,15.500vw,92px)/.86 "Zilla Slab",Rockwell,serif;letter-spacing:-.02em;color:#fffaf0;text-shadow:0 2px 0 #ff6a1f,0 4px 0 #ff6a1f,0 6px 0 #c94a0c,0 8px 0 #14392c,0 10px 18px rgba(10,30,22,.45)}
#sl-eier{display:flex;align-items:center;gap:10px;font-weight:600;font-size:15px}#sl-eier span{display:flex;gap:3px}#sl-eier svg{width:17px;height:22px;display:block}
#sl-funde{padding:10px 12px;border-radius:14px;background:#ffe9b8;font-weight:700}
#sl-zu{position:absolute;right:var(--rechts);top:calc(6px + var(--oben))}
.sl-griffe{display:grid;grid-template-columns:1fr 1fr;gap:8px 12px;list-style:none;margin:0;padding:0}
.sl-griffe li{display:flex;align-items:center;gap:10px;font-weight:600;line-height:1.2}
.sl-griffe svg{flex:none;padding:7px;width:40px;height:40px;border-radius:12px;background:#14392c;color:#fffaf0}
.sl-ring{display:inline-block;width:15px;height:15px;border-radius:50%;border:4px solid #ff6a1f;vertical-align:-2px;margin-right:3px}
.sl-summe{font:700 64px/.9 "Zilla Slab",Rockwell,serif;font-variant-numeric:lining-nums}
.sl-strecke{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:6px 14px}
.sl-strecke li{display:grid;grid-template-columns:46px 1fr;gap:8px;align-items:center;font-size:15px;font-weight:600;line-height:1.15}
.sl-strecke canvas{width:46px;height:34px;border-radius:7px;background:#bfd09c}
.sl-strecke small{display:block;font-weight:600;font-size:14px;color:#466054}.sl-strecke small.weg{color:#a3270a}
@media(orientation:landscape) and (max-height:520px){
.sl-blatt{align-items:flex-end}.sl-karte{margin:0;width:54%;max-width:460px;padding:14px;gap:9px}.sl-karte .los{min-height:50px}
#sl-titel{right:56%;top:calc(14px + var(--oben))}#sl-titel h2{font-size:clamp(40px,8.500vw,80px)}
#sl-ruf{margin-top:8px}#sl-ruf b{font-size:30px}.sl-summe{font-size:46px}#sl-hinweis{bottom:calc(8% + var(--unten))}
#sl-werte{position:absolute;left:calc(var(--links) + 54px);top:calc(4px + var(--oben))}#sl-frei{position:absolute;right:calc(var(--rechts) + 54px);top:calc(12px + var(--oben));margin:0;max-width:calc(50% - var(--rechts) - 140px);padding:3px 8px;gap:3px}#sl-frei b{width:100%;margin:0;text-align:center}#sl-frei canvas{width:26px;height:20px}
}
@media(max-height:620px) and (orientation:portrait){#sl-titel{top:calc(52px + var(--oben))}.sl-karte{padding:14px;gap:9px}.sl-griffe svg{width:34px;height:34px;padding:5px}.sl-griffe li{font-size:15px}.sl-karte .los{min-height:52px}}
`;
const HTML = `
<canvas id="sl-bild" aria-label="Der Jäger läuft auf der Forststraße"></canvas><div id="sl-flug"></div>
<div id="sl-hud" hidden>
  <div id="sl-kopf"><button type="button" id="sl-pause" aria-label="Pause"><svg class="i" aria-hidden="true" viewBox="0 0 24 24"><path d="M9 5.500v13M15 5.500v13"/></svg></button><div id="sl-stand"><b id="sl-punkte">0</b><span id="sl-mal">×1</span></div><button type="button" id="sl-ton"></button></div>
  <div id="sl-werte"><span>${PILZ}<b id="sl-pilze">0</b></span><span id="sl-patronen" role="img"></span></div>
  <div id="sl-frei"></div><div id="sl-kraft"></div>
  <p id="sl-ruf" role="status"><b></b><span></span></p><div id="sl-hinweis" hidden></div>
</div>
<div class="sl-blatt" id="sl-start"><div id="sl-titel"><h2></h2></div><button type="button" id="sl-zu" aria-label="Spiel schließen"><svg class="i" aria-hidden="true"><use href="#i-zu"/></svg></button>
  <div class="sl-karte"><p id="sl-best"></p><p id="sl-eier"></p><ul class="sl-griffe"><li>${ZEICHEN.seite}<span>Wischen: Spur wechseln</span></li><li>${ZEICHEN.hoch}<span>Hoch: springen</span></li><li>${ZEICHEN.runter}<span>Runter: ducken</span></li><li>${ZEICHEN.tipp}<span id="sl-tipptext">Tippen: schießen</span></li></ul>
  <p id="sl-saurede" hidden>Jetzt bist du die Sau und der Jäger läuft dir nach. Grunzen verjagt Wild, Hund und Leute vor dir.</p><p id="sl-regel"><span class="sl-ring"></span> Ring ums Wild: Es ist frei. Wird er orange, tippen! Ohne Ring hat es Schonzeit oder ist geschützt.</p><button type="button" class="los" id="sl-los">Lauf los!</button></div></div>
<div class="sl-blatt" id="sl-halt" hidden><div class="sl-karte"><h2>Pause</h2><p id="sl-rast"></p><button type="button" class="los" id="sl-weiter">Weiterlaufen</button><button type="button" id="sl-abbruch">Lauf beenden</button></div></div>
<div class="sl-blatt" id="sl-ende" hidden><div class="sl-karte"><h2 id="sl-grund"></h2><p class="sl-summe" id="sl-summe"></p><p id="sl-rang"></p><p id="sl-bilanz"></p><p id="sl-funde" hidden></p><ul class="sl-strecke"></ul><button type="button" class="los" id="sl-nochmal">Noch ein Lauf</button><button type="button" id="sl-heim">Zum Tagebuch</button></div></div>`;
const RAENGE = [[150000, 'Waldgeist'], [80000, 'Revierlegende'], [40000, 'Wildmeister'], [18000, 'Oberjäger'], [7000, 'Revierjäger'], [2000, 'Ausgeher'], [0, 'Jungjäger'], [-1e9, 'Da reden wir noch drüber']];
const SPRUCH = {
  gut: ['Weidmannsheil!', 'Sauberer Schuss!', 'Im Feuer gelegen!'], weit: ['Weitschuss!', 'Auf die Entfernung!'],
  such: ['Griaß di!', 'Hearst du a wos?', 'Psst, mei Platzerl!', 'A Herrenpilz, schau!', 'Wo rennst denn hin?'], rempel: ['Heast!', 'Spinnst du?!', 'Mei Korb!', 'Schau wost hinrennst!'], karte: ['Heast, mei Korb!', 'Meine Schwammerl!'],
  hoppla: ['Hoppala!', 'Autsch!', 'Hoppauf!'], sau: ['Die Bache holt auf', 'Jetzt nicht stolpern', 'Sie schnauft dir schon ins Gnack'],
};
/* Versteckte Ostereier: gefunden wird nur am eigenen Gerät gemerkt */
const EIER = {kollege: 'Besuch am Hochstand', marterl: 'Hut ab vorm Marterl', ostern: 'Frohe Ostern', lacher: 'Waldi lacht', ufo: 'Die Kuh fliegt', hubertus: 'Hubertushirsch', krampus: 'Krampus', tausch: 'Rollentausch'};
const EIFARBE = [['#c8302a', '#f2d35a'], ['#2f6db0', '#f7efe0'], ['#3f8f4a', '#f2d35a'], ['#7d4a9c', '#8fd0c8'], ['#d9772a', '#fff3dc'], ['#1f7f86', '#f2b134'], ['#8f2a4a', '#f4c6d0'], ['#4a5f2a', '#e8d9a0']];
const eibild = (i, da) => `<svg viewBox="0 0 17 22" aria-hidden="true"><path d="M8.500 1C12.500 1 16 8 16 13.500S12.500 21 8.500 21 1 19 1 13.500 4.500 1 8.500 1z" fill="${da ? EIFARBE[i][0] : 'none'}" stroke="${da ? EIFARBE[i][0] : '#a9a28f'}" stroke-width="1.500"/>${da ? `<path d="M2 10l2.200 2 2.100-2 2.200 2 2.200-2 2.100 2 2.200-2M2.200 15.500h12.600" fill="none" stroke="${EIFARBE[i][1]}" stroke-width="1.600"/>` : ''}</svg>`;
const funde = () => O.eier?.() || [];
function maleEier() { const f = funde(), n = Object.keys(EIER), e = $('sl-eier'); e.innerHTML = `<span>${n.map((k, i) => eibild(i, f.includes(k))).join('')}</span>`; e.append(`${n.filter(k => f.includes(k)).length} von ${n.length} Ostereiern`); }
const MONATE = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const zahl = n => Math.round(n).toLocaleString('de-AT').replace('-', '−');
const $ = id => document.getElementById(id);
const sanft = matchMedia('(prefers-reduced-motion:reduce)').matches;
let O = null, G = null, bildlauf = 0, zuletzt = 0, wurzel = null;

/* ---------- Regeln ----------
   s = Meter auf der Straße, x = quer, y = hoch. Gesprungen wird immer gleich lang, damit man es ins Gefühl bekommt. */
const DAUER = .68, HOCH = 1.8, V0 = 4 * HOCH / DAUER, SCHWER = 2 * V0 / DAUER, ROLLE = .66, MONATSLANG = 220, MAGAZIN = 8, STOSS = 1.62;
const tempo = s => 11 + 12 * (1 - Math.exp(-s / 1900));
const FIGUR = {rehbock: m => form('reh', true, sommer(m)), rehgeiss: m => form('reh', false, sommer(m)), hirsch: () => form('hirsch'), keiler: () => form('sau', 'keiler'), ueberlaeufer: () => form('sau', 'ueberlaeufer'), bache: () => form('sau', 'bache'), fuchs: () => form('fuchs', 'fuchs'), schakal: () => form('fuchs', 'schakal'), wolf: () => form('fuchs', 'wolf'), dachs: () => form('dachs'), hase: () => form('hase', false), raurackl: () => form('hase', true), luchs: () => form('luchs'), storch: () => form('storch', false), reiher: () => form('storch', true), kuh: () => form('kuh'), dackel: () => form('dackel')};
const monatbei = s => (G.beginn - 1 + Math.floor(Math.max(0, s) / MONATSLANG)) % 12 + 1;
const datum = m => m === +O.heute.slice(5, 7) ? O.heute : `${O.heute.slice(0, 5)}${String(m).padStart(2, '0')}-15`;
const gibts = (a, m) => !!FIGUR[a] && (!WILD[a].monate || WILD[a].monate.includes(m));
const freie = m => Object.keys(WILD).filter(a => WILD[a].frei && gibts(a, m) && O.frei(...WILD[a].frei, datum(m)));
const tag = () => O.heute.slice(5), neujahr = () => tag() >= '12-31' || tag() <= '01-06', weihnacht = () => tag() >= '12-24' && tag() <= '12-26', uhr = () => G.s / 300 + G.uhr0;
const neuerStand = () => { const m = +O.heute.slice(5, 7); G = {art: 'start', t: 0, s: 0, v: 0, beginn: m, spur: 0, altspur: 0, x: 0, y: 0, vy: 0, luft: false, duck: 0, schutz: 0, bremse: 1, sau: 3.2, saux: .9, saunah: 0, gefahr: 0, punkte: 0, serie: 0, mal: 1, pilze: 0, kette: 0, patronen: 6, dinge: [], teile: [], flug: [], strecke: [], naechst: 34, letztes: '', biswild: 1, bisgabe: 3, waldi: 0, brot: 0, rausch: 0, schuss: 0, strahl: null, wackel: 0, kam: 0, saat: Math.random() * 1000 | 0, monat: m, frei: freie(m), nass: O.nass || '', uhr0: neujahr() ? 1 : 0, tausch: false, tipper: 0, hupf: -9, fehl: 0, lacher: 0, ostern: 0, eier: [], gast: {}, ufo: null, ende: 0, grund: '', pause: false, tipps: {}}; };

/* ---------- Was auf der Straße steht ---------- */
const setz = (t, s, spur, mehr = {}) => { const o = {t, s, x: spur * SPUR, y: 0, z: Math.random() * 9, ...mehr}; if (t === 'pilz' && monatbei(s) === 4) { o.form = 'osterei'; o.nr = G.dinge.length % 4; } G.dinge.push(o); return o; };
const pilze = (s, spur, n, hoehe = 0, weit = 1.9) => { const t = eins(['steinpilz', 'eier']); for (let i = 0; i < n; i++) setz('pilz', s + i * weit, spur, {y: hoehe, form: t}); };
const bogen = (s, spur) => { const w = tempo(s) * DAUER / 2; for (let i = -2; i <= 2; i++) setz('pilz', s + i * w * .42, spur, {y: HOCH * .85 * (1 - (i * .42) ** 2), form: 'eier'}); };
const MUSTER = {
  stamm: (s, [a, b]) => { setz('stamm', s, a); bogen(s, a); if (Math.random() < .5) setz('stamm', s, b); return 2; },
  quer: (s, [a]) => { setz('quer', s, 0); bogen(s, a); return 2; },
  ast: (s, [a]) => { setz('ast', s, 0); pilze(s - 3.8, a, 5); return 4; },
  schranken: (s, [a, b, c]) => { setz('schranken', s, a); setz('schranken', s, b); if (s > 400 && Math.random() < .5) setz('stamm', s, c); else pilze(s - 3, c, 4); return 3; },
  stoss: (s, [a, b, c]) => { setz('rampe', s, a); setz('stoss', s + 3.3, a, {l: 12}); pilze(s + 4.5, a, 6, STOSS); if (Math.random() < .6) setz('stoss', s + 3.3, b, {l: 12}); if (s > 300 && Math.random() < .5) { setz('stamm', s + 10, c); bogen(s + 10, c); } else pilze(s + 3, c, 5); return 17; },
  traktor: (s, [a, b]) => { setz('traktor', s + 26, a); pilze(s - 4, b, 7); return 28; },
  sucher: (s, [a, b, c]) => { setz('sucher', s, a, {frau: Math.random() < .5, auf: Math.random() < .5, dreh: zuf(2.2, 4)}); pilze(s - 3, b, 4); if (s > 350 && Math.random() < .35) setz('stamm', s, c); return 3; },
  kuh: (s, [a, b]) => { setz('kuh', s, a, {dir: eins([-1, 1])}); pilze(s - 3, b, 4); return 3; },
  fliegen: (s, [a, b]) => { for (let i = 0; i < 4; i++) setz('fliegen', s + i * 2.4, a); pilze(s, b, 5); return 9; },
  krampus: (s, [a, b]) => { setz('krampus', s + 6, a); pilze(s + 2, b, 5); return 12; },
  slalom: (s, l) => { l.forEach((a, i) => pilze(s + i * 8, a, 4)); return 23; },
};
const AB = {krampus: 1e9, stamm: 0, slalom: 0, quer: 60, ast: 90, sucher: 60, fliegen: 120, schranken: 150, stoss: 130, traktor: 260, kuh: 100};
function wild(s) {
  const m = monatbei(s), frei = freie(m), zu = Object.keys(WILD).filter(a => WILD[a].l && !['sucher', 'uhu', 'raurackl', 'dackel', 'kuh'].includes(a) && gibts(a, m) && !frei.includes(a)), gut = Math.random() < .66 || s < 120;
  const art = s > 200 && Math.random() < .06 ? 'raurackl' : eins((gut ? frei : zu).filter(a => a !== G.letzteart)) || eins(frei); G.letzteart = art;
  const wie = ['storch', 'reiher'].includes(art) ? 'steht' : eins(['steht', 'quert', 'flieht', 'flieht']), dir = eins([-1, 1]), a = eins([-1, 0, 1]);
  const o = setz('wild', s + (wie === 'flieht' ? 8 : 20), a, {art, wie, dir, f: FIGUR[art](m), ph: 0, renn: wie !== 'steht', wechsel: zuf(1.2, 2.4)}); if (wie === 'quert') o.x = -dir * 9;
  pilze(s + 2, eins([-1, 0, 1].filter(b => b !== a)), 5); return wie === 'flieht' ? 30 : 22;
}
function fuelle(bis) {
  while (G.naechst < bis) {
    const s = G.naechst, l = [-1, 0, 1].sort(() => Math.random() - .5), m = monatbei(s), v = tempo(s); let lang;
    if (!G.gast.krampus && s > 60 && (m === 12 && (s % MONATSLANG > 50 || G.beginn === 12) || ['12-05', '12-06'].includes(tag()))) { G.gast.krampus = 1; G.letztes = 'krampus'; lang = MUSTER.krampus(s, l); }
    else if (--G.biswild < 0) { G.biswild = s < 300 ? 1 : 1 + (Math.random() * 2 | 0); G.letztes = 'wild'; lang = wild(s); }
    else { const n = G.letztes = eins(Object.keys(MUSTER).filter(n => n !== G.letztes && s >= AB[n] && (n !== 'kuh' || m >= 5 && m <= 10))); lang = MUSTER[n](s, l); }
    let luft = v * misch(.86, .5, klemm(s / 2600, 0, 1)) + 4;
    if (--G.bisgabe < 0) { G.bisgabe = 2 + (Math.random() * 2 | 0); const t = G.gabe = G.tausch ? 'brot' : G.gabe === 'patronen' && s > 120 && Math.random() < .6 ? eins(['waldi', 'brot']) : 'patronen'; setz(t, s + lang + luft * .5, l[1]); luft += 5; }
    G.naechst = s + lang + luft;
  }
}

/* ---------- Ablauf ---------- */
function beginne() {
  if (!G || G.art !== 'start') neuerStand();
  for (const n of ['sl-start', 'sl-ende', 'sl-halt']) $(n).hidden = true; $('sl-hud').hidden = false; $('sl-flug').replaceChildren(); $('sl-ruf').className = ''; $('sl-hinweis').hidden = true;
  G.vorher = funde().filter(n => !G.eier.includes(n)); G.art = 'lauf'; G.v = 5; G.saunah = G.t + 3.4; fuelle(150); zeigFrei(); anzeige(true); Ton.start(); Ton.musik(true); Ton.spiel('grunz'); ruf('Lauf!', G.tausch ? 'Hinter dir kommt der Jäger' : 'Hinter dir kommt die Bache', '', 1900); $('sl-patronen').hidden = G.tausch; laufe();
}
const wechsle = d => { if (!laeuft()) return; const n = klemm(G.spur + d, -1, 1); if (n === G.spur) return; G.altspur = G.spur; G.spur = n; Ton.spiel('spur'); };
const springe = () => { if (!laeuft()) return; if (G.luft) { G.gleich = G.t + .18; return; } G.duck = 0; G.vy = V0; G.luft = true; G.gleich = 0; Ton.spiel('sprung'); };
const ducke = () => { if (!laeuft()) return; if (G.luft) G.vy = Math.min(G.vy, -16); G.duck = ROLLE; Ton.spiel('rolle'); };
const laeuft = () => G && G.art === 'lauf' && !G.pause;
/* Was ein Schuss jetzt treffen würde. Freies Wild hat Vorrang und einen breiteren Trefferbereich. */
function ziel() {
  let b = null, w = 1e9;
  for (const o of G.dinge) {
    const r = o.s - G.s; if (r < 1.5 || r > 55 || o.liegt != null || o.flieg) continue;
    const gut = o.t === 'wild' && istfrei(o), d = Math.abs(o.x - G.x); if (!gut && !['wild', 'sucher', 'kuh', 'waldi', 'traktor', 'stoss', 'krampus'].includes(o.t) || d > (gut ? 1.5 : .8) || o.t === 'stoss' && G.y > 1) continue;
    const k = r - (gut ? 7 : 0); if (k < w) { w = k; b = o; }
  }
  return b;
}
const istfrei = o => o.art === 'raurackl' || G.frei.includes(o.art);
function schiess() {
  if (!laeuft() || G.schuss > .12) return;
  if (G.tausch) { grunze(); return; }
  if (G.gast.hirsch && !G.gast.hirsch.weg && G.gast.hirsch.s > G.s - 3) { G.gast.hirsch.weg = G.t; ruf('Er ist weg', 'In seiner Nähe schießt man nicht', 'schlecht', 1900); }
  if (!G.patronen) { Ton.spiel('klick'); ruf('Keine Patronen', 'Sammle die roten Patronen', 'schlecht', 1100); return; }
  G.patronen--; G.schuss = .34; Ton.spiel('knall'); const o = ziel(), r = o ? o.s - G.s : 60; G.strahl = {x: o ? o.x : G.x, y: o ? (o.f?.hoch || 1) * .7 : 1, r, t: .09};
  if (!o && G.ufo && !G.ufo.weg && G.ufo.s - G.s > 4 && G.ufo.s - G.s < 75) { const u = G.ufo; u.weg = G.t; G.strahl = {x: u.x, y: u.y, r: u.s - G.s, t: .12}; G.fehl = 0; Ton.spiel('treffer'); Ton.spiel('ufo'); sag(u.kuh, 'Muuuuh!', 2.4); ei('ufo', 'Die Kuh ist frei!', 'So etwas glaubt dir keiner'); anzeige(true); return; }
  if (!o) { ruf('Daneben', '', 'schlecht', 700); if (++G.fehl >= 3) { G.fehl = 0; G.lacher = 2.6; setTimeout(() => Ton.spiel('lach'), 350); ei('lacher', 'Waldi lacht dich aus', 'Dreimal daneben, das muss man können'); } anzeige(true); return; }
  G.fehl = 0;
  const wer = {kuh: 'kuh', waldi: 'dackel'}[o.t] || o.art, w = WILD[wer];
  if (o.t === 'stoss' || o.t === 'traktor') { Ton.spiel('treffer'); ruf(o.t === 'stoss' ? 'Holz getroffen' : 'Der Traktor hält das aus', '', 'schlecht', 900); }
  else if (o.t === 'krampus') { Ton.spiel('treffer'); Ton.spiel('kette'); sag(o, 'Ha! Das kitzelt!', 2); }
  else if (o.t === 'sucher') { o.flieg = {vx: 0, vy: 0, korb: true}; for (let i = 0; i < 18; i++) funke(o.x, 1, o.s, eins(['#8f5426', '#f0a63a', '#fff3dc']), .16, 5); sag(o, eins(SPRUCH.karte), 3); ruf('Jagdkarte weg!', 'Das war der Korb vom Schwammerlsucher', 'schlecht', 2600); Ton.spiel('schlecht'); schluss('Jagdkarte weg', 2.4); G.strecke.push(['sucher', 0]); }
  else if (istfrei(o) && o.t === 'wild') {
    const weit = r > 30, n = Math.round(w.p * (weit ? 1.5 : 1) / 10) * 10 * G.mal; o.liegt = 0; G.serie++; G.mal = Math.min(5, 1 + G.serie); werte(n, o); G.strecke.push([wer, n]); Ton.spiel('treffer'); Ton.spiel(wer === 'raurackl' ? 'horn' : 'gut');
    for (let i = 0; i < 9; i++) funke(o.x, .8, o.s, eins(['#ffe07a', '#ffffff', '#6fb583']), .13, 4);
    wer === 'raurackl' ? ruf('Das Raurackl!', 'Das glaubt dir am Stammtisch keiner', 'gut', 2000) : ruf(eins(weit ? SPRUCH.weit : SPRUCH.gut), w.n, 'gut', 900);
  } else {
    const n = w.tabu ? w.p : -150; G.serie = 0; G.mal = 1; werte(n, o); G.strecke.push([wer, n]); Ton.spiel('schlecht'); const [g, ...k] = (w.tabu || `${w.n} hat Schonzeit!`).split('! '); ruf(g.replace(/!$/, '') + '!', k.join('! '), 'schlecht', 1700);
    if (o.t === 'kuh') { sag(o, 'Muuuh!'); Ton.spiel('muh'); } else if (o.t === 'waldi') o.flieg = {vx: o.x < 0 ? -5 : 5, vy: 0, lauf: true}; else flieh(o);
  }
  anzeige(true);
}
/* Rollentausch: Als Sau wird nicht geschossen, sondern gegrunzt. Wer das hört, läuft davon. */
function grunze() {
  G.schuss = .5; Ton.spiel('grunz'); let n = 0;
  for (const o of G.dinge) { const r = o.s - G.s; if (r < 1 || r > 26 || o.flieg || o.erschreckt || !['wild', 'sucher', 'waldi'].includes(o.t)) continue; o.erschreckt = true; n++; if (o.t === 'wild') flieh(o); else { o.flieg = {vx: o.x < 0 || !o.x && Math.random() < .5 ? -5 : 5, vy: 0, lauf: true}; o.vorbei = true; if (o.t === 'sucher') sag(o, 'A Sau!', 1.6); } werte(80 * G.mal, o); }
  if (n) G.mal = Math.min(5, G.mal + 1);
}
/* Ein verstecktes Osterei: Bonus gibt es je Lauf einmal, gemerkt wird es beim ersten Mal */
function ei(n, gross, klein) {
  if (G.eier.includes(n)) return; G.eier.push(n); const neu = !funde().includes(n); if (neu) O.merkeEi?.(n);
  if (G.art === 'lauf') { G.punkte += 500; flieg('+500', G.x, 2.6, G.s + 4, 'zahl', 1.6); } ruf(gross, neu ? `Osterei gefunden, ${funde().length} von ${Object.keys(EIER).length}` : klein, 'gut', 2800); G.rufbis = G.t + 2.2; Ton.spiel('ei');
}
const FOLGE = [0, 3, 1, 4, 2, 5, 1, 3, 0, 5, 2, 4, 3, 1, 5, 0, 4, 2], nrbei = i => FOLGE[((i + G.saat) % 18 + 18) % 18];
/* Besuch im Revier: taucht je Lauf einmal auf */
function gaeste(dt) {
  const g = G.gast, m = G.monat, i = Math.floor(G.s / LANG);
  if (G.lacher > 0) G.lacher -= dt;
  /* Marterl: wer davor den Hut zieht, also duckt */
  if (nrbei(i) === 0 && g.marterl !== i && Math.abs(G.s - i * LANG + MARTERL[0][1]) < 2.2 && G.duck > 0) { g.marterl = i; Ton.spiel('glocke'); ei('marterl', 'Hut ab vorm Marterl', 'So gehört sich das'); }
  /* Der andere sitzt am Hochstand */
  if (!g.sitz && !G.ufo && G.s > 70) for (let k = i + 3; k < i + 5; k++) { const p = HOCHSITZ[nrbei(k)]; if (!p || monatbei(k * LANG + 12) === 12) continue; const wer = Object.keys(O.namen).find(w => w !== O.ich); g.sitz = {i: k, x: p[0], s: k * LANG - p[1], h: 7.5, name: O.namen[wer] || 'Kollege'}; break; }
  if (g.sitz && !g.sitz.sagt && g.sitz.s - G.s < 46) { g.sitz.sagt = 1; sag(g.sitz, G.tausch ? `${g.sitz.name}: A Sau! Wo is mei Büchs?` : `${g.sitz.name}: Renn, ${O.namen[O.ich] || 'renn'}!`, 2.6); }
  if (g.sitz && !g.sitz.da && g.sitz.s - G.s < 7) { g.sitz.da = 1; ei('kollege', 'Besuch am Hochstand', `${g.sitz.name} sitzt schon an`); }
  /* Hubertushirsch im November */
  if (!g.hirsch && !G.tausch && (m === 11 && monatbei(G.s + 110) === 11 || tag() === '11-03' && G.s > 60)) { const dir = eins([-1, 1]); g.hirsch = {s: G.s + 95, x: dir * 4.3, dir, h: 3.2}; }
  const h = g.hirsch; if (h && !h.weg && !h.da && h.s - G.s < 1) { h.da = 1; Ton.spiel('glocke'); ei('hubertus', 'Der Hubertushirsch', 'Du hast ihn ziehen lassen'); }
  /* In der Nacht schwebt etwas über der Wiese */
  const z = (uhr() % 4 + 4) % 4, nacht = Math.floor(uhr() / 4); if (z > 2 && z < 2.35 && g.nacht !== nacht) { g.nacht = nacht; if (!funde().includes('ufo') || Math.random() < .4) { const x = eins([-1, 1]) * 4.9; G.ufo = {s: G.s + 100, x, y: 9.5, kuh: {x, s: G.s + 100, h: 5}}; Ton.spiel('ufo'); } }
  if (G.ufo && !G.ufo.weg && !G.ufo.rief && G.ufo.s - G.s < 62) { G.ufo.rief = 1; sag(G.ufo.kuh, 'Muuuh?', 2.4); Ton.spiel('muh'); Ton.spiel('ufo'); } if (G.ufo && (G.ufo.s < G.s - 12 || G.ufo.weg && G.t > G.ufo.weg + 3.5)) G.ufo = null;
}
const flieh = o => { o.wie = 'weg'; o.renn = true; o.dir = o.x > .5 ? 1 : o.x < -.5 ? -1 : o.dir; };
function werte(n, o) { G.punkte += n; flieg((n > 0 ? '+' : '') + zahl(n), o.x, (o.f?.hoch || 1) + .9, o.s, 'zahl' + (n < 0 ? ' weg' : '')); }
function stolper(o) {
  if (G.t < G.schutz) return; G.schutz = G.t + 1.5; G.bremse = .5; G.wackel = sanft ? 0 : .5; Ton.spiel('stolper'); for (let i = 0; i < 8; i++) funke(G.x, .5, G.s + .6, eins(['#c99a66', '#ffffff', '#8d6238']), .09, 4);
  if (o?.t === 'sucher') { o.x += o.x < 0 || !o.x && G.x > 0 ? -1.5 : 1.5; sag(o, eins(SPRUCH.rempel)); } if (o?.t === 'kuh') { sag(o, 'Muuuh!'); Ton.spiel('muh'); } if (o?.t === 'krampus') { sag(o, 'Warst du brav?', 2); Ton.spiel('kette'); }
  if (G.t < G.gefahr) { G.art = 'gefangen'; G.vy = 15; G.luft = true; Ton.spiel(G.tausch ? 'wau' : 'grunz'); schluss(G.tausch ? 'Der Jäger hat dich!' : 'Die Bache hat dich!', 2); ruf('Erwischt!', G.tausch ? 'Der Jäger war schneller' : 'Die Bache war schneller', 'schlecht', 2000); return; }
  G.saunah = G.gefahr = G.t + 8; if (!G.tausch) setTimeout(() => Ton.spiel('grunz'), 260); ruf(eins(SPRUCH.hoppla), G.tausch ? 'Der Jäger holt auf' : eins(SPRUCH.sau), 'schlecht', 1300);
}
function schluss(grund, in_) { if (G.ende) return; G.grund = grund; G.ende = G.t + in_; if (G.art === 'lauf') G.art = 'aus'; Ton.musik(false); $('sl-hinweis').hidden = true; }
const funke = (x, y, s, f, g, k) => { if (G.teile.length < 120) G.teile.push({x, y, s, f: rgb(f), g: g * zuf(.6, 1.3), vx: zuf(-k, k), vy: zuf(k * .4, k * 1.3), vs: zuf(-k, k) * .6 + G.v * .7, t: zuf(.5, .9)}); };
const boden = () => { let h = 0; for (const o of G.dinge) { if (o.t !== 'rampe' && o.t !== 'stoss' || Math.abs(G.x - o.x) > 1.1) continue; const r = G.s - o.s; if (o.t === 'rampe' && r > 0 && r <= 3.3) h = Math.max(h, STOSS * r / 3.3); if (o.t === 'stoss' && r > -.3 && r < o.l && G.y > STOSS - .55) h = STOSS; } return h; };
function trifft(o) {
  const r = o.s - G.s, d = Math.abs(o.x - G.x), nah = (a, b) => Math.abs(r) < a && d < b;
  switch (o.t) {
    case 'stamm': return nah(.5, 1.1) && G.y < .55; case 'quer': return Math.abs(r) < .5 && G.y < .55;
    case 'ast': return Math.abs(r) < .45 && !(G.duck > 0 && G.y < .6); case 'schranken': return nah(.4, 1.1) && !(G.duck > 0 && G.y < .6) && G.y < 1.3;
    case 'traktor': return r < 2 && r > -1.4 && d < 1.3; case 'sucher': return nah(.5, 1) && G.y < 1.1; case 'kuh': return nah(.6, 1.3) && G.y < 1.5; case 'krampus': return nah(.5, 1.05) && G.y < 1.7;
    case 'stoss': return r < .1 && r > -o.l && d < 1.15 && G.y < STOSS - .55;
  }
  return false;
}
function rechne(dt) {
  G.t += dt; G.wackel = Math.max(0, G.wackel - dt * 1.8);
  if (G.art === 'start') return;
  G.kam = Math.min(1, G.kam + dt * .85);
  const im = G.art === 'lauf', z = im ? tempo(G.s) * (G.brot > 0 ? 1.25 : 1) * G.bremse : 0; G.bremse = Math.min(1, G.bremse + dt * .55);
  G.v += (z - G.v) * Math.min(1, dt * (im ? 5 : 3)); const ds = G.v * dt; G.s += ds; if (im) G.punkte += ds * G.mal;
  for (const k of ['waldi', 'brot', 'rausch', 'schuss']) G[k] = Math.max(0, G[k] - dt); if (G.strahl && (G.strahl.t -= dt) < 0) G.strahl = null;
  const zx = G.spur * SPUR; G.x += klemm(zx - G.x, -dt * 13, dt * 13);
  /* hoch und runter */
  const b = boden(); if (G.luft || G.y > b + .02) { G.luft = true; G.vy -= SCHWER * dt; G.y += G.vy * dt; if (G.y <= b && G.vy <= 0) { G.y = b; G.vy = 0; G.luft = false; if (G.gleich > G.t) springe(); } } else { G.y = b; G.vy = 0; }
  G.duck = Math.max(0, G.duck - dt);
  /* die Bache */
  const nah = G.art === 'gefangen' ? .9 : G.t < G.saunah ? 2.9 : 11; G.sau += (nah - G.sau) * Math.min(1, dt * (nah < G.sau ? 4 : 1.1)); G.saux += (G.x + (G.art === 'gefangen' ? 0 : G.x > .5 ? -.95 : .95) - G.saux) * Math.min(1, dt * 5);
  for (const o of G.dinge) {
    const r = o.s - G.s; o.z += dt;
    if (o.liegt != null) { o.liegt += dt; continue; }
    if (o.flieg) { const f = o.flieg; if (f.korb) continue; o.x += (f.vx || 0) * dt; if (!f.lauf) { f.vy -= 24 * dt; o.y += f.vy * dt; o.s += 14 * dt; } else { o.s += G.v * .6 * dt; } continue; }
    if (o.t === 'traktor' && r < 85 && im) o.s -= 5 * dt;
    if (o.t === 'wild') benimm(o, r, dt);
    if (o.t === 'krampus' && im) { if (!o.sprach && r < 34) { o.sprach = true; Ton.spiel('kette'); sag(o, 'Warst du brav?', 2.2); } if (!o.da && r < 0) { o.da = true; ei('krampus', 'Krampus!', o.vorbei ? 'Die Rute hat gesessen' : 'Diesmal bist du ihm ausgekommen'); } }
    if (o.t === 'sucher' && !o.sprach && r < 24 && im) { o.sprach = true; if (Math.random() < .8) sag(o, eins(SPRUCH.such)); }
    if (o.t === 'pilz' && G.waldi > 0 && r < 15 && r > -1) { const k = Math.min(1, dt * 7); o.x += (G.x - o.x) * k; o.y += (G.y + .4 - o.y) * k; o.s -= Math.max(0, r) * k * .6; }
    if (!im) continue;
    if (['pilz', 'fliegen', 'patronen', 'waldi', 'brot'].includes(o.t)) { if (Math.abs(r) < .85 && Math.abs(o.x - G.x) < 1 && Math.abs(o.y + .3 - G.y - (G.duck > 0 ? .3 : .7)) < 1.15) nimm(o); continue; }
    if (o.vorbei || !trifft(o)) continue;
    if (o.t === 'stoss') { const vorn = G.s - o.s < .9; if (vorn || G.brot > 0) { G.vy = V0 * .85; G.luft = true; G.y = Math.max(G.y, STOSS - .5); } else { G.spur = G.altspur; G.altspur = Math.round(o.x / SPUR); } if (!(G.brot > 0)) stolper(o); if (G.art !== 'lauf') return; continue; }
    o.vorbei = true;
    if (G.brot > 0) { o.flieg = {vx: zuf(-7, 7), vy: 9}; G.punkte += 25 * G.mal; flieg('+' + 25 * G.mal, o.x, 1.5, o.s, 'zahl'); Ton.spiel('stolper'); for (let i = 0; i < 8; i++) funke(o.x, .6, o.s, '#c99a66', .16, 5); if (o.t === 'sucher') sag(o, 'Juhuuu!'); continue; }
    if (G.t < G.schutz) continue;
    if (o.t === 'traktor') G.spur = G.spur ? 0 : eins([-1, 1]); if (o.t === 'ast' || o.t === 'schranken') G.duck = .5; if (o.t === 'stamm' || o.t === 'quer') { G.vy = 5; G.luft = true; }
    stolper(o); if (G.art !== 'lauf') return;
  }
  G.dinge = G.dinge.filter(o => o.s - G.s > -(o.l || 0) - 14 && !o.fort);
  for (const q of G.teile) { q.t -= dt; q.x += q.vx * dt; q.y = Math.max(.03, q.y + q.vy * dt); q.s += q.vs * dt; q.vy -= 14 * dt; } G.teile = G.teile.filter(q => q.t > 0);
  if (im) {
    fuelle(G.s + 150); const m = monatbei(G.s);
    if (m !== G.monat) { const alt = G.frei; G.monat = m; G.frei = freie(m); const neu = G.frei.filter(a => !alt.includes(a)).map(a => WILD[a].n); zeigFrei(); if (!(G.rufbis > G.t)) ruf(MONATE[m - 1], neu.length ? 'Jetzt frei: ' + neu.join(', ') : '', '', 1700); Ton.achtel = Math.max(.155, Ton.achtel - .004); }
    gaeste(dt); hinweise();
  } else if (G.t > G.ende) { zeigEnde(); return; }
  anzeige();
}
/* Wild: steht quer und springt ab, quert oder flieht in der Spur */
function benimm(o, r, dt) {
  const weg = o.wie === 'weg'; if (r > 75) return; let v = 0;
  if (o.wie === 'quert' && r < 46) { v = 4.4; o.x += o.dir * v * dt; if (Math.abs(o.x) > 12) o.fort = true; }
  if (o.wie === 'flieht') { v = G.v * .52; o.s += v * dt; o.wechsel -= dt; if (o.wechsel < 0 && r > 12) { o.wechsel = zuf(1.4, 2.8); o.ziel = klemm(Math.round(o.x / SPUR) + eins([-1, 1]), -1, 1) * SPUR; } if (o.ziel != null) o.x += klemm(o.ziel - o.x, -dt * 4, dt * 4); if (r < 5) flieh(o); }
  if (o.wie === 'steht' && r < 8.5) { o.renn = true; flieh(o); }
  if (weg) { v = 9; o.x += o.dir * 9 * dt; o.s += G.v * .45 * dt; if (Math.abs(o.x) > 14) o.fort = true; }
  o.renn = v > 0; o.ph += v * dt / (o.f.weite || 1) * 2.6;
}
function nimm(o) {
  o.fort = true;
  if (o.t === 'pilz') { G.pilze++; if (o.nr != null && ++G.ostern === 10) ei('ostern', 'Frohe Ostern!', 'Zehn gefärbte Eier im Rucksack'); G.kette = G.t - (G.ketteT || 0) < .7 ? G.kette + 1 : 0; G.ketteT = G.t; G.punkte += 10 * G.mal; Ton.spiel('pilz', G.kette); funke(o.x, o.y + .5, o.s, '#ffe07a', .1, 3); funke(o.x, o.y + .5, o.s, '#ffffff', .08, 3); }
  if (o.t === 'fliegen') { G.rausch = 4; G.punkte -= 50; flieg('−50', o.x, 1.4, o.s + 2, 'zahl weg'); ruf('Fliegenpilz!', 'Die sind nur zum Anschauen', 'schlecht', 1200); Ton.spiel('rausch'); }
  if (o.t === 'patronen') { G.patronen = Math.min(MAGAZIN, G.patronen + 4); flieg('+4 Patronen', o.x, 1.4, o.s + 2, 'zahl'); Ton.spiel('gabe'); }
  if (o.t === 'waldi') { G.waldi = 11; ruf('Waldi hilft!', 'Er bringt dir alle Schwammerl', 'gut', 1500); Ton.spiel('gabe'); }
  if (o.t === 'brot') { G.brot = 7; ruf('Speckbrot!', 'Jetzt hält dich nichts auf', 'gut', 1500); Ton.spiel('gabe'); }
  anzeige(true);
}
/* Beim ersten Mal sagt das Spiel vor jedem Hindernis, was zu tun ist */
function hinweise() {
  const h = $('sl-hinweis'); if (G.s > 420 || (O.best()[O.ich] || 0) > 3000) { if (!h.hidden) h.hidden = true; return; }
  let t = ''; if (!G.luft && !(G.duck > 0)) for (const o of G.dinge) { const r = o.s - G.s, d = Math.abs(o.x - G.x); if (r < 1 || r > G.v * 1.25 || o.liegt != null) continue;
    if (o.t === 'quer' || o.t === 'stamm' && d < 1) t = 'hoch'; else if (o.t === 'ast' || o.t === 'schranken' && d < 1) t = 'runter'; else if (['sucher', 'kuh', 'traktor', 'stoss', 'krampus'].includes(o.t) && d < 1 && !G.dinge.some(q => q.t === 'rampe' && q.x === o.x && q.s > G.s - 4 && q.s < o.s)) t = 'seite'; if (t) break; }
  if (!t && !G.tausch) { const o = ziel(); if (o?.t === 'wild' && istfrei(o)) t = 'tipp'; }
  if (t !== G.tipp) { G.tipp = t; h.hidden = !t; if (t) h.innerHTML = ZEICHEN[t] + {hoch: 'Nach oben wischen', runter: 'Nach unten wischen', seite: 'Zur Seite wischen', tipp: 'Tippen: Schuss!'}[t]; }
}

/* ---------- Anzeige ---------- */
let rufuhr = 0;
function ruf(gross, klein = '', art = '', ms = 1500) { const r = $('sl-ruf'); r.firstChild.textContent = gross; r.lastChild.textContent = klein; r.className = 'da ' + art; clearTimeout(rufuhr); rufuhr = setTimeout(() => r.classList.remove('da'), ms); }
const textIn = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
function anzeige(alles) {
  textIn('sl-punkte', zahl(G.punkte)); textIn('sl-mal', '×' + G.mal); $('sl-mal').className = G.mal > 2 ? 'viel' : ''; textIn('sl-pilze', String(G.pilze));
  if (alles) { const p = $('sl-patronen'); p.innerHTML = Array.from({length: MAGAZIN}, (_, i) => `<i${i < G.patronen ? '' : ' class="aus"'}></i>`).join(''); p.className = G.patronen ? '' : 'knapp'; p.setAttribute('aria-label', `${G.patronen} Patronen`); }
  const k = $('sl-kraft'), l = [['waldi', 'Waldi', 11], ['brot', 'Speckbrot', 7]].filter(([n]) => G[n] > 0), w = l.map(x => x[0]).join(); if (k.dataset.w !== w) { k.dataset.w = w; k.innerHTML = l.map(([, n]) => `<span>${n}<i></i></span>`).join(''); } l.forEach(([n, , m], i) => { k.children[i].lastChild.style.transform = `scaleX(${(G[n] / m).toFixed(3)})`; });
}
const bild = (art, b, h, m = G.monat) => { const c = document.createElement('canvas'), d = Math.min(devicePixelRatio || 1, 2); c.width = b * d; c.height = h * d; c.setAttribute('aria-hidden', 'true'); const x = c.getContext('2d'); x.scale(d, d); portrait(x, art, b, h, m); return c; };
function zeigFrei() { $('sl-frei').hidden = G.tausch; const f = $('sl-frei'), b = document.createElement('b'); b.textContent = MONATE[G.monat - 1] + ' frei'; f.replaceChildren(b, ...G.frei.map(a => bild(a, 32, 25))); f.setAttribute('aria-label', MONATE[G.monat - 1] + ' frei: ' + G.frei.map(a => WILD[a].n).join(', ')); }
/* Zahlen und Sprechblasen hängen an einem Ort in der Welt */
function flieg(t, x, y, s, art, dauer = 1.1) { const e = document.createElement('span'); e.className = art; e.textContent = t; $('sl-flug').append(e); G.flug.push({e, x, y, s, t: 0, dauer, steigt: art !== 'blase'}); }
const sag = (o, t, dauer = 1.7) => { for (const f of G.flug) if (f.o === o) f.t = 99; flieg(t, o.x, o.h || 2.3, o.s, 'blase', dauer); G.flug.at(-1).o = o; };

/* ---------- Bild ---------- */
/* Güte: [Schattenstufe, Bildfeinheit, ab welchem Stück das Kleinzeug entfällt]. Wird es zäh, geht es stufenweise hinunter. */
const GUETE = [[2, 2, 4], [1, 2, 3], [1, 1.5, 2], [1, 1, 2], [0, 1, 1]];
const F = {b: 0, h: 0, fein: 2, stufe: 0, probe: 0, fest: false, n: 0, zeit: 0, v: null, bieg: [0, 0], lose: [], vorrat: null};
function messe() { const c = $('sl-bild'), d = Math.min(devicePixelRatio || 1, F.fein); F.b = c.clientWidth; F.h = c.clientHeight; const b = Math.round(F.b * d), h = Math.round(F.h * d); if (c.width !== b || c.height !== h) { c.width = b; c.height = h; } }
/* Im Stromsparmodus zeigt das iPhone nur 30 Bilder, egal wie leicht das Bild ist: dann wieder volle Güte und dabei bleiben */
function stufe(zeit) {
  if (F.fest || zeit < .0215) { F.probe = 0; return; } const gesperrt = zeit > .0315 && zeit < .0355;
  if (F.stufe >= 3 && gesperrt && F.probe) { F.stufe = 0; F.fest = true; } else if (F.stufe < GUETE.length - 1) { F.stufe++; F.probe = gesperrt ? 1 : 0; } else return;
  [D.guete, F.fein] = GUETE[F.stufe]; messe();
}
/* Vorrat: Wald und Wild der nächsten Monate entstehen nebenbei, damit beim Laufen nichts ruckelt */
function sorge(ms) {
  if (!F.vorrat || F.vorrat.m !== G.monat || F.vorrat.gen !== D.gen) {
    const l = []; for (let k = 0; k < 4; k++) { const m = (G.monat - 1 + k) % 12 + 1, z = jahreszeit(m);
      for (let nr = 0; nr < 6; nr++) if (STUECKE.get(z + nr)?.gen !== D.gen) { if (!nr) for (const s in SORTEN) for (let i = 0; i < SORTEN[s][0]; i++) l.push(() => modell(z, s, i)); l.push(() => stueck(z, nr), () => ruest(stueck(z, nr))); }
      if (k < 3) for (const a in FIGUR) if (gibts(a, m)) l.push(() => binde(FIGUR[a](m).leib));
      if (!k) for (const n of [['stamm', 1.8], ['stamm', 7], ['ast'], ['schranken'], ['rampe'], ['stoss', 12], ['steinpilz'], ['eier'], ['fliegen'], ['patronen'], ['brot'], ['sucher', true, false], ['sucher', false, true], ['sucher', true, true], ['sucher', false, false], ['traktor'], ['arm', .35]]) l.push(() => binde(form(...n)));
      if (m === 12) l.push(() => binde(form('krampus'))); if (m === 4) for (let i = 0; i < 4; i++) l.push(() => binde(form('osterei', i))); }
    l.push(() => binde(form('ufo'))); F.vorrat = {m: G.monat, gen: D.gen, l};
  }
  const t = performance.now(), {l} = F.vorrat; while (l.length && performance.now() - t < ms) l.shift()();
}
const ort = (x, y, s) => { const z = -(s - G.s), q = z * z, p = mal4(F.v, x + F.bieg[0] * q, y - F.bieg[1] * q, z); return p[3] < .4 ? null : [(p[0] / p[3] + 1) / 2 * F.b, (1 - p[1] / p[3]) / 2 * F.h, p[3]]; };
/* Loses: kleine weiche Flecken zur Kamera, alle in einem Zug. gx, gy halbe Breite und Höhe, w Drehung */
const ECKEN = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
function flocke(x, y, z, gx, f, gy = gx, w = 0) { if (F.lose.length > 13 * 6 * 700) return; const c = Math.cos(w), d = Math.sin(w); for (const [i, j] of ECKEN) F.lose.push(x + i * gx * c - j * gy * d, y + i * gx * d + j * gy * c, z, 0, 1, 0, 0, f[0], f[1], f[2], FLOCKE, i, j); }
function zeigLose() {
  if (!F.lose.length) return; const gl = D.gl; if (D.losegen !== D.gen) { D.losegen = D.gen; D.lose = gl.createBuffer(); D.losev = gl.createVertexArray(); gl.bindVertexArray(D.losev); gl.bindBuffer(gl.ARRAY_BUFFER, D.lose); ZEIGER(gl); }
  const u = nimmProg(0); gl.bindVertexArray(D.losev); gl.bindBuffer(gl.ARRAY_BUFFER, D.lose); gl.bufferData(gl.ARRAY_BUFFER, packe(F.lose), gl.DYNAMIC_DRAW); gl.uniformMatrix4fv(u.m, false, EINS); gl.uniform4fv(u.ti, OHNE); gl.uniform1f(u.al, 1); gl.uniform1i(u.ge, 0); gl.drawArrays(gl.TRIANGLES, 0, F.lose.length / 13); D.mal++; F.lose.length = 0;
}
/* Ein Tier mit bewegten Beinen: renn = Galopp, geh = Schritt */
function maltier(f, x, y, z, ry, {ph = 0, renn = false, rz = 0, rx = 0, g = 1, platt = g, tint = OHNE, geh = false, hals = 0, rute = 0} = {}) {
  const k = f.g || 1, hub = renn ? Math.abs(Math.sin(ph)) * .14 : 0, m = mat(x, y + hub * k * g, z, ry, (renn ? Math.sin(ph) * .1 : 0) + rx, rz, k * g, k * platt), a = renn ? .78 : geh ? .36 : 0, S = Math.sin, auf = p => Math.max(0, Math.cos(p)) * a;
  const v = p => [S(p) * a, -auf(p) * 1.35], h = p => [S(p) * a, auf(p) * .95], q = f.hops ? .25 : .6, b = f.zwei ? [[S(ph) * a * .8, 0], [-S(ph) * a * .8, 0], [0, 0], [0, 0]] : renn ? [v(ph), v(ph + q), h(ph + 3.0), h(ph + 3.0 + q)] : [v(ph), v(ph + Math.PI), h(ph + Math.PI), h(ph)];
  zeig(f.leib, m, tint, 1, gelenke(f, b, hals + (renn ? -S(ph) * .12 : 0), rute + (renn ? S(ph + 1) * .2 : 0))); return m;
}
/* Ein Jäger aus Einzelteilen, m steht an der Hüfte. arme: [heben, abspreizen, Ellbogen], beine: [Hüfte, Knie], je rechts und links */
const FERNGLAS = 1.45;
function malmann(m, {kopf = [0, 0, 0], arme, beine, tint = OHNE, gewehr = true}) {
  zeig(form('rumpf'), m, tint); zeig(form('kopf', weihnacht()), mul(m, mat(0, .6, kopf[2] || 0, kopf[0], kopf[1])), tint);
  [1, -1].forEach((s, i) => { const [a, sp, bi = FERNGLAS] = arme[i], [o, u] = beine[i]; zeig(form('arm', bi), mul(m, mat(s * .2, .47, 0, 0, a, s * sp)), tint); const q = mul(m, mat(s * .1, -.02, 0, 0, o)); zeig(form('schenkel'), q, tint); zeig(form('wade'), mul(q, mat(0, -.43, 0, 0, u)), tint); });
  if (gewehr) zeig(form('gewehr'), mul(m, mat(.1, .42, .36, 0, 1.25, .6)), tint);
}
const laufbild = (ph, a) => ({arme: [1, -1].map(s => [-Math.sin(ph) * s * .95 * a - .15, .1]), beine: [1, -1].map(s => [Math.sin(ph) * s * 1.0 * a + .12 * a, -(.25 + Math.max(0, -Math.cos(ph) * s) * 1.3) * a])});
function malheld() {
  const steht = G.art === 'start', fang = G.art === 'gefangen', ph = G.s * 1.9, tint = G.t < G.schutz && !fang ? [1, 1, 1, .32 + .28 * Math.sin(G.t * 22)] : G.brot > 0 ? [1, .8, .3, .28 + .12 * Math.sin(G.t * 12)] : OHNE, lenk = klemm(G.spur * SPUR - G.x, -1, 1), k = G.duck > 0, rolle = k ? 1 - G.duck / ROLLE : 0, a = steht ? 0 : klemm(G.v / 7, 0, 1);
  if (G.tausch) { /* Die Sau läuft vorne: ducken heißt flach machen */
    const um = steht ? .35 + Math.sin(G.t * .6) * .1 : 0; maltier(form('sau', 'bache'), G.x, G.y, 0, um - lenk * .35 + (fang ? G.t * 7 : 0), {ph: G.s * 2.2, renn: !steht && !G.luft && !fang, g: 1.05, platt: k ? .52 : 1.05, rx: G.luft ? klemm(G.vy * .05, -.4, .45) : 0, tint, hals: steht ? Math.sin(G.t * 1.4) * .12 : 0, rute: G.luft ? -1.2 : -.5}); return; }
  const hub = steht ? Math.sin(G.t * 2) * .012 : G.luft ? 0 : Math.abs(Math.sin(ph)) * .1 * a, m = k ? mul(mat(G.x, G.y + .5, 0, -lenk * .3, -rolle * KREIS, 0, .92), mat(0, -.28, 0)) : mat(G.x, G.y + .92 + hub, 0, -lenk * .35 + (fang ? G.t * 7 : 0), steht ? 0 : fang ? (G.ende - G.t) * 2.5 : -.13 * a, -lenk * .2), schuss = G.schuss > 0 && !k;
  let p = laufbild(ph, a), kopf = [steht ? Math.sin(G.t * .7) * .35 : 0, k ? -.7 : .1 * a, k ? -.08 : 0];
  if (steht) p = {arme: [[-.12 + Math.sin(G.t * 2) * .02, .12, .35], [-.12 + Math.sin(G.t * 2 + .4) * .02, .12, .35]], beine: [[.05, 0], [-.05, 0]]};
  if (G.luft) p = {arme: [[1.1, .5], [.5, .6]], beine: [[1.1, -1.2], [-.35, -.7]]}; if (k) p = {arme: [[.8, .1], [.8, .1]], beine: [[1.75, -2], [1.75, -2]]}; if (schuss) p.arme = [[.75, .1, 1.45], [1.15, -.35, .35]]; if (fang) p = {arme: [[2.6, .6, .35], [2.6, .6, .35]], beine: [[.7, -.5], [-.7, -.5]]};
  malmann(m, {...p, kopf, tint, gewehr: !schuss});
  if (schuss) { zeig(form('gewehr'), mul(m, mat(.1, .53, -.42, 0, .13 + Math.max(0, G.schuss - .22) * 1.5)), tint); if (G.schuss > .27) F.blitz = mul(m, mat(.1, .67, -1.2, 0, 0, G.t * 9, 1.1)); }
}
/* Wer hinten nachläuft: die Bache, beim Rollentausch der Jäger */
function malverfolger() {
  const st = G.art === 'start', x = st ? 1.5 : G.saux, z = st ? 3.1 : G.sau, hupf = G.t - G.hupf < .4 ? Math.sin((G.t - G.hupf) / .4 * Math.PI) * .35 : 0, um = klemm(G.x - G.saux, -1, 1) * -.3;
  if (G.tausch) { const ph = G.s * 1.9; malmann(mat(x, .92 + hupf + (st ? 0 : Math.abs(Math.sin(ph)) * .1), z, st ? .25 : um, st ? 0 : -.13), {...(st ? {arme: [[.5, .15], [-.1, .12, .35]], beine: [[.05, 0], [-.05, 0]]} : laufbild(ph, 1)), kopf: [0, 0]}); return; }
  maltier(form('sau', 'bache'), x, hupf, z, st ? .35 : um, {ph: st ? G.t * .1 : G.s * 2.2, renn: !st, g: 1.25, hals: st ? -.05 + Math.sin(G.t * 1.3) * .1 : 0, rute: st ? Math.sin(G.t * 3) * .15 : -.7}); if (!st && G.t % .1 < .02 && !sanft && !F.sch) funke(x, .1, G.s - z - .6, '#a8987e', .09, 1.5);
}
const DREH = w => { const c = Math.cos(w), s = Math.sin(w), a = (1 - c) / 3, b = Math.sqrt(1 / 3) * s; return [c + a, a + b, a - b, a - b, c + a, a + b, a + b, a - b, c + a]; };
const stueckbei = i => stueck(jahreszeit(monatbei(i * LANG + 12)), nrbei(i));
/* Alles, was auf und neben der Straße steht. Läuft je Bild zweimal: einmal für die Schatten, einmal fürs Auge. */
function malDinge(sch, dran) {
  const fl = (...a) => { if (!sch) F.fleck.push(a); }; F.sch = sch;
  for (const o of G.dinge) {
    const z = G.s - o.s; if (z < (sch ? -44 : -118) || z > 9 + (o.l || 0)) continue; const dreh = o.flieg && !o.flieg.lauf && !o.flieg.korb ? o.z * 6 : 0, schweb = .12 + Math.sin(G.t * 3 + o.s) * .06;
    switch (o.t) {
      case 'pilz': zeig(o.nr != null ? form('osterei', o.nr) : form(o.form), mat(o.x, o.y + schweb, z, G.t * 2.4 + o.s * .3, 0, 0, 1.4)); fl(o.x, o.y > 1.5 ? STOSS : 0, z, .34, .3); break;
      case 'fliegen': zeig(form('fliegen'), mat(o.x, 0, z, o.s, 0, 0, 1.5)); fl(o.x, 0, z, .45, .4); break;
      case 'patronen': case 'brot': zeig(form(o.t), mat(o.x, .35 + schweb, z, G.t * 2.2, 0, 0, 1.8)); fl(o.x, 0, z, .5, .4); break;
      case 'waldi': maltier(form('dackel'), o.x, 0, z, o.flieg ? (o.flieg.vx > 0 ? -1.2 : 1.2) : Math.PI + .5, {ph: G.t * 14, renn: !!o.flieg, g: 1.35, rute: Math.sin(G.t * 14) * .2, hals: -.1}); fl(o.x, 0, z, .45, .7); if (!o.flieg && !sch) F.ringe.push([o.x, .55, z, .95, [1, .85, .4, 1], G.t, 1]); break;
      case 'wild': {
        const f = o.f, tot = o.liegt != null, k = tot ? Math.min(1, o.liegt * 3.6) : 0, ry = o.wie === 'flieht' ? klemm((o.ziel ?? o.x) - o.x, -1, 1) * -.5 : -o.dir * Math.PI / 2 + (o.wie === 'weg' ? o.dir * .6 : o.wie === 'steht' ? o.dir * .25 : 0), aug = o.wie === 'steht' && !o.renn && !tot, r = ['rehbock', 'rehgeiss', 'hirsch'].includes(o.art) && o.renn ? -.9 : 0;
        maltier(f, o.x, tot ? Math.sin(k * Math.PI) * .5 + k * .12 * (f.g || 1) : gelaende(o.x, -(o.s % 24)), z, ry, {ph: o.ph, renn: o.renn && !tot, rz: k * 1.5, hals: aug ? .1 * Math.sin(G.t * .9 + o.s) : tot ? -.3 * k : 0, rute: r}); fl(o.x, 0, z, .55 * (f.weite || 1), o.wie === 'flieht' ? .9 * (f.weite || 1) : .4);
        if (o.art === 'bache') for (let i = 0; i < 3; i++) { const e = 1.5 + i * .75; maltier(form('frischling'), o.wie === 'flieht' ? o.x + (i - 1) * .4 : o.x - o.dir * e, 0, o.wie === 'flieht' ? z + e * .8 : z + (i % 2) * .4, ry, {ph: o.ph * 2 + i, renn: o.renn, g: 1.2}); }
        if (!sch && !tot && !G.tausch && G.art === 'lauf' && istfrei(o) && z < -3) F.ringe.push([o.x, (f.hoch || 1) * .72, z, (.62 + .42 * (f.weite || 1)) * (o === dran ? 1.12 + .07 * Math.sin(G.t * 11) : 1), o === dran ? [1, .38, .08, 1] : [1, 1, 1, 1], o === dran ? G.t * 2.5 : 0, o === dran ? 1 : .8]); break; }
      case 'sucher': zeig(form('sucher', o.frau, o.auf || !!o.flieg?.korb), mat(o.x, o.y + (o.flieg?.lauf ? Math.abs(Math.sin(G.t * 14)) * .15 : 0), z, o.dreh + Math.sin(o.z * 2) * .12, dreh)); fl(o.x, 0, z, .5, .4); break;
      case 'kuh': maltier(form('kuh'), o.x, o.y, z, -o.dir * Math.PI / 2, {ph: 0, rz: dreh, hals: -.15 + .1 * Math.sin(G.t * 1.1 + o.s), rute: .25 * Math.sin(G.t * 2)}); fl(o.x, 0, z, 1.1, .6); break;
      case 'krampus': zeig(form('krampus'), mat(o.x, o.y + Math.abs(Math.sin(o.z * 5)) * .1, z, Math.PI + Math.sin(o.z * 5) * .22, dreh, Math.sin(o.z * 5) * .06)); fl(o.x, 0, z, .5, .4); break;
      case 'traktor': zeig(form('traktor'), mat(o.x, o.y + Math.abs(Math.sin(o.z * 17)) * .02, z, 0, dreh)); fl(o.x, 0, z, 1.1, 2); break;
      case 'stamm': zeig(form('stamm', 1.8), mat(o.x, o.y, z, 0, dreh)); fl(o.x, 0, z + .1, 1.1, .6); break; case 'quer': zeig(form('stamm', 7), mat(0, o.y, z, 0, dreh)); fl(0, 0, z + .1, 3.8, .6); break;
      case 'ast': zeig(form('ast'), mat(0, o.y, z, 0, dreh)); break; case 'schranken': zeig(form('schranken'), mat(o.x, o.y, z, 0, dreh)); fl(o.x, 0, z, 1.1, .3); break;
      case 'stoss': zeig(form('stoss', o.l), mat(o.x, 0, z)); fl(o.x, 0, z - o.l / 2, 1.3, o.l * .56); break; case 'rampe': zeig(form('rampe'), mat(o.x, 0, z)); break;
    }
  }
  const unten = G.art === 'start' ? 0 : boden(); malheld(); fl(G.x, unten, 0, .5 * (1 - klemm((G.y - unten) / 5, 0, .5)), G.tausch ? .9 : .42);
  if (G.waldi > 0) { const x = G.x + (G.x > 1 ? -1 : 1); maltier(form('dackel'), x, unten, -1.3, 0, {ph: G.s * 3.4, renn: true, g: 1.2}); fl(x, unten, -1.3, .25, .55); }
  if (G.sau < 9.5 || G.kam < 1) { malverfolger(); fl(G.art === 'start' ? 1.5 : G.saux, 0, G.art === 'start' ? 3.1 : G.sau, .55, 1); }
  /* Gäste */
  const {sitz, hirsch: h} = G.gast, u = G.ufo, hoch = (x, s) => gelaende(x, -(s % 24));
  if (sitz && G.s - sitz.s < 9 && sitz.s - G.s < 75) { const s = Math.sign(sitz.x); malmann(mat(sitz.x, 4.12 + hoch(sitz.x, sitz.s), G.s - sitz.s, Math.PI - s * .52), {arme: [[2.75, .25 + .3 * Math.sin(G.t * 7), .35], [.75, .1]], beine: [[1.5, -1.5], [1.5, -1.5]], kopf: [0, -.15], gewehr: false}); }
  if (h && G.s - h.s < 9) { const t = h.weg ? G.t - h.weg : 0, s = Math.sign(h.x), x = h.x + s * 9 * t; if (t < 2.2) { const m = maltier(form('hirsch'), x, hoch(x, h.s), G.s - h.s, s * (Math.PI / 2 + .55 - Math.min(1, t * 3) * 2.6), {ph: t * 15, renn: t > 0, hals: t ? 0 : .06 * Math.sin(G.t * .8)}), k = mul(m, mat(0, 2.62 + .03 * Math.sin(G.t * 2), -.72)); if (!sch && !t) { zeig(form('kreuz'), mat(k[12], k[13], k[14])); F.glanz.push([k[12], k[13], k[14] + .05, 1.15 + .12 * Math.sin(G.t * 3), .8]); } } }
  if (u) { const z = G.s - u.s, t = u.weg ? G.t - u.weg : 0, y = u.y + hoch(u.x, u.s) + Math.sin(G.t * 1.6) * .25 + 14 * t * t, x = u.x + Math.sign(u.x) * 10 * t * t; if (t < 2.6) { zeig(form('ufo'), mat(x, y, z - 12 * t * t, G.t * .9, 0, Math.sin(G.t * 2.1) * .09 + t * .5)); if (!sch && !t) F.kegel = mat(x, y - .35, z); } maltier(form('kuh'), u.x, hoch(u.x, u.s) + (t ? Math.max(0, 4.6 - 6 * t * t) : 4.4 + Math.sin(G.t * 1.1) * .5), z, G.t * (t ? 0 : .5) + .8, {rz: t ? 0 : .25 * Math.sin(G.t), ph: G.t * 5, geh: !t || t < .9}); }
  if (G.lacher > 0) { const t = 2.6 - G.lacher, g = weich(0, .3, t) * weich(2.6, 2.25, t) * 1.5 + .01, x = G.x + (G.x > 1 ? -1.25 : 1.25), w = Math.sin(t * 26); maltier(form('dackel'), x, 0, -3.1, Math.PI - Math.sign(x - G.x) * .35, {g, rx: .85, rz: w * .07, hals: -.5 + w * .22, rute: Math.sin(t * 20) * .3}); fl(x, 0, -3.1, .4, .5); }
}
/* Um den Jahreswechsel steigen in der Nacht Raketen auf */
function feuerwerk() {
  for (let b = 0; b < 4; b++) { const t = (G.t + b * .83) / 3.1, k = Math.floor(t), p = t - k, r = wuerfel(k * 97 + b * 13 + 5), x = r() * 40 - 20 + G.x * .5, y = 15 + r() * 7, f = rgb(['#ffd76a', '#ff6a5a', '#8fd0ff', '#9dff9a', '#ffb0e8', '#ffffff'][r() * 6 | 0]), z = -46;
    if (p < .3) { flocke(x, 3 + (y - 3) * (p / .3), z, .1, [1, .85, .6], .5); continue; } if (F.knall !== k * 4 + b && p < .34) { F.knall = k * 4 + b; Ton.spiel('rakete'); }
    const q = (p - .3) / .7, R = 4.6 * (1 - (1 - q) ** 3); for (let i = 0; i < 54; i++) { const c = 1 - 2 * (i + .5) / 54, a = i * 2.4, e = Math.sqrt(1 - c * c) * R; if (q > .6 && r() < (q - .6) * 2) continue; flocke(x + Math.cos(a) * e, y + c * R - 3 * q * q, z + Math.sin(a) * e * .5, .17 * (1 - q * .7), f); } }
}
function zeichne() {
  const gl = D.gl; if (D.weg || gl.isContextLost()) return; const c = $('sl-bild'), asp = F.b / F.h, kam = G.kam * G.kam * (3 - 2 * G.kam), zeit = jahreszeit(G.monat), regen = G.s < MONATSLANG && G.nass === 'regen', nass = regen ? .8 * klemm((MONATSLANG - G.s) / 40, 0, 1) : 0; let L = lichtbei(uhr());
  if (nass) { const k = nass / .8, grau = lin('#a9b2b8', .62); L = {...L, li: L.li.map(v => v * (1 - .68 * k)), hi: L.hi.map(v => v * (1 + .1 * k)), sf: L.sf.map(v => v * (1 - .6 * k)), wk: [misch(L.wk[0], .12, k), 1], ne: [misch(L.ne[0], 10, k), misch(L.ne[1], .02, k)]}; for (const n of ['ob', 'un', 'ho']) L[n] = L[n].map((v, i) => misch(v, grau[i] * (n === 'ob' ? .75 : 1), k * .8)); }
  if (kam < 1) L = {...L, so: einheit(L.so.map((v, i) => misch([.55, .5, -.66][i], v, kam)))};
  /* Kamera: am Anfang von vorne, dann schwenkt sie hinter den Jäger */
  const wi = misch(2.72, 0, kam), ra = misch(asp < 1 ? 5.6 : 6.4, 7.5, kam), wa = G.wackel * Math.sin(G.t * 46) * .22, von = [misch(0, G.x * .74, kam) + Math.sin(wi) * ra + wa, misch(1.75, 4.3 + G.y * .5, kam), Math.cos(wi) * ra], nach = [misch(asp < 1 ? .15 : -1.6, G.x * .84, kam), misch(asp < 1 ? .35 : .9, 1.75 + G.y * .5, kam), misch(.4, -6, kam)];
  const v = F.v = linse(von, nach, asp < .7 ? misch(1.2, 1.1, kam) : asp < 1.2 ? 1.02 : .86, asp), bx = (.0009 * Math.sin(G.s / 83) + .0005 * Math.sin(G.s / 37)) * kam; F.bieg = [bx, .0017]; D.ze = G.t; D.mal = D.ecken = 0;
  const fa = G.rausch > 0 && !sanft ? DREH(Math.sin(Math.min(1, G.rausch, (4 - G.rausch) * 2) * Math.PI / 2) * (1.6 + Math.sin(G.t * 2.2) * 1.3)) : DREH(0), i0 = Math.floor(G.s / LANG), vorn = kam < .6, dran = G.art === 'lauf' ? ziel() : null;
  F.fleck = []; F.ringe = []; F.glanz = []; F.blitz = F.kegel = null;
  gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  malSchatten(L, G.s, [G.x * .5, 0, misch(8, -15, kam)], 23, () => { malDinge(true); for (let i = i0 - (vorn ? 2 : 1); i <= i0 + 1; i++) zeigStueck(stueckbei(i), G.s - i * LANG, true); });
  gl.viewport(0, 0, c.width, c.height); gl.clear(gl.DEPTH_BUFFER_BIT); malHimmel(v, L, horizont(v, bx, .0017, kam > .5 ? -1 : 1), 2 + G.s * .002 + bx * 900 + G.t * .006, LAND[zeit].h, fa);
  beginneBild(v, L, bx, .0017, fa); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); malDinge(false, dran); for (let k = 0; k < (vorn ? 7 : 6); k++) { const i = vorn ? i0 + 1 - k : i0 - 1 + k; zeigStueck(stueckbei(i), G.s - i * LANG, false, nass, k >= GUETE[F.stufe][2]); } gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  /* Durchsichtiges zuletzt: Schattenflecken, Scheine, Flocken, Ringe */
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
  for (const [x, y, z, a, b] of F.fleck) zeig(form('schatten'), mat(x, y + .03, z, 0, 0, 0, a * 1.3, 1, b * 1.3), OHNE, D.guete ? .42 : .7);
  if (F.kegel) zeig(form('kegel'), F.kegel, OHNE, .5); for (const [x, y, z, g, al] of F.glanz) zeig(form('schein'), mat(x, y, z, 0, 0, 0, g), OHNE, al); if (F.blitz) zeig(form('blitz'), F.blitz, [1, .9, .5, .5]);
  if (G.strahl) { const a = G.x + .1, e = G.strahl, l = e.r; zeig(form('strahl'), mat(a, G.y + 1.5, -1, Math.atan2(a - e.x, l), Math.atan2(e.y - G.y - 1.5, l), 0, 1, 1, l), [1, .93, .6, 1], .75); }
  const hell = klemm(.32 + (L.li[1] * .5 + L.hi[1]) * .75, 0, 1), tonf = f => f.map(x => x * hell);
  for (const p of G.teile) flocke(p.x, p.y, G.s - p.s, p.g * Math.min(1, p.t * 4), tonf(p.f));
  if (!sanft) { const art = regen ? 'regen' : G.nass === 'schnee' && G.s < MONATSLANG ? 'winter' : zeit, n = {winter: 110, herbst: 24, fruehling: 20, sommer: 12, regen: 120}[art], fall = {winter: 1.5, herbst: 1, fruehling: .7, sommer: .15, regen: 15}[art], weite = art === 'regen' ? 0 : .6;
    for (let i = 0; i < n; i++) { const r = k => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return x - Math.floor(x); }, y = ((r(1) * 8 - G.t * fall * (.7 + r(4) * .6)) % 8 + 8) % 8, z = ((r(2) * 26 + G.s * .8) % 26) - 24 + (vorn ? 16 : 0), x = (r(3) - .5) * 15 + G.x * .7 + Math.sin(G.t * 1.3 + i) * weite;
      if (art === 'regen') flocke(x, y, z, .008, tonf([.8, .86, .92]), .3); else if (art === 'winter') flocke(x, y, z, .02 + r(5) * .03, tonf([1, 1, 1])); else if (art === 'sommer') flocke(x, y, z, .016, tonf([.95, .93, .8])); else flocke(x, y, z, .035 + r(5) * .025, tonf(rgb(art === 'herbst' ? ['#b8741f', '#94461c', '#c79a2e'][i % 3] : ['#e9d6de', '#e8e6df'][i % 2])), .018 + .03 * Math.abs(Math.sin(G.t * 3 + i)), G.t * 1.5 + i); } }
  if (neujahr() && L.st > .3) feuerwerk();
  zeigLose();
  gl.disable(gl.DEPTH_TEST); for (const [x, y, z, g, f, w, al] of F.ringe) zeig(form('ring'), mat(x, y, z, 0, 0, w, g), f, al); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
}
function zeichneFlug(dt) { for (const f of G.flug) { f.t += dt; const p = f.t < f.dauer && ort(f.o ? f.o.x : f.x, f.y + (f.steigt ? f.t * 1.5 : 0), f.o ? f.o.s : f.s); if (!p) { f.e.remove(); f.weg = true; continue; } const b = f.b ??= f.e.offsetWidth; f.e.style.transform = `translate(${klemm(p[0] - b / 2, 6, F.b - b - 6).toFixed(1)}px,${klemm(p[1] - 30, 150, F.h - 60).toFixed(1)}px)`; f.e.style.opacity = klemm((f.dauer - f.t) * 4, 0, 1); } G.flug = G.flug.filter(f => !f.weg); }
function laufe() { cancelAnimationFrame(bildlauf); F.n = -30; F.zeit = 0; zuletzt = performance.now(); bildlauf = requestAnimationFrame(takt); }
function takt(jetzt) {
  bildlauf = 0; if (!G || G.pause || wurzel.hidden) return; let dt = Math.max(0, (jetzt - zuletzt) / 1000); zuletzt = jetzt;
  if (++F.n > 0) F.zeit += Math.min(dt, .05); if (F.n === 90) { stufe(F.zeit / 90); F.n = F.zeit = 0; }
  dt = Math.min(.05, dt); rechne(dt); if (!G || G.pause || G.art === 'fertig') return;
  sorge(G.art === 'start' ? 9 : 3); zeichne(); zeichneFlug(dt); bildlauf = requestAnimationFrame(takt);
}

/* ---------- Start, Pause, Ende ---------- */
function zurStartseite() {
  neuerStand(); Ton.musik(false); Ton.achtel = .2; for (const n of ['sl-hud', 'sl-ende', 'sl-halt']) $(n).hidden = true; $('sl-start').hidden = false; $('sl-flug').replaceChildren();
  const r = Object.entries(O.best()).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]); $('sl-best').innerHTML = ''; $('sl-best').append(Object.assign(document.createElement('b'), {textContent: r.length ? 'Bestleistung: ' + r.map(([w, v]) => `${O.namen[w]} ${zahl(v)}`).join(', ') : 'Du hast eine Bache verärgert. Jetzt hilft nur noch laufen.'}));
  maleEier(); titel(); messe(); laufe();
}
const titel = () => { $('sl-titel').firstChild.innerHTML = G.tausch ? 'Jäger im<br>Gnack' : 'Sau im<br>Gnack'; $('sl-tipptext').textContent = G.tausch ? 'Tippen: grunzen' : 'Tippen: schießen'; $('sl-regel').hidden = $('sl-best').hidden = G.tausch; $('sl-saurede').hidden = !G.tausch; };
/* Dreimal auf die Bache tippen tauscht die Rollen */
function kitzel(ev) {
  if (!G || G.art !== 'start' || ev.target.closest('.sl-karte, button')) return; const p = ort(1.5, .7, G.s - 3.1); if (!p || Math.hypot(ev.clientX - p[0], ev.clientY - p[1]) > Math.max(74, F.b * .17)) return;
  Ton.start(); G.hupf = G.t; if (++G.tipper < 3) { Ton.spiel(G.tausch ? 'wau' : 'grunz'); return; } G.tipper = 0; G.tausch = !G.tausch; titel(); if (G.tausch) { ei('tausch', '', ''); maleEier(); } Ton.spiel('ei');
}
function halte() { if (!laeuft()) return; G.pause = true; cancelAnimationFrame(bildlauf); Ton.musik(false); Ton.ruhe(); $('sl-halt').hidden = false; $('sl-rast').textContent = G.tausch ? 'Der Jäger verschnauft auch.' : 'Die Bache verschnauft auch.'; $('sl-weiter').focus({preventScroll: true}); }
function weiter() { if (!G?.pause) return; G.pause = false; $('sl-halt').hidden = true; Ton.start(); Ton.musik(true); messe(); laufe(); }
function zeigEnde() {
  const g = G, punkte = Math.max(0, Math.round(g.punkte)), rekord = O.fertig(punkte) && punkte > 0; g.art = 'fertig'; cancelAnimationFrame(bildlauf); $('sl-hud').hidden = true; $('sl-flug').replaceChildren(); g.flug = [];
  $('sl-grund').textContent = g.grund; $('sl-summe').textContent = zahl(g.punkte);
  const andere = Object.entries(O.best()).filter(([w, v]) => w !== O.ich && v > 0).map(([w, v]) => [O.namen[w], v]).sort((a, b) => b[1] - a[1])[0];
  $('sl-rang').innerHTML = ''; $('sl-rang').append(Object.assign(document.createElement('b'), {textContent: RAENGE.find(r => g.punkte >= r[0])[1] + (rekord ? '. Neue Bestleistung!' : '.')}), ' ' + (andere ? punkte > andere[1] ? `Damit bist du vor ${andere[0]} (${zahl(andere[1])}).` : `${andere[0]} liegt mit ${zahl(andere[1])} vorne.` : rekord ? '' : `Deine Bestleistung: ${zahl(O.best()[O.ich] || 0)}`));
  $('sl-bilanz').textContent = `${zahl(g.s)} Meter, ${zahl(g.pilze)} Schwammerl, bis ${MONATE[g.monat - 1]} gekommen`;
  const neue = g.eier.filter(n => g.vorher && !g.vorher.includes(n)); $('sl-funde').hidden = !neue.length; $('sl-funde').textContent = (neue.length > 1 ? 'Neue Ostereier: ' : 'Neues Osterei: ') + neue.map(n => EIER[n]).join(', ');
  const m = new Map(); for (const [a, n] of g.strecke) { const e = m.get(a) || [0, 0]; m.set(a, [e[0] + 1, e[1] + n]); }
  $('sl-ende').querySelector('.sl-strecke').replaceChildren(...[...m].sort((a, b) => b[1][1] - a[1][1]).map(([a, [z, n]]) => { const l = document.createElement('li'), t = document.createElement('span'); t.textContent = (z > 1 ? z + ' × ' : '') + WILD[a].n; t.append(Object.assign(document.createElement('small'), {textContent: n ? (n > 0 ? '+' : '') + zahl(n) : 'Jagdkarte weg', className: n > 0 ? '' : 'weg'})); l.append(bild(a, 46, 34), t); return l; }));
  $('sl-ende').hidden = false; $('sl-ende').querySelector('.sl-karte').scrollTop = 0; if (rekord) Ton.spiel('horn'); $('sl-nochmal').focus({preventScroll: true});
}
function schliesse() { cancelAnimationFrame(bildlauf); G = null; Ton.musik(false); Ton.ruhe(); wurzel.hidden = true; O.zu(); }

/* ---------- Bedienung ---------- */
function baue() {
  document.head.append(Object.assign(document.createElement('style'), {textContent: STIL}));
  wurzel = Object.assign(document.createElement('div'), {id: 'spiel', innerHTML: HTML, hidden: true}); wurzel.setAttribute('role', 'dialog'); wurzel.setAttribute('aria-label', 'Sau im Gnack'); document.body.append(wurzel);
  /* Wischen zählt sofort beim Ziehen, nicht erst beim Loslassen; ein kurzer Tipp ist ein Schuss */
  const c = $('sl-bild'); let f = null;
  c.addEventListener('pointerdown', ev => { if (f) return; f = {id: ev.pointerId, x: ev.clientX, y: ev.clientY, t: performance.now(), war: false}; try { c.setPointerCapture(ev.pointerId); } catch {} });
  c.addEventListener('pointermove', ev => { if (!f || ev.pointerId !== f.id) return; const dx = ev.clientX - f.x, dy = ev.clientY - f.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < (f.war ? 44 : 22)) return; if (Math.abs(dx) > Math.abs(dy)) wechsle(Math.sign(dx)); else dy < 0 ? springe() : ducke(); f.war = true; f.x = ev.clientX; f.y = ev.clientY; });
  c.addEventListener('pointerup', ev => { if (!f || ev.pointerId !== f.id) return; if (!f.war && performance.now() - f.t < 350) schiess(); f = null; }); c.addEventListener('pointercancel', () => { f = null; });
  c.addEventListener('touchstart', ev => ev.preventDefault(), {passive: false}); wurzel.addEventListener('gesturestart', ev => ev.preventDefault()); wurzel.addEventListener('contextmenu', ev => ev.preventDefault());
  addEventListener('keydown', ev => {
    if (!wurzel || wurzel.hidden) return;
    if (ev.key === 'Escape') { ev.preventDefault(); laeuft() ? halte() : !G?.pause && G?.art !== 'lauf' && schliesse(); return; }
    if (!laeuft() || ev.metaKey || ev.ctrlKey) return; const k = {ArrowLeft: () => wechsle(-1), ArrowRight: () => wechsle(1), ArrowUp: springe, ArrowDown: ducke, ' ': schiess, p: halte}[ev.key]; if (k) { ev.preventDefault(); if (!ev.repeat) k(); }
  });
  $('sl-start').addEventListener('pointerdown', kitzel);
  const tonknopf = () => { $('sl-ton').innerHTML = TONBILD(Ton.an); $('sl-ton').setAttribute('aria-label', Ton.an ? 'Ton ausschalten' : 'Ton einschalten'); }; baue.ton = tonknopf;
  $('sl-ton').onclick = () => { Ton.an = !Ton.an; O.merkeTon(Ton.an); if (Ton.an) { Ton.start(); Ton.musik(laeuft()); } else { Ton.musik(false); Ton.ruhe(); } tonknopf(); };
  $('sl-los').onclick = beginne; $('sl-nochmal').onclick = () => { const t = G?.tausch; neuerStand(); G.tausch = !!t; if (t) G.eier.push('tausch'); G.kam = .999; beginne(); }; $('sl-heim').onclick = $('sl-zu').onclick = schliesse;
  $('sl-pause').onclick = halte; $('sl-weiter').onclick = weiter; $('sl-abbruch').onclick = () => { G.pause = false; $('sl-halt').hidden = true; G.grund = 'Lauf beendet'; zeigEnde(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) halte(); else if (G && !G.pause && !wurzel.hidden && G.art !== 'fertig') laufe(); }); addEventListener('pagehide', halte);
  addEventListener('resize', () => { if (wurzel.hidden || !G) return; messe(); zeichne(); });
  return glAuf(c);
}
window.JagdSpiel = {
  /* o: heute, frei(gruppe, name, datum), nass, ich, namen, best(), fertig(punkte) → neue Bestleistung?, ton, merkeTon(an), eier() → gefundene, merkeEi(name), zu() */
  oeffne(o) { O = o; if (!wurzel && !baue()) { wurzel.remove(); wurzel = null; o.zu(); o.geht(); return; } Ton.an = o.ton !== false; baue.ton(); wurzel.hidden = false; zurStartseite(); },
  get offen() { return !!wurzel && !wurzel.hidden; },
  get stand() { return G; },
};
}

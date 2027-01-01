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
   x rechts, y hoch, gelaufen wird nach -z. Jede Ecke hat Ort, Richtung und Farbe (9 Zahlen). */
const farben = new Map();
const rgb = f => { if (typeof f !== 'string') return f; let c = farben.get(f); if (!c) farben.set(f, c = [1, 3, 5].map(i => parseInt(f.slice(i, i + 2), 16) / 255)); return c; };
const ton = (f, k) => rgb(f).map(x => Math.min(1, x * k));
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

class Netz {
  constructor(tu) { this.d = []; this.m = null; tu?.(this); }
  rein(x, y, z, tu, ry = 0, rx = 0, rz = 0, g = 1) { const alt = this.m, m = mat(x, y, z, ry, rx, rz, g); this.m = alt ? mul(alt, m) : m; tu(this); this.m = alt; return this; }
  ecke(p, n, f) { if (this.m) { p = mal4(this.m, ...p); n = einheit(mal4(this.m, ...n, 0)); } this.d.push(p[0], p[1], p[2], n[0], n[1], n[2], f[0], f[1], f[2]); }
  drei(a, b, c, f, na, nb, nc) { f = rgb(f); if (!na) na = nb = nc = einheit(kreuz(minus(b, a), minus(c, a))); this.ecke(a, na, f); this.ecke(b, nb, f); this.ecke(c, nc, f); return this; }
  vier(a, b, c, d, f, n) { const k = n || einheit(kreuz(minus(b, a), minus(c, a))); this.drei(a, b, c, f, k, k, k); return this.drei(a, c, d, f, k, k, k); }
  /* Farbe darf von der Richtung abhängen: f(nx, ny, nz) */
  kugel(x, y, z, rx, ry, rz, f, {s = 9, r = 6, flach = false} = {}) {
    const p = (i, j) => { const a = Math.PI * i / r, b = KREIS * (j + (flach ? i % 2 * .5 : 0)) / s; return [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)]; };
    const g = ([a, b, c]) => [x + a * rx, y + b * ry, z + c * rz], n = ([a, b, c]) => einheit([a / rx, b / ry, c / rz]);
    for (let i = 0; i < r; i++) for (let j = 0; j < s; j++) for (const q of [i ? [p(i, j), p(i, j + 1), p(i + 1, j)] : null, i < r - 1 ? [p(i, j + 1), p(i + 1, j + 1), p(i + 1, j)] : null]) if (q) {
      const m = [0, 1, 2].map(k => (q[0][k] + q[1][k] + q[2][k]) / 3), c = typeof f === 'function' ? f(...m) : f, l = flach ? n(m) : null;
      this.drei(g(q[0]), g(q[1]), g(q[2]), c, l || n(q[0]), l || n(q[1]), l || n(q[2]));
    }
    return this;
  }
  rohr(x0, y0, z0, x1, y1, z1, r0, r1, f, {s = 7, flach = false, deckel = f, dreh = 0} = {}) {
    const a = [x0, y0, z0], b = [x1, y1, z1], w = einheit(minus(b, a)), u = einheit(kreuz(w, Math.abs(w[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), v = kreuz(w, u);
    const o = j => { const q = KREIS * (j + dreh) / s; return [0, 1, 2].map(k => u[k] * Math.cos(q) + v[k] * Math.sin(q)); }, p = (c, r, n) => [0, 1, 2].map(k => c[k] + n[k] * r);
    for (let j = 0; j < s; j++) {
      const n = o(j), m = o(j + 1), l = flach ? o(j + .5) : null, A = p(a, r0, n), B = p(a, r0, m), C = p(b, r1, m), D = p(b, r1, n);
      if (r0) this.drei(A, B, C, f, l || n, l || m, l || m); if (r1) this.drei(A, C, D, f, l || n, l || m, l || n); else if (!r0) continue;
      if (deckel) { const e = w.map(k => -k); if (r0) this.drei(a, A, B, deckel, e, e, e); if (r1) this.drei(b, D, C, deckel, w, w, w); }
    }
    return this;
  }
  kasten(x, y, z, b, h, t, f, oben = f) {
    const [X, Y, Z] = [b / 2, h / 2, t / 2], e = (i, j, k) => [x + i * X, y + j * Y, z + k * Z];
    this.vier(e(-1, 1, 1), e(1, 1, 1), e(1, 1, -1), e(-1, 1, -1), oben, [0, 1, 0]).vier(e(-1, -1, 1), e(1, -1, 1), e(1, -1, -1), e(-1, -1, -1), f, [0, -1, 0]);
    this.vier(e(-1, -1, 1), e(1, -1, 1), e(1, 1, 1), e(-1, 1, 1), f, [0, 0, 1]).vier(e(-1, -1, -1), e(1, -1, -1), e(1, 1, -1), e(-1, 1, -1), f, [0, 0, -1]);
    return this.vier(e(1, -1, 1), e(1, -1, -1), e(1, 1, -1), e(1, 1, 1), f, [1, 0, 0]).vier(e(-1, -1, 1), e(-1, -1, -1), e(-1, 1, -1), e(-1, 1, 1), f, [-1, 0, 0]);
  }
}

const VERTEX = `attribute vec3 p,n,c;uniform mat4 m,v;uniform vec2 b,w;uniform vec3 li,sc,so;uniform vec4 t;varying vec3 f;varying float d;
void main(){vec4 q=m*vec4(p,1.);float z=q.z*q.z;q.x+=b.x*z;q.y-=b.y*z;gl_Position=v*q;float h=dot(normalize((m*vec4(n,0.)).xyz),so)*.5+.5;f=mix(c*mix(sc,li,h),t.rgb,t.a);d=clamp((abs(q.z)-w.x)/(w.y-w.x),0.,1.);}`;
const FRAGMENT = `precision mediump float;uniform vec3 ho;uniform float al;uniform mat3 fa;varying vec3 f;varying float d;void main(){gl_FragColor=vec4(fa*mix(f,ho,d*d),al);}`;
const HVERTEX = `attribute vec2 p;varying vec2 u;void main(){u=p;gl_Position=vec4(p,1.,1.);}`;
const HFRAGMENT = `precision highp float;varying vec2 u;uniform vec3 ob,un,ho,h1,h2,sf;uniform vec4 k;uniform vec2 so;uniform mat3 fa;
float z(vec2 q){return fract(sin(dot(floor(q),vec2(12.9898,78.233)))*43758.5453);}
void main(){float y=u.y-k.x,x=u.x*k.y;vec3 f=mix(un,ob,clamp(y*.8,0.,1.));float e=distance(vec2(x,u.y),so);f=mix(f,sf,smoothstep(.17,.155,e)*.95+smoothstep(.75,.1,e)*.28);
vec2 q=vec2(x,u.y)*26.;f+=k.w*step(.965,z(q))*smoothstep(.32,.05,distance(fract(q),vec2(.5)))*step(.2,y);
float w=smoothstep(.10,.0,abs(u.y-.62-.05*sin(x*3.+k.z*.6))-.015*sin(x*9.))*smoothstep(.35,.75,sin(x*2.3+k.z+1.)*.5+.5);f=mix(f,sf,w*.45);
float a=.13+.06*sin(x*3.6+k.z)+.035*sin(x*8.+k.z*1.3+1.),c=.06+.035*sin(x*6.+k.z*1.9+2.)+.02*sin(x*14.+k.z*2.);
f=mix(f,h1,step(y,a));f=mix(f,h2,step(y,c));f=mix(f,ho,smoothstep(.06,-.03,y));gl_FragColor=vec4(fa*f,1.);}`;
/* gl, zwei Programme und die Puffer; nach einem Kontextverlust (iPhone im Hintergrund) wird alles neu aufgebaut */
const D = {gl: null, gen: 0, haupt: null, himmel: null, jetzt: null, mal: 0};
const EINS = mat(0, 0, 0);
function glAuf(canvas) {
  const gl = canvas.getContext('webgl', {alpha: false, antialias: true, powerPreference: 'high-performance'}); if (!gl) return false;
  D.gl = gl;
  const neu = () => {
    D.gen++; D.jetzt = null;
    const prog = (v, f) => { const p = gl.createProgram(); for (const [a, t] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(a); gl.shaderSource(s, t); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); } ['p', 'n', 'c'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); const u = {}; for (let i = 0, z = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < z; i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return {p, u}; };
    D.haupt = prog(VERTEX, FRAGMENT); D.himmel = prog(HVERTEX, HFRAGMENT); D.ecken = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, D.ecken); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); D.lose = gl.createBuffer();
  };
  canvas.addEventListener('webglcontextlost', ev => { ev.preventDefault(); D.weg = true; }); canvas.addEventListener('webglcontextrestored', () => { D.weg = false; neu(); });
  neu(); return true;
}
function binde(n) {
  const gl = D.gl; if (D.jetzt === n) return;
  if (n.gen !== D.gen) { n.f ??= new Float32Array(n.d); n.d = null; n.zahl = n.f.length / 9; n.gen = D.gen; n.b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, n.b); gl.bufferData(gl.ARRAY_BUFFER, n.f, gl.STATIC_DRAW); } else gl.bindBuffer(gl.ARRAY_BUFFER, n.b);
  for (let i = 0; i < 3; i++) gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); D.jetzt = n;
}
const OHNE = [0, 0, 0, 0];
function zeig(n, m, tint = OHNE, al = 1) { const gl = D.gl, u = D.haupt.u; binde(n); gl.uniformMatrix4fv(u.m, false, m); gl.uniform4fv(u.t, tint); gl.uniform1f(u.al, al); gl.drawArrays(gl.TRIANGLES, 0, n.zahl); D.mal++; }
function linse(von, nach, weit, asp, kipp = 0) {
  const z = einheit(minus(von, nach)), x0 = einheit(kreuz([Math.sin(kipp), Math.cos(kipp), 0], z)), y = kreuz(z, x0), f = 1 / Math.tan(weit / 2), n = .3, w = 190, d = (a, b) => -(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]);
  return mul([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (w + n) / (n - w), -1, 0, 0, 2 * w * n / (n - w), 0], [x0[0], y[0], z[0], 0, x0[1], y[1], z[1], 0, x0[2], y[2], z[2], 0, d(x0, von), d(y, von), d(z, von), 1]);
}
/* ---------- Figuren ---------- in Metern, Blick nach -z, Füße bei y = 0 */
const HAUT = '#e8b48c', FORMEN = new Map();
const form = (name, ...mit) => { const k = [name, ...mit].join(); let f = FORMEN.get(k); if (!f) FORMEN.set(k, f = FORM[name](...mit)); return f; };
/* Bein mit der Hüfte am Ursprung */
const bein = (l, r, f, huf, hinten = 0) => new Netz(n => { const k = -l * .48; n.kugel(0, -l * .1, 0, r * 1.15, l * .2, r * 1.5, f, {s: 7, r: 4}).rohr(0, -l * .1, 0, 0, k, hinten * l * .14, r, r * .62, f).rohr(0, k, hinten * l * .14, 0, -l * .9, 0, r * .6, r * .48, f).rohr(0, -l * .9, 0, 0, -l, -r * .5, r * .62, r * .8, huf); });
const augen = (n, b, y, z, r, f = '#15100c') => { for (const s of [-1, 1]) n.kugel(s * b, y, z, r, r, r, f, {s: 6, r: 4}).kugel(s * (b + r * .5), y + r * .4, z - r * .5, r * .34, r * .34, r * .34, '#ffffff', {s: 4, r: 3}); };
const ohren = (n, b, y, z, l, br, f, innen, zur = .5, hoch = .8) => { for (const s of [-1, 1]) { const sp = [s * (b + l * zur), y + l * hoch, z + l * .15]; n.rohr(s * b, y, z, ...sp.map((v, i) => [s * b, y, z][i] + (v - [s * b, y, z][i]) * .55), br * .6, br, f, {s: 6}).rohr(...sp.map((v, i) => [s * b, y, z][i] + (v - [s * b, y, z][i]) * .55), ...sp, br, .004, f, {s: 6}); if (innen) n.kugel(s * b + (sp[0] - s * b) * .55, y + (sp[1] - y) * .55, z - br * .55, br * .5, l * .3, br * .5, innen, {s: 5, r: 4}); } };
const stange = (n, f, r, ...p) => { for (let i = 1; i < p.length; i++) n.rohr(...p[i - 1], ...p[i], r * (1 - (i - 1) / p.length * .6), r * (1 - i / p.length * .75), f, {s: 5}); };
/* Vierbeiner: leib mit allem dran, vorn/hinten ein Bein, Hüften [x, y, z] */
const vier = (v, h, leib, vorn, hinten, mehr = {}) => ({v, h, leib: new Netz(leib), vorn, hinten, ...mehr});
const FORM = {
  reh: (bock, sommerlich) => { const f = sommerlich ? '#b8612d' : '#8b7461', k = ton(f, .82), fell = (x, y, z) => z > .72 && y > -.5 ? '#fbf3e2' : y < -.62 ? '#e5c9a4' : f;
    return vier([.11, .7, -.3], [.12, .74, .32], n => { n.kugel(0, .87, .05, .2, .22, .44, fell, {s: 10, r: 8}).kugel(0, .88, -.26, .19, .22, .24, f).kugel(0, .9, .32, .2, .22, .22, fell, {s: 10, r: 8}).rohr(0, .95, -.34, 0, 1.36, -.52, .15, .085, f).kugel(0, 1.42, -.56, .1, .11, .14, f).rohr(0, 1.41, -.62, 0, 1.36, -.82, .078, .045, k).kugel(0, 1.37, -.83, .047, .042, .04, '#1d1512').kugel(0, 1.33, -.78, .04, .03, .05, '#f3e6d2', {s: 6, r: 4}); augen(n, .083, 1.45, -.63, .024); ohren(n, .07, 1.49, -.5, .2, .05, f, '#f0d9bd', .6, .75);
      if (bock) for (const s of [-1, 1]) { stange(n, '#5a4027', .024, [s * .045, 1.5, -.56], [s * .09, 1.66, -.58], [s * .1, 1.84, -.52]); stange(n, '#7a5a3a', .016, [s * .09, 1.66, -.58], [s * .11, 1.76, -.69]); stange(n, '#7a5a3a', .016, [s * .095, 1.74, -.56], [s * .13, 1.82, -.44]); } }, bein(.7, .05, k, '#1d1512'), bein(.74, .06, k, '#1d1512', 1), {hoch: 1, weite: 1}); },
  hirsch: () => { const f = '#8a4f2b', k = ton(f, .75), g = '#c9a271', fell = (x, y, z) => z > .78 && y > -.4 ? '#e7c58d' : f;
    return vier([.16, .96, -.42], [.17, 1, .46], n => { n.kugel(0, 1.2, .05, .28, .31, .62, fell, {s: 10, r: 8}).kugel(0, 1.22, -.38, .28, .33, .34, f).kugel(0, 1.24, .46, .28, .3, .3, fell, {s: 10, r: 8}).rohr(0, 1.26, -.5, 0, 1.72, -.76, .25, .15, '#5f3620').kugel(0, 1.42, -.68, .2, .3, .16, '#4f2c1a').kugel(0, 1.82, -.82, .14, .15, .2, f).rohr(0, 1.8, -.9, 0, 1.72, -1.2, .11, .065, k).kugel(0, 1.73, -1.21, .068, .06, .055, '#1d1512'); augen(n, .115, 1.87, -.92, .03); ohren(n, .1, 1.9, -.74, .24, .06, f, g, .85, .45);
      for (const s of [-1, 1]) { stange(n, '#5e4228', .045, [s * .06, 1.93, -.8], [s * .28, 2.18, -.72], [s * .46, 2.5, -.68], [s * .42, 2.86, -.74]); for (const [a, b] of [[[s * .1, 1.98, -.79], [s * .14, 2.1, -1.1]], [[s * .24, 2.13, -.74], [s * .3, 2.26, -1.02]], [[s * .43, 2.45, -.69], [s * .62, 2.66, -.84]], [[s * .45, 2.62, -.7], [s * .6, 2.92, -.62]], [[s * .44, 2.72, -.72], [s * .28, 2.98, -.68]]]) stange(n, '#d9c39c', .03, a, b); } }, bein(.96, .07, k, '#1d1512'), bein(1, .085, k, '#1d1512', 1), {hoch: 1.35, weite: 1.3}); },
  sau: (art) => { const [f, g, k] = {keiler: ['#3d3430', 1.05, '#241e1c'], bache: ['#57473d', 1, '#2f2622'], ueberlaeufer: ['#8a5f3f', .74, '#4d3526']}[art], s = new Netz(n => { n.kugel(0, .7, .1, .33, .36, .6, f, {s: 11, r: 8}).kugel(0, .76, -.3, .35, .41, .38, f).kugel(0, .68, .46, .29, .31, .26, f).kugel(0, .68, -.62, .24, .27, .3, f).rohr(0, .66, -.74, 0, .5, -1.14, .2, .1, f).rohr(0, .5, -1.13, 0, .49, -1.17, .105, .105, '#b98a7a', {s: 9}); augen(n, .155, .78, -.84, .03); ohren(n, .14, .9, -.66, .2, .075, k, '#7d5f50', .5, .9);
        for (let i = 0; i < 9; i++) { const z = -.68 + i * .13, y = 1.05 + .1 * Math.sin((i + 1) / 10 * Math.PI) - Math.max(0, i - 4) * .025; n.rohr(0, y - .1, z, 0, y + .07, z + .1, .055, .004, k, {s: 4}); }
        for (const q of [-1, 1]) { n.kugel(q * .05, .5, -1.18, .022, .03, .015, '#4a2c25', {s: 5, r: 3}); if (art === 'keiler') stange(n, '#fff8e6', .03, [q * .09, .48, -1.05], [q * .16, .56, -1.1], [q * .16, .66, -1.07]); if (art === 'bache') n.rohr(q * .2, .88, -.84, q * .08, .83, -.93, .022, .018, k, {s: 4}); }
        stange(n, k, .022, [0, .78, .7], [0, .66, .82], [.03, .48, .84]); });
    return {v: [.17, .5, -.34], h: [.16, .5, .42], leib: s, vorn: bein(.5, .085, k, '#15100e'), hinten: bein(.5, .09, k, '#15100e', .8), g, hoch: .75 * g, weite: 1.1 * g}; },
  frischling: () => vier([.07, .22, -.12], [.07, .22, .16], n => { const f = (x, y, z) => Math.abs(y) < .75 && Math.sin(Math.atan2(y, Math.abs(x)) * 7) > .2 ? '#e9c98f' : '#8c5a34'; n.kugel(0, .31, .03, .14, .15, .27, f, {s: 14, r: 7}).kugel(0, .32, -.22, .105, .11, .13, '#8c5a34').rohr(0, .3, -.3, 0, .26, -.43, .07, .045, '#9c6a42').kugel(0, .26, -.435, .046, .04, .015, '#d29a88'); augen(n, .075, .35, -.3, .017); ohren(n, .06, .39, -.2, .08, .035, '#6d4427', null); }, bein(.22, .035, '#6d4427', '#1d1512'), bein(.22, .038, '#6d4427', '#1d1512', .6), {hoch: .4, weite: .4}),
  fuchs: (art = 'fuchs') => { const [f, k, spitze, b] = {fuchs: ['#e2702a', '#2b1c16', '#fff6e6', '#fff6e6'], schakal: ['#c69a5a', '#8d6a3c', '#3a2c20', '#efdcb4'], wolf: ['#8b8c8f', '#5e5f63', '#4a4b50', '#dcdad4']}[art], fell = (x, y, z) => y < -.6 ? b : art !== 'fuchs' && y > .55 ? ton(f, .72) : f;
    return vier([.09, .44, -.24], [.095, .46, .26], n => { n.kugel(0, .56, .02, .145, .16, .38, fell, {s: 10, r: 7}).kugel(0, .57, -.24, .15, .175, .19, fell).kugel(0, .57, .26, .145, .16, .17, f).rohr(0, .6, -.3, 0, .76, -.46, .125, .1, f).kugel(0, .8, -.52, .13, .115, .13, (x, y, z) => y < -.35 && z < .3 ? b : f, {s: 10, r: 7}).rohr(0, .775, -.6, 0, .74, -.8, .072, .026, f).kugel(0, .745, -.81, .03, .027, .025, '#15100c').rohr(0, .745, -.58, 0, .72, -.78, .068, .02, b); augen(n, .075, .83, -.62, .021); ohren(n, .075, .87, -.47, .19, .058, art === 'fuchs' ? k : f, b, .22, .95);
      n.rohr(0, .6, .38, 0, .54, .6, .05, .115, f).rohr(0, .54, .6, 0, .5, .86, .115, .1, art === 'schakal' ? ton(f, .8) : f).rohr(0, .5, .86, 0, .5, 1.06, .1, .01, spitze); }, bein(.44, .042, k, k), bein(.46, .048, k, k, .9), {g: art === 'wolf' ? 1.5 : art === 'schakal' ? 1.15 : 1.1, hoch: art === 'wolf' ? .95 : .7, weite: art === 'wolf' ? 1.2 : .8}); },
  dachs: () => { const f = (x, y) => y < -.4 ? '#2a2624' : '#9b9a98'; return vier([.13, .22, -.24], [.13, .22, .26], n => { n.kugel(0, .36, .05, .235, .21, .42, f, {s: 11, r: 8}).kugel(0, .36, -.38, .15, .14, .18, x => Math.abs(x) < .3 ? '#fffaf0' : Math.abs(x) < .78 ? '#1d1a19' : '#fffaf0', {s: 16, r: 7}).rohr(0, .35, -.48, 0, .31, -.68, .09, .038, '#fffaf0').kugel(0, .315, -.69, .038, .034, .03, '#15100c'); augen(n, .085, .39, -.51, .018, '#000000'); ohren(n, .12, .44, -.34, .07, .04, '#1d1a19', '#fffaf0'); n.rohr(0, .38, .44, 0, .34, .62, .06, .02, '#cfcdc8'); }, bein(.22, .06, '#1d1a19', '#15100c'), bein(.22, .062, '#1d1a19', '#15100c', .5), {g: 1.35, hoch: .55, weite: .75}); },
  hase: (zauber) => vier([.055, .2, -.14], [.085, .26, .15], n => { const f = '#a67c4c'; n.kugel(0, .3, .04, .13, .15, .25, (x, y, z) => y < -.5 ? '#f3e6cd' : f, {s: 10, r: 7}).kugel(0, .32, .14, .145, .165, .16, f).kugel(0, .47, -.2, .1, .1, .12, f).kugel(0, .44, -.3, .05, .045, .05, '#e9d5b4', {s: 7, r: 5}).kugel(0, .46, -.345, .018, .015, .014, '#4a2c25', {s: 5, r: 4}).kugel(0, .36, .31, .065, .065, .065, '#fffaf0'); augen(n, .08, .5, -.27, .02);
      for (const s of [-1, 1]) { n.kugel(s * .055, .7, -.13, .034, .18, .022, f, {s: 7, r: 6}).kugel(s * .055, .69, -.15, .018, .13, .012, '#e6bfa2', {s: 6, r: 5}).kugel(s * .057, .85, -.125, .024, .04, .02, '#2b1c16', {s: 6, r: 4});
        if (zauber) { stange(n, '#6b4c2e', .018, [s * .03, .56, -.22], [s * .1, .74, -.26], [s * .12, .92, -.2]); stange(n, '#8d6a44', .012, [s * .1, .74, -.26], [s * .17, .83, -.33]); stange(n, '#fff8e6', .01, [s * .015, .43, -.335], [s * .02, .36, -.34]); for (let i = 0; i < 4; i++) n.kugel(s * (.17 + i * .09), .44 + i * .06, .04 + i * .04, .13 - i * .012, .03, .17 - i * .02, ['#4b7fb8', '#6ba3d6', '#3b689c', '#8cc0ea'][i], {s: 7, r: 4}); } } }, bein(.2, .032, '#8f6a40', '#8f6a40'), bein(.26, .05, '#a67c4c', '#e9d5b4', 1.4), {g: zauber ? 1.75 : 1.55, hoch: .6, weite: .6, hops: true}),
  luchs: () => { const f = (x, y, z) => y < -.6 ? '#fbf0dd' : Math.sin(x * 11 + z * 9) * Math.sin(y * 9 + z * 13) > .45 ? '#4a3524' : '#c99a62'; return vier([.1, .52, -.26], [.11, .56, .28], n => { n.kugel(0, .66, .02, .17, .19, .42, f, {s: 16, r: 12}).kugel(0, .68, -.26, .17, .19, .2, f, {s: 14, r: 10}).rohr(0, .74, -.34, 0, .88, -.46, .13, .11, '#c99a62').kugel(0, .94, -.53, .14, .13, .13, '#c99a62').kugel(0, .89, -.64, .07, .055, .05, '#fbf0dd').kugel(0, .91, -.69, .022, .018, .015, '#7d4a3c', {s: 5, r: 4}); augen(n, .07, .97, -.64, .022, '#5f7a2c'); ohren(n, .09, 1.03, -.49, .15, .055, '#c99a62', '#fbf0dd', .25, .95); for (const s of [-1, 1]) n.rohr(s * .128, 1.15, -.47, s * .14, 1.27, -.46, .014, .003, '#15100c', {s: 4}).rohr(s * .13, .9, -.52, s * .19, .8, -.5, .05, .005, '#fbf0dd', {s: 4}); n.rohr(0, .74, .42, 0, .72, .56, .055, .05, '#c99a62').rohr(0, .72, .56, 0, .71, .64, .05, .035, '#15100c'); }, bein(.52, .055, '#b98a55', '#fbf0dd'), bein(.56, .062, '#b98a55', '#fbf0dd', 1), {g: 1.25, hoch: .9, weite: .95}); },
  storch: (grau) => ({v: [.05, .78, 0], h: [.05, .78, .02], zwei: true, hoch: 1, weite: .7, g: 1.15, leib: new Netz(n => { const f = grau ? '#9fb0bd' : '#ffffff', k = grau ? '#3d4955' : '#1d1b1d', s = grau ? '#e0b04a' : '#e0452b'; n.kugel(0, .92, .05, .16, .17, .34, (x, y, z) => z > .25 && y > -.3 ? k : f, {s: 10, r: 8}).rohr(0, .98, -.2, 0, 1.42, -.3, .085, .05, f).kugel(0, 1.47, -.33, .075, .075, .095, f).rohr(0, 1.46, -.4, 0, 1.4, -.76, .036, .006, s); augen(n, .055, 1.49, -.38, .015); if (grau) n.rohr(0, 1.53, -.3, 0, 1.5, -.08, .02, .004, k, {s: 4}); }), vorn: bein(.78, .02, grau ? '#8d8a5c' : '#e0452b', grau ? '#8d8a5c' : '#e0452b'), hinten: bein(.78, .02, grau ? '#8d8a5c' : '#e0452b', grau ? '#8d8a5c' : '#e0452b')}),
  kuh: () => { const f = (x, y, z) => Math.sin(x * 4 + z * 5 + 1) + Math.sin(y * 4 - z * 7) > .35 ? '#fff7ea' : '#a8502b'; return vier([.22, .74, -.52], [.23, .76, .56], n => { n.kugel(0, 1.1, .02, .4, .42, .82, f, {s: 16, r: 12}).kugel(0, 1.12, -.5, .36, .4, .36, f, {s: 14, r: 10}).kugel(0, 1.14, .54, .37, .38, .34, f, {s: 14, r: 10}).rohr(0, 1.24, -.72, 0, 1.46, -1, .24, .19, '#a8502b').kugel(0, 1.52, -1.08, .19, .2, .24, '#a8502b').kugel(0, 1.5, -1.2, .1, .17, .16, '#fff7ea').rohr(0, 1.46, -1.22, 0, 1.38, -1.42, .16, .145, '#f0c0aa', {s: 9}); augen(n, .165, 1.58, -1.18, .035); ohren(n, .17, 1.58, -1.0, .24, .07, '#a8502b', '#f0c0aa', 1, .1); for (const s of [-1, 1]) { stange(n, '#f5ead2', .045, [s * .12, 1.7, -1.04], [s * .26, 1.82, -1.06], [s * .28, 1.98, -1.08]); n.kugel(s * .06, 1.39, -1.44, .025, .03, .02, '#6b3a32', {s: 5, r: 4}); } n.kugel(0, .72, .42, .17, .13, .17, '#f0c0aa').rohr(0, 1.22, -.9, 0, 1.02, -.94, .012, .012, '#7a4a2a').rohr(0, 1.06, -.94, 0, .9, -.95, .05, .085, '#e0b04a', {s: 8}); stange(n, '#a8502b', .03, [0, 1.36, .84], [0, 1.05, .96], [0, .62, .94]); n.kugel(0, .56, .94, .05, .1, .05, '#fff7ea'); }, bein(.74, .09, '#fff7ea', '#2b2220'), bein(.76, .1, '#fff7ea', '#2b2220', .8), {hoch: 1.1, weite: 1.3}); },
  dackel: () => vier([.075, .2, -.24], [.075, .2, .24], n => { const f = '#8a4526', k = '#c98548'; n.kugel(0, .29, .0, .115, .115, .36, (x, y) => y < -.5 ? k : f, {s: 9, r: 7}).kugel(0, .3, -.28, .12, .13, .14, f).rohr(0, .34, -.34, 0, .5, -.44, .085, .07, f).kugel(0, .55, -.48, .088, .085, .1, f).rohr(0, .535, -.54, 0, .5, -.74, .055, .034, f).kugel(0, .51, -.75, .028, .024, .022, '#15100c').rohr(0, .505, -.56, 0, .48, -.72, .045, .025, k); augen(n, .06, .58, -.55, .017); for (const s of [-1, 1]) n.kugel(s * .09, .47, -.43, .025, .105, .055, '#6b3319', {s: 7, r: 6}); n.rohr(0, .42, -.395, 0, .43, -.43, .09, .088, '#ff6a1f', {s: 9}); stange(n, f, .028, [0, .34, .33], [0, .42, .48], [0, .6, .56]); }, bein(.2, .035, '#8a4526', '#c98548'), bein(.2, .04, '#8a4526', '#c98548', .5), {g: 1.25, hoch: .5, weite: .7}),
  /* Jäger in Lederhose, von hinten gut zu erkennen */
  rumpf: () => new Netz(n => n.kugel(0, .3, 0, .235, .36, .17, '#4f7f52', {s: 11, r: 8}).kugel(0, .02, 0, .225, .15, .175, '#7a4e2c', {s: 11, r: 6}).rohr(0, .045, 0, 0, .085, 0, .232, .232, '#3a2415', {s: 11}).kugel(0, .55, 0, .13, .06, .11, '#f3ead8').kugel(0, .3, .2, .2, .25, .13, '#9a6a3c', {s: 10, r: 7}).kugel(0, .42, .215, .205, .12, .135, '#7f5330', {s: 10, r: 6}).kasten(0, .22, .335, .2, .14, .05, '#7f5330').kasten(-.06, .36, .345, .03, .09, .02, '#e0b04a').kasten(.06, .36, .345, .03, .09, .02, '#e0b04a').rohr(-.22, .56, .2, .22, .56, .2, .065, .065, '#b8402f', {s: 9, deckel: '#f3ead8'})),
  kopf: () => new Netz(n => { n.kugel(0, .15, 0, .145, .165, .15, HAUT, {s: 11, r: 8}).kugel(0, .15, .035, .15, .15, .14, '#6b4a30', {s: 10, r: 7}).kugel(0, .07, -.075, .125, .11, .1, '#6b4a30', {s: 10, r: 7}).kugel(0, .145, -.155, .034, .04, .04, '#dba07a', {s: 7, r: 5}).rohr(-.07, .1, -.15, .07, .1, -.15, .026, .026, '#7d583a', {s: 6}); augen(n, .058, .19, -.13, .022); for (const s of [-1, 1]) n.kugel(s * .145, .145, 0, .025, .045, .035, HAUT, {s: 6, r: 5});
    n.rohr(0, .24, .01, 0, .27, 0, .265, .25, '#2f5b3c', {s: 14}).rohr(0, .265, 0, 0, .44, .02, .168, .125, '#3a6b48', {s: 12}).rohr(0, .27, 0, 0, .31, .004, .173, .166, '#e0b04a', {s: 12}); for (let i = 0; i < 7; i++) { const w = (i - 3) * .16; n.rohr(.12, .33, .06, .12 + Math.sin(w) * .22, .33 + Math.cos(w) * .3, .1 + Math.abs(w) * .03, .018, .008, i % 2 ? '#3a2415' : '#f3ead8', {s: 4}); } }),
  arm: () => new Netz(n => n.kugel(0, -.03, 0, .09, .09, .09, '#4f7f52', {s: 8, r: 6}).rohr(0, 0, 0, 0, -.28, .03, .08, .065, '#4f7f52').kugel(0, -.28, .03, .066, .066, .066, '#4f7f52', {s: 7, r: 5}).rohr(0, -.28, .03, 0, -.3, -.2, .062, .052, '#4f7f52').rohr(0, -.3, -.2, 0, -.3, -.235, .06, .06, '#2f5b3c').kugel(0, -.3, -.28, .05, .05, .065, HAUT, {s: 8, r: 6})),
  schenkel: () => new Netz(n => n.kugel(0, -.04, 0, .11, .1, .12, '#7a4e2c', {s: 8, r: 6}).rohr(0, 0, 0, 0, -.33, 0, .11, .1, '#7a4e2c').rohr(0, -.3, 0, 0, -.34, 0, .108, .108, '#e0b04a').rohr(0, -.33, 0, 0, -.44, 0, .068, .062, HAUT)),
  wade: () => new Netz(n => n.kugel(0, 0, 0, .066, .066, .066, HAUT, {s: 7, r: 5}).rohr(0, -.03, 0, 0, -.1, 0, .078, .085, '#e9efe2').rohr(0, -.1, .0, 0, -.38, .01, .083, .055, '#7c9a68').kugel(0, -.41, -.045, .07, .06, .14, '#4a2c18', {s: 9, r: 6}).kasten(0, -.455, -.045, .14, .035, .28, '#1d1410')),
  gewehr: () => new Netz(n => n.rohr(0, 0, .1, 0, .02, -.78, .02, .016, '#2b2f33').kasten(0, -.02, -.1, .05, .07, .5, '#7a4a26').rohr(0, -.02, .14, 0, -.09, .5, .035, .06, '#8d5930').rohr(0, .085, -.24, 0, .085, .12, .03, .03, '#1d2023').rohr(0, .085, -.24, 0, .085, -.3, .03, .042, '#1d2023').kasten(0, .05, -.06, .02, .05, .1, '#1d2023')),
  sucher: (frau, auf) => new Netz(n => { const j = frau ? '#c2486a' : '#4d78a8', h = frau ? '#6a5a92' : '#7b6a4b';
    for (const s of [-1, 1]) n.rohr(s * .12, .86, .1, s * .15, .12, 0, .115, .08, h).kugel(s * .15, .08, -.06, .08, .085, .17, '#2f6b4a', {s: 8, r: 5});
    const oben = m => { m.kugel(0, .3, 0, .25, .38, .19, j, {s: 10, r: 8}).kugel(0, .74, 0, .14, .16, .145, HAUT, {s: 10, r: 8}).kugel(0, .73, -.15, .032, .035, .035, '#dba07a', {s: 6, r: 5}); augen(m, .055, .78, -.125, .02); if (frau) m.kugel(0, .8, .03, .165, .15, .165, (x, y, z) => z < -.6 && y < .4 ? HAUT : Math.sin(x * 14) * Math.sin(y * 14) > .3 ? '#fff6e6' : '#e0452b', {s: 14, r: 9}).kugel(0, .62, .02, .06, .05, .05, '#e0452b'); else { m.rohr(0, .84, 0, 0, .95, .01, .16, .13, '#c9a24a', {s: 10}).kugel(0, .85, -.1, .13, .02, .13, '#c9a24a', {s: 9, r: 4}).kugel(0, .67, -.1, .09, .05, .07, '#e9e4da'); } };
    if (auf) { n.rein(0, .86, .1, oben); n.rohr(.24, 1.38, .08, .42, 1.62, -.1, .07, .06, j).rohr(.42, 1.62, -.1, .36, 1.92, -.16, .06, .05, j).kugel(.36, 1.96, -.17, .055, .055, .055, HAUT, {s: 7, r: 5}).rohr(.36, 1.98, -.18, .36, 2.12, -.18, .05, .04, '#fff3dc').kugel(.36, 2.14, -.18, .13, .09, .13, '#8f5426').rohr(-.24, 1.36, .08, -.34, .9, .02, .07, .055, j); }
    else { n.rein(0, .86, .1, oben, 0, -1.15); for (const s of [-1, 1]) n.rohr(s * .22, 1.02, -.32, s * .2, .4, -.5, .068, .055, j).kugel(s * .2, .34, -.51, .055, .06, .055, HAUT, {s: 7, r: 5}); }
    const kx = auf ? -.36 : .52, ky = auf ? .62 : 0, kz = auf ? .02 : -.3; n.rohr(kx, ky, kz, kx, ky + .22, kz, .15, .21, '#c08a4a', {s: 9, flach: true}).rohr(kx, ky + .2, kz, kx, ky + .24, kz, .225, .225, '#9c6a34', {s: 9}); for (let i = 0; i < 7; i++) { const a = i * 2.4, r = .05 * Math.sqrt(i) * 1.3; n.kugel(kx + Math.cos(a) * r, ky + .27, kz + Math.sin(a) * r, .065, .05, .065, i % 3 ? '#8f5426' : '#f0a63a', {s: 7, r: 4}); } for (let i = 0; i < 6; i++) { const a = Math.PI * i / 6, b = Math.PI * (i + 1) / 6; n.rohr(kx + Math.cos(a) * .2, ky + .22 + Math.sin(a) * .22, kz, kx + Math.cos(b) * .2, ky + .22 + Math.sin(b) * .22, kz, .016, .016, '#9c6a34', {s: 4}); } }),
  /* Was am Weg liegt */
  steinpilz: () => new Netz(n => n.rohr(0, 0, 0, 0, .3, 0, .13, .085, '#fff3dc', {s: 9}).kugel(0, 0, 0, .13, .07, .13, '#f3e2c0').kugel(0, .3, 0, .25, .17, .25, (x, y) => y < -.15 ? '#f0d9a0' : y > .55 ? '#b9733a' : '#8f5426', {s: 12, r: 8})),
  eier: () => new Netz(n => { n.rohr(0, 0, 0, 0, .2, 0, .06, .09, '#ffb52e', {s: 9}).rohr(0, .2, 0, 0, .36, 0, .09, .25, '#ffc44a', {s: 11, flach: true, deckel: '#ff9f1a'}).kugel(0, .36, 0, .26, .045, .26, '#ffae26', {s: 11, r: 4}); }),
  fliegen: () => new Netz(n => { n.rohr(0, 0, 0, 0, .32, 0, .11, .075, '#fffaf0', {s: 9}).rohr(0, .2, 0, 0, .17, 0, .08, .13, '#fffaf0', {s: 9}).kugel(0, .32, 0, .29, .2, .29, (x, y) => y < -.1 ? '#fffaf0' : '#e02a1e', {s: 12, r: 8}); for (let i = 0; i < 9; i++) { const a = i * 2.4, b = .35 + .12 * i; n.kugel(Math.sin(b) * Math.cos(a) * .285, .32 + Math.cos(b) * .2, Math.sin(b) * Math.sin(a) * .285, .035, .028, .035, '#ffffff', {s: 6, r: 4}); } }),
  patronen: () => new Netz(n => { for (const [x, y, z] of [[-.17, 0, 0], [0, .03, -.03], [.17, 0, 0]]) n.rohr(x, y, z, x, y + .36, z, .075, .075, '#e0452b', {s: 10}).rohr(x, y - .02, z, x, y + .1, z, .085, .085, '#f0c04a', {s: 10}).rohr(x, y + .36, z, x, y + .4, z, .07, .05, '#ff7a5c', {s: 10}); }),
  brot: () => new Netz(n => { n.kugel(0, .25, 0, .34, .25, .075, '#a8672f', {s: 14, r: 8}).kugel(0, .25, -.02, .3, .215, .075, '#f6dcae', {s: 14, r: 8}).kugel(0, .25, .02, .3, .215, .075, '#f6dcae', {s: 14, r: 8}); for (const z of [-.1, .1]) for (const [y, f] of [[.34, '#e8604a'], [.29, '#fff0e2'], [.24, '#e8604a'], [.19, '#fff0e2']]) n.kasten(0, y, z * .95, .42, .05, .03, f); }),
  ring: () => new Netz(n => { const s = 22, r = (i, k) => { const a = KREIS * i / s; return [Math.cos(a) * k, Math.sin(a) * k, 0]; }; for (let i = 0; i < s; i++) n.vier(r(i, .86), r(i, 1), r(i + 1, 1), r(i + 1, .86), '#ffffff', [0, 1, 0]); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, c = Math.cos(a), d = Math.sin(a), q = (k, w) => [c * k - d * w, d * k + c * w, 0]; n.vier(q(.55, -.05), q(1.2, -.05), q(1.2, .05), q(.55, .05), '#ffffff', [0, 1, 0]); } }),
  schatten: () => new Netz(n => { for (let i = 0; i < 14; i++) { const a = KREIS * i / 14, b = KREIS * (i + 1) / 14; n.drei([0, 0, 0], [Math.cos(a), 0, Math.sin(a)], [Math.cos(b), 0, Math.sin(b)], '#101a18', [0, 1, 0], [0, 1, 0], [0, 1, 0]); } }),
  strahl: () => new Netz(n => n.kasten(0, 0, -.5, .05, .05, 1, '#fff2b0')), blitz: () => new Netz(n => { for (let i = 0; i < 8; i++) { const a = KREIS * i / 8, r = i % 2 ? .18 : .42; n.drei([0, 0, 0], [Math.cos(a) * r, Math.sin(a) * r, 0], [Math.cos(a + .5) * .12, Math.sin(a + .5) * .12, 0], '#ffd24a', [0, 1, 0], [0, 1, 0], [0, 1, 0]); } }), funke: () => new Netz(n => n.kasten(0, 0, 0, 1, 1, 1, '#ffffff')),
  /* Hindernisse */
  stamm: (breit) => new Netz(n => { const b = breit / 2, r = .34; n.rohr(-b, r, 0, b, r, 0, r, r * .94, '#7d5636', {s: 10, deckel: '#e6bd85'}).rohr(-b - .012, r, 0, -b, r, 0, r * .6, r * .6, '#c99560', {s: 9}).rohr(b, r, 0, b + .012, r, 0, r * .55, r * .55, '#c99560', {s: 9}); for (let i = 0; i < breit * 1.3; i++) { const x = -b + .4 + i * .75; n.kugel(x, r * 1.78, ((i * 7) % 3 - 1) * .1, .24, .06, .17, '#6fa043', {s: 7, r: 4}); if (i % 3 === 1) n.rohr(x + .2, r, 0, x + .34, r * 2.5, .1, .06, .03, '#7d5636', {deckel: '#e6bd85'}); } }),
  ast: () => new Netz(n => { n.rohr(-5.6, 1.5, 0, 5.8, 2.05, 0, .32, .2, '#7d5636', {s: 9, deckel: '#e6bd85'}); for (const [x, h] of [[-4.2, 1.55], [4.3, 1.9]]) n.rohr(x - .5, 0, .2, x + .05, h, 0, .15, .11, '#5f4029').rohr(x + .5, 0, -.2, x - .05, h, 0, .15, .11, '#5f4029'); for (let i = 0; i < 17; i++) { const x = -3.9 + i * .49, y = 1.62 + i * .024, l = .36 + (i * 5 % 4) * .05; n.rohr(x, y, -.1 + i % 2 * .2, x + (i % 3 - 1) * .1, y - l, -.1 + i % 2 * .2, .21, .02, i % 2 ? '#3f8a55' : '#2f7046', {s: 5, flach: true}); } }),
  schranken: () => new Netz(n => { n.kasten(-.98, .62, 0, .13, 1.24, .13, '#f3ead8').kasten(.98, .62, 0, .13, 1.24, .13, '#f3ead8'); for (let i = 0; i < 6; i++) n.kasten(-.85 + i * .34, 1.28, 0, .34, .24, .1, i % 2 ? '#fffaf0' : '#e0452b'); n.kugel(0, 1.28, .07, .13, .13, .03, '#e0452b').kasten(0, 1.28, .1, .16, .045, .02, '#ffffff'); }),
  stoss: (l) => new Netz(n => { const r = .27; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { const X = (x - 1) * .58 + (y % 2 ? .05 : 0), Y = r + y * .53, q = ((x * 5 + y * 3) % 4) * .06; n.rohr(X, Y, q, X, Y, -l + q, r, r, ['#8d6238', '#7d5636', '#9a6c40'][(x + y) % 3], {s: 9, deckel: '#eec48c'}).rohr(X, Y, q + .012, X, Y, q, r * .55, r * .55, '#d19c64', {s: 8}); } for (const z of [-.8, -l / 2, -l + .8]) for (const s of [-1, 1]) n.rohr(s * .95, 0, z, s * .95, 1.95, z, .055, .05, '#5f4029', {s: 6}); }),
  rampe: () => new Netz(n => { for (let i = 0; i < 4; i++) { const x = -.69 + i * .46; n.vier([x - .215, .03, 0], [x + .215, .03, 0], [x + .215, 1.62, -3.3], [x - .215, 1.62, -3.3], i % 2 ? '#e0b070' : '#d09c5c', einheit([0, 1, .48])).vier([x - .215, 0, 0], [x + .215, 0, 0], [x + .215, .03, 0], [x - .215, .03, 0], '#a8763f', [0, 0, 1]); } for (let i = 1; i < 7; i++) { const k = i / 7; n.kasten(0, 1.62 * k + .05, -3.3 * k, 1.84, .06, .09, '#a8763f'); } for (const s of [-1, 1]) n.drei([s * .92, 0, 0], [s * .92, 0, -3.3], [s * .92, 1.6, -3.3], '#a8763f', [s, 0, 0], [s, 0, 0], [s, 0, 0]); }),
  traktor: () => new Netz(n => { const g = '#4b9a4a', k = '#2f6b34'; n.kasten(0, 1.02, .95, .72, .62, 1.5, g).kasten(0, 1.05, 1.73, .62, .5, .06, '#2b2f33').kasten(0, 1.37, .95, .5, .1, 1.3, k).kasten(0, .95, -.35, 1.1, .5, 1.2, k); for (const s of [-1, 1]) { n.rohr(s * .5, .72, -.55, s * .86, .72, -.55, .72, .72, '#2b2b2d', {s: 14, flach: true}).rohr(s * .84, .72, -.55, s * .88, .72, -.55, .4, .36, '#f0c04a', {s: 12}).rohr(s * .48, .42, 1.3, s * .74, .42, 1.3, .42, .42, '#2b2b2d', {s: 12, flach: true}).rohr(s * .73, .42, 1.3, s * .76, .42, 1.3, .23, .2, '#f0c04a', {s: 10}).kugel(s * .24, 1.16, 1.76, .11, .11, .05, '#fff6c8').kasten(s * .52, 1.75, .1, .06, 1.1, .06, k).kasten(s * .52, 1.75, -.85, .06, 1.1, .06, k).kasten(s * .7, 1.42, -.5, .34, .08, 1, g); } n.kasten(0, 2.34, -.38, 1.24, .1, 1.2, '#e0452b').rohr(.24, 1.4, 1.2, .24, 2.05, 1.2, .045, .04, '#2b2f33').kugel(0, 1.55, -.45, .25, .32, .18, '#4d78a8').kugel(0, 2, -.42, .14, .15, .14, HAUT).rohr(0, 2.06, -.42, 0, 2.15, -.42, .2, .14, '#e0c070', {s: 10}); augen(n, -.05, 2.03, -.29, .02); }),
};
/* ---------- Wald und Forststraße ----------
   Ein Stück ist 24 m lang und reicht von z = 0 bis -24. Je Jahreszeit gibt es sechs, gebaut werden sie beim ersten Bedarf. */
const LANG = 24, SPUR = 2;
const LAND = {
  winter: {gras: ['#f4f8fa', '#e6eef3'], saum: '#dfe8ee', weg: ['#d9cdbd', '#cfc1af'], fichte: ['#4a8068', '#3f7460', '#35655a'], schnee: '#fbfdff', laub: null, halm: '#c9b384', h: ['#a9c0cf', '#c6d6df'], feld: '#eef4f7'},
  fruehling: {gras: ['#93cf58', '#82c04c'], saum: '#a6d966', weg: ['#c99a66', '#bd8c58'], fichte: ['#46a062', '#3a9056', '#2f7f4b'], laub: ['#a9dc62', '#8fcf57', '#f7bfd2', '#ffffff'], halm: '#6fb040', blume: ['#ffe14d', '#ffffff', '#f48fb1'], h: ['#8ec6a4', '#6fb583'], feld: '#b9e070'},
  sommer: {gras: ['#86bd44', '#75ad3c'], saum: '#9bc952', weg: ['#cf9f68', '#c19058'], fichte: ['#3f9058', '#34804d', '#2a7043'], laub: ['#57a548', '#68b452', '#4a9640'], halm: '#5f9a34', blume: ['#e8503a', '#ffffff', '#5b8fd8'], h: ['#7fb79a', '#5f9f74'], feld: '#ecc95a'},
  herbst: {gras: ['#bdb04e', '#ab9d45'], saum: '#c9b455', weg: ['#b98a5a', '#ad7c4d'], fichte: ['#3f7d55', '#356e4b', '#2c6043'], laub: ['#f0922e', '#e0602a', '#f4bf3f', '#c8452b'], halm: '#a08a3c', blume: ['#8f5426', '#e0452b'], h: ['#c2a27c', '#a98a5c'], feld: '#c9a15c'},
};
const jahreszeit = m => m === 12 || m <= 2 ? 'winter' : m <= 5 ? 'fruehling' : m <= 8 ? 'sommer' : 'herbst';
const wuerfel = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hang = x => { const a = Math.max(0, Math.abs(x) - 3.7); return a * .05 + a * a * .011; };
const STUECKE = new Map(), ARTEN = ['wald', 'wiese', 'wald', 'schlag', 'bach', 'wiese'];
function stueck(zeit, nr) {
  const k = zeit + nr; if (STUECKE.has(k)) return STUECKE.get(k);
  const L = LAND[zeit], r = wuerfel(nr * 77 + zeit.length * 13), art = ARTEN[nr], n = new Netz(), z2 = (a, b) => a + (b - a) * r(), aus = l => l[r() * l.length | 0], steht = (x, z, tu, ry = r() * KREIS, g = 1) => n.rein(x, hang(x), z, tu, ry, 0, 0, g);
  const bach = art === 'bach' ? [-10.5, -13.5] : null, imBach = z => bach && z < bach[0] + 1.2 && z > bach[1] - 1.2;
  /* Boden: drei Spuren mit Grasstreifen, daneben Saum und Hang */
  const X = [-46, -30, -20, -13, -8.5, -5.6, -3.7, -2.75, -1.25, -.75, .75, 1.25, 2.75, 3.7, 5.6, 8.5, 13, 20, 30, 46];
  for (let i = 0; i < 8; i++) { const a = -i * 3, b = a - 3; if (bach && a === -12) { /* Brücke */ }
    for (let j = 0; j < X.length - 1; j++) { const x = X[j], y = X[j + 1], m = (x + y) / 2, spur = Math.abs(m) < 2.8 && Math.abs(Math.abs(m) - 1) > .3, streif = Math.abs(m) < 3.7 && !spur;
      const f = spur ? ton(L.weg[i % 2], z2(.96, 1.04)) : streif ? ton(L.saum, z2(.95, 1.03)) : ton(art === 'wiese' && Math.abs(m) > 9 ? L.feld : L.gras[(i + j) % 2], z2(.95, 1.05)); const d = 0;
      n.vier([x, hang(x) + d, a], [y, hang(y) + d, a], [y, hang(y) + d, b], [x, hang(x) + d, b], f, einheit([-(hang(y) - hang(x)) / (y - x), 1, 0])); } }
  if (bach) { const [a, b] = bach; n.vier([-46, .06, a], [46, .06, a], [46, .06, b], [-46, .06, b], zeit === 'winter' ? '#bfe0ee' : '#4fb3d9', [0, 1, 0]); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) n.kugel(s * z2(4, 18), .1, aus([a, b]) + z2(-.3, .3), z2(.2, .5), z2(.15, .35), z2(.2, .45), aus(['#9aa3a6', '#b3bbbd', '#858f93']), {s: 6, r: 4, flach: true});
    for (let i = 0; i < 9; i++) n.kasten(0, .1, a + .15 - i * .42, 7.2, .1, .38, aus(['#b98650', '#a97743', '#c4925c'])); for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) n.rohr(s * 3.75, 0, a + .2 - i * 1.2, s * 3.75, 1.05, a + .2 - i * 1.2, .08, .07, '#7d5636'); n.rohr(s * 3.75, .98, a + .4, s * 3.75, .98, b - .6, .065, .065, '#8d6238').rohr(s * 3.75, .6, a + .4, s * 3.75, .6, b - .6, .05, .05, '#8d6238'); } }
  const fichte = (h, q) => m => { m.rohr(0, -.2, 0, 0, h * .3, 0, h * .03, h * .025, '#6b4a30', {s: 6}); const f = aus(L.fichte), e = 4; for (let i = 0; i < e; i++) { const y = h * (.16 + i * .2), R = h * q * (1 - i * .215), H = h * .36, s = 8, w = r() * 6, p = (j, k) => { const a = KREIS * j / s + w, t = R * k * (j % 2 ? .82 : 1); return [Math.cos(a) * t, y + H * (1 - k) - (j % 2 ? 0 : .04 * h * k), Math.sin(a) * t]; };
    for (let j = 0; j < s; j++) { const g = ton(f, .9 + i * .07), u = .48; m.drei([0, y + H, 0], p(j + 1, u), p(j, u), L.schnee ? L.schnee : ton(g, 1.1)); m.vier(p(j, u), p(j + 1, u), p(j + 1, 1), p(j, 1), g); m.drei(p(j, 1), p(j + 1, 1), [0, y + H * .1, 0], ton(g, .6)); } } };
  const laub = h => m => { const birke = r() < .35, st = birke ? '#f0ece2' : '#7a5636'; m.rohr(0, -.2, 0, 0, h * .55, 0, h * .035, h * .022, st, {s: 6}); if (!L.laub) { for (let i = 0; i < 7; i++) { const a = i * 2.4, y = h * (.35 + i * .06), R = h * .24; m.rohr(0, y, 0, Math.cos(a) * R, y + h * .22, Math.sin(a) * R, h * .014, .004, st, {s: 4}); m.kugel(Math.cos(a) * R * .8, y + h * .2, Math.sin(a) * R * .8, .22, .07, .22, L.schnee, {s: 5, r: 3}); } return; }
    const f = aus(L.laub); for (let i = 0; i < 5; i++) { const a = i * 2.4, R = i ? h * .17 : 0; m.kugel(Math.cos(a) * R, h * (i ? .58 + (i % 2) * .1 : .8), Math.sin(a) * R, h * .2, h * .18, h * .2, ton(f, .92 + i * .04), {s: 7, r: 5, flach: true}); } };
  const busch = m => { const f = L.laub ? aus(L.laub.slice(0, 2)) : '#8a6a50'; for (let i = 0; i < 4; i++) m.kugel(z2(-.5, .5), z2(.25, .5), z2(-.4, .4), z2(.35, .6), z2(.3, .5), z2(.35, .6), ton(f, z2(.8, 1)), {s: 7, r: 4, flach: true}); if (L.schnee) m.kugel(0, .72, 0, .55, .2, .5, L.schnee, {s: 7, r: 4, flach: true}); };
  const stein = m => { m.kugel(0, .2, 0, z2(.4, .8), z2(.3, .55), z2(.4, .7), aus(['#a4abad', '#8f989b']), {s: 7, r: 4, flach: true}); if (L.schnee) m.kugel(0, .48, 0, .42, .16, .4, L.schnee, {s: 7, r: 4, flach: true}); };
  const stock = m => m.rohr(0, -.1, 0, 0, .42, 0, .36, .28, '#7d5636', {s: 9, deckel: '#e6bd85'}).rohr(0, .42, 0, 0, .43, 0, .17, .17, '#c99560', {s: 9});
  const halme = (x, z) => n.rein(x, hang(x), z, m => { for (let i = 0; i < 4; i++) { const a = z2(-.14, .14), b = z2(-.2, .2), h = z2(.22, .5); m.drei([a - .045, 0, 0], [a + .045, 0, 0], [a + b, h, .05], ton(L.halm, z2(.9, 1.15)), [0, 1, .3], [0, 1, .3], [0, 1, .3]); } });
  const hochstand = m => { for (const [x, z] of [[-.9, -.8], [.9, -.8], [-.9, .8], [.9, .8]]) m.rohr(x * 1.25, 0, z * 1.25, x, 3.4, z, .1, .085, '#7d5636', {s: 6}); m.rohr(-1.1, .5, 1, .95, 2.9, .85, .06, .06, '#7d5636', {s: 5}).rohr(1.1, .5, 1, -.95, 2.9, .85, .06, .06, '#7d5636', {s: 5}).kasten(0, 3.45, 0, 2.3, .14, 2.1, '#8d6238').kasten(0, 4, .92, 2, 1, .09, '#a3733f').kasten(-.95, 4, 0, .09, 1, 1.9, '#996a39').kasten(.95, 4, 0, .09, 1, 1.9, '#996a39').kasten(0, 4, -.92, 2, 1, .09, '#996a39'); for (const [x, z] of [[-.92, .88], [.92, .88], [-.92, -.88], [.92, -.88]]) m.rohr(x, 4.4, z, x, 5.5, z, .06, .06, '#7d5636', {s: 5}); m.vier([-1.35, 5.35, 1.3], [1.35, 5.75, 1.3], [1.35, 5.75, -1.3], [-1.35, 5.35, -1.3], L.schnee || '#b8503a', [0, 1, 0]).vier([-1.35, 5.25, 1.3], [1.35, 5.65, 1.3], [1.35, 5.75, 1.3], [-1.35, 5.35, 1.3], '#6b4a30', [0, 0, 1]); for (let i = 0; i < 8; i++) m.kasten(0, .4 + i * .4, 1.55 - i * .07, .6, .07, .07, '#b98650'); for (const s of [-1, 1]) m.rohr(s * .33, 0, 1.62, s * .33, 3.5, 1, .05, .05, '#8d6238', {s: 5}); };
  const huette = m => { m.kasten(0, 1.25, 0, 4.2, 2.5, 3.4, '#a3733f').kasten(0, .2, 0, 4.4, .5, 3.6, '#a4abad'); for (let i = 1; i < 6; i++) m.kasten(0, .3 + i * .38, 1.71, 4.24, .05, .04, '#7d5636'); m.kasten(-1, 1.05, 1.73, .95, 1.75, .08, '#5f4029').kasten(1, 1.45, 1.73, .95, .85, .08, '#ffe9a8').kasten(.35, 1.45, 1.78, .3, .9, .05, '#3a7d4f').kasten(1.65, 1.45, 1.78, .3, .9, .05, '#3a7d4f').kasten(1, .95, 1.85, 1, .2, .22, '#7d5636'); for (let i = 0; i < 5; i++) m.kugel(.62 + i * .19, 1.08, 1.88, .11, .1, .1, i % 2 ? '#e0452b' : '#ff7a9a', {s: 6, r: 4}); const d = L.schnee || '#b8503a'; m.vier([-2.6, 2.3, 2.2], [0, 4.1, 2.2], [0, 4.1, -2.2], [-2.6, 2.3, -2.2], d).vier([0, 4.1, 2.2], [2.6, 2.3, 2.2], [2.6, 2.3, -2.2], [0, 4.1, -2.2], d).drei([-2.1, 2.5, 1.7], [2.1, 2.5, 1.7], [0, 3.95, 1.7], '#8d6238').rohr(-.4, 3, 1.75, .0, 3.35, 1.76, .03, .01, '#f5ead2', {s: 4}).rohr(.4, 3, 1.75, .0, 3.35, 1.76, .03, .01, '#f5ead2', {s: 4}).kasten(1.2, 3.9, -.6, .5, 1.3, .5, '#9b5a48'); };
  const marterl = m => { m.kasten(0, .2, 0, .8, .4, .8, '#b3bbbd').kasten(0, 1.1, 0, .42, 1.5, .42, '#fffaf0').kasten(0, 2.15, 0, .7, .75, .6, '#fffaf0').kasten(0, 2.15, .29, .44, .5, .05, '#4d86c0').rohr(0, 2, .33, 0, 2.32, .33, .025, .025, '#f0c04a', {s: 4}).rohr(-.1, 2.2, .33, .1, 2.2, .33, .025, .025, '#f0c04a', {s: 4}); const d = L.schnee || '#b8503a'; for (const s of [-1, 1]) m.vier([s * .5, 2.5, .45], [0, 3, .45], [0, 3, -.45], [s * .5, 2.5, -.45], d); m.drei([-.5, 2.5, .44], [.5, 2.5, .44], [0, 3, .44], '#fffaf0'); };
  const polter = m => { for (let y = 0; y < 4; y++) for (let x = 0; x < 6 - y; x++) m.rohr(-2.4, .3 + y * .5, (x - (6 - y) / 2) * .6, 2.4, .3 + y * .5, (x - (6 - y) / 2) * .6, .29, .28, aus(['#8d6238', '#7d5636', '#9a6c40']), {s: 8, deckel: '#eec48c'}); if (L.schnee) m.kasten(0, 2.1, -.3, 4.4, .12, 1.4, L.schnee); };
  const krippe = m => { for (const s of [-1, 1]) m.rohr(s * 1.1, 0, .5, s * .9, 2, 0, .08, .07, '#7d5636').rohr(s * 1.1, 0, -.5, s * .9, 2, 0, .08, .07, '#7d5636'); m.kugel(0, 1, 0, 1, .42, .42, '#e0c070', {s: 8, r: 5, flach: true}).vier([-1.5, 1.8, .9], [1.5, 1.8, .9], [1.5, 2.4, 0], [-1.5, 2.4, 0], L.schnee || '#9c6a34').vier([-1.5, 2.4, 0], [1.5, 2.4, 0], [1.5, 1.8, -.9], [-1.5, 1.8, -.9], L.schnee || '#9c6a34'); };
  const ballen = m => m.rohr(-.7, .75, 0, .7, .75, 0, .75, .75, L.schnee || '#e6c25a', {s: 12, deckel: '#d4ab45'});
  const zaun = s => { for (let i = 0; i < 9; i++) { const z = -i * 3, x = s * 5.9; n.rein(x, hang(x), z, m => { m.rohr(0, 0, 0, 0, 1.15, 0, .085, .075, '#9a6c40', {s: 6}); if (i < 8) m.rohr(0, .95, 0, 0, .95, -3, .05, .05, '#b98650', {s: 5}).rohr(0, .55, 0, 0, .55, -3, .05, .05, '#b98650', {s: 5}); }); } };
  /* Bepflanzen */
  const dicht = {wald: 44, schlag: 20, bach: 30, wiese: 14}[art];
  for (let i = 0; i < dicht; i++) { const s = i % 2 ? 1 : -1, t = (i / dicht), x = s * (art === 'wiese' ? z2(18, 34) : 6.2 + 24 * t * t + r() * 2.5), z = -r() * LANG; if (imBach(z)) continue; const nah = Math.abs(x) < 9; steht(x, z, r() < (art === 'wald' ? .78 : .5) ? fichte(z2(5.5, nah ? 8 : 10.5), z2(.19, .25)) : laub(z2(5, 8))); }
  for (let i = 0; i < 9; i++) { const x = (i % 2 ? 1 : -1) * z2(4.9, 10), z = -r() * LANG; if (!imBach(z)) steht(x, z, r() < .6 ? busch : stein, r() * KREIS, z2(.6, 1)); }
  for (let i = 0; i < (zeit === 'winter' ? 30 : 110); i++) { const x = (r() < .5 ? -1 : 1) * z2(3.5, 9), z = -r() * LANG; if (!imBach(z)) halme(x, z); }
  if (zeit !== 'winter') for (let i = 0; i < 26; i++) { const x = aus([-1, 1]) + z2(-.15, .15), z = -r() * LANG; if (!imBach(z)) halme(x, z); }
  if (L.blume) for (let i = 0; i < 46; i++) { const x = (r() < .5 ? -1 : 1) * z2(3.9, 11), z = -r() * LANG; if (!imBach(z)) n.rein(x, hang(x), z, m => m.rohr(0, 0, 0, 0, .3, 0, .015, .015, L.halm, {s: 3}).kugel(0, .32, 0, .085, .055, .085, aus(L.blume), {s: 6, r: 3})); }
  const seite = nr % 2 ? 1 : -1;
  if (art === 'wiese') { zaun(seite); steht(-seite * 7.6, -9, nr === 1 ? hochstand : krippe, nr === 1 ? 0 : .5); for (const [x, z] of [[seite * 11, -5], [seite * 14, -14], [seite * 9.5, -19]]) steht(x, z, zeit === 'winter' || zeit === 'fruehling' ? busch : ballen); if (nr === 5) steht(seite * 15, -12, huette, -seite * .7); }
  if (art === 'schlag') { steht(seite * 7.2, -8, polter, 0); for (let i = 0; i < 9; i++) steht((i % 2 ? 1 : -1) * z2(5, 12), -r() * LANG, stock); }
  if (nr === 0) steht(-5.6, -16, marterl, .5); if (nr === 2) steht(7.4, -6, hochstand, 0);
  STUECKE.set(k, n); return n;
}
/* Tageszeiten, dazwischen wird weich übergeblendet */
const LICHT = [
  {ob: '#3f9fe0', un: '#cdeefa', ho: '#d3edf3', li: [1.1, 1.06, .97], sc: [.58, .66, .8], so: [.45, .8, .4], sf: '#fff8d8', sy: .5, st: 0},
  {ob: '#6d5fae', un: '#ffc38a', ho: '#ffc79c', li: [1.16, .94, .74], sc: [.6, .5, .64], so: [-.6, .55, .35], sf: '#fff0b8', sy: .24, st: 0},
  {ob: '#141d4e', un: '#6a66ae', ho: '#5b63a4', li: [.82, .86, 1.1], sc: [.36, .4, .66], so: [-.3, .8, .5], sf: '#fdf6d2', sy: .62, st: .9},
  {ob: '#69b4e4', un: '#ffdcc2', ho: '#ffe2cc', li: [1.14, 1.0, .88], sc: [.6, .58, .72], so: [.6, .5, .35], sf: '#fff4cc', sy: .22, st: 0},
];
const lichtbei = t => { const i = Math.floor(t) % 4, a = LICHT[i], b = LICHT[(i + 1) % 4], k = klemm((t % 1 - .7) / .3, 0, 1), o = {}; for (const n in a) { const x = typeof a[n] === 'string' ? rgb(a[n]) : a[n], y = typeof b[n] === 'string' ? rgb(b[n]) : b[n]; o[n] = Array.isArray(x) ? x.map((v, j) => misch(v, y[j], k)) : misch(x, y, k); } return o; };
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
<div class="sl-blatt" id="sl-start"><div id="sl-titel"><h2>Sau im<br>Gnack</h2></div><button type="button" id="sl-zu" aria-label="Spiel schließen"><svg class="i" aria-hidden="true"><use href="#i-zu"/></svg></button>
  <div class="sl-karte"><p id="sl-best"></p><ul class="sl-griffe"><li>${ZEICHEN.seite}<span>Wischen: Spur wechseln</span></li><li>${ZEICHEN.hoch}<span>Hoch: springen</span></li><li>${ZEICHEN.runter}<span>Runter: ducken</span></li><li>${ZEICHEN.tipp}<span>Tippen: schießen</span></li></ul>
  <p><span class="sl-ring"></span> Ring ums Wild: Es ist frei. Wird er orange, tippen! Ohne Ring hat es Schonzeit oder ist geschützt.</p><button type="button" class="los" id="sl-los">Lauf los!</button></div></div>
<div class="sl-blatt" id="sl-halt" hidden><div class="sl-karte"><h2>Pause</h2><p>Die Bache verschnauft auch.</p><button type="button" class="los" id="sl-weiter">Weiterlaufen</button><button type="button" id="sl-abbruch">Lauf beenden</button></div></div>
<div class="sl-blatt" id="sl-ende" hidden><div class="sl-karte"><h2 id="sl-grund"></h2><p class="sl-summe" id="sl-summe"></p><p id="sl-rang"></p><p id="sl-bilanz"></p><ul class="sl-strecke"></ul><button type="button" class="los" id="sl-nochmal">Noch ein Lauf</button><button type="button" id="sl-heim">Zum Tagebuch</button></div></div>`;
const RAENGE = [[150000, 'Waldgeist'], [80000, 'Revierlegende'], [40000, 'Wildmeister'], [18000, 'Oberjäger'], [7000, 'Revierjäger'], [2000, 'Ausgeher'], [0, 'Jungjäger'], [-1e9, 'Da reden wir noch drüber']];
const SPRUCH = {
  gut: ['Weidmannsheil!', 'Sauberer Schuss!', 'Im Feuer gelegen!'], weit: ['Weitschuss!', 'Auf die Entfernung!'],
  such: ['Griaß di!', 'Hearst du a wos?', 'Psst, mei Platzerl!', 'A Herrenpilz, schau!', 'Wo rennst denn hin?'], rempel: ['Heast!', 'Spinnst du?!', 'Mei Korb!', 'Schau wost hinrennst!'], karte: ['Heast, mei Korb!', 'Meine Schwammerl!'],
  hoppla: ['Hoppala!', 'Autsch!', 'Hoppauf!'], sau: ['Die Bache holt auf', 'Jetzt nicht stolpern', 'Sie schnauft dir schon ins Gnack'],
};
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
const neuerStand = () => { const m = +O.heute.slice(5, 7); G = {art: 'start', t: 0, s: 0, v: 0, beginn: m, spur: 0, altspur: 0, x: 0, y: 0, vy: 0, luft: false, duck: 0, schutz: 0, bremse: 1, sau: 3.2, saux: .9, saunah: 0, gefahr: 0, punkte: 0, serie: 0, mal: 1, pilze: 0, kette: 0, patronen: 6, dinge: [], teile: [], flug: [], strecke: [], naechst: 34, letztes: '', biswild: 1, bisgabe: 3, waldi: 0, brot: 0, rausch: 0, schuss: 0, strahl: null, wackel: 0, kam: 0, saat: Math.random() * 1000 | 0, monat: m, frei: freie(m), nass: O.nass || '', ende: 0, grund: '', pause: false, tipps: {}}; };

/* ---------- Was auf der Straße steht ---------- */
const setz = (t, s, spur, mehr = {}) => { const o = {t, s, x: spur * SPUR, y: 0, z: Math.random() * 9, ...mehr}; G.dinge.push(o); return o; };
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
  slalom: (s, l) => { l.forEach((a, i) => pilze(s + i * 8, a, 4)); return 23; },
};
const AB = {stamm: 0, slalom: 0, quer: 60, ast: 90, sucher: 60, fliegen: 120, schranken: 150, stoss: 130, traktor: 260, kuh: 100};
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
    if (--G.biswild < 0) { G.biswild = s < 300 ? 1 : 1 + (Math.random() * 2 | 0); G.letztes = 'wild'; lang = wild(s); }
    else { const n = G.letztes = eins(Object.keys(MUSTER).filter(n => n !== G.letztes && s >= AB[n] && (n !== 'kuh' || m >= 5 && m <= 10))); lang = MUSTER[n](s, l); }
    let luft = v * misch(.86, .5, klemm(s / 2600, 0, 1)) + 4;
    if (--G.bisgabe < 0) { G.bisgabe = 2 + (Math.random() * 2 | 0); const t = G.gabe = G.gabe === 'patronen' && s > 120 && Math.random() < .6 ? eins(['waldi', 'brot']) : 'patronen'; setz(t, s + lang + luft * .5, l[1]); luft += 5; }
    G.naechst = s + lang + luft;
  }
}

/* ---------- Ablauf ---------- */
function beginne() {
  if (!G || G.art !== 'start') neuerStand();
  for (const n of ['sl-start', 'sl-ende', 'sl-halt']) $(n).hidden = true; $('sl-hud').hidden = false; $('sl-flug').replaceChildren(); $('sl-ruf').className = ''; $('sl-hinweis').hidden = true;
  G.art = 'lauf'; G.v = 5; G.saunah = G.t + 3.4; fuelle(150); zeigFrei(); anzeige(true); Ton.start(); Ton.musik(true); Ton.spiel('grunz'); ruf('Lauf!', 'Hinter dir kommt die Bache', '', 1900); laufe();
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
    const gut = o.t === 'wild' && istfrei(o), d = Math.abs(o.x - G.x); if (!gut && !['wild', 'sucher', 'kuh', 'waldi', 'traktor', 'stoss'].includes(o.t) || d > (gut ? 1.5 : .8) || o.t === 'stoss' && G.y > 1) continue;
    const k = r - (gut ? 7 : 0); if (k < w) { w = k; b = o; }
  }
  return b;
}
const istfrei = o => o.art === 'raurackl' || G.frei.includes(o.art);
function schiess() {
  if (!laeuft() || G.schuss > .12) return;
  if (!G.patronen) { Ton.spiel('klick'); ruf('Keine Patronen', 'Sammle die roten Patronen', 'schlecht', 1100); return; }
  G.patronen--; G.schuss = .34; Ton.spiel('knall'); const o = ziel(), r = o ? o.s - G.s : 60; G.strahl = {x: o ? o.x : G.x, y: o ? (o.f?.hoch || 1) * .7 : 1, r, t: .09};
  if (!o) { ruf('Daneben', '', 'schlecht', 700); anzeige(true); return; }
  const wer = {kuh: 'kuh', waldi: 'dackel'}[o.t] || o.art, w = WILD[wer];
  if (o.t === 'stoss' || o.t === 'traktor') { Ton.spiel('treffer'); ruf(o.t === 'stoss' ? 'Holz getroffen' : 'Der Traktor hält das aus', '', 'schlecht', 900); }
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
const flieh = o => { o.wie = 'weg'; o.renn = true; o.dir = o.x > .5 ? 1 : o.x < -.5 ? -1 : o.dir; };
function werte(n, o) { G.punkte += n; flieg((n > 0 ? '+' : '') + zahl(n), o.x, (o.f?.hoch || 1) + .9, o.s, 'zahl' + (n < 0 ? ' weg' : '')); }
function stolper(o) {
  if (G.t < G.schutz) return; G.schutz = G.t + 1.5; G.bremse = .5; G.wackel = sanft ? 0 : .5; Ton.spiel('stolper'); for (let i = 0; i < 8; i++) funke(G.x, .5, G.s + .6, eins(['#c99a66', '#ffffff', '#8d6238']), .14, 4);
  if (o?.t === 'sucher') { o.x += o.x < 0 || !o.x && G.x > 0 ? -1.5 : 1.5; sag(o, eins(SPRUCH.rempel)); } if (o?.t === 'kuh') { sag(o, 'Muuuh!'); Ton.spiel('muh'); }
  if (G.t < G.gefahr) { G.art = 'gefangen'; G.vy = 15; G.luft = true; Ton.spiel('grunz'); schluss('Die Bache hat dich!', 2); ruf('Erwischt!', 'Die Bache war schneller', 'schlecht', 2000); return; }
  G.saunah = G.gefahr = G.t + 8; setTimeout(() => Ton.spiel('grunz'), 260); ruf(eins(SPRUCH.hoppla), eins(SPRUCH.sau), 'schlecht', 1300);
}
function schluss(grund, in_) { if (G.ende) return; G.grund = grund; G.ende = G.t + in_; if (G.art === 'lauf') G.art = 'aus'; Ton.musik(false); $('sl-hinweis').hidden = true; }
const funke = (x, y, s, f, g, k) => { if (G.teile.length < 120) G.teile.push({x, y, s, f: rgb(f), g: g * zuf(.6, 1.3), vx: zuf(-k, k), vy: zuf(k * .4, k * 1.3), vs: zuf(-k, k) * .6 + G.v * .7, t: zuf(.5, .9)}); };
const boden = () => { let h = 0; for (const o of G.dinge) { if (o.t !== 'rampe' && o.t !== 'stoss' || Math.abs(G.x - o.x) > 1.1) continue; const r = G.s - o.s; if (o.t === 'rampe' && r > 0 && r <= 3.3) h = Math.max(h, STOSS * r / 3.3); if (o.t === 'stoss' && r > -.3 && r < o.l && G.y > STOSS - .55) h = STOSS; } return h; };
function trifft(o) {
  const r = o.s - G.s, d = Math.abs(o.x - G.x), nah = (a, b) => Math.abs(r) < a && d < b;
  switch (o.t) {
    case 'stamm': return nah(.5, 1.1) && G.y < .55; case 'quer': return Math.abs(r) < .5 && G.y < .55;
    case 'ast': return Math.abs(r) < .45 && !(G.duck > 0 && G.y < .6); case 'schranken': return nah(.4, 1.1) && !(G.duck > 0 && G.y < .6) && G.y < 1.3;
    case 'traktor': return r < 2 && r > -1.4 && d < 1.3; case 'sucher': return nah(.5, 1) && G.y < 1.1; case 'kuh': return nah(.6, 1.3) && G.y < 1.5;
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
    if (m !== G.monat) { const alt = G.frei; G.monat = m; G.frei = freie(m); const neu = G.frei.filter(a => !alt.includes(a)).map(a => WILD[a].n); zeigFrei(); ruf(MONATE[m - 1], neu.length ? 'Jetzt frei: ' + neu.join(', ') : '', '', 1700); Ton.achtel = Math.max(.155, Ton.achtel - .004); }
    hinweise();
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
  if (o.t === 'pilz') { G.pilze++; G.kette = G.t - (G.ketteT || 0) < .7 ? G.kette + 1 : 0; G.ketteT = G.t; G.punkte += 10 * G.mal; Ton.spiel('pilz', G.kette); funke(o.x, o.y + .5, o.s, '#ffe07a', .1, 3); funke(o.x, o.y + .5, o.s, '#ffffff', .08, 3); }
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
    if (o.t === 'quer' || o.t === 'stamm' && d < 1) t = 'hoch'; else if (o.t === 'ast' || o.t === 'schranken' && d < 1) t = 'runter'; else if (['sucher', 'kuh', 'traktor', 'stoss'].includes(o.t) && d < 1 && !G.dinge.some(q => q.t === 'rampe' && q.x === o.x && q.s > G.s - 4 && q.s < o.s)) t = 'seite'; if (t) break; }
  if (!t) { const o = ziel(); if (o?.t === 'wild' && istfrei(o)) t = 'tipp'; }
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
function zeigFrei() { const f = $('sl-frei'), b = document.createElement('b'); b.textContent = MONATE[G.monat - 1] + ' frei'; f.replaceChildren(b, ...G.frei.map(a => bild(a, 32, 25))); f.setAttribute('aria-label', MONATE[G.monat - 1] + ' frei: ' + G.frei.map(a => WILD[a].n).join(', ')); }
/* Zahlen und Sprechblasen hängen an einem Ort in der Welt */
function flieg(t, x, y, s, art, dauer = 1.1) { const e = document.createElement('span'); e.className = art; e.textContent = t; $('sl-flug').append(e); G.flug.push({e, x, y, s, t: 0, dauer, steigt: art !== 'blase'}); }
const sag = (o, t, dauer = 1.7) => { for (const f of G.flug) if (f.o === o) f.t = 99; flieg(t, o.x, 2.15, o.s, 'blase', dauer); G.flug.at(-1).o = o; };

/* ---------- Bild ---------- */
const F = {b: 0, h: 0, fein: 2, n: 0, zeit: 0, v: null, bieg: [0, 0], lose: new Float32Array(170 * 54), zahl: 0};
function messe() { const c = $('sl-bild'), d = Math.min(devicePixelRatio || 1, F.fein); F.b = c.clientWidth; F.h = c.clientHeight; const b = Math.round(F.b * d), h = Math.round(F.h * d); if (c.width !== b || c.height !== h) { c.width = b; c.height = h; } }
const ort = (x, y, s) => { const z = -(s - G.s), q = z * z, p = mal4(F.v, x + F.bieg[0] * q, y - F.bieg[1] * q, z); return p[3] < .4 ? null : [(p[0] / p[3] + 1) / 2 * F.b, (1 - p[1] / p[3]) / 2 * F.h, p[3]]; };
/* Loses: kleine Vierecke zur Kamera, alle in einem Zug */
function flocke(x, y, z, g, f) { const i = F.zahl * 54; if (i + 54 > F.lose.length) return; F.zahl++; const e = [[-g, 0], [0, -g], [g, 0], [-g, 0], [g, 0], [0, g]]; for (let j = 0; j < 6; j++) F.lose.set([x + e[j][0], y + e[j][1], z, 0, 1, 0, f[0], f[1], f[2]], i + j * 9); }
function zeigLose() { if (!F.zahl) return; const gl = D.gl, u = D.haupt.u; gl.bindBuffer(gl.ARRAY_BUFFER, D.lose); gl.bufferData(gl.ARRAY_BUFFER, F.lose.subarray(0, F.zahl * 54), gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); D.jetzt = null; gl.uniformMatrix4fv(u.m, false, EINS); gl.uniform4fv(u.t, OHNE); gl.uniform1f(u.al, 1); gl.drawArrays(gl.TRIANGLES, 0, F.zahl * 6); F.zahl = 0; }
function maltier(f, x, y, z, ry, {ph = 0, renn = false, rz = 0, g = 1, tint = OHNE, geh = false} = {}) {
  const G_ = (f.g || 1) * g, hub = renn ? Math.abs(Math.sin(ph)) * .14 : 0, m = mat(x, y + hub * G_, z, ry, renn ? Math.sin(ph) * .13 : 0, rz, G_); zeig(f.leib, m, tint);
  const b = (n, h, s, w) => zeig(n, mul(m, mat(h[0] * s, h[1], h[2], 0, w)), tint), a = renn ? 1 : geh ? .5 : 0;
  if (f.zwei) { b(f.vorn, f.v, 1, Math.sin(ph) * a * .8); b(f.vorn, f.v, -1, -Math.sin(ph) * a * .8); return; }
  const q = f.hops ? .25 : .55; b(f.vorn, f.v, 1, Math.sin(ph) * a); b(f.vorn, f.v, -1, Math.sin(ph + (renn ? q : Math.PI)) * a); b(f.hinten, f.h, 1, Math.sin(ph + Math.PI) * a); b(f.hinten, f.h, -1, Math.sin(ph + Math.PI + (renn ? q : Math.PI)) * a);
}
function maljaeger() {
  const steht = G.art === 'start', fang = G.art === 'gefangen', ph = G.s * 1.9, tint = G.t < G.schutz && !fang ? [1, 1, 1, .32 + .28 * Math.sin(G.t * 22)] : G.brot > 0 ? [1, .8, .3, .28 + .12 * Math.sin(G.t * 12)] : OHNE, rolle = G.duck > 0 ? 1 - G.duck / ROLLE : 0, lenk = klemm(G.spur * SPUR - G.x, -1, 1), a = steht ? 0 : klemm(G.v / 7, 0, 1);
  const hub = steht ? Math.sin(G.t * 2) * .012 : G.luft ? 0 : Math.abs(Math.sin(ph)) * .1 * a; let m;
  if (G.duck > 0) m = mul(mat(G.x, G.y + .5, 0, -lenk * .3, -rolle * KREIS, 0, .92), mat(0, -.28, 0)); else m = mat(G.x, G.y + .92 + hub, 0, -lenk * .35 + (fang ? G.t * 7 : 0), steht ? 0 : fang ? (G.ende - G.t) * 2.5 : -.13 * a, -lenk * .2);
  const k = G.duck > 0; zeig(form('rumpf'), m, tint); zeig(form('kopf'), mul(m, mat(0, .6, k ? -.1 : 0, steht ? Math.sin(G.t * .7) * .35 : 0, k ? -.7 : .1 * a)), tint);
  const schuss = G.schuss > 0;
  for (const s of [-1, 1]) {
    const w = Math.sin(ph) * s; let arm = -w * .95 * a, ob = w * 1.05 * a, un = -(.25 + Math.max(0, -Math.cos(ph) * s) * 1.25) * a, sp = .12;
    if (steht) { arm = .05 + Math.sin(G.t * 2) * .02; ob = 0; un = 0; } if (G.luft) { arm = s > 0 ? 1.5 : .8; sp = .5; ob = s > 0 ? 1.1 : -.35; un = s > 0 ? -1.2 : -.7; } if (k) { arm = 1.1; ob = 1.75; un = -2; } if (schuss && !k) { arm = 1.35; sp = -.25; } if (fang) { arm = 2.6; sp = .6; ob = s * .7; un = -.5; }
    zeig(form('arm'), mul(m, mat(s * .27, .5, 0, 0, arm, s * sp)), tint); const o = mul(m, mat(s * .11, 0, 0, 0, ob)); zeig(form('schenkel'), o, tint); zeig(form('wade'), mul(o, mat(0, -.44, 0, 0, un)), tint);
  }
  if (schuss && !k) { zeig(form('gewehr'), mul(m, mat(.1, .5, -.42, 0, .13 + Math.max(0, G.schuss - .22) * 1.5)), tint); if (G.schuss > .27) zeig(form('blitz'), mul(m, mat(.1, .64, -1.32, 0, 0, G.t * 9, 1.2)), [1, .9, .5, .5]); } else zeig(form('gewehr'), mul(m, mat(.1, .42, .36, 0, 1.25, .6)), tint);
}
const DREH = w => { const c = Math.cos(w), s = Math.sin(w), a = (1 - c) / 3, b = Math.sqrt(1 / 3) * s; return [c + a, a + b, a - b, a - b, c + a, a + b, a + b, a - b, c + a]; };
const stueckbei = i => stueck(jahreszeit(monatbei(i * LANG + 12)), (i * 7 + G.saat + (i * i * 3)) % 6 + (((i * 7 + G.saat + (i * i * 3)) % 6) < 0 ? 6 : 0));
function zeichne() {
  const gl = D.gl; if (D.weg || gl.isContextLost()) return; const c = $('sl-bild'), asp = F.b / F.h, L = lichtbei(G.s / 300), u = D.haupt.u, kam = G.kam * G.kam * (3 - 2 * G.kam);
  /* Kamera: am Anfang von vorne, dann schwenkt sie hinter den Jäger */
  const wi = misch(2.72, 0, kam), ra = misch(asp < 1 ? 5.6 : 6.4, 7.5, kam), wa = G.wackel * Math.sin(G.t * 46) * .22, von = [misch(0, G.x * .74, kam) + Math.sin(wi) * ra + wa, misch(1.75, 4.3 + G.y * .5, kam), Math.cos(wi) * ra], nach = [misch(asp < 1 ? .15 : -1.6, G.x * .84, kam), misch(asp < 1 ? .35 : .9, 1.75 + G.y * .5, kam), misch(.4, -6, kam)];
  const v = F.v = linse(von, nach, asp < .7 ? misch(1.2, 1.1, kam) : asp < 1.2 ? 1.02 : .86, asp), bx = (.0009 * Math.sin(G.s / 83) + .0005 * Math.sin(G.s / 37)) * kam; F.bieg = [bx, .0017];
  gl.viewport(0, 0, c.width, c.height); gl.disable(gl.BLEND);
  let h = -1; const hin = kam > .5 ? -1 : 1; for (let z = 0; z < 115; z += 5) { const p = mal4(v, bx * z * z, -.0017 * z * z, hin * z); if (p[3] > .5) h = Math.max(h, p[1] / p[3]); }
  const zeit = jahreszeit(G.monat), fa = G.rausch > 0 && !sanft ? DREH(Math.sin(Math.min(1, G.rausch, (4 - G.rausch) * 2) * Math.PI / 2) * (1.6 + Math.sin(G.t * 2.2) * 1.3)) : DREH(0);
  /* Himmel */
  gl.depthMask(false); gl.disable(gl.DEPTH_TEST); gl.useProgram(D.himmel.p); gl.bindBuffer(gl.ARRAY_BUFFER, D.ecken); gl.enableVertexAttribArray(0); gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); D.jetzt = null;
  const q = D.himmel.u, huegel = LAND[zeit].h.map((f, j) => rgb(f).map((x, i) => misch(x * misch(1, L.li[i], .6), L.ho[i], j ? .3 : .5))); gl.uniform3fv(q.ob, L.ob); gl.uniform3fv(q.un, L.un); gl.uniform3fv(q.ho, L.ho); gl.uniform3fv(q.h1, huegel[0]); gl.uniform3fv(q.h2, huegel[1]); gl.uniform3fv(q.sf, L.sf); gl.uniform4f(q.k, h, asp, 2 + G.s * .002 + bx * 900, L.st); gl.uniform2f(q.so, Math.min(.32, asp * .6) - bx * 120, h + .25 + L.sy * .55); gl.uniformMatrix3fv(q.fa, false, fa); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.useProgram(D.haupt.p); for (let i = 0; i < 3; i++) gl.enableVertexAttribArray(i);
  gl.uniformMatrix4fv(u.v, false, v); gl.uniform2f(u.b, bx, .0017); gl.uniform2f(u.w, 42, 112); gl.uniform3fv(u.li, L.li); gl.uniform3fv(u.sc, L.sc); gl.uniform3fv(u.so, einheit(L.so)); gl.uniform3fv(u.ho, L.ho); gl.uniformMatrix3fv(u.fa, false, fa); D.mal = 0;
  const i0 = Math.floor(G.s / LANG); for (let i = i0 - (kam < .6 ? 5 : 1); i <= i0 + (kam < .6 ? 1 : 4); i++) zeig(stueckbei(i), mat(0, 0, G.s - i * LANG));
  /* Dinge */
  const schatten = [], sch = (x, y, z, a, b = a * .7) => schatten.push([x, y + .03, z, a, b]), ringe = [], dran = G.art === 'lauf' ? ziel() : null;
  for (const o of G.dinge) {
    const z = G.s - o.s; if (z < -118 || z > 9 + (o.l || 0)) continue; const dreh = o.flieg && !o.flieg.lauf && !o.flieg.korb ? o.z * 6 : 0, schweb = .12 + Math.sin(G.t * 3 + o.s) * .06;
    switch (o.t) {
      case 'pilz': zeig(form(o.form), mat(o.x, o.y + schweb, z, G.t * 2.4 + o.s * .3, 0, 0, 1.45)); sch(o.x, o.y > 1.5 ? STOSS : 0, z, .3); break;
      case 'fliegen': zeig(form('fliegen'), mat(o.x, 0, z, o.s, 0, 0, 1.6)); sch(o.x, 0, z, .42); break;
      case 'patronen': case 'brot': zeig(form(o.t), mat(o.x, .35 + schweb, z, G.t * 2.2, 0, 0, 1.9)); sch(o.x, 0, z, .5); break;
      case 'waldi': maltier(form('dackel'), o.x, 0, z, o.flieg ? (o.flieg.vx > 0 ? -1.2 : 1.2) : Math.PI + .5, {ph: G.t * 14, renn: !!o.flieg, g: 1.35}); sch(o.x, 0, z, .45, .7); if (!o.flieg) zeig(form('ring'), mat(o.x, .55, z, 0, 0, G.t, .95), [1, .88, .35, 1]); break;
      case 'wild': {
        const f = o.f, tot = o.liegt != null, k = tot ? Math.min(1, o.liegt * 3.6) : 0, ry = o.wie === 'flieht' ? klemm(((o.ziel ?? o.x) - o.x), -1, 1) * -.5 : -o.dir * Math.PI / 2 + (o.wie === 'weg' ? o.dir * .6 : o.wie === 'steht' ? o.dir * .25 : 0);
        maltier(f, o.x, tot ? Math.sin(k * Math.PI) * .5 + k * .12 : 0, z, ry, {ph: o.ph, renn: o.renn && !tot, rz: k * 1.5}); sch(o.x, 0, z, .55 * (f.weite || 1), o.wie === 'flieht' ? .9 * (f.weite || 1) : .4);
        if (o.art === 'bache') for (let i = 0; i < 3; i++) { const e = 1.5 + i * .75; maltier(form('frischling'), o.wie === 'flieht' ? o.x + (i - 1) * .4 : o.x - o.dir * e, 0, o.wie === 'flieht' ? z + e * .8 : z + (i % 2) * .4, ry, {ph: o.ph * 2 + i, renn: o.renn, g: 1.2}); }
        if (!tot && G.art === 'lauf' && istfrei(o) && z < -3) ringe.push([o.x, (f.hoch || 1) * .72, z, .62 + .42 * (f.weite || 1), o === dran]); break; }
      case 'sucher': zeig(form('sucher', o.frau, o.auf || !!o.flieg?.korb), mat(o.x, o.y, z, o.dreh + Math.sin(o.z * 2) * .12, dreh)); sch(o.x, 0, z, .5); break;
      case 'kuh': maltier(form('kuh'), o.x, o.y, z, -o.dir * Math.PI / 2, {ph: 0, rz: dreh}); sch(o.x, 0, z, 1.1, .5); break;
      case 'traktor': zeig(form('traktor'), mat(o.x, o.y + Math.abs(Math.sin(o.z * 17)) * .03, z, 0, dreh)); sch(o.x, 0, z, 1, 1.9); break;
      case 'stamm': zeig(form('stamm', 1.8), mat(o.x, o.y, z, 0, dreh)); sch(o.x, 0, z + .1, 1, .5); break; case 'quer': zeig(form('stamm', 7), mat(0, o.y, z, 0, dreh)); sch(0, 0, z + .1, 3.6, .5); break;
      case 'ast': zeig(form('ast'), mat(0, o.y, z, 0, dreh)); sch(0, 0, z + .1, 4, .45); break; case 'schranken': zeig(form('schranken'), mat(o.x, o.y, z, 0, dreh)); sch(o.x, 0, z, 1, .25); break;
      case 'stoss': zeig(form('stoss', o.l), mat(o.x, 0, z)); break; case 'rampe': zeig(form('rampe'), mat(o.x, 0, z)); break;
    }
  }
  maljaeger(); const unten = G.art === 'start' ? 0 : boden(); sch(G.x, unten, 0, .42 * (1 - klemm((G.y - unten) / 5, 0, .5)), .36);
  if (G.waldi > 0) { const x = G.x + (G.x > 1 ? -1 : 1); maltier(form('dackel'), x, unten, -1.3, 0, {ph: G.s * 3.4, renn: true, g: 1.2}); sch(x, unten, -1.3, .25, .55); }
  if (G.sau < 9.5 || kam < 1) { const st = G.art === 'start', x = st ? 1.5 : G.saux, z = st ? 3.1 : G.sau; maltier(form('sau', 'bache'), x, 0, z, st ? .35 : klemm(G.x - G.saux, -1, 1) * -.3, {ph: st ? 0 : G.s * 2.2, renn: !st, g: 1.25}); sch(x, 0, z, .5, 1); if (!st && G.t % .1 < .02 && !sanft) funke(x, .1, G.s - z - .6, '#d9c3a0', .12, 1.5); }
  if (G.strahl) { const a = G.x + .1, e = G.strahl, l = e.r; zeig(form('strahl'), mat(a, G.y + 1.5, -1, Math.atan2(a - e.x, l), Math.atan2(e.y - G.y - 1.5, l), 0, 1, 1, l), [1, .93, .6, 1]); }
  /* Loses und Wetter */
  for (const p of G.teile) flocke(p.x, p.y, G.s - p.s, p.g * Math.min(1, p.t * 4), p.f);
  const nass = G.s < MONATSLANG && G.nass === 'regen' ? 'regen' : zeit; if (!sanft) for (let i = 0, n = {winter: 80, herbst: 26, fruehling: 22, sommer: 14, regen: 70}[nass]; i < n; i++) { const r = k => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return x - Math.floor(x); }, fall = {winter: 1.7, herbst: 1.1, fruehling: .8, sommer: .2, regen: 15}[nass] * (.7 + r(4) * .6), y = ((r(1) * 8 - G.t * fall) % 8 + 8) % 8, z = ((r(2) * 26 + G.s * .8) % 26) - 24, x = (r(3) - .5) * 15 + G.x * .7 + Math.sin(G.t * 1.3 + i) * (nass === 'regen' ? 0 : .6); flocke(x, y, z, nass === 'regen' ? .025 : nass === 'winter' ? .05 + r(5) * .04 : .06 + r(5) * .04, {winter: [1, 1, 1], regen: [.75, .87, .98], herbst: rgb(['#f0922e', '#e0602a', '#f4bf3f'][i % 3]), fruehling: rgb(i % 2 ? '#ffd3e2' : '#ffffff'), sommer: rgb('#fff6b0')}[nass]); }
  zeigLose();
  /* Schatten und Ringe zuletzt */
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); for (const [x, y, z, a, b] of schatten) zeig(form('schatten'), mat(x, y, z, 0, 0, 0, a, 1, b), OHNE, .3);
  gl.disable(gl.DEPTH_TEST); for (const [x, y, z, g, an] of ringe) zeig(form('ring'), mat(x, y, z, 0, 0, an ? G.t * 2.5 : 0, g * (an ? 1.12 + .07 * Math.sin(G.t * 11) : 1)), an ? [1, .38, .08, 1] : [1, 1, 1, 1], an ? 1 : .8); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
}
function zeichneFlug(dt) { for (const f of G.flug) { f.t += dt; const p = f.t < f.dauer && ort(f.o ? f.o.x : f.x, f.y + (f.steigt ? f.t * 1.5 : 0), f.o ? f.o.s : f.s); if (!p) { f.e.remove(); f.weg = true; continue; } const b = f.b ??= f.e.offsetWidth; f.e.style.transform = `translate(${klemm(p[0] - b / 2, 6, F.b - b - 6).toFixed(1)}px,${klemm(p[1] - 30, 150, F.h - 60).toFixed(1)}px)`; f.e.style.opacity = klemm((f.dauer - f.t) * 4, 0, 1); } G.flug = G.flug.filter(f => !f.weg); }
function laufe() { cancelAnimationFrame(bildlauf); zuletzt = performance.now(); bildlauf = requestAnimationFrame(takt); }
function takt(jetzt) {
  bildlauf = 0; if (!G || G.pause || wurzel.hidden) return; let dt = Math.max(0, (jetzt - zuletzt) / 1000); zuletzt = jetzt;
  F.zeit += dt; if (++F.n === 90) { if (F.zeit / 90 > .026 && F.fein > 1) { F.fein -= .5; messe(); } F.n = F.zeit = 0; }
  dt = Math.min(.05, dt); rechne(dt); if (!G || G.pause || G.art === 'fertig') return;
  /* nächste Jahreszeit nach und nach vorbereiten, damit beim Wechsel nichts ruckelt */
  if (F.n % 12 === 5) for (let k = 0; k < 2; k++) { const z = jahreszeit(monatbei(G.s + k * 3 * MONATSLANG)), nr = [0, 1, 2, 3, 4, 5].find(i => !STUECKE.has(z + i)); if (nr != null) { binde(stueck(z, nr)); break; } }
  zeichne(); zeichneFlug(dt); bildlauf = requestAnimationFrame(takt);
}

/* ---------- Start, Pause, Ende ---------- */
function zurStartseite() {
  neuerStand(); Ton.musik(false); Ton.achtel = .2; for (const n of ['sl-hud', 'sl-ende', 'sl-halt']) $(n).hidden = true; $('sl-start').hidden = false; $('sl-flug').replaceChildren();
  const r = Object.entries(O.best()).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]); $('sl-best').innerHTML = ''; $('sl-best').append(Object.assign(document.createElement('b'), {textContent: r.length ? 'Bestleistung: ' + r.map(([w, v]) => `${O.namen[w]} ${zahl(v)}`).join(', ') : 'Du hast eine Bache verärgert. Jetzt hilft nur noch laufen.'}));
  messe(); laufe();
}
function halte() { if (!laeuft()) return; G.pause = true; cancelAnimationFrame(bildlauf); Ton.musik(false); Ton.ruhe(); $('sl-halt').hidden = false; $('sl-weiter').focus({preventScroll: true}); }
function weiter() { if (!G?.pause) return; G.pause = false; $('sl-halt').hidden = true; Ton.start(); Ton.musik(true); messe(); laufe(); }
function zeigEnde() {
  const g = G, punkte = Math.max(0, Math.round(g.punkte)), rekord = O.fertig(punkte) && punkte > 0; g.art = 'fertig'; cancelAnimationFrame(bildlauf); $('sl-hud').hidden = true; $('sl-flug').replaceChildren(); g.flug = [];
  $('sl-grund').textContent = g.grund; $('sl-summe').textContent = zahl(g.punkte);
  const andere = Object.entries(O.best()).filter(([w, v]) => w !== O.ich && v > 0).map(([w, v]) => [O.namen[w], v]).sort((a, b) => b[1] - a[1])[0];
  $('sl-rang').innerHTML = ''; $('sl-rang').append(Object.assign(document.createElement('b'), {textContent: RAENGE.find(r => g.punkte >= r[0])[1] + (rekord ? '. Neue Bestleistung!' : '.')}), ' ' + (andere ? punkte > andere[1] ? `Damit bist du vor ${andere[0]} (${zahl(andere[1])}).` : `${andere[0]} liegt mit ${zahl(andere[1])} vorne.` : rekord ? '' : `Deine Bestleistung: ${zahl(O.best()[O.ich] || 0)}`));
  $('sl-bilanz').textContent = `${zahl(g.s)} Meter, ${zahl(g.pilze)} Schwammerl, bis ${MONATE[g.monat - 1]} gekommen`;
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
  const tonknopf = () => { $('sl-ton').innerHTML = TONBILD(Ton.an); $('sl-ton').setAttribute('aria-label', Ton.an ? 'Ton ausschalten' : 'Ton einschalten'); }; baue.ton = tonknopf;
  $('sl-ton').onclick = () => { Ton.an = !Ton.an; O.merkeTon(Ton.an); if (Ton.an) { Ton.start(); Ton.musik(laeuft()); } else { Ton.musik(false); Ton.ruhe(); } tonknopf(); };
  $('sl-los').onclick = beginne; $('sl-nochmal').onclick = () => { neuerStand(); G.kam = .999; beginne(); }; $('sl-heim').onclick = $('sl-zu').onclick = schliesse;
  $('sl-pause').onclick = halte; $('sl-weiter').onclick = weiter; $('sl-abbruch').onclick = () => { G.pause = false; $('sl-halt').hidden = true; G.grund = 'Lauf beendet'; zeigEnde(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) halte(); else if (G && !G.pause && !wurzel.hidden && G.art !== 'fertig') laufe(); }); addEventListener('pagehide', halte);
  addEventListener('resize', () => { if (wurzel.hidden || !G) return; messe(); zeichne(); });
  return glAuf(c);
}
window.JagdSpiel = {
  /* o: heute, frei(gruppe, name, datum), nass, ich, namen, best(), fertig(punkte) → neue Bestleistung?, ton, merkeTon(an), zu() */
  oeffne(o) { O = o; if (!wurzel && !baue()) { wurzel.remove(); wurzel = null; o.zu(); o.geht(); return; } Ton.an = o.ton !== false; baue.ton(); wurzel.hidden = false; zurStartseite(); },
  get offen() { return !!wurzel && !wurzel.hidden; },
  get stand() { return G; },
};
}

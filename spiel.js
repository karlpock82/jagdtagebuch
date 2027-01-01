/* Letztes Büchsenlicht: das Ansitz-Spiel im Jagdtagebuch.
   Läuft ganz am Gerät, ohne Netz und ohne Bilddateien: Wild, Landschaft und Töne entstehen hier im Programm.
   app.js ruft JagdSpiel.oeffne(...) auf und gibt den Tag mit (Schusszeiten, Wind, Mond, Niederschlag, Bestleistungen). */
'use strict';
{
const KREIS = Math.PI * 2;
const klemm = (x, a, b) => Math.max(a, Math.min(b, x)), misch = (a, b, t) => a + (b - a) * t;
const zuf = (a, b) => a + Math.random() * (b - a), eins = l => l[Math.random() * l.length | 0];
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
function zonenVier(b, z) {
  const {o, u, auf, ab} = b.hals, mx = (o[0] + u[0]) / 2, my = (o[1] + u[1]) / 2, kx = misch(auf[0], ab[0], z.kopf), ky = misch(auf[1], ab[1], z.kopf), r = b.kopf.r;
  return {blatt: b.blatt, leib: [b.leib, [kx + r * .6, ky, r * 1.25, r], [(mx + kx) / 2, (my + ky) / 2, r, r]]};
}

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
const ZONEN = {
  hase: z => z.gang > .15 ? zonenVier(hasenlauf, z) : {blatt: [9, -20, 7], leib: [[-2, -16, 19, 16], [14, -38, 9, 8]]},
  storch: () => ({blatt: [8, -56, 8], leib: [[-3, -54, 30, 13], [26, -90, 9, 18]]}), uhu: () => ({blatt: [0, -136, 9], leib: [[0, -140, 17, 30]]}),
  sucher: z => ({blatt: [0, 0, 0], leib: z.beuge > .5 ? [[8, -55, 46, 42]] : [[2, -95, 24, 85]]}),
};
ZONEN.raurackl = ZONEN.hase; ZONEN.reiher = ZONEN.storch;
const ruhe = (x = {}) => ({ph: 0, gang: 0, renn: false, kopf: 0, lieg: 0, t: 0, m: 7, beuge: 0, ...x});
/* Zeichnet ein Stück mit den Füßen am Ursprung, Maße in Zentimetern */
function malWild(c, art, z) {
  const w = WILD[art], g = w.g || 1;
  c.save(); if (g !== 1) c.scale(g, g);
  if (w.mal) w.mal(c, z); else vierbeiner(c, BAU[art], z);
  if (art === 'bache') for (let i = 0; i < 4; i++) { c.save(); c.translate(-128 - i * 46 + Math.sin(z.t * 1.3 + i * 2) * 7, (i % 2) * 5); vierbeiner(c, BAU.frischling, {...z, ph: z.ph * 2.4 + i * .37, t: z.t + i * 1.7, kopf: z.gang > .3 ? 0 : (i % 2 ? z.kopf : 1 - z.kopf)}); c.restore(); }
  c.restore();
}
function zonen(art, z) {
  const g = WILD[art].g || 1, r = ZONEN[art] ? ZONEN[art](z) : zonenVier(BAU[art], z), leib = [...r.leib];
  if (art === 'bache') leib.push([-190, -18, 85, 20]);
  return {blatt: r.blatt.map(x => x * g), leib: leib.map(e => e.map(x => x * g))};
}
/* Kleines Bild für Listen */
function portrait(c, art, b, h, m, boden = .94) {
  const w = WILD[art], hoch = {rehbock: 138, rehgeiss: 122, hirsch: 290, keiler: 120, ueberlaeufer: 88, fuchs: 64, dachs: 46, schakal: 78, hase: 68, raurackl: 68, sucher: 190, luchs: 112, wolf: 126}[art] || 150, links = {fuchs: 84, dachs: 52, hirsch: 95, keiler: 90, ueberlaeufer: 64, hase: 24, raurackl: 40, sucher: 40, schakal: 60, wolf: 90}[art] || 52, breit = links + ({hirsch: 142, keiler: 138, ueberlaeufer: 100, fuchs: 58, dachs: 64, hase: 28, raurackl: 28, sucher: 50, schakal: 74, wolf: 118}[art] || 74);
  const k = Math.min(b / breit, h * boden / hoch);
  c.save(); c.translate((b - breit * k) / 2 + links * k, h * boden); c.scale(k, k); malWild(c, art, ruhe({m, kopf: 0, t: .4})); c.restore();
}

/* ---------- Landschaft ----------
   Welt 1560 × 600, darüber hinaus an jeder Seite ein Rand zum Hereinziehen. Vier Bahnen von hinten nach vorne. */
const WB = 1560, WH = 600, RAND = 660;
const TANNE = new Path2D('M30 0C32 12 38 24 46 32 42 34 40 34 38 33 42 46 48 56 55 64 50 66 46 66 43 64 47 80 53 90 60 100 48 105 38 105 34 103V120H26V103C22 105 12 105 0 100 7 90 13 80 17 64 14 66 10 66 5 64 12 56 18 46 22 33 20 34 18 34 14 32 22 24 28 12 30 0Z');
const TSCHNEE = new Path2D('M30 0C32 12 38 24 46 32 41 29 37 27 33 30 29 25 25 30 14 32 22 24 28 12 30 0ZM38 33C42 46 48 56 55 64 48 59 43 56 37 60 31 54 24 59 17 64 16 60 20 45 22 33 27 38 33 38 38 33ZM43 64C47 80 53 90 60 100 50 94 44 92 37 96 30 90 22 94 12 97 14 84 16 74 17 64 26 70 35 70 43 64Z');
const kamm = x => 300 - 96 * Math.exp(-(((x - 1070) / 215) ** 2));
const wiese1 = x => 322 + 5 * Math.sin(x / 190 + 1), wiese2 = x => 390 + 9 * Math.sin(x / 240), wiese3 = x => 482 + 11 * Math.sin(x / 300 + 2);
const BAHN = [{s: .36, y: x => kamm(x) + 1.5, wind: 3}, {s: .47, y: x => wiese1(x) + 17, wind: 2.5}, {s: .67, y: x => wiese2(x) + 44, wind: 1.6}, {s: .9, y: x => wiese3(x) + 68, wind: 0.9}];
/* Dickungen, in denen Wild verschwindet und herauskommt */
const DICKUNG = [[1, 215, 120, 46], [1, 890, 112, 42], [1, 1285, 124, 50], [2, 505, 180, 74], [2, 1105, 168, 68], [3, 130, 270, 112], [3, 1000, 250, 106]];
const LAND = {
  winter: {berg: '#b9c3cc', huegel: '#8fa1a8', wald: ['#4d645f', '#3d5450', '#2f4542'], kamm: ['#f4f5f3', '#dfe6e8'], wiese: [['#eceff0', '#d8e0e4'], ['#e3e9ec', '#ccd7dd'], ['#dce4e8', '#b6c4cc']], busch: ['#6a5648', '#4c3c32', '#846d5b'], halm: ['#b39a6b', '#8d7853', '#c9b488'], laub: null, vorn: '#a9b8bf', schnee: '#fbfcfb'},
  fruehling: {berg: '#b9b0a9', huegel: '#88a58a', wald: ['#4b7a58', '#3c684c', '#2d5440'], kamm: ['#b3c676', '#9ab565'], wiese: [['#accb70', '#96ba60'], ['#93b95a', '#7ea64e'], ['#7ba44b', '#5c863d']], busch: ['#5b8a49', '#437038', '#86b25f'], halm: ['#6f9a40', '#a2bd57', '#4c7432'], laub: ['#7fae55', '#9cc466', '#e9dfe0'], vorn: '#4c7534', blume: ['#f6f2dc', '#f2cf4a']},
  sommer: {berg: '#c2b0a2', huegel: '#8a9f80', wald: ['#456c52', '#375a46', '#29473a'], kamm: ['#c6b771', '#aea864'], wiese: [['#bfb169', '#a7a55d'], ['#a3a75a', '#8a974f'], ['#87964c', '#647a3d']], busch: ['#51763f', '#3c5e35', '#739250'], halm: ['#8d8a45', '#b3a255', '#5f7038'], laub: ['#4f7642', '#66894a', '#3f6539'], vorn: '#566b34', ballen: true, blume: ['#d6573a', '#f4ecd6']},
  herbst: {berg: '#b5a7a2', huegel: '#8d9278', wald: ['#4a6350', '#3a5343', '#2b4237'], kamm: ['#c0a765', '#a8975a'], wiese: [['#b9a561', '#a39556'], ['#a69752', '#8c8548'], ['#8d8447', '#686b3a']], busch: ['#a0602f', '#7a4526', '#c98736'], halm: ['#a08a48', '#c2a65c', '#6f6a38'], laub: ['#c9772c', '#b1511f', '#dca43c'], vorn: '#5d6235', blume: ['#8a4b25', '#a4622f']},
};
const jahreszeit = m => m === 12 || m <= 2 ? 'winter' : m <= 5 ? 'fruehling' : m <= 8 ? 'sommer' : 'herbst';
/* Gleichbleibender Zufall, damit das Revier immer gleich aussieht */
const wuerfel = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/* Sammelt Formen gleicher Farbe in Streifen von 200 Einheiten, damit im Zielfernrohr nur das Sichtbare gezeichnet wird */
class Sammler {
  constructor() { this.m = new Map(); }
  nimm(x, farbe) { const s = Math.floor(x / 200), k = s + farbe; let e = this.m.get(k); if (!e) this.m.set(k, e = {x0: s * 200 - 130, x1: s * 200 + 330, f: farbe, p: new Path2D()}); return e.p; }
  alle() { return [...this.m.values()]; }
}
const LANDKARTE = new Map();
function baueLand(m) {
  const art = jahreszeit(m); if (LANDKARTE.has(art)) return LANDKARTE.get(art);
  const L = LAND[art], r = wuerfel(17), l = {art, L, ebenen: {}}, neu = n => l.ebenen[n] = new Sammler();
  const tanne = (s, x, y, h, f, schnee) => { const k = h / 120, b = k * (.8 + r() * .3); s.nimm(x, f).addPath(TANNE, new DOMMatrix([b, 0, 0, k, x - 30 * b, y - h])); if (schnee && L.schnee) s.nimm(x, L.schnee).addPath(TSCHNEE, new DOMMatrix([b, 0, 0, k, x - 30 * b, y - h])); };
  const rund = (p, x, y, a, b = a) => { p.moveTo(x + a, y); p.ellipse(x, y, a, b, 0, 0, KREIS); };
  const frei = x => x > 775 && x < 1352;
  const berge = [[-RAND, 236]]; for (let x = -RAND + 40; x < WB + RAND; x += 62) berge.push([x, 262 - 46 * Math.abs(Math.sin(x / 237 + 1.1)) - 20 * Math.abs(Math.sin(x / 91)) + (x > 760 && x < 1380 ? 34 : 0)]);
  l.berg = kurve([...berge, [WB + RAND + 40, 250]], false); l.berg.lineTo(WB + RAND + 40, WH); l.berg.lineTo(-RAND, WH);
  let s = neu('fern'); for (let x = -RAND; x < WB + RAND; x += 8 + r() * 7) tanne(s, x, 306, 42 + r() * 24 + 14 * Math.sin(x / 130) - (frei(x) ? 6 : 0), L.huegel);
  s = neu('wald');
  for (let x = -RAND; x < WB + RAND; x += 17 + r() * 12) if (!frei(x)) tanne(s, x, 326, 88 + r() * 44, L.wald[0], r() < .5);
  const reihe = []; for (let x = -RAND; x < WB + RAND; x += 25 + r() * 20) if (!frei(x)) reihe.push(x);
  for (const x of reihe) {
    if (L.laub && r() < .3 || !L.laub && r() < .1) {
      const h = 66 + r() * 34, y = wiese1(x) + 3, st = s.nimm(x, art === 'winter' ? '#5d5048' : '#5a4634'); st.rect(x - 2.2, y - h * .6, 4.4, h * .6);
      if (L.laub) { const f = L.laub[r() * 3 | 0]; for (let i = 0; i < 9; i++) rund(s.nimm(x, f), x + (r() - .5) * h * .55, y - h * (.5 + r() * .45), h * (.13 + r() * .1)); }
      else for (let i = 0; i < 9; i++) { const w = -1.57 + (i - 4) * .28, q = h * (.3 + r() * .2); st.moveTo(x - 1, y - h * .5); st.lineTo(x + Math.cos(w) * q, y - h * .5 + Math.sin(w) * q); st.lineTo(x + 1.4, y - h * .5); }
    } else tanne(s, x, wiese1(x) + 3, 92 + r() * 62, L.wald[1 + (r() * 2 | 0)], true);
  }
  for (const x of [748, 790, 1336, 1372]) tanne(s, x, wiese1(x) + 3, 118 + r() * 22, L.wald[2], true);
  const flaeche = f => { const p = [[-RAND - 40, f(-RAND - 40)]]; for (let x = -RAND; x <= WB + RAND; x += 50) p.push([x, f(x)]); const w = kurve(p, false); w.lineTo(WB + RAND, WH + 700); w.lineTo(-RAND - 40, WH + 700); w.closePath(); return w; };
  l.kamm = flaeche(kamm); l.wiesen = [wiese1, wiese2, wiese3].map(flaeche);
  /* Grasbüschel, Blumen und Mahdstreifen je Bahn, davor jeweils die Dickungen */
  [1, 2, 3].forEach(n => {
    const oben = [0, wiese1, wiese2, wiese3][n], unten = [0, wiese2, wiese3, () => WH + 30][n], k = BAHN[n].s, g = neu('gras' + n), b = neu('busch' + n);
    for (let i = 0, zahl = (art === 'winter' ? 245 : 800) * (n === 3 ? 1.3 : 1); i < zahl; i++) {
      const x = -RAND + r() * (WB + 2 * RAND), y = misch(oben(x) + 7, unten(x), r()), h = (7 + r() * 11) * k, p = g.nimm(x, L.halm[r() * 3 | 0]);
      for (let j = 0; j < 4; j++) { const dx = (j - 1.5) * 2.4 * k, q = dx * 1.8 + (r() - .5) * 4 * k; p.moveTo(x + dx - .7 * k, y); p.quadraticCurveTo(x + dx, y - h * .6, x + dx + q, y - h); p.quadraticCurveTo(x + dx + 1.2 * k, y - h * .5, x + dx + .8 * k, y); }
      if (L.blume && i % 9 === 0) rund(g.nimm(x, L.blume[i % 2]), x, y - h, 1.5 * k);
    }
    for (const [bahn, x, breit, hoch] of DICKUNG) if (bahn === n) {
      const y = BAHN[n].y(x) + 6 * k, teile = Array.from({length: 26}, () => { const t = r() * 2 - 1, a = hoch * (.17 + r() * .13); return [x + t * (breit / 2 - a), y - a * .6 - r() * (hoch * (1 - t * t * .62) - a * 1.5), a]; });
      const e = (f, tu) => { const p = new Path2D(); tu(p); b.m.set(x + f + Math.random(), {x0: x - breit, x1: x + breit, f, p}); };
      e(L.busch[1], p => { p.moveTo(x - breit / 2, y + 2); p.quadraticCurveTo(x, y - hoch * 1.1, x + breit / 2, y + 2); for (const [u, v, a] of teile) rund(p, u, v, a); });
      e(L.busch[0], p => { for (const [u, v, a] of teile) rund(p, u - a * .12, v - a * .2, a * .74); });
      e(L.busch[2], p => { for (const [u, v, a] of teile) for (let i = 0; i < 5; i++) { const w = r() * KREIS, q = r() * a * .6; rund(p, u + Math.cos(w) * q, v - a * .25 + Math.sin(w) * q, a * .13, a * .09); } });
      if (L.schnee) e(L.schnee, p => { for (const [u, v, a] of teile) if (v < y - hoch * .32) { p.moveTo(u - a * .8, v - a * .35); p.quadraticCurveTo(u, v - a * 1.5, u + a * .8, v - a * .35); p.quadraticCurveTo(u, v - a * .75, u - a * .8, v - a * .35); } });
      const q = b.nimm(x, L.halm[1]); for (let i = 0; i < 22; i++) { const u = x - breit / 2 + r() * breit, h = (16 + r() * 22) * k; q.moveTo(u - k, y + 5); q.quadraticCurveTo(u, y - h * .5, u + (r() - .5) * 14 * k, y - h); q.quadraticCurveTo(u + 1.5 * k, y - h * .4, u + k, y + 5); }
    }
  });
  /* Ganz vorne: hohes Gras, und die Wiese geht bis unter den Hochstand weiter */
  s = neu('vorn');
  for (let i = 0, zahl = art === 'winter' ? 260 : 900; i < zahl; i++) {
    const x = -RAND + r() * (WB + 2 * RAND), t = i / zahl, y = WH + 4 + 420 * t * t, k = 1.1 + t * .9, h = (9 + r() * 15) * k, p = s.nimm(x, i % 4 ? L.halm[r() * 3 | 0] : L.vorn);
    for (let j = 0; j < 5; j++) { const dx = (j - 2) * 2.6 * k, q = dx * 1.7 + (r() - .5) * 6 * k; p.moveTo(x + dx - .8 * k, y); p.quadraticCurveTo(x + dx, y - h * .6, x + dx + q, y - h); p.quadraticCurveTo(x + dx + 1.4 * k, y - h * .5, x + dx + .9 * k, y); }
    if (L.blume && i % 7 === 0) rund(s.nimm(x, L.blume[i % 2]), x, y - h, 1.7 * k);
  }
  LANDKARTE.set(art, l); return l;
}
/* Dinge in der Landschaft */
const DINGE = [
  {bahn: 1, x: 395, x0: 340, x1: 450, mal(c, l, y) { c.translate(395, y); c.scale(.46, .46); strich(c, '#4a3524', 7, [-36, 0, -32, -60, -27, -118], [36, 0, 32, -60, 27, -118]); strich(c, '#4a3524', 4, [-33, -30, 0, -60, 30, -92], [33, -30, 0, -60, -30, -92]); c.fillStyle = '#6d4f36'; c.fillRect(-38, -172, 76, 58); c.fillStyle = '#1d1510'; c.fillRect(-28, -160, 56, 22); c.fillStyle = l.L.schnee || '#3a2a1e'; c.beginPath(); c.moveTo(-50, -168); c.lineTo(46, -190); c.lineTo(50, -178); c.lineTo(-48, -158); c.fill(); }},
  {bahn: 2, x: 742, x0: 700, x1: 785, mal(c, l) { c.translate(742, wiese2(742) + 15); c.scale(.58, .58); c.fillStyle = '#a9a294'; c.fillRect(-20, -14, 40, 14); c.fillStyle = '#efe8da'; c.fillRect(-13, -92, 26, 80); c.fillRect(-20, -142, 40, 52); c.fillStyle = '#c9bfac'; c.fillRect(5, -92, 8, 80); c.fillRect(12, -142, 8, 52); c.fillStyle = '#31506e'; c.beginPath(); c.moveTo(-11, -100); c.lineTo(-11, -124); c.quadraticCurveTo(-1, -138, 8, -124); c.lineTo(8, -100); c.fill(); strich(c, '#f2d27a', 2, [-1.5, -126, -1.5, -115, -1.5, -104], [-7, -119, -1.5, -119, 4, -119]); c.fillStyle = l.L.schnee || '#7d3b28'; c.beginPath(); c.moveTo(-27, -140); c.lineTo(0, -168); c.lineTo(27, -140); c.fill(); strich(c, '#3b3128', 2.5, [0, -168, 0, -178, 0, -188], [-5, -181, 0, -181, 5, -181]); }},
  {bahn: 2, x: 1370, x0: 1310, x1: 1440, mal(c, l) {
    if (l.L.ballen) for (const [x, r] of [[1352, 23], [1402, 23]]) { const y = wiese2(x) + 26 - r + 6; punkt(c, x + 9, y, r, '#a98b45'); punkt(c, x, y, r, '#d3b45f'); for (let i = 1; i < 4; i++) { c.strokeStyle = '#a98b45'; c.lineWidth = 1.3; c.beginPath(); c.arc(x, y, r * i / 4, 0, KREIS); c.stroke(); } }
    else if (l.L.schnee) { c.translate(1372, wiese2(1372) + 28); c.scale(.6, .6); strich(c, '#4a3524', 6, [-44, 0, -42, -40, -40, -78], [44, 0, 42, -40, 40, -78]); c.fillStyle = '#b39a58'; c.beginPath(); c.moveTo(-36, -58); c.lineTo(36, -58); c.lineTo(14, -24); c.lineTo(-14, -24); c.fill(); strich(c, '#5d432c', 3.5, [-38, -58, -26, -40, -14, -22], [-20, -58, -13, -40, -6, -22], [0, -58, 0, -40, 0, -22], [20, -58, 13, -40, 6, -22], [38, -58, 26, -40, 14, -22]); c.fillStyle = l.L.schnee; c.beginPath(); c.moveTo(-58, -74); c.quadraticCurveTo(0, -118, 58, -74); c.lineTo(54, -68); c.quadraticCurveTo(0, -108, -54, -68); c.fill(); }
    else for (const x of [1345, 1385, 1425]) { const y = wiese2(x) + 30; c.fillStyle = '#5b4632'; c.fillRect(x - 2.5, y - 34, 5, 34); }
  }},
];
const farbe = (a, b, t) => { const z = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), u = z(a), v = z(b); return `rgb(${u.map((x, i) => Math.round(misch(x, v[i], t)))})`; };
/* Himmel von Abendsonne bis Nacht */
const HIMMEL = [[0, '#f2a78c', '#ffe6c0'], [.35, '#b9718d', '#fbb988'], [.65, '#4d4d80', '#d98a7c'], [1, '#0b1530', '#31507a']];
const himmel = t => { let i = 0; while (i < 2 && t > HIMMEL[i + 1][0]) i++; const [a, b] = [HIMMEL[i], HIMMEL[i + 1]], k = klemm((t - a[0]) / (b[0] - a[0]), 0, 1); return [farbe(a[1], b[1], k), farbe(a[2], b[2], k)]; };
const STERNE = (r => Array.from({length: 210}, () => [-RAND + r() * (WB + 2 * RAND), -480 + r() * 690, .5 + r() * .9, r() * 6]))(wuerfel(9));

/* Zeichnet die Welt: Mitte cx/cy, k Bildpunkte je Einheit. Erst das Gelände, dann Dunkelheit darüber, zuletzt der Himmel dahinter. */
const SCHICHT = {art: '', l: []};
function maleWelt(c, b, h, dpr, cx, cy, k, w, glas, merken) {
  const x0 = cx - b / 2 / k, y0 = cy - h / 2 / k, x1 = x0 + b / k, y1 = y0 + h / k, l = w.land, L = l.L, t = w.licht;
  c.setTransform(dpr * k, 0, 0, dpr * k, -x0 * dpr * k, -y0 * dpr * k); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(x0, y0, x1 - x0, y1 - y0);
  const zeig = n => { for (const e of l.ebenen[n].m.values()) if (e.x1 > x0 && e.x0 < x1) fuell(c, e.f, e.p); };
  const dunst = (y, u, a) => { const g = c.createLinearGradient(0, y, 0, u), f = t < .5 ? '255,226,196' : '150,170,200'; g.addColorStop(0, `rgba(${f},0)`); g.addColorStop(.6, `rgba(${f},${a})`); g.addColorStop(1, `rgba(${f},0)`); c.save(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = g; c.fillRect(x0, y, x1 - x0, u - y); c.restore(); };
  const boden = (p, [f, g], y, u) => { const v = c.createLinearGradient(0, y, 0, u); v.addColorStop(0, f); v.addColorStop(1, g); fuell(c, v, p); };
  const rand = t < .55 ? `rgba(255,212,160,${(.85 * (1 - t / .55)).toFixed(2)})` : `rgba(190,210,240,${(.3 * w.mond.licht * klemm((t - .6) * 3, 0, 1)).toFixed(2)})`;
  const stuecke = n => { for (const a of w.akteure) if (a.bahn === n) {
    const s = BAHN[n].s, y = BAHN[n].y(a.x), g = WILD[a.art].l * s * 1.6; if (a.x + g < x0 || a.x - g > x1) continue;
    c.save(); c.globalAlpha = a.sicht ?? 1; c.translate(a.x, y);
    if (n) { c.fillStyle = 'rgba(20,26,24,.2)'; c.beginPath(); c.ellipse(0, 0, WILD[a.art].l * s * .42, 5 * s, 0, 0, KREIS); c.fill(); }
    c.scale(a.dir * s, s); a.z.rand = rand; malWild(c, a.art, a.z); c.restore();
  } };
  const ding = n => { for (const d of DINGE) if (d.bahn === n && d.x1 > x0 && d.x0 < x1) { c.save(); d.mal(c, l, wiese1(d.x) + 8); c.restore(); } };
  const bruch = n => { for (const q of w.brueche) if (q.bahn === n && q.x > x0 - 30 && q.x < x1 + 30) { c.save(); c.translate(q.x, BAHN[n].y(q.x)); c.scale(BAHN[n].s, BAHN[n].s); c.rotate(-1.25); c.translate(-10, -12); c.scale(.42, .42); fuell(c, '#3f7d4b', TANNE); c.restore(); } };
  const art = [l.art, b, h, dpr, t < .5].join(), schicht = (i, tu) => {
    if (!merken) return tu();
    if (SCHICHT.art !== art) { SCHICHT.art = art; SCHICHT.l = []; }
    const haupt = c; let s = SCHICHT.l[i];
    if (!s) { s = SCHICHT.l[i] = document.createElement('canvas'); s.width = haupt.canvas.width; s.height = haupt.canvas.height; c = s.getContext('2d'); c.setTransform(haupt.getTransform()); tu(); c = haupt; }
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(s, 0, 0); c.restore();
  };
  const weit = y0 < 330;
  if (weit) { schicht(0, () => { fuell(c, L.berg, l.berg); zeig('fern'); dunst(200, 330, .55); boden(l.kamm, L.kamm, 204, 330); }); stuecke(0); }
  schicht(1, () => { if (weit) { zeig('wald'); dunst(250, 345, .3); } boden(l.wiesen[0], L.wiese[0], 318, 400); ding(1); zeig('gras1'); }); bruch(1); stuecke(1);
  schicht(2, () => { zeig('busch1'); boden(l.wiesen[1], L.wiese[1], 384, 490); ding(2); zeig('gras2'); }); bruch(2); stuecke(2);
  schicht(3, () => { zeig('busch2'); boden(l.wiesen[2], L.wiese[2], 474, 610); zeig('gras3'); }); bruch(3); stuecke(3);
  schicht(4, () => { zeig('busch3'); zeig('vorn'); });
  const nacht = klemm(t * .8, 0, .78) * (glas ? .62 : 1);
  c.globalCompositeOperation = 'source-atop'; c.fillStyle = `rgba(${Math.round(misch(70, 8, t))},${Math.round(misch(34, 17, t))},${Math.round(misch(48, 40, t))},${nacht.toFixed(3)})`; c.fillRect(x0, y0, x1 - x0, y1 - y0);
  /* Himmel, von vorne nach hinten */
  if (y0 < 330) {
    c.globalCompositeOperation = 'destination-over'; const [oben, unten] = himmel(t);
    c.globalAlpha = .5 * (1 - t * .6); for (const [x, y, a] of [[-420, 84, 190], [-130, 62, 160], [180, 92, 150], [520, 58, 210], [905, 104, 180], [1310, 70, 230], [1660, 110, 160], [1990, 76, 200]]) { c.fillStyle = t < .6 ? '#ffe9d2' : '#8d7f9c'; c.beginPath(); c.ellipse(x + w.t * 1.2, y, a, 5, -.02, 0, KREIS); c.ellipse(x + 60 + w.t * 1.2, y + 11, a * .7, 3.5, -.02, 0, KREIS); c.fill(); } c.globalAlpha = 1;
    const mx = 560, my = misch(215, 78, klemm(t * 1.1, 0, 1)), ma = klemm((t - .3) * 2.5, 0, 1);
    if (ma && !w.nass) { c.globalAlpha = ma; c.save(); c.translate(mx, my); const q = w.mond, r = 25, e = Math.max(.01, Math.abs(1 - 2 * q.licht) * r); if (!q.zu) c.scale(-1, 1); c.fillStyle = '#ffeebf'; c.beginPath(); c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); c.ellipse(0, 0, e, r, 0, Math.PI / 2, -Math.PI / 2, q.licht < .5); c.fill(); punkt(c, 0, 0, r, 'rgba(120,130,160,.35)'); c.restore(); c.globalAlpha = ma * .25 * w.mond.licht; punkt(c, mx, my, 60, '#ffeebf'); c.globalAlpha = 1; }
    if (t > .5 && !w.nass) for (const [x, y, r, p] of STERNE) if (x > x0 && x < x1) { c.globalAlpha = klemm((t - .5) * 2.2, 0, 1) * (.55 + .45 * Math.sin(w.t * 2 + p)); punkt(c, x, y, r, '#fff'); } c.globalAlpha = 1;
    const sy = misch(168, 330, klemm(t / .42, 0, 1)); if (sy < 325) { punkt(c, 420, sy, 30, '#fff3d6'); c.globalAlpha = .3; punkt(c, 420, sy, 58, '#fff0cc'); c.globalAlpha = .16; punkt(c, 420, sy, 105, '#fff0cc'); c.globalAlpha = 1; }
    const g = c.createLinearGradient(0, 20, 0, 300); g.addColorStop(0, oben); g.addColorStop(1, unten); c.fillStyle = g; c.fillRect(x0, y0, x1 - x0, y1 - y0);
  }
  c.globalCompositeOperation = 'source-over';
  /* Schneefall oder Regen */
  if (w.nass) { const schnee = w.nass === 'schnee', n = glas ? 150 : 120, d = 1 / k; c.globalAlpha = schnee ? .8 : .35; c.fillStyle = c.strokeStyle = '#eef4fa'; c.lineWidth = 1.1 * d; c.beginPath();
    for (let i = 0; i < n; i++) { const f = .6 + i % 5 * .16, x = x0 + (((i * 97.3 + w.wind.quer * 40 * w.t * f + (schnee ? Math.sin(w.t + i) * 9 : 0) - x0 * k * .3) % b + b) % b) * d, y = y0 + ((i * 61.7 + w.t * (schnee ? 42 : 520) * f) % h) * d; if (schnee) { const r = (1 + i % 3 * .7) * d; c.moveTo(x + r, y); c.arc(x, y, r, 0, KREIS); } else { c.moveTo(x, y); c.lineTo(x - w.wind.quer * 4 * d, y + 13 * d); } }
    schnee ? c.fill() : c.stroke(); c.globalAlpha = 1; }
}

/* ---------- Töne ---------- entstehen im Gerät, keine Dateien */
const Ton = {
  an: true, c: null, aus: null,
  start() { if (!this.an) return; try { if (!this.c) { const c = this.c = new (window.AudioContext || window.webkitAudioContext)(); this.aus = c.createGain(); this.aus.gain.value = .7; this.aus.connect(c.destination); const n = this.rausch = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } this.c.resume?.(); } catch { this.c = null; } },
  ruhe() { this.c?.suspend?.(); },
  zisch(wann, dauer, laut, art, von, bis = von, q = 1) { const c = this.c, t = c.currentTime + wann, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.rausch; s.loop = true; f.type = art; f.Q.value = q; f.frequency.setValueAtTime(von, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, bis), t + dauer); g.gain.setValueAtTime(laut, t); g.gain.exponentialRampToValueAtTime(.0008, t + dauer); s.connect(f).connect(g).connect(this.aus); s.start(t, Math.random()); s.stop(t + dauer); },
  note(wann, dauer, laut, art, ...hz) { const c = this.c, t = c.currentTime + wann, o = c.createOscillator(), g = c.createGain(); o.type = art; hz.forEach((h, i) => i ? o.frequency.linearRampToValueAtTime(h, t + dauer * i / (hz.length - 1)) : o.frequency.setValueAtTime(h, t)); g.gain.setValueAtTime(.0008, t); g.gain.exponentialRampToValueAtTime(laut, t + Math.min(.05, dauer / 4)); g.gain.setValueAtTime(laut, t + dauer * .6); g.gain.exponentialRampToValueAtTime(.0008, t + dauer); o.connect(g).connect(this.aus); o.start(t); o.stop(t + dauer); },
  spiel(was) {
    if (!this.an || !this.c || this.c.state === 'closed') return;
    try { ({
      knall: () => { this.zisch(0, .5, 1, 'lowpass', 5200, 160); this.note(0, .28, .8, 'sine', 130, 38); this.zisch(.3, .9, .16, 'lowpass', 900, 180); this.zisch(.72, 1.1, .07, 'lowpass', 600, 140); for (const [t, f] of [[.55, 2600], [.66, 1900], [.9, 2300], [.98, 3000]]) this.zisch(t, .05, .28, 'bandpass', f, f, 4); },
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
const STIL = `
#spiel{position:fixed;inset:0;z-index:4;background:#0b1813;color:#f2f8f3;overflow:hidden;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;overscroll-behavior:none}
#spiel button{color:inherit;min-width:44px;min-height:44px}
#sp-buehne{position:absolute;inset:0;isolation:isolate;display:grid;grid-template:"kopf" auto "weit" auto "info" auto "glas" minmax(0,1fr) "tasten" auto/minmax(0,1fr);padding:calc(4px + var(--oben)) 0 max(14px,var(--unten))}
#sp-kopf{grid-area:kopf;z-index:2;display:flex;align-items:center;gap:6px;margin:0 10px;padding:0 4px;border-radius:22px;background:rgba(11,24,19,.6)}
#sp-kopf button{display:grid;place-items:center;width:44px;height:44px}
#sp-licht{flex:1;position:relative;height:12px;border-radius:6px;background:linear-gradient(90deg,#16264a,#8c5a8c 38%,#f0946a 70%,#ffd9a0);overflow:hidden}
#sp-licht i{position:absolute;inset:0;background:#0b1813;opacity:.82;transform-origin:right;transform:scaleX(0)}
#sp-zeit{min-width:34px;text-align:right;font-weight:700;font-variant-numeric:tabular-nums}
#sp-zeit.knapp{color:#ff9d78}
#sp-weit{grid-area:weit;z-index:1;display:block;width:100%;touch-action:none;border-bottom:3px solid #fff8ea}
#sp-info{grid-area:info;display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:2px 12px;margin:8px 10px 0;padding:8px 14px;border-radius:16px;background:rgba(11,24,19,.66);z-index:1;pointer-events:none}
#sp-punkte{font:700 30px/1 "Zilla Slab",Rockwell,serif;font-variant-numeric:lining-nums tabular-nums;min-width:2.400em}
#sp-patronen{display:flex;gap:4px}
#sp-patronen i{width:6px;height:22px;border-radius:3px 3px 1px 1px;background:linear-gradient(#c98d5a 36%,#d9b04a 36%)}
#sp-patronen i.aus{background:none;box-shadow:inset 0 0 0 1.500px #8fa698}
#sp-wind{font-size:15px;font-weight:600;white-space:nowrap}
#sp-frei{grid-column:1/-1;font-size:14px;line-height:1.3;color:#dbe7de}
#sp-frei b{color:#f2f8f3}
#sp-zone{position:absolute;inset:0;z-index:0;touch-action:none}
#sp-glas{position:absolute;left:0;display:block;touch-action:none}
#sp-mitte{grid-area:glas;position:relative;z-index:1;pointer-events:none}
#sp-ruf{position:absolute;left:12px;right:12px;top:12px;text-align:center;pointer-events:none;text-shadow:0 1px 3px #000,0 0 14px #000;line-height:1.15;opacity:0;transition:opacity .2s}
#sp-ruf.da{opacity:1}
#sp-ruf b{display:block;font:700 27px/1.1 "Zilla Slab",Rockwell,serif}
#sp-ruf span{font-size:16px;font-weight:600}
#sp-ruf.gut b{color:#ffd98f}#sp-ruf.schlecht b{color:#ff9d78}
#sp-tasten{grid-area:tasten;display:grid;grid-template-columns:76px 1fr 116px;align-items:center;gap:12px;padding:8px 20px 0;touch-action:none;z-index:1;pointer-events:none}
#sp-tasten button{pointer-events:auto;border-radius:999px;font-weight:700;touch-action:none}
#sp-pfiff{width:76px;height:76px;background:#1c4a39}
#sp-zoom{justify-self:center;height:48px;padding:0 18px;background:rgba(11,24,19,.72)}
#sp-schuss{width:116px;height:88px;background:#ff6a1f;color:#1f0c00!important;font-size:19px}
#sp-schuss.haelt{background:#ffb183;box-shadow:0 0 0 4px #ff6a1f}
#sp-schuss:disabled{opacity:.4}
.sp-blatt{position:absolute;inset:0;display:flex;flex-direction:column;background:#0b1813}
.sp-rolle{flex:1;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;min-height:0}
.sp-bild{position:relative;flex:none}
.sp-bild canvas{display:block;width:100%}
.sp-bild h2{position:absolute;left:var(--links);right:64px;top:calc(12px + var(--oben));font-size:clamp(23px,7.2vw,40px);color:#10211a;white-space:nowrap}
.sp-bild button{position:absolute;right:10px;top:calc(8px + var(--oben));display:grid;place-items:center;color:#10211a!important}
.sp-text{max-width:620px;margin:0 auto;padding:16px var(--rechts) 20px var(--links)}
.sp-text>p{line-height:1.45}
.sp-text h3{font-size:22px;margin:20px 0 8px}
.sp-tage{display:flex;gap:8px;overflow-x:auto;margin:0 calc(-1*var(--rechts)) 0 calc(-1*var(--links));padding:2px var(--rechts) 4px var(--links);scrollbar-width:none}
.sp-tage::-webkit-scrollbar{display:none}
.sp-tage button{flex:none;padding:0 16px;border-radius:999px;background:#152a21;font-weight:600;white-space:nowrap}
.sp-tage [aria-pressed=true]{background:#f2f8f3;color:#10211a!important}
.sp-wild{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px;list-style:none;margin:0;padding:0}
.sp-wild li{background:#a9bb8c;color:#10211a;border-radius:12px;padding:6px 4px 7px;text-align:center;font-size:14px;font-weight:600;line-height:1.2}
.sp-wild canvas{display:block;margin:0 auto 4px;width:84px;height:54px}
.sp-regeln{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.sp-regeln li{line-height:1.4}
.sp-regeln b{display:block}
.sp-fuss{flex:none;padding:12px var(--rechts) max(16px,var(--unten)) var(--links);display:grid;gap:8px;width:100%;max-width:620px;margin:0 auto}
.sp-fuss button{min-height:56px!important;border-radius:14px;font-weight:700;font-size:18px}
.sp-fuss .los{background:#ff6a1f;color:#1f0c00!important}
.sp-fuss .still{background:#152a21;min-height:48px!important;font-size:16px}
.sp-zwei{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.sp-summe{font:700 76px/1 "Zilla Slab",Rockwell,serif;font-variant-numeric:lining-nums;margin-top:8px!important;line-height:1!important}
.sp-strecke{list-style:none;margin:0;padding:0}
.sp-strecke li{display:grid;grid-template-columns:64px 1fr auto;gap:12px;align-items:center;padding:8px 0;border-bottom:1px solid #24392e;font-weight:600;line-height:1.25}
.sp-strecke small{display:block;font-weight:400;font-size:14px;color:#b9cdbf}
.sp-strecke canvas{width:64px;height:42px;display:block;background:#a9bb8c;border-radius:8px}
.sp-strecke .weg{color:#ff9d78}
@media(orientation:landscape){
#sp-buehne{grid-template:"glas kopf" auto "glas weit" auto "glas info" auto "glas tasten" minmax(0,1fr)/minmax(0,min(56vw,100vh)) minmax(0,1fr);padding:calc(8px + var(--oben)) env(safe-area-inset-right,0px) max(8px,var(--unten)) env(safe-area-inset-left,0px);column-gap:6px}
#sp-tasten{align-self:center}
#sp-weit{border-left:3px solid #fff8ea;border-radius:0 0 0 14px}
}
@media(max-height:500px){.sp-bild h2,.sp-bild button{color:#fff!important;text-shadow:0 1px 3px #000,0 0 12px #000;filter:drop-shadow(0 1px 2px #000)}}
@media(max-height:600px) and (orientation:portrait){#sp-tasten{grid-template-columns:60px 1fr 100px;padding-top:6px}#sp-pfiff{width:60px;height:60px}#sp-schuss{width:100px;height:64px}#sp-info{padding:5px 12px;margin-top:6px}#sp-punkte{font-size:25px}}
`;
const KREUZ = '<svg class="i" aria-hidden="true"><use href="#i-zu"/></svg>';
const TONBILD = an => `<svg class="i" aria-hidden="true" viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z${an ? 'M15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.5 0 0 1 0 11' : 'M16 9.500l5 5M21 9.500l-5 5'}"/></svg>`;
const HTML = `
<div id="sp-buehne" hidden>
  <div id="sp-kopf"><button type="button" id="sp-pause" aria-label="Pause"><svg class="i" aria-hidden="true" viewBox="0 0 24 24"><path d="M9 5.500v13M15 5.500v13"/></svg></button><div id="sp-licht" role="img" aria-label="Restliches Büchsenlicht"><i></i></div><span id="sp-zeit"></span><button type="button" id="sp-ton"></button></div>
  <canvas id="sp-weit" aria-label="Blick vom Hochstand. Antippen richtet das Zielfernrohr dorthin."></canvas>
  <div id="sp-info"><span id="sp-punkte"></span><span id="sp-patronen" role="img"></span><span id="sp-wind"></span><span id="sp-frei"></span></div>
  <div id="sp-zone"><canvas id="sp-glas" aria-label="Blick durchs Zielfernrohr"></canvas></div><div id="sp-mitte"><p id="sp-ruf" role="status"><b></b><span></span></p></div>
  <div id="sp-tasten"><button type="button" id="sp-pfiff">Pfiff</button><button type="button" id="sp-zoom" aria-label="Vergrößerung ändern"></button><button type="button" id="sp-schuss">Schuss</button></div>
</div>
<div class="sp-blatt" id="sp-start"><div class="sp-rolle"><div class="sp-bild"><canvas></canvas><h2>Letztes Büchsenlicht</h2><button type="button" id="sp-zu" aria-label="Spiel schließen">${KREUZ}</button></div>
  <div class="sp-text"><p>90 Sekunden Ansitz, dann ist es finster. Sprich an, bevor du schießt.</p><p id="sp-best"></p>
  <h3>Wann gehst du ansitzen?</h3><div class="sp-tage"></div>
  <h3 id="sp-freititel"></h3><ul class="sp-wild"></ul>
  <h3>So geht es</h3><ul class="sp-regeln">
    <li><b>Zielen</b>Zieh mit dem Finger im großen Bild. Oben tippen springt dorthin, wo sich etwas rührt.</li>
    <li><b>Schießen</b>Schuss gedrückt halten heißt Luft anhalten, loslassen schießt. Ein Blattschuss zählt doppelt und bringt die Patrone zurück.</li>
    <li><b>Pfeifen</b>Ziehendes Wild verhofft kurz. Schwammerlsucher gehen heim.</li>
    <li><b>Finger gerade lassen</b>bei Schonzeit, bei geschütztem Wild und gegen den Himmel. Triffst du den Schwammerlsucher, ist die Jagdkarte weg.</li></ul></div></div>
  <div class="sp-fuss"><button type="button" class="los" id="sp-los">Ansitz beginnen</button></div></div>
<div class="sp-blatt" id="sp-halt" hidden><div class="sp-rolle"><div class="sp-text" style="padding-top:calc(90px + var(--oben))"><h2 style="font-size:40px">Pause</h2><p style="margin-top:10px">Das Wild wartet.</p></div></div><div class="sp-fuss"><button type="button" class="los" id="sp-weiter">Weiter ansitzen</button><button type="button" class="still" id="sp-abbruch">Ansitz abbrechen</button></div></div>
<div class="sp-blatt" id="sp-ende" hidden><div class="sp-rolle"><div class="sp-text" style="padding-top:calc(28px + var(--oben))"><h2 id="sp-titel" style="font-size:34px"></h2><p class="sp-summe" id="sp-summe"></p><p id="sp-rang"></p><h3>Strecke</h3><ul class="sp-strecke"></ul></div></div><div class="sp-fuss"><button type="button" class="los" id="sp-nochmal">Noch ein Ansitz</button><div class="sp-zwei"><button type="button" class="still" id="sp-anders">Anderer Tag</button><button type="button" class="still" id="sp-heim">Zum Tagebuch</button></div></div></div>`;
const TAGE = [['', 'Heute'], ['05-20', '20. Mai'], ['08-05', '5. August'], ['10-10', '10. Oktober'], ['12-15', '15. Dezember']];
const RAENGE = [[6000, 'Revierlegende'], [4200, 'Wildmeister'], [2800, 'Oberjäger'], [1600, 'Revierjäger'], [700, 'Ausgeher'], [0, 'Jungjäger'], [-1e9, 'Da reden wir noch drüber']];
const SPRUCH = {
  gut: ['Weidmannsheil!', 'Blattschuss!', 'Im Feuer gelegen!', 'Sauberer Schuss!'],
  such: ['Do wachst ja no was!', 'Psst, des is mei Platzerl!', 'Griaß eich!', 'Hearst du a wos?', 'A Herrenpilz, schau!'],
  winter: ['Austernseitlinge gibt\'s a im Winter!', 'Psst, des is mei Platzerl!', 'Zapfig heit!', 'Griaß eich!'],
  heim: ['I geh jo scho!', 'Jo jo, i bin weg!', 'Nix für unguat!'], schimpf: ['Heast! Do bin i!', 'Spinnst du?!', 'I bin ka Wildsau!'], karte: ['Heast, mei Korb!', 'Meine Schwammerl!'],
};
const zahl = n => n.toLocaleString('de-AT').replace('-', '−');
const $ = id => document.getElementById(id);
const sanft = matchMedia('(prefers-reduced-motion:reduce)').matches;
const DAUER = 90, MAGAZIN = 10;
let O = null, G = null, tagwahl = '', bildlauf = 0, zuletzt = 0, wurzel = null;

const datum = () => tagwahl ? `${O.heute.slice(0, 5)}${tagwahl}` : O.heute;
const monat = () => +datum().slice(5, 7);
const gibts = a => !WILD[a].monate || WILD[a].monate.includes(monat());
const istFrei = a => !!WILD[a].frei && gibts(a) && O.frei(...WILD[a].frei, datum());
const freie = () => Object.keys(WILD).filter(istFrei);

/* ---------- Ansitz ---------- */
function beginne() {
  const heute = !tagwahl, w = heute && O.wind || {grad: eins([90, 270, 240, 300, 60, 120]), kmh: zuf(3, 18)};
  const quer = w.grad == null || w.kmh < 1 ? 0 : -Math.sin(w.grad * Math.PI / 180) * klemm(w.kmh / 15, .15, 1.3);
  G = {t: 0, zeit: DAUER, licht: 0, punkte: 0, patronen: MAGAZIN, serie: 0, akteure: [], brueche: [], teile: [], zahlen: [], strecke: [], land: baueLand(monat()), m: monat(), nass: heute ? O.nass || '' : '', mond: O.mond || {licht: .5, zu: true},
    wind: {quer, kmh: w.kmh, grad: w.grad}, x: 760, y: 470, gx: 760, gy: 470, wackel: {x: 0, y: 0}, ruhig: 1, luft: 1, haelt: false, stoss: 0, laden: 0, nah: false, blitz: 0, langsam: 0, naechstes: .6, sucherum: zuf(9, 15), raurackl: Math.random() < .2 ? zuf(35, 70) : 1e9, kauz: 50, pfiff: 0, letzte: '', ende: 0, karte: false, frei: freie(), pause: false};
  G.zu = Object.keys(WILD).filter(a => a !== 'sucher' && a !== 'raurackl' && a !== 'uhu' && gibts(a) && !G.frei.includes(a));
  for (const n of ['sp-start', 'sp-ende', 'sp-halt']) $(n).hidden = true;
  $('sp-buehne').hidden = false; $('sp-ruf').className = '';
  $('sp-frei').innerHTML = '<b>Frei:</b> ' + G.frei.map(a => WILD[a].n).join(', ');
  const q = Math.abs(quer) < .08 ? '' : quer > 0 ? '→ ' : '← ';
  $('sp-wind').textContent = w.grad == null || w.kmh < 1 ? 'Windstill' : `Wind ${q}${Math.round(w.kmh)} km/h`;
  messe(); anzeige(); Ton.start();
  setze(eins(G.frei), 2, {x: DICKUNG[3][1], dir: 1}); setze(eins([...G.frei, ...G.zu]), 1);
  ruf('Oben rührt sich was', 'Tipp hin und schau durchs Glas', '', 2600);
  zuletzt = performance.now(); cancelAnimationFrame(bildlauf); bildlauf = requestAnimationFrame(takt);
}
/* Ein Stück erscheint: aus einer Dickung oder vom Rand, zieht, äst, sichert und verschwindet wieder */
function setze(art, bahn, wie = {}) {
  const w = WILD[art], s = BAHN[bahn].s, breit = w.l * s;
  let x, dir;
  if (bahn === 0) { dir = eins([-1, 1]); x = dir > 0 ? 775 : 1365; }
  else {
    const d = DICKUNG.filter(d => d[0] === bahn && d[2] > breit * 1.05 && !G.akteure.some(a => a.bahn === bahn && Math.abs(a.x - d[1]) < 90));
    if (d.length && Math.random() < .6) { x = eins(d)[1]; dir = x < 400 ? 1 : x > 1150 ? -1 : eins([-1, 1]); } else { dir = eins([-1, 1]); x = dir > 0 ? -breit * .7 - 20 : WB + breit * .7 + 20; }
  }
  x = wie.x ?? x; dir = wie.dir ?? dir;
  const a = {art, bahn, x, dir, tut: 'geh', z: ruhe({m: G.m, t: zuf(0, 9), ph: Math.random(), frau: Math.random() < .4}), plan: [], tempo: w.v * zuf(.7, .98) * s};
  const von = bahn ? 90 : 860, bis = bahn ? WB - 90 : 1280, halte = bahn ? 2 + (Math.random() * 2 | 0) : 2; let p = x;
  for (let i = 0; i < halte; i++) {
    let n = klemm(p + dir * zuf(110, 330) * (.5 + s * .6), von, bis); if (Math.abs(n - p) < 40) break;
    a.plan.push(['geh', n]); p = n;
    if (art === 'sucher') a.plan.push(['bueck', zuf(2.5, 5)], ['zeig', 2.6]);
    else if (Math.random() < .8) a.plan.push(['aes', zuf(2.6, 5)], ['sich', zuf(1.6, 3)]); else a.plan.push(['sich', zuf(2.2, 4)]);
  }
  a.plan.push(['geh', bahn ? (dir > 0 ? WB + breit + 30 : -breit - 30) : (dir > 0 ? 1365 : 775)], ['weg']);
  if (wie.warte) a.plan.unshift(['warte', wie.warte]);
  G.akteure.push(a); return a;
}
function rufe() {
  const da = G.akteure.filter(a => a.tut !== 'lieg'), menge = da.filter(a => a.art !== 'sucher').length;
  G.naechstes = zuf(1.7, 3) * misch(1, .7, G.licht); if (menge >= 6) return;
  const gut = Math.random() < (da.some(a => G.frei.includes(a.art)) ? .65 : .9), liste = (gut ? G.frei : G.zu).filter(a => a !== G.letzte); if (!liste.length) return;
  const art = G.letzte = eins(liste), kammfrei = !da.some(a => a.bahn === 0) && ['rehbock', 'rehgeiss', 'hirsch', 'fuchs', 'wolf', 'hase', 'schakal', 'ueberlaeufer'].includes(art);
  const bahn = kammfrei && Math.random() < .2 ? 0 : eins(art === 'kuh' ? [1, 2] : art === 'hase' || art === 'dachs' || art === 'dackel' ? [2, 2, 3, 3] : [1, 1, 2, 2, 3]);
  const a = setze(art, bahn);
  if (art === 'ueberlaeufer' && bahn) for (let i = 1, n = 1 + (Math.random() * 2 | 0); i <= n; i++) setze(art, bahn, {x: a.x, dir: a.dir, warte: i * 1.3});
  if (art === 'rehbock' && G.m === 8 && bahn) setze('rehgeiss', bahn, {x: a.x, dir: a.dir, warte: 1.5});
}
const kopfHoch = new Set(['sich', 'zeig', 'halt', 'droh']);
function bewege(a, dt) {
  const z = a.z, w = WILD[a.art], s = BAHN[a.bahn].s; z.t += dt;
  if (a.tut === 'lieg') { z.lieg = Math.min(1, z.lieg + dt * 4); z.kopf = Math.max(z.kopf, z.lieg); z.gang = Math.max(0, z.gang - dt * 6); a.liegt += dt; a.sicht = klemm(3 - a.liegt, 0, 1); return; }
  let [was, wert] = a.plan[0] || ['weg'], v = 0;
  if (a.halt > 0) { a.halt -= dt; was = 'halt'; }
  if (was === 'geh') { const weg = wert - a.x; if (Math.abs(weg) < 3) { a.plan.shift(); } else { a.dir = Math.sign(weg); v = z.renn ? w.f * s : a.tempo; } }
  else if (was !== 'halt') { a.dauer = (a.dauer || 0) + dt; if (a.dauer >= (wert ?? 0)) { a.dauer = 0; a.plan.shift(); } }
  if (was === 'weg') a.fort = true;
  a.tut = was; a.sicht = was === 'warte' ? 0 : 1;
  z.gang += klemm((v ? 1 : 0) - z.gang, -dt * 5, dt * 5); v *= Math.max(.25, z.gang);
  const dx = Math.min(v * dt, Math.abs((wert ?? 0) - a.x)); if (v) a.x += a.dir * dx;
  const bau = BAU[a.art] || (a.art === 'sucher' ? {schritt: z.renn ? 82 : 58, sprung: 82} : a.art === 'hase' || a.art === 'raurackl' ? hasenlauf : {schritt: 40, sprung: 40});
  const hase = bau === hasenlauf; z.ph += dx / s / (w.g || 1) / ((z.renn || hase ? bau.sprung / (hase || z.renn && a.art !== 'sucher' ? .36 : .6) : bau.schritt / .62));
  const kopf = was === 'aes' ? 1 : was === 'geh' && !z.renn && ['fuchs', 'dackel', 'dachs', 'wolf', 'schakal'].includes(a.art) ? .35 : 0;
  z.kopf += klemm(kopf - z.kopf, -dt * 2.6, dt * 1.9);
  if (a.art === 'sucher') { z.beuge += klemm((was === 'bueck' ? 1 : 0) - z.beuge, -dt * 2.5, dt * 2.5); z.arm = a.droht ? 'faust' : was === 'zeig' ? 'pilz' : ''; if (was === 'zeig' && !a.sprach) { a.sprach = true; sag(a, eins(G.m === 12 || G.m <= 2 ? SPRUCH.winter : SPRUCH.such)); } if (was === 'bueck') a.sprach = false; }
  if (a.sagt && (a.sagt[1] -= dt) <= 0) a.sagt = null;
}
const sag = (a, text, dauer = 2.4) => { a.sagt = [text, dauer]; };
function flieh(a, vonx) {
  if (a.art === 'uhu' || a.tut === 'lieg') return;
  const dir = a.bahn ? (Math.abs(a.x - vonx) < 30 ? a.dir : Math.sign(a.x - vonx)) : a.dir, b = WILD[a.art].l * BAHN[a.bahn].s;
  a.z.renn = true; a.halt = a.dauer = 0; a.plan = [['geh', a.bahn ? (dir > 0 ? WB + b + 30 : -b - 30) : (dir > 0 ? 1365 : 775)], ['weg']];
}
function pfeif() {
  if (!G || G.pause || G.ende || G.t < G.pfiff) return;
  G.pfiff = G.t + 1.2; Ton.spiel('pfiff');
  for (const a of G.akteure) {
    if (a.tut === 'lieg' || a.tut === 'warte' || a.x < -60 || a.x > WB + 60) continue;
    if (a.art === 'sucher') { if (!a.heim) { a.heim = true; const l = a.x < WB / 2; a.plan = [['zeig', 1], ['geh', l ? -90 : WB + 90], ['weg']]; a.dauer = 0; a.sprach = true; a.tempo *= 1.9; sag(a, eins(SPRUCH.heim)); if (Math.abs(a.x - G.x) < 260) werte(50, a, 'Höflich heimgeschickt'); } continue; }
    if (a.gepfiffen && G.t - a.gepfiffen < 8) { flieh(a, a.x - a.dir * 50); continue; }
    if (!a.z.renn || Math.random() < .6) { a.gepfiffen = G.t; a.halt = zuf(2.2, 3); a.z.kopf = Math.min(a.z.kopf, .5); }
  }
}
function werte(n, a, text) { G.punkte += n; G.zahlen.push({x: a.x, y: BAHN[a.bahn].y(a.x) - WILD[a.art].l * BAHN[a.bahn].s * .7, text: (n > 0 ? '+' : '') + zahl(n), gut: n > 0, t: 0, dazu: text}); anzeige(); }
let rufuhr = 0;
function ruf(gross, klein = '', art = '', ms = 2100) { const r = $('sp-ruf'); r.firstChild.textContent = gross; r.lastChild.textContent = klein; r.className = 'da ' + art; clearTimeout(rufuhr); rufuhr = setTimeout(() => r.classList.remove('da'), ms); }

function schiess() {
  if (!G || G.pause || G.ende || G.laden > 0 || !G.patronen) return;
  const px = G.x + G.wackel.x, py = G.y + G.wackel.y;
  G.patronen--; G.laden = .9; G.stoss = 1; G.blitz = sanft ? 0 : 1; G.haelt = false; Ton.spiel('knall');
  let tr = null;
  for (const a of G.akteure.filter(a => !['lieg', 'warte'].includes(a.tut)).sort((a, b) => b.bahn - a.bahn)) {
    const s = BAHN[a.bahn].s, lx = (px + G.wind.quer * BAHN[a.bahn].wind - a.x) / s * a.dir, ly = (py - BAHN[a.bahn].y(a.x)) / s, q = zonen(a.art, a.z), [bx, by, br] = q.blatt, gut = a.bahn && (a.art === 'raurackl' || G.frei.includes(a.art));
    const blatt = br && Math.hypot(lx - bx, ly - by) <= br * (gut ? 1.45 : 1), leib = blatt || q.leib.some(([x, y, rx, ry]) => ((lx - x) / rx) ** 2 + ((ly - y) / ry) ** 2 <= (gut ? 1.25 : .9));
    if (leib) { tr = {a, blatt}; break; }
  }
  const menschen = G.akteure.filter(a => a.art === 'sucher'), nah = menschen.find(a => tr?.a !== a && Math.abs(a.x - px) < 62 * BAHN[a.bahn].s && py > BAHN[a.bahn].y(a.x) - 210 * BAHN[a.bahn].s && py < BAHN[a.bahn].y(a.x) + 30);
  const drift = G.wind.quer * (tr ? BAHN[tr.a.bahn].wind : 3);
  for (let i = 0; i < 9; i++) G.teile.push({x: px + drift, y: py, vx: zuf(-26, 26), vy: zuf(-52, -8), r: zuf(1, 2.6), t: 0, f: tr ? '#d8c3a0' : G.land.L.halm[i % 3]});
  const zeile = (a, n, text) => G.strecke.push({art: a.art, n, text});
  if (!tr) { G.serie = 0; ruf('Gefehlt', nah ? '' : py < 200 ? 'Der war hoch in den Abendhimmel' : Math.abs(G.wind.quer) > .5 ? 'Der Wind trägt die Kugel mit' : '', 'schlecht', 1300); }
  else {
    const a = tr.a, w = WILD[a.art]; Ton.spiel('treffer');
    if (a.art === 'sucher') {
      G.karte = true; a.z.leer = true; a.droht = true; a.plan = [['droh', 9]]; a.halt = 0; a.dauer = 0; a.dir = -1; sag(a, eins(SPRUCH.karte), 4);
      for (let i = 0; i < 16; i++) G.teile.push({x: a.x, y: BAHN[a.bahn].y(a.x) - 60 * BAHN[a.bahn].s, vx: zuf(-70, 70), vy: zuf(-150, -50), r: 4.5 * BAHN[a.bahn].s + 1, t: 0, pilz: true});
      zeile(a, 0, 'Korb getroffen'); ruf('Jagdkarte weg!', 'Das war der Korb vom Schwammerlsucher', 'schlecht', 4000); Ton.spiel('schlecht'); G.ende = G.t + 3.2;
    } else if (w.tabu || a.bahn === 0 || a.art !== 'raurackl' && !G.frei.includes(a.art)) {
      G.serie = 0; const grund = w.tabu || (a.bahn === 0 ? 'Kein Kugelfang! Nie gegen den Himmel.' : `${w.n} hat Schonzeit!`), n = w.tabu ? w.p : a.bahn === 0 ? -250 : -200;
      if (a.art === 'dackel' || a.art === 'kuh') { a.z.renn = a.art === 'dackel'; flieh(a, px); if (a.art === 'kuh') sag(a, 'Muuuh!'); } else leg(a);
      werte(n, a); zeile(a, n, w.tabu ? 'Nicht jagdbar' : a.bahn === 0 ? 'Kein Kugelfang' : 'Schonzeit'); const [g, ...k] = grund.split('! '); ruf(g.replace(/!$/, '') + '!', k.join('! '), 'schlecht', 2600); Ton.spiel('schlecht');
    } else {
      const weit = [0, 1.5, 1.25, 1][a.bahn], lief = a.z.gang > .5; let n = Math.round(w.p * weit * (tr.blatt ? 2 : 1) * (lief ? 1.3 : 1) / 10) * 10;
      leg(a); G.brueche.push({bahn: a.bahn, x: a.x});
      if (tr.blatt) { G.serie++; n += 25 * Math.min(4, G.serie - 1); G.patronen = Math.min(MAGAZIN, G.patronen + 1); ruf(a.art === 'raurackl' ? 'Das Raurackl!' : eins(SPRUCH.gut), a.art === 'raurackl' ? 'Das glaubt dir am Stammtisch keiner' : w.n + (G.serie > 1 ? `, ${G.serie}× Blatt in Folge` : lief ? ' im Ziehen' : ''), 'gut'); G.langsam = sanft ? 0 : .5; Ton.spiel(a.art === 'raurackl' ? 'horn' : 'gut'); }
      else { G.serie = 0; G.zeit = Math.max(0, G.zeit - 3); ruf(w.n + ' liegt', 'Schlechter Treffer, Nachsuche: 3 Sekunden weg', '', 2300); }
      werte(n, a); zeile(a, n, (tr.blatt ? 'Blattschuss' : 'Nachsuche') + ['', ', weit', ', mittel', ', nah'][a.bahn]);
      if (nah && nah.bahn <= a.bahn) { werte(-300, nah); G.strecke.push({art: 'sucher', n: -300, text: 'Hinterland nicht frei'}); ruf('Hinterland nicht frei!', 'Da steht wer dahinter', 'schlecht', 2600); }
    }
  }
  if (nah && !G.karte) { sag(nah, eins(SPRUCH.schimpf)); nah.droht = true; nah.heim = true; nah.plan = [['droh', 1.6], ['geh', nah.x < WB / 2 ? -90 : WB + 90], ['weg']]; nah.halt = nah.dauer = 0; nah.sprach = true; nah.z.renn = false; nah.tempo = 150 * BAHN[nah.bahn].s; if (!tr) { werte(-150, nah); G.strecke.push({art: 'sucher', n: -150, text: 'Knapp daneben'}); ruf('Knapp am Schwammerlsucher vorbei!', 'Schau, was neben dem Wild steht', 'schlecht', 2600); } }
  for (const a of G.akteure) if (a !== tr?.a && a !== nah && a.tut !== 'warte' && a.tut !== 'lieg') { if (a.art === 'sucher') { if (!a.heim && !a.sagt) sag(a, 'Jessas!', 1.5); } else if (Math.abs(a.x - px) < 400 || Math.random() < .25) flieh(a, px); else { a.halt = zuf(1, 2); } }
  G.naechstes = Math.max(G.naechstes, .9); if (!G.patronen && !G.ende) { G.ende = G.t + 2.6; G.leer = true; }
  anzeige();
}
function leg(a) { a.tut = 'lieg'; a.liegt = 0; a.halt = 0; a.plan = []; a.z.renn = false; }

/* ---------- Anzeige ---------- */
function anzeige() {
  $('sp-punkte').textContent = zahl(G.punkte);
  $('sp-patronen').innerHTML = Array.from({length: MAGAZIN}, (_, i) => `<i${i < G.patronen ? '' : ' class="aus"'}></i>`).join(''); $('sp-patronen').setAttribute('aria-label', `${G.patronen} Patronen`);
  $('sp-zoom').textContent = G.nah ? '10-fach' : '6-fach';
}
/* Weitblick b × h (davon kopf hinter der Kopfzeile); Zielbild gb × gh ab go, Fadenkreuz bei mx, my; d ist der freie Platz rundherum */
const F = {b: 0, h: 0, kopf: 0, gb: 0, gh: 0, go: 0, mx: 0, my: 0, mo: 0, mu: 0, d: 0, dpr: 1, fein: 2, n: 0, zeit: 0};
function messe() {
  if (!G || $('sp-buehne').hidden) return;
  const w = $('sp-weit'), g = $('sp-glas'), z = $('sp-mitte'), u = $('sp-buehne'), quer = innerWidth > innerHeight; F.dpr = Math.min(devicePixelRatio || 1, F.fein);
  F.kopf = $('sp-kopf').offsetTop + $('sp-kopf').offsetHeight + 4; F.b = quer ? $('sp-kopf').offsetWidth + 20 : u.clientWidth;
  F.h = Math.round(Math.min(F.b * .385, innerHeight * (quer ? .36 : .25))) + F.kopf;
  w.style.height = F.h + 'px'; w.style.marginTop = 4 - F.kopf + 'px'; w.width = F.b * F.dpr; w.height = F.h * F.dpr;
  F.go = quer ? 0 : w.offsetTop + F.h - 3; F.gb = u.clientWidth; F.gh = u.clientHeight - F.go;
  g.style.top = F.go + 'px'; g.style.width = F.gb + 'px'; g.style.height = F.gh + 'px'; g.width = F.gb * F.dpr; g.height = F.gh * F.dpr;
  F.mo = z.offsetTop - F.go; F.mu = F.mo + z.offsetHeight; F.mx = z.offsetLeft + z.offsetWidth / 2; F.my = (F.mo + F.mu) / 2; F.d = Math.max(120, Math.min(z.offsetWidth - 18, z.offsetHeight - 16));
}
const weitk = () => F.b / WB, glask = () => F.d / (G.nah ? 180 : 300);
function takt(jetzt) {
  bildlauf = 0; if (!G || G.pause) return;
  let dt = (jetzt - zuletzt) / 1000; zuletzt = jetzt;
  F.zeit += dt; if (++F.n === 90) { if (F.zeit / 90 > .027 && F.fein > 1) { F.fein -= .5; messe(); } F.n = F.zeit = 0; }
  dt = Math.min(.05, dt);
  rechne(dt); if (!G || G.pause) return;
  zeichne(); bildlauf = requestAnimationFrame(takt);
}
function rechne(dt) {
  /* Zielen, Atem, Rückstoß laufen in echter Zeit, das Wild nach einem Blattschuss kurz langsamer */
  const echt = dt; if (G.langsam > 0) { G.langsam -= dt; dt *= .35; }
  G.t += dt; if (!G.karte && !G.leer) G.zeit = Math.max(0, G.zeit - dt); G.licht = 1 - G.zeit / DAUER;
  G.laden = Math.max(0, G.laden - echt); G.stoss = Math.max(0, G.stoss - echt * 2.6); G.blitz = Math.max(0, G.blitz - echt * 9);
  for (const t of Tasten) { const v = (G.nah ? 95 : 165) * echt; if (t === 'ArrowLeft') G.x -= v; if (t === 'ArrowRight') G.x += v; if (t === 'ArrowUp') G.y -= v; if (t === 'ArrowDown') G.y += v; }
  G.x = klemm(G.x, 0, WB); G.y = klemm(G.y, 130, 592);
  G.luft = klemm(G.luft + (G.haelt ? -echt / 4 : echt / 1.6), 0, 1);
  const soll = G.haelt ? (G.luft > 0 ? .1 : 1.3) : 1; G.ruhig += (soll - G.ruhig) * Math.min(1, echt * (G.haelt && G.luft > 0 ? 7 : 3));
  const w = performance.now() / 1000, a = 2.9 * G.ruhig; G.wackel = {x: a * (Math.sin(w * 1.13) + .45 * Math.sin(w * 2.71 + 1)), y: a * (.9 * Math.sin(w * 1.59 + 2) + .35 * Math.sin(w * 3.3)) - Math.sin(G.stoss * Math.PI / 2) * G.stoss * 34};
  for (const q of G.akteure) bewege(q, dt);
  G.akteure = G.akteure.filter(q => !q.fort && !(q.tut === 'lieg' && q.liegt > 3));
  for (const q of G.teile) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 190 * dt; } G.teile = G.teile.filter(q => q.t < (q.pilz ? 2.2 : .7));
  for (const q of G.zahlen) q.t += echt; G.zahlen = G.zahlen.filter(q => q.t < 1.7);
  if (!G.ende) {
    if ((G.naechstes -= dt) <= 0) rufe();
    if (G.t > G.sucherum && !G.akteure.some(q => q.art === 'sucher')) { setze('sucher', eins([1, 2, 2, 3])); G.sucherum = G.t + zuf(20, 32); }
    if (G.t > G.raurackl) { G.raurackl = 1e9; setze('raurackl', eins([2, 3])); }
    if (G.licht > .4 && !G.uhu && !(Math.abs(G.x - 1210) < 240)) { G.uhu = true; if (Math.random() < .6) G.akteure.push({art: 'uhu', bahn: 2, x: 1210, dir: 1, tut: 'sich', z: ruhe({m: G.m}), plan: [['sich', 200]], tempo: 0}); }
    if (G.t > G.kauz) { G.kauz = G.t + zuf(13, 20); Ton.spiel('kauz'); }
    if (G.zeit <= 0) { G.ende = G.t + 1.8; G.haelt = false; ruf('Büchsenlicht vorbei', 'Entladen und abbaumen', '', 2500); Ton.spiel('klick'); }
  } else if (G.t > G.ende) { schluss(); return; }
  const s = Math.ceil(G.zeit); if (s !== G.sek) { G.sek = s; $('sp-zeit').textContent = s; $('sp-zeit').classList.toggle('knapp', s <= 15); $('sp-licht').firstChild.style.transform = `scaleX(${G.licht.toFixed(3)})`; }
  const b = $('sp-schuss'); b.classList.toggle('haelt', G.haelt); const zu = !!(G.ende || G.laden > .05 || !G.patronen); if (b.disabled !== zu) b.disabled = zu;
}
function zeichne() {
  const w = $('sp-weit').getContext('2d'), g = $('sp-glas').getContext('2d'), k = weitk(), gk = glask(), zx = G.x + G.wackel.x, zy = G.y + G.wackel.y, oben = WH - F.h / k;
  maleWelt(w, F.b, F.h, F.dpr, WB / 2, oben + F.h / 2 / k, k, G, false, true); teile(w);
  /* Wo das Zielfernrohr hinschaut */
  const r = F.d / 2 / gk; w.strokeStyle = '#ff6a1f'; w.lineWidth = 2 / k; w.beginPath(); w.arc(zx, zy, Math.min(r, 110), 0, KREIS); w.stroke();
  const {gb, gh, mx, my, d} = F; maleWelt(g, gb, gh, F.dpr, zx + (gb / 2 - mx) / gk, zy + (gh / 2 - my) / gk, gk, G, true); teile(g);
  g.setTransform(F.dpr, 0, 0, F.dpr, 0, 0); const px = (x, y) => [(x - zx) * gk + mx, (y - zy) * gk + my];
  for (const q of G.zahlen) { const [x, y] = px(q.x, q.y - q.t * 16); g.globalAlpha = klemm(3.4 - q.t * 2, 0, 1); schrift(g, q.text, klemm(x, 50, F.mx * 2 - 50), klemm(y, F.mo + 80, F.mu - 30), 25, q.gut ? '#ffd98f' : '#ff9d78', '"Zilla Slab",serif'); g.globalAlpha = 1; }
  for (const a of G.akteure) if (a.sagt) { const s = BAHN[a.bahn].s, [x, y] = px(a.x, BAHN[a.bahn].y(a.x) - (a.art === 'kuh' ? 175 : misch(205, 120, a.z.beuge || 0)) * s); if (x > -40 && x < mx * 2 + 40 && y > F.mo && y < F.mu + 20) blase(g, a.sagt[0], x, y); }
  /* Absehen 4 mit Leuchtpunkt, mit hellem Saum für die Nacht */
  for (const [f, e] of [[`rgba(242,248,243,${(.2 + G.licht * .3).toFixed(2)})`, 1], ['#0a0f0d', 0]]) { g.fillStyle = f; for (const [x, y, b, h] of [[-.48 * d, -2, .2 * d, 4], [.28 * d, -2, .2 * d, 4], [-2, .28 * d, 4, .2 * d], [-.28 * d, -.75, .56 * d, 1.5], [-.75, -.28 * d, 1.5, .56 * d]]) g.fillRect(mx + x - e, my + y - e, b + 2 * e, h + 2 * e); }
  punkt(g, mx, my, 2.6, '#ff2a12'); g.globalAlpha = .25 + G.licht * .3; punkt(g, mx, my, 6, '#ff2a12'); g.globalAlpha = 1;
  /* Atem */
  if (G.haelt || G.luft < .98) { const r = d * .4; g.lineCap = 'round'; for (const [b, f, v] of [[8, 'rgba(11,24,19,.55)', 1], [4, G.luft > .3 ? '#f2f8f3' : '#ff9d78', G.luft]]) { g.lineWidth = b; g.strokeStyle = f; g.beginPath(); g.arc(mx, my, r, Math.PI * (.65 - .3 * v), Math.PI * .65); g.stroke(); } }
  if (G.blitz) { g.fillStyle = `rgba(255,236,200,${(G.blitz * .75).toFixed(2)})`; g.fillRect(0, 0, gb, gh); }
}
function teile(c) { for (const q of G.teile) { if (q.pilz) { c.save(); c.translate(q.x, q.y); c.rotate(q.vx * q.t * .1); c.fillStyle = '#f0e3c8'; c.fillRect(-q.r * .3, 0, q.r * .6, q.r); c.fillStyle = '#9a5b2a'; c.beginPath(); c.ellipse(0, 0, q.r, q.r * .75, 0, Math.PI, 0); c.fill(); c.restore(); } else { c.globalAlpha = 1 - q.t / .7; punkt(c, q.x, q.y, q.r, q.f); c.globalAlpha = 1; } } }
function schrift(c, t, x, y, px, f, art = '"Hanken Grotesk",system-ui,sans-serif') { c.font = `700 ${px}px ${art}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = 'rgba(5,12,9,.75)'; c.strokeText(t, x, y); c.fillStyle = f; c.fillText(t, x, y); }
function blase(c, t, x, y) {
  c.font = '600 15px "Hanken Grotesk",system-ui,sans-serif'; const b = c.measureText(t).width + 22, l = klemm(x - b / 2, 14, F.mx * 2 - 14 - b), o = klemm(y - 44, F.mo + 78, F.mu - 80);
  c.fillStyle = '#fbfaf4'; c.beginPath(); const r = 12, h = 31; c.moveTo(l + r, o); c.arcTo(l + b, o, l + b, o + h, r); c.arcTo(l + b, o + h, l, o + h, r); const sp = klemm(x, l + 20, l + b - 20); c.lineTo(sp + 7, o + h); c.lineTo(klemm(x, sp - 12, sp + 12), o + h + 10); c.lineTo(sp - 7, o + h); c.arcTo(l, o + h, l, o, r); c.arcTo(l, o, l + b, o, r); c.fill();
  c.fillStyle = '#10211a'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(t, l + 11, o + h / 2 + 1);
}

/* ---------- Start, Pause, Ende ---------- */
const bild = (art, b, h) => { const c = document.createElement('canvas'), d = Math.min(devicePixelRatio || 1, 2); c.width = b * d; c.height = h * d; c.setAttribute('aria-hidden', 'true'); const x = c.getContext('2d'); x.scale(d, d); portrait(x, art, b, h, monat()); return c; };
function maleStart() {
  const s = $('sp-start'), c = s.querySelector('.sp-bild canvas'), b = s.clientWidth, d = Math.min(devicePixelRatio || 1, 2), liste = freie(), m = monat(), k = Math.max(b / 1150, .25), h = Math.round(Math.min(540 * k, innerHeight * .34)) + $('sp-start').querySelector('h2').offsetTop + 34;
  c.style.height = h + 'px'; c.width = b * d; c.height = h * d;
  const z = (art, bahn, x, dir, o = {}) => ({art, bahn, x, dir, z: ruhe({m, t: x, ...o})});
  maleWelt(c.getContext('2d'), b, h, d, 800, WH - h / 2 / k, k, {land: baueLand(m), licht: .22, t: 3, nass: tagwahl ? '' : O.nass || '', wind: {quer: .4}, mond: O.mond || {licht: .5, zu: true}, brueche: [], akteure: [z(liste.includes('hirsch') ? 'hirsch' : 'rehgeiss', 2, 930, -1), z('sucher', 2, 640, 1, {beuge: 1}), z('keiler', 3, 740, 1, {gang: 1, ph: .3}), z('fuchs', 3, 1220, -1, {gang: 1, ph: .1}), z('rehbock', 0, 1075, 1)]}, false);
  s.querySelector('.sp-tage').innerHTML = TAGE.map(([w, n]) => `<button type="button" data-tag="${w}" aria-pressed="${w === tagwahl}">${n}</button>`).join('');
  $('sp-freititel').textContent = tagwahl ? `Am ${TAGE.find(t => t[0] === tagwahl)[1]} frei` : 'Heute frei';
  const u = s.querySelector('.sp-wild'); u.replaceChildren(...liste.map(a => { const l = document.createElement('li'); l.append(bild(a, 84, 54), WILD[a].n); return l; }));
  const r = Object.entries(O.best()).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]); $('sp-best').textContent = r.length ? 'Bestleistung: ' + r.map(([w, v]) => `${O.namen[w]} ${zahl(v)}`).join(', ') : ''; $('sp-best').style.cssText = 'font-weight:700;margin-top:6px';
}
function halte() { if (!G || G.pause || $('sp-buehne').hidden) return; G.pause = true; G.haelt = false; Tasten.clear(); cancelAnimationFrame(bildlauf); Ton.ruhe(); $('sp-halt').hidden = false; $('sp-weiter').focus({preventScroll: true}); }
function weiter() { if (!G?.pause) return; G.pause = false; $('sp-halt').hidden = true; Ton.start(); messe(); zuletzt = performance.now(); bildlauf = requestAnimationFrame(takt); }
function schluss() {
  const g = G; cancelAnimationFrame(bildlauf); bildlauf = 0; $('sp-buehne').hidden = true;
  const punkte = g.karte ? 0 : Math.max(0, g.punkte), rekord = O.fertig(punkte) && punkte > 0;
  $('sp-titel').textContent = g.karte ? 'Jagdkarte weg' : g.leer ? 'Magazin leer' : 'Büchsenlicht vorbei';
  $('sp-summe').textContent = zahl(g.karte ? 0 : g.punkte);
  const andere = Object.entries(O.best()).filter(([w, v]) => w !== O.ich && v > 0).map(([w, v]) => [O.namen[w], v]).sort((a, b) => b[1] - a[1])[0];
  $('sp-rang').innerHTML = ''; $('sp-rang').append(Object.assign(document.createElement('b'), {textContent: g.karte ? 'Die Strecke ist beschlagnahmt.' : RAENGE.find(r => g.punkte >= r[0])[1] + (rekord ? '. Neue Bestleistung!' : '')}), document.createElement('br'), g.karte ? 'Schau immer, wer da im Gebüsch hockt.' : andere ? punkte > andere[1] ? `Damit bist du vor ${andere[0]} (${zahl(andere[1])}).` : `${andere[0]} liegt mit ${zahl(andere[1])} vorne.` : `Deine Bestleistung: ${zahl(O.best()[O.ich] || 0)}`);
  const u = $('sp-ende').querySelector('.sp-strecke');
  u.replaceChildren(...g.strecke.map(e => { const l = document.createElement('li'), t = document.createElement('span'), p = document.createElement('span'); t.textContent = WILD[e.art].n; t.append(Object.assign(document.createElement('small'), {textContent: e.text})); p.textContent = e.n ? (e.n > 0 ? '+' : '') + zahl(e.n) : 'Jagdkarte weg'; if (e.n <= 0) p.className = 'weg'; l.append(bild(e.art, 64, 42), t, p); return l; }));
  if (!g.strecke.length) u.innerHTML = '<li style="display:block">Heute ohne Strecke. Schön war es trotzdem.</li>';
  $('sp-ende').hidden = false; $('sp-ende').querySelector('.sp-rolle').scrollTop = 0; if (rekord) Ton.spiel('horn'); G = null; $('sp-nochmal').focus({preventScroll: true});
}
function zurStartseite() { G = null; cancelAnimationFrame(bildlauf); for (const n of ['sp-buehne', 'sp-ende', 'sp-halt']) $(n).hidden = true; $('sp-start').hidden = false; maleStart(); }
function schliesse() { G = null; cancelAnimationFrame(bildlauf); Ton.ruhe(); wurzel.hidden = true; O.zu(); }

/* ---------- Bedienung ---------- */
const Tasten = new Set();
function baue() {
  document.head.append(Object.assign(document.createElement('style'), {textContent: STIL}));
  wurzel = Object.assign(document.createElement('div'), {id: 'spiel', innerHTML: HTML, hidden: true}); wurzel.setAttribute('role', 'dialog'); wurzel.setAttribute('aria-label', 'Letztes Büchsenlicht'); document.body.append(wurzel);
  /* Ziehen im Glas: relativ, auch mit dem Daumen daneben. Tippen im Weitblick: springt hin. */
  const zone = $('sp-zone'); let finger = null, lx = 0, ly = 0;
  zone.addEventListener('pointerdown', ev => { if (finger !== null) return; finger = ev.pointerId; lx = ev.clientX; ly = ev.clientY; zone.setPointerCapture(ev.pointerId); });
  zone.addEventListener('pointermove', ev => { if (ev.pointerId !== finger || !G || G.pause) return; const dx = ev.clientX - lx, dy = ev.clientY - ly, k = glask() / 1.15; lx = ev.clientX; ly = ev.clientY; G.x = klemm(G.x + dx / k, 0, WB); G.y = klemm(G.y + dy / k, 130, 592); });
  for (const e of ['pointerup', 'pointercancel']) zone.addEventListener(e, ev => { if (ev.pointerId === finger) finger = null; });
  const weit = $('sp-weit'), hin = ev => { if (!G || G.pause || ev.type === 'pointermove' && !ev.buttons) return; const r = weit.getBoundingClientRect(), k = weitk(); G.x = klemm((ev.clientX - r.left) / k, 0, WB); G.y = klemm(WH - F.h / k + (ev.clientY - r.top) / k, 130, 592); };
  weit.addEventListener('pointerdown', ev => { weit.setPointerCapture(ev.pointerId); hin(ev); }); weit.addEventListener('pointermove', hin);
  const s = $('sp-schuss'); let druck = null;
  s.addEventListener('pointerdown', ev => { if (!G || G.pause || G.laden > .05 || G.ende || !G.patronen) return; druck = ev.pointerId; s.setPointerCapture(ev.pointerId); G.haelt = true; });
  s.addEventListener('pointerup', ev => { if (ev.pointerId !== druck) return; druck = null; if (!G?.haelt) return; G.haelt = false; const r = s.getBoundingClientRect(); if (ev.clientX > r.left - 45 && ev.clientX < r.right + 45 && ev.clientY > r.top - 45 && ev.clientY < r.bottom + 45) schiess(); });
  s.addEventListener('pointercancel', ev => { if (ev.pointerId === druck) { druck = null; if (G) G.haelt = false; } });
  $('sp-pfiff').addEventListener('pointerdown', pfeif);
  const zoom = () => { if (G) { G.nah = !G.nah; anzeige(); Ton.spiel('klick'); } }; $('sp-zoom').addEventListener('pointerdown', zoom);
  /* Kein Zurückwischen vom Rand, keine Lupe, kein Zoomen während des Ansitzes */
  for (const n of ['sp-zone', 'sp-weit', 'sp-tasten', 'sp-info']) $(n).addEventListener('touchstart', ev => ev.preventDefault(), {passive: false});
  wurzel.addEventListener('gesturestart', ev => ev.preventDefault()); wurzel.addEventListener('contextmenu', ev => ev.preventDefault());
  addEventListener('keydown', ev => {
    if (!wurzel || wurzel.hidden) return;
    if (ev.key === 'Escape') { ev.preventDefault(); if (G && !G.pause) halte(); else if (!G) schliesse(); return; }
    if (!G || G.pause || ev.metaKey || ev.ctrlKey) return;
    if (ev.key.startsWith('Arrow')) { Tasten.add(ev.key); ev.preventDefault(); } else if (ev.key === ' ') { ev.preventDefault(); if (!ev.repeat && G.laden <= .05 && G.patronen && !G.ende) G.haelt = true; } else if (!ev.repeat && ev.key.toLowerCase() === 'p') pfeif(); else if (!ev.repeat && ev.key.toLowerCase() === 'z') zoom();
  });
  addEventListener('keyup', ev => { Tasten.delete(ev.key); if (ev.key === ' ' && G && !G.pause && !wurzel.hidden) { ev.preventDefault(); if (G.haelt) { G.haelt = false; schiess(); } } });
  $('sp-start').querySelector('.sp-tage').addEventListener('click', ev => { const b = ev.target.closest('[data-tag]'); if (!b) return; const l = ev.currentTarget.scrollLeft; tagwahl = b.dataset.tag; maleStart(); $('sp-start').querySelector('.sp-tage').scrollLeft = l; });
  const tonknopf = () => { $('sp-ton').innerHTML = TONBILD(Ton.an); $('sp-ton').setAttribute('aria-label', Ton.an ? 'Ton ausschalten' : 'Ton einschalten'); };
  $('sp-ton').onclick = () => { Ton.an = !Ton.an; O.merkeTon(Ton.an); Ton.an ? Ton.start() : Ton.ruhe(); tonknopf(); }; baue.ton = tonknopf;
  $('sp-los').onclick = beginne; $('sp-nochmal').onclick = beginne; $('sp-anders').onclick = zurStartseite; $('sp-heim').onclick = $('sp-zu').onclick = schliesse;
  $('sp-pause').onclick = halte; $('sp-weiter').onclick = weiter; $('sp-abbruch').onclick = zurStartseite;
  document.addEventListener('visibilitychange', () => { if (document.hidden) halte(); }); addEventListener('pagehide', halte);
  addEventListener('resize', () => { if (wurzel.hidden) return; if (!$('sp-start').hidden) maleStart(); else messe(); });
}
window.JagdSpiel = {
  /* o: heute, frei(gruppe, name, datum), wind {grad, kmh}, nass, mond {licht, zu}, ich, namen, best(), fertig(punkte) → neue Bestleistung?, ton, merkeTon(an), zu() */
  oeffne(o) { O = o; if (!wurzel) baue(); Ton.an = o.ton !== false; baue.ton(); tagwahl = ''; wurzel.hidden = false; zurStartseite(); $('sp-start').querySelector('.sp-rolle').scrollTop = 0; },
  get offen() { return !!wurzel && !wurzel.hidden; },
  get stand() { return G; },
};
}

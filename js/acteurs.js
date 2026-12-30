/* acteurs.js : chien, berger, canards, moutons, vaches. Corps modelés d'un seul tenant, peints par sommet, puis animés.
   Convention : tous les modèles regardent vers +X. */
(function () {
'use strict';
const T = THREE, { mesh, mat } = Monde; let eco = false; // eco : modèle allégé, pour les grands troupeaux
  const tube = (p, c, n = 24, m = 18) => Monde.tube(p, c, eco ? Math.max(3, n * .45 | 0) : n, eco ? Math.max(6, m * .55 | 0) : m),  SPH = [[8, 6], [12, 8], [16, 11]].map(a => new T.SphereGeometry(1, ...a));
const ell = (m, x, y, z, a, b, c, rz = 0) => { const g = Math.max(a, b, c), o = mesh(SPH[eco || g < .07 ? 0 : g < .3 ? 1 : 2], m, x, y, z); o.scale.set(a, b, c); o.rotation.z = rz; return o; };
const grp = (x, y, z, ...k) => { const g = new T.Group(); g.position.set(x, y, z); if (k.length) g.add(...k); return g; };
const L = (a, b, t) => a + (b - a) * t, ease = (o, k, v, t) => { o[k] = L(o[k] ?? v, v, t); return o[k]; };
let sd = 3; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
const bruit = (x, y, z, f = 1) => Math.sin(x * 7 * f + 1.7 * Math.sin(y * 5 * f)) * Math.cos(z * 8 * f + y * 6 * f) + .5 * Math.sin(x * 15 * f - z * 13 * f + y * 11 * f);
const meche = (c, x, y, z, l, r, rz, rx = 0) => { const m = mesh(new T.ConeGeometry(r, l, 8), mat(c), x, y, z); m.rotation.set(rx, 0, rz); m.scale.z = .75; return m; };
const OEIL = mat('#2a2220', true), LUEUR = mat('#ffffff', true);
function limb(cu, cl, foot, up, lo, u, l, fin = 1) { // patte à deux segments : profils haut et bas, puis pied
  const k = grp(0, -up, 0, tube(l.map(([t, a, b, x = 0]) => [x, -lo * t, a, b]), cl, fin ? 9 : 5, fin ? 10 : 7), foot), g = grp(0, 0, 0, tube(u.map(([t, a, b, x = 0]) => [x, -up * t, a, b]), cu, fin ? 9 : 5, fin ? 11 : 8), k); g.userData.k = k; return g;
}

/* ---------- Chien ---------- */
const NOIR = '#33313a', BLANC = '#fdfaf2', FEU = '#c47a3e', PIERRE = '#8d9aa6', NUIT = '#4b5561', CUIVRE = '#bf7440', SABLE = '#d3a672';
const merle = (x, y, z) => bruit(x, y, z, .9) > .35 ? NUIT : bruit(x + 3, y, z, 1.6) > .75 ? '#6d7985' : PIERRE;
const bleu = (x, y, z) => bruit(x, y, z, 5) > .45 ? '#a9b4bd' : bruit(x + 2, y, z, .7) > .9 ? NUIT : '#76838f';
const j = (x, y, z) => .035 * bruit(x, y, z, 2.2); // bord de tache irrégulier
const ROBES = {
  border: { corps: (x, y, z, s) => x > .4 + .22 * s + j(x, y, z) || s < -.8 + j(x, y, z) * 3 ? BLANC : NOIR, cou: (x, y, z, s, t) => s < .1 || t > .3 && t < .72 ? BLANC : NOIR, tete: (x, y, z, s) => x > .175 || s > 0 && Math.abs(z) < .02 + .012 * Math.cos(x * 20) && x > -.09 ? BLANC : NOIR, oreille: NOIR, haut: [BLANC, NOIR], bas: BLANC, queue: [NOIR, BLANC], poil: 1.1, forme: 'semi', long: 5, corpulence: 1, iris: '#d9942f' },
  aussie: { corps: (x, y, z, s) => x > .42 + .2 * s + j(x, y, z) || s < -.82 ? BLANC : merle(x, y, z), cou: (x, y, z, s, t) => s < 0 || t > .34 && t < .66 ? BLANC : merle(x, y, z), tete: (x, y, z, s) => x > .19 || s > 0 && Math.abs(z) < .022 && x > -.09 ? BLANC : s < -.05 && x > -.02 ? CUIVRE : merle(x, y, z), oreille: NUIT, haut: [CUIVRE, merle], bas: (x, y) => y < -.2 ? BLANC : CUIVRE, queue: [PIERRE, PIERRE], poil: 1.14, forme: 'tombe', long: 1, corpulence: 1.02, iris: '#7cc4e0' },
  beauceron: { corps: (x, y, z, s) => x > .44 && s < -.1 && Math.abs(z) > .04 ? FEU : NOIR, cou: NOIR, tete: (x, y, z, s) => x > .13 && s < .45 ? FEU : NOIR, oreille: NOIR, haut: [NOIR, NOIR], bas: (x, y) => y < -.06 ? FEU : NOIR, queue: [NOIR, NOIR], poil: .9, forme: 'tombe', long: 5, corpulence: 1.18, iris: '#a8662a', sourcil: FEU },
  heeler: { corps: (x, y, z, s) => x > .4 && s < -.2 || s < -.78 ? SABLE : bleu(x, y, z), cou: (x, y, z, s) => s < -.35 ? SABLE : bleu(x, y, z), tete: (x, y, z, s) => x < .17 && x > -.08 && Math.abs(z) > .04 && s > -.35 ? NUIT : x > .16 && s < .2 ? SABLE : bleu(x, y, z), oreille: NUIT, haut: [SABLE, bleu], bas: SABLE, queue: ['#76838f', '#76838f'], poil: 1, forme: 'droite', long: 4, corpulence: 1.03, iris: '#9a5d28', sourcil: SABLE }
};
function makeDog(id) {
  const R = ROBES[id], f = R.poil, root = new T.Group(), body = grp(0, .78, 0); root.add(body);
  body.add(tube([[-.67, .06, .02, .02], [-.62, .05, .12 * f, .14 * f], [-.46, .03, .19 * f, .235 * f], [-.2, .05, .175 * f, .2 * f], [.06, .02, .2 * f, .24 * f], [.3, .01, .215 * f, .275 * f], [.48, .05, .175 * f, .23 * f], [.58, .1, .09 * f, .12 * f], [.61, .11, .02, .02]], R.corps, 52, 32));
  const neck = grp(.46, .13, 0); body.add(neck); neck.add(tube([[-.2, -.2, .1, .12], [-.1, -.1, .185 * f, .215 * f], [.06, .05, .17 * f, .19 * f], [.18, .19, .13, .14], [.27, .28, .08, .09]], R.cou, 24, 24));
  const head = grp(.27, .29, 0); neck.add(head); head.scale.setScalar(1.13);
  head.add(tube([[-.18, .01, .02, .02], [-.14, .02, .105, .105], [-.03, .04, .155, .15], [.07, .03, .145, .135], [.14, -.01, .098, .1], [.21, -.035, .073, .072], [.3, -.04, .06, .06], [.355, -.04, .036, .04], [.37, -.04, .01, .01]], R.tete, 46, 32));
  const joue = R.tete(.02, -.05, .12, -.5); if (f > 1.05) for (const s of [-1, 1]) head.add(meche(joue, -.06, -.09, s * .11, .16, .055, 2.6, s * -.4));
  head.add(tube([[.08, -.1, .05, .02], [.18, -.115, .052, .022], [.28, -.112, .038, .016], [.315, -.105, .01, .008]], R.tete(.3, -.1, 0, -1), 10, 12), ell(mat('#e58a8a', true), .24, -.097, 0, .085, .012, .032), ell(mat('#2b2628'), .362, -.012, 0, .034, .028, .038));
  const eyes = []; for (const s of [-1, 1]) {
    const e = grp(.112, .062, s * .109, ell(mat(R.iris, true), 0, 0, 0, .03, .036, .02), ell(OEIL, .012, 0, s * .008, .022, .028, .016), ell(LUEUR, .026, .014, s * .016, .008, .009, .007)); eyes.push(e); head.add(e);
    if (R.sourcil) head.add(ell(mat(R.sourcil, true), .108, .128, s * .062, .024, .016, .022));
    const P = { droite: [[0, -.03, .06, .04], [0, .07, .075, .03], [.01, .17, .045, .022], [.015, .25, .006, .006]], semi: [[0, -.03, .06, .045], [-.005, .06, .08, .035], [.012, .13, .07, .028], [.055, .145, .048, .022], [.1, .1, .008, .008]], tombe: [[0, -.03, .05, .035], [.01, .035, .07, .028], [.03, .03, .078, .026], [.055, -.05, .06, .022], [.065, -.13, .008, .008]] }[R.forme];
    const ear = grp(-.055, .135, s * .1, tube(P, R.oreille, 18, 14)); ear.rotation.x = s * (R.forme === 'droite' ? .22 : R.forme === 'semi' ? .42 : .75); if (R.forme !== 'droite') ear.rotation.y = -s * (R.forme === 'tombe' ? .75 : .95); ear.userData = { s }; head.add(ear); (root.userData.ears = root.userData.ears || []).push(ear);
  }
  const tail = grp(-.62, .1, 0); body.add(tail); let q = tail; const n = R.long, segs = [];
  for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : .5, bout = i === n - 1, r = (R.long === 5 && f > 1 ? .055 + .045 * Math.sin(t * 2.6 + .3) : .055 - .02 * t) * f, s = grp(i ? -.135 : 0, 0, 0, ell(mat(bout ? R.queue[1] : R.queue[0]), -.07, 0, 0, .165, r, r * .85)); if (bout && f > 1 && n > 1) s.add(meche(R.queue[1], -.19, .005, 0, .15, .05, 1.57)); q.add(s); segs.push(s); q = s; }
  const legs = [[.32, -.02, 1], [.32, -.02, -1], [-.44, 0, 1], [-.44, 0, -1]].map(([x, y, s], i) => { const av = i < 2, pied = grp(0, -.36, 0, ell(mat(typeof R.bas === 'function' ? R.bas(0, -.3) : R.bas), .032, .012, 0, .078, .042, .056));
    const g = av ? limb(R.haut[0], R.bas, pied.children[0], .37, .36, [[-.3, .05, .06], [0, .088, .11], [.5, .068, .078], [1, .054, .056], [1.08, .02, .02]], [[-.08, .02, .02], [0, .052, .054], [.5, .043, .045], [.9, .046, .05], [1.02, .02, .02]]) : limb(R.haut[1], R.bas, pied.children[0], .37, .36, [[-.35, .04, .06], [0, .105, .165], [.45, .092, .13, .02], [.9, .06, .066], [1.08, .02, .02]], [[-.08, .02, .02], [0, .055, .062], [.45, .042, .046], [.9, .046, .05], [1.02, .02, .02]]);
    g.userData.k.children[1].position.set(.032, -.348, 0); g.position.set(x, y, s * .125); body.add(g); return g; });
  root.scale.setScalar(1.32 * R.corpulence);
  const st = { ph: 0, crouch: 0, lie: 0, sit: 0, wag: 0, sp: 0, neck: 0, y: .78, jump: 0, bite: 0 };
  return { root, st, update(dt, o) { // o : v, crouch, lie, sit, wag, drive, jump
    const k = 1 - Math.exp(-9 * dt), run = Math.min(1, o.v / 6.5); ease(st, 'crouch', o.crouch, k); ease(st, 'lie', o.lie ? 1 : 0, k * .9); ease(st, 'sit', o.sit ? 1 : 0, k); ease(st, 'wag', o.wag, k); ease(st, 'sp', o.v, k); st.bite = Math.max(0, st.bite - dt * 3);
    st.ph += dt * (3.2 + st.sp * 1.75) * (st.sp > .15 ? 1 : 0); const mv = Math.min(1, st.sp / 1.2), P = st.ph, amp = L(.42, .95, run) * mv * (1 - st.lie);
    const br = Math.sin(performance.now() / 1000 * (2.2 + o.drive * 3)) * .006;
    body.position.y = .78 - st.crouch * .2 - st.lie * .5 - st.sit * .1 + (run > .4 ? Math.abs(Math.sin(P)) * .13 * run : 0) + br; body.rotation.z = st.sit * .62 + (run > .4 ? Math.sin(P + .6) * .13 * run : 0) - st.crouch * .05;
    legs.forEach((g, i) => { const front = i < 2, gal = P + (front ? 0 : 2.4) + (i % 2) * .45, tro = P + ((i === 0 || i === 3) ? 0 : Math.PI), a = L(Math.sin(tro), Math.sin(gal), run), b = L(Math.cos(tro), Math.cos(gal), run);
      let h = a * amp, kn = -(Math.max(0, b)) * amp * 1.25; if (!front) kn = -kn * .8;
      const c = st.crouch * (1 - st.lie); h += c * (front ? .62 : -.6); kn += c * (front ? -1.15 : 1.15);
      h = L(h, front ? 1.45 : 1.15, st.lie); kn = L(kn, front ? .1 : -2.35, st.lie); if (front) h = L(h, -.55, st.sit); else { h = L(h, .8, st.sit); kn = L(kn, -1.75, st.sit); }
      g.rotation.z = h; g.userData.k.rotation.z = kn; });
    neck.rotation.z = -st.crouch * .92 - st.lie * .15 - st.sit * .4 + st.bite * .5; head.rotation.z = st.crouch * .86 + st.lie * .1 - st.sit * .16 - st.bite * .5; neck.position.x = .46 + st.crouch * .05 + st.bite * .1;
    const t = performance.now() / 1000; tail.rotation.z = L(L(.35, -.35, run), .95, Math.max(st.crouch, o.drive * .8)) - st.wag * 1.25; segs.forEach((s, i) => { s.rotation.y = Math.sin(t * 13 - i * .5) * .3 * st.wag; s.rotation.z = st.wag * -.12 + st.crouch * -.1; });
    for (const e of root.userData.ears) e.rotation.z = st.crouch * .5 + run * .45; for (const e of eyes) e.scale.setScalar(1 + o.drive * .3);
    root.position.y += st.jump = L(st.jump, o.jump, 1 - Math.exp(-12 * dt));
  } };
}

/* ---------- Troupeau ---------- */
function makeSheep(i) {
  sd = 11 + i * 97; const root = new T.Group(), noir = i % 13 === 4, w = noir ? '#6a5c58' : ['#fbf5e6', '#f6eedb', '#fffaf0'][i % 3], W = mat(w), F = mat(noir ? '#3a3331' : '#57504e'), body = grp(0, .82, 0); root.add(body);
  // toison : un nuage de boucles dont l'ombrage suit le corps, pas chaque boucle
  const P = [], N = [], I = [], S = new T.SphereGeometry(1, eco ? 6 : 8, eco ? 4 : 6), sp = S.attributes.position, boucle = (x, y, z, r) => { const o = P.length / 3; for (let k = 0; k < sp.count; k++) { const a = sp.getX(k), b = sp.getY(k), c = sp.getZ(k), px = x + a * r, py = y + b * r, pz = z + c * r; P.push(px, py, pz); let nx = a * .42 + px / .75, ny = b * .42 + (py - .02) / .52, nz = c * .42 + pz / .52; const l = Math.hypot(nx, ny, nz); N.push(nx / l, ny / l, nz / l); } for (const v of S.index.array) I.push(v + o); };
  const nb = eco ? 18 : 34; for (let k = 0; k < nb; k++) { const u = 1 - 2 * (k + .5) / nb, a = k * 2.39996, r = Math.sqrt(1 - u * u); boucle(u * .52, Math.sin(a) * r * .35 + .01, Math.cos(a) * r * .33, (eco ? .25 : .185) + rnd() * .025); }
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); G.setIndex(I); body.add(mesh(G, W), ell(W, 0, .02, 0, .58, .4, .4), ell(W, -.66, .1, 0, .1, .13, .09, .5));
  const neck = grp(.5, .14, 0, ell(W, .05, .06, 0, .23, .22, .21)), V = '#57504e', t = noir ? '#3a3331' : V; body.add(neck);
  neck.add(tube([[.08, .22, .03, .03], [.13, .24, .12, .125], [.23, .2, .125, .13], [.34, .11, .092, .1], [.42, .035, .07, .072], [.465, 0, .02, .02]], t, 12, 12), ell(W, .13, .32, 0, .13, .085, .12), ell(W, .2, .345, .04, .07, .06, .07), ell(W, .06, .3, 0, .1, .1, .13));
  for (const s of [-1, 1]) { const o = ell(F, .16, .24, s * .2, .045, .034, .11); o.rotation.x = s * .28; neck.add(o, ell(LUEUR, .27, .225, s * .108, .026, .03, .016), ell(OEIL, .284, .222, s * .114, .015, .02, .012)); }
  if (i === 0) neck.add(ell(mat('#e8b23a'), .16, -.14, 0, .075, .085, .075)); // la meneuse porte la cloche
  const legs = [[.3, 1], [.3, -1], [-.34, 1], [-.34, -1]].map(([x, s]) => { const g = limb(t, t, ell(F, .012, -.29, 0, .056, .04, .046), .28, .3, [[-.2, .05, .06], [.3, .06, .066], [1, .043, .045], [1.1, .015, .015]], [[-.1, .015, .015], [0, .043, .045], [.6, .036, .038], [1, .04, .042]], 0); g.position.set(x, -.22, s * .18); body.add(g); return g; });
  root.scale.setScalar(1.22); return quad(root, body, neck, legs, .82);
}
function makeCow(i) {
  sd = 31 + i * 71; const root = new T.Group(), k = i * 1.7, P = [['#b9683a', '#fbf4e4'], ['#4a403e', '#fbf4e4'], ['#d39a5c', '#f7e8cc'], ['#a85a34', '#fbf4e4']][i % 4], robe = (x, y, z, s) => bruit(x * .28 + k, y * .32, z * .3 + (z > 0 ? 1.3 : 0), 1) > -.08 && s > -.75 ? P[0] : P[1], rose = '#ecb7a6', body = grp(0, 1.42, 0); root.add(body);
  body.add(tube([[-1.24, .2, .03, .03], [-1.17, .16, .3, .33], [-.9, .06, .44, .53], [-.35, -.02, .52, .6], [.2, -.02, .51, .59], [.68, .05, .42, .55], [.98, .1, .3, .42], [1.12, .12, .05, .1]], robe, 36, 24), ell(mat(rose), -.62, -.5, 0, .24, .19, .21));
  const neck = grp(1, .14, 0, tube([[-.3, -.08, .28, .38], [.05, .02, .24, .33], [.35, .12, .19, .25], [.6, .22, .1, .14]], (x, y, z, s) => robe(x + 1, y, z, s), 18, 20)); body.add(neck);
  neck.add(tube([[.36, .33, .05, .04], [.44, .32, .19, .18], [.58, .24, .2, .2], [.74, .08, .16, .165], [.87, -.06, .145, .14], [.95, -.14, .1, .09], [.975, -.165, .02, .02]], (x, y, z, s) => x > .83 ? rose : Math.abs(z) < .06 && s > 0 || x > .72 ? P[1] : P[0], 24, 20));
  for (const s of [-1, 1]) { const o = ell(mat(P[0]), .43, .3, s * .3, .055, .075, .16); o.rotation.x = s * .25; neck.add(o, ell(LUEUR, .62, .3, s * .178, .038, .046, .02), ell(OEIL, .636, .297, s * .188, .024, .034, .014), ell(mat('#9a6458', true), .935, -.09, s * .06, .02, .024, .022)); const h = tube([[0, -.04, .055, .055], [.02, .08, .045, .045], [.08, .18, .03, .03], [.15, .23, .006, .006]], (x, y) => y > .16 ? '#7b6a58' : '#f0e5cb', 10, 10); h.position.set(.44, .47, s * .13); h.rotation.x = s * .55; neck.add(h); }
  if (i === 0) neck.add(mesh(new T.CylinderGeometry(.09, .15, .22, 10), mat('#d9a02f'), .3, -.36, 0));
  const tail = grp(-1.18, .34, 0, tube([[0, 0, .05, .05], [-.06, -.3, .035, .035], [-.03, -.9, .025, .025]], P[0], 10, 8), ell(mat(P[0]), -.03, -1, 0, .07, .16, .07)); tail.rotation.z = -.14; body.add(tail);
  const legs = [[.62, 1], [.62, -1], [-.78, 1], [-.78, -1]].map(([x, s], n) => { const g = limb(n < 2 ? P[1] : P[0], P[1], ell(mat('#6d5a4c'), .02, -.53, 0, .115, .07, .1), .55, .55, [[-.3, .1, .14], [.1, .16, .2], [.6, .115, .13], [1, .095, .1], [1.08, .03, .03]], [[-.08, .03, .03], [0, .095, .1], [.5, .068, .072], [.9, .085, .09], [1, .07, .075]], 0); g.position.set(x, -.34, s * .27); body.add(g); return g; });
  const q = quad(root, body, neck, legs, 1.42, .6); const u = q.update; q.update = (dt, o) => { u(dt, o); tail.rotation.x = Math.sin(performance.now() / 700 + i) * .3; }; return q;
}
function quad(root, body, neck, legs, y, slow = 1) {
  const st = { ph: rnd() * 6, sp: 0, n: 0, stomp: 0 };
  return { root, update(dt, o) { const k = 1 - Math.exp(-7 * dt); ease(st, 'sp', o.v, k); st.ph += dt * (2.5 + st.sp * 2.1) * slow * (st.sp > .12 ? 1 : 0); const run = Math.min(1, st.sp / 4), a = L(.4, .75, run) * Math.min(1, st.sp);
    legs.forEach((g, i) => { const p = st.ph + ((i === 0 || i === 3) ? 0 : Math.PI) * (1 - run * .5); g.rotation.z = Math.sin(p) * a; g.userData.k.rotation.z = (i < 2 ? -1 : 1) * Math.max(0, Math.cos(p)) * a; });
    if (o.face) { st.stomp += dt * 5; const s = Math.max(0, Math.sin(st.stomp)); legs[0].rotation.z = s * .9; legs[0].userData.k.rotation.z = -s * 1.2; }
    ease(st, 'n', o.face ? -.5 : o.graze ? -1.25 : .12 + o.stress * .35, k * .5); neck.rotation.z = st.n + Math.sin(st.ph * 2) * .05 * run; body.position.y = y + Math.abs(Math.sin(st.ph)) * .07 * run; body.rotation.z = Math.sin(st.ph * 2) * .035 * run - (o.face ? .06 : 0); body.position.z = o.stress > .75 ? Math.sin(performance.now() / 22) * .012 : 0; } };
}
function makeDuck(i) { // canard coureur indien : une bouteille sur pattes
  const root = new T.Group(), C = [['#fffaf0', '#fffaf0'], ['#c79a69', '#9b6f49'], ['#fffaf0', '#cfa06a'], ['#8b9a78', '#3f7d5f']][i % 4], O = mat('#f2a03c'), body = grp(0, .5, 0); root.add(body);
  body.add(tube([[-.4, -.1, .015, .012], [-.31, -.12, .075, .05], [-.2, -.09, .14, .12], [-.04, 0, .18, .185], [.09, .12, .155, .165], [.17, .27, .09, .095], [.18, .36, .03, .03]], (x) => x < -.24 ? C[1] : C[0], 22, 16)); for (const s of [-1, 1]) body.add(ell(mat(C[1]), -.06, .01, s * .15, .19, .095, .045, .7));
  const neck = grp(.17, .27, 0, tube([[-.03, -.08, .07, .08], [0, .06, .072, .075], [.015, .2, .055, .057], [.02, .32, .06, .06], [.03, .36, .03, .03]], C[0], 10, 10), ell(mat(C[1]), .045, .37, 0, .1, .088, .08), tube([[.11, .355, .045, .035], [.18, .345, .046, .024], [.25, .34, .04, .016], [.27, .34, .008, .006]], '#f2a03c', 8, 12)); for (const s of [-1, 1]) neck.add(ell(OEIL, .082, .392, s * .068, .017, .02, .012), ell(LUEUR, .09, .4, s * .077, .006, .007, .005)); body.add(neck);
  const legs = [1, -1].map(s => { const g = grp(-.02, -.17, s * .08, mesh(new T.CylinderGeometry(.022, .022, .3, 6), O, 0, -.14, 0), ell(O, .05, -.3, 0, .09, .018, .065)); body.add(g); return g; }), st = { ph: i, sp: 0, n: 0 };
  root.scale.setScalar(1.35);
  return { root, update(dt, o) { const k = 1 - Math.exp(-8 * dt); ease(st, 'sp', o.v, k); st.ph += dt * (5 + st.sp * 5) * (st.sp > .1 ? 1 : 0); const a = Math.min(1, st.sp); legs[0].rotation.z = Math.sin(st.ph) * .6 * a; legs[1].rotation.z = -Math.sin(st.ph) * .6 * a; body.rotation.x = Math.sin(st.ph) * .15 * a; body.position.y = .5 + Math.abs(Math.cos(st.ph)) * .03 * a; ease(st, 'n', o.graze ? -1.7 : -.05 + o.stress * .2, k * .5); neck.rotation.z = st.n; } };
}

/* ---------- Berger ---------- */
function makeShepherd() { // béret, veste bleue, besace : l'artzain
  const root = new T.Group(), VESTE = '#5f8aa8', OMBRE = '#527a97', PANT = '#7a5f49', PEAU = '#fbcda8', LAINE = '#ddd0b4', CUIR = '#8a5a38', BOTTE = '#5a4233', body = grp(0, 1.05, 0); root.add(body);
  body.add(tube([[0, -.2, .1, .08], [0, -.17, .285, .225], [0, .05, .27, .215], [0, .3, .265, .205], [0, .52, .265, .185], [0, .65, .17, .14], [0, .7, .06, .06]], (x, y, z, s) => y > .02 && Math.abs(z - .27 + y * .66) < .032 ? CUIR : y < -.13 ? OMBRE : x > .1 && Math.abs(z) < .078 ? LAINE : VESTE, 56, 60));
  for (const s of [-1, 1]) body.add(mesh(new T.BoxGeometry(.03, .11, .13), mat(OMBRE), .2, -.02, s * .14)); // poches
  const ech = tube([[0, .6, .15, .13], [0, .66, .19, .17], [0, .73, .17, .15], [0, .77, .1, .09]], '#cdbb98', 10, 20); body.add(ech, ell(mat('#cdbb98'), .17, .56, .05, .035, .11, .055, .15));
  body.add(mesh(new T.BoxGeometry(.3, .25, .12), mat(CUIR), -.02, -.04, .33), mesh(new T.BoxGeometry(.32, .12, .14), mat('#9b6841'), -.02, .06, .33));
  const head = grp(0, 1, 0); head.scale.set(1.3, 1.42, 1.3); body.add(head);
  head.add(tube([[0, -.18, .04, .05], [.01, -.14, .1, .105], [0, -.04, .148, .15], [0, .06, .15, .15], [0, .15, .1, .1], [0, .18, .02, .02]], PEAU, 22, 26), ell(mat(PEAU), .155, -.025, 0, .034, .03, .03), ell(mat('#75492f'), -.055, .015, 0, .118, .135, .146));
  for (const s of [-1, 1]) head.add(ell(mat(PEAU), -.005, -.02, s * .152, .028, .04, .018), ell(mat('#75492f'), .035, .04, s * .138, .035, .055, .02), ell(OEIL, .143, .02, s * .054, .012, .021, .014), ell(mat('#75492f', true), .143, .064, s * .056, .012, .008, .028), ell(mat('#eea58a', true), .124, -.045, s * .084, .018, .02, .026)); head.add(ell(mat('#a85c48', true), .143, -.088, 0, .008, .008, .034));
  const beret = tube([[0, .085, .152, .152], [0, .115, .16, .16], [0, .135, .205, .2], [.005, .165, .236, .23], [0, .198, .215, .21], [-.01, .222, .13, .13], [-.01, .23, .02, .02]], (x, y) => y < .118 ? '#38343c' : '#4d4852', 20, 30); beret.rotation.z = .09; head.add(beret, ell(mat('#4d4852'), -.03, .24, 0, .012, .03, .012)); // txapela
  const legs = [1, -1].map(s => { const g = limb(PANT, (x, y) => y < -.3 ? BOTTE : PANT, ell(mat(BOTTE), .055, -.475, 0, .155, .068, .088), .46, .48, [[-.15, .1, .1], [.1, .135, .14], [.6, .11, .115], [1, .092, .095], [1.08, .03, .03]], [[-.08, .03, .03], [0, .092, .095], [.55, .088, .092], [.62, .094, .098], [1, .08, .085]]); g.position.set(0, -.08, s * .115); body.add(g); return g; });
  const arm = s => { const g = grp(0, .56, s * .25, tube([[0, .06, .06, .06], [0, .01, .095, .1], [.02, -.25, .078, .08], [.02, -.5, .07, .072], [.02, -.54, .055, .055]], (x, y) => y < -.47 ? OMBRE : VESTE, 16, 16), ell(mat(PEAU), .025, -.585, 0, .062, .066, .055)); body.add(g); return g; }; const aL = arm(-1), aR = arm(1);
  const stick = grp(0, -.6, 0, tube([[0, -.95, .026, .026], [.01, 0, .028, .028], [0, 1.1, .026, .026], [.03, 1.24, .026, .026], [.13, 1.32, .026, .026], [.23, 1.24, .025, .025], [.235, 1.14, .02, .02]], '#a06d40', 26, 7)); aR.add(stick);
  root.scale.set(1.3, 1.08, 1.3); const st = { ph: 0, sp: 0, s: 0, c: 0 };
  return { root, update(dt, o) { const k = 1 - Math.exp(-11 * dt); ease(st, 'sp', o.v, k); ease(st, 's', o.stick ? 1 : 0, k * 1.2); ease(st, 'c', o.cheer > 0 ? 1 : 0, k); st.ph += dt * (1.5 + st.sp * 1.5) * (st.sp > .15 ? 1 : 0); const a = Math.min(.75, st.sp * .17), s = Math.sin(st.ph);
    legs[0].rotation.z = s * a; legs[1].rotation.z = -s * a; legs[0].userData.k.rotation.z = -Math.max(0, Math.cos(st.ph)) * a; legs[1].userData.k.rotation.z = -Math.max(0, -Math.cos(st.ph)) * a; body.position.y = 1.05 + Math.abs(Math.cos(st.ph)) * .04 * a;
    aL.rotation.z = L(-s * a * .8, 2.5 + Math.sin(performance.now() / 70) * .3, st.c); aL.rotation.x = L(.12, .5, st.c); aR.rotation.z = L(.35 + s * a * .3, 1.45, st.s); aR.rotation.x = -.12; stick.rotation.z = L(-.35 - s * a * .3, -1.5, st.s); body.rotation.z = -st.s * .12 - Math.min(.1, st.sp * .015); } };
}
const leger = f => i => { eco = true; try { return f(i); } finally { eco = false; } };
window.Acteurs = { leger: { mouton: leger(makeSheep), vache: leger(makeCow) }, makeDog, makeShepherd, make: { mouton: makeSheep, vache: makeCow, canard: makeDuck } };
})();

/* sim.js : toute la logique du jeu, sans aucun affichage.
   Le chien, le troupeau, l'apprentissage, les objectifs. Testable avec Node. */
(function (root) {
'use strict';
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const hyp = (x, z) => Math.sqrt(x * x + z * z); // bien plus rapide que Math.hypot, appelé des milliers de fois par image

/* ---------- Données à régler ---------- */
// puissance, instinct, tetu, vitesse, sensible : 0 à 1
const BREEDS = {
  border: { nom: 'Border collie', chien: 'Fly', puissance: .55, instinct: .9, tetu: .3, vitesse: 8.6, sensible: .8, habit: .32, croque: .6,
    mot: "Travaille au regard. Rapide et fin, mais son instinct déborde vite et il encaisse mal le bâton." },
  aussie: { nom: 'Berger australien', chien: 'Nouk', puissance: .62, instinct: .6, tetu: .42, vitesse: 7.8, sensible: .55, habit: .36, croque: .4,
    mot: "Équilibré et joyeux. Pardonne les erreurs de timing. Le bon chien pour commencer." },
  beauceron: { nom: 'Beauceron', chien: 'Ulysse', puissance: .84, instinct: .66, tetu: .62, vitesse: 7.4, sensible: .4, habit: .26, croque: .52,
    mot: "Calme et imposant. Tient tête aux vaches, mais discute les ordres." },
  heeler: { nom: 'Bouvier australien', chien: 'Rouille', puissance: .96, instinct: .8, tetu: .82, vitesse: 7.6, sensible: .22, habit: .18, croque: .78,
    mot: "Un roc qui pince les jarrets. Terrible avec les canards, précieux avec les vaches." }
};
const SPECIES = {
  canard: { nom: 'Canards', un: 'le canard', n: 9, speed: 3.3, flightR: 8, resist: .1, sep: 1, coh: 1.35, nerf: 1.55, faceR: 1.8, r: .32, stopD: 2.3, orbit: 5.4, cercle: 6, par: 110,
    mot: "Très groupés, très nerveux. Un chien trop chaud les fait exploser." },
  mouton: { nom: 'Moutons', un: 'la brebis', n: 10, speed: 5, flightR: 10, resist: .46, sep: 1.6, coh: 1, nerf: 2.1, faceR: 3.2, r: .55, stopD: 3.1, orbit: 7.6, cercle: 7, par: 130,
    mot: "Le grand classique. Une meneuse peut se retourner et taper du pied." },
  vache: { nom: 'Vaches', un: 'la vache', n: 6, speed: 4, flightR: 10, resist: .68, sep: 2.9, coh: 1, nerf: 1.8, faceR: 4.4, r: 1, stopD: 3.4, orbit: 8.6, cercle: 9, par: 170,
    mot: "Lourdes et sûres d'elles. Sans assurance, ton chien se fait charger." }
};
const STAGES = [
  { nom: 'Rassembler', mot: "Ramène le troupeau dans le cercle et garde-le au calme." },
  { nom: 'La porte', mot: "Fais passer le troupeau entre les barrières, puis regroupe-le." },
  { nom: 'Le parc', mot: "Deux groupes, une porte, et tout le monde au parc." },
  { nom: 'Concours', mot: "Le parcours complet, noté sur 100. Chaque faute coûte des points." }
];
const SKILLS = [
  { id: 'timing', qui: 'maitre', nom: 'Le bon moment', niv: 1, mot: "Tu as deux fois plus de temps pour récompenser un comportement." },
  { id: 'calme', qui: 'maitre', nom: 'Voix calme', niv: 2, mot: "Tes encouragements apaisent la prédation au lieu de l'exciter." },
  { id: 'lecture', qui: 'maitre', nom: 'Lire le troupeau', niv: 2, mot: "Affiche au sol le point d'équilibre et la zone de fuite." },
  { id: 'baton', qui: 'maitre', nom: 'Bâton juste', niv: 3, mot: "Le bâton entame deux fois moins l'assurance du chien." },
  { id: 'sifflet', qui: 'maitre', nom: 'Sifflet', niv: 4, mot: "Le chien t'écoute aussi bien de loin que de près." },
  { id: 'equilibre', qui: 'chien', nom: "Point d'équilibre", niv: 1, mot: "Il s'arrête seul à l'opposé de toi et te ramène le troupeau." },
  { id: 'large', qui: 'chien', nom: 'Contour large', niv: 2, mot: "Il s'écarte d'abord, puis contourne presque moitié plus loin : le troupeau reste calme." },
  { id: 'derriere', qui: 'chien', nom: 'Regarde derrière', niv: 2, mot: "Nouvel ordre : il va chercher l'animal le plus isolé." },
  { id: 'regard', qui: 'chien', nom: 'Regard de loup', niv: 3, mot: "Sa présence augmente. Il gagne plus de face-à-face." },
  { id: 'pincer', qui: 'chien', nom: 'Pincé contrôlé', niv: 3, mot: "Nouvel ordre : une morsure brève et propre, pour débloquer un animal." },
  { id: 'souffle', qui: 'chien', nom: 'Second souffle', niv: 4, mot: "Il se fatigue moins et redescend plus vite à l'arrêt." }
];
const CMDS = { gauche: 'Gauche', droite: 'Droite', marche: 'Pousse', stop: 'Stop', rappel: 'Au pied', derriere: 'Derrière', pincer: 'Pince' };

/* L'estive : la grande épreuve libre. Le terrain est partagé avec le décor. */
const ESTIVE = {
  T: { cx: 0, cz: -55, hx: 68, hz: 108 }, parc: { x: 10, z: 40, w: 24, d: 15, o: 12 },
  mur: { z: -30, x0: -1, x1: 21, l: 76 }, lac: { x: -22, z: -96, r: 12 },
  rocs: [[30, -58, 3], [-46, -52, 3.6], [8, -122, 3.2], [52, -108, 4], [-52, -132, 3.4], [22, -84, 2.2], [-20, -8, 2], [44, 2, 2.6]],
  lots: { petit: { nom: '20 brebis', mot: 'Trois groupes. Pour découvrir la montagne.', sp: 'mouton', n: 20, g: [[-38, -72], [36, -98], [-4, -140]] },
    grand: { nom: '40 brebis', mot: 'Cinq groupes et de la distance.', sp: 'mouton', n: 40, g: [[-40, -72], [40, -78], [26, -118], [-46, -112], [-8, -146]] },
    vaches: { nom: '12 vaches', mot: 'Peu nombreuses, mais sûres d\'elles.', sp: 'vache', n: 12, g: [[-36, -70], [38, -100], [-6, -142]] } }
};
/* Humeurs du troupeau : coh = envie d'être ensemble, sep = espace voulu, jeu = part de caprice */
const HUMEURS = {
  calme: { nom: 'Tranquille', coh: 1, sep: 1, jeu: 0 }, soude: { nom: 'Se serre', coh: 1.9, sep: .85, jeu: 0 }, seul: { nom: 'Chacun pour soi', coh: .4, sep: 1.2, jeu: .55 },
  elan: { nom: 'Sur sa lancée', coh: 1.1, sep: 1, jeu: 0 }, broute: { nom: "S'étale pour manger", coh: .22, sep: 2.1, jeu: 0 }
};

const need = lvl => Math.round(70 * Math.pow(lvl, 1.3));
/* Caractère de départ d'un chiot. Il évolue ensuite avec l'éducation. */
const TEMPERS = {
  franc: { nom: 'Franc', base: 56, mot: "Curieux, sans excès. Il apprend de ses erreurs, et des tiennes." },
  craintif: { nom: 'Craintif', base: 36, sensible: .2, puissance: -.05, croque: -.1, mot: "Il doute vite. Peu de bâton, beaucoup de petites victoires." },
  fougueux: { nom: 'Fougueux', base: 60, instinct: .1, croque: .15, conc: -.06, mot: "Il démarre au quart de tour. Le calme sera ta première leçon." },
  dur: { nom: 'Dur', base: 66, tetu: .15, sensible: -.2, dur: .22, mot: "Il encaisse tout et n'en fait qu'à sa tête. La constance paie, pas la force." },
  pose: { nom: 'Posé', base: 54, instinct: -.12, croque: -.12, conc: .08, mot: "Calme et attentif. Il faudra parfois aller chercher son envie." }
};
const ORDRES = ['gauche', 'droite', 'marche', 'stop', 'rappel'];
function newPup(breed, temper, nom, uid) {
  const b = BREEDS[breed], t = TEMPERS[temper];
  return { id: breed, uid, nom, temper, age: 8, seances: 0, xp: 0, level: 1, pts: 0, skills: [], lien: 10, croque: clamp(b.croque + (t.croque || 0), .1, .95), base: t.base, dur: t.dur || 0, conc: .1 + (t.conc || 0),
    habits: { gauche: 0, droite: 0, marche: 0, stop: 0, rappel: .15, derriere: .1, pincer: .1 }, acquis: {}, cours: { lecons: {}, ferme: {}, concours: 0 } };
}
// complète une ancienne sauvegarde
function upgrade(d) { if (d.base === undefined) d.base = 56; if (d.dur === undefined) d.dur = 0; if (d.conc === undefined) d.conc = .35; if (!d.acquis) d.acquis = {}; return d; }
const mature = d => d.age === undefined ? 1 : clamp((d.age - 8) / 16);
function derive(d) {
  const b = Object.assign({}, BREEDS[d.id]), t = TEMPERS[d.temper] || {}, m = mature(d);
  for (const k of ['puissance', 'instinct', 'tetu', 'sensible']) b[k] = clamp(b[k] + (t[k] || 0), .05, 1);
  b.puissance *= .8 + .2 * m; b.vitesse *= .92 + .08 * m; return b;
}
const reps = d => Math.round(9 + 8 * derive(d).tetu); // renforcements nécessaires pour qu'un ordre soit acquis
const palier = (d, k) => { const h = d.habits[k]; return d.acquis[k] ? 4 : h < .08 ? 0 : h < .35 ? 1 : h < .7 ? 2 : 3; };
const PALIERS = ['Inconnu', 'Il découvre', 'Il comprend', 'Presque sûr', 'Acquis'];
function caractere(d) {
  if (d.base < 41) return { nom: 'Craintif', mot: "Il cherche ton accord avant d'oser. Des réussites faciles et un bâton rare le feront grandir." };
  if (d.dur > .45) return { nom: 'Endurci', mot: "À force de pression, il ne l'entend plus. Moins de bâton, mieux relâché, lui rendra sa finesse." };
  if (d.croque > .68) return { nom: 'Fougueux', mot: "Sa prédation décide encore souvent à sa place. Chaque charge coupée à temps l'aide." };
  if (d.lien > 60 && d.base > 52) return { nom: 'Complice', mot: "Il travaille avec toi, plus seulement pour les bêtes." };
  if (d.base > 68) return { nom: 'Sûr de lui', mot: "Il prend sa place face aux bêtes sans demander la permission." };
  return { nom: 'Franc', mot: "Équilibré : il ose, il se trompe, il recommence." };
}
function newDog(id) {
  const b = BREEDS[id], h = b.habit;
  return { id, xp: 0, level: 1, pts: 1, skills: [], lien: 20, croque: b.croque, base: 56, dur: 0, conc: .35, acquis: {},
    habits: { gauche: h, droite: h, marche: h + .1, stop: h - .04, rappel: h + .05, derriere: h, pincer: h } };
}
const newMaster = () => ({ xp: 0, level: 1, pts: 1, skills: [] });

const CALME = { etat: 'calme', coh: 1, sep: 1, jeu: 0 };
/* ---------- Simulation ---------- */
class Sim {
  constructor({ dog, master, species, stage = 0, emit = () => {}, rng = Math.random, drill = null, concours = 0, estive = null }) {
    upgrade(dog); Object.assign(this, { dogP: dog, master, species, stage, rng, drill, concours });
    this.estive = estive ? ESTIVE.lots[estive] : null; this.T = estive ? ESTIVE.T : { cx: 0, cz: 0, hx: 38, hz: 38 }; this.rocs = estive ? [[ESTIVE.lac.x, ESTIVE.lac.z, ESTIVE.lac.r], ...ESTIVE.rocs] : []; this.gt = -1; this.ancre = null; this.dp = 0; this.k = {}; this.doux = !!(drill && drill.doux); this.duelRate = 1; this.flightK = 1; this.loinMax = drill && drill.id === 'retour' ? 17 : estive ? 45 : 26; this.eleve = dog.age !== undefined; this.lost = null; this.badT = 0; this.confT = 0;
    this.log = { bon: 0, tard: 0, inconnu: 0, refus: 0, mordRec: 0, nonCorr: 0, injuste: 0, long: 0, chaud: 0, vide: 0, duelW: 0, duelL: 0, coupe: 0, elan: 0, ramene: 0, rel: 0, capt: 0, baton: 0 };
    this.avant = { habits: Object.assign({}, dog.habits), conc: dog.conc, base: dog.base, croque: dog.croque, lien: dog.lien, car: caractere(dog).nom };
    this.emit = (t, e) => { if (drill && drill.on && !this.over) drill.on(this, t, e); emit(t, e); };
    this.S = SPECIES[species]; this.B = derive(dog); this.need = reps(dog);
    this.t = 0; this.time = 0; this.role = 'maitre'; this.over = false;
    this.nips = 0; this.stressSum = 0; this.stats = { 'R+': 0, 'R-': 0, 'P+': 0, 'P-': 0, rate: 0 };
    this.h = { x: 0, z: 22, vx: 0, vz: 0, a: -Math.PI / 2, stick: false, stickT: 0, cheer: 0 };
    this.d = { x: -2.2, z: 21, vx: 0, vz: 0, a: -Math.PI / 2, mode: 'idle', since: 0, arousal: 30, conf: dog.base, souffle: 100, att: 100, spon: null, sponEnd: -9, turned: 0, bark: 0, sat: 0, obeyed: false, elan0: -9, elanT: -9 }; this.flanc = null; this.recal = null;
    this.pending = null; this.refused = null; this.tries = 0; this.duel = null; this.yieldT = -9; this.lastNip = -9; this.lastCharge = -9;
    if (estive) { this.h.x = 10; this.h.z = 8; this.d.x = 7.6; this.d.z = 7; }
    this.buildGoals(); this.spawn(); this.measure(); if (drill && drill.place) { drill.place(this); this.measure(); }
  }
  has(id) { if (this.drill && this.drill.libre && this.drill.id === id) return true; return this.dogP.skills.includes(id) || this.master.skills.includes(id); }

  buildGoals() {
    const r = this.S.cercle; this.walls = []; this.gates = []; this.pen = null;
    const gate = (x, z, w) => {
      const g = { type: 'porte', x, z, w, label: 'Passe la porte' };
      this.gates.push(g);
      this.walls.push([x - w / 2 - 4, z, x - w / 2, z], [x + w / 2, z, x + w / 2 + 4, z]);
      return g;
    };
    const big = this.species === 'vache' ? 2 : 0; if (this.drill) { this.goals = []; this.gi = 0; this.hold = 0; return; }
    if (this.estive) {
      const p = this.pen = Object.assign({ type: 'parc', label: 'Tous à la bergerie' }, ESTIVE.parc), M = ESTIVE.mur, x0 = p.x - p.w / 2, x1 = p.x + p.w / 2, z0 = p.z - p.d / 2, z1 = p.z + p.d / 2, a = p.x - p.o / 2, b = p.x + p.o / 2;
      this.walls.push([x0, z0, x0, z1], [x1, z0, x1, z1], [x0, z1, x1, z1], [x0, z0, a, z0], [b, z0, x1, z0], [a, z0, a - 13, z0 - 12], [b, z0, b + 13, z0 - 12], [-M.l, M.z, M.x0, M.z, 'pierre'], [M.x1, M.z, M.l, M.z, 'pierre']);
      this.goals = [p]; this.gi = 0; this.hold = 0; return;
    }
    if (this.stage === 0) this.goals = [{ type: 'cercle', x: 0, z: 13, r, hold: 3, label: 'Rassemble dans le cercle' }];
    if (this.stage === 1) this.goals = [gate(-10, 4, 8 + big), { type: 'cercle', x: -8, z: 21, r, hold: 3, label: 'Regroupe dans le cercle' }];
    if (this.stage >= 2) {
      const p = this.pen = { type: 'parc', x: -14, z: 25, w: 13, d: 10, o: 6.5 + big, label: 'Mets-les au parc' };
      const x0 = p.x - p.w / 2, x1 = p.x + p.w / 2, z0 = p.z - p.d / 2, z1 = p.z + p.d / 2;
      this.walls.push([x0, z0, x0, z1], [x1, z0, x1, z1], [x0, z1, x1, z1], [x0, z0, p.x - p.o / 2, z0], [p.x + p.o / 2, z0, x1, z0]);
      this.goals = this.stage === 3 ? [{ type: 'cercle', x: 3, z: 9, r: r + 1, hold: 2, label: 'Ramène dans le cercle' }, gate(13, -3, 9 + big), gate(-8, -1, 9 + big), p] : [gate(-6, 3, 8 + big), p];
    }
    this.gi = 0; this.hold = 0;
  }
  spawn() {
    const S = this.S, R = this.rng; this.animals = [];
    const D = this.drill, V = this.estive, n = V ? V.n : D && D.n || (this.stage === 3 && S === SPECIES.vache ? 4 : S.n); this.E = D ? 14 : 3; // marge avant le bord du terrain
    for (let i = 0; i < n; i++) {
      const g = V ? V.g[i % V.g.length] : this.stage === 2 && i % 2 ? [13, -8] : D ? [0, D.loin ? -13 : 3] : [this.stage === 2 ? -7 : 2, -15];
      const a = R() * TAU, q = Math.sqrt(R()) * S.sep * (V ? 3.4 : 2.6);
      this.animals.push({ i, x: g[0] + Math.cos(a) * q, z: g[1] + Math.sin(a) * q, vx: 0, vz: 0, a: R() * TAU,
        stress: .08, brave: clamp(S.resist + (R() - .5) * .22 + (i === 0 ? .27 : 0) + this.concours * .04 - (this.eleve && D ? .16 : 0), .02, .95), lead: i === 0,
        graze: R() * 5, wa: R() * TAU, face: 0, charge: 0, panic: 0, penned: false, passed: false, moved: 0, greg: .6 + .5 * R() }); // greg : son envie à elle de rester collée aux autres
    }
  }
  measure() {
    const d = this.d, A = this.animals; let near = null, nd = 1e9;
    if (this.estive) { if (--this.gt < 0) { this.gt = 12; this.grouper(); } }
    else { const L = A.filter(a => !a.penned); this.groupes = [{ L: L.length ? L : A }]; for (const a of A) a.G = this.groupes[0]; const P = this.pen; if (P && L.length && L.length < 4 && L.length < A.length && this.goals[this.gi] === P) this.groupes[0].vers = this.entree(L[0], P); }
    for (const G of this.groupes) {
      let x = 0, z = 0, st = 0; for (const a of G.L) { x += a.x; z += a.z; st += a.stress; }
      const n = G.L.length; G.n = n; G.x = x / n; G.z = z / n; G.stress = st / n; G.r = -1; G.nd = 1e9;
      for (const a of G.L) { const q = hyp(a.x - G.x, a.z - G.z); if (q > G.r) { G.r = q; G.far = a; } const w = hyp(a.x - d.x, a.z - d.z); if (w < G.nd) G.nd = w; if (w < nd) { nd = w; near = a; } }
    }
    let c = this.groupes[0];
    if (this.estive) { // le chien travaille un groupe à la fois
      const pris = ['gauche', 'droite', 'marche', 'stop', 'derriere', 'pincer', 'charge'].includes(d.mode); let g = this.ancre && !this.ancre.penned ? this.ancre.G : null; if (!this.groupes.includes(g)) g = null;
      if (!g || !pris) { const p = this.groupes.reduce((a, b) => b.nd < a.nd ? b : a); if (!g || p.nd < g.nd * .75) g = p; }
      this.ancre = g.L[0]; c = g;
    }
    this.c = c; this.far = c.far; this.near = near; this.nearD = nd;
    this.bal = Math.atan2(c.z - this.h.z, c.x - this.h.x); // direction opposée au maître
  }
  grouper() { // deux bêtes assez proches font partie du même groupe
    const A = this.animals.filter(a => !a.penned), D = this.S.sep * 3 + 3.5, vu = new Set(); this.groupes = [];
    for (const s of A) { if (vu.has(s)) continue; const G = { L: [s] }; vu.add(s); for (let i = 0; i < G.L.length; i++) for (const b of A) if (!vu.has(b) && hyp(b.x - G.L[i].x, b.z - G.L[i].z) < D) { vu.add(b); G.L.push(b); } for (const a of G.L) a.G = G; this.groupes.push(G); }
    // les petits lots isolés rejoignent d'eux-mêmes un groupe plus grand s'il est en vue
    for (const G of this.groupes) { G.vers = null; if (G.L.length > 3) continue; const s = G.L[0]; let m = 32; for (const b of A) if (b.G.L.length > G.L.length || b.G.L.length === G.L.length && b.G.L[0].i < s.i) { const q = hyp(b.x - s.x, b.z - s.z); if (q < m) { m = q; G.vers = b; } } const e = this.appel(s, m); if (e) G.vers = e; }
    if (!A.length) { this.groupes = [{ L: this.animals }]; }
  }
  entree(s, P) { // au pré : les dernières cherchent l'entrée du parc où sont déjà les autres
    const z0 = P.z - P.d / 2, u = s.x - P.x, c = u < 0 ? -1 : 1, w = Math.abs(u); if (hyp(u, s.z - z0) > 24) return null;
    if (s.z > P.z + P.d / 2 - 1 && w < P.w / 2 + 1.5) return { x: P.x + c * (P.w / 2 + 3.5), z: P.z + P.d / 2, parc: 1 }; if (s.z > z0 - 1.2 && w > P.o / 2) return { x: P.x + c * (P.w / 2 + 2), z: z0 - 3.5, parc: 1 };
    return w < P.o / 2 - this.S.r - .4 ? { x: P.x, z: P.z, parc: 1 } : { x: P.x, z: z0 - 2.6, parc: 1 };
  }
  appel(s, m) { // les bêtes déjà rentrées appellent les retardataires : elles contournent l'entonnoir et entrent
    const P = this.pen, z0 = P.z - P.d / 2, u = s.x - P.x, c = u < 0 ? -1 : 1, w = Math.abs(u), v = z0 - s.z; if (hyp(u, v) > Math.min(m, 30) || !this.animals.some(a => a.penned)) return null;
    const o = P.o / 2, dedans = v > 12 || v > 0 && w < o + v * 13 / 12;
    if (!dedans) return s.z > P.z + P.d / 2 - 2 && w < P.w / 2 + 4 ? { x: P.x + c * (P.w / 2 + 8), z: P.z + P.d / 2, parc: 1 } : { x: P.x + c * (o + 17), z: z0 - 17, parc: 1 };
    return w < o - 1.5 ? { x: P.x, z: P.z, parc: 1 } : { x: P.x, z: z0 - 3, parc: 1 };
  }
  viser(autre) { // à qui s'adresse l'ordre : le groupe le plus proche du berger, et un peu du chien
    let b = null, m = 1e9; for (const G of this.groupes) { if (autre && G === this.c) continue; const q = (autre ? G.nd : .35 * G.nd + Math.max(0, hyp(G.x - this.h.x, G.z - this.h.z) - G.r)) * (G === this.c ? .7 : 1); if (q < m) { m = q; b = G; } }
    if (b) { this.ancre = b.L[0]; this.c = b; this.far = b.far; } return b;
  }
  /* L'humeur du troupeau change parfois sans raison. Et quand le chien cesse de pousser : il continue, se serre ou s'étale. */
  humeur(G, dt) {
    const m = G.L[0], R = this.rng, h = m.hum || (m.hum = { etat: 'calme', t: 5 + R() * 14, coh: 1, sep: 1, jeu: 0, ex: 0, ez: 0, presse: 0, libre: 0, p: 0, serre: 0, rec: 9 + R() * 16 }), p = h.p, dm = this.d.mode, pousse = dm === 'marche' || dm === 'libre' || dm === 'charge' || dm === 'instinct' && this.d.spon === 'marche';
    // gradient de grégarité : plus le prédateur presse, plus elles se collent, surtout quand il pousse ; elles se détendent ensuite lentement
    const vise = p > .03 ? (pousse ? .6 : .4) + (pousse ? .4 : .3) * clamp(p * 2.5) : 0; h.serre += (vise - h.serre) * Math.min(1, (vise > h.serre ? 2.2 : .28) * dt); if (pousse && p > .05 && h.serre > .45) this.recalcitre(G, h, dt);
    const va = (e, t) => { if (h.etat !== e) this.emit('humeur', { etat: e, G }); h.etat = e; h.t = t; };
    if (p > .04) {
      let x = 0, z = 0; for (const a of G.L) { x += a.vx; z += a.vz; } const k = Math.min(1, 1.5 * dt); h.ex += (x / G.L.length - h.ex) * k; h.ez += (z / G.L.length - h.ez) * k; h.presse = Math.min(4, h.presse + dt); h.libre = 0;
      if (h.etat === 'elan' || h.etat === 'broute' && p > .12) va('calme', 6 + R() * 12);
    } else if (h.presse > 1.2 && (h.libre += dt) > .3) {
      h.presse = 0; const v = hyp(h.ex, h.ez), r = R();
      if (r < .45 && v > .5) { h.ex /= v; h.ez /= v; for (const a of G.L) a.suit = R() < .85 ? .7 + R() * .5 : 0; va('elan', (this.drill ? 1.5 : 2.2) + R() * (this.drill ? 2 : 4)); }
      else if (r < .7) va('soude', 7 + R() * 9); else if (!this.doux) va('broute', 9 + R() * 14);
    }
    if ((h.t -= dt) < 0) {
      const r = R();
      if (h.etat === 'elan') va(r < .5 ? 'broute' : 'calme', 8 + R() * 12);
      else if (h.etat !== 'calme' || r < (this.drill ? .6 : .35)) va('calme', 10 + R() * 16);
      else if (r < .68 || this.doux || h.serre > .4) va(p > .04 || R() < .5 ? 'soude' : 'broute', 9 + R() * 10);
      else { va('seul', 6 + R() * 8); if (!this.drill && G.L.length > 4 && R() < .6) { const a = G.L[1 + (R() * (G.L.length - 1) | 0)], w = Math.atan2(a.z - G.z, a.x - G.x); a.fugue = 1.6 + R() * 1.6; a.wb = w; this.emit('fugue', { a }); } }
    }
    const H = HUMEURS[h.etat], k = Math.min(1, 1.2 * dt); for (const q of ['coh', 'sep', 'jeu']) h[q] += (H[q] - h[q]) * k; return h;
  }
  /* De temps en temps, une bête du bord refuse de suivre. Le chien doit la contourner par le bon côté. */
  recalcitre(G, h, dt) {
    if (this.drill || G.L.length < 5 || (h.rec -= dt) > 0) return; h.rec = 24 + this.rng() * 30; const d = this.d, P = this.pen; if (this.recal || P && hyp(G.x - P.x, G.z - P.z) < 20) return;
    const q = hyp(G.x - d.x, G.z - d.z) || 1, ux = (G.x - d.x) / q, uz = (G.z - d.z) / q, lat = a => (a.x - G.x) * -uz + (a.z - G.z) * ux, L = G.L.slice(1).filter(a => !a.penned && !a.face && !a.panic).sort((a, b) => Math.abs(lat(b)) - Math.abs(lat(a))); if (!L.length) return;
    const a = L[this.rng() * Math.min(3, L.length) | 0], s = Math.sign(lat(a)) || 1; a.recal = 12; a.fugue = 1.5 + this.rng() * .9; a.wb = Math.atan2(ux * s + uz * .1, -uz * s + ux * .1); this.recal = a; this.emit('fugue', { a, recal: true });
  }
  coteRecal() { const a = this.recal, d = this.d, G = a && a.G; if (!a || a.fugue > 1) return null; const c = G && G.L.length > 1 ? G : this.c; return wrap(Math.atan2(a.z - c.z, a.x - c.x) - Math.atan2(d.z - c.z, d.x - c.x)) > 0 ? 'gauche' : 'droite'; }
  stepRecal(dt) {
    const a = this.recal, d = this.d; if (!a) return; const c = a.G && a.G.L.length > 1 ? a.G : this.c, ax = a.x - c.x, az = a.z - c.z, aq = hyp(ax, az) || 1, bx = d.x - a.x, bz = d.z - a.z, bq = hyp(bx, bz) || 1; a.recal -= dt;
    if (a.recal <= 0 || a.penned || this.over) { a.recal = 0; this.recal = null; return; }
    if (a.fugue > 0 || bq > this.fr * 1.05 || (ax * bx + az * bz) / (aq * bq) < .1) return;
    a.recal = 0; a.retour = 3; this.recal = null; const F = this.flanc, ordre = F && this.t - F.t < 9 ? F.cmd : null; this.log.ramene++; this.gain('chien', 8); if (ordre) { this.gain('maitre', 10); this.tune(ordre, .4); } this.emit('ramenee', { a, ordre });
  }
  force() {
    const d = this.d, z = d.arousal < 22 ? .6 : d.arousal > 72 ? 1.1 : 1;
    return (this.B.puissance + (this.dogP.level - 1) * .015) * (.45 + .55 * d.conf / 100) * z
      + (this.has('regard') ? .1 : 0) + (d.bark > 0 ? .15 : 0);
  }
  zone() { const a = this.d.arousal; return a < 22 ? 'eteint' : a < 70 ? 'travail' : a < 88 ? 'chaud' : 'rupture'; }

  /* --- progression --- */
  gain(who, n) {
    const p = who === 'chien' ? this.dogP : this.master; p.xp += n;
    while (p.xp >= need(p.level)) { p.xp -= need(p.level); p.level++; p.pts++; this.emit('level', { who, level: p.level }); }
  }
  learn(q, texte, good = true) { if (this.stats[q] !== undefined) this.stats[q]++; if (!good) this.stats.rate++; this.emit('learn', { q, texte, good }); }
  tune(k, n) { // n en « renforcements » : à this.need, l'ordre est acquis pour de bon
    const D = this.dogP, h = D.habits; if (D.acquis[k]) return;
    h[k] = clamp(h[k] + n / this.need, 0, 1);
    if (h[k] >= .995) { h[k] = 1; D.acquis[k] = true; this.gain('chien', 40); this.gain('maitre', 25); this.emit('acquis', { cmd: k }); }
  }
  shape(n) { const D = this.dogP; D.base = clamp(D.base + n * .55 * (n > 0 ? (88 - D.base) / 32 : (D.base - 14) / 40), 18, 86); }

  /* --- le maître --- */
  setMode(m, obeyed = false) { const d = this.d; if (d.mode !== m) d.turned = 0; d.mode = m; d.since = this.t; d.obeyed = obeyed; }
  command(cmd) {
    if (this.over || this.role !== 'maitre' || this.drill && this.drill.muet) return;
    if ((cmd === 'derriere' || cmd === 'pincer') && !this.has(cmd)) return;
    if (['charge', 'fuite'].includes(this.d.mode) && cmd !== 'stop' && cmd !== 'rappel') return;
    this.pending = { cmd, t: .12 + this.B.tetu * .35 }; this.emit('order', { cmd });
  }
  chance(cmd) {
    const d = this.d, D = this.dogP, h = D.habits[cmd]; if (h < .08) return .03;
    let p = .14 + .84 * Math.pow(h, .5) - .28 * this.B.tetu * (1.1 - h) + .15 * D.lien / 100 + (D.acquis[cmd] ? .1 : 0);
    if (d.arousal > 70) p -= (d.arousal - 70) / 30 * .6 * (1 - .6 * D.conc);
    if (d.att < 25) p -= (25 - d.att) / 25 * .35;
    if (d.arousal < 18) p -= .25;
    if (!this.has('sifflet')) p -= clamp((hyp(d.x - this.h.x, d.z - this.h.z) - 18) / 60, 0, .35);
    if (d.mode === 'charge') p -= .25;
    return clamp(p + this.tries * .15, .08, .98);
  }
  resolve(cmd) {
    const d = this.d, h = this.dogP.habits[cmd];
    // mettre le mot : l'ordre tombe pendant que le chien fait déjà le geste
    let geste = d.mode === 'instinct' ? d.spon || (this.t - d.sponEnd < .7 ? d.sponL : null) : null; if (cmd === 'stop' && this.t - this.yieldT < 1.8) geste = 'stop';
    if (geste === cmd && !this.dogP.acquis[cmd]) { this.log.capt++; this.tune(cmd, .5); this.emit('capture', { cmd }); this.tries = 0; this.refused = null; this.obey(cmd); return; }
    if (h < .5 && (geste === 'gauche' && cmd === 'droite' || geste === 'droite' && cmd === 'gauche')) { this.tune(cmd, -.4); this.emit('contresens', { cmd }); return; }
    if (h < .08) { this.log.inconnu++; this.refused = { cmd, t: this.t, inconnu: true }; this.emit('inconnu', { cmd }); return; }
    if (this.rng() > this.chance(cmd)) {
      this.tries++; this.log.refus++; this.refused = { cmd, t: this.t }; this.emit('refuse', { cmd }); return;
    }
    this.tries = 0; this.refused = null; this.obey(cmd);
  }
  obey(cmd) {
    const d = this.d; if (cmd === 'gauche' || cmd === 'droite') this.flanc = { cmd, t: this.t };
    if (this.duel) { this.duel.a.face = 0; this.duel = null; d.conf -= cmd === 'pincer' ? 0 : 3; this.emit('duelEnd', {}); }
    if (cmd === 'rappel' && d.arousal > 70) {
      this.dogP.croque = clamp(this.dogP.croque - .03 * this.dogP.croque, .05, 1);
      this.learn('P-', "Trop chaud : il perd l'accès au troupeau"); this.gain('maitre', 6);
    }
    if (cmd === 'pincer') { this.target = this.near; }
    if (this.estive && (cmd === 'gauche' || cmd === 'droite')) this.viser(); if (cmd === 'derriere') { if (this.estive) this.viser(true); this.target = this.far; }
    const tour = d.turned; this.setMode(cmd, true); this.gain('chien', 2); this.emit('obey', { cmd, tour, dist: hyp(d.x - this.h.x, d.z - this.h.z) });
  }
  praise() {
    if (this.over || this.role !== 'maitre' || this.h.cheer > .35) return;
    const d = this.d, D = this.dogP, eff = 1 - d.sat, age = this.t - d.since;
    this.h.cheer = .7; d.sat = Math.min(.88, d.sat + (this.duel ? .15 : .27)); this.emit('praise', { eff });
    if (this.duel) {
      this.duel.s += .25 * eff; this.shape(.1 * eff); d.conf = clamp(d.conf + 6 * eff, 0, 100);
      this.learn('R+', 'Il tient tête : assurance en hausse'); return;
    }
    if (d.mode === 'charge' || this.t - this.lastNip < 1.6) {
      D.croque = clamp(D.croque + .06, .05, 1); d.arousal += 10; this.log.mordRec++; this.nipDue = null;
      this.learn('R+', "Aïe, tu viens de récompenser la morsure", false); return;
    }
    d.arousal += this.has('calme') ? -6 : (d.arousal < 25 ? 12 : 3.5);
    d.conf = clamp(d.conf + (2 + 2.5 * this.B.sensible) * eff, 0, 100);
    if (this.refused && this.t - this.refused.t < 1.5) { this.tune(this.refused.cmd, -.3); this.learn('R+', "Récompensé pendant un refus", false); return; }
    if (d.obeyed && D.habits[d.mode] !== undefined) {
      const w = this.has('timing') ? 5 : 2.5, k = age < w ? 1 : .3;
      this.tune(d.mode, k * (.35 + .65 * eff)); this.shape(.12 * eff); if (k === 1) this.log.bon++; else this.log.tard++;
      d.att = clamp(d.att + 5 * eff, 0, 100); if (d.mode === 'stop' && age > 4) D.conc = clamp(D.conc + .006 * eff, 0, 1);
      this.emit('renfort', { cmd: d.mode, age, k });
      D.lien = clamp(D.lien + .9 * eff * (1.05 - D.lien / 100), 0, 100);
      this.gain('maitre', k === 1 ? 5 * eff : 1); this.gain('chien', 3 * eff);
      this.learn('R+', D.acquis[d.mode] ? `« ${CMDS[d.mode]} » est acquis : il le fait pour toi` : k === 1 ? `« ${CMDS[d.mode]} » renforcé, ${Math.round(D.habits[d.mode] * this.need)} sur ${this.need}` : `« ${CMDS[d.mode]} » : un peu tard, effet faible`);
    }
  }
  /* Le bâton fait aussi peur aux bêtes proches : elles filent à l'opposé du berger. */
  effrayer() {
    const h = this.h, RB = this.S.flightR * .72; let n = 0; if (this.over) return 0;
    for (const a of this.animals) if (!a.penned && !a.face && hyp(a.x - h.x, a.z - h.z) < RB) { n++; a.eff = 1; a.stress = clamp(a.stress + .04 * this.S.nerf); }
    if (n) this.emit('effroi', { n }); return n;
  }
  /* Un chien immobile, que le bâton repousse ou que la fuite des bêtes réveille, se livre à son instinct. */
  lancer(n) {
    const d = this.d, h = this.h, c = this.c, D = this.dogP; d.arousal = Math.max(d.arousal, 36) + 3 + (n ? 9 * this.B.instinct : 0); this.refused = null;
    if (n && this.nearD < 22 && this.t - this.lastCharge > 8 && this.rng() < clamp(this.B.instinct * D.croque * (this.doux ? .12 : .5) * (.3 + d.arousal / 100))) { this.target = this.near; this.lastCharge = this.t; d.arousal = Math.max(d.arousal, 74); this.setMode('charge'); this.emit('charge', { fuite: true }); return; }
    const a = Math.atan2(d.z - c.z, d.x - c.x), q = hyp(d.x - h.x, d.z - h.z) || 1, cote = (-Math.sin(a) * (d.x - h.x) + Math.cos(a) * (d.z - h.z)) / q, df = wrap(this.bal - a); // de quel côté le bâton le pousse
    this.setMode('instinct'); d.sweep = Math.abs(cote) > .25 && !(n && Math.abs(df) > .5 && Math.abs(df) < 2.4) ? Math.sign(cote) : Math.sign(df) || 1; d.turned = 0; d.elan0 = this.t; d.elanT = this.t + 2.2; this.log.elan++; this.emit('reveil', { n, dir: d.sweep > 0 ? 'gauche' : 'droite' });
  }
  stick(on) {
    const h = this.h, d = this.d, B = this.B; if (this.over && on || this.role !== 'maitre' || h.stick === on) return;
    h.stick = on;
    if (on) {
      h.stickT = 0; this.yieldT = -9; this.log.baton++; this.dogP.dur = clamp(this.dogP.dur + .006 * (1 - B.sensible)); this.emit('stick', {}); const fui = this.effrayer();
      if (this.duel) { this.duel.s -= .22; d.conf -= 6; this.log.injuste++; this.shape(-1.5); this.learn('P+', "Il doutait déjà : le bâton l'enfonce", false); return; }
      if (d.mode === 'charge') {
        this.dogP.croque = clamp(this.dogP.croque - .06 * this.dogP.croque, .05, 1); d.arousal = 66; this.setMode('stop'); this.yieldT = this.t;
        this.log.coupe++; this.learn('P+', 'Charge coupée net'); this.gain('maitre', 14); this.emit('interrupt', {}); return;
      }
      if (this.t - this.lastNip < 1.6) { this.nipDue = null; this.dogP.croque = clamp(this.dogP.croque - .045 * this.dogP.croque, .05, 1); this.setMode('stop'); this.yieldT = this.t; this.learn('P+', 'La morsure est sanctionnée à temps'); this.gain('maitre', 7); return; }
      const Z = this.drill, loin = hyp(d.x - h.x, d.z - h.z), H = this.dogP.habits, tenu = d.mode === 'stop' && d.obeyed, ignore = H.gauche < .35 || H.droite < .35;
      const fixe = hyp(d.vx, d.vz) < .8 && (d.mode === 'idle' || d.mode === 'stop' || d.mode === 'marche' || d.mode === 'rappel' && d.near || d.mode === 'instinct' && d.spon !== 'gauche' && d.spon !== 'droite');
      if (fixe && d.arousal < 62 && this.nearD < 40 && !(Z && (Z.muet || ['baton', 'attention', 'souffle'].includes(Z.id)))) {
        if (loin < 14 && (!tenu || ignore && H.stop < .7) && !(this.refused && H[this.refused.cmd] >= .35)) return this.lancer(fui);
        if (fui && this.nearD < 26) { if (this.rng() < .25 + .55 * H.stop + .3 * this.dogP.conc) { if (tenu) { this.tune('stop', .3); this.emit('tient', {}); } return; } return this.lancer(fui); }
      }
      if (fui && loin > 7 && d.arousal < 62 && !this.refused) return; // le bâton s'adressait aux bêtes
      if (this.refused && this.t - this.refused.t < 3.5) { const c = this.refused.cmd, neuf = this.dogP.habits[c] < .35; this.refused = null; if (neuf) { this.log.injuste++; d.conf -= 8 * (.5 + B.sensible); this.shape(-1); this.learn('P+', `Il ne refuse pas : il ne connaît pas encore « ${CMDS[c]} »`, false); return; } this.tries = 0; d.arousal -= 8; this.obey(c); this.yieldT = this.t; this.emit('insist', { cmd: c }); return; }
      if (d.arousal < 62 && d.obeyed) { this.log.injuste++; this.shape(-1.1 * (.5 + B.sensible)); this.dogP.dur = clamp(this.dogP.dur + .02 * (1.2 - B.sensible)); this.tune(d.mode, -.6); d.conf -= 5 * (.5 + this.B.sensible); this.dogP.lien = clamp(this.dogP.lien - 1.5, 0, 100); this.learn('P+', `Il travaillait bien : « ${CMDS[d.mode]} » s'affaiblit`, false); }
    } else if (this.t - d.elan0 < 1.6) { d.elan0 = -9; this.log.rel++; this.dogP.lien = clamp(this.dogP.lien + .6, 0, 100); this.gain('maitre', 5); this.learn('R-', 'Il se met en route, tu baisses le bâton : bouger fait cesser la pression');
    } else if (this.t - this.yieldT < 1.4) {
      this.dogP.croque = clamp(this.dogP.croque - .02 * this.dogP.croque, .05, 1); this.dogP.lien = clamp(this.dogP.lien + .8, 0, 100);
      this.log.rel++; this.dogP.dur = clamp(this.dogP.dur - .012); this.tune('stop', .15); this.gain('maitre', 8); this.learn('R-', "Il cède, tu relâches : il a compris");
    }
  }
  bark() { if (this.role !== 'chien' || this.over) return; const d = this.d; if (d.bark > .9) return; d.bark = 1.5; d.arousal += 7; this.emit('bark', {}); if (this.duel) this.duel.s += .2; for (const a of this.animals) if (hyp(a.x - d.x, a.z - d.z) < 8) a.stress += .07 * this.S.nerf; }
  setRole(r) {
    if (this.duel) { this.duel.a.face = 0; this.duel = null; this.emit('duelEnd', {}); }
    this.role = r; this.h.stick = false; this.pending = this.refused = null; this.setMode(r === 'chien' ? 'libre' : 'stop');
  }

  /* --- boucle --- */
  step(dt, input = { x: 0, z: 0, run: false, lie: false }) {
    if (this.over) { this.stepAnimals(dt); this.d.vx *= .9; this.d.vz *= .9; this.h.vx = this.h.vz = 0; return; }
    this.t += dt; this.time += dt; this.measure(); this.stressSum += this.c.stress * dt;
    if (this.pending && (this.pending.t -= dt) <= 0) { const c = this.pending.cmd; this.pending = null; this.resolve(c); }
    this.stepMaster(dt, input); this.stepMind(dt); this.stepDog(dt, input); this.stepAnimals(dt); this.stepGoals(dt); if (!this.over) this.stepFail(dt);
  }
  stepFail(dt) {
    const d = this.d; if (d.arousal > 70) this.log.chaud += dt; if (d.att < 12) this.log.vide += dt; if (this.estive) { if (this.nipDue && this.t - this.nipDue > 1.6) { this.nipDue = null; this.log.nonCorr++; } return; } // épreuve libre : rien ne l'interrompt
    if (this.nipDue && this.t - this.nipDue > 1.6) { this.nipDue = null; this.log.nonCorr++; }
    this.badT = this.c.stress > .72 ? this.badT + dt : Math.max(0, this.badT - dt); this.confT = d.conf < 9 ? this.confT + dt : 0;
    if (this.nips >= (this.drill ? 3 : 5)) this.fail('morsures'); else if (this.badT > 8) this.fail('stress'); else if (this.confT > 4) this.fail('confiance');
    else if (this.time > (this.drill ? this.drill.duree : this.stage === 3 ? 540 : (this.S.par + this.stage * 60) * 3)) this.fail('temps');
  }
  fail(cause) { if (this.over) return; this.lost = cause; this.close(); this.shape(-.8); this.emit('lose', { cause }); }
  close() { this.over = true; if (this.duel) { this.duel.a.face = 0; this.duel = null; } this.d.mode = 'stop'; this.h.stick = false; }
  stepMaster(dt, inp) {
    const h = this.h; h.cheer = Math.max(0, h.cheer - dt); let x = inp.x, z = inp.z, sp = inp.run ? 6.6 : 4.2;
    if (this.role === 'chien') { // le maître se place tout seul, au-delà de l'objectif
      const g = this.goals[this.gi] || h; let tx = g.x, tz = g.z + 7;
      if (g.type === 'parc') { tx = g.x + g.o / 2 + 2.6; tz = g.z - g.d / 2 - 2.5; }
      x = tx - h.x; z = tz - h.z; const l = hyp(x, z); if (l < .6) x = z = 0; else { x /= l; z /= l; } sp = 3.2;
      if (this.d.arousal > 26 && this.d.arousal < 70 && this.t - (this.lastAuto || 0) > 7 && this.moving > .5) {
        this.lastAuto = this.t; h.cheer = .7; this.d.conf = clamp(this.d.conf + 5, 0, 100); this.gain('chien', 6); this.dogP.lien = clamp(this.dogP.lien + .6, 0, 100);
        this.learn('R+', 'Ton maître félicite ton calme'); this.emit('praise', { eff: 1 });
      }
    }
    const l = hyp(x, z); if (l > 1) { x /= l; z /= l; } if (h.stick) sp *= .7;
    const k = 1 - Math.exp(-10 * dt); h.vx += (x * sp - h.vx) * k; h.vz += (z * sp - h.vz) * k; h.x += h.vx * dt; h.z += h.vz * dt;
    if (l > .1) h.a += wrap(Math.atan2(h.vz, h.vx) - h.a) * Math.min(1, 10 * dt);
    else h.a += wrap(Math.atan2(this.d.z - h.z, this.d.x - h.x) - h.a) * Math.min(1, 2.5 * dt);
    this.solid(h, .4); this.borner(h, 6);
  }
  borner(o, m) { const T = this.T; o.x = clamp(o.x, T.cx - T.hx - m, T.cx + T.hx + m); o.z = clamp(o.z, T.cz - T.hz - m, T.cz + T.hz + m); }
  stepMind(dt) { // prédation, assurance, souffle
    const d = this.d, B = this.B, D = this.dogP, S = this.S, h = this.h, nd = this.nearD;
    d.sat = Math.max(0, d.sat - .11 * dt); d.bark = Math.max(0, d.bark - dt);
    const lying = d.mode === 'stop', prox = clamp(1 - nd / 24), run = hyp(this.near.vx, this.near.vz) / S.speed;
    let up = B.instinct * (.45 + .75 * D.croque) * (prox * .75 + prox * run * .5) * 15 * (1.12 - .36 * D.conc) * (this.doux ? .66 : 1); // brebis calmes, habituées au chien
    const travail = !lying && d.mode !== 'rappel' && d.mode !== 'idle' && nd < 26, repos = d.mode === 'rappel' || d.mode === 'idle' ? 6 : 2.6;
    d.att = clamp(d.att + (travail ? -(1.9 - 1.5 * D.conc) * (d.arousal > 70 ? 1.5 : 1) : repos) * dt, 0, 100);
    if (d.arousal > 24 && d.arousal < 70 && d.att > 15 && nd < 20) D.conc = clamp(D.conc + (lying ? .0014 : .0005) * (1 - D.conc) * dt);
    if (d.mode === 'marche' || d.mode === 'libre') up *= 1.15; if (lying) up *= .3; if (d.mode === 'rappel') up *= .2;
    let down = 2.6 + (lying ? 6.5 * (this.has('souffle') ? 1.5 : 1) : 0) + (d.mode === 'rappel' ? 7 : 0) + (1 - prox) * 2.2;
    if (d.arousal < 32) down *= .25;
    d.arousal += (up - down) * dt;
    const sp = hyp(d.vx, d.vz); d.souffle = clamp(d.souffle + (sp > 5 ? -1.9 * (this.has('souffle') ? .6 : 1) : sp > 1 ? .5 : 4) * dt, 0, 100);
    d.conf += ((d.arousal > 28 && d.arousal < 72 ? D.base : D.base - 10) - d.conf) * .022 * dt; // l'assurance revient vers sa base
    if (h.stick) {
      h.stickT += dt; const dist = hyp(d.x - h.x, d.z - h.z), reach = this.t - d.elan0 < 1.2 ? 0 : clamp(1.25 - dist / 45, .3, 1), hot = d.arousal > 60;
      d.arousal -= 32 * reach * (1 - .55 * D.dur) * dt; const soft = (this.has('baton') ? .5 : 1) * (.5 + B.sensible);
      if (hot) { if (d.arousal <= 60) this.yieldT = this.t; }
      if (reach) d.conf -= (hot || this.t - this.yieldT < 1 ? 1.5 : 10) * soft * dt;
      if (h.stickT > 2.6 && !this.nag) { this.nag = true; this.log.long++; this.shape(-1); this.learn('P+', "Pression trop longue : il se ferme", false); D.lien = clamp(D.lien - 2, 0, 100); }
    } else this.nag = false;
    d.arousal = clamp(d.arousal, 0, 100); d.conf = clamp(d.conf, 0, 100);
    if (this.duel || d.mode === 'charge' || d.mode === 'fuite') return;
    const R = this.rng(), vieux = this.t - d.since;
    // un ordre tient plus ou moins longtemps selon l'acquis et la concentration, puis le chien reprend son idée
    if (d.obeyed && ['gauche', 'droite', 'marche', 'stop'].includes(d.mode) && this.role === 'maitre') {
      const q = D.habits[d.mode], tient = (3 + 11 * q + 30 * D.conc + (D.acquis[d.mode] ? 12 : 0)) * (d.att < 20 ? .5 : 1);
      if (vieux > tient) { this.setMode('instinct'); this.emit('lapse', {}); return; }
    } else if (this.eleve && this.role === 'maitre' && !(this.drill && this.drill.muet)) {
      if (d.mode === 'idle' && nd < 40 && this.t > .8 || (d.mode === 'marche' || d.mode === 'stop') && vieux > 2.6 && !h.stick || d.mode === 'rappel' && d.near && vieux > 5) this.setMode('instinct');
    }
    if (d.arousal > 88 && nd < 13 && !h.stick && this.t - this.lastCharge > 3) {
      if (R < (.2 + D.croque * .9) * (this.doux ? .5 : 1) * dt) { this.target = this.near; this.lastCharge = this.t; this.setMode('charge'); this.emit('charge', {}); return; }
    }
    if (d.mode === 'stop' && d.arousal > 80 && this.role === 'maitre' && R < (1 - D.habits.stop) * B.instinct * .22 * dt) { this.setMode('marche'); this.emit('craque', {}); }
    else if (d.mode === 'idle' && d.arousal > 46 && nd < 24 && R < B.instinct * .12 * dt) { this.setMode('marche'); this.emit('initiative', {}); }
  }
  stepDog(dt, inp) {
    const d = this.d, c = this.c, S = this.S, h = this.h, B = this.B, D = this.dogP;
    let tx = d.x, tz = d.z, sp = 0, look = null; const vmax = B.vitesse * (.55 + .45 * clamp(d.souffle / 40));
    const age = this.t - d.since;
    if (this.duel) return this.stepDuel(dt);
    switch (d.mode) {
      case 'gauche': case 'droite': {
        const dir = d.mode === 'gauche' ? 1 : -1, hab = D.habits[d.mode];
        const R0 = Math.max(S.orbit, c.r + S.orbit * .6) * (S.orbit > 8 ? .76 + .3 * hab : .72 + .5 * hab), R = this.has('large') ? Math.max(R0 + 2.5, Math.min(R0 * 1.45, Math.max(16, c.r + 8))) : R0; // le cercle s'ouvre avec l'apprentissage, puis nettement avec « Contour large »
        const a = Math.atan2(d.z - c.z, d.x - c.x), dist = hyp(d.x - c.x, d.z - c.z), lead = dist > R * 1.5 ? .9 : dist < R * .8 && this.has('large') ? .3 : .5; // il s'écarte d'abord, puis tourne
        tx = c.x + Math.cos(a + dir * lead) * R; tz = c.z + Math.sin(a + dir * lead) * R; sp = vmax * (d.arousal < 18 ? .45 : this.has('large') ? .96 : .82);
        if (d.pa !== undefined) d.turned += Math.abs(wrap(a - d.pa)); d.pa = a;
        if (this.has('equilibre') && d.turned > .5 && Math.abs(wrap(a - this.bal)) < .16) { this.setMode('marche', true); this.emit('balance', {}); }
        break;
      }
      case 'instinct': { // sans mot : il cherche à se placer en face du maître
        const a = Math.atan2(d.z - c.z, d.x - c.x), df = wrap(this.bal - a), loin = hyp(h.x - c.x, h.z - c.z), pris = this.t < d.elanT; let sp0 = null;
        if (d.pa !== undefined) d.turned += Math.abs(wrap(a - d.pa)); d.pa = a;
        if (!pris && (loin > this.loinMax || d.arousal < 15)) { sp0 = 'rappel'; tx = h.x; tz = h.z; sp = hyp(h.x - d.x, h.z - d.z) < 2.4 ? 0 : 4; if (!sp) { sp0 = null; d.arousal += 3 * dt; } }
        else if (pris || Math.abs(df) > (d.sweep ? .16 : .5)) {
          if (!d.sweep) { d.sweep = Math.sign(df); d.turned = 0; } const dir = pris || Math.abs(df) > 2.4 ? d.sweep : Math.sign(df); sp0 = dir > 0 ? 'gauche' : 'droite';
          const R = Math.max(S.orbit * .85, c.r + S.orbit * .5) * (this.has('large') && S.orbit < 8 ? 1.35 : 1); tx = c.x + Math.cos(a + dir * .5) * R; tz = c.z + Math.sin(a + dir * .5) * R; sp = vmax * (pris ? .72 : .62);
        } else { if (d.sweep) { d.sweep = 0; d.phase = 0; if (d.turned > .45) this.emit('midi', {}); } d.phase = (d.phase || 0) + dt; look = this.near;
          if (d.phase % 5 < 2.4) { sp0 = 'marche'; tx = c.x; tz = c.z; sp = this.nearD < S.stopD + (loin < c.r + 6 ? S.flightR * .5 : .6) ? 0 : 2.4; } else sp0 = 'stop'; }
        if (sp0 !== d.spon) { d.sponL = d.spon; d.sponEnd = this.t; d.spon = sp0; } break;
      }
      case 'marche': {
        if (this.has('equilibre')) { tx = c.x + Math.cos(this.bal) * (c.r * .8); tz = c.z + Math.sin(this.bal) * (c.r * .8); if (Math.abs(wrap(Math.atan2(d.z - c.z, d.x - c.x) - this.bal)) > 1.2) { tx = c.x; tz = c.z; } }
        else { tx = c.x; tz = c.z; }
        look = this.near; sp = d.arousal > 72 ? 4.6 : d.arousal < 18 ? 1 : 2.9;
        if (hyp(d.x - c.x, d.z - c.z) > S.flightR * 1.6 + c.r) sp *= 1.7;
        if (this.nearD < S.stopD + (this.doux && this.lib < .5 ? S.flightR * .55 : 0)) sp = 0; break; // un jeune chien garde ses distances quand les bêtes sont aux pieds du berger
      }
      case 'derriere': case 'pincer': case 'charge': {
        const a = this.target; if (!a || a.penned) { this.setMode('stop'); break; }
        if (d.mode === 'derriere') { const q = Math.atan2(a.z - c.z, a.x - c.x), R = S.stopD + 2.4; tx = a.x + Math.cos(q) * R; tz = a.z + Math.sin(q) * R;
          const lat = wrap(Math.atan2(d.z - c.z, d.x - c.x) - q);
          if (Math.abs(lat) > .5) { const m = Math.max(c.r + 4, S.orbit), w = Math.atan2(d.z - c.z, d.x - c.x) - Math.sign(lat) * .5; tx = c.x + Math.cos(w) * m; tz = c.z + Math.sin(w) * m; }
          sp = vmax * .8; if (hyp(tx - d.x, tz - d.z) < 1.2) this.setMode('marche', true); break; }
        tx = a.x; tz = a.z; sp = vmax * (d.mode === 'charge' ? 1.25 : .9);
        if (hyp(a.x - d.x, a.z - d.z) < S.r + .75) this.nip(a, d.mode === 'pincer');
        else if (age > 4) this.setMode('marche'); break;
      }
      case 'rappel': { const q = hyp(h.x - d.x, h.z - d.z); tx = h.x; tz = h.z; sp = q > 6 ? vmax * .8 : 3.4; if (q < 1.8) { sp = 0; if (age > 1.2) d.near = true; } break; }
      case 'fuite': { const q = this.fleeFrom || this.near; tx = d.x * 2 - q.x; tz = d.z * 2 - q.z; sp = vmax * .85; if (age > 1.5) this.setMode(this.role === 'chien' ? 'libre' : 'stop'); break; }
      case 'libre': {
        let x = inp.x, z = inp.z; const l = hyp(x, z); if (l > 1) { x /= l; z /= l; }
        const pull = clamp((d.arousal - 58) / 45) * (.4 + D.croque * .7), q = Math.max(.1, this.nearD);
        if (!inp.lie) { x += (this.near.x - d.x) / q * pull; z += (this.near.z - d.z) / q * pull; } else { x = z = 0; d.arousal -= 9 * dt; }
        if (this.nearD < S.stopD * .7 && l < .1) x = z = 0;
        d.lie = inp.lie; tx = d.x + x; tz = d.z + z; sp = hyp(x, z) * (inp.run ? vmax * .85 : 3.4); if (l < .1) look = this.near; break;
      }
      case 'stop': look = this.near; break;
      default: { const q = hyp(h.x - d.x, h.z - d.z); if (q > 5) { tx = h.x; tz = h.z; sp = 3.8; } else look = this.near; }
    }
    if (!['gauche', 'droite', 'instinct'].includes(d.mode)) d.pa = undefined; if (d.mode !== 'instinct') { if (d.spon) { d.sponL = d.spon; d.sponEnd = this.t; } d.spon = null; d.sweep = 0; }
    let x = tx - d.x, z = tz - d.z; const l = hyp(x, z); if (l < .15) sp = 0; else { x /= l; z /= l; }
    if (h.stick && this.role === 'maitre' && d.mode !== 'rappel') { // le bâton repousse physiquement
      const q = hyp(d.x - h.x, d.z - h.z); if (this.t < d.elanT) { x += (d.x - h.x) / q * .5; z += (d.z - h.z) / q * .5; } else if (q < 9) { x += (d.x - h.x) / q * 1.2; z += (d.z - h.z) / q * 1.2; sp = Math.max(sp, 3); } else sp *= .6;
    }
    this.moveDog(dt, x, z, sp, look); this.tryDuel(dt);
  }
  moveDog(dt, x, z, sp, look) {
    const d = this.d, k = 1 - Math.exp(-(sp ? 5.5 : 9) * dt), l = hyp(x, z) || 1;
    d.vx += (x / l * sp - d.vx) * k; d.vz += (z / l * sp - d.vz) * k; d.x += d.vx * dt; d.z += d.vz * dt; if (this.rocs.length) this.ronds(d, .5); this.borner(d, 7);
    const v = hyp(d.vx, d.vz); let a = null; if (v > .5) a = Math.atan2(d.vz, d.vx); else if (look) a = Math.atan2(look.z - d.z, look.x - d.x);
    if (a !== null) d.a += wrap(a - d.a) * Math.min(1, 9 * dt);
  }
  nip(a, clean) {
    const d = this.d; const l = hyp(a.x - d.x, a.z - d.z) || 1; this.lastNip = this.t;
    a.vx = (a.x - d.x) / l * this.S.speed * 1.5; a.vz = (a.z - d.z) / l * this.S.speed * 1.5; a.stress = clamp(a.stress + (clean ? .16 : .5) * this.S.nerf); a.brave = Math.max(.05, a.brave - .05);
    const chaud = d.arousal; if (!clean) { this.nips++; this.nipDue = this.t; for (const b of this.animals) if (b !== a && hyp(a.x - b.x, a.z - b.z) < 7) b.stress = clamp(b.stress + .24 * this.S.nerf);
      this.dogP.croque = clamp(this.dogP.croque + .012, .05, 1); d.arousal = 78; } // la morsure s'auto-récompense
    else { d.arousal += 8; d.conf += 4; this.gain('chien', 6); }
    d.vx *= -.4; d.vz *= -.4; this.setMode(clean ? 'stop' : 'marche', clean); if (clean) { this.d.mode = 'stop'; }
    this.emit('nip', { a, clean, chaud });
  }
  /* --- face-à-face : la proie répond --- */
  tryDuel(dt) {
    const d = this.d, S = this.S; if (this.t - (this.duelT || -9) < 9 || !['marche', 'libre', 'stop', 'derriere', 'instinct'].includes(d.mode)) return;
    const a = this.near; if (a.penned || a.panic > 0 || this.nearD > S.faceR * 1.6) return;
    const lack = a.brave - this.force() + .14; if (lack <= 0 || a.stress > .85) return;
    if (this.rng() < lack * (d.mode === 'stop' ? .5 : 1.5) * this.duelRate * dt) {
      this.duel = { a, s: .5, t: 0 }; a.face = 1; this.duelT = this.t; this.emit('duel', { a });
    }
  }
  stepDuel(dt) {
    const d = this.d, D = this.duel, a = D.a; D.t += dt; this.duelT = this.t;
    const x = d.x - a.x, z = d.z - a.z, q = hyp(x, z) || 1, want = this.S.faceR * (.62 + .3 * (1 - D.s));
    const push = (want - q) * 2; this.moveDog(dt, x / q * Math.sign(push), z / q * Math.sign(push), Math.min(1.6, Math.abs(push)), a);
    d.a += wrap(Math.atan2(a.z - d.z, a.x - d.x) - d.a) * Math.min(1, 12 * dt);
    D.s += clamp((this.force() - a.brave) * .5 - .035, -.12, .2) * dt; d.arousal = Math.min(86, d.arousal + 3 * dt);
    if (D.s >= 1) {
      a.face = 0; a.stress = clamp(a.stress + .15); a.brave = Math.max(.05, a.brave - .12); a.vx = -x / q * this.S.speed; a.vz = -z / q * this.S.speed;
      this.duel = null; this.log.duelW++; this.shape(2.2); d.conf = clamp(d.conf + 13, 0, 100); this.gain('chien', 18); this.gain('maitre', 8); this.emit('duelWin', { a });
    } else if (D.s <= 0) {
      a.face = 0; a.charge = 1.1; a.brave = Math.min(.95, a.brave + .05); this.duel = null; this.log.duelL++; this.shape(-1.8 * (.5 + this.B.sensible)); this.fleeFrom = a; d.conf = clamp(d.conf - 17 * (.6 + .5 * this.B.sensible), 0, 100); d.arousal = Math.max(20, d.arousal - 25);
      d.vx = x / q * 7; d.vz = z / q * 7; this.setMode('fuite'); this.emit('duelLose', { a });
    }
  }
  stepAnimals(dt) {
    const S = this.S, d = this.d, h = this.h, c = this.c, f = this.force(), hot = d.arousal > 72, lying = (d.mode === 'stop' && !this.duel) || d.lie && d.mode === 'libre';
    const FR = this.fr = S.flightR * this.flightK * (.72 + .5 * f) * (lying ? .5 : 1) * (d.mode === 'charge' ? 1.3 : hot ? 1.18 : 1), V = this.estive, P0 = this.pen; let mv = 0;
    this.stepRecal(dt); const RB = S.flightR * .9;
    for (const G of this.groupes) {
      if (!this.over) this.humeur(G, dt); G.p = 0; const H = G.L[0].hum; G.s = H && !this.over ? H.serre * clamp((G.L.length - 1) / 3) : 0; G.pp = H ? H.p : 0; let mx = 0, mz = 0, n = 0; for (const a of G.L) if (!(a.recal > 0)) { mx += a.vx; mz += a.vz; n++; } G.mx = n ? mx / n : 0; G.mz = n ? mz / n : 0;
      const ax = G.x - d.x, az = G.z - d.z, aq = hyp(ax, az) || 1; G.ax = ax / aq; G.az = az / aq; G.ak = G.s * .75 * clamp((aq - G.r * .3) / 4); G.rc = S.sep * .66 * Math.sqrt(G.L.length) + S.r * .5;
      const bx = G.x - h.x, bz = G.z - h.z, bq = hyp(bx, bz) || 1; G.bx = bx / bq; G.bz = bz / bq; G.lib = 1 - clamp(1 - (bq - G.r - 2) / 4) * clamp(-(G.ax * G.bx + G.az * G.bz) * 1.5 + (this.doux ? 1 : 0)); // amenées au berger, elles se posent au lieu de l'écraser
      if (G === c) this.lib = G.lib;
    }
    for (const a of this.animals) {
      let x = 0, z = 0, sp = 0; const dx = a.x - d.x, dz = a.z - d.z, q = hyp(dx, dz) || .1, G = a.penned && V ? null : a.G, h0 = G && !this.over && G.L[0].hum || CALME, REC = a.recal > 0, s = G && !REC && !a.perdu ? Math.min(1, G.s * a.greg) : 0, COH = REC ? h0.coh * .12 : h0.coh + (Math.max(h0.coh, 1.8) - h0.coh) * s, SEP = S.sep * (h0.sep + (Math.min(h0.sep, .95) - h0.sep) * s), gros = V && G ? Math.max(1, Math.sqrt(G.L.length / 10)) : 1;
      a.panic = Math.max(0, a.panic - dt); a.stress = clamp(a.stress - .05 * dt);
      if (a.face) { a.vx *= .85; a.vz *= .85; a.a += wrap(Math.atan2(-dz, -dx) - a.a) * Math.min(1, 7 * dt); continue; }
      if (a.charge > 0) { a.charge -= dt; x = -dx / q; z = -dz / q; sp = S.speed * 1.35; if (q < S.r + 1) a.charge = 0; }
      else {
        const p = clamp(1 - q / FR); if (G && p > G.p) G.p = p;
        if (p > 0 && !this.over) { const w = Math.min(1, p * 1.7); const k = s ? G.ak * clamp((q - 1.5) / 3) : 0; x += (dx / q * (1 - k) + (G ? G.ax : 0) * k) * w * 1.5; z += (dz / q * (1 - k) + (G ? G.az : 0) * k) * w * 1.5; sp = S.speed * (w + (Math.min(1, (G ? G.pp * G.lib : 0) * 1.7) - w) * s * .95); a.stress = clamp(a.stress + p * p * (1 - .3 * s) * S.nerf * (hot ? .55 : .17 * (.4 + .6 * (G && G.lib !== undefined ? G.lib : 1))) * dt * (lying ? .3 : 1)); }
        if (a.stress > .92 && !a.panic) { a.panic = 2.4; a.wa = this.rng() * TAU; a.stress = .8; this.emit('panique', { a }); }
        if (a.panic > 0) { x += Math.cos(a.wa) * 1.4; z += Math.sin(a.wa) * 1.4; sp = S.speed; }
        const tense = clamp(p * 1.5 + a.stress * .5), ce = G || (V ? P0 : c), cx = ce.x - a.x, cz = ce.z - a.z, cq = hyp(cx, cz) || 1;
        if (a.perdu && (p > .05 || cq < 7)) a.perdu = false;
        if (!a.panic && !a.perdu && cq > SEP * 1.5 * gros) { const w = S.coh * COH * clamp(cq / 12, 0, 1.1) * (.12 + tense + (h0.etat === 'soude' ? .15 : 0)); x += cx / cq * w; z += cz / cq * w; if (cq > SEP * 3.4 * gros) sp = Math.max(sp, S.speed * .3 * Math.min(1, COH)); }
        if (s > .02 && !a.panic) { // sous la pression : on se colle aux autres et on part ensemble
          const e = clamp((cq - G.rc) / G.rc), w = s * 1.5 * S.coh * e, lat = cx * -G.az + cz * G.ax, av = -(cx * G.ax + cz * G.az) / G.rc, lourd = this.species === 'vache', wl = s * (lourd ? 1.5 : 2.6) * clamp((Math.abs(lat) - G.rc * .2) / G.rc) * Math.sign(lat), elle = s * G.lib * Math.min(1, G.pp * 1.7) * (this.duel ? .25 : 1) * clamp(1 - (av - (lourd ? 0 : .75)) * (lourd ? 2.5 : 1.6)); // elles se referment sur l'axe et la pression passe de l'une à l'autre : une boule, pas une ligne
          x += cx / cq * w - G.az * wl + G.ax * elle * .9 + G.mx / S.speed * s * .5; z += cz / cq * w + G.ax * wl + G.az * elle * .9 + G.mz / S.speed * s * .5; sp = Math.max(sp, S.speed * elle * .85); sp = Math.max(sp, S.speed * (.2 + .5 * e) * s * (e > .05 ? 1 : 0), hyp(G.mx, G.mz) * .85 * s); }
        if (a.retour > 0) { a.retour -= dt; x += cx / cq * 1.4; z += cz / cq * 1.4; sp = Math.max(sp, S.speed * .7); }
        let fx = 0, fz = 0, fn = 0;
        const LIM = Math.max(S.sep * 3.2, SEP), LIM2 = LIM * LIM, tous = this.animals;
        for (let j = 0; j < tous.length; j++) { const b = tous[j]; if (b === a) continue;
          const bx = a.x - b.x, bz = a.z - b.z, b2 = bx * bx + bz * bz; if (b2 > LIM2) continue; const bq = Math.sqrt(b2) || .1;
          if (bq < SEP) { const w = (1 - bq / SEP) * (2.2 + 6 * s); x += bx / bq * w; z += bz / bq * w; sp = Math.max(sp, (h0.etat === 'broute' && bq > S.sep ? .3 : .9) * w); }
          else if (bq < S.sep * 3 && p > 0) { x += b.vx * .035; z += b.vz * .035; }
          if (V && !b.penned && bq < S.sep * 3.2) { const v2 = b.vx * b.vx + b.vz * b.vz; if (v2 > .8) { fx += b.vx; fz += b.vz; fn++; } }
        }
        if (fn > 1 && p < .05 && G && !REC) { fx /= fn; fz /= fn; x += fx / S.speed * h0.coh; z += fz / S.speed * h0.coh; sp = Math.max(sp, hyp(fx, fz) * .8 * Math.min(1, h0.coh)); } // dans un grand troupeau, on suit ses voisines
        if (h0.etat === 'elan' && p < .04 && a.suit && !REC) { const w = a.suit * Math.min(1, h0.t); x += h0.ex * 1.3 * w; z += h0.ez * 1.3 * w; sp = Math.max(sp, S.speed * .36 * w); }
        const JEU = REC ? 0 : h0.jeu * (1 - s); if (JEU > .05 && !a.penned) { if ((a.tb = (a.tb || 0) - dt) < 0) { a.tb = 1.2 + this.rng() * 2; if (!(a.fugue > 0)) a.wb = this.rng() * TAU; } x += Math.cos(a.wb) * JEU; z += Math.sin(a.wb) * JEU; sp = Math.max(sp, S.speed * .4 * JEU); }
        if (G && G.vers && p < (G.vers.parc ? .4 : .04) && !(a.fugue > 0) && !REC) { const vx = G.vers.x - a.x, vz = G.vers.z - a.z, vq = hyp(vx, vz) || 1; x += vx / vq * .8; z += vz / vq * .8; sp = Math.max(sp, S.speed * .3); }
        if (a.fugue > 0) { a.fugue -= dt; x += Math.cos(a.wb) * 1.3; z += Math.sin(a.wb) * 1.3; sp = Math.max(sp, S.speed * .75); }
        const hx = a.x - h.x, hz = a.z - h.z, hq = hyp(hx, hz) || .1; if (hq < 3 + S.r) { const w = 1 - hq / (3 + S.r); x += hx / hq * w * 2; z += hz / hq * w * 2; sp = Math.max(sp, S.speed * .5 * w); }
        if (a.eff > 0 && !h.stick) a.eff -= dt * 1.1;
        if ((h.stick || a.eff > 0) && hq < RB && !a.penned && !this.over) { // le bâton levé effraie, puis elles s'y font
          const w = (1.15 - hq / RB) * (h.stick ? Math.max(.35, 1 - h.stickT / 2.4) : a.eff) * (this.species === 'vache' ? .75 : 1), k = REC ? 0 : .45; x += (hx / hq * (1 - k) + (G ? G.bx : 0) * k) * 2.4 * w; z += (hz / hq * (1 - k) + (G ? G.bz : 0) * k) * 2.4 * w; sp = Math.max(sp, S.speed * Math.min(.95, .25 + w)); if (G && w * .5 > G.p) G.p = w * .5; }
        if (sp < .25) { a.graze -= dt; if (a.graze < 0) { a.graze = 2 + this.rng() * 6; a.wa = this.rng() * TAU; a.walk = this.rng() < (h0.etat === 'broute' ? .75 : .4); } if (a.walk) { x += Math.cos(a.wa); z += Math.sin(a.wa); sp = .45; } }
        const T = this.T, bx = a.x - T.cx, bz = a.z - T.cz, mx = Math.abs(bx) - T.hx + this.E, mz = Math.abs(bz) - T.hz + this.E; if (mx > 0) { x -= Math.sign(bx) * mx * .9; sp = Math.max(sp, 1); } if (mz > 0) { z -= Math.sign(bz) * mz * .9; sp = Math.max(sp, 1); }
      }
      const l = hyp(x, z); if (l > .01) { x /= l; z /= l; } else sp = 0;
      const k = 1 - Math.exp(-(this.species === 'vache' ? 2.4 : 4.2) * dt); a.vx += (x * sp - a.vx) * k; a.vz += (z * sp - a.vz) * k;
      const ox = a.x, oz = a.z; a.x += a.vx * dt; a.z += a.vz * dt; this.borner(a, 0); this.solid(a, S.r);
      const v = hyp(a.vx, a.vz); mv += v; if (v > .25) a.a += wrap(Math.atan2(a.vz, a.vx) - a.a) * Math.min(1, 7 * dt);
      const g = this.goals[this.gi]; if (g && g.type === 'porte' && !a.passed && (oz - g.z) * (a.z - g.z) <= 0 && Math.abs(a.x - g.x) < g.w / 2) { a.passed = true; this.emit('passe', { a }); }
      const P = this.pen; if (P && g === P) {
        if (!a.penned && Math.abs(a.x - P.x) < P.w / 2 - .3 && a.z > P.z - P.d / 2 + S.r + .5 && a.z < P.z + P.d / 2) { a.penned = true; this.gt = -1; a.fugue = 0; this.emit('parque', { a }); this.gain('chien', 4); }
        if (a.penned) { const m = S.r + .15; a.x = clamp(a.x, P.x - P.w / 2 + m, P.x + P.w / 2 - m); a.z = clamp(a.z, P.z - P.d / 2 + m, P.z + P.d / 2 - m); }
      }
    }
    for (const G of this.groupes) if (G.L[0].hum) G.L[0].hum.p = G.p;
    this.moving = mv / this.animals.length;
  }
  solid(o, r) {
    for (let i = 0; i < this.walls.length; i++) { const w = this.walls[i], x0 = w[0], z0 = w[1], x1 = w[2], z1 = w[3]; if (o.x < Math.min(x0, x1) - 2 || o.x > Math.max(x0, x1) + 2 || o.z < Math.min(z0, z1) - 2 || o.z > Math.max(z0, z1) + 2) continue;
      const ex = x1 - x0, ez = z1 - z0, t = clamp(((o.x - x0) * ex + (o.z - z0) * ez) / (ex * ex + ez * ez)), dx = o.x - x0 - ex * t, dz = o.z - z0 - ez * t, q = hyp(dx, dz);
      if (q < r + .15 && q > 0) { const m = (r + .15 - q) / q; o.x += dx * m; o.z += dz * m; }
    }
    if (this.rocs.length) this.ronds(o, r);
  }
  ronds(o, r) { for (let i = 0; i < this.rocs.length; i++) { const w = this.rocs[i], x = w[0], z = w[1], R = w[2], dx = o.x - x, dz = o.z - z, q = hyp(dx, dz) || .1; if (q < R + r) { o.x = x + dx / q * (R + r); o.z = z + dz / q * (R + r); } } }
  stepGoals(dt) {
    if (this.drill) { if (this.drill.tick) this.drill.tick(this, dt); if (!this.over && this.dp >= this.drill.cible) { this.close(); this.shape(1); this.gain('chien', 45); this.gain('maitre', 45); if (this.drill.salle) this.dogP.conc = clamp(this.dogP.conc + .05 * (1.1 - this.dogP.conc)); this.emit('win', { drill: this.drill.id, xp: 45, time: this.time, nips: this.nips }); } return; }
    const g = this.goals[this.gi]; if (!g) return; const A = this.animals, n = A.length; let k = 0;
    if (g.type === 'cercle') { for (const a of A) if (hyp(a.x - g.x, a.z - g.z) < g.r) k++; g.k = k; if (k === n) this.hold += dt; else this.hold = Math.max(0, this.hold - dt * 2); if (this.hold >= g.hold) this.next(); }
    if (g.type === 'porte') { for (const a of A) if (a.passed) k++; g.k = k; if (k >= Math.ceil(n * .7)) this.next(); }
    if (g.type === 'parc') { for (const a of A) if (a.penned) k++; g.k = k; if (k === n) this.next(); }
    g.n = g.type === 'porte' ? Math.ceil(n * .7) : n;
  }
  finEstive() { // tout le monde est rentré, ou le berger décide d'arrêter là
    if (this.over) return; const total = this.animals.length, rentres = this.animals.filter(a => a.penned).length, st = this.stressSum / Math.max(1, this.time), checks = { tous: rentres === total, calme: st < .3, dents: this.nips <= 2 };
    this.close(); if (rentres === total) this.shape(1.5); const xp = Math.round(170 * rentres / total), etoiles = checks.tous ? Object.values(checks).filter(Boolean).length : rentres >= total * .6 ? 1 : 0;
    this.gain('chien', xp); this.gain('maitre', xp); this.emit('win', { estive: true, rentres, total, etoiles, xp, checks, time: this.time, stress: st, nips: this.nips });
  }
  next() {
    this.gi++; this.hold = 0; for (const a of this.animals) a.passed = false; this.gain('chien', 25); this.gain('maitre', 25);
    if (this.gi < this.goals.length) return this.emit('goal', {});
    if (this.estive) return this.finEstive();
    this.close(); this.shape(1);
    const st = this.stressSum / this.time, par = this.S.par + this.stage * (this.stage === 3 ? 65 : 60), note = Math.max(0, Math.round(100 - this.nips * 12 - this.log.refus * 1.5 - this.log.baton * 1.5 - st * 40 - Math.max(0, this.time - par) * .1)), checks = { temps: this.time < par, calme: st < .4, dents: this.nips <= 1 };
    const etoiles = Math.max(1, Object.values(checks).filter(Boolean).length), xp = 50 + 35 * this.stage + 25 * etoiles;
    this.gain('chien', xp); this.gain('maitre', xp); this.emit('win', { etoiles, note, concours: this.stage === 3, xp, checks, time: this.time, par, stress: st, nips: this.nips });
  }
}
root.SimLib = { ESTIVE, HUMEURS, TEMPERS, ORDRES, PALIERS, newPup, upgrade, derive, reps, palier, caractere, mature, Sim, BREEDS, SPECIES, STAGES, SKILLS, CMDS, need, newDog, newMaster, clamp, wrap };
if (typeof module !== 'undefined') module.exports = root.SimLib;
})(typeof window !== 'undefined' ? window : globalThis);

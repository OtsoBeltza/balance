/* jeu.js : boucle, caméra, effets, commandes et interface. */
(function () {
'use strict';
const T = THREE, { Sim, ESTIVE, HUMEURS, BREEDS, SPECIES, STAGES, SKILLS, CMDS, TEMPERS, ORDRES, PALIERS, need, newDog, newPup, newMaster, upgrade, derive, reps, palier, caractere, mature, clamp, wrap } = SimLib, { DRILLS, PROGRAMME, CONCOURS, CAUSES } = Ecole, { H } = Monde;
const $ = s => document.querySelector(s), lerp = (a, b, t) => a + (b - a) * t, calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Sauvegarde ---------- */
const KEY = 'oeil-et-baton-1';
let save = { dogs: {}, master: newMaster(), done: {}, pick: { dog: 'aussie', species: 'mouton', stage: 0 }, son: true, q: 0 };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.master) save = Object.assign(save, s); } catch (e) {}
if (save.dessin !== 3) { save.dessin = 3; save.q = 0; } // dessin allégé : on repart de la meilleure qualité
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };
if (!Array.isArray(save.eleves)) save.eleves = [];
const dogOf = id => upgrade(save.dogs[id] || (save.dogs[id] = newDog(id)));
const pick = save.pick; Son.set(save.son); if (!pick.mode) pick.mode = 'eleve';
// deux façons de jouer : un chiot élevé de zéro, ou un chien du bac à sable
const eleve = () => save.eleves.find(x => x.uid === pick.eleve) || save.eleves[0];
const brouillon = () => pick.brouillon || (pick.brouillon = { dog: 'border', temper: 'franc', nom: '' });
const compagnon = () => { const c = pick.ec || 'baussie', k = c.slice(1); return c[0] === 'e' && save.eleves.find(x => String(x.uid) === k) || dogOf(BREEDS[k] ? k : 'aussie'); }; // le chien emmené en montagne
const cur = () => pick.mode === 'estive' ? compagnon() : pick.mode === 'eleve' && eleve() ? eleve() : dogOf(pick.dog), nomC = () => cur().nom || BREEDS[cur().id].chien;
const idRace = () => pick.mode === 'eleve' && (pick.neuf || !eleve()) ? brouillon().dog : cur().id;
const MONTAGNE = { nom: 'La grande estive', but: "Des bêtes sont dispersées dans toute la montagne. Monte les chercher, réunis les groupes un par un, passe l'ouverture du mur et rentre tout le monde à la bergerie. Pas de chrono, pas de défaite : tu peux t'arrêter quand tu veux, depuis le carnet.",
  reel: "En montagne, on commence par les bêtes les plus hautes et les plus loin, puis on redescend en ramassant les autres : un groupe en marche attire le suivant. Le berger économise ses pas, et ceux de son chien." };
function actuelle() { // l'activité choisie au menu
  if (pick.mode === 'estive') { const l = ESTIVE.lots[pick.lot] ? pick.lot : 'petit'; return { estive: l, species: ESTIVE.lots[l].sp, stage: 0, concours: 0, fiche: MONTAGNE }; }
  if (pick.mode === 'libre') return pick.gym ? { drill: DRILLS.attention, species: 'mouton', stage: 0 } : { species: pick.species, stage: pick.stage, concours: 0 };
  if (pick.neuf || !eleve() || DRILLS[pick.cours]) return { drill: DRILLS[pick.cours] || DRILLS.contact, species: 'mouton', stage: 0 };
  return pick.cours === 'concours' ? { species: pick.species, stage: 3, concours: pick.niv || 0 } : { species: pick.species, stage: Math.min(pick.stage, 2), concours: 0 };
}
let act = actuelle(), espece = act.species;

/* ---------- Rendu ---------- */
const renderer = new T.WebGLRenderer({ canvas: $('#vue'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.BasicShadowMap; Monde.ombresLegeres(renderer); renderer.shadowMap.autoUpdate = false; let tour = 0;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(42, 1, .3, 700);
let world, fences, actors = [], dogA, manA, sim, state = 'menu', worldOf = null, yaw = 0, zoom = 1, slow = 1, shake = 0, freeze = 0, menuT = 0;
function drop(o) { if (!o) return; scene.remove(o); o.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.skeleton) m.skeleton.dispose(); }); (o.userData.jeter || []).forEach(x => x.dispose()); }

/* repères au sol : tirets blancs, comme tracés à la craie */
const tirets = (r0, r1, n) => { const P = [], I = [], m = 6; for (let i = 0; i < n; i++) for (let k = 0; k <= m; k++) { const a = (i + k / m * .58) / n * Math.PI * 2, o = P.length / 3; P.push(Math.cos(a) * r0, Math.sin(a) * r0, 0, Math.cos(a) * r1, Math.sin(a) * r1, 0); if (k < m) I.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; };
const flat = (g, c, o) => { g.rotateX(-Math.PI / 2); const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false })); m.renderOrder = 2; scene.add(m); return m; };
const ring = flat(new T.RingGeometry(.9, 1, 40), '#fff', .8), goalR = flat(tirets(.965, 1, 22), '#fff', .95), goalF = flat(new T.CircleGeometry(1, 48), '#fff', .13), balM = flat(new T.RingGeometry(.45, .7, 24), '#fff', .8), fuite = flat(tirets(.982, 1, 44), '#fff', .6), wave = flat(new T.RingGeometry(.9, 1, 48), '#cf5a34', 0);
const eyeLine = new T.Mesh(new T.BoxGeometry(1, .03, .03), new T.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, opacity: .8 })); scene.add(eyeLine);
const flag = new T.Group(); { const c = new T.Mesh(new T.ConeGeometry(.36, .8, 20), new T.MeshBasicMaterial({ color: '#ffffff' })); c.rotation.x = Math.PI; flag.add(c); scene.add(flag); }

/* particules */
const PN = 260, pG = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshLambertMaterial({ color: '#fff', emissive: '#444' }), PN), parts = [], O = new T.Object3D(), pc = new T.Color(); pG.frustumCulled = false; scene.add(pG);
for (let i = 0; i < PN; i++) { parts.push({ l: 0 }); pG.setColorAt(i, pc); } let pi = 0;
function puff(x, y, z, n, c, v = 2, s = .1, g = 4, life = .8) { for (let i = 0; i < n; i++) { const p = parts[pi]; pG.setColorAt(pi, pc.set(c)); pi = (pi + 1) % PN; const a = Math.random() * 6.28, q = v * (.3 + Math.random() * .7); Object.assign(p, { x, y, z, vx: Math.cos(a) * q, vz: Math.sin(a) * q, vy: Math.random() * v, s: s * (.5 + Math.random()), g, l: life * (.6 + Math.random() * .5), m: life }); } pG.instanceColor.needsUpdate = true; }
function stepParts(dt) { const vif = parts.some(p => p.l > 0); pG.visible = vif; if (!vif) return; parts.forEach((p, i) => { if (p.l > 0) { p.l -= dt; p.vy -= p.g * dt; p.vx *= 1 - 1.6 * dt; p.vz *= 1 - 1.6 * dt; p.x += p.vx * dt; p.y = Math.max(H(p.x, p.z) + .03, p.y + p.vy * dt); p.z += p.vz * dt; O.position.set(p.x, p.y, p.z); O.scale.setScalar(p.s * clamp(p.l / p.m * 2)); O.rotation.set(p.x * 3, p.l * 4, 0); } else O.scale.setScalar(0); O.updateMatrix(); pG.setMatrixAt(i, O.matrix); }); pG.instanceMatrix.needsUpdate = true; }

/* ---------- Mise en place ---------- */
const WOOL = { mouton: '#fff6e6', vache: '#cfae88', canard: '#ffffff' };
const stock = {};
function decor(k) { // le décor de montagne est gardé en mémoire, il est long à dessiner
  if (worldOf === k) return; if (world) { if (k === 'estive' || worldOf === 'estive') { scene.remove(world); stock[worldOf] = world; } else drop(world); }
  if (stock[k]) { world = stock[k]; delete stock[k]; Monde.entrer(scene, world); } else { for (const x in stock) if (x !== 'estive' && k !== 'estive') { drop(stock[x]); delete stock[x]; } world = Monde.buildWorld(scene, k); }
  worldOf = k; quality(save.q);
}
function setup(menu) {
  if (menu) act = actuelle(); espece = act.species; const race = menu ? idRace() : cur().id, petit = menu && pick.mode === 'eleve' && (pick.neuf || !eleve()) ? 0 : mature(cur());
  decor(act.estive && !menu ? 'estive' : espece);
  drop(fences); actors.forEach(a => drop(a.root)); drop(dogA && dogA.root); drop(manA && manA.root);
  sim = new Sim({ dog: cur(), master: save.master, species: espece, stage: menu ? 0 : act.stage, drill: menu ? null : act.drill, estive: menu ? null : act.estive, concours: act.concours || 0, emit: onEvent });
  fences = Monde.buildFences(sim); fences.visible = !menu; scene.add(fences);
  actors = sim.animals.map(a => { const m = (sim.estive ? Acteurs.leger : Acteurs.make)[espece](a.i); Monde.bakeActor(m.root); scene.add(m.root); return m; });
  dogA = Acteurs.makeDog(race); dogA.root.scale.multiplyScalar(.8 + .2 * petit); manA = Acteurs.makeShepherd(); Monde.bakeActor(dogA.root); Monde.bakeActor(manA.root); scene.add(dogA.root, manA.root);
  if (menu) for (const a of sim.animals) { a.z += 17; a.x = a.x * 1.4 - 1; a.x0 = a.x; a.z0 = a.z; }
  yaw = 0; menuT = 0; snap = true;
}
/* Qualité adaptative : si l'image rame, on baisse la résolution et la densité d'herbe. */
const QUAL = [[1.5, 1, 1024], [1, .7, 1024], [.8, .5, 1024], [.65, .3, 512]]; let qSum = 0, qN = 0;
function quality(n) {
  save.q = n; const [pr, g, sh] = QUAL[n]; renderer.setPixelRatio(Math.min(devicePixelRatio, pr)); if (!world) return;
  const I = world.userData.herbe, s = world.userData.sun.shadow; I.count = I.userData.n * g | 0; if (s.mapSize.x !== sh) { s.mapSize.set(sh, sh); if (s.map) { s.map.dispose(); s.map = null; } }
}
let qRef = 0, qFixe = false;
function watchSpeed(ms) { // on ne baisse la qualité que si cela sert : sans gain, on revient à l'image nette
  if (ms > 200 || document.hidden) { qSum = qN = 0; return; } qSum += ms; if (++qN < 90) return; const m = qSum / qN; qSum = qN = 0; if (qFixe) return;
  if (qRef) { if (m > qRef * .88) { quality(save.q - 1); store(); qFixe = true; return; } qRef = 0; }
  if (m > 23 && save.q < 3) { qRef = m; quality(save.q + 1); store(); }
}
let snap = true;

/* ---------- Événements de la simulation ---------- */
const say = (t, k = '') => { const e = $('#dit'); e.textContent = t; e.className = 'on ' + k; clearTimeout(say.t); say.t = setTimeout(() => e.className = '', 1500); };
function float(o, txt, k = '') { const p = new T.Vector3(o.x, H(o.x, o.z) + 2.3, o.z).project(cam); if (p.z > 1) return; const e = document.createElement('b'); e.className = 'flot ' + k; e.textContent = txt; e.style.left = clamp((p.x + 1) / 2, .08, .92) * innerWidth + 'px'; e.style.top = clamp((1 - p.y) / 2, .14, .75) * innerHeight + 'px'; $('#flots').append(e); setTimeout(() => e.remove(), 1500); }
const NOMQ = { 'R+': 'Renforcement positif', 'R-': 'Renforcement négatif', 'P+': 'Punition positive', 'P-': 'Punition négative' };
function lesson(q, t, good) { const e = document.createElement('div'); e.className = 'lecon' + (good ? '' : ' rate'); const b = document.createElement('b'), s = document.createElement('span'); b.textContent = good ? NOMQ[q] : 'Mauvais moment'; s.textContent = t; e.append(b, s); const L = $('#lecons'); L.prepend(e); while (L.children.length > 3) L.lastChild.remove(); setTimeout(() => e.remove(), 4600); }
const hit = (s, f = 0) => { if (!calmMotion) { shake = Math.max(shake, s); freeze = Math.max(freeze, f); } };
function onEvent(t, e) {
  const d = sim && sim.d, h = sim && sim.h, nom = nomC(); if (!sim || state === 'menu') return;
  switch (t) {
    case 'order': say(CMDS[e.cmd] + ' !'); Son.play(e.cmd); break;
    case 'obey': float(d, CMDS[e.cmd]); break;
    case 'refuse': float(d, d.arousal > 70 ? 'Trop chaud, il n’entend plus' : '… il t’ignore', 'non'); break;
    case 'insist': float(d, 'Il cède : ' + CMDS[e.cmd]); break;
    case 'praise': say('Bien, ' + nom + ' !', 'bien'); Son.play('bien'); puff(d.x, H(d.x, d.z) + 1.3, d.z, 7, '#ffd34d', 1.6, .05, 1, .9); break;
    case 'stick': say('Hé !', 'non'); Son.play('baton'); hit(.12); puff(h.x, H(h.x, h.z) + .2, h.z, 8, '#c9b48c', 2, .08); break;
    case 'learn': lesson(e.q, e.texte, e.good); break;
    case 'charge': Son.play('grogne'); float(d, e.fuite ? 'ELLES FUIENT, IL CHASSE !'.replace('ELLES', espece === 'canard' ? 'ILS' : 'ELLES') : 'IL CHARGE !', 'non gros'); hit(.15); break;
    case 'interrupt': hit(.3, .06); float(d, 'Coupé net !', 'gros'); break;
    case 'nip': Son.play('morsure'); setTimeout(() => Son.play(espece), 90); hit(e.clean ? .3 : .8, e.clean ? .05 : .13); puff(e.a.x, H(e.a.x, e.a.z) + .9, e.a.z, e.clean ? 10 : 34, WOOL[espece], 4.2, .12, 3, 1.3); puff(e.a.x, H(e.a.x, e.a.z) + .1, e.a.z, 14, '#b59a6c', 3.2, .13, 2); float(e.a, e.clean ? 'Pincé propre' : 'Morsure !', e.clean ? '' : 'non gros'); dogA.st.bite = 1; break;
    case 'duel': Son.play(espece); float(e.a, 'Elle fait front'.replace('Elle', espece === 'canard' ? 'Il' : 'Elle'), 'gros'); break;
    case 'duelWin': hit(.35, .06); Son.play('aboie'); float(d, 'Il s’impose !', 'gros'); puff(e.a.x, H(e.a.x, e.a.z) + .1, e.a.z, 16, '#b59a6c', 3, .12); break;
    case 'duelLose': hit(.6, .09); Son.play('couine'); float(d, 'Il recule…', 'non gros'); break;
    case 'fugue': Son.play(espece); float(e.a, (espece === 'canard' ? 'Il' : 'Elle') + (e.recal ? ' refuse de suivre !' : ' file !'), 'non'); break;
    case 'ramenee': Son.play('objectif'); float(e.a, espece === 'canard' ? 'Il rentre dans le rang' : 'Elle rentre dans le rang', 'gros'); if (e.ordre) lesson('R+', `« ${CMDS[e.ordre]} » l’a ramenée : le troupeau réuni est sa récompense`.replace('ramenée', espece === 'canard' ? 'ramené' : 'ramenée'), true); break;
    case 'effroi': Son.play(espece); break;
    case 'reveil': float(d, e.n ? 'La fuite réveille son instinct' : 'Il se met en route', 'gros'); break;
    case 'tient': float(d, 'Il tient son stop'); break;
    case 'panique': Son.play(espece); if (sim.t - (onEvent.p || -9) > 2 || sim.t < onEvent.p) { onEvent.p = sim.t; float(e.a, 'Panique', 'non'); } break;
    case 'craque': float(d, 'Il craque et repart', 'non'); break;
    case 'initiative': float(d, 'Il part sans ordre', 'non'); break;
    case 'balance': float(d, 'Point d’équilibre'); break;
    case 'bark': Son.play('aboie'); wave.userData.t = 0; hit(.1); break;
    case 'passe': case 'parque': Son.play('clo'); puff(e.a.x, H(e.a.x, e.a.z) + 1.2, e.a.z, 5, '#ffffff', 1.4, .05, 1); break;
    case 'goal': Son.play('objectif'); say('Bien joué, on continue', 'bien'); break;
    case 'level': Son.play('niveau'); float(e.who === 'chien' ? d : h, 'Niveau ' + e.level + ' !', 'gros'); store(); renderDock(); break;
    case 'capture': float(d, 'Il fait le lien : ' + CMDS[e.cmd], 'gros'); break;
    case 'inconnu': float(d, 'Il ne connaît pas « ' + CMDS[e.cmd] + ' »', 'non'); break;
    case 'contresens': float(d, 'Mauvais mot : il tournait de l’autre côté', 'non'); break;
    case 'lapse': float(d, 'Il reprend son idée', 'non'); break;
    case 'midi': if (sim.drill && sim.drill.id === 'contact') float(d, 'En face de toi'); break;
    case 'acquis': say(CMDS[e.cmd] + ' : acquis !', 'bien'); Son.play('gagne'); puff(d.x, H(d.x, d.z) + 1.6, d.z, 30, '#ffd34d', 4, .08, 3, 1.5); lesson('R+', CMDS[e.cmd] + ' est acquis pour de bon. Il l’exécutera même sans félicitation.', true); store(); break;
    case 'pas': Son.play('objectif'); break;
    case 'rate': float(d, e.t, 'non'); break;
    case 'distraction': Son.play(espece); float(e.a, 'Distraction !', 'non'); break;
    case 'lose': { const S0 = sim; store(); Son.play('couine'); setTimeout(() => { if (sim === S0) showEnd(e, e.cause); }, 900); break; }
    case 'win': { const S0 = sim; store(); setTimeout(() => { if (sim === S0) showEnd(e); }, 900); } Son.play('gagne'); for (let i = 0; i < 5; i++) setTimeout(() => puff(d.x, H(d.x, d.z) + 2, d.z, 14, ['#ffd34d', '#ffffff', '#cf5a34'][i % 3], 4, .08, 3, 1.5), i * 160); break;
  }
}

/* ---------- Commandes ---------- */
const keys = {}; let azerty = true, joy = null, drag = null;
const CK = { KeyQ: 'gauche', KeyE: 'droite', KeyR: 'marche', KeyF: 'stop', KeyC: 'rappel', KeyV: 'derriere', KeyX: 'pincer' };
const lab = c => c === 'KeyQ' ? (azerty ? 'A' : 'Q') : c.replace('Key', '');
addEventListener('keydown', e => {
  if (e.code === 'KeyW' || e.code === 'KeyQ' || e.code === 'KeyA') { const k = e.key.toLowerCase(), z = e.code === 'KeyW' ? k !== 'w' : e.code === 'KeyQ' ? k !== 'q' : k !== 'a'; if (z !== azerty) { azerty = z; renderDock(); } }
  if (state !== 'jeu') { if (e.code === 'Escape' && !$('#fiche').hidden) $('#fferme').click(); else if (e.code === 'Escape' && !$('#brief').hidden) $('#bnon').click(); else if (e.code === 'Escape' && state === 'pause') closeBook(); return; }
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return; keys[e.code] = true; Son.start();
  if (e.code === 'Tab') return swap(); if (e.code === 'Escape' || e.code === 'KeyK') return openBook();
  if (sim.role === 'chien') { if (e.code === 'Space') sim.bark(); return; }
  if (CK[e.code]) sim.command(CK[e.code]); if (e.code === 'Space') sim.stick(true); if (e.code === 'KeyG' || e.code === 'Enter') sim.praise();
});
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Space' && sim) sim.stick(false); });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (sim) sim.stick(false); });
const cv = $('#vue');
/* Au doigt : manche à gauche, ordres à droite, et la vue se tourne en glissant du côté droit. */
let tactile = matchMedia('(pointer:coarse)').matches, debout = false, regard = null; const doigt = { stick: null, lie: null };
const auDoigt = () => { tactile = true; document.body.classList.add('tactile'); }; if (tactile) auDoigt(); addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !tactile) { auDoigt(); if (sim) renderDock(); } }, true);
const aTourner = () => tactile && !debout && innerHeight > innerWidth;
const paysage = () => { if (!tactile) return; try { const p = document.fullscreenElement ? Promise.resolve() : document.documentElement.requestFullscreen({ navigationUI: 'hide' }); p.then(() => screen.orientation.lock('landscape')).catch(() => {}); } catch (e) {} };
$('#debout').onclick = () => { debout = true; document.body.classList.add('debout'); };
cv.addEventListener('pointerdown', e => { if (state !== 'jeu') return; document.activeElement && document.activeElement.blur(); try { cv.setPointerCapture(e.pointerId); } catch (x) {} if (e.pointerType === 'touch' && e.clientX > innerWidth * .46) { if (!regard) regard = { id: e.pointerId, x: e.clientX }; } else if (e.pointerType === 'touch') { if (joy) return; joy = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; const j = $('#joy'); j.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;opacity:1`; } else drag = { x: e.clientX, m: 0 }; });
cv.addEventListener('pointermove', e => { if (joy && joy.id === e.pointerId) { joy.dx = clamp((e.clientX - joy.x) / 46, -1, 1); joy.dy = clamp((e.clientY - joy.y) / 46, -1, 1); $('#joy i').style.transform = `translate(${joy.dx * 30}px,${joy.dy * 30}px)`; } else if (regard && regard.id === e.pointerId) { yaw -= (e.clientX - regard.x) * .008; regard.x = e.clientX; } else if (drag) { const m = e.clientX - drag.x; drag.m += Math.abs(m); drag.x = e.clientX; if (drag.m > 6) yaw -= m * .006; } });
const up = e => { if (joy && joy.id === e.pointerId) { joy = null; $('#joy').style.cssText = ''; $('#joy i').style.transform = ''; } else if (regard && regard.id === e.pointerId) regard = null; else if (drag && e.pointerType !== 'touch') { if (drag.m <= 6 && e.type === 'pointerup') { sim.role === 'chien' ? sim.bark() : sim.praise(); } drag = null; } };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('wheel', e => { zoom = clamp(zoom * (1 + e.deltaY * .0008), .6, 1.6); }, { passive: true });
function input() {
  let r = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0); if (joy) { r = joy.dx; f = -joy.dy; }
  const c = Math.cos(yaw), s = Math.sin(yaw); return { x: r * c - f * s, z: -r * s - f * c, run: !!(keys.ShiftLeft || keys.ShiftRight || joy && Math.hypot(joy.dx, joy.dy) > .92), lie: !!(keys.KeyF || touchLie) };
}
let touchLie = false;
function swap() { if (sim.drill || sim.over) return; sim.setRole(sim.role === 'maitre' ? 'chien' : 'maitre'); touchLie = false; say(sim.role === 'chien' ? 'Tu es ' + nomC() : 'Tu es le berger'); renderDock(); }

/* ---------- Symboles ---------- */
const BETES = '<g class="pl"><circle cx="24" cy="19" r="3"/><circle cx="19" cy="27" r="3"/><circle cx="29" cy="27" r="3"/></g>', TOUR = BETES + '<path d="M25 42A18 18 0 0 1 24 6M18 0l7 6-7 6"/>', QUI = '<circle cx="24" cy="17" r="7"/><path d="M9 43c0-10 6-15 15-15s15 5 15 15M13 12c5-6 17-7 22-1"/>';
const SYM = { gauche: TOUR, droite: `<g transform="matrix(-1 0 0 1 48 0)">${TOUR}</g>`, marche: '<g class="pl"><circle cx="15" cy="9" r="3.500"/><circle cx="24" cy="6" r="3.500"/><circle cx="33" cy="9" r="3.500"/></g><path d="M11 30l13-12 13 12M11 43l13-12 13 12"/>',
  stop: '<path d="M14 27V13a3 3 0 0 1 6 0v9V8a3 3 0 0 1 6 0v14V10a3 3 0 0 1 6 0v14V15a3 3 0 0 1 6 0v14c0 9-5 15-12 15-6 0-10-3-13-8l-5-9c-2-4 3-6 6-2z"/>', rappel: '<path d="M24 3v14M17 11l7 7 7-7M12 45c0-7 5-10 12-10s12 3 12 10"/><circle cx="24" cy="27" r="4.500"/>',
  derriere: '<path d="M11 43V19a11 11 0 0 1 22 0v9M25 21l8 8 8-8"/><circle class="pl" cx="33" cy="41" r="4"/>', pincer: '<path class="pl" d="M5 13c12-5 26-5 38 0l-6 10-5-7-4 8-4-8-4 8-4-8-5 7zM8 38c11 4 21 4 32 0l-6-9-5 6-5-7-5 7-5-6z" stroke-width="2"/>',
  praise: '<path class="pl" d="M24 42C6 30 4 19 10 12c5-5 12-3 14 4 2-7 9-9 14-4 6 7 4 18-14 30z"/>', stick: '<path d="M14 45L25 16a7.500 7.500 0 1 1 14 5M8 14L4 9M14 9l-1-6"/>', lie: '<path d="M24 5v20M15 17l9 9 9-9M7 38h34"/>', bark: '<path d="M7 19v10h7l10 8V11l-10 8zM32 18c3 4 3 8 0 12M38 12c7 7 7 17 0 24"/>',
  chien: '<g class="pl"><ellipse cx="11" cy="22" rx="4" ry="5.500"/><ellipse cx="19" cy="13" rx="4" ry="6"/><ellipse cx="29" cy="13" rx="4" ry="6"/><ellipse cx="37" cy="22" rx="4" ry="5.500"/><path d="M24 24c7 0 12 7 12 12s-6 6-12 4c-6 2-12 1-12-4s5-12 12-12z"/></g>', maitre: QUI, livre: '<path d="M24 12c-5-4-11-4-18-3v28c7-1 13-1 18 3 5-4 11-4 18-3V9c-7-1-13-1-18 3zM24 12v27"/>' };
const ico = k => `<svg class="ic" viewBox="0 0 48 48" aria-hidden="true">${SYM[k]}</svg>`;
const SENS = [['marche', 'Pousse', 'Il avance droit sur les bêtes.'], ['stop', 'Stop', 'Il s’arrête et se couche.'], ['gauche', 'Gauche', 'Il contourne le troupeau par la gauche.'], ['droite', 'Droite', 'Il contourne le troupeau par la droite.'], ['rappel', 'Au pied', 'Il lâche les bêtes et revient vers toi.'], ['praise', 'Encourager', 'Juste après le bon geste.'], ['stick', 'Bâton', 'Calme un chien trop chaud, met en route un chien immobile, fait fuir les bêtes proches. Relâche dès qu’il cède.'], ['derriere', 'Derrière', 'Il va chercher les bêtes restées en arrière.'], ['pincer', 'Pince', 'Une morsure brève, seulement sur ordre.']];
const legende = () => `<div class="legende">${SENS.map(([k, n, t]) => `<div><i class="${k === 'praise' ? 'bien' : k === 'stick' ? 'non' : ''}">${ico(k)}</i><span><b>${n}</b>${t}</span></div>`).join('')}</div>`;

/* ---------- Barre d'ordres ---------- */
function renderDock() {
  if (!sim) return; const D = sim.dogP, b = (id, nom, k, cl = '') => `<button data-a="${id}" class="${cl}" aria-label="${nom}">${ico(id)}<span>${nom}</span><kbd>${k}</kbd>${CMDS[id] ? '<i class="jg"><em></em></i>' : ''}</button>`; let h;
  if (sim.role === 'chien') h = b('lie', 'Se coucher', 'F') + b('bark', 'Aboyer', 'Espace', 'non');
  else if (sim.drill && sim.drill.muet) h = ''; else h = Object.entries(CK).filter(([, c]) => !['derriere', 'pincer'].includes(c) || sim.has(c)).map(([k, c]) => b(c, CMDS[c], lab(k))).join('') + b('praise', 'Encourager', 'Clic', 'bien') + b('stick', 'Bâton', 'Espace', 'non');
  $('#dock').innerHTML = h; $('#role').innerHTML = `${ico(sim.role === 'chien' ? 'maitre' : 'chien')}<span>${sim.role === 'chien' ? 'Reprendre le berger' : 'Incarner le chien'}</span><kbd>Tab</kbd>`; $('#role').setAttribute('aria-label', sim.role === 'chien' ? 'Reprendre le berger' : 'Incarner le chien'); $('#dock').dataset.role = sim.role; $('#role').hidden = !!sim.drill; gauges();
  $('#touches').textContent = `${azerty ? 'ZQSD' : 'WASD'} pour marcher, Maj pour courir, glisser pour tourner la vue`;
}
/* chaque ordre porte sa jauge ; il clignote quand le chien fait déjà le geste */
function gauges() { const D = sim.dogP; for (const b of $('#dock').children) { const k = b.dataset.a, j = b.querySelector('.jg em'); if (!j) continue; j.style.width = D.habits[k] * 100 + '%'; b.style.setProperty('--p', D.habits[k] * 100 | 0); b.classList.toggle('su', !!D.acquis[k]); b.classList.toggle('cap', sim.d.mode === 'instinct' && sim.d.spon === k && !D.acquis[k]); b.title = D.acquis[k] ? 'Acquis' : PALIERS[palier(D, k)]; } }
$('#dock').addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b || state !== 'jeu') return; e.preventDefault(); Son.start(); const a = b.dataset.a; if (a === 'stick') { doigt.stick = e.pointerId; sim.stick(true); } else if (a === 'praise') sim.praise(); else if (a === 'bark') sim.bark(); else if (a === 'lie') { doigt.lie = e.pointerId; touchLie = true; } else sim.command(a); });
const lache = e => { if (doigt.lie === e.pointerId) { touchLie = false; doigt.lie = null; } if (doigt.stick === e.pointerId) { doigt.stick = null; if (sim && sim.h.stick && !keys.Space) sim.stick(false); } }; addEventListener('pointerup', lache); addEventListener('pointercancel', lache);
$('#dock').addEventListener('contextmenu', e => e.preventDefault());
$('#dock').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || e.detail !== 0 || state !== 'jeu') return; const a = b.dataset.a; if (a === 'stick') { sim.stick(true); setTimeout(() => sim.stick(false), 500); } else if (a === 'praise') sim.praise(); else if (a === 'bark') sim.bark(); else if (CMDS[a]) sim.command(a); });
$('#role').onclick = () => { swap(); $('#role').blur(); }; $('#livre').onclick = () => openBook();

/* ---------- Conseils du vieux berger ---------- */
function etape() { const c = sim.c, M = ESTIVE.mur, P = sim.pen, milieu = (M.x0 + M.x1) / 2; return c.z < M.z + 2 ? { x: milieu, z: M.z + 6 } : c.z < 16 && Math.abs(c.x - P.x) > 8 ? { x: P.x, z: 14 } : { x: P.x, z: P.z - P.d / 2 + 3 }; }
function conseilEstive() {
  const c = sim.c, h = sim.h, n = sim.groupes.length, loin = Math.hypot(c.x - h.x, c.z - h.z), hum = c.L && c.L[0].hum;
  if (loin > 46) return n > 1 ? 'Rejoins un groupe : sur la carte, les points blancs sont tes bêtes. Commence par le plus haut.' : 'Ton troupeau est loin. Rejoins-le, le chien travaille mieux près de toi.';
  if (hum && hum.etat === 'elan' && sim.d.mode === 'stop') return 'Il ne pousse plus, mais elles continuent sur leur lancée. Laisse-les faire si la direction est bonne.';
  if (hum && hum.etat === 'broute' && sim.d.mode !== 'marche') return 'Elles s’étalent pour manger. Fais-le contourner pour les resserrer avant de repartir.';
  if (n > 1 && sim.has('derriere') && sim.t % 24 < 5) return 'Un groupe reste à l’écart : « Derrière » l’envoie le chercher.';
  return '';
}
/* un chien planté qui ne connaît pas encore ses côtés : le bâton le met en route */
function plante() { const d = sim.d, H = sim.dogP.habits; if (Math.hypot(d.vx, d.vz) > .5 || d.arousal > 55 || sim.t < 4) plante.t = sim.t; return sim.t - plante.t > 3 && (H.gauche < .35 || H.droite < .35) && !(d.mode === 'stop' && d.obeyed) && sim.nearD < 34 && !(sim.drill && (sim.drill.muet || !sim.drill.doux || sim.drill.id === 'pause' || sim.drill.id === 'avance')); }
function advice() {
  const d = sim.d, g = sim.goals[sim.gi], c = sim.c, me = sim.role === 'chien', nom = nomC(), K = Object.fromEntries(Object.entries(CK).map(([k, v]) => [v, lab(k)])); if (sim.over || !g && !sim.drill) return '';
  if (sim.duel) return me ? 'Tiens bon ! Aboie pour t’imposer, sans t’enflammer.' : `${nom} doute. Encourage-le, en rythme, pour qu’il tienne tête !`;
  if (d.mode === 'charge') return me ? 'L’instinct a pris le dessus…' : 'Bâton, maintenant ! Coupe la charge avant la morsure.';
  if (sim.h.stick && sim.t - d.elan0 < 1.6) return 'Il part. Baisse le bâton tout de suite.';
  if (sim.h.stick && sim.t - sim.yieldT < 1.4) return 'Il cède. Relâche le bâton tout de suite.';
  if (me) { if (d.arousal > 66) return 'Tu t’enflammes : couche-toi (F) ou prends du large.'; return !sim.estive ? 'Contourne le troupeau et pousse-le vers le cercle blanc. Ton maître t’attend derrière.' : c.z < ESTIVE.mur.z ? 'Passe au-dessus des bêtes et pousse-les vers l’ouverture du mur, en bas.' : 'Pousse-les vers la bergerie. Ton maître t’attend à l’entrée.'; }
  const rc = !sim.drill && sim.coteRecal(); if (rc && d.arousal < 80) return `${espece === 'canard' ? 'Un canard' : espece === 'vache' ? 'Une vache' : 'Une brebis'} refuse de suivre : envoie-le à ${rc} (${K[rc]}) pour passer derrière.`;
  if (sim.refused && sim.refused.inconnu && sim.t - sim.refused.t < 3) return `Il ne connaît pas encore « ${CMDS[sim.refused.cmd]} ». ${Math.hypot(d.vx, d.vz) < .8 ? 'Un geste du bâton (Espace) le met en route, puis pose le mot sur son geste.' : 'Attends qu’il fasse le geste, puis pose le mot dessus.'}`;
  if (plante()) return Math.hypot(d.x - sim.h.x, d.z - sim.h.z) < 14 ? 'Il ne bouge plus. Montre-lui le bâton (Espace) : il s’écarte et son instinct prend le relais.' : 'Il ne bouge plus. Approche-toi de lui, ou lève le bâton près des bêtes : leur fuite va le réveiller.';
  if (sim.drill && d.arousal > 80 && !sim.drill.muet) return 'Il s’emballe : bâton (Espace), et relâche dès que la jauge redescend.';
  if (sim.drill && sim.drill.doux && sim.drill.id !== 'retour' && Math.hypot(c.x - sim.h.x, c.z - sim.h.z) > 22) return 'Le troupeau est trop loin pour lui. Rapproche-toi des bêtes, il se remettra au travail.';
  if (sim.drill) return sim.drill.conseil(sim, K);
  if (sim.estive && !sim.duel && d.arousal < 71) { const t = conseilEstive(); if (t) return t; }
  if (sim.refused && sim.t - sim.refused.t < 3) return 'Il n’a pas obéi. Un coup de bâton bref pour insister, ou répète.';
  if (d.arousal > 84) return `${nom} va craquer ! Stop ou bâton, vite.`;
  if (d.arousal > 70) return 'Il chauffe et n’écoute plus bien. Arrête-le ou rappelle-le au pied.';
  if (d.arousal < 21 && sim.nearD < 26 && sim.t > 6) return 'Il décroche. Encourage-le pour rallumer son instinct.';
  if (d.att < 20 && d.mode !== 'rappel') return 'Sa tête fatigue : il décroche plus vite. Une pause « Au pied » (C) lui rend son attention.';
  if (d.spon && !sim.dogP.acquis[d.spon] && sim.dogP.habits[d.spon] < .6) return `Il le fait tout seul : c’est le moment de dire « ${CMDS[d.spon]} » (${K[d.spon]}).`;
  if (d.conf < 32) return 'Il manque d’assurance : les bêtes vont le sentir. Des encouragements, moins de bâton.';
  if (c.stress > .6) return 'Le troupeau est à bout. Éloigne le chien et laisse-les souffler.';
  if (d.obeyed && sim.t - d.since < 2.4 && d.mode !== 'rappel' && d.sat < .4) return 'Il vient d’obéir : encourage-le maintenant, c’est là qu’il apprend.';
  const a = Math.atan2(d.z - c.z, d.x - c.x), but = sim.estive ? etape() : g, want = Math.atan2(c.z - but.z, c.x - but.x), df = wrap(want - a);
  if (Math.abs(df) > .75) return `Envoie-le derrière les bêtes par la ${df > 0 ? 'gauche' : 'droite'} (${df > 0 ? lab('KeyQ') : 'E'}).`;
  if (d.mode !== 'marche') return 'Il est bien placé derrière elles. « Pousse » (R) pour qu’il les amène vers toi.';
  if (sim.estive) return sim.groupes.length > 1 ? 'Amène ce groupe près du suivant : ils se rejoindront d’eux-mêmes.' : c.z < ESTIVE.mur.z ? 'Descends vers l’ouverture du mur, elles te suivront.' : 'Place-toi près de l’entrée de la bergerie, chien à l’opposé.';
  return g.type === 'porte' ? 'Passe la porte à pied et attends de l’autre côté : elles viendront vers toi.' : g.type === 'parc' ? 'Tiens-toi près de l’entrée du parc et garde le chien à l’opposé.' : 'Garde le chien à l’opposé de toi : il t’amène le troupeau.';
}

/* ---------- Jauges ---------- */
const ZC = { eteint: '#7d93ad', travail: '#5f9a45', chaud: '#e99a3c', rupture: '#cf5a34' }, ZN = { eteint: 'Il décroche', travail: 'Au travail', chaud: 'Il chauffe', rupture: 'Prêt à mordre' };
let hudT = 0;
const tr = 'stroke="#4a423c" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"', ICONES = {
  mouton: `<path d="M17 34v7M24 35v7M36 35v7M42 34v7" ${tr}/><path d="M12 30a7 7 0 0 1-1-12a7 7 0 0 1 8-8a8 8 0 0 1 13-1a8 8 0 0 1 12 6a7 7 0 0 1 2 13a7 7 0 0 1-9 7a9 9 0 0 1-14 1a8 8 0 0 1-11-6z" fill="#fdf8ec" ${tr}/><path d="M42 17c5-3 11 0 13 5s0 9-4 9-8-4-9-8z" fill="#5a5250" ${tr}/><circle cx="50" cy="22" r="1.700" fill="#fff"/>`,
  vache: `<path d="M14 32v9M21 33v8M35 33v8M41 32v9" ${tr}/><path d="M9 20c0-6 5-8 12-8h17c6 0 9 4 9 10s-3 12-9 12H18c-6 0-9-6-9-14z" fill="#fbf4e4" ${tr}/><path d="M18 13c1 7 9 8 11 0zM30 33c0-7 9-8 11-1z" fill="#b9683a"/><path d="M44 13c5-3 11 0 12 5s1 10-3 11-9-5-9-9z" fill="#b9683a" ${tr}/><path d="M45 12l-1-5M53 12l3-4" ${tr}/>`,
  canard: `<path d="M25 36v6M32 36v6" stroke="#e08a2a" stroke-width="3"/><path d="M8 27c6 0 9-3 14-3 6 0 11-3 11-9 0-5 3-9 8-9s8 4 8 8c0 6-4 7-5 12-2 8-9 12-18 12S11 34 8 27z" fill="#fffaf0" ${tr}/><path d="M48 12l9 2-9 4z" fill="#f2a03c" ${tr}/><circle cx="43" cy="12" r="1.800" fill="#3a3230"/>` };
function hud(dt) {
  const d = sim.d, a = d.arousal / 100, z = sim.zone(); $('#pupille').setAttribute('r', (5 + a * 15).toFixed(1)); $('#iris').style.fill = ZC[z]; $('#curseur').style.left = d.arousal + '%';
  $('#tunnel').style.opacity = clamp((a - .55) * (sim.role === 'chien' ? 2.3 : 1.7) + (d.mode === 'charge' ? .4 : 0)); document.body.classList.toggle('cine', !!sim.duel || d.mode === 'charge');
  if ((hudT -= dt) > 0) return; hudT = .12;
  $('#zone').textContent = ZN[z]; $('#assu').style.width = d.conf + '%'; $('#souf').style.width = d.souffle + '%'; $('#att').style.width = d.att + '%'; $('#att').style.background = d.att < 20 ? '#cf5a34' : ''; gauges(); $('#nstress').style.width = sim.c.stress * 100 + '%'; $('#nstress').style.background = sim.c.stress > .6 ? '#cf5a34' : sim.c.stress > .35 ? '#e99a3c' : '#5f9a45';
  const D = sim.dogP, M = sim.master; $('#nom').textContent = nomC(); if (hud.e !== espece) { hud.e = espece; $('#icbete').innerHTML = ICONES[espece]; } $('#nivc').textContent = 'niv. ' + D.level; $('#xpc').style.width = D.xp / need(D.level) * 100 + '%'; $('#nivm').textContent = 'Berger niv. ' + M.level; $('#xpm').style.width = M.xp / need(M.level) * 100 + '%';
  const g = sim.goals[sim.gi]; if (g) { $('#but').textContent = g.label; $('#compte').textContent = `${g.k || 0} / ${g.n || sim.animals.length}` + (sim.hold > .1 ? `, tiens ${Math.ceil(g.hold - sim.hold)} s` : ''); }
  if (sim.drill) { const q = sim.drill; $('#but').textContent = q.nom; $('#compte').textContent = `${Math.min(q.cible, Math.floor(sim.dp))} / ${q.cible} ${q.unite}`; }
  const s = sim.drill ? Math.max(0, sim.drill.duree - sim.time) | 0 : sim.time | 0; $('#chrono').textContent = `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; $('#livre').classList.toggle('neuf', D.pts + M.pts > 0);
  let t = advice(); if (tactile) t = t.replace(/ \((?:Espace|[A-Z])\)/g, ''); if (t !== hud.t) { hud.w = (hud.w || 0) + 1; if (!hud.t || hud.w > 3 || hud.m !== d.mode || sim.duel || d.mode === 'charge') { hud.t = t; hud.m = d.mode; hud.w = 0; $('#conseil').textContent = t; } } else hud.w = 0;
  const hm = sim.c.L && sim.c.L[0].hum; $('#humeur').textContent = sim.recal ? 'Une bête résiste' : hm ? (hm.serre > .5 ? 'Se serre' : HUMEURS[hm.etat].nom) : ''; const ng = sim.estive ? sim.groupes.length : 0; $('#lots').hidden = ng < 2; if (ng > 1) $('#lots').textContent = ng + ' groupes dispersés'; $('#carte').hidden = !sim.estive; if (sim.estive) carte();
  const du = $('#duel'); du.hidden = !sim.duel; if (sim.duel) $('#duelb').style.width = clamp(sim.duel.s) * 100 + '%';
}

/* Carte de l'estive : le nord en haut, comme la vue de départ */
const ctx = $('#carte').getContext('2d');
function carte() {
  const k = 2, X = x => (x + 76) * 1.2 * k / 2, Z = z => (z + 170) * 1.2 * k / 2, x = ctx, p = (a, b, r, c, bord) => { x.fillStyle = c; x.beginPath(); x.arc(X(a), Z(b), r, 0, 7); x.fill(); if (bord) { x.strokeStyle = bord; x.lineWidth = 2; x.stroke(); } }, M = ESTIVE.mur, P = sim.pen, L = ESTIVE.lac;
  x.fillStyle = '#c4d99a'; x.fillRect(0, 0, 184, 280); const g = x.createLinearGradient(0, 0, 0, 280); g.addColorStop(0, 'rgba(150,150,130,.45)'); g.addColorStop(.7, 'rgba(150,150,130,0)'); x.fillStyle = g; x.fillRect(0, 0, 184, 280);
  p(L.x, L.z, L.r * 1.2, '#7fb9c9'); x.strokeStyle = '#6a6257'; x.lineWidth = 4; x.beginPath(); x.moveTo(X(-M.l), Z(M.z)); x.lineTo(X(M.x0), Z(M.z)); x.moveTo(X(M.x1), Z(M.z)); x.lineTo(X(M.l), Z(M.z)); x.stroke();
  x.fillStyle = '#d07a4a'; x.fillRect(X(P.x - P.w / 2), Z(P.z - P.d / 2), P.w * 1.2, P.d * 1.2); for (const a of sim.animals) p(a.x, a.z, 3.2, '#fff', '#4a423c'); p(sim.h.x, sim.h.z, 6, '#4a86a6', '#fff'); p(sim.d.x, sim.d.z, 5, '#2a2f28', '#f6cf5f');
}

/* ---------- Boucle ---------- */
const foc = new T.Vector3(), cp = new T.Vector3(), v3 = new T.Vector3(); let last = performance.now(), fov = 42, amb = 4;
function place(A, o, y = 0) { A.root.position.set(o.x, H(o.x, o.z) + y, o.z); A.root.rotation.y = -o.a; }
function draw(dt) {
  const d = sim.d, h = sim.h, t = performance.now() / 1000, menu = state === 'menu', S = sim.S, P = world.userData.pond; world.userData.wind.value = t; if (world.userData.voute) world.userData.voute.position.set(cam.position.x, foc.y * .8, cam.position.z); for (const c of world.userData.clouds) c.position.x += dt * .5;
  sim.animals.forEach((a, i) => { const v = Math.hypot(a.vx, a.vz); place(actors[i], a, P && Math.hypot(a.x - P.x, a.z - P.z) < P.r ? .1 : 0); actors[i].update(dt, { v, graze: !a.face && v < .5 && a.stress < .3 && !(a.i % 3 === 0 && Math.sin(t * .3 + a.i) > .2), stress: a.stress, face: a.face }); if (v > 3.2 && Math.random() < dt * 5) puff(a.x, H(a.x, a.z) + .1, a.z, 1, '#dccb9c', .8, .13, .5, .7); });
  const dv = Math.hypot(d.vx, d.vz), stalk = sim.duel ? 1 : ['marche', 'libre', 'derriere', 'instinct'].includes(d.mode) && sim.nearD < 16 ? clamp((d.arousal - 15) / 45) * (1 - clamp((dv - 3.6) / 2)) : ['gauche', 'droite'].includes(d.mode) ? .25 : 0; let jump = 0;
  for (const [x0, z0, x1, z1] of sim.walls) { const ex = x1 - x0, ez = z1 - z0, k = clamp(((d.x - x0) * ex + (d.z - z0) * ez) / (ex * ex + ez * ez)), q = Math.hypot(d.x - x0 - ex * k, d.z - z0 - ez * k); if (q < 1.5) jump = Math.max(jump, Math.cos(q / 1.5 * Math.PI / 2) * 1.5); }
  place(dogA, d); dogA.update(dt, menu ? { v: 0, crouch: 0, lie: 0, sit: 1, wag: .5, drive: .2, jump: 0 } : { v: dv, crouch: stalk, lie: (d.mode === 'stop' && !sim.over && sim.t - d.since > .15) || d.lie && d.mode === 'libre', sit: sim.over || (d.mode === 'idle' && dv < .3) || (d.mode === 'rappel' && dv < .3 && d.near), wag: h.cheer > 0 && !sim.duel || sim.over ? 1 : d.mode === 'rappel' || d.mode === 'idle' ? .45 : 0, drive: clamp((d.arousal - 40) / 50), jump });
  if (dv > 5 && Math.random() < dt * 14) puff(d.x, H(d.x, d.z) + .1, d.z, 1, '#dccb9c', 1, .13, .5, .7);
  place(manA, h); manA.update(dt, { v: Math.hypot(h.vx, h.vz), stick: h.stick, cheer: sim.over ? 1 : h.cheer });
  // repères
  const g = sim.goals[sim.gi], show = state !== 'menu'; ring.visible = show; ring.position.set(d.x, H(d.x, d.z) + .12, d.z); ring.scale.setScalar(1.15 + (d.arousal > 70 ? Math.sin(t * 9) * .09 : 0)); ring.material.color.set(ZC[sim.zone()]);
  goalR.visible = goalF.visible = flag.visible = show && !!g; if (g) { const r = g.type === 'cercle' ? g.r : 1.4, y = H(g.x, g.z) + .32; goalR.position.set(g.x, y, g.z); goalF.position.set(g.x, y - .05, g.z); goalR.scale.setScalar(r); goalF.scale.setScalar(r); const c = sim.hold > 0 ? '#ffd34d' : '#ffffff'; goalR.material.color.set(c); goalF.material.color.set(c); flag.position.set(g.x, y + (g.type === 'cercle' ? 4 : 4.6) + Math.sin(t * 2.4) * .25, g.z); flag.rotation.y = t; }
  const lec = show && sim.has('lecture') && !sim.over; balM.visible = fuite.visible = lec; if (lec) { const R = Math.max(S.orbit, sim.c.r + 3), x = sim.c.x + Math.cos(sim.bal) * R, z = sim.c.z + Math.sin(sim.bal) * R; balM.position.set(x, H(x, z) + .3, z); balM.scale.setScalar(1 + Math.sin(t * 4) * .1); fuite.position.set(d.x, H(d.x, d.z) + .3, d.z); fuite.scale.setScalar(sim.fr || S.flightR); }
  if (wave.userData.t !== undefined && wave.userData.t < 1) { wave.userData.t += dt * 2.2; const k = wave.userData.t; wave.position.set(d.x, H(d.x, d.z) + .3, d.z); wave.scale.setScalar(1 + k * 7); wave.material.opacity = (1 - k) * .7; } else if (h.stick) { const k = (h.stickT * 1.4) % 1; wave.position.set(h.x, H(h.x, h.z) + .3, h.z); wave.scale.setScalar(1 + k * 9); wave.material.opacity = (1 - k) * .75; } else wave.material.opacity = 0;
  eyeLine.visible = !!sim.duel; if (sim.duel) { const a = sim.duel.a, y0 = H(d.x, d.z) + .8, y1 = H(a.x, a.z) + (espece === 'vache' ? 1.6 : espece === 'mouton' ? 1.2 : .9); eyeLine.position.set((d.x + a.x) / 2, (y0 + y1) / 2, (d.z + a.z) / 2); eyeLine.scale.x = Math.hypot(a.x - d.x, a.z - d.z, y1 - y0) * .55; eyeLine.lookAt(a.x, y1, a.z); eyeLine.rotateY(Math.PI / 2); eyeLine.material.opacity = .45 + Math.sin(t * 18) * .3; }
  // caméra
  let dist, pitch, tf = 42, yw = yaw; const W = innerWidth, Hh = innerHeight, nar = W < 760 && Hh > W; const small = espece === 'canard' ? .8 : espece === 'vache' ? 1.12 : 1;
  if (menu) { v3.set(0, H(0, 21) + 1.05, 21.3); dist = nar ? 11 : 6.6; pitch = .13; yw = Math.sin(t * .16) * .16; tf = 40; }
  else if (sim.duel) { const a = sim.duel.a; v3.set((d.x + a.x) / 2, H(d.x, d.z) + 1, (d.z + a.z) / 2); dist = 8.2 * small; pitch = .26; const p = Math.atan2(a.z - d.z, a.x - d.x); yw = yaw + clamp(wrap(-p - yaw), -1, 1) * .35; tf = 38; }
  else if (d.mode === 'charge') { v3.set(d.x, H(d.x, d.z) + .9, d.z); dist = 9; pitch = .3; tf = 50; }
  else if (sim.role === 'chien') { v3.set(d.x + (sim.near.x - d.x) * .18, H(d.x, d.z) + .9, d.z + (sim.near.z - d.z) * .18); dist = 9.5 * zoom; pitch = .36; tf = 48 - clamp((d.arousal - 60) / 40) * 9; }
  else if (sim.estive) { // vaste terrain : la vue reste sur le berger et s'ouvre vers le groupe quand il est à portée
    const c = sim.c, dc = Math.hypot(h.x - c.x, h.z - c.z), dd = Math.hypot(h.x - d.x, h.z - d.z), a = .36 * clamp((58 - dc) / 24), b = .16 * clamp((58 - dd) / 24), x = h.x + (c.x - h.x) * a + (d.x - h.x) * b, z = h.z + (c.z - h.z) * a + (d.z - h.z) * b; v3.set(x, H(x, z) + 1, z); dist = clamp(15 + Math.max(dc * Math.min(1, a * 3), dd * Math.min(1, b * 6)) * .72, 17, 46) * zoom * small; pitch = clamp(.15 + (dist - 17) * .0062, .15, .32); tf = 50; }
  else { const sp = Math.max(Math.hypot(h.x - sim.c.x, h.z - sim.c.z), Math.hypot(h.x - d.x, h.z - d.z) * .9); v3.set(h.x * .52 + sim.c.x * .32 + d.x * .16, .6, h.z * .52 + sim.c.z * .32 + d.z * .16); dist = clamp(15 + sp * .8, 18, 50) * zoom * small * (nar ? 1.4 : 1); pitch = nar ? .5 : .41; tf = nar ? 44 : 46; }
  const k = snap ? 1 : 1 - Math.exp(-(sim.duel || d.mode === 'charge' ? 4.5 : 2.6) * dt); snap = false; foc.lerp(v3, k); cp.x = snapd('dist', dist, k); cp.y = snapd('pitch', pitch, k); cp.z = snapa('yaw', yw, menu ? 1 : Math.min(1, k * 3)); fov = lerp(fov, tf, k);
  const D = cp.x, pp = cp.y, yy = cp.z; cam.position.set(foc.x + Math.sin(yy) * Math.cos(pp) * D, foc.y + Math.sin(pp) * D, foc.z + Math.cos(yy) * Math.cos(pp) * D); cam.position.y = Math.max(cam.position.y, H(cam.position.x, cam.position.z) + .7);
  cam.lookAt(foc); if (shake > .005) { cam.position.x += (Math.random() - .5) * shake * .7; cam.position.y += (Math.random() - .5) * shake * .7; shake *= Math.exp(-6 * dt); }
  cam.fov = fov; cam.aspect = W / Hh; if (menu) cam.setViewOffset(W, Hh, nar ? 0 : -Math.min(W * .22, 250), nar ? Hh * .3 : 0, W, Hh); else cam.setViewOffset(W, Hh, 0, Hh * (nar ? .08 : sim.estive ? .035 : .1), W, Hh); cam.updateProjectionMatrix();
  const s = world.userData.sun, sd = world.userData.sunDir; s.target.position.copy(foc); s.position.copy(foc).addScaledVector(sd, 70); stepParts(dt); if (++tour % 2 || !dt || state === 'menu' && tour < 4) renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); // ombres une image sur deux
}
const mem = {}; const snapd = (k, v, t) => mem[k] = mem[k] === undefined ? v : lerp(mem[k], v, t), snapa = (k, v, t) => mem[k] = mem[k] === undefined ? v : mem[k] + wrap(v - mem[k]) * t;
function menuPose(dt) { menuT += dt; const d = sim.d, h = sim.h; d.x = .55; d.z = 21.9; d.a = 1.12 + Math.sin(menuT * .4) * .06; h.x = -.95; h.z = 20.9; h.a = 1.35; h.vx = h.vz = d.vx = d.vz = 0; for (const a of sim.animals) { a.graze -= dt; if (a.graze < 0) { a.graze = 3 + Math.random() * 6; a.walk = Math.random() < .4; a.wa = Math.atan2(a.z0 - a.z, a.x0 - a.x) + (Math.random() - .5) * 2; } const v = a.walk ? .4 : 0; a.vx = Math.cos(a.wa) * v; a.vz = Math.sin(a.wa) * v; a.x += a.vx * dt; a.z += a.vz * dt; if (v) a.a += wrap(a.wa - a.a) * dt * 2; } }
let pas = 1 / 60;
function tick(now) {
  requestAnimationFrame(tick); watchSpeed(now - last); pas += (clamp((now - last) / 1000, 0, .05) - pas) * .25; last = now; frame(pas); // pas de temps lissé : le mouvement reste régulier
}
function frame(raw) {
  if (state === 'pause' || state === 'jeu' && aTourner()) return; let dt = raw;
  if (state === 'menu') menuPose(dt);
  else { const w = calmMotion ? 1 : sim.d.mode === 'charge' && sim.t - sim.d.since < .55 ? .3 : sim.duel ? .8 : 1; slow = lerp(slow, w, 1 - Math.exp(-12 * raw)); if (freeze > 0) { freeze -= raw; dt = raw * .04; } else dt = raw * slow; const inp = input(); if (dt > .025) { sim.step(dt / 2, inp); sim.step(dt / 2, inp); } else sim.step(dt, inp); hud(raw); Son.heart(raw, sim.over ? 0 : sim.d.arousal / 100); if ((amb -= dt) < 0) { amb = 5 + Math.random() * 9; Son.play(espece); } }
  draw(dt);
}
function resize() { renderer.setSize(innerWidth, innerHeight, false); if (sim && state === 'pause') draw(0); } addEventListener('resize', resize); resize();

/* ---------- Menu ---------- */
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const bar = (n, v, cl = '', r = '') => `<div class="stat ${cl}"><span>${n}</span><i><em style="width:${clamp(v) * 100}%"></em></i>${r ? `<small>${r}</small>` : ''}</div>`;
const choix = (n, L) => `<div class="choix" style="--n:${n}">${L.join('')}</div>`, bt = (k, v, on, nom, sous = '', off = false) => `<button data-${k}="${v}" aria-pressed="${!!on}" ${off ? 'disabled' : ''}><b>${nom}</b>${sous ? `<span>${sous}</span>` : ''}</button>`;
const traits = b => `<div class="traits">${CRITERES.map(c => `<button data-fiche="${c.id}" aria-label="${c.nom} : comprendre ce critère">${bar(c.nom, b[c.id])}<u>?</u></button>`).join('')}</div>`;
const niveau = v => v < .3 ? 'faible' : v < .5 ? 'modéré' : v < .7 ? 'marqué' : 'très marqué';
const CRITERES = [
  { id: 'puissance', nom: 'Puissance', mot: "Sa capacité à faire céder une bête par sa seule présence, sans mordre ni reculer.", fort: "Les vaches le prennent au sérieux. Mais il pousse des canards comme s'ils pesaient une tonne.", peu: "Tout en douceur avec les petites bêtes. Devant une vache qui se retourne, il aura besoin de toi.", jeu: "Il gagne plus de face-à-face, et le troupeau s'écarte de lui de plus loin." },
  { id: 'instinct', nom: 'Instinct', mot: "L'envie de courir après les bêtes, de les contourner et de les tenir. C'est la chasse du loup, sans la fin.", fort: "Il se place tout seul, sans se faire prier. Il s'enflamme vite aussi : ta première leçon sera le stop.", peu: "Un chien calme, facile à garder dans le vert. À toi d'aller chercher son envie.", jeu: "Sa jauge de prédation monte plus vite, et il part plus souvent sans ordre." },
  { id: 'tetu', nom: 'Têtu', mot: "Sa façon de tenir à son idée quand tu lui en proposes une autre.", fort: "Il discute, il attend, il vérifie que tu es sérieux. La constance gagne, pas la force.", peu: "Il saisit vite et répond tout de suite, tes bonnes consignes comme les mauvaises.", jeu: D => `Plus il l’est, plus il tarde et refuse. Il faut environ ${reps(D)} bons moments à ce chien pour acquérir un ordre.` },
  { id: 'sensible', nom: 'Sensible', mot: "L'effet de ta voix et de ton bâton sur lui.", fort: "Un mot gentil le porte, un coup de bâton de trop le ferme. Tout passe par le bon moment.", peu: "Il encaisse et repart comme si de rien n'était. Mais trop de bâton finit par l'endurcir.", jeu: "Encouragements, bâton et défaites font bouger son assurance beaucoup plus fort." }
];
const ageTxt = a => a < 24 ? Math.floor(a) + ' mois' : Math.floor(a / 12) + ' ans';
const nbAcquis = D => ORDRES.filter(k => D.acquis[k]).length;
const lecons = PROGRAMME[0].lecons, finChiot = e => lecons.every(l => e.cours.lecons[l]), finFerme = e => Object.values(e.cours.ferme).some(n => n >= 3) && nbAcquis(e) >= 4;
const prochaine = e => lecons.find(l => !e.cours.lecons[l]) || 'ferme';
const creation = () => pick.mode === 'eleve' && (pick.neuf || !eleve());
const especes = () => choix(3, Object.entries(SPECIES).map(([k, s]) => bt('sp', k, k === pick.species, s.nom))) + `<p>${SPECIES[pick.species].mot}</p>`;
const ordres = D => `<div class="ordres">${ORDRES.map(k => `<div class="${D.acquis[k] ? 'ok' : ''}"><span>${CMDS[k]}</span><i><em style="width:${D.habits[k] * 100}%"></em></i></div>`).join('')}</div>`;
function menu() {
  let h = choix(3, [bt('mode', 'eleve', pick.mode === 'eleve', 'Élever un chiot', 'Tout apprendre de zéro'), bt('mode', 'libre', pick.mode === 'libre', 'Bac à sable', 'Des chiens déjà débutés'), bt('mode', 'estive', pick.mode === 'estive', 'L’estive', 'Épreuve libre en montagne')]);
  if (creation()) {
    const n = brouillon(), T = TEMPERS[n.temper], p = newPup(n.dog, n.temper, '', 0); p.age = 24;
    h += `<h2>Sa race</h2>${choix(2, Object.entries(BREEDS).map(([k, b]) => bt('race', k, k === n.dog, b.nom)))}<p>${BREEDS[n.dog].mot}</p><h2>Son caractère de départ</h2>${choix(3, Object.entries(TEMPERS).map(([k, t]) => bt('temper', k, k === n.temper, t.nom)))}<p>${T.mot}</p><div>${traits(derive(p))}</div><p class="niv">Ce qu'il pourra devenir adulte. Le reste dépend de toi : son caractère changera avec ton éducation.</p><h2><label for="nomchien">Son nom</label></h2><input id="nomchien" maxlength="14" autocomplete="off" value="${esc(n.nom)}" placeholder="${BREEDS[n.dog].chien}">`;
    if (save.eleves.length) h += `<button class="doux" data-annuler="1">Annuler</button>`;
  } else if (pick.mode === 'eleve') {
    const e = eleve(), c = caractere(e), fc = finChiot(e), ff = finFerme(e); if (!pick.cours || pick.cours === 'ferme' && !fc || pick.cours === 'concours' && !ff) pick.cours = prochaine(e);
    h += `<div class="choix" style="--n:3">${save.eleves.map(x => bt('eleve', x.uid, x === e, esc(x.nom), BREEDS[x.id].nom)).join('')}${save.eleves.length < 6 ? bt('nouveau', 1, false, 'Nouveau chiot') : ''}</div>`
      + `<p><b>${esc(e.nom)}, ${ageTxt(e.age)}. ${c.nom}.</b> ${c.mot}</p>${ordres(e)}${bar('Concentration', e.conc)}`
      + `<h2>1. Chiot</h2>${choix(3, lecons.map((l, i) => bt('cours', l, pick.cours === l, DRILLS[l].nom, e.cours.lecons[l] ? 'réussi' : '', i > 0 && !e.cours.lecons[lecons[i - 1]] && !e.cours.lecons[l])).concat(bt('cours', 'attention', pick.cours === 'attention', 'Rester concentré', 'à répéter', !e.cours.lecons.pause)))}`
      + `<h2>2. À la ferme</h2>${choix(3, [0, 1, 2].map(i => bt('ferme', i, pick.cours === 'ferme' && pick.stage === i, STAGES[i].nom, (e.cours.ferme[pick.species] || 0) > i ? 'réussi' : '', !fc || i > (e.cours.ferme[pick.species] || 0))))}${fc ? '' : "<p class=\"niv\">S'ouvre après les cinq leçons du chiot.</p>"}`
      + `<h2>3. Concours</h2>${choix(3, CONCOURS.map((x, i) => bt('concours', i, pick.cours === 'concours' && pick.niv === i, x.nom.replace('Concours ', '').replace(/^./, y => y.toUpperCase()), e.cours.concours > i ? 'réussi' : `${x.min} points`, !ff || i > e.cours.concours)))}${ff ? '' : '<p class="niv">Il faut quatre ordres acquis et un troupeau mis au parc.</p>'}`;
    if (pick.cours === 'ferme' || pick.cours === 'concours') h += `<h2>Le troupeau</h2>${especes()}`; else h += `<p>${DRILLS[pick.cours].but}</p>`;
  } else if (pick.mode === 'estive') {
    const D = cur(), l = actuelle().estive, rec = (save.estive || {})[l], T0 = ESTIVE.lots[l]; pick.lot = l;
    h += `<p>${MONTAGNE.but}</p><h2>Qui t'accompagne ?</h2>${choix(4, save.eleves.map(x => bt('ec', 'e' + x.uid, x === D, esc(x.nom), BREEDS[x.id].nom)).concat(Object.entries(BREEDS).map(([k, b]) => bt('ec', 'b' + k, D === save.dogs[k], b.chien, b.nom))))}${ordres(D)}${nbAcquis(D) < 2 && D.age ? '<p class="niv">Il connaît encore peu d’ordres : la montagne sera longue. Rien ne t’empêche d’essayer.</p>' : ''}<div>${traits(derive(D))}</div>`
      + `<h2>Le troupeau</h2>${choix(3, Object.entries(ESTIVE.lots).map(([k, x]) => bt('lot', k, k === l, x.nom)))}<p>${T0.mot}${rec ? ` Ton meilleur retour : ${rec.n} sur ${T0.n}, en ${rec.t / 60 | 0} min ${String(rec.t % 60).padStart(2, '0')}.` : ''}</p>`;
  } else {
    const D = dogOf(pick.dog), done = save.done[pick.species] || 0;
    h += `<h2>Ton chien</h2>${choix(4, Object.entries(BREEDS).map(([k, b]) => bt('dog', k, k === pick.dog, b.chien, b.nom)))}<p>${BREEDS[pick.dog].mot}</p><div>${traits(BREEDS[pick.dog])}</div>${ordres(D)}<h2>Le troupeau</h2>${especes()}<h2>L'exercice</h2>${choix(3, STAGES.map((s, i) => bt('st', i, !pick.gym && i === pick.stage, s.nom, i < done ? 'réussi' : '')).concat(bt('gym', 1, pick.gym, 'Rester concentré', 'à répéter')))}<p>${pick.gym ? DRILLS.attention.but : STAGES[pick.stage].mot}</p>`;
  }
  $('#corps').innerHTML = h; $('#go').textContent = creation() ? 'Adopter ce chiot' : pick.mode === 'estive' ? 'Monter à l’estive' : 'Partir au pré'; $('#carnetm').hidden = creation(); if (!creation()) $('#carnetm').classList.toggle('neuf', cur().pts + save.master.pts > 0);
}
$('#menu').addEventListener('input', e => { if (e.target.id === 'nomchien') { brouillon().nom = e.target.value; store(); } });
$('#menu').addEventListener('click', e => {
  const b = e.target.closest('#corps button'); if (!b) return; Son.start(); Son.play('clic'); if (b.dataset.fiche) return fiche(b.dataset.fiche); const [k, v] = Object.entries(b.dataset)[0], avant = [idRace(), actuelle().species, creation() ? 1 : 0].join();
  if (k === 'mode') { pick.mode = v; pick.neuf = false; } if (k === 'race') brouillon().dog = v; if (k === 'temper') brouillon().temper = v; if (k === 'annuler') pick.neuf = false; if (k === 'nouveau') { pick.neuf = true; pick.brouillon = null; }
  if (k === 'eleve') { pick.eleve = +v; pick.cours = null; } if (k === 'cours') pick.cours = v; if (k === 'ferme') { pick.cours = 'ferme'; pick.stage = +v; } if (k === 'concours') { pick.cours = 'concours'; pick.niv = +v; }
  if (k === 'dog') pick.dog = v; if (k === 'sp') { pick.species = v; if (pick.mode === 'eleve' && eleve()) pick.stage = Math.min(pick.stage, eleve().cours.ferme[v] || 0, 2); } if (k === 'st') { pick.stage = +v; pick.gym = false; } if (k === 'gym') pick.gym = true; if (k === 'ec') pick.ec = v; if (k === 'lot') pick.lot = v;
  const y = $('#menu').scrollTop; menu(); $('#menu').scrollTop = y; const f = $(`#corps [data-${k}="${v}"]`); if (f) f.focus({ preventScroll: true }); if ([idRace(), actuelle().species, creation() ? 1 : 0].join() !== avant || k === 'eleve') setup(true); store();
});
function go(s) { state = s; document.body.dataset.etat = s; }
function toMenu() { $('#fin').hidden = $('#carnet').hidden = $('#brief').hidden = true; go('menu'); menu(); setup(true); document.body.classList.remove('cine'); $('#tunnel').style.opacity = 0; }
function play(a) { act = a && a.species ? a : actuelle(); Son.start(); paysage(); if (act.estive && worldOf !== 'estive' && !stock.estive) { $('#fin').hidden = $('#brief').hidden = true; $('#attente').hidden = false; const A = act; setTimeout(() => { act = A; partir(); $('#attente').hidden = true; }, 60); } else partir(); }
function partir() { $('#fin').hidden = $('#carnet').hidden = $('#brief').hidden = true; setup(false); go('jeu'); mem.dist = 9; mem.pitch = .2; snap = false; hud.t = ''; $('#lecons').textContent = ''; renderDock(); say(titre()); if (tactile && !save.vuSym) { save.vuSym = 1; store(); fiche('symboles'); } document.activeElement && document.activeElement.blur(); last = performance.now(); }
const titre = () => act.estive ? MONTAGNE.nom : act.drill ? act.drill.nom : act.stage === 3 ? CONCOURS[act.concours].nom : STAGES[act.stage].nom;
/* présentation d'un exercice : le but, et ce que ça représente en vrai */
function brief(a) { const f = a.fiche || a.drill; act = a; $('#brief').hidden = false; $('#btitre').textContent = f.nom; $('#bbut').textContent = f.but; $('#breel').textContent = f.reel; $('#bgo').onclick = () => play(a); $('#bnon').onclick = () => { $('#brief').hidden = true; if (state === 'fin') toMenu(); }; $('#bgo').focus({ preventScroll: true }); }
const lancer = () => { const a = actuelle(); a.drill || a.fiche ? brief(a) : play(a); };
$('#go').onclick = () => {
  if (!creation()) return lancer(); const n = brouillon(), uid = Date.now(); save.eleves.push(newPup(n.dog, n.temper, n.nom.trim() || BREEDS[n.dog].chien, uid)); pick.eleve = uid; pick.neuf = false; pick.brouillon = null; pick.cours = 'contact'; store(); Son.start(); Son.play('gagne'); menu(); setup(true); $('#menu').scrollTop = 0;
};
$('#carnetm').onclick = () => openBook();

/* ---------- Fiches imagées ---------- */
let avantFiche = 'menu';
function fiche(id) {
  const F = $('#fcorps'); avantFiche = state; if (state === 'jeu') go('pause'); $('#fiche').hidden = false;
  if (id === 'symboles') { $('#fititre').textContent = 'Tes ordres'; F.innerHTML = '<p>Le manche, à gauche, déplace le berger : pousse-le à fond pour courir. Glisse à droite de l’écran pour tourner la vue. L’anneau autour d’un ordre montre ce que ton chien en sait.</p>' + legende(); $('#fferme').textContent = 'C’est parti'; F.scrollTop = 0; $('#fferme').focus({ preventScroll: true }); return; }
  const race = idRace(), n = brouillon(), D = creation() ? Object.assign(newPup(n.dog, n.temper, '', 0), { age: 24 }) : cur(), B = pick.mode === 'libre' ? BREEDS[race] : derive(D), nom = creation() ? n.nom.trim() || BREEDS[race].chien : nomC();
  $('#fititre').textContent = 'Choisir son chien'; $('#fferme').textContent = 'Fermer';
  F.innerHTML = '<p>Quatre critères décrivent un chien de troupeau. Aucun n’est bon ou mauvais : ils disent surtout à quelles bêtes, et à quel berger, il conviendra.</p>' + CRITERES.map(c => `<section id="cr-${c.id}"><canvas width="640" height="360" role="img" aria-label="${c.nom}"></canvas><div><h3>${c.nom}</h3><p>${c.mot}</p>${bar(esc(nom), B[c.id], '', niveau(B[c.id]))}<p><b>Beaucoup.</b> ${c.fort}</p><p><b>Peu.</b> ${c.peu}</p><p class="enjeu"><b>Dans le jeu.</b> ${typeof c.jeu === 'function' ? c.jeu(D) : c.jeu}</p></div></section>`).join('');
  try { vignettes(race); } catch (e) { F.querySelectorAll('canvas').forEach(c => c.hidden = true); }
  $('#cr-' + id).scrollIntoView(); $('#fferme').focus({ preventScroll: true });
}
$('#fferme').onclick = () => { $('#fiche').hidden = true; if (state === 'pause' && avantFiche === 'jeu') { last = performance.now(); go('jeu'); } };
/* Les images sont de vraies petites scènes du jeu, avec la race choisie. */
function vignettes(race) {
  const S = new T.Scene(), A = world.userData.A, objets = []; S.background = new T.Color(A.bas); S.fog = new T.Fog(A.bas, 16, 60); S.add(new T.HemisphereLight('#fdfbf4', '#b3b794', .7)); const L = new T.DirectionalLight(A.soleil, .37); L.position.set(-9, 16, 9); L.castShadow = true; L.shadow.mapSize.set(1024, 1024); Object.assign(L.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 50 }); L.shadow.bias = -.0006; L.shadow.normalBias = .05; S.add(L);
  const sol = new T.Mesh(new T.CircleGeometry(80, 40), new T.MeshLambertMaterial({ color: A.pre[0] })); sol.rotation.x = -Math.PI / 2; sol.receiveShadow = true; S.add(sol);
  const K = new T.PerspectiveCamera(32, 640 / 360, .1, 200), pose = (a, x, z, r, o) => { Monde.bakeActor(a.root); for (let i = 0; i < 46; i++) { a.root.position.set(x, 0, z); a.update(.045, o); } a.root.rotation.y = r; S.add(a.root); objets.push(a.root); }, chien = (x, z, r, o) => pose(Acteurs.makeDog(race), x, z, r, Object.assign({ v: 0, crouch: 0, lie: 0, sit: 0, wag: 0, drive: 0, jump: 0 }, o)), bete = (e, i, x, z, r, o) => pose(Acteurs.make[e](i), x, z, r, Object.assign({ v: 0, graze: false, stress: .1, face: 0 }, o)), berger = (x, z, r, o) => pose(Acteurs.makeShepherd(), x, z, r, Object.assign({ v: 0, stick: false, cheer: 0 }, o));
  const fleche = (r, a0, a1, cx, cz, c = '#ffffff') => { const n = 9, G = new T.Group(), m = new T.MeshBasicMaterial({ color: c }); for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n, q = new T.Mesh(new T.PlaneGeometry(.5, .16), m); q.rotation.set(-Math.PI / 2, 0, -a - Math.PI / 2); q.position.set(cx + Math.cos(a) * r, .03, cz + Math.sin(a) * r); G.add(q); } const p = new T.Mesh(new T.CircleGeometry(.42, 3), m), s = Math.sign(a1 - a0); p.rotation.set(-Math.PI / 2, 0, -a1 - s * Math.PI / 2); p.position.set(cx + Math.cos(a1) * r, .03, cz + Math.sin(a1) * r); G.add(p); S.add(G); objets.push(G); };
  const scenes = {
    puissance: () => { chien(-2.1, .3, 0, { crouch: .55, drive: .7 }); bete('vache', 0, 1.9, 0, Math.PI, { stress: .7 }); bete('vache', 2, 5.2, -2.6, .3, { v: 1 }); K.position.set(-1.4, 2.5, 9.6); K.lookAt(.5, 1.05, 0); },
    instinct: () => { [[0, 0], [1.5, .5], [-1.3, .7], [.5, 1.7], [-.6, -1.2], [1.2, -1.2]].forEach(([x, z], i) => bete('mouton', i, x, z, 1.3 + i * .25, { stress: .3 })); fleche(4.1, 2.3, 4.6, 0, .2); chien(.7, -4, -.15, { v: 7, drive: .4 }); K.position.set(0, 6.4, 12); K.lookAt(0, .3, -.6); },
    tetu: () => { berger(-2, 0, .1, { cheer: 1 }); chien(1.3, .5, -.45, { sit: 1 }); bete('mouton', 1, 4.6, -3, 2.6, { graze: true }); bete('mouton', 2, 6, -2.2, 3.4, {}); K.position.set(.2, 2.5, 8.8); K.lookAt(.3, 1.2, 0); },
    sensible: () => { berger(-2.3, 0, 0, { stick: true }); chien(1.9, .35, Math.PI - .12, { crouch: 1 }); K.position.set(.1, 2.3, 8.2); K.lookAt(0, 1.1, 0); }
  };
  renderer.setPixelRatio(1); renderer.setSize(640, 360, false);
  for (const k in scenes) { scenes[k](); renderer.shadowMap.needsUpdate = true; renderer.render(S, K); $('#cr-' + k + ' canvas').getContext('2d').drawImage(renderer.domElement, 0, 0, 640, 360); for (const o of objets.splice(0)) { S.remove(o); o.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.skeleton) m.skeleton.dispose(); }); } }
  sol.geometry.dispose(); if (L.shadow.map) L.shadow.map.dispose(); quality(save.q); resize(); draw(0);
}

/* ---------- Carnet : apprentissages et compétences ---------- */
let from = 'menu';
function openBook() { if (state === 'pause' || creation()) return; from = state; go('pause'); $('#carnet').hidden = false; book(); $('#pages').scrollTop = 0; $('#fermer').focus({ preventScroll: true }); }
function closeBook() { $('#carnet').hidden = $('#brief').hidden = true; last = performance.now(); go(from); if (from === 'menu') menu(); else { renderDock(); document.activeElement && document.activeElement.blur(); } }
const jauge = (D, k) => bar(CMDS[k], D.habits[k], D.acquis[k] ? 'ok' : '', D.acquis[k] ? 'Acquis' : `${PALIERS[palier(D, k)]}, ${Math.floor(D.habits[k] * reps(D) + .01)} sur ${reps(D)}`);
function book() {
  const D = cur(), M = save.master, S = sim.stats, c = caractere(D);
  const tree = (who, P, t) => `<section><h3>${t}<small>niveau ${P.level}, ${P.pts} point${P.pts > 1 ? 's' : ''} disponible${P.pts > 1 ? 's' : ''}</small></h3><div class="arbre">${SKILLS.filter(s => s.qui === who).map(s => { const own = P.skills.includes(s.id), ok = P.pts > 0 && P.level >= s.niv; return `<button data-skill="${s.id}" class="${own ? 'acquis' : ''}" ${own || !ok ? 'disabled' : ''}><b>${s.nom}</b><span>${s.mot}</span><small>${own ? 'Acquis' : P.level < s.niv ? 'Dès le niveau ' + s.niv : P.pts ? "Passer l'exercice" : 'Il te faut un point'}</small></button>`; }).join('')}</div></section>`;
  $('#pages').innerHTML = `<section><h3>${esc(nomC())}<small>${BREEDS[D.id].nom}${D.age ? ', ' + ageTxt(D.age) + ', ' + D.seances + ' séance' + (D.seances > 1 ? 's' : '') : ''}</small></h3><p class="car"><b>${c.nom}.</b> ${c.mot}</p><div class="hab">${bar('Assurance de fond', (D.base - 15) / 72)}${bar('Concentration', D.conc)}${bar('Lien', D.lien / 100)}${bar('Envie de mordre', D.croque, 'mal')}${bar('Endurci au bâton', D.dur, 'mal')}</div></section>`
    + `<section><h3>Ses ordres<small>un ordre obéi puis encouragé remplit la jauge ; pleine, il est acquis pour de bon</small></h3><div class="hab">${ORDRES.concat(['derriere', 'pincer'].filter(k => D.skills.includes(k))).map(k => jauge(D, k)).join('')}</div></section>`
    + `<section><h3>Les symboles<small>les ordres, au doigt ou au clavier</small></h3>${legende()}</section>` + tree('chien', D, 'Compétences du chien') + tree('maitre', M, 'Compétences du berger')
    + `<section><h3>Comment il apprend<small>compteurs de cette sortie</small></h3><div class="quad">${[['R+', 'Tu encourages juste après le bon geste : il le refera.'], ['R-', 'Tu relâches le bâton dès qu’il cède : céder devient utile.'], ['P+', 'Le bâton tombe pendant la faute : il la fera moins.'], ['P-', 'Trop chaud, il revient au pied : il perd le troupeau.']].map(([q, t]) => `<div><b>${NOMQ[q]}</b><span>${t}</span><strong>${S[q]}</strong></div>`).join('')}</div><p>Thorndike : un geste suivi d’un effet agréable se renforce, à condition que l’effet vienne vite. Skinner : on peut ajouter ou retirer quelque chose, pour augmenter ou diminuer un comportement. Trop répété, l’encouragement s’use. Et mordre est agréable en soi : chaque morsure non corrigée se renforce toute seule.</p></section>`;
  $('#quitter').hidden = $('#recommencer').hidden = from !== 'jeu'; $('#terminer').hidden = from !== 'jeu' || !sim.estive || sim.over; $('#son').textContent = save.son ? 'Couper le son' : 'Remettre le son'; const f = $('#effacer'); f.textContent = pick.mode === 'eleve' ? 'Me séparer de ce chien' : 'Remettre ces chiens à zéro'; f.dataset.ok = ''; f.hidden = from === 'jeu' || pick.mode === 'estive';
}
$('#pages').addEventListener('click', e => { const b = e.target.closest('[data-skill]'); if (!b) return; const s = SKILLS.find(x => x.id === b.dataset.skill), P = s.qui === 'chien' ? cur() : save.master; if (P.pts < 1 || P.level < s.niv || P.skills.includes(s.id)) return; Son.start(); Son.play('clic'); brief({ drill: DRILLS[s.id], skill: s, species: DRILLS[s.id].espece, stage: 0 }); });
$('#fermer').onclick = closeBook; $('#quitter').onclick = () => { store(); toMenu(); }; $('#recommencer').onclick = () => play(act); $('#terminer').onclick = () => { closeBook(); sim.finEstive(); }; $('#son').onclick = () => { save.son = !save.son; Son.start(); Son.set(save.son); store(); book(); };
$('#effacer').onclick = e => { const b = e.target; if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = pick.mode === 'eleve' ? `Confirmer : ${nomC()} partira pour toujours` : 'Confirmer : effacer leurs progrès'; return; } if (pick.mode === 'eleve') { save.eleves = save.eleves.filter(x => x !== cur()); pick.eleve = save.eleves.length ? save.eleves[0].uid : 0; pick.cours = null; } else { save.dogs = {}; save.done = {}; } store(); toMenu(); };

/* ---------- Bilan de fin ---------- */
function showEnd(e, cause) {
  if (state !== 'jeu') return; const D = cur(), A = act, av = sim.avant, li = [], m = s => `${s / 60 | 0} min ${String((s | 0) % 60).padStart(2, '0')}`; let ok = !cause, plus = '';
  if (D.age) { D.age += .5; D.seances++; }
  if (ok) {
    if (A.skill) { const P = A.skill.qui === 'chien' ? D : save.master; if (!P.skills.includes(A.skill.id) && P.pts > 0) { P.pts--; P.skills.push(A.skill.id); } plus = `<p class="gagne"><b>Compétence acquise : ${A.skill.nom}.</b> ${A.skill.mot}</p><p><b>En vrai.</b> ${A.drill.reel}</p>`; }
    else if (A.drill) { if (D.cours && A.drill.id !== 'attention') D.cours.lecons[A.drill.id] = true; plus = `<p><b>En vrai.</b> ${A.drill.reel}</p>`; }
    else if (A.stage === 3) { const C = CONCOURS[A.concours]; plus = `<p class="note"><strong>${e.note}</strong> sur 100, il en fallait ${C.min}</p>`; if (e.note < C.min) { ok = false; cause = 'note'; } else if (D.cours) D.cours.concours = Math.max(D.cours.concours, A.concours + 1); }
    if (A.estive) { const S = save.estive || (save.estive = {}), r = S[A.estive], t = Math.round(e.time); if (!r || e.rentres > r.n || e.rentres === r.n && t < r.t) S[A.estive] = { n: e.rentres, t }; plus = `<p class="note"><strong>${e.rentres} / ${e.total}</strong> à la bergerie, en ${m(e.time)}</p>` + (e.rentres < e.total ? '<p>Les autres passeront une nuit de plus en montagne. Rien n’est perdu : tu peux remonter les chercher.</p>' : ''); }
    else if (!A.drill && ok) { if (D.cours) D.cours.ferme[A.species] = Math.max(D.cours.ferme[A.species] || 0, Math.min(3, A.stage + 1)); else save.done[A.species] = Math.max(save.done[A.species] || 0, A.stage + 1); }
  }
  store(); go('fin'); $('#fin').hidden = false; document.body.classList.remove('cine'); $('#tunnel').style.opacity = 0;
  $('#ftitre').textContent = ok ? A.estive && e.rentres < e.total ? (e.rentres ? 'Une partie est rentrée' : 'On redescend') : (e.etoiles ? ['C’est rentré', 'Bon travail', 'Du grand art'][e.etoiles - 1] : 'Réussi') : CAUSES[cause][0];
  const et = $('#etoiles'); et.hidden = !(ok && e.etoiles); if (!et.hidden) et.innerHTML = [0, 1, 2].map(i => `<svg viewBox="0 0 24 24" class="${i < e.etoiles ? 'on' : ''}"><path d="M12 2l3 6.600 7.200.800-5.400 4.900 1.500 7.100L12 17.800 5.700 21.400l1.500-7.100L1.800 9.400 9 8.600z"/></svg>`).join('');
  if (A.estive) li.push(['Tout le monde est rentré', e.checks.tous, `${e.rentres} sur ${e.total}`], ['Troupeau au calme', e.checks.calme, `stress moyen ${Math.round(e.stress * 100)} %`], ['Deux morsures au plus', e.checks.dents, String(e.nips)]);
  else if (e.checks) li.push([`Moins de ${m(e.par)}`, e.checks.temps, m(e.time)], ['Troupeau au calme', e.checks.calme, `stress moyen ${Math.round(e.stress * 100)} %`], ['Une morsure au plus', e.checks.dents, String(e.nips)]);
  const B = Ecole.bilan(sim), c0 = av.car, c1 = caractere(D), gains = ORDRES.filter(k => D.habits[k] - av.habits[k] > .01);
  $('#bilan').innerHTML = (ok ? '' : `<p>${CAUSES[cause][1]}</p>`) + plus
    + (li.length ? `<ul>${li.map(([a, o, b]) => `<li class="${o ? 'ok' : ''}"><b>${a}</b><span>${b}</span></li>`).join('')}</ul>` : '')
    + (B.mal.length ? `<h3>À travailler</h3>${B.mal.map(x => `<p class="mal">${x.t}</p>`).join('')}` : '') + (B.bien.length ? `<h3>Ce qui a marché</h3>${B.bien.map(x => `<p class="bien">${x.t}</p>`).join('')}` : '')
    + (gains.length || D.conc - av.conc > .004 ? `<h3>Ce qu'il en retient</h3>${gains.map(k => jauge(D, k)).join('')}${D.conc - av.conc > .004 ? bar('Concentration', D.conc, '', `+${((D.conc - av.conc) * 100).toFixed(1)}`) : ''}` : '')
    + (c0 !== c1.nom ? `<p class="gagne"><b>Son caractère change : ${c1.nom}.</b> ${c1.mot}</p>` : '');
  $('#fin .feuille').scrollTop = 0; const s = $('#suite'), r = $('#refaire'); let t = 'Revenir au menu', f = toMenu;
  if (ok && !A.skill) { if (A.drill && D.cours && A.drill.id !== 'attention') { const n = prochaine(D); pick.cours = n; if (n !== 'ferme') { t = 'Leçon suivante'; f = lancer; } } else if (!A.drill && !A.estive && A.stage < 2) { t = 'Exercice suivant'; f = () => { pick.stage = A.stage + 1; store(); play(); }; } }
  if (ok && A.skill) { t = 'Retour au carnet'; f = () => { toMenu(); openBook(); }; }
  if (!ok) { t = 'Réessayer'; f = () => play(A); r.textContent = 'Revenir au menu'; r.onclick = toMenu; } else { r.textContent = "Refaire l'exercice"; r.onclick = () => play(A); }
  r.hidden = ok && !!A.skill; s.textContent = t; s.onclick = f; $('#fcarnet').hidden = !(ok && !A.skill && D.pts + save.master.pts > 0); s.focus({ preventScroll: true });
}
$('#fcarnet').onclick = () => { toMenu(); openBook(); };

window.Jeu = { scene, renderer, get sim() { return sim; }, frame, save, play, toMenu, go, get cam() { return cam; } };
renderer.debug.checkShaderErrors = false; menu(); setup(true); renderer.compile(scene, cam); go('menu'); $('#charge').remove(); requestAnimationFrame(tick);
})();

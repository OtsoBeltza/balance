/* ecole.js : la pédagogie du jeu. Leçons du chiot, exercices de compétence, bilans.
   Un exercice : place() prépare, on() écoute les événements, tick() mesure. s.dp avance vers cible. */
(function (root) {
'use strict';
const L = root.SimLib || require('./sim.js'), { wrap, clamp } = L, hyp = Math.hypot;
const angle = s => Math.atan2(s.d.z - s.c.z, s.d.x - s.c.x), ecart = s => Math.abs(wrap(angle(s) - s.bal));
const hold = (s, sec, max) => { const d = s.d; if (d.mode === 'stop' && d.obeyed && s.nearD < max) { const k = Math.floor((s.t - d.since) / sec); if (s.k.id !== d.since) { s.k.id = d.since; s.k.n = 0; } if (k > s.k.n) { s.k.n = k; s.dp++; s.emit('pas', {}); } } };

// un mot posé sur le geste compte ; un mot déjà acquis et obéi compte aussi
const pose = (s, t, e) => t === 'capture' ? (s.k.cap = s.t, true) : t === 'obey' &&s.dogP.acquis[e.cmd] && s.k.cap !== s.t;
const DRILLS = {
  /* --- le chiot --- */
  contact: { nom: 'Premier contact', n: 5, cible: 5, duree: 170, unite: 'équilibres',
    but: "Ne donne aucun ordre. Marche autour du troupeau : ton chiot va se placer tout seul à l'opposé de toi. Fais-le revenir en face cinq fois. S'il reste planté, montre-lui brièvement le bâton : il se mettra en route. S'il s'emballe, le même geste le calme.",
    reel: "Un jeune chien doué cherche d'instinct à retenir les bêtes face au maître. Avant de lui apprendre un mot, on se déplace et on le laisse découvrir cette place, sur des brebis calmes et habituées au chien.",
    on(s, t) { if (t === 'midi') { s.dp++; s.emit('pas', {}); } },
    conseil: s => s.d.spon === 'gauche' || s.d.spon === 'droite' ? 'Regarde : il contourne pour se remettre en face de toi.' : "Il est en face de toi. Marche sur le côté, ou montre-lui le bâton pour le faire repartir." },
  mots: { nom: 'Mettre le mot', n: 5, cible: 6, duree: 220, unite: 'mots posés',
    but: "Déplace-toi pour qu'il contourne. Quand il part à gauche tout seul, dis « Gauche ». Pareil à droite. Puis encourage aussitôt. S'il ne bouge pas, montre le bâton d'un côté : il part de l'autre. Trois fois de chaque côté.",
    reel: "On ne donne pas un ordre inconnu en espérant qu'il comprenne. On attend qu'il fasse le geste et on y colle le mot. À force, le mot finit par déclencher le geste.",
    on(s, t, e) { if (pose(s, t, e) && (e.cmd === 'gauche' || e.cmd === 'droite')) { s.k[e.cmd] = (s.k[e.cmd] || 0) + 1; s.dp = Math.min(3, s.k.gauche || 0) + Math.min(3, s.k.droite || 0); s.emit('pas', {}); } },
    conseil: (s, K) => s.d.spon === 'gauche' ? `Il part à gauche : dis « Gauche » (${K.gauche}) maintenant !` : s.d.spon === 'droite' ? `Il part à droite : dis « Droite » (${K.droite}) maintenant !` : s.d.obeyed ? 'Encourage-le tout de suite : le mot prend de la valeur.' : `Marche ${(s.k.gauche || 0) < 3 ? 'vers ta gauche' : 'vers ta droite'} pour qu'il contourne de l'autre côté.` },
  pause: { nom: 'Le premier stop', n: 5, cible: 4, duree: 240, unite: 'arrêts',
    but: "Quand il est en face de toi et qu'il s'arrête, dis « Stop ». S'il ne s'arrête pas, montre le bâton : il cède, tu dis le mot. Il doit tenir deux secondes, quatre fois.",
    reel: "L'arrêt s'obtient d'abord là où il est facile : à l'équilibre, quand les bêtes sont tenues et que le chien se sent maître de la situation. Loin de ce point, il a trop peur de les perdre.",
    tick(s) { hold(s, 2, 30); if (s.k.n > 0) s.k.n = 99; },
    conseil: (s, K) => s.d.spon === 'stop' ? `Il s'arrête de lui-même : dis « Stop » (${K.stop}) !` : s.d.mode === 'stop' ? 'Il tient. Encourage-le, puis repars marcher.' : ecart(s) < .5 ? "Il est en face. Attends qu'il se pose, ou montre le bâton un instant." : 'Laisse-le revenir en face de toi.' },
  avance: { nom: 'Pousser sur ordre', n: 5, cible: 4, duree: 200, unite: 'mots posés',
    but: "Reste immobile. Une fois en face de toi, il avance vers les bêtes de lui-même : dis « Pousse » à ce moment-là, puis encourage. Quand le troupeau arrive à tes pieds, recule pour lui laisser du chemin. Quatre fois.",
    reel: "Avancer droit et calmement demande du courage : le chien entre dans la zone où les bêtes peuvent se retourner. On nomme ses premiers pas quand il les offre, et on recule soi-même pour laisser venir le troupeau.",
    on(s, t, e) { if (pose(s, t, e) && e.cmd === 'marche') { s.dp++; s.emit('pas', {}); } },
    conseil: (s, K) => s.d.spon === 'marche' ? `Il avance tout seul : dis « Pousse » (${K.marche}) !` : s.lib < .4 ? 'Les bêtes sont à tes pieds. Recule tranquillement, elles te suivront.' : s.d.mode === 'marche' ? 'Encourage-le, puis laisse-le reprendre.' : s.d.spon === 'stop' ? "Il s'est arrêté. Attends qu'il reparte." : 'Reste en place : il doit être en face de toi.' },
  retour: { nom: 'Revenir au pied', n: 5, cible: 3, duree: 200, unite: 'retours',
    but: "Éloigne-toi franchement du troupeau. Quand il lâche les bêtes pour te rejoindre, dis « Au pied » et encourage-le à l'arrivée. Retourne au troupeau et recommence, trois fois.",
    reel: "Quitter les bêtes est ce qu'il y a de plus dur pour un chien de troupeau. On ne rappelle pas seulement pour rentrer : on rappelle, on félicite, et on lui rend ses brebis. Revenir n'est alors plus une perte.",
    tick(s) { const d = s.d; if (d.mode === 'rappel' && d.obeyed && s.nearD > 9 && Math.hypot(d.x - s.h.x, d.z - s.h.z) < 2.6 && s.k.id !== d.since) { s.k.id = d.since; s.dp++; s.emit('pas', {}); } },
    conseil: (s, K) => s.d.spon === 'rappel' ? `Il te suit : dis « Au pied » (${K.rappel}) !` : s.d.mode === 'rappel' ? "Il revient. Encourage-le, puis retourne vers les bêtes." : 'Éloigne-toi du troupeau, il finira par te suivre.' },
  attention: { nom: 'Rester concentré', cible: 3, duree: 170, unite: 'tenues', n: 6, salle: true,
    but: "Arrête-le près des bêtes et fais-le tenir trois fois huit secondes, pendant que les distractions arrivent. À refaire souvent : sa concentration grandit à chaque séance.",
    reel: "La concentration se muscle : un peu de durée, un peu de distraction, jamais les deux d'un coup. Des séances courtes, finies sur une réussite, valent mieux qu'une longue où il finit par craquer.",
    tick(s, dt) { hold(s, 8, 18); s.k.d = (s.k.d || 4) - dt; if (s.k.d < 0) { s.k.d = 4 + s.rng() * 2; if (s.d.mode === 'stop') { s.d.arousal += 9; const a = s.near; a.vx += (s.rng() - .5) * 7; a.vz += (s.rng() - .5) * 7; s.emit('distraction', { a }); } } },
    conseil: (s, K) => s.d.mode !== 'stop' ? (s.nearD > 18 ? 'Laisse-le approcher des bêtes, puis arrête-le.' : `« Stop » (${K.stop}).`) : s.d.arousal > 66 ? 'Il monte. Un bref coup de bâton, et relâche.' : `Il tient depuis ${Math.floor(s.t - s.d.since)} s. Une voix posée l'aide à durer.` },

  /* --- compétences du berger --- */
  timing: { nom: 'Récompenser dans la seconde', cible: 6, duree: 130, unite: 'à temps', but: "Donne des ordres et encourage dans la seconde qui suit le départ du chien. Six fois.",
    reel: "Le chien relie la récompense à ce qu'il fait à cet instant. Deux secondes plus tard, tu félicites déjà autre chose. Un bon exercice sans chien : lâcher une balle et dire « bien » pile au rebond.",
    on(s, t, e) { if (t === 'renfort') { if (e.age < 1.15) { s.dp++; s.emit('pas', {}); } else s.emit('rate', { t: `${e.age.toFixed(1)} s, trop tard` }); } }, conseil: s => s.d.obeyed && s.t - s.d.since < 1.2 ? 'Maintenant !' : "Donne un nouvel ordre et tiens-toi prêt." },
  calme: { nom: 'Rester dans le vert', cible: 30, duree: 120, unite: 'secondes', but: "Garde ton chien près des bêtes et sa jauge dans le vert pendant trente secondes. Dehors, le compteur redescend.",
    reel: "Ta voix fait monter ou descendre le chien. Aiguë et rapide, elle l'excite. Basse et lente, elle le pose. Beaucoup de chiens « chauds » ont surtout un maître qui parle trop fort.",
    tick(s, dt) { const a = s.d.arousal; s.dp = Math.max(0, s.dp + (a > 24 && a < 66 && s.nearD < 15 ? dt : -dt * .7)); }, conseil: s => s.nearD > 15 ? "Trop loin des bêtes, ça ne compte pas." : s.d.arousal > 62 ? 'Il monte : arrête-le.' : s.d.arousal < 28 ? 'Il baisse : fais-le bouger.' : 'Dans le vert. Continue.' },
  lecture: { nom: "Trouver l'autre bout", cible: 4, duree: 130, muet: true, unite: 'placements', but: "Ici, pas d'ordre : c'est toi qui bouges. Le chien se place, à toi de te mettre exactement de l'autre côté du troupeau et d'y rester deux secondes.",
    reel: "Chien, troupeau, berger : sur une même ligne, les bêtes viennent vers toi. Quand ça dérape, la première question est « où suis-je ? » avant « que fait le chien ? ».",
    tick(s, dt) { const d = s.d, k = s.k; d.arousal = Math.min(58, Math.max(30, d.arousal)); if (!k.ph) { k.ph = 1; k.goal = 1 + s.rng() * 1.5; s.setMode(s.rng() < .5 ? 'gauche' : 'droite'); } if (k.ph === 1 && (d.turned > k.goal || s.t - d.since > 6)) { s.setMode('stop'); k.ph = 2; k.w = 0; } if (k.ph === 2) { if (d.mode !== 'stop') s.setMode('stop'); k.w = ecart(s) < .3 ? k.w + dt : 0; if (k.w > 2) { s.dp++; k.ph = 0; s.emit('pas', {}); } } },
    conseil: s => s.k.ph === 1 ? 'Le chien change de place…' : ecart(s) < .3 ? 'Tu y es. Ne bouge plus.' : 'Va te placer à l’opposé du chien, le troupeau entre vous.' },
  baton: { nom: 'Presser, relâcher', cible: 5, duree: 150, unite: 'relâchés justes', but: "Il va chauffer plus vite que d'habitude. Quand il passe à l'orange, montre le bâton, et relâche à l'instant où il cède. Cinq fois.",
    reel: "Le bâton prolonge le bras : il ferme un espace, il ne frappe pas. C'est le relâchement qui enseigne. Une pression qui ne s'arrête jamais n'apprend rien, elle use le chien.",
    tick(s, dt) { if (s.nearD < 16 && !s.h.stick && s.d.arousal < 80) s.d.arousal += 5 * dt; }, on(s, t, e) { if (t === 'learn' && e.q === 'R-') { s.dp++; s.emit('pas', {}); } }, conseil: s => s.h.stick ? (s.t - s.yieldT < 1.4 ? 'Il cède : relâche !' : 'Tiens… regarde la jauge descendre.') : s.d.arousal > 70 ? 'Orange : bâton !' : 'Fais-le travailler et surveille la jauge.' },
  sifflet: { nom: 'Obéir de loin', cible: 5, duree: 170, unite: 'ordres lointains', loin: true, but: "Obtiens cinq ordres obéis alors que le chien est à plus de vingt mètres de toi.",
    reel: "Avec la distance, le chien perd ta posture et ton regard. Le sifflet porte loin et garde le même ton quand on s'énerve. On éloigne le travail par paliers, jamais d'un coup.",
    on(s, t, e) { if (t === 'obey') { if (e.dist > 20) { s.dp++; s.emit('pas', {}); } else s.emit('rate', { t: 'Trop près' }); } }, conseil: s => { const q = hyp(s.d.x - s.h.x, s.d.z - s.h.z); return q > 20 ? `Il est à ${q | 0} m : donne tes ordres.` : `Il n'est qu'à ${q | 0} m. Envoie-le, ou recule.`; } },

  /* --- compétences du chien --- */
  equilibre: { nom: 'Arrêté à midi', cible: 4, duree: 170, unite: 'arrêts justes', but: "Tu es à six heures. Envoie-le contourner et arrête-le quand il arrive à midi, juste en face de toi. Quatre fois.",
    reel: "Le berger dit « midi » pour l'endroit d'où le chien ramène les bêtes droit sur lui. Arrêté là encore et encore, le chien finit par y tomber seul.",
    on(s, t, e) { if (t === 'obey' && e.cmd === 'stop') { if (e.tour > .6 && ecart(s) < .5) { s.dp++; s.emit('pas', {}); } else s.emit('rate', { t: e.tour <= .6 ? 'Il doit venir de plus loin' : 'Pas encore midi' }); } }, conseil: s => ['gauche', 'droite'].includes(s.d.mode) ? (ecart(s) < .75 ? 'Prépare-toi… « Stop » !' : 'Laisse-le contourner.') : ecart(s) < .6 ? "Relance-le d'un côté, ou déplace-toi pour qu'il ait du chemin." : 'Envoie-le contourner.' },
  large: { nom: 'Contourner au calme', cible: 5, duree: 170, unite: 'demi-tours', but: "Fais-lui faire cinq demi-tours autour du troupeau, sans qu'il chauffe et sans affoler les bêtes.",
    reel: "Un chien qui coupe trop près pousse avant d'être en place. On lui apprend à s'ouvrir en se mettant entre lui et les bêtes, bâton tendu vers son épaule, et en le félicitant dès qu'il s'écarte.",
    tick(s) { const a = angle(s), p = s.k.a; if (p !== undefined && ['gauche', 'droite'].includes(s.d.mode) && s.d.arousal < 72 && s.c.stress < .4) s.dp += Math.abs(wrap(a - p)) / Math.PI; s.k.a = a; }, conseil: s => s.d.arousal > 70 ? 'Trop chaud, ça ne compte plus. Une pause.' : s.c.stress > .38 ? 'Les bêtes s’affolent : arrête-le un moment.' : ['gauche', 'droite'].includes(s.d.mode) ? 'Bien. Laisse-le tourner.' : 'Envoie-le à gauche ou à droite.' },
  derriere: { nom: "Chercher l'oubliée", cible: 3, duree: 190, libre: true, unite: 'secondes ensemble', but: "Deux brebis sont restées en arrière. Envoie-le « Derrière », fais-les rejoindre le groupe et garde tout le monde ensemble trois secondes.",
    reel: "C'est difficile : le chien doit tourner le dos aux bêtes qu'il tient, pour en chercher d'autres qu'il ne voit pas. On commence avec un second lot bien visible et tout proche.",
    place(s) { s.animals.slice(0, 2).forEach((a, i) => { a.x = 17 + i * 1.5; a.z = -15; a.perdu = true; }); }, tick(s, dt) { s.dp = s.c.r < 8 ? s.dp + dt : Math.max(0, s.dp - dt); }, conseil: (s, K) => s.c.r < 8 ? 'Tout le monde est là. Doucement.' : s.d.mode === 'derriere' ? 'Il part les chercher. Laisse-lui de la place.' : `Envoie-le « Derrière » (${K.derriere}).` },
  regard: { nom: 'Tenir le regard', cible: 2, duree: 200, n: 4, unite: 'face-à-face', but: "Ces brebis ne reculent pas facilement. Fais-le pousser droit sur elles et soutiens-le : il doit gagner deux face-à-face. Trois défaites et on arrête.",
    reel: "La puissance, c'est avancer calmement sans mordre ni reculer. Elle se construit sur des victoires : on choisit des bêtes que le chien peut faire céder, et on avance avec lui.",
    place(s) { s.duelRate = 7; s.flightK = .5; for (const a of s.animals) a.brave = clamp(s.force() + .03, .2, .95); }, on(s, t) { if (t === 'duelWin') { s.dp++; s.emit('pas', {}); } if (t === 'duelLose' && (s.k.l = (s.k.l || 0) + 1) >= 3) s.fail('duel'); }, conseil: s => s.duel ? 'Encourage-le, en rythme !' : s.d.conf < 45 ? "Il doute. Quelques ordres faciles et des félicitations d'abord." : 'Fais-le pousser droit sur elles.' },
  pincer: { nom: 'Pincer sur ordre', espece: 'vache', n: 4, cible: 3, duree: 150, libre: true, unite: 'pincés propres', but: "Demande « Pince » quand il est calme, jamais dans l'orange. Trois pincés propres, aucune morsure volée.",
    reel: "Avec les bovins, un pincé bref au bas du jarret peut débloquer une bête qui refuse. On n'autorise ce geste qu'à un chien qui sait s'arrêter : l'ordre sert surtout à lui apprendre à ne pas le faire tout seul.",
    on(s, t, e) { if (t === 'nip') { if (e.clean && e.chaud < 72) { s.dp++; s.emit('pas', {}); } else if (e.clean) s.emit('rate', { t: 'Il était trop chaud' }); else s.fail('volee'); } }, conseil: (s, K) => s.d.arousal > 68 ? "Trop chaud. Arrête-le d'abord." : `Il est calme : « Pince » (${K.pincer}).` },
  souffle: { nom: 'Vraiment se reposer', cible: 2, duree: 150, unite: 'repos', but: "Arrête-le à moins de quinze mètres des bêtes et fais-le tenir douze secondes, deux fois.",
    reel: "Un chien couché qui fixe et tremble ne se repose pas. Apprendre à relâcher la tension près des bêtes économise plus d'énergie que des heures de course.",
    tick(s) { hold(s, 12, 15); }, conseil: (s, K) => s.d.mode === 'stop' ? `Il tient depuis ${Math.floor(s.t - s.d.since)} s.` : s.nearD > 15 ? 'Approche-le des bêtes.' : `« Stop » (${K.stop}).` }
};
for (const k in DRILLS) { DRILLS[k].id = k; DRILLS[k].espece = DRILLS[k].espece || 'mouton'; DRILLS[k].doux = ['contact', 'mots', 'pause', 'avance', 'retour'].includes(k); }

const PROGRAMME = [
  { id: 'chiot', nom: 'Chiot', mot: "Il ne connaît aucun mot. Tout part de son instinct.", lecons: ['contact', 'mots', 'pause', 'avance', 'retour'] },
  { id: 'ferme', nom: 'À la ferme', mot: 'Le vrai travail, avec les bêtes de ton choix.' },
  { id: 'concours', nom: 'Concours', mot: 'Le parcours complet, noté sur 100 : local, régional, national.' }
];
const CONCOURS = [{ nom: 'Concours local', min: 55 }, { nom: 'Concours régional', min: 68 }, { nom: 'Concours national', min: 80 }];

/* ---------- Bilan ---------- */
const CAUSES = {
  morsures: ['Trop de morsures', "L'instinct a débordé plusieurs fois et les bêtes ont payé."],
  volee: ['Morsure volée', "Il a mordu sans ordre. C'est justement ce que cet exercice doit éteindre."],
  stress: ['Troupeau à bout', "Les bêtes sont restées trop longtemps sous pression. Un troupeau affolé n'apprend plus rien au chien."],
  confiance: ["Il s'est fermé", "Ton chien n'a plus assez d'assurance pour travailler. Aujourd'hui, il vaut mieux arrêter."],
  temps: ['Séance trop longue', "Le temps est écoulé. Mieux vaut finir court que finir fatigué."],
  duel: ['Trop de défaites', "Il a reculé trois fois. Encore une et il apprendrait à fuir."],
  note: ['Pas cette fois', "Le parcours est fini, mais la note ne suffit pas pour passer au niveau suivant."]
};
function bilan(s) {
  const l = s.log, T = Math.max(1, s.time), out = [], add = (p, ok, t) => out.push({ p, ok, t });
  if (l.inconnu >= 3) add(9, false, `Tu as répété ${l.inconnu} fois un mot qu'il ne connaît pas. Attends qu'il fasse le geste, puis pose le mot dessus.`);
  if (l.mordRec) add(10, false, "Tu l'as encouragé pendant ou juste après une charge : il a compris que mordre te plaisait.");
  if (l.nonCorr >= 2) add(8, false, `${l.nonCorr} morsures sont restées sans réponse. Mordre se récompense tout seul : coupe la charge au bâton, avant le contact.`);
  if (l.injuste >= 2) add(8, false, `${l.injuste} coups de bâton sont tombés alors qu'il travaillait bien. Garde-le pour l'orange et le rouge.`);
  if (l.long >= 1) add(7, false, "Le bâton est resté levé trop longtemps. Relâche dès qu'il cède : c'est ce moment-là qui enseigne.");
  if (l.tard > l.bon && l.tard > 2) add(7, false, 'Tes encouragements arrivent souvent trop tard. Vise la seconde qui suit son départ.');
  if (l.chaud / T > .35) add(6, false, `Il a passé ${Math.round(l.chaud / T * 100)} % du temps trop chaud. Arrête-le dès le début de l'orange, pas au rouge.`);
  if (l.vide > 15) add(6, false, 'Il a travaillé longtemps sans attention disponible. Coupe avec un « Au pied » avant qu’il décroche.');
  if (l.duelL > l.duelW) add(6, false, 'Il a perdu plus de face-à-face que gagné. Encourage dès que la bête se retourne, sans attendre.');
  if (s.lost && !l.bon) add(5, false, "Il n'a reçu aucun encouragement au bon moment. Sans conséquence agréable, un ordre obéi ne se renforce pas.");
  if (l.bon >= 5) add(4, true, `${l.bon} encouragements au bon moment : voilà ce qui construit les ordres.`);
  if (l.coupe) add(4, true, `Tu as coupé ${l.coupe} charge${l.coupe > 1 ? 's' : ''} avant la morsure.`);
  if (l.ramene) add(4, true, `${l.ramene} récalcitrante${l.ramene > 1 ? 's' : ''} ramenée${l.ramene > 1 ? 's' : ''} dans le troupeau.`);
  if (l.rel) add(3, true, `Bâton relâché au bon moment ${l.rel} fois.`);
  if (l.capt) add(4, true, `${l.capt} mot${l.capt > 1 ? 's' : ''} posé${l.capt > 1 ? 's' : ''} pile sur le geste.`);
  if (l.duelW) add(3, true, `${l.duelW} face-à-face gagné${l.duelW > 1 ? 's' : ''}.`);
  if (!s.nips && T > 20 && !out.some(o => o.ok)) add(2, true, 'Aucune morsure.');
  const by = k => out.filter(o => o.ok === k).sort((a, b) => b.p - a.p);
  return { bien: by(true).slice(0, 2), mal: by(false).slice(0, 2) };
}
root.Ecole = { DRILLS, PROGRAMME, CONCOURS, CAUSES, bilan };
if (typeof module !== 'undefined') module.exports = root.Ecole;
})(typeof window !== 'undefined' ? window : globalThis);

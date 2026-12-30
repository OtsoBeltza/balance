/* monde.js : la peinture (deux tons doux et trait brun) et le décor : collines, chemin, murets, arbres, bergerie. */
(function () {
'use strict';
const T = THREE, TAU = Math.PI * 2;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const cc = {}, col = c => cc[c] || (cc[c] = new T.Color(c)), mix = (a, b, t) => new T.Color(a).lerp(col(b), t);

// Une ambiance par espèce, dans la même palette d'album illustré.
const AMBIANCE = {
  mouton: { haut: '#b5dbe8', bas: '#e6f2ec', brume: '#d3e6dc', soleil: '#fff3d2', dir: [-22, 40, 16], pre: ['#a6c66a', '#b9d47c', '#8fb65c'], colline: ['#9fc56e', '#b7d383'], feuille: ['#6f9f4d', '#7dab55', '#649549'], loin: ['#8fb795', '#93b6c4'] },
  canard: { haut: '#a9d8ea', bas: '#eef6f2', brume: '#d5e9e6', soleil: '#fff7e2', dir: [22, 42, 14], pre: ['#9cc56f', '#b3d484', '#84b364'], colline: ['#97c375', '#b1d28c'], feuille: ['#669c55', '#79aa5e', '#5b9150'], loin: ['#8ab79c', '#94bccb'] },
  vache: { haut: '#b9d9e2', bas: '#f6efd6', brume: '#e3e8cf', soleil: '#ffedbd', dir: [-28, 36, 18], pre: ['#b0c566', '#c3d37a', '#98b558'], colline: ['#abc468', '#c2d27f'], feuille: ['#7b9f48', '#8dab50', '#6b9447'], loin: ['#9db78a', '#9db4b8'] },
  estive: { haut: '#9fcfe6', bas: '#eaf3f0', brume: '#cfe1e4', soleil: '#fff4d8', dir: [-26, 40, 20], pre: ['#a9c46e', '#bfd487', '#8fb161'], colline: ['#a3bd74', '#c4c9a0'], feuille: ['#4f8055', '#5b8c5a', '#46754f'], loin: ['#8fa9a6', '#a3b8c8'] }
};

const vn = (x, z) => Math.sin(x * .11 + 1.3) * Math.cos(z * .13) + .5 * Math.sin(x * .27 + z * .19) + .25 * Math.cos(z * .41 - x * .23);
const E = SimLib.ESTIVE, lisse = T.MathUtils.smoothstep; let relief = 'pre';
/* La montagne : une longue combe qui monte vers le nord, des versants raides, un replat pour la bergerie et un lac. */
function pente(x, z) {
  const u = 24 - z, monte = (u + Math.sqrt(u * u + 300)) * .5 * .085, plat = lisse(Math.hypot(x - E.parc.x, z - E.parc.z + 4), 20, 48);
  let y = monte + plat * (1.5 * Math.sin(x * .068 + 1) * Math.cos(z * .057) + .75 * Math.sin(x * .13 + z * .1)) + vn(x, z) * .16;
  const k = lisse(Math.abs(x), 72, 158); y += k * (34 + 12 * Math.sin(z * .038 + x * .01) + 6 * Math.sin(x * .09 + z * .06));
  y += lisse(-z, 166, 262) * (9 + 9 * Math.sin(x * .03 + 1) + 4 * Math.sin(x * .08)); return y - lisse(z, 62, 190) * 20;
}
const LAC = pente(E.lac.x, E.lac.z) - .3;
function H(x, z) {
  if (relief === 'estive') { const y = pente(x, z), d = Math.hypot(x - E.lac.x, z - E.lac.z), r = E.lac.r; return d > r + 13 ? y : LAC - .7 * (1 - lisse(d, r - 2.5, r + .6)) + (y - LAC) * lisse(d, r + .5, r + 13); }
  const r = Math.hypot(x, z), k = T.MathUtils.smoothstep(r, 50, 125);
  return vn(x, z) * .24 * (1 - k) + k * (9 + 7 * Math.sin(x * .035 + 2) * Math.cos(z * .04) + 3.5 * Math.sin(x * .055 - z * .045)) * (z > 60 ? .35 : 1);
}

/* ---------- Peinture ---------- */
// dégradé d'ombre : deux tons, avec un bord fondu comme au pinceau
const RAMP = (() => { const n = 64, d = new Uint8Array(n * 3); for (let i = 0; i < n; i++) { const v = 255 * (.1 + .9 * T.MathUtils.smoothstep(i / n, .4, .72)); d[i * 3] = d[i * 3 + 1] = d[i * 3 + 2] = v; } const t = new T.DataTexture(d, n, 1, T.RGBFormat); t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; })();
const toon = o => new T.MeshToonMaterial(Object.assign({ gradientMap: RAMP }, o));
const PEINT = toon({ vertexColors: true }), NU = toon({ vertexColors: true }); // NU : sans trait (yeux, bouche, détails)
// PEINT dessine la forme et son trait d'un seul coup : les sommets marqués « bord » sont gonflés et assombris
PEINT.onBeforeCompile = sh => {
  sh.vertexShader = 'attribute float bord;varying float vB;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvB=bord;if(bord>.5){mvPosition.xyz+=normalize(transformedNormal)*.0016*clamp(-mvPosition.z,5.,20.);gl_Position=projectionMatrix*mvPosition;vec4 qb=projectionMatrix*vec4(mvPosition.xy,mvPosition.z-.09,1.);gl_Position.z=qb.z/qb.w*gl_Position.w;}');
  sh.fragmentShader = 'varying float vB;\n' + sh.fragmentShader.replace('#include <fog_fragment>', 'if(vB>.5)gl_FragColor=vec4(vColor*.3+vec3(.09,.06,.045),1.);\n#include <fog_fragment>');
};
// ombre douce maison : neuf lectures au lieu d'une trentaine, plus rapide à dessiner et à préparer
{ const C = T.ShaderChunk, k = 'shadowmap_pars_fragment', a = 'shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );';
  if (C[k].includes(a)) C[k] = C[k].replace(a, 'vec2 tx=1./shadowMapSize,uw=shadowCoord.xy*shadowMapSize-.5,fw=fract(uw),bw=(floor(uw)+.5)*tx;vec3 wx=vec3(1.-fw.x,1.,fw.x),wy=vec3(1.-fw.y,1.,fw.y);\n#define LIT(i,j) texture2DCompare(shadowMap,bw+vec2(i,j)*tx,shadowCoord.z)\nshadow=(wy.x*(wx.x*LIT(-1.,-1.)+LIT(0.,-1.)+wx.z*LIT(1.,-1.))+wx.x*LIT(-1.,0.)+LIT(0.,0.)+wx.z*LIT(1.,0.)+wy.z*(wx.x*LIT(-1.,1.)+LIT(0.,1.)+wx.z*LIT(1.,1.)))*.25;'); }
const PEINT_OS = toon({ vertexColors: true, skinning: true }); PEINT_OS.onBeforeCompile = PEINT.onBeforeCompile; // la même peinture, pour les corps articulés
const AVEC_TRAIT = new Set();
// les ombres se dessinent sans les traits : deux fois moins de triangles
function ombresLegeres(renderer) { const M = renderer.shadowMap, r = M.render; M.render = (...a) => { if (!M.autoUpdate && !M.needsUpdate) return; for (const g of AVEC_TRAIT) g.drawRange.count = g.userData.plein; r.apply(M, a); for (const g of AVEC_TRAIT) g.drawRange.count = Infinity; }; }
const cache = {};
const mat = (c, nu) => cache[c + !!nu] || (cache[c + !!nu] = Object.assign(toon({ color: c }), { userData: { uni: true, nu: !!nu } }));
// le trait : la même forme, un peu gonflée, vue de dos, dans la teinte assombrie de l'objet
const TRAIT = new T.ShaderMaterial({ side: T.BackSide, vertexColors: true, uniforms: { brume: { value: new T.Color() }, e: { value: .0016 } },
  vertexShader: 'attribute vec3 lisse;uniform float e;varying vec3 vC;varying float vF;void main(){mat4 m=modelViewMatrix;\n#ifdef USE_INSTANCING\nm=m*instanceMatrix;\n#endif\nvec4 p=m*vec4(position,1.);vec3 n=normalize(mat3(m)*lisse);p.xyz+=n*e*clamp(-p.z,5.,20.);vF=smoothstep(55.,210.,-p.z);vC=color;gl_Position=projectionMatrix*p;vec4 q=projectionMatrix*vec4(p.xy,p.z-.09,1.);gl_Position.z=q.z/q.w*gl_Position.w;}',
  fragmentShader: 'varying vec3 vC;varying float vF;uniform vec3 brume;void main(){gl_FragColor=vec4(mix(vC*.3+vec3(.09,.06,.045),brume,vF),1.);}' });

const TRAIT_I = TRAIT.clone(); TRAIT_I.uniforms = TRAIT.uniforms; // à part : une matière partagée entre objets simples et répétés serait revérifiée à chaque dessin
function mesh(g, m, x = 0, y = 0, z = 0, cast = true) { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; return o; }
function rock(r, m) { const g = new T.IcosahedronGeometry(r, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + .13 * Math.sin(p.getX(i) / r * 2.6 + p.getY(i) / r * 3 + p.getZ(i) / r * 2); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * .75, p.getZ(i) * k); } return mesh(g, m); }

/* Volume continu : des sections ovales le long d'une ligne. pts : [x, y, demi-largeur z, demi-épaisseur, z]. couleur(x, y, z, haut, t) */
function tube(pts, couleur, n = 24, m = 18) {
  const L = pts.length - 1, P = [], K = [], I = [], f = typeof couleur === 'function' ? couleur : () => couleur;
  const at = t => { const q = Math.min(Math.max(t, 0), 1) * L, i = Math.min(q | 0, L - 1), u = q - i, a = pts[Math.max(i - 1, 0)], b = pts[i], c = pts[i + 1], d = pts[Math.min(i + 2, L)]; return [0, 1, 2, 3, 4].map(k => { const A = a[k] || 0, B = b[k] || 0, C = c[k] || 0, D = d[k] || 0; return B + .5 * u * (C - A + u * (2 * A - 5 * B + 4 * C - D + u * (3 * (B - C) + D - A))); }); };
  const push = (x, y, z, s, t) => { P.push(x, y, z); const c = col(f(x, y, z, s, t)); K.push(c.r, c.g, c.b); };
  for (let i = 0; i <= n; i++) { const t = i / n, c = at(t), a = at(t - .01), b = at(t + .01); let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; const ra = Math.max(c[2], .003), rb = Math.max(c[3], .003);
    for (let j = 0; j < m; j++) { const w = j / m * TAU, s = Math.sin(w); push(c[0] - ty * rb * s, c[1] + tx * rb * s, c[4] + ra * Math.cos(w), s, t); }
    if (i < n) for (let j = 0; j < m; j++) { const A = i * m + j, C = i * m + (j + 1) % m; I.push(A, A + m, C, A + m, C + m, C); } }
  const a = at(0), b = at(1), o = (n + 1) * m; push(a[0], a[1], a[4], 0, 0); push(b[0], b[1], b[4], 0, 1);
  for (let j = 0; j < m; j++) { const k = (j + 1) % m; I.push(o, j, k, o + 1, n * m + k, n * m + j); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeVertexNormals(); return mesh(g, PEINT);
}

/* Fusionne les pièces : une seule matière peinte par sommet, donc très peu d'appels de dessin.
   deep = true : tout le sous-arbre (décor fixe). Sinon, seulement les enfants directs (membres animés). */
function lisser(q) { // normales moyennes aux arêtes vives, pour un trait sans trous
  const p = q.attributes.position, n = q.attributes.normal, by = {}, out = new Float32Array(p.count * 3), key = i => p.getX(i).toFixed(3) + p.getY(i).toFixed(3) + p.getZ(i).toFixed(3);
  for (let i = 0; i < p.count; i++) { const k = key(i), v = by[k] || (by[k] = [0, 0, 0]); v[0] += n.getX(i); v[1] += n.getY(i); v[2] += n.getZ(i); }
  for (let i = 0; i < p.count; i++) { const v = by[key(i)], l = Math.hypot(...v) || 1; out.set([v[0] / l, v[1] / l, v[2] / l], i * 3); } return out;
}
function bake(g, deep) {
  g.updateMatrixWorld(true); const inv = new T.Matrix4().copy(g.matrixWorld).invert(), by = new Map(), dead = [];
  const add = m => { if (!m.isMesh || m.isInstancedMesh || m.children.length) return; const u = m.material.userData, k = m.material === PEINT || m.material === NU || u.uni ? 'peint' : m.material.uuid; if (!by.has(k)) by.set(k, []); by.get(k).push(m); };
  if (deep) g.traverse(add); else g.children.forEach(add);
  for (const [cle, L] of by) { const P = [], N = [], S = [], U = [], K = [], I = [], IT = []; let cast = false;
    for (const m of L) { const q = m.geometry.clone(); if (deep) q.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, m.matrixWorld)); else { m.updateMatrix(); q.applyMatrix4(m.matrix); }
      const o = P.length / 3, a = q.attributes, nb = a.position.count, c = m.material.userData.teinte || m.material.color; for (const v of a.position.array) P.push(v); for (const v of a.normal.array) N.push(v); for (const v of /Box|Cylinder|Cone|Extrude/.test(m.geometry.type) ? lisser(q) : a.normal.array) S.push(v);
      if (a.uv) for (const v of a.uv.array) U.push(v); else for (let i = 0; i < nb; i++) U.push(0, 0); if (a.color) for (const v of a.color.array) K.push(v); else for (let i = 0; i < nb; i++) K.push(c.r, c.g, c.b);
      const J = q.index ? q.index.array : Array.from({ length: nb }, (_, i) => i), trait = m.material !== NU && !m.material.userData.nu; for (const v of J) { I.push(v + o); if (trait) IT.push(v + o); } cast = cast || m.castShadow; dead.push(m); }
    const nb = P.length / 3, B = new Array(nb).fill(0), nI = I.length; if (cle === 'peint') { const dup = (A, X) => { for (let i = 0, n = nb * 3; i < n; i++) A.push(X[i]); }; dup(P, P); dup(N, S); dup(S, S); dup(K, K); for (let i = 0; i < nb; i++) { U.push(0, 0); B.push(1); } for (let i = 0; i < IT.length; i += 3) I.push(IT[i] + nb, IT[i + 2] + nb, IT[i + 1] + nb); }
    const G = new T.BufferGeometry(), at = (n, v, k) => G.setAttribute(n, new T.Float32BufferAttribute(v, k)); at('position', P, 3); at('normal', N, 3); at('lisse', S, 3); at('uv', U, 2); at('color', K, 3); at('bord', B, 1); G.setIndex(I); if (cle === 'peint') { G.userData.plein = nI; AVEC_TRAIT.add(G); G.addEventListener('dispose', () => AVEC_TRAIT.delete(G)); }
    const o = new T.Mesh(G, cle === 'peint' ? PEINT : L[0].material); o.castShadow = cast; o.receiveShadow = true; g.add(o); if (cle !== 'peint' && !L[0].material.userData.flou) { const t = new T.Mesh(G, TRAIT); g.add(t); } }
  for (const m of dead) m.parent.remove(m); return g;
}
const bakeActor = r => { const gs = []; r.traverse(o => { if (!o.isMesh && o.children.length) gs.push(o); }); gs.forEach(o => bake(o, false)); return souder(r); };
// un personnage entier = une seule forme articulée : chaque groupe animé sert d'os, un seul ordre de dessin
function souder(r) {
  const L = []; r.traverse(o => { if (o.isMesh && o.material === PEINT) L.push(o); }); if (!L.length) return r;
  const os = [...new Set(L.map(m => m.parent))], A = { position: [3, []], normal: [3, []], color: [3, []], bord: [1, []], skinIndex: [4, []], skinWeight: [4, []] }, plein = [], trait = []; let o = 0;
  for (const m of L) { const g = m.geometry, n = g.attributes.position.count, k = os.indexOf(m.parent), J = g.index.array, p = g.userData.plein;
    for (const c of ['position', 'normal', 'color', 'bord']) for (const v of g.attributes[c].array) A[c][1].push(v);
    for (let i = 0; i < n; i++) { A.skinIndex[1].push(k, 0, 0, 0); A.skinWeight[1].push(1, 0, 0, 0); } for (let i = 0; i < J.length; i++) (i < p ? plein : trait).push(J[i] + o); o += n; m.parent.remove(m); g.dispose(); }
  const G = new T.BufferGeometry(); for (const c in A) G.setAttribute(c, c === 'skinIndex' ? new T.Uint16BufferAttribute(A[c][1], 4) : new T.Float32BufferAttribute(A[c][1], A[c][0]));
  G.setIndex(plein.concat(trait)); G.boundingSphere = new T.Sphere(new T.Vector3(0, .9, 0), 3); G.userData.plein = plein.length; AVEC_TRAIT.add(G); G.addEventListener('dispose', () => AVEC_TRAIT.delete(G));
  const S = new T.SkinnedMesh(G, PEINT_OS); S.castShadow = S.receiveShadow = true; S.bind(new T.Skeleton(os, os.map(() => new T.Matrix4())), new T.Matrix4()); r.add(S); return r;
}

/* ---------- Textures peintes ---------- */
const toile = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.anisotropy = 4; return t; };
const css = c => '#' + c.getHexString();
let feuillage, pierres, tuiles, terreT;
function textures() {
  if (feuillage) return;
  feuillage = toile(256, 256, (x, w) => { x.fillStyle = '#f2f2f2'; x.fillRect(0, 0, w, w); for (let i = 0; i < 520; i++) { x.fillStyle = ['rgba(255,255,235,.55)', 'rgba(205,215,190,.6)', 'rgba(226,232,208,.6)'][i % 3]; const px = rnd() * w, py = rnd() * w, a = rnd() * 6; for (const o of [-w, 0, w]) { x.beginPath(); x.ellipse(px + o, py, 9, 5, a, 0, 7); x.fill(); } } }); feuillage.wrapS = feuillage.wrapT = T.RepeatWrapping; feuillage.repeat.set(2, 1.4);
  pierres = toile(512, 256, (x, w, h) => { x.fillStyle = '#7d776c'; x.fillRect(0, 0, w, h); const n = 7, rh = h / n; for (let r = 0; r < n; r++) { let px = -rnd() * 40; while (px < w) { const l = 34 + rnd() * 48; x.fillStyle = ['#d3cbb9', '#c2baa8', '#dcd5c4', '#b8b0a1'][rnd() * 4 | 0]; x.strokeStyle = '#6a6257'; x.lineWidth = 2.5; const X = px + 2, Y = r * rh + 2, W = l - 4, hh = rh - 4, q = 8; x.beginPath(); x.moveTo(X + q, Y); x.arcTo(X + W, Y, X + W, Y + hh, q); x.arcTo(X + W, Y + hh, X, Y + hh, q); x.arcTo(X, Y + hh, X, Y, q); x.arcTo(X, Y, X + W, Y, q); x.fill(); x.stroke(); px += l; } } });
  tuiles = toile(512, 256, (x, w, h) => { x.fillStyle = '#d07a4a'; x.fillRect(0, 0, w, h); const n = 8, rh = h / n; for (let r = 0; r < n; r++) for (let i = -1; i < 17; i++) { const X = i * 32 + (r % 2) * 16, Y = r * rh; x.fillStyle = ['#d98452', '#cf7646', '#e08f5d', '#c86d40'][rnd() * 4 | 0]; x.strokeStyle = '#8f4a2c'; x.lineWidth = 2; x.beginPath(); x.moveTo(X, Y); x.lineTo(X, Y + rh * .7); x.quadraticCurveTo(X + 16, Y + rh * 1.25, X + 32, Y + rh * .7); x.lineTo(X + 32, Y); x.fill(); x.stroke(); } });
  terreT = toile(256, 256, (x, w) => { for (let i = 0; i < 150; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * 82, g = x.createRadialGradient(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 0, 128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 36); g.addColorStop(0, i % 3 ? 'rgba(222,200,150,.16)' : 'rgba(205,180,128,.14)'); g.addColorStop(1, 'rgba(222,200,150,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); } });
}
const CHEMIN = [[6, -14], [9, -28], [8, -47], [4, -58], [-6, -68], [-10, -79], [2, -88], [8, -98], [-2, -112]];
function solPeint(A, monte) { // le pré vu de dessus : touches de verts, chemin de terre, brins
  return toile(2048, 2048, (x, w) => {
    const S = w / 240, X = v => (v + 120) * S; x.fillStyle = A.pre[0]; x.fillRect(0, 0, w, w);
    for (let i = 0; i < 620; i++) { const px = rnd() * w, py = rnd() * w, r = 40 + rnd() * 120, c = col(A.pre[1 + (rnd() * 2 | 0)]), g = x.createRadialGradient(0, 0, 0, 0, 0, r), k = `${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0}`; g.addColorStop(0, `rgba(${k},.34)`); g.addColorStop(1, `rgba(${k},0)`); x.save(); x.translate(px, py); x.rotate(rnd() * .6 - .3); x.scale(1.7, .7); x.fillStyle = g; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); x.restore(); }
    x.lineCap = x.lineJoin = 'round'; const trace = (l, c, b) => { x.filter = b ? `blur(${b}px)` : 'none'; x.strokeStyle = c; x.lineWidth = l * S; x.beginPath(); CHEMIN.forEach(([a, z], i) => { if (!i) return x.moveTo(X(a), X(z)); const n = CHEMIN[i + 1] || [a, z]; x.quadraticCurveTo(X(a), X(z), X((a + n[0]) / 2), X((z + n[1]) / 2)); }); x.stroke(); x.filter = 'none'; };
    if (!monte) { trace(4.4, 'rgba(150,170,92,.55)', 7); trace(3, '#dcc692', 5); trace(1.7, '#e9d7a8', 6); }
    for (let i = 0; i < 9000; i++) { const px = rnd() * w, py = rnd() * w; x.strokeStyle = i % 2 ? 'rgba(112,152,66,.26)' : 'rgba(214,230,150,.24)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(px, py); x.lineTo(px + rnd() * 4 - 2, py - 4 - rnd() * 5); x.stroke(); }
    if (monte) return; const b = 26; x.fillStyle = A.pre[0]; for (const r of [[0, 0, w, b], [0, w - b, w, b], [0, 0, b, w], [w - b, 0, b, w]]) x.fillRect(...r); });
}

/* ---------- Bois ---------- */
const BOIS = ['#a9774a', '#b88555', '#9b6b41'], CLAIR = '#c4925f';
function poteau(x, z, h = 1.5, e = .15, y = H(x, z)) { const g = new T.Group(); g.add(mesh(new T.BoxGeometry(e * 2, h, e * 2), mat(BOIS[Math.abs(x * 7 + z * 3 | 0) % 3]), 0, h / 2 - .15, 0), mesh(new T.CylinderGeometry(e * .7, e * 1.5, .1, 4, 1), mat(CLAIR), 0, h - .1, 0)); g.children[1].rotation.y = Math.PI / 4; g.position.set(x, y, z); g.rotation.y = Math.sin(x * 3 + z) * .12; return g; }
function planche(x0, y0, z0, x1, y1, z1, h = .17, e = .08, c = BOIS[1]) { const l = Math.hypot(x1 - x0, y1 - y0, z1 - z0), m = mesh(new T.BoxGeometry(l + .12, h, e), mat(c), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.rotation.order = 'YZX'; m.rotation.y = -Math.atan2(z1 - z0, x1 - x0); m.rotation.z = Math.atan2(y1 - y0, Math.hypot(x1 - x0, z1 - z0)); return m; }
function barriere(x, z, a, l) { // vantail à cinq barreaux et écharpe
  const g = new T.Group(); for (let i = 0; i < 4; i++) g.add(planche(0, .32 + i * .3, 0, l, .32 + i * .3, 0, .13, .06, BOIS[i % 3])); g.add(planche(.05, .3, .06, l - .05, 1.24, .06, .13, .05, CLAIR)); for (const q of [.05, l]) g.add(mesh(new T.BoxGeometry(.14, 1.25, .11), mat(BOIS[2]), q, .77, 0)); g.position.set(x, H(x, z), z); g.rotation.y = a; return g;
}

function entrer(scene, W) { // rend ce décor actif : relief, brume, fond
  const A = W.userData.A, m = W.userData.lieu === 'estive'; relief = m ? 'estive' : 'pre'; scene.add(W); scene.fog = new T.Fog(A.brume, m ? 90 : 60, m ? 400 : 270); scene.background = col(A.brume); TRAIT.uniforms.brume.value.set(A.brume);
}
// abscisses serrées là où l'on marche, larges au loin
function pas(a, b, fin, bout) { const L = [a]; let s = fin; for (let v = a; v < b;) { v = Math.min(b, v + fin); L.push(v); } for (let v = b; v < bout[1];) { s *= 1.35; v = Math.min(bout[1], v + s); L.push(v); } s = fin; for (let v = a; v > bout[0];) { s *= 1.35; v = Math.max(bout[0], v - s); L.unshift(v); } return L; }
function buildWorld(scene, species) {
  seed = 7; textures(); const mont = species === 'estive', A = AMBIANCE[species], W = new T.Group(), fixe = new T.Group(); W.userData.A = A; W.userData.lieu = species; entrer(scene, W); const voute = mont ? new T.Group() : W; if (mont) { W.add(voute); W.userData.voute = voute; }
  const wind = W.userData.wind = { value: 0 }, dir = new T.Vector3(...A.dir).normalize(), M = new T.Object3D(), c = new T.Color();

  // ciel lavé
  const ciel = new T.Mesh(new T.SphereGeometry(400, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: col(A.haut) }, b: { value: col(A.bas) } },
    vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 v;uniform vec3 a,b;void main(){vec3 n=normalize(v);float w=.03*sin(n.x*5.+n.y*9.)+.02*sin(n.x*13.-n.y*7.);gl_FragColor=vec4(mix(b,a,smoothstep(.02,.42,n.y+w)),1.);}' })); ciel.renderOrder = .8; voute.add(ciel);

  // lumière douce : beaucoup d'ambiance, un soleil haut
  W.add(new T.HemisphereLight('#fdfbf4', '#b3b794', .7));
  const sun = new T.DirectionalLight(A.soleil, .37); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 160 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; sun.shadow.radius = 2.5;
  W.add(sun, sun.target); W.userData.sun = sun; W.userData.sunDir = dir;

  // relief
  const px = mont && pas(-80, 80, 3.4, [-260, 260]), pz = mont && pas(-172, 66, 3.4, [-330, 250]), g = mont ? new T.PlaneGeometry(1, 1, px.length - 1, pz.length - 1) : new T.PlaneGeometry(420, 420, 92, 92); g.rotateX(-Math.PI / 2); const etire = v => { const u = v / 210 * 46, a = Math.abs(u); return Math.sign(u) * (a <= 24 ? a * 2.3 : 55.2 + (a - 24) * 154.8 / 22); }; { const q = g.attributes.position; for (let i = 0; i < q.count; i++) if (mont) q.setXYZ(i, px[i % px.length], 0, pz[i / px.length | 0]); else q.setXYZ(i, etire(q.getX(i)), 0, etire(q.getZ(i))); } const p = g.attributes.position, uv = g.attributes.uv, cs = [], c0 = col(A.colline[0]), c1 = col(A.colline[1]), base = col(A.pre[0]);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), h = H(x, z), k = T.MathUtils.smoothstep(Math.hypot(x, z), 52, 110); p.setY(i, h);
    if (mont) { uv.setXY(i, x / 240, -z / 240); const e = 3, st = Math.hypot(H(x + e, z) - H(x - e, z), H(x, z + e) - H(x, z - e)) / (2 * e), ro = T.MathUtils.clamp((st - .36) * 3 + .35 * Math.sin(x * .21 + z * .13), 0, 1), ha = T.MathUtils.clamp((h - 4) / 40, 0, 1); c.copy(c0).lerp(c1, ha).lerp(col('#b3ada0'), ro * .85); cs.push(T.MathUtils.lerp(1, c.r / base.r, Math.max(ha, ro)), T.MathUtils.lerp(1, c.g / base.g, Math.max(ha, ro)), T.MathUtils.lerp(1, c.b / base.b, Math.max(ha, ro))); continue; }
    uv.setXY(i, (x + 120) / 240, 1 - (z + 120) / 240);
    c.copy(c0).lerp(c1, T.MathUtils.clamp(h / 17, 0, 1)); c.r = 1 + (c.r / base.r - 1) * k; c.g = 1 + (c.g / base.g - 1) * k; c.b = 1 + (c.b / base.b - 1) * k; cs.push(c.r, c.g, c.b); }
  g.setAttribute('color', new T.Float32BufferAttribute(cs, 3)); g.computeVertexNormals();
  const land = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, map: solPeint(A, mont) })); if (mont) land.material.map.wrapS = land.material.map.wrapT = T.MirroredRepeatWrapping; land.receiveShadow = true; land.renderOrder = .5; W.add(land); W.userData.jeter = [land.material.map, land.material];

  // lointain : deux lignes de collines bleutées, ou de vrais sommets enneigés
  if (mont) [[330, 62, 30, .34, A.loin[0], 0], [375, 104, 46, .3, A.loin[1], 1]].forEach(([R, h0, amp, f, teinte, q]) => { const P = [], K = [], I = [], n = 300, tri = v => Math.abs((v % 2 + 2) % 2 - 1), c1 = mix(teinte, A.brume, f), c2 = mix('#ffffff', A.brume, .12); for (let i = 0; i <= n; i++) { const a = i / n * TAU, h = h0 + amp * (1.5 * tri(a * 14 / TAU + q * .4) + .7 * tri(a * 34 / TAU + q) + .22 * tri(a * 94 / TAU) - 1) - 34 * lisse(Math.sin(a), .1, .8), nb = h0 + amp * .35 + 9 * tri(a * 120 / TAU) - 4, m = Math.min(h - .5, nb); for (const [y, k] of [[-60, c1], [m, c1], [m, h > nb ? c2 : c1], [h, h > nb ? c2 : c1]]) { P.push(Math.cos(a) * R, y, Math.sin(a) * R); K.push(k.r, k.g, k.b); } if (i < n) for (const o of [0, 2]) { const k = i * 4 + o; I.push(k, k + 4, k + 1, k + 1, k + 4, k + 5); } } const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setAttribute('color', new T.Float32BufferAttribute(K, 3)); G.setIndex(I); voute.add(new T.Mesh(G, new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide }))); });
  else [[205, 17, 6, .25, A.loin[0]], [250, 34, 11, .3, A.loin[1]]].forEach(([R, h0, amp, f, teinte], q) => { const P = [], I = [], n = 160; for (let i = 0; i <= n; i++) { const a = i / n * TAU, h = h0 + amp * (Math.sin(a * 5 + q * 2) + .6 * Math.sin(a * 11 + q) + .25 * Math.sin(a * 23)); P.push(Math.cos(a) * R, -12, Math.sin(a) * R, Math.cos(a) * R, h, Math.sin(a) * R); if (i < n) { const k = i * 2; I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } } const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setIndex(I); W.add(new T.Mesh(G, new T.MeshBasicMaterial({ color: mix(teinte, A.brume, f), fog: false, side: T.DoubleSide }))); });
  // nuages à peine posés
  const cm = new T.MeshBasicMaterial({ color: mix(A.bas, '#ffffff', .7), fog: false }), clouds = W.userData.clouds = [];
  for (let i = 0; i < 6; i++) { const G = new T.Group(); for (let k = 0; k < 5; k++) { const m = new T.Mesh(new T.SphereGeometry(5 + rnd() * 5, 16, 10), cm); m.position.set((k - 2) * 7 + rnd() * 3, -Math.abs(k - 2), rnd() * 3); m.scale.y = .42; G.add(m); } const a = -Math.PI / 2 + (i / 5 - .5) * 3.6; G.position.set(Math.cos(a) * 230, 84 + rnd() * 34, Math.sin(a) * 230); G.lookAt(0, G.position.y, 0); if (mont) { G.position.multiplyScalar(1.3); G.position.y += 50; } clouds.push(G); voute.add(G); }

  // touffes d'herbe éparses, au vent
  const tuft = new T.BufferGeometry(), v = [], vc = []; for (let k = 0; k < 7; k++) { const a = k / 7 * TAU, s = Math.sin(a), q = Math.cos(a), r = .07, h = .26 + .13 * (k % 3), w = .035, A0 = [q * r - w * s, 0, s * r + w * q], B0 = [q * r + w * s, 0, s * r - w * q], C0 = [q * (r + .15), h, s * (r + .15)]; v.push(...A0, ...B0, ...C0, ...B0, ...A0, ...C0); for (let j = 0; j < 2; j++) vc.push(.86, .88, .8, .86, .88, .8, 1.08, 1.08, 1); }
  tuft.setAttribute('position', new T.Float32BufferAttribute(v, 3)); tuft.setAttribute('color', new T.Float32BufferAttribute(vc, 3)); tuft.setAttribute('normal', new T.Float32BufferAttribute(v.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  const sway = sh => { sh.uniforms.uT = wind; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvec3 ip=vec3(instanceMatrix[3]);float w=sin(uT*1.7+ip.x*.22+ip.z*.17)+.5*sin(uT*3.1+ip.x*.6);transformed.x+=w*.09*position.y*2.;transformed.z+=w*.04*position.y*2.;\n#endif'); };
  const gm = new T.MeshLambertMaterial({ vertexColors: true }); gm.onBeforeCompile = sway;
  const pond = species === 'canard' ? { x: 24, z: -6, r: 8.5 } : null, eau = (x, z, m) => pond && Math.hypot(x - pond.x, z - pond.z) < pond.r + m;
  const semer = (r) => { let x, z; do { x = (rnd() * 2 - 1) * 74; z = 58 - rnd() * 224; } while (Math.hypot(x - E.lac.x, z - E.lac.z) < E.lac.r + 1); return [x + (rnd() - .5) * r, z + (rnd() - .5) * r]; };
  const N = mont ? 5200 : 2600, I = new T.InstancedMesh(tuft, gm, N), hc = [mix(A.pre[2], '#5f8f3c', .35), mix(A.pre[2], '#5f8f3c', .12), mix(A.pre[1], '#dbe89a', .3)];
  for (let i = 0; i < N; i++) { const k = rnd() * 210 | 0, R = 5 + Math.sqrt(k / 210) * 60; let x = Math.cos(k * 2.4) * R + (rnd() - .5) * 5, z = Math.sin(k * 2.4) * R + (rnd() - .5) * 5; if (mont) [x, z] = semer(0); if (eau(x, z, .3)) x -= 20; M.position.set(x, H(x, z) - .02, z); M.rotation.set(0, rnd() * 6, 0); const s = .55 + rnd() * .75; M.scale.set(s, s, s); M.updateMatrix(); I.setMatrixAt(i, M.matrix); I.setColorAt(i, hc[rnd() * 3 | 0]); }
  I.receiveShadow = true; I.frustumCulled = false; W.add(I); W.userData.herbe = I; I.userData.n = N;
  // fleurs en petits bouquets : corolle et cœur
  const pet = new T.BufferGeometry(), pv = []; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, b = a + .42, d = a - .42; pv.push(0, .3, 0, Math.cos(b) * .1, .325, Math.sin(b) * .1, Math.cos(a) * .125, .33, Math.sin(a) * .125, 0, .3, 0, Math.cos(a) * .125, .33, Math.sin(a) * .125, Math.cos(d) * .1, .325, Math.sin(d) * .1); } pet.setAttribute('position', new T.Float32BufferAttribute(pv, 3)); pet.setAttribute('normal', new T.Float32BufferAttribute(pv.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  const coeur = new T.SphereGeometry(.042, 6, 4); coeur.translate(0, .335, 0); const fm = new T.MeshLambertMaterial({ color: '#fff', side: T.DoubleSide }), cmn = new T.MeshLambertMaterial({ color: '#f0b63c' }); fm.onBeforeCompile = cmn.onBeforeCompile = sway;
  let bq = [0, 0]; const FN = mont ? 1300 : 620, F = new T.InstancedMesh(pet, fm, FN), F2 = new T.InstancedMesh(coeur, cmn, FN), fc = ['#ffffff', '#f7cf5a', '#e9a9c4', '#ffffff', '#b9a3d6'].map(col);
  for (let i = 0; i < FN; i++) { const k = i / 13 | 0, R = 8 + k * .95; let x = Math.cos(k * 2.4) * R + (rnd() - .5) * 3.4, z = Math.sin(k * 2.4) * R + (rnd() - .5) * 2.4; if (mont) { if (i % 13 === 0) bq = semer(0); x = bq[0] + (rnd() - .5) * 4; z = bq[1] + (rnd() - .5) * 3; } if (eau(x, z, .4)) x -= 20; M.position.set(x, H(x, z), z); M.rotation.set((rnd() - .2) * .6, rnd() * 6, 0); const s = .62 + rnd() * .5; M.scale.set(s, s, s); M.updateMatrix(); F.setMatrixAt(i, M.matrix); F2.setMatrixAt(i, M.matrix); F.setColorAt(i, fc[(k + (rnd() < .2 ? 1 : 0)) % 5]); } F.frustumCulled = F2.frustumCulled = false; W.add(F, F2);

  // arbres ronds et buissons
  const ecorce = '#94673f', FEU = toon({ vertexColors: true, map: feuillage }); FEU.userData.flou = false;
  const boule = (r, x, y, z, bas, haut, teinte) => { const b = new T.SphereGeometry(r, 10, 7), q = b.attributes.position, K = []; for (let i = 0; i < q.count; i++) { const n = 1 + .05 * Math.sin(q.getX(i) / r * 9 + x * 5) * Math.cos(q.getY(i) / r * 8 + z * 3); q.setXYZ(i, q.getX(i) * n, q.getY(i) * n, q.getZ(i) * n); const t = T.MathUtils.clamp((y + q.getY(i) - bas) / (haut - bas), 0, 1); c.copy(col(teinte)).lerp(col(t < .5 ? '#3f6e3c' : '#b9d272'), Math.abs(t - .5) * .75); K.push(c.r, c.g, c.b); } b.setAttribute('color', new T.Float32BufferAttribute(K, 3)); return mesh(b, FEU, x, y, z); };
  const arbre = (x, z, s) => { const G = new T.Group(), t = A.feuille[rnd() * 3 | 0]; G.add(tube([[0, -.3, .42, .42], [0, .15, .27, .27], [.03, 1, .2, .2], [0, 2, .19, .19], [0, 2.9, .12, .12]], ecorce, 8, 8), tube([[0, 1.45, .09, .09], [.45, 2, .08, .08], [.75, 2.6, .05, .05]], ecorce, 4, 6), tube([[0, 1.6, .08, .08], [-.4, 2.1, .07, .07], [-.7, 2.6, .05, .05]], ecorce, 4, 6));
    for (const [r, a, b, d] of [[1.35, 0, 3.4, 0], [.95, 1, 2.95, .2], [.95, -.95, 3, -.2], [.9, .2, 2.85, .95], [.85, -.2, 3, -.95], [1.05, .45, 4.15, .15], [.95, -.5, 4.1, -.1], [.8, .05, 4.85, 0]]) G.add(boule(r, a, b, d, 1.9, 5.6, t)); G.position.set(x, H(x, z) - .05, z); G.scale.set(s, s * 1.06, s); G.rotation.y = rnd() * 6; fixe.add(G); };
  const buisson = (x, z, s) => { const G = new T.Group(), t = A.feuille[rnd() * 3 | 0]; for (const [r, a, b, d] of [[.8, 0, .5, 0], [.62, .75, .35, .1], [.6, -.72, .32, .15], [.55, .15, .3, .6]]) G.add(boule(r, a, b, d, -.3, 1.35, t)); G.position.set(x, H(x, z) - .1, z); G.scale.setScalar(s); G.rotation.y = rnd() * 6; fixe.add(G); };
  const sapin = (x, z, s) => { const G = new T.Group(), t = A.feuille[rnd() * 3 | 0]; G.add(tube([[0, -.6, .3, .3], [0, .4, .2, .2], [0, 1.4, .14, .14]], '#7d5a3c', 4, 7)); const n = 5; for (let i = 0; i < n; i++) { const r = 1.55 - i * .27, h = 1.75 - i * .12, k = new T.ConeGeometry(r, h, 11, 3), q = k.attributes.position, K = []; for (let j = 0; j < q.count; j++) { const v = q.getY(j) / h + .5, w = 1 + .1 * Math.sin(Math.atan2(q.getZ(j), q.getX(j)) * 5 + i * 2); q.setX(j, q.getX(j) * w); q.setZ(j, q.getZ(j) * w); if (v < .05) q.setY(j, q.getY(j) - .16 * (w - 1) * 10 * r * .5); c.copy(col(t)).lerp(col(v < .4 ? '#335c43' : '#a3c07c'), v < .4 ? .4 : .2 + i * .06); K.push(c.r, c.g, c.b); } k.setAttribute('color', new T.Float32BufferAttribute(K, 3)); k.computeVertexNormals(); const m = mesh(k, PEINT, 0, 1.5 + i * .98, 0); m.rotation.y = i * 1.1; G.add(m); } G.position.set(x, H(x, z) - .1, z); G.scale.set(s, s * 1.12, s); G.rotation.y = rnd() * 6; fixe.add(G); };
  const gris2 = ['#c9c4b8', '#b8b3a6', '#d2cdc0'], bloc = (x, z, r, k = .1) => { const m = rock(r, mat(gris2[Math.abs(x * 3 + z | 0) % 3])); m.position.set(x, H(x, z) + r * k, z); m.rotation.y = x; fixe.add(m); };
  if (mont) {
    for (let i = 0; i < 150; i++) { const s = rnd() < .5 ? -1 : 1, x = s * (76 + rnd() * rnd() * 60), z = 74 - rnd() * 190; sapin(x, z, 1.1 + rnd() * .9); }
    for (const [x, z, n] of [[-60, 8, 5], [62, -14, 5], [-62, -40, 3], [60, -52, 3], [-34, 62, 4], [52, 62, 5], [-8, 72, 4]]) for (let i = 0; i < n; i++) sapin(x + (rnd() - .5) * 11, z + (rnd() - .5) * 10, .95 + rnd() * .7);
    for (const [x, z, r] of E.rocs) { bloc(x, z, r * 1.05, .18); bloc(x + r * .9, z + r * .5, r * .42); bloc(x - r * .7, z + r * .75, r * .3); }
    for (let i = 0; i < 90; i++) { const [x, z] = semer(0); if (Math.hypot(x - E.parc.x, z - E.parc.z) > 26) bloc(x, z, .14 + rnd() * .3); }
    for (let i = 0; i < 46; i++) { const s = rnd() < .5 ? -1 : 1, x = s * (74 + rnd() * 70), z = -40 - rnd() * 170; bloc(x, z, 1.2 + rnd() * 3.4); } for (let i = 0; i < 26; i++) bloc((rnd() - .5) * 150, -172 - rnd() * 60, 1.4 + rnd() * 3.6);
    for (const [x, z, s] of [[-66, -20, 1.3], [66, 22, 1.4], [-50, 46, 1.2], [-16, 58, 1], [34, 60, 1.2]]) buisson(x, z, s);
    // le lac
    { const { x, z, r } = E.lac, disque = (q, y, k) => { const w = new T.Mesh(new T.CircleGeometry(q, 56), new T.MeshBasicMaterial({ color: k })); w.rotation.x = -Math.PI / 2; w.position.set(x, LAC + y, z); W.add(w); }; disque(r + .3, -.12, '#7fb9c9'); disque(r * .84, -.1, '#93c9d6'); disque(r * .5, -.08, '#abd9e0'); let a = 0; while (a < TAU) { const q = .25 + rnd() * rnd() * .8, d = r + .3 + rnd() * .5; bloc(x + Math.cos(a) * d, z + Math.sin(a) * d, q); a += (q + .5) * .16; } }
  } else {
  const libre = (x, z) => CHEMIN.every(([a, b]) => Math.hypot(a - x, b - z) > 7) && Math.hypot(x - 25, z + 56) > 13;
  for (let i = 0; i < 46; i++) { const a = rnd() * TAU, r = 54 + rnd() * 62, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.sin(a) > .8 || !libre(x, z)) continue; arbre(x, z, 1.05 + rnd() * .7); }
  for (let i = 0; i < 40; i++) { const a = rnd() * TAU, r = 60 + rnd() * 60, x = Math.cos(a) * r, z = Math.sin(a) * r; if (libre(x, z)) buisson(x, z, 1.2 + rnd() * 1.6); }
  for (const [x, z, s] of [[-45, -45, 1.7], [-45, 12, 1.2], [45.2, -30, 1.5], [45, 24, 1.3], [-18, -45.4, 1.1], [30, 45, 1.4], [-34, 45.2, 1.3]]) buisson(x, z, s);
  arbre(-24, -20, 1.35); arbre(31, 14, 1.15);
  }

  // muret de pierres sèches, avec sa barrière sur le chemin
  const sg = new T.BoxGeometry(1, 1, 1, 2, 2, 2); { const q = sg.attributes.position, n = sg.attributes.normal; for (let i = 0; i < q.count; i++) { const v = new T.Vector3().fromBufferAttribute(q, i).normalize(); q.setXYZ(i, v.x / 2, v.y / 2, v.z / 2); n.setXYZ(i, v.x, v.y, v.z); } } const sp = sg.attributes.position, sk = new Float32Array(sp.count * 3).fill(.72); for (let i = 0; i < sp.count; i++) { const f = q => Math.sign(q) * Math.pow(Math.abs(q) * 2, .62) * .46; sp.setXYZ(i, f(sp.getX(i)), f(sp.getY(i)), f(sp.getZ(i))); } sg.setAttribute('lisse', sg.attributes.normal); sg.setAttribute('color', new T.Float32BufferAttribute(sk, 3));
  const per = 47, KM = E.mur, D = [], gris = ['#cfc8b8', '#bdb6a7', '#d9d2c2', '#aea799', '#c6c3ba'].map(col); if (mont) for (const [q, a, b] of [[0, -KM.l, KM.x0], [1, KM.x1, KM.l]]) for (let row = 0; row < 3; row++) { let t = a; while (t < b) { const l = (row === 2 ? .95 : .7) + rnd() * .5; D.push([Math.min(t + l / 2, b), KM.z, l, row, 0, q]); t += l * .93; } }
  else for (let q = 0; q < 4; q++) for (let row = 0; row < 3; row++) { let t = -per; while (t < per) { const l = (row === 2 ? .95 : .7) + rnd() * .5, u = t + l / 2, [x, z] = [[u, -per], [per, u], [u, per], [-per, u]][q]; if (!(q === 0 && Math.abs(u - 8) < 2.5)) D.push([x, z, l, row, q % 2, q]); t += l * .93; } }
  // un muret par côté : ceux qui sont hors champ ne sont pas dessinés
  const pierre = toon({ color: '#ffffff' }); for (let q = 0; q < (mont ? 2 : 4); q++) { const E = D.filter(e => e[5] === q), g4 = sg.clone(), S = new T.InstancedMesh(g4, pierre, E.length); g4.boundingSphere = new T.Sphere(mont ? new T.Vector3(q ? 48 : -38, 8, KM.z) : new T.Vector3([0, per, 0, -per][q], 1, [-per, 0, per, 0][q]), per + 2);
    E.forEach(([x, z, l, row, k], i) => { M.position.set(x + (rnd() - .5) * .1, H(x, z) + .2 + row * .4, z + (rnd() - .5) * .1); M.rotation.set((rnd() - .5) * .12, (k ? Math.PI / 2 : 0) + (rnd() - .5) * .14, (rnd() - .5) * .12); M.scale.set(l * 1.04, row === 2 ? .46 : .52, row === 2 ? .92 : .8); M.updateMatrix(); S.setMatrixAt(i, M.matrix); S.setColorAt(i, gris[rnd() * 5 | 0]); });
    const S2 = new T.InstancedMesh(g4, TRAIT_I, E.length); S2.instanceMatrix = S.instanceMatrix; S.receiveShadow = true; W.add(S, S2); }
  if (mont) for (const x of [KM.x0 - .2, KM.x1 + .2]) fixe.add(poteau(x, KM.z, 2.1, .24)); else {
  fixe.add(poteau(5.5, -per, 1.9, .2), poteau(10.5, -per, 1.9, .2), barriere(5.75, -per, 0, 4.5));
  for (const [x, z, r] of [[19, 17, .7], [20.2, 17.6, .42], [-27, 6, .85], [30, -26, 1]]) { const m = rock(r, mat('#c6c0b2')); m.position.set(x, H(x, z) + r * .2, z); fixe.add(m); }
  // clôture en bois qui file dans la colline
  for (let i = 0; i < 9; i++) { const f = k => [16 + k * 3.1, -62 - 5 * Math.sin(k * .32)], [x, z] = f(i), [x1, z1] = f(i + 1); fixe.add(poteau(x, z, 1.5, .13)); if (i < 8) for (const y of [.5, .95]) fixe.add(planche(x, H(x, z) + y, z, x1, H(x1, z1) + y, z1)); }

  }
  // bergerie : pierre et tuiles
  const mur = Object.assign(toon({ map: pierres }), { userData: { teinte: col('#c2baa8') } }), toit = Object.assign(toon({ map: tuiles }), { userData: { teinte: col('#d07a4a') } }), B = new T.Group();
  B.add(mesh(new T.BoxGeometry(11, 3.8, 6.4), mur, 0, 1.9, 0)); const rs = new T.Shape(); rs.moveTo(-3.2, 0); rs.lineTo(0, 2.6); rs.lineTo(3.2, 0); rs.closePath(); const rg = new T.ExtrudeGeometry(rs, { depth: 11, bevelEnabled: false }); rg.rotateY(Math.PI / 2); B.add(mesh(rg, mat('#c9c1b0'), -5.5, 3.8, 0));
  for (const s of [-1, 1]) { const r = mesh(new T.BoxGeometry(12, .26, 4.7), toit, 0, 5, s * 1.86); r.rotation.x = s * .682; B.add(r); } B.add(tube([[-6, 6.55, .2, .16], [6, 6.55, .2, .16]], '#c06a40', 2, 8));
  B.add(mesh(new T.BoxGeometry(2.3, 2.7, .16), mat('#5b4332'), -1.6, 1.35, 3.2), mesh(new T.BoxGeometry(3, .36, .4), mat(BOIS[0]), -1.6, 2.85, 3.25), mesh(new T.BoxGeometry(.3, 2.8, .36), mat(BOIS[2]), -2.85, 1.4, 3.25), mesh(new T.BoxGeometry(.3, 2.8, .36), mat(BOIS[2]), -.35, 1.4, 3.25), mesh(new T.BoxGeometry(1.2, 1.1, .16), mat('#6b523c'), 2.9, 2.2, 3.2), mesh(new T.BoxGeometry(1.6, .22, .36), mat(BOIS[1]), 2.9, 2.85, 3.25));
  const foin = rock(1, mat('#e2c778')); foin.position.set(-1.6, .2, 3.5); foin.scale.set(1, .6, .6); B.add(foin);
  const bat = (o, x, z, a, s) => { o.position.set(x, H(x, z) - .15, z); o.rotation.y = a; o.scale.setScalar(s); fixe.add(o); };
  if (mont) { bat(B.clone(), 33, 42, -Math.PI / 2 - .12, 1.35); bat(B, -47, -150, .5, .72); } else bat(B, 25, -55.5, -.3, 1.3);

  if (pond) { const disque = (r, y, k) => { const w = new T.Mesh(new T.CircleGeometry(r, 48), new T.MeshBasicMaterial({ color: k })); w.rotation.x = -Math.PI / 2; w.position.set(pond.x, y, pond.z); W.add(w); }; disque(pond.r, .56, '#8fc6cf'); disque(pond.r * .86, .575, '#a5d5da'); disque(pond.r * .5, .59, '#b8e0e2'); let a = 0; while (a < TAU) { const r = .34 + rnd() * .34, m = rock(r, mat(['#cfc8b8', '#bdb6a7', '#d9d2c2'][rnd() * 3 | 0])); m.position.set(pond.x + Math.cos(a) * pond.r, .5, pond.z + Math.sin(a) * pond.r); fixe.add(m); a += r * .24; } W.userData.pond = pond; }
  // décor fixe découpé en secteurs : le lointain ne porte pas d'ombre et sort du dessin quand on ne le voit pas
  const sect = {}; for (const o of [...fixe.children]) { const { x, z } = o.position, loin = mont ? Math.abs(x) > 74 || z < -170 : Math.hypot(x, z) > 52, k = mont ? (loin ? 'l' : 'p') + Math.floor(x / 55) + '_' + Math.floor(z / 60) : loin ? 'l' + Math.floor((Math.atan2(z, x) + Math.PI) / TAU * 5.999) : 'p'; (sect[k] = sect[k] || new T.Group()).add(o); }
  for (const k in sect) { W.add(sect[k]); bake(sect[k], true); if (k[0] !== 'p') sect[k].children.forEach(m => m.castShadow = false); }
  for (const o of W.children) if (!o.isLight && o !== sun.target && o !== voute && !clouds.includes(o)) o.traverse(m => { m.updateMatrix(); m.matrixAutoUpdate = false; }); return W;
}

// clôtures d'un exercice
function buildFences(sim) {
  const G = new T.Group(), P = new Set(), pose = (x, z, h, e) => { const k = x.toFixed(1) + z.toFixed(1); if (P.has(k)) return; P.add(k); G.add(poteau(x, z, h, e)); };
  for (const g of sim.gates) for (const s of [-1, 1]) { const x = g.x + s * g.w / 2; pose(x, g.z, 2, .2); G.add(barriere(x, g.z, s > 0 ? 1.15 : Math.PI - 1.15, Math.min(1.9, g.w * .4))); }
  for (const [x0, z0, x1, z1, genre] of sim.walls) { if (genre) continue; const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 2.3)), at = i => [x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n];
    for (let i = 0; i <= n; i++) { const [x, z] = at(i); pose(x, z, 1.5, .14); if (i < n) { const [a, b] = at(i + 1); for (const [y, k] of [[.36, 0], [.74, 1], [1.12, 2]]) G.add(planche(x, H(x, z) + y, z, a, H(a, b) + y, b, .17, .08, BOIS[(i + k) % 3])); } } }
  bake(G, true); const sol = (x, z, a, b) => { textures(); const pg = new T.PlaneGeometry(a, b, 14, 14); pg.rotateX(-Math.PI / 2); const q = pg.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, H(x + q.getX(i), z + q.getZ(i)) + .07); const m = new T.Mesh(pg, new T.MeshLambertMaterial({ map: terreT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.position.set(x, 0, z); m.receiveShadow = true; m.renderOrder = 1; G.add(m); };
  for (const g of sim.gates) sol(g.x, g.z, g.w * 1.7, 7); for (const g of sim.goals) if (g.type === 'parc') sol(g.x, g.z, (g.w || 8) * 1.3, (g.d || 8) * 1.4); return G;
}
window.Monde = { entrer, ombresLegeres, bakeActor, buildWorld, buildFences, H, mesh, mat, rock, tube, PEINT, col };
})();

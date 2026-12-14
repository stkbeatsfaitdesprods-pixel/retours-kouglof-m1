/* le titre : un point naît au centre, se divise et file dessiner le kouglof, qui prend un imperceptible élan
   horaire puis éclate et s'écrit en anti-horaire ; les autres lettres arrivent du hors champ */
(async () => {
  const h = document.querySelector('h1.pinceau');
  if (!h) return;
  const pret = () => h.classList.add('pret');
  if (!window.TITRE || matchMedia('(prefers-reduced-motion: reduce)').matches) return pret();
  const fixe = h.querySelector('svg.fixe'), vb = fixe.viewBox.baseVal;
  const POLICE = '700 43px "Instrument Sans"';
  await Promise.race([document.fonts.load(POLICE), new Promise(r => setTimeout(r, 1500))]).catch(() => {});
  await window.devoile;
  /* la boîte du titre se cale sur l'encre réelle des deux lignes */
  const mesure = document.createElement('canvas').getContext('2d'); mesure.font = POLICE;
  const lignes = [...fixe.querySelectorAll('text')].map(t => ({t: t.textContent, y: +t.getAttribute('y'),
    car: [...t.textContent].map((c, i) => ({c, x: t.getStartPositionOfChar(i).x, k: mesure.measureText(c)}))}));
  const boiteL = l => l.car.filter(o => o.c !== ' ').map(o => ({c: o.c, x: o.x, x0: o.x - o.k.actualBoundingBoxLeft, x1: o.x + o.k.actualBoundingBoxRight, y0: l.y - mesure.measureText('H').actualBoundingBoxAscent, y1: l.y}));
  const glyphes = lignes.flatMap((l, n) => boiteL(l).map(g => ({...g, ligne: n, base: l.y})));
  const gx0 = Math.min(...glyphes.map(g => g.x0)), gx1 = Math.max(...glyphes.map(g => g.x1)), gy0 = Math.min(...glyphes.map(g => g.y0)), gy1 = Math.max(...glyphes.map(g => g.y1));
  fixe.setAttribute('viewBox', `${gx0 - .5} ${gy0 - 1.5} ${gx1 - gx0 + 1} ${gy1 - gy0 + 3}`);
  const F = fixe.getBoundingClientRect(), H1 = h.getBoundingClientRect(), k1 = vb.width/(F.width || 1), large = document.documentElement.clientWidth, haut = F.bottom + scrollY + 240;
  const vue = {x: vb.x - F.left*k1, y: vb.y - (F.top + scrollY)*k1, w: large*k1, h: haut*k1};
  const toile = document.createElement('canvas'), masque = document.createElement('canvas');
  const gl = toile.getContext('webgl', {premultipliedAlpha: true, antialias: false});
  if (!gl || !gl.getExtension('OES_standard_derivatives')) return pret();
  const E = Math.min(3, 1300/vue.w);                                   /* pixels du masque par unité du dessin */
  masque.width = Math.round(vue.w*E); masque.height = Math.round(vue.h*E);
  const m = masque.getContext('2d');
  toile.className = 'scene';
  Object.assign(toile.style, {left: -H1.left + 'px', top: -(H1.top + scrollY) + 'px', width: large + 'px', height: haut + 'px'});
  h.append(toile); h.classList.add('joue'); pret();

  /* la matière liquide : flou gaussien puis seuil */
  const prog = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); } gl.linkProgram(p); return p; };
  const VS = 'attribute vec2 p;varying vec2 u;uniform float f;void main(){u=p*.5+.5;if(f>0.)u.y=1.-u.y;gl_Position=vec4(p,0,1);}';
  const flou = prog(VS, 'precision mediump float;varying vec2 u;uniform sampler2D t;uniform vec2 d;void main(){float s=0.,n=0.;for(int i=-6;i<=6;i++){float x=float(i)/3.;float w=exp(-.5*x*x);s+=w*texture2D(t,u+d*x).a;n+=w;}gl_FragColor=vec4(0,0,0,s/n);}');
  const seuil = prog(VS, '#extension GL_OES_standard_derivatives : enable\nprecision mediump float;varying vec2 u;uniform sampler2D t;uniform sampler2D g;uniform float k;void main(){float a=mix(texture2D(t,u).a,texture2D(g,u).a,k);float e=max(fwidth(a),.004);float k=smoothstep(.47-e,.47+e,a);gl_FragColor=vec4(vec3(.0902,.0863,.0824)*k,k);}');
  if (!gl.getProgramParameter(flou, gl.LINK_STATUS) || !gl.getProgramParameter(seuil, gl.LINK_STATUS)) { toile.remove(); h.classList.remove('joue'); return; }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
  const texture = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return t; };
  const source = texture(), cibles = [0, 1, 2, 3].map(() => { const t = texture(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, masque.width >> 1, masque.height >> 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return {t, f}; });
  function passe(p, tex, cible, L, H, retourne, d) {
    gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, cible); gl.viewport(0, 0, L, H);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindTexture(gl.TEXTURE_2D, tex);
    const a = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(gl.getUniformLocation(p, 'f'), retourne ? 1 : 0); if (d) gl.uniform2f(gl.getUniformLocation(p, 'd'), d[0], d[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const lettrage = texture();
  let ecrit = false;
  function rendre(sigma, part) {
    const dpr = Math.min(1.6, devicePixelRatio || 1), L = Math.round(toile.clientWidth*dpr) || masque.width, H = Math.round(toile.clientHeight*dpr) || masque.height;
    if (toile.width !== L || toile.height !== H) { toile.width = L; toile.height = H; }
    if (!ecrit) {                                     /* la linéale, dessinée une fois pour toutes */
      const c = document.createElement('canvas'); c.width = masque.width; c.height = masque.height;
      const g = c.getContext('2d'); g.setTransform(E, 0, 0, E, -vue.x*E, -vue.y*E); g.font = POLICE; glyphes.forEach(o => g.fillText(o.c, o.x, o.base));
      gl.bindTexture(gl.TEXTURE_2D, lettrage); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); ecrit = true;
    }
    gl.bindTexture(gl.TEXTURE_2D, source); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, masque);
    const s = sigma*E*2, l = masque.width >> 1, h = masque.height >> 1, dx = [s/masque.width, 0], dy = [0, s/masque.height];
    passe(flou, source, cibles[0].f, l, h, false, dx); passe(flou, cibles[0].t, cibles[1].f, l, h, false, dy);
    passe(flou, lettrage, cibles[2].f, l, h, false, dx); passe(flou, cibles[2].t, cibles[3].f, l, h, false, dy);
    gl.useProgram(seuil); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, cibles[3].t); gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(gl.getUniformLocation(seuil, 'g'), 1); gl.uniform1f(gl.getUniformLocation(seuil, 'k'), part);
    passe(seuil, cibles[1].t, null, L, H, true);
  }

  /* les morceaux de matière */
  const borne = x => Math.min(1, Math.max(0, x)), mix = (a, b, t) => a + (b - a)*t;
  const bezier = (x1, y1, x2, y2) => x => { if (x <= 0) return 0; if (x >= 1) return 1; let a = 0, b = 1, u = x;
    for (let i = 0; i < 22; i++) { u = (a + b)/2; const v = 3*u*(1-u)*(1-u)*x1 + 3*u*u*(1-u)*x2 + u*u*u; v < x ? a = u : b = u; }
    return 3*u*(1-u)*(1-u)*y1 + 3*u*u*(1-u)*y2 + u*u*u; };
  const vol = bezier(.55, 0, .2, 1), file = bezier(.25, .35, .3, 1), trace = bezier(.3, 0, .2, 1), elanH = bezier(.4, 0, .6, 1), retour = bezier(.3, .1, .2, 1), entree = bezier(.4, .2, .2, 1);
  const devient = bezier(.5, 0, .25, 1);
  const doux = x => x < .5 ? 4*x*x*x : 1 - (-2*x + 2)**3/2;
  const rebond = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.4*(x-1)**3 + 1.4*(x-1)**2;
  const hasard = i => { const x = Math.sin(i*127.1 + 3.7)*43758.5453; return x - Math.floor(x); };
  const long = P => P.reduce((s, p, i) => i ? s + Math.hypot(p[0]-P[i-1][0], p[1]-P[i-1][1]) : 0, 0);
  function point(P, S, s) { let j = 1; while (j < S.length-1 && S[j] < s) j++; const t = borne((s - S[j-1])/((S[j] - S[j-1]) || 1)); return [mix(P[j-1][0], P[j][0], t), mix(P[j-1][1], P[j][1], t)]; }
  function morceaux(traits, ep, n) {                /* découpe en n bouts de même longueur environ */
    const l = traits.map(long), total = l.reduce((a, b) => a + b), parts = l.map(x => Math.max(1, Math.round(x/total*n)));
    let ecart = n - parts.reduce((a, b) => a + b);
    while (ecart) { const i = l.map((x, i) => [x/parts[i], i]).sort((a, b) => ecart > 0 ? b[0]-a[0] : a[0]-b[0]).find(e => ecart > 0 || parts[e[1]] > 1)[1]; parts[i] += Math.sign(ecart); ecart -= Math.sign(ecart); }
    return traits.flatMap((P, i) => { const S = [0]; for (let k = 1; k < P.length; k++) S.push(S[k-1] + Math.hypot(P[k][0]-P[k-1][0], P[k][1]-P[k-1][1]));
      return Array.from({length: parts[i]}, (_, j) => ({p: Array.from({length: 9}, (_, k) => point(P, S, l[i]*(j + k/8)/parts[i])), w: ep(i)})); });
  }
  /* le squelette de chaque lettre de la linéale : ce que les gouttes tracent avant que le vrai caractère se pose */
  const EP = (() => { const c = document.createElement('canvas'); c.width = c.height = 200; const g = c.getContext('2d'); g.font = POLICE.replace('43px', '150px'); g.fillText('I', 40, 160);
    const d = g.getImageData(0, 105, 200, 1).data; let n = 0; for (let x = 0; x < 200; x++) if (d[x*4+3] > 127) n++; return n*43/150; })() || 7;
  const pI = Math.PI;
  const arc = (cx, cy, rx, ry, de, a) => Array.from({length: 33}, (_, i) => { const t = mix(de, a, i/32); return [cx + rx*Math.cos(t), cy + ry*Math.sin(t)]; });
  const SQ = {
    L: [[[0,0],[0,1],[1,1]]],
    A: [[[0,1],[.5,0],[1,1]], [[.2,.68],[.8,.68]]],
    D: [[[0,0],[0,1],[.4,1], ...arc(.4, .5, .6, .5, pI/2, -pI/2), [0,0]]],
    C: [arc(.52, .5, .52, .5, -.72, -2*pI + .72)],
    U: [[[0,0], ...arc(.5, .66, .5, .34, pI, 0), [1,0]]],
    G: [[...arc(.5, .5, .5, .5, -.75, -2*pI + .12), [1,.53], [.55,.53]]],
    T: [[[0,0],[1,0]], [[.5,0],[.5,1]]],
    O: [arc(.5, .5, .5, .5, -pI/2, -5*pI/2)]
  };
  const dense = P => P.flatMap((p, i) => { if (!i) return [p]; const q = P[i-1], n = Math.max(1, Math.ceil(Math.hypot(p[0]-q[0], p[1]-q[1])/1.2)); return Array.from({length: n}, (_, k) => [mix(q[0], p[0], (k+1)/n), mix(q[1], p[1], (k+1)/n)]); });
  const traces = glyphes.map(g => { const l = g.x1 - g.x0 - EP, h = g.y1 - g.y0 - EP;
    return {g, traits: SQ[g.c].map(Q => dense(Q.map(([u, v]) => [g.x0 + EP/2 + u*l, g.y0 + EP/2 + v*h])))}; });
  const debutGato = glyphes.findIndex(g => g.ligne === 1 && g.c === 'G');
  const pris = i => (glyphes[i].ligne === 0 && i >= 2 && i <= 3) || i === debutGato || i === debutGato + 1;    /* D A de « DA », G A de « GATO » */
  TITRE.d = traces.filter((o, i) => pris(i)).flatMap(o => o.traits);
  const DA = TITRE.d.flat();
  const C = [(Math.min(...DA.map(p => p[0])) + Math.max(...DA.map(p => p[0])))/2, (gy0 + gy1)/2], N = 46;
  TITRE.k = TITRE.k.map(Q => Q.map(p => [p[0] - TITRE.c[0] + C[0], p[1] - TITRE.c[1] + C[1]])); TITRE.c = C;
  const depart = morceaux(TITRE.k, i => TITRE.e[i], N), arrivee = morceaux(TITRE.d, () => EP, N);
  const polaire = o => { const c = [o.p[4][0], o.p[4][1]]; o.c = c; o.a = Math.atan2(c[1]-C[1], c[0]-C[0]); o.r = Math.hypot(c[0]-C[0], c[1]-C[1]); return o; };
  depart.forEach(polaire); arrivee.forEach(polaire);
  depart.sort((a, b) => a.a - b.a); arrivee.sort((a, b) => a.a - b.a);
  const court = x => x - 2*Math.PI*Math.round(x/(2*Math.PI));
  let decalage = 0, pire = 1e9;
  for (let k = 0; k < N; k++) { const s = depart.reduce((s, a, i) => s + (court(arrivee[(i + k) % N].a - a.a) + .7)**2, 0); if (s < pire) { pire = s; decalage = k; } }
  const tournerV = (x, y, g) => [x*Math.cos(g) - y*Math.sin(g), x*Math.sin(g) + y*Math.cos(g)];
  const paires = depart.map((a, i) => { const b = arrivee[(i + decalage) % N], d = court(b.a - a.a);
    const v = [a.p[0][0]-a.c[0], a.p[0][1]-a.c[1]], ecart = k => Math.hypot(v[0]-(b.p[k][0]-b.c[0]), v[1]-(b.p[k][1]-b.c[1]));
    return {a, b: ecart(0) > ecart(8) ? {...b, p: [...b.p].reverse()} : b, d, h: hasard(i), h2: hasard(i + 99)}; });
  const boite = P => P.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [1e9, 1e9, -1e9, -1e9]);
  let lettres = traces.filter((o, i) => !pris(i)).map(o => ({traits: o.traits, b: boite(o.traits.flat())}));
  /* départ hors champ par le haut ou les côtés, jamais par le dessous ; chaque courbe tourne en anti-horaire */
  lettres = lettres.map((o, i) => {
    const c = [(o.b[0] + o.b[2])/2, (o.b[1] + o.b[3])/2], gauche = c[0] < C[0], dessus = c[1] < C[1];
    const bordG = vue.x - 30, bordD = vue.x + vue.w + 30, plafond = vue.y - 30;
    const [dep, ctrl] = gauche ? (dessus ? [[c[0] + 34, plafond], [c[0] - 42, c[1] - 46]] : [[bordG, c[1] - 16], [c[0] - 60, c[1] + 17]])
                               : (dessus ? [[bordD, c[1] + 4], [c[0] + 34, c[1] - 44]] : [[bordD, c[1] + 6], [c[0] + 52, c[1] + 26]]);
    return {traits: o.traits, c, dep, ctrl, retard: hasard(i + 5)*.22};
  });

  function ligne(P, w) { m.lineWidth = w; m.beginPath(); P.forEach((p, i) => i ? m.lineTo(p[0], p[1]) : m.moveTo(p[0], p[1])); if (P.length === 1) m.lineTo(P[0][0] + .01, P[0][1]); m.stroke(); }
  function goutte(x, y, r) { if (r <= .1) return; m.beginPath(); m.arc(x, y, r, 0, 7); m.fill(); }
  /* la matière bouillonne : les bords ne sont jamais tout à fait immobiles */
  const vit = (p, t, amp) => [p[0] + amp*(Math.sin(p[1]*.23 + t*3) + .4*Math.sin(p[0]*.41 - t*2.2)), p[1] + amp*(Math.sin(p[0]*.19 - t*2.7) + .4*Math.sin(p[1]*.37 + t*1.9))];

  const TORD = .4, ECLATE = 1.15, POSE = 3.7, FIN = 4.15;       /* les morceaux arrivent et deviennent la typo dans le même geste : la transformation s'étale de 1,7 à 4,1 s */
  /* un seul angle, continu : il monte dans le sens horaire puis repart dans l'autre sans jamais s'arrêter net */
  const pivot = t => .032*elanH(borne((t - TORD)/.85)) - .15*elanH(borne((t - 1.02)/.85));
  /* la torsion d'élan : la forme tourne un peu dans le sens horaire, davantage sur les bords */
  const torsion = (p, k) => { const v = tournerV(p[0]-C[0], p[1]-C[1], k); return [C[0] + v[0], C[1] + v[1]]; };
  /* la plume : de partout à la fois, les longs traits découpés en morceaux qui se rejoignent */
  const tau = 2*Math.PI, angle = p => Math.atan2(p[1]-C[1], p[0]-C[0]);
  const plume = TITRE.k.flatMap((Q, i) => {
    let tourne = 0; for (let k = 1; k < Q.length; k++) { let d = angle(Q[k]) - angle(Q[k-1]); d -= tau*Math.round(d/tau); tourne += d; }
    const P = (Math.abs(tourne) > .25 ? tourne > 0 : Q[0][1] > Q[Q.length-1][1]) ? [...Q].reverse() : Q;
    const S = [0]; for (let k = 1; k < P.length; k++) S.push(S[k-1] + Math.hypot(P[k][0]-P[k-1][0], P[k][1]-P[k-1][1]));
    const L = S[S.length-1], n = Math.max(1, Math.round(L/34));
    return Array.from({length: n}, (_, j) => { const de = L*j/n, l = L/n, m = point(P, S, de + l/2);
      return {P, S, de, l, w: TITRE.e[i], retard: ((-Math.PI/2 - angle(m)) % tau + tau) % tau/tau*.34 + hasard(i*7 + j)*.1}; });
  });  
  function chemin(pts) { const S = [0]; for (let k = 1; k < pts.length; k++) S.push(S[k-1] + Math.hypot(pts[k][0]-pts[k-1][0], pts[k][1]-pts[k-1][1])); return {pts, S, l: S[S.length-1]}; }
  const courbe = (A, B, K, D, n) => Array.from({length: n + 1}, (_, i) => { const u = i/n, v = 1 - u; return [v*v*v*A[0] + 3*v*v*u*B[0] + 3*v*u*u*K[0] + u*u*u*D[0], v*v*v*A[1] + 3*v*v*u*B[1] + 3*v*u*u*K[1] + u*u*u*D[1]]; });
  function goutteEnVol(route, envol, debut, duree, traine, w, t, amp) {
    const x = (t - debut)/duree; if (x <= 0) return;
    const tete = route.l*file(borne(x)), queue = Math.min(envol, route.l*file(borne(x - traine/duree)));
    if (tete - queue < .05) return;
    const n = Math.max(2, Math.ceil((tete - queue)/1.3)), P = Array.from({length: n + 1}, (_, k) => point(route.pts, route.S, mix(queue, tete, k/n)));
    for (let k = 0; k < n; k++) {
      const s = mix(queue, tete, (k + .5)/n), libre = borne((envol - s)/5);        /* dans la traînée : grasse près de la tête, effilée derrière */
      const bout = borne((k + 1)/n/.28); ligne([vit(P[k], t, amp), vit(P[k+1], t, amp)], w*mix(1, .5 + .6*bout*bout*(3 - 2*bout), libre));
    }
    const q = vit(P[n], t, amp); if (x < 1) goutte(q[0], q[1], w*(.95 - .4*borne((x - .75)/.25)));
  }
  /* le kouglof : du centre vers chaque départ de trait, en anti-horaire */
  const jets = plume.map(o => {
    const d0 = point(o.P, o.S, o.de), r = Math.hypot(d0[0]-C[0], d0[1]-C[1]), an = angle(d0);
    const c1 = [C[0] + Math.cos(an + .5)*r*.4, C[1] + Math.sin(an + .5)*r*.4], c2 = [C[0] + Math.cos(an + .2)*r*.85, C[1] + Math.sin(an + .2)*r*.85];
    const vole = chemin(courbe(C, c1, c2, d0, 24)), suite = Array.from({length: 25}, (_, k) => point(o.P, o.S, o.de + o.l*k/24));
    return {route: chemin(vole.pts.concat(suite.slice(1))), envol: vole.l, w: o.w, debut: .2 + o.retard*.4};
  });
  /* les autres lettres : des gouttes partent du hors champ (haut et côtés), arrivent au début de chaque trait et le tracent */
  const gouttes = lettres.flatMap((o, i) => o.traits.map((Q, k) => {
    const d0 = Q[0], v = [Q[Math.min(3, Q.length-1)][0] - d0[0], Q[Math.min(3, Q.length-1)][1] - d0[1]], n = Math.hypot(v[0], v[1]) || 1;
    const vole = chemin(courbe(o.dep, o.ctrl, [d0[0] - v[0]/n*14, d0[1] - v[1]/n*14], d0, 60));
    return {route: chemin(vole.pts.concat(Q.slice(1))), envol: vole.l, debut: ECLATE - .15 + o.retard + k*.07};
  }));

  function image(t) {
    m.setTransform(E, 0, 0, E, -vue.x*E, -vue.y*E);
    m.clearRect(vue.x, vue.y, vue.w, vue.h); m.lineCap = m.lineJoin = 'round'; m.strokeStyle = m.fillStyle = '#000';
    const calme = borne((t - 2.70)/1.0), amp = .32*(1 - calme);
    const pose = bezier(.3, .35, .7, .75)(borne((t - 1.7)/2.4));          /* une seule courbe, du liquide à la linéale */
    const tord = pivot(t);
    /* 1. le kouglof se dessine : un point naît, se divise, chaque goutte file à sa place, traînée grasse derrière */
    const relais = borne((t - ECLATE)/.55);                  /* le dessin passe la main à l'éclatement, sans coupure */
    if (relais < 1) {
      m.save(); m.translate(C[0], C[1]); m.rotate(tord); m.translate(-C[0], -C[1]);
      goutte(C[0], C[1], 6.5*rebond(borne((t - .04)/.3))*(1 - vol(borne((t - .26)/.4))));
      for (const o of jets) goutteEnVol(o.route, o.envol, o.debut, .9, .7, o.w*.74*(1 - doux(borne((relais - .25)/.75))), t, amp);
      m.restore();
    }
    /* 2. pendant que les dernières gouttes arrivent, il éclate et se recompose en anti-horaire */
    const ou = ({a, b, d, h}, s) => {             /* le centre d'un morceau à l'instant s */
      const w01 = retour(borne((s - ECLATE - h*.12)/(POSE - ECLATE - .12))), c0 = torsion(a.p[4], pivot(s)), r0 = Math.hypot(c0[0]-C[0], c0[1]-C[1]);
      const ang = angle(c0) + (d - pivot(s))*w01, rad = mix(r0, b.r, w01) + Math.sin(w01*Math.PI)*(2 + 9*h);
      return [C[0] + Math.cos(ang)*rad, C[1] + Math.sin(ang)*rad];
    };
    if (relais > 0) paires.forEach(o => {
      const {a, b, d, h} = o;
      let q = ou(o, t);
      for (let k = 1; k <= 9; k++) { const p2 = ou(o, Math.max(ECLATE, t - .05*k)); ligne([vit(q, t, amp), vit(p2, t, amp)], mix(a.w, b.w, .5)*(k < 7 ? .78 : k < 8 ? .66 : .5)*relais); q = p2; }
      const w01 = retour(borne((t - ECLATE - h*.12)/(POSE - ECLATE - .12))), envol = Math.sin(w01*Math.PI);
      const P0 = a.p.map(p => torsion(p, tord)), c0 = P0[4], a0 = angle(c0), r0 = Math.hypot(c0[0]-C[0], c0[1]-C[1]);
      const ang = a0 + (d - tord)*w01, rad = mix(r0, b.r, w01) + envol*(2 + 9*h);
      const px = C[0] + Math.cos(ang)*rad, py = C[1] + Math.sin(ang)*rad, court = 1 - .42*envol;
      const P = P0.map((p, k) => {
        const q = b.p[k];
        return vit([px + mix(p[0]-c0[0], q[0]-b.c[0], w01)*court, py + mix(p[1]-c0[1], q[1]-b.c[1], w01)*court], t, amp);
      });
      ligne(P, mix(a.w, b.w, w01)*(1 + .08*envol)*doux(borne(relais*1.5)));
    });
    /* les autres lettres s'écrivent : les gouttes entrent dans le champ pendant que le kouglof se désintègre */
    for (const g of gouttes) goutteEnVol(g.route, g.envol, g.debut, POSE - .5 - g.debut, 1, EP, t, amp);
    const gonfle = doux(borne((t - ECLATE + .2)/1.3));               /* la matière s'épaissit, puis la même courbe l'affine */
    const lie = Math.sin(Math.PI*borne((t - .25)/1.5))**2*.08;
    rendre(mix(.68 + lie + .2*gonfle, .2, pose), pose);
  }
  let avant, t = 0;
  const fin = () => { removeEventListener('resize', fin); h.classList.remove('joue'); toile.style.transition = 'opacity .25s linear'; toile.style.opacity = 0; setTimeout(() => toile.remove(), 300); };
  addEventListener('resize', fin);
  const pas = x => { t += Math.min(.034, (x - (avant ?? x))/1000); avant = x; if (t >= FIN) return fin(); image(t); requestAnimationFrame(pas); };
  image(0); requestAnimationFrame(pas);
  window.rejouerTitre = t => { image(t); return toile; };
})();

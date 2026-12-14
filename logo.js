/* au survol, le kouglof se défait en points indépendants : chacun vagabonde, dedans comme dehors, avec sa traînée qui fusionne
   avec les voisines ; quand la souris part, chaque point file redessiner un petit bout, tous en même temps. Jamais un seul grand tracé, rien ne tourne en bloc. */
(() => {
  const lien = document.querySelector('.marque'), D = window.KOUGLOF;
  if (!lien || !D || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const fixe = lien.querySelector('svg'), C = D.c, N = 36, tau = 2*Math.PI;
  const borne = x => Math.min(1, Math.max(0, x)), mix = (a, b, t) => a + (b - a)*t, doux = x => x*x*(3 - 2*x);
  const long = P => P.reduce((s, p, i) => i ? s + Math.hypot(p[0]-P[i-1][0], p[1]-P[i-1][1]) : 0, 0);
  function point(P, S, s) { let j = 1; while (j < S.length-1 && S[j] < s) j++; const t = borne((s - S[j-1])/((S[j] - S[j-1]) || 1)); return [mix(P[j-1][0], P[j][0], t), mix(P[j-1][1], P[j][1], t)]; }
  function morceaux(traits, ep) {
    const l = traits.map(long), total = l.reduce((a, b) => a + b), parts = l.map(x => Math.max(1, Math.round(x/total*N)));
    let ecart = N - parts.reduce((a, b) => a + b);
    while (ecart) { const i = l.map((x, i) => [x/parts[i], i]).sort((a, b) => ecart > 0 ? b[0]-a[0] : a[0]-b[0]).find(e => ecart > 0 || parts[e[1]] > 1)[1]; parts[i] += Math.sign(ecart); ecart -= Math.sign(ecart); }
    return traits.flatMap((P, i) => { const S = [0]; for (let k = 1; k < P.length; k++) S.push(S[k-1] + Math.hypot(P[k][0]-P[k-1][0], P[k][1]-P[k-1][1]));
      return Array.from({length: parts[i]}, (_, j) => ({p: Array.from({length: 9}, (_, k) => point(P, S, l[i]*(j + k/8)/parts[i])), w: ep(i)})); });
  }
  const segments = morceaux(D.k, i => D.e[i]);
  const hasard = i => { const x = Math.sin(i*127.1 + 3.7)*43758.5453; return x - Math.floor(x); };
  const tous = D.k.flat(), x0 = Math.min(...tous.map(p => p[0])), x1 = Math.max(...tous.map(p => p[0])), y0 = Math.min(...tous.map(p => p[1])), y1 = Math.max(...tous.map(p => p[1]));
  const marge = (x1 - x0)*.42, vue = {x: x0 - marge, y: y0 - marge, w: x1 - x0 + 2*marge, h: y1 - y0 + 2*marge};
  const toile = document.createElement('canvas'), masque = document.createElement('canvas'), E = 3;
  const gl = toile.getContext('webgl', {premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true});
  if (!gl || !gl.getExtension('OES_standard_derivatives')) return;
  masque.width = Math.round(vue.w*E); masque.height = Math.round(vue.h*E);
  const m = masque.getContext('2d');
  toile.className = 'matiere';
  lien.append(toile);
  const prog = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); } gl.linkProgram(p); return p; };
  const VS = 'attribute vec2 p;varying vec2 u;uniform float f;void main(){u=p*.5+.5;if(f>0.)u.y=1.-u.y;gl_Position=vec4(p,0,1);}';
  const flou = prog(VS, 'precision mediump float;varying vec2 u;uniform sampler2D t;uniform vec2 d;void main(){float s=0.,n=0.;for(int i=-6;i<=6;i++){float x=float(i)/3.;float w=exp(-.5*x*x);s+=w*texture2D(t,u+d*x).a;n+=w;}gl_FragColor=vec4(0,0,0,s/n);}');
  const seuil = prog(VS, '#extension GL_OES_standard_derivatives : enable\nprecision mediump float;varying vec2 u;uniform sampler2D t;void main(){float a=texture2D(t,u).a;float e=max(fwidth(a),.004);float k=smoothstep(.47-e,.47+e,a);gl_FragColor=vec4(vec3(.0902,.0863,.0824)*k,k);}');
  if (!gl.getProgramParameter(flou, gl.LINK_STATUS) || !gl.getProgramParameter(seuil, gl.LINK_STATUS)) return toile.remove();
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
  const texture = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return t; };
  const source = texture(), cibles = [0, 1].map(() => { const t = texture(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, masque.width, masque.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return {t, f}; });
  function passe(p, tex, cible, L, H, retourne, d) {
    gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, cible); gl.viewport(0, 0, L, H);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindTexture(gl.TEXTURE_2D, tex);
    const a = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(gl.getUniformLocation(p, 'f'), retourne ? 1 : 0); if (d) gl.uniform2f(gl.getUniformLocation(p, 'd'), d[0], d[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function placer() {                        /* la toile se cale exactement sur le dessin du logo */
    const boite = fixe.getBBox(), r = fixe.getBoundingClientRect(), L = lien.getBoundingClientRect(), vb = fixe.viewBox.baseVal;
    if (!r.width || r.width > 160) return false;      /* page pas encore mise en forme : on attend, sinon le kouglof serait géant */
    const px = r.width/vb.width, u = boite.width*px/(x1 - x0);
    Object.assign(toile.style, {left: r.left - L.left + (boite.x - vb.x)*px - marge*u + 'px', top: r.top - L.top + (boite.y - vb.y)*px - marge*u + 'px', width: vue.w*u + 'px', height: vue.h*u + 'px'});
    const dpr = Math.min(3, devicePixelRatio || 1); toile.width = Math.round(vue.w*u*dpr); toile.height = Math.round(vue.h*u*dpr);
    return true;
  }
  /* les points */
  const centre = [(x0 + x1)/2, (y0 + y1)/2], large = x1 - x0, haute = y1 - y0;
  const points = segments.map((s, i) => ({i, seg: i, pos: [...s.p[8]], v: [0, 0], trace: [],
    f: [.55 + .7*hasard(i), .45 + .8*hasard(i + 7), 1 + .7*hasard(i + 13), .9 + .7*hasard(i + 29)], q: [tau*hasard(i + 41), tau*hasard(i + 53), tau*hasard(i + 67), tau*hasard(i + 71)]}));
  const errance = (o, t) => [centre[0] + large*(.3*Math.sin(o.f[0]*t + o.q[0]) + .08*Math.sin(o.f[2]*t + o.q[1])),
                             centre[1] + haute*(.3*Math.sin(o.f[1]*t + o.q[2]) + .08*Math.sin(o.f[3]*t + o.q[3]))];
  /* chaque point garde sa trace : ce qu'on voit de lui. Au repos, c'est son morceau de trait ; en mouvement, sa traînée.
     On ne remplace jamais l'image : on change seulement où va la tête, donc on peut interrompre à tout instant sans coupure. */
  const T2 = .45, ERRE = .38, TRACE = .5, FONDU = .16, LACHE = .34;     /* durées de vie des traînées, en secondes */
  let mode = 'repos', depuis = 0, horloge = 0, avant, tourne = false, ensuite = null, matiere = 0;
  const entier = o => { const P = segments[o.seg].p; o.pos = [...P[8]]; o.v = [0, 0]; o.trace = P.map(q => ({x: q[0], y: q[1], t: 0, fixe: true, s: segments[o.seg].w})); };
  const lisse = x => x*x*(3 - 2*x);
  /* la vie d'une trace : 1 = pleine, 0 = disparue */
  const vie = e => e.fixe ? 1 : borne((e.mort - horloge)/FONDU);

  /* chaque trait est pris par le point libre le plus proche, qui le commence par son bout le plus proche */
  function viser() {
    const libres = new Set(points);
    segments.map((s, i) => i).sort((a, b) => hasard(a + horloge) - hasard(b + horloge)).forEach(i => {
      const s = segments[i]; let o, d = 1e9;
      for (const c of libres) { const e = Math.hypot(c.pos[0] - s.p[4][0], c.pos[1] - s.p[4][1]); if (e < d) { d = e; o = c; } }
      libres.delete(o);
      const loin = q => Math.hypot(o.pos[0] - q[0], o.pos[1] - q[1]);
      const P = loin(s.p[0]) <= loin(s.p[8]) ? s.p : [...s.p].reverse(), d0 = P[0];
      const dir = [P[1][0] - d0[0], P[1][1] - d0[1]], n = Math.hypot(dir[0], dir[1]) || 1;
      const S = [0]; for (let k = 1; k < P.length; k++) S.push(S[k-1] + Math.hypot(P[k][0]-P[k-1][0], P[k][1]-P[k-1][1]));
      const T = .55 + .3*hasard(i + 3), elan = Math.min(7, S[8]/T2*T/3);
      o.seg = i;                                  /* la courbe part à la vitesse actuelle et arrive à celle du tracé : aucune cassure */
      o.route = {P, S, T, a: [...o.pos], b: [o.pos[0] + o.v[0]*T/3, o.pos[1] + o.v[1]*T/3], c: [d0[0] - dir[0]/n*elan, d0[1] - dir[1]/n*elan], d: d0};
    });
  }
  /* ce qui était dessiné se libère peu à peu, du début vers la fin : le trait se défait au lieu de disparaître */
  function lacher() {
    for (const o of points) { const f = o.trace.filter(e => e.fixe); f.forEach((e, k) => { e.fixe = false; e.mort = horloge + FONDU + LACHE*k/f.length; }); }
  }

  function image() {
    m.setTransform(E, 0, 0, E, -vue.x*E, -vue.y*E); m.clearRect(vue.x, vue.y, vue.w, vue.h);
    m.lineCap = m.lineJoin = 'round'; m.strokeStyle = m.fillStyle = '#000';
    /* épaisse presque jusqu'au bout : elle ne s'affine que dans son dernier quart, et reste arrondie */
    const large = e => { const v = vie(e); return v <= 0 ? 0 : e.s*(.45 + .55*lisse(v)); };
    for (const o of points) {
      for (let k = 1; k < o.trace.length; k++) {
        const a = o.trace[k-1], b = o.trace[k], wa = large(a), wb = large(b);
        if (!wa || !wb) continue;
        m.lineWidth = (wa + wb)/2; m.beginPath(); m.moveTo(a.x, a.y); m.lineTo(b.x, b.y); m.stroke();
      }
    }
    gl.bindTexture(gl.TEXTURE_2D, source); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, masque);
    const sig = (.45 + .08*matiere)*E*2;
    passe(flou, source, cibles[0].f, masque.width, masque.height, false, [sig/masque.width, 0]);
    passe(flou, cibles[0].t, cibles[1].f, masque.width, masque.height, false, [0, sig/masque.height]);
    passe(seuil, cibles[1].t, null, toile.width, toile.height, true);
  }

  function avancer(dt) {
    horloge += dt; depuis += dt;
    matiere += ((mode === 'survol' ? 1 : 0) - matiere)*Math.min(1, dt*3.5);
    let arrives = true;
    for (const o of points) {
      const ancien = o.pos; let fixe = false;
      if (mode === 'survol') {                    /* un ressort vers une cible qui se promène : départ et arrêt toujours doux */
        const c = errance(o, horloge);
        o.v = [o.v[0] + ((c[0] - o.pos[0])*9 - o.v[0]*4.5)*dt, o.v[1] + ((c[1] - o.pos[1])*9 - o.v[1]*4.5)*dt];
        o.pos = [o.pos[0] + o.v[0]*dt, o.pos[1] + o.v[1]*dt];
      } else if (mode === 'retour') {
        const r = o.route;
        if (depuis <= r.T) { const u = depuis/r.T, v = 1 - u; o.pos = [0, 1].map(x => v*v*v*r.a[x] + 3*v*v*u*r.b[x] + 3*v*u*u*r.c[x] + u*u*u*r.d[x]); }
        else { const x = borne((depuis - r.T)/T2); o.pos = point(r.P, r.S, r.S[8]*(x + x*x - x*x*x)); fixe = true; }
        if (depuis < r.T + T2) arrives = false;
        o.v = [(o.pos[0] - ancien[0])/dt, (o.pos[1] - ancien[1])/dt];
      }
      const dernier = o.trace[o.trace.length - 1];
      if (mode !== 'repos' && !(dernier && dernier.fixe && Math.hypot(dernier.x - o.pos[0], dernier.y - o.pos[1]) < .05))
        o.trace.push({x: o.pos[0], y: o.pos[1], fixe, mort: horloge + (mode === 'survol' ? ERRE : TRACE), s: segments[o.seg].w});
      while (o.trace.length && vie(o.trace[0]) <= 0) o.trace.shift();
      if (o.trace.some(e => !e.fixe)) arrives = false;
    }
    if (mode !== 'retour' || !arrives) return false;
    mode = 'repos';
    points.forEach(entier);
    return true;
  }

  function pas(x) {
    const dt = Math.max(.001, Math.min(.034, (x - (avant ?? x - 16))/1000)); avant = x;
    const fini = avancer(dt);
    image();
    if (ensuite && mode === 'survol' && depuis > .55) { const va = ensuite; ensuite = null; window.aller ? window.aller(va) : location.assign(va); }
    if (!fini) return requestAnimationFrame(pas);
    tourne = false; image();
  }
  function lancer() {
    if (tourne) return;
    placer(); lien.classList.add('vivant'); tourne = true; avant = undefined; requestAnimationFrame(pas);
  }
  function entrer() {
    if (mode === 'survol') return;
    lancer(); lacher(); mode = 'survol'; depuis = 0;
  }
  function sortir() {
    if (mode !== 'survol') return;
    viser(); mode = 'retour'; depuis = 0; ensuite = null;
  }
  function reposer() { mode = 'repos'; ensuite = null; matiere = 0; points.forEach(o => { o.seg = o.i; entier(o); }); placer(); image(); lien.classList.add('vivant'); }
  /* à l'arrivée sur une page : les points sont éparpillés et dessinent le kouglof */
  function apparaitre() { reposer(); points.forEach(o => { o.pos = errance(o, 4); o.v = [0, 0]; o.trace = []; }); viser(); mode = 'retour'; depuis = 0; image(); lancer(); }
  lien.addEventListener('pointerenter', entrer);
  lien.addEventListener('pointerleave', sortir);
  lien.addEventListener('focus', entrer); lien.addEventListener('blur', sortir);
  lien.addEventListener('click', ev => { if ((mode === 'survol' && depuis > .55) || ev.metaKey || ev.ctrlKey || ev.shiftKey) return; ev.preventDefault(); entrer(); ensuite = lien.href; });
  addEventListener('pageshow', e => { if (e.persisted) apparaitre(); });
  addEventListener('resize', () => { placer(); image(); });
  /* la toile suit le logo à chaque changement de taille (style arrivé en retard, polices, zoom) */
  new ResizeObserver(() => requestAnimationFrame(() => { if (placer()) image(); })).observe(fixe);
  apparaitre();
  window.rejouerLogo = (quoi, secondes) => { if (quoi === 'entrer') { reposer(); entrer(); } if (quoi === 'sortir') sortir(); for (let t = 0; t < secondes; t += 1/60) avancer(1/60); image(); return toile; };
})();

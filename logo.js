/* au survol, le kouglof se défait en points indépendants : chacun vagabonde, dedans comme dehors, avec sa traînée qui fusionne
   avec les voisines ; quand la souris part, n'importe quel point va redessiner n'importe quel trait. Rien ne tourne en bloc. */
(() => {
  const lien = document.querySelector('.marque'), D = window.KOUGLOF;
  if (!lien || !D || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const fixe = lien.querySelector('svg'), C = D.c, N = 20, tau = 2*Math.PI;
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
  const gl = toile.getContext('webgl', {premultipliedAlpha: true, antialias: false});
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
  /* les points */
  const centre = [(x0 + x1)/2, (y0 + y1)/2], large = x1 - x0, haute = y1 - y0;
  const points = segments.map((s, i) => ({i, seg: i, pos: [...s.p[4]], long: 1, hist: [], de: null, v: [0, 0],
    f: [.55 + .7*hasard(i), .45 + .8*hasard(i + 7), 1 + .7*hasard(i + 13), .9 + .7*hasard(i + 29)], q: [tau*hasard(i + 41), tau*hasard(i + 53), tau*hasard(i + 67), tau*hasard(i + 71)]}));
  const errance = (o, t) => [centre[0] + large*(.3*Math.sin(o.f[0]*t + o.q[0]) + .08*Math.sin(o.f[2]*t + o.q[1])),
                             centre[1] + haute*(.3*Math.sin(o.f[1]*t + o.q[2]) + .08*Math.sin(o.f[3]*t + o.q[3]))];
  const bezier = (ax, ay, bx, by) => x => { if (x <= 0) return 0; if (x >= 1) return 1; let a = 0, b = 1, u = x;
    for (let i = 0; i < 20; i++) { u = (a + b)/2; const v = 3*u*(1-u)*(1-u)*ax + 3*u*u*(1-u)*bx + u*u*u; v < x ? a = u : b = u; }
    return 3*u*(1-u)*(1-u)*ay + 3*u*u*(1-u)*by + u*u*u; };
  const vol = bezier(.55, 0, .2, 1), file = bezier(.25, .35, .3, 1);
  const rebond = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.4*(x-1)**3 + 1.4*(x-1)**2;
  function chemin(pts) { const S = [0]; for (let k = 1; k < pts.length; k++) S.push(S[k-1] + Math.hypot(pts[k][0]-pts[k-1][0], pts[k][1]-pts[k-1][1])); return {pts, S, l: S[S.length-1]}; }
  const jets = segments.map((s, i) => {
    const d0 = s.p[0], r = Math.hypot(d0[0]-C[0], d0[1]-C[1]), an = Math.atan2(d0[1]-C[1], d0[0]-C[0]);
    const c1 = [C[0] + Math.cos(an + 1.15)*r*.45, C[1] + Math.sin(an + 1.15)*r*.45], c2 = [C[0] + Math.cos(an + .55)*r*.95, C[1] + Math.sin(an + .55)*r*.95];
    const vole = Array.from({length: 25}, (_, k) => { const u = k/24, v = 1 - u; return [0, 1].map(n => v*v*v*C[n] + 3*v*v*u*c1[n] + 3*v*u*u*c2[n] + u*u*u*d0[n]); });
    const envol = chemin(vole).l;
    return {route: chemin(vole.concat(s.p.slice(1))), envol, w: s.w, debut: .2 + .4*(.34*((((-Math.PI/2 - an) % tau) + tau) % tau)/tau + .1*hasard(i*7))};
  });
  const DUREE_APPARITION = .2 + .4*.44 + .9 + .72;
  let naissance = null;                          /* temps écoulé dans l'apparition, ou null */
  function dessinerApparition(a) {
    const ne = 3.4*rebond(borne((a - .02)/.3))*(1 - vol(borne((a - .26)/.4)));
    if (ne > .1) { m.beginPath(); m.arc(C[0], C[1], ne, 0, 7); m.fill(); }
    for (const o of jets) {
      const x = (a - o.debut)/.9; if (x <= 0) continue;
      const tete = o.route.l*file(borne(x)), queue = Math.min(o.envol, o.route.l*file(borne(x - .7/.9)));
      const n = Math.max(2, Math.ceil((tete - queue)/1.3)), P = Array.from({length: n + 1}, (_, k) => point(o.route.pts, o.route.S, mix(queue, tete, k/n)));
      for (let k = 0; k < n; k++) {
        const libre = borne((o.envol - mix(queue, tete, (k + .5)/n))/5);
        m.lineWidth = o.w*mix(1, .2 + .85*(k + 1)/n, libre); m.beginPath(); m.moveTo(...P[k]); m.lineTo(...P[k+1]); m.stroke();
      }
      if (x < 1) { m.beginPath(); m.arc(...P[n], o.w*(.95 - .4*borne((x - .75)/.25)), 0, 7); m.fill(); }
    }
  }
  let survol = false, depuis = 0, horloge = 0, avant, tourne = false, ensuite = null, matiere = 0;
  const DUREE_TRAINE = .55;

  function placer() {
    const boite = fixe.getBBox(), r = fixe.getBoundingClientRect(), L = lien.getBoundingClientRect(), vb = fixe.viewBox.baseVal;
    const px = r.width/vb.width, u = boite.width*px/(x1 - x0);
    Object.assign(toile.style, {left: r.left - L.left + (boite.x - vb.x)*px - marge*u + 'px', top: r.top - L.top + (boite.y - vb.y)*px - marge*u + 'px', width: vue.w*u + 'px', height: vue.h*u + 'px'});
    const dpr = Math.min(3, devicePixelRatio || 1); toile.width = Math.round(vue.w*u*dpr); toile.height = Math.round(vue.h*u*dpr);
  }
  function image() {
    m.setTransform(E, 0, 0, E, -vue.x*E, -vue.y*E); m.clearRect(vue.x, vue.y, vue.w, vue.h);
    m.lineCap = m.lineJoin = 'round'; m.strokeStyle = m.fillStyle = '#000';
    if (naissance !== null) dessinerApparition(naissance - .2);
    for (const o of points) {
      if (naissance !== null && (naissance > .42 || !o.de)) continue;
      const s = segments[o.seg];
      /* la traînée : épaisse près du point, qui s'amincit avec l'âge */
      for (let k = 1; k < o.hist.length; k++) {
        const a = o.hist[k-1], b = o.hist[k], jeune = 1 - (horloge - b[2])/DUREE_TRAINE;
        if (jeune <= 0) continue;
        m.lineWidth = 1.4 + 2.6*jeune*matiere; m.beginPath(); m.moveTo(a[0], a[1]); m.lineTo(b[0], b[1]); m.stroke();
      }
      /* le morceau de trait porté par le point : il se referme en point ou s'ouvre depuis le point */
      const dx = o.pos[0] - s.p[4][0], dy = o.pos[1] - s.p[4][1];
      m.lineWidth = mix(s.w, s.w*.85, matiere);
      m.beginPath(); s.p.forEach((q, k) => { const x = s.p[4][0] + (q[0] - s.p[4][0])*o.long + dx, y = s.p[4][1] + (q[1] - s.p[4][1])*o.long + dy; k ? m.lineTo(x, y) : m.moveTo(x, y); }); m.stroke();
      if (o.long < .6) { m.beginPath(); m.arc(o.pos[0], o.pos[1], 2*(1 - o.long/.6)*matiere + 1.4, 0, 7); m.fill(); }
    }
    gl.bindTexture(gl.TEXTURE_2D, source); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, masque);
    const gras = naissance === null ? matiere : Math.max(matiere, .5*Math.sin(Math.PI*borne(naissance/DUREE_APPARITION)));
    const sig = (.45 + .55*gras)*E*2;
    passe(flou, source, cibles[0].f, masque.width, masque.height, false, [sig/masque.width, 0]);
    passe(flou, cibles[0].t, cibles[1].f, masque.width, masque.height, false, [0, sig/masque.height]);
    passe(seuil, cibles[1].t, null, toile.width, toile.height, true);
  }

  function avancer(dt) {
    horloge += dt; depuis += dt;
    if (naissance !== null) naissance += dt;
    matiere += ((survol ? 1 : 0) - matiere)*Math.min(1, dt*(survol ? 6 : 3.2));
    const fini = !survol && naissance !== null && naissance - .2 >= DUREE_APPARITION;
    for (const o of points) {
      const ancien = o.pos;
      if (survol) {
        const u = doux(borne(depuis/1.1)), c = errance(o, horloge);
        o.pos = [mix(o.de[0], c[0], u), mix(o.de[1], c[1], u)];
        o.long = o.long0*(1 - doux(borne(depuis/.3)));
      } else if (o.de) {
        const u = doux(borne(depuis/.4));
        o.pos = [mix(o.de[0], C[0], u), mix(o.de[1], C[1], u)];
        o.long = o.long0*(1 - u);
      }
      o.v = [(o.pos[0] - ancien[0])/dt, (o.pos[1] - ancien[1])/dt];
      o.hist.push([o.pos[0], o.pos[1], horloge]);
      while (o.hist.length && horloge - o.hist[0][2] > DUREE_TRAINE) o.hist.shift();
    }
    return fini;
  }

  function pas(x) {
    const dt = Math.max(.001, Math.min(.034, (x - (avant ?? x - 16))/1000)); avant = x;
    const fini = avancer(dt);
    image();
    if (ensuite && survol && depuis > .55) { const va = ensuite; ensuite = null; location.href = va; }
    if (!fini) return requestAnimationFrame(pas);
    tourne = false; naissance = null; lien.classList.remove('vivant');
  }
  function lancer() {
    if (tourne) return;
    placer(); horloge = 0; matiere = 0; points.forEach(o => { o.hist = []; });
    lien.classList.add('vivant'); tourne = true; avant = undefined; requestAnimationFrame(pas);
  }
  function entrer() {
    if (survol) return;
    lancer(); survol = true; depuis = 0;
    if (naissance !== null) {                     /* repris en pleine apparition : chaque point part de là où en est sa goutte */
      const a = naissance - .2;
      points.forEach((o, i) => { const g = jets[i], x = borne((a - g.debut)/.9); o.seg = o.i; o.pos = x > 0 ? point(g.route.pts, g.route.S, g.route.l*file(x)) : [...C]; o.long = x >= 1 ? 1 : 0; o.hist = []; });
      naissance = null;
    }
    points.forEach(o => { o.de = [...o.pos]; o.long0 = o.long; });
  }
  function sortir() {
    if (!survol) return;
    survol = false; depuis = 0; ensuite = null; naissance = 0;
    points.forEach(o => { o.de = [...o.pos]; o.long0 = o.long; });
  }
  function reposer() { survol = false; tourne = false; ensuite = null; matiere = 0; naissance = null; points.forEach(o => { o.seg = o.i; o.pos = [...segments[o.i].p[4]]; o.long = 1; o.hist = []; o.de = null; }); lien.classList.remove('vivant'); }
  /* à l'arrivée sur une page, l'icône naît comme le grand titre */
  function apparaitre() { reposer(); lancer(); naissance = .2; }
  lien.addEventListener('pointerenter', entrer);
  lien.addEventListener('pointerleave', sortir);
  lien.addEventListener('focus', entrer); lien.addEventListener('blur', sortir);
  lien.addEventListener('click', ev => { if ((survol && depuis > .55) || ev.metaKey || ev.ctrlKey || ev.shiftKey) return; ev.preventDefault(); entrer(); ensuite = lien.href; });
  addEventListener('pageshow', apparaitre);
  window.rejouerLogo = (quoi, secondes) => { if (quoi === 'entrer') { reposer(); entrer(); } if (quoi === 'sortir') sortir(); for (let t = 0; t < secondes; t += 1/60) avancer(1/60); image(); return toile; };
})();

/* le titre : un point naît au centre, se divise et file dessiner le kouglof, qui prend un imperceptible élan
   horaire puis éclate et s'écrit en anti-horaire ; les autres lettres arrivent du hors champ */
(() => {
  const h = document.querySelector('h1.pinceau');
  if (!h) return;
  const pret = () => h.classList.add('pret');
  if (!window.TITRE || matchMedia('(prefers-reduced-motion: reduce)').matches) return pret();
  const fixe = h.querySelector('svg.fixe'), vb = fixe.viewBox.baseVal;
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
  const seuil = prog(VS, '#extension GL_OES_standard_derivatives : enable\nprecision mediump float;varying vec2 u;uniform sampler2D t;void main(){float a=texture2D(t,u).a;float e=max(fwidth(a),.004);float k=smoothstep(.47-e,.47+e,a);gl_FragColor=vec4(vec3(.0902,.0863,.0824)*k,k);}');
  if (!gl.getProgramParameter(flou, gl.LINK_STATUS) || !gl.getProgramParameter(seuil, gl.LINK_STATUS)) { toile.remove(); h.classList.remove('joue'); return; }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
  const texture = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return t; };
  const source = texture(), cibles = [0, 1].map(() => { const t = texture(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, masque.width >> 1, masque.height >> 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return {t, f}; });
  function passe(p, tex, cible, L, H, retourne, d) {
    gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, cible); gl.viewport(0, 0, L, H);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindTexture(gl.TEXTURE_2D, tex);
    const a = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(gl.getUniformLocation(p, 'f'), retourne ? 1 : 0); if (d) gl.uniform2f(gl.getUniformLocation(p, 'd'), d[0], d[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function rendre(sigma) {
    const dpr = Math.min(1.6, devicePixelRatio || 1), L = Math.round(toile.clientWidth*dpr) || masque.width, H = Math.round(toile.clientHeight*dpr) || masque.height;
    if (toile.width !== L || toile.height !== H) { toile.width = L; toile.height = H; }
    gl.bindTexture(gl.TEXTURE_2D, source); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, masque);
    const s = sigma*E*2;                             /* le noyau couvre ±2 sigma */
    passe(flou, source, cibles[0].f, masque.width >> 1, masque.height >> 1, false, [s/masque.width, 0]);
    passe(flou, cibles[0].t, cibles[1].f, masque.width >> 1, masque.height >> 1, false, [0, s/masque.height]);
    passe(seuil, cibles[1].t, null, L, H, true);
  }

  /* les morceaux de matière */
  const borne = x => Math.min(1, Math.max(0, x)), mix = (a, b, t) => a + (b - a)*t;
  const bezier = (x1, y1, x2, y2) => x => { if (x <= 0) return 0; if (x >= 1) return 1; let a = 0, b = 1, u = x;
    for (let i = 0; i < 22; i++) { u = (a + b)/2; const v = 3*u*(1-u)*(1-u)*x1 + 3*u*u*(1-u)*x2 + u*u*u; v < x ? a = u : b = u; }
    return 3*u*(1-u)*(1-u)*y1 + 3*u*u*(1-u)*y2 + u*u*u; };
  const vol = bezier(.55, 0, .2, 1), file = bezier(.25, .35, .3, 1), trace = bezier(.3, 0, .2, 1), elanH = bezier(.45, 0, .35, 1), retour = bezier(.45, 0, .25, 1), entree = bezier(.4, .2, .2, 1);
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
  const C = TITRE.c, N = 46;
  const depart = morceaux(TITRE.k, i => TITRE.e[i], N), arrivee = morceaux(TITRE.d, () => 6.2, N);
  const polaire = o => { const c = [o.p[4][0], o.p[4][1]]; o.c = c; o.a = Math.atan2(c[1]-C[1], c[0]-C[0]); o.r = Math.hypot(c[0]-C[0], c[1]-C[1]); return o; };
  depart.forEach(polaire); arrivee.forEach(polaire);
  depart.sort((a, b) => a.a - b.a); arrivee.sort((a, b) => a.a - b.a);
  const antihoraire = (de, a) => -(((de - a) % (2*Math.PI) + 2*Math.PI) % (2*Math.PI));
  let decalage = 0, pire = 99;
  for (let k = 0; k < N; k++) { const m = Math.max(...depart.map((a, i) => -antihoraire(a.a, arrivee[(i + k) % N].a))); if (m < pire) { pire = m; decalage = k; } }
  const tournerV = (x, y, g) => [x*Math.cos(g) - y*Math.sin(g), x*Math.sin(g) + y*Math.cos(g)];
  const paires = depart.map((a, i) => { const b = arrivee[(i + decalage) % N], d = antihoraire(a.a, b.a);
    const v = [a.p[0][0]-a.c[0], a.p[0][1]-a.c[1]], ecart = k => Math.hypot(v[0]-(b.p[k][0]-b.c[0]), v[1]-(b.p[k][1]-b.c[1]));
    return {a, b: ecart(0) > ecart(8) ? {...b, p: [...b.p].reverse()} : b, d, h: hasard(i), h2: hasard(i + 99)}; });
  const aire = P => P.reduce((s, p, i) => { const q = P[(i+1) % P.length]; return s + p[0]*q[1] - q[0]*p[1]; }, 0)/2;
  const boite = P => P.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [1e9, 1e9, -1e9, -1e9]);
  let lettres = TITRE.a.map(Q => aire(Q) > 8 ? [...Q].reverse() : Q).map(P => ({traits: [P], b: boite(P)}));
  for (let i = 0; i < lettres.length; i++) for (let k = i + 1; k < lettres.length; k++) {
    const a = lettres[i], c = lettres[k];
    if (a.b[0] < c.b[2] + .8 && c.b[0] < a.b[2] + .8 && a.b[1] < c.b[3] + .8 && c.b[1] < a.b[3] + .8) {
      a.traits.push(...c.traits); a.b = [Math.min(a.b[0], c.b[0]), Math.min(a.b[1], c.b[1]), Math.max(a.b[2], c.b[2]), Math.max(a.b[3], c.b[3])]; lettres.splice(k, 1); k = i; }
  }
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

  const DESSIN = 1.8, TORD = 1.72, ECLATE = 2.14, POSE = 4.4, FIN = 5.1;
  /* la torsion d'élan : la forme tourne un peu dans le sens horaire, davantage sur les bords */
  const torsion = (p, k) => { const v = tournerV(p[0]-C[0], p[1]-C[1], .03*k); return [C[0] + v[0], C[1] + v[1]]; };   /* moins de 2° */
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
  function image(t) {
    m.setTransform(E, 0, 0, E, -vue.x*E, -vue.y*E);
    m.clearRect(vue.x, vue.y, vue.w, vue.h); m.lineCap = m.lineJoin = 'round'; m.strokeStyle = m.fillStyle = '#000';
    const calme = borne((t - (FIN - .9))/.8), amp = .32*(1 - calme);
    const tord = elanH(borne((t - TORD)/(ECLATE + .06 - TORD)));
    if (t < TORD) {
      /* 1. le kouglof se dessine */
      /* un seul point naît au centre, avec un léger rebond… */
      const ne = borne((t - .04)/.34), reste = 1 - vol(borne((t - .42)/.34));
      goutte(C[0], C[1], 6.5*rebond(ne)*reste);
      /* … puis il se divise : chaque goutte file à sa place en courbe, traînée derrière, et dessine */
      for (const o of plume) {
        const debutV = .4 + o.retard*.45, x = (t - debutV)/.56; if (x <= 0) continue;
        const d0 = point(o.P, o.S, o.de), r = Math.hypot(d0[0]-C[0], d0[1]-C[1]), an = angle(d0);
        const c1 = [C[0] + Math.cos(an + 1.15)*r*.45, C[1] + Math.sin(an + 1.15)*r*.45], c2 = [C[0] + Math.cos(an + .55)*r*.95, C[1] + Math.sin(an + .55)*r*.95];
        const sur = u => { const v = 1 - u; return [v*v*v*C[0] + 3*v*v*u*c1[0] + 3*v*u*u*c2[0] + u*u*u*d0[0], v*v*v*C[1] + 3*v*v*u*c1[1] + 3*v*u*u*c2[1] + u*u*u*d0[1]]; };
        const tete = vol(x), queue = vol(x - .34);
        if (queue < .999) {
          for (let k = 0; k < 10; k++) { const a = sur(mix(queue, tete, k/10)), b = sur(mix(queue, tete, (k + 1)/10)); ligne([a, b], o.w*(.3 + .6*(k + 1)/10)); }
          if (x < 1) { const q = sur(tete); goutte(q[0], q[1], o.w*.85); }
        }
        const u = file(borne((t - debutV - .38)/(DESSIN - debutV - .38))); if (u <= 0) continue;
        const s = o.l*u, n = Math.max(1, Math.ceil(s/1.1));
        const P = Array.from({length: n + 1}, (_, k) => vit(point(o.P, o.S, o.de + s*k/n), t, amp));
        ligne(P, o.w);
        if (u < .97) goutte(P[n][0], P[n][1], o.w*(.55 + .4*(1 - u)));
      }
    } else {
      /* 2. il se tord dans le sens horaire et, sans s'arrêter, 3. éclate et se recompose en anti-horaire */
      paires.forEach(({a, b, d, h}, i) => {
        const w01 = retour(borne((t - ECLATE - h*.12)/(POSE - ECLATE - .12))), envol = Math.sin(w01*Math.PI);
        const P0 = a.p.map(p => torsion(p, tord)), c0 = P0[4], a0 = angle(c0), r0 = Math.hypot(c0[0]-C[0], c0[1]-C[1]);
        let elan = d - (a0 - a.a) + (a0 - a.a > Math.PI ? tau : a0 - a.a < -Math.PI ? -tau : 0);
        if (elan > 0) elan -= tau;
        const ang = a0 + elan*w01, rad = mix(r0, b.r, w01) + envol*(2 + 9*h);
        const px = C[0] + Math.cos(ang)*rad, py = C[1] + Math.sin(ang)*rad, court = 1 - .42*envol;
        const P = P0.map((p, k) => {
          const q = b.p[k];
          return vit([px + mix(p[0]-c0[0], q[0]-b.c[0], w01)*court, py + mix(p[1]-c0[1], q[1]-b.c[1], w01)*court], t, amp);
        });
        ligne(P, mix(a.w, b.w, w01)*(1 + .35*envol));
        if (i % 3 === 0) { const jet = borne((t - ECLATE - h*.2)/.8); if (jet > 0 && jet < 1) goutte(C[0] + Math.cos(a0 - 1.8*jet)*(r0 + 17*Math.sin(jet*Math.PI)), C[1] + Math.sin(a0 - 1.8*jet)*(r0 + 13*Math.sin(jet*Math.PI)), 2.4*Math.sin(jet*Math.PI)); }
      });
    }
    /* les autres lettres entrent dans le champ pendant que le kouglof se désintègre */
    lettres.forEach(o => {
      const debutL = TORD + .32 + o.retard, x = borne((t - debutL)/(POSE - debutL)); if (x <= 0) return;
      const u = entree(x), v = 1 - u;
      const ou = u => [(1-u)*(1-u)*o.dep[0] + 2*u*(1-u)*o.ctrl[0] + u*u*o.c[0], (1-u)*(1-u)*o.dep[1] + 2*u*(1-u)*o.ctrl[1] + u*u*o.c[1]];
      const [x1, y1] = ou(u), tourne = .75*v*v;
      o.traits.forEach(Q => ligne(Q.map(p => { const r = tournerV(p[0]-o.c[0], p[1]-o.c[1], tourne); return vit([x1 + r[0], y1 + r[1]], t, amp); }), 6.2*(1 + .2*v)));
      /* traînée de gouttes dans le sillage */
      for (let k = 1; k <= 3; k++) { const q = ou(Math.max(0, u - k*.07*Math.min(1, v*2))); if (v > .06) goutte(q[0], q[1], (4.4 - k)*Math.min(1, v*2.5)); }
    });
    const plein = Math.sin(Math.PI*borne((t - ECLATE + .2)/(POSE - ECLATE + .2)))**2;   /* la matière s'épaissit puis s'affine, sans palier */
    rendre(mix(.7 + .55*plein, .45, calme));
  }
  let avant, t = 0;
  const fin = () => { removeEventListener('resize', fin); h.classList.remove('joue'); toile.style.transition = 'opacity .25s linear'; toile.style.opacity = 0; setTimeout(() => toile.remove(), 300); };
  addEventListener('resize', fin);
  const pas = x => { t += Math.min(.034, (x - (avant ?? x))/1000); avant = x; if (t >= FIN) return fin(); image(t); requestAnimationFrame(pas); };
  image(0); requestAnimationFrame(pas);
  window.rejouerTitre = t => { image(t); return toile; };
})();

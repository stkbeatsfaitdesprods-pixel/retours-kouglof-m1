/* le titre : une plume de pâte dessine le kouglof en anti-horaire, il se tord un instant dans le sens horaire,
   puis tout éclate et s'écrit d'un seul élan en anti-horaire */
(() => {
  const h = document.querySelector('h1.pinceau');
  if (!h) return;
  const pret = () => h.classList.add('pret');
  if (!window.TITRE || matchMedia('(prefers-reduced-motion: reduce)').matches) return pret();
  const fixe = h.querySelector('svg.fixe'), vb = fixe.viewBox.baseVal, M = 16;
  const vue = {x: vb.x - M, y: vb.y - M, w: vb.width + 2*M, h: vb.height + 2*M};
  const toile = document.createElement('canvas'), masque = document.createElement('canvas');
  const gl = toile.getContext('webgl', {premultipliedAlpha: true, antialias: false});
  if (!gl || !gl.getExtension('OES_standard_derivatives')) return pret();
  const E = 4.5;                                   /* pixels du masque par unité du dessin */
  masque.width = Math.round(vue.w*E); masque.height = Math.round(vue.h*E);
  const m = masque.getContext('2d');
  toile.className = 'scene';
  Object.assign(toile.style, {left: -M/vb.width*100 + '%', top: -M/vb.height*100 + '%', width: vue.w/vb.width*100 + '%', height: vue.h/vb.height*100 + '%'});
  h.append(toile); h.classList.add('joue'); pret();

  /* la matière liquide : flou gaussien puis seuil */
  const prog = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); } gl.linkProgram(p); return p; };
  const VS = 'attribute vec2 p;varying vec2 u;uniform float f;void main(){u=p*.5+.5;if(f>0.)u.y=1.-u.y;gl_Position=vec4(p,0,1);}';
  const flou = prog(VS, 'precision mediump float;varying vec2 u;uniform sampler2D t;uniform vec2 d;void main(){float s=0.,n=0.;for(int i=-12;i<=12;i++){float x=float(i)/6.;float w=exp(-.5*x*x);s+=w*texture2D(t,u+d*x).a;n+=w;}gl_FragColor=vec4(0,0,0,s/n);}');
  const seuil = prog(VS, '#extension GL_OES_standard_derivatives : enable\nprecision mediump float;varying vec2 u;uniform sampler2D t;void main(){float a=texture2D(t,u).a;float e=max(fwidth(a),.004);float k=smoothstep(.47-e,.47+e,a);gl_FragColor=vec4(vec3(.0902,.0863,.0824)*k,k);}');
  if (!gl.getProgramParameter(flou, gl.LINK_STATUS) || !gl.getProgramParameter(seuil, gl.LINK_STATUS)) { toile.remove(); h.classList.remove('joue'); return; }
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
  function rendre(sigma) {
    const dpr = Math.min(2, devicePixelRatio || 1), L = Math.round(toile.clientWidth*dpr) || masque.width, H = Math.round(toile.clientHeight*dpr) || masque.height;
    if (toile.width !== L || toile.height !== H) { toile.width = L; toile.height = H; }
    gl.bindTexture(gl.TEXTURE_2D, source); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, masque);
    const s = sigma*E*2;                             /* le noyau couvre ±2 sigma */
    passe(flou, source, cibles[0].f, masque.width, masque.height, false, [s/masque.width, 0]);
    passe(flou, cibles[0].t, cibles[1].f, masque.width, masque.height, false, [0, s/masque.height]);
    passe(seuil, cibles[1].t, null, L, H, true);
  }

  /* les morceaux de matière */
  const borne = x => Math.min(1, Math.max(0, x)), mix = (a, b, t) => a + (b - a)*t;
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
    const v = tournerV(a.p[0][0]-a.c[0], a.p[0][1]-a.c[1], d), ecart = k => Math.hypot(v[0]-(b.p[k][0]-b.c[0]), v[1]-(b.p[k][1]-b.c[1]));
    return {a, b: ecart(0) > ecart(8) ? {...b, p: [...b.p].reverse()} : b, d, h: hasard(i), h2: hasard(i + 99)}; });
  const aire = P => P.reduce((s, p, i) => { const q = P[(i+1) % P.length]; return s + p[0]*q[1] - q[0]*p[1]; }, 0)/2;
  const autres = TITRE.a.map(Q => aire(Q) > 8 ? [...Q].reverse() : Q).map(P => ({P, l: long(P)}));

  function ligne(P, w) { m.lineWidth = w; m.beginPath(); P.forEach((p, i) => i ? m.lineTo(p[0], p[1]) : m.moveTo(p[0], p[1])); if (P.length === 1) m.lineTo(P[0][0] + .01, P[0][1]); m.stroke(); }
  function goutte(x, y, r) { if (r <= .1) return; m.beginPath(); m.arc(x, y, r, 0, 7); m.fill(); }
  /* la matière bouillonne : les bords ne sont jamais tout à fait immobiles */
  const vit = (p, t, amp) => [p[0] + amp*(Math.sin(p[1]*.23 + t*8.5) + .5*Math.sin(p[0]*.41 - t*6)), p[1] + amp*(Math.sin(p[0]*.19 - t*7.5) + .5*Math.sin(p[1]*.37 + t*5))];

  const DESSIN = 2.3, ECLATE = 2.8, POSE = 4.2, FIN = 5.3;
  /* la torsion d'élan : la forme tourne un peu dans le sens horaire, davantage sur les bords */
  const torsion = (p, k) => { const x = p[0]-C[0], y = p[1]-C[1], r = Math.hypot(x, y), v = tournerV(x, y, k*(.2 + .016*r)); return [C[0] + v[0]*(1 + .09*k), C[1] + v[1]*(1 - .07*k)]; };
  /* la plume : un trait après l'autre, en tournant en anti-horaire depuis le haut */
  const tau = 2*Math.PI, angle = p => Math.atan2(p[1]-C[1], p[0]-C[0]);
  const plume = TITRE.k.map((Q, i) => {
    let tourne = 0; for (let k = 1; k < Q.length; k++) { let d = angle(Q[k]) - angle(Q[k-1]); d -= tau*Math.round(d/tau); tourne += d; }
    const P = (Math.abs(tourne) > .25 ? tourne > 0 : Q[0][1] > Q[Q.length-1][1]) ? [...Q].reverse() : Q;
    const S = [0]; for (let k = 1; k < P.length; k++) S.push(S[k-1] + Math.hypot(P[k][0]-P[k-1][0], P[k][1]-P[k-1][1]));
    const milieu = point(P, S, S[S.length-1]/2);
    return {P, S, l: S[S.length-1], w: TITRE.e[i], rang: ((-Math.PI/2 + .6 - angle(milieu)) % tau + tau) % tau};
  }).sort((a, b) => a.rang - b.rang);
  const encre = plume.reduce((s, o) => s + o.l, 0);
  function image(t) {
    m.setTransform(E, 0, 0, E, -vue.x*E, -vue.y*E);
    m.clearRect(vue.x, vue.y, vue.w, vue.h); m.lineCap = m.lineJoin = 'round'; m.strokeStyle = m.fillStyle = '#000';
    const calme = borne((t - (FIN - .9))/.8), amp = .75*(1 - calme);
    if (t < DESSIN) {
      /* 1. la plume dessine le kouglof, en prenant son temps */
      const u = borne((t - .1)/(DESSIN - .25)); let reste = encre*(.35*u + .65*u*u*(3 - 2*u));
      for (const o of plume) {
        if (reste <= 0) break;
        const s = Math.min(o.l, reste), n = Math.max(1, Math.ceil(s/1.1));
        const P = Array.from({length: n + 1}, (_, k) => vit(point(o.P, o.S, s*k/n), t, amp*.8));
        ligne(P, o.w*(1 + .25*borne(1 - (reste - o.l)/22)));
        if (reste < o.l) { const q = P[n]; goutte(q[0], q[1], o.w*.95);
          for (let k = 1; k <= 3; k++) { const f = (t*2.3 + k/3) % 1, an = angle(q) + .5*f; goutte(q[0] + Math.cos(an)*(2 + 9*f), q[1] + Math.sin(an)*(2 + 9*f), (1 - f)*1.7); } }
        reste -= o.l;
      }
    } else {
      /* 2. il se tord dans le sens horaire ; 3. puis éclate et se recompose, seulement en anti-horaire */
      const k0 = doux(borne((t - DESSIN)/(ECLATE - DESSIN)));
      paires.forEach(({a, b, d, h}, i) => {
        const w01 = doux(borne((t - ECLATE - h*.15)/(POSE - ECLATE - .15))), envol = Math.sin(w01*Math.PI);
        const P0 = a.p.map(p => torsion(p, k0)), c0 = P0[4], a0 = angle(c0), r0 = Math.hypot(c0[0]-C[0], c0[1]-C[1]);
        let elan = d - (a0 - a.a) + (a0 - a.a > Math.PI ? tau : a0 - a.a < -Math.PI ? -tau : 0);
        if (elan > 0) elan -= tau;
        const ang = a0 + elan*w01, rad = mix(r0, b.r, w01) + envol*(2 + 9*h);
        const px = C[0] + Math.cos(ang)*rad, py = C[1] + Math.sin(ang)*rad, court = 1 - .62*envol;
        const P = P0.map((p, k) => {
          const q = b.p[k], va = tournerV(p[0]-c0[0], p[1]-c0[1], elan*w01), vb = tournerV(q[0]-b.c[0], q[1]-b.c[1], -elan*(1-w01));
          return vit([px + mix(va[0], vb[0], w01)*court, py + mix(va[1], vb[1], w01)*court], t, amp*(1 + envol + .6*k0*(1 - w01)));
        });
        ligne(P, mix(a.w, b.w, w01)*(1 + .65*envol));
        if (i % 3 === 0) { const jet = borne((t - ECLATE - h*.3)/.8); if (jet > 0 && jet < 1) goutte(C[0] + Math.cos(a0 - 1.8*jet)*(r0 + 17*Math.sin(jet*Math.PI)), C[1] + Math.sin(a0 - 1.8*jet)*(r0 + 13*Math.sin(jet*Math.PI)), 2.4*Math.sin(jet*Math.PI)); }
      });
    }
    /* les autres lettres se tracent pendant que le kouglof se désintègre, et arrivent en même temps que D A et G A */
    autres.forEach((o, i) => {
      const debutL = ECLATE + i/autres.length*.45, f = doux(borne((t - debutL)/(POSE - debutL))); if (f <= 0) return;
      const n = Math.max(1, Math.round(f*(o.P.length - 1)) + 1), P = o.P.slice(0, n).map(p => vit(p, t, amp*.8));
      ligne(P, 6.2);
      if (f < 1) goutte(P[n-1][0], P[n-1][1], 4.4);
    });
    rendre(mix(t > ECLATE && t < POSE ? 1.45 : .7, .45, calme));
  }
  let debut;
  const fin = () => { toile.remove(); h.classList.remove('joue'); };
  const pas = x => { debut ??= x; const t = (x - debut)/1000; if (t >= FIN) return fin(); image(t); requestAnimationFrame(pas); };
  image(0); requestAnimationFrame(pas);
  window.rejouerTitre = t => { image(t); return toile; };
})();

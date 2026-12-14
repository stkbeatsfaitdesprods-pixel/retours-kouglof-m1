/* au survol ou au clic, le logo prend son élan puis éclate comme le grand kouglof ; tant que le survol dure, les morceaux tournent
   en anti-horaire avec une traînée qui s'efface ; au départ de la souris, ils finissent leur tour et redessinent le kouglof */
(() => {
  const lien = document.querySelector('.marque'), D = window.KOUGLOF;
  if (!lien || !D || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const fixe = lien.querySelector('svg'), C = D.c, N = 46, tau = 2*Math.PI;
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
  const angle = p => Math.atan2(p[1]-C[1], p[0]-C[0]);
  const polaire = o => { o.c = o.p[4]; o.a = angle(o.c); o.r = Math.hypot(o.c[0]-C[0], o.c[1]-C[1]); return o; };
  const depart = morceaux(D.k, i => D.e[i]).map(polaire).sort((a, b) => a.a - b.a), arrivee = morceaux(D.d, () => 6.2).map(polaire).sort((a, b) => a.a - b.a);
  const tour = (de, a) => -(((de - a) % tau + tau) % tau);
  let decalage = 0, pire = 99;
  for (let k = 0; k < N; k++) { const m = Math.max(...depart.map((a, i) => -tour(a.a, arrivee[(i + k) % N].a))); if (m < pire) { pire = m; decalage = k; } }
  const hasard = i => { const x = Math.sin(i*127.1 + 3.7)*43758.5453; return x - Math.floor(x); };
  const tournerV = (x, y, g) => [x*Math.cos(g) - y*Math.sin(g), x*Math.sin(g) + y*Math.cos(g)];
  const paires = depart.map((a, i) => ({a, b: arrivee[(i + decalage) % N], h: hasard(i)}));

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
  function placer() {                        /* la toile se cale exactement sur le dessin du logo */
    const boite = fixe.getBBox(), r = fixe.getBoundingClientRect(), L = lien.getBoundingClientRect(), vb = fixe.viewBox.baseVal;
    const px = r.width/vb.width, u = boite.width*px/(x1 - x0);
    Object.assign(toile.style, {left: r.left - L.left + (boite.x - vb.x)*px - marge*u + 'px', top: r.top - L.top + (boite.y - vb.y)*px - marge*u + 'px', width: vue.w*u + 'px', height: vue.h*u + 'px'});
    const dpr = Math.min(3, devicePixelRatio || 1); toile.width = Math.round(vue.w*u*dpr); toile.height = Math.round(vue.h*u*dpr);
  }
  function image(p, rot = 0, sillage = 0) {
    m.setTransform(E, 0, 0, E, -vue.x*E, -vue.y*E); m.clearRect(vue.x, vue.y, vue.w, vue.h);
    m.lineCap = m.lineJoin = 'round'; m.strokeStyle = '#000';
    const eclat = doux(borne((p - .55)/.45));
    const tord = doux(borne(p/.3)), w = .5*doux(borne((p - .22)/.78));
    for (const [i, {a, b, h}] of paires.entries()) {
      const P0 = a.p.map(q => { const v = tournerV(q[0]-C[0], q[1]-C[1], .05*tord); return [C[0] + v[0], C[1] + v[1]]; });
      const c0 = P0[4], a0 = angle(c0), r0 = Math.hypot(c0[0]-C[0], c0[1]-C[1]), envol = Math.sin(w*Math.PI);
      const ang = a0 + tour(a0, b.a)*w + rot, rad = (mix(r0, b.r, w*.5) + envol*(1 + 6*h))*(1 + .14*eclat), px = C[0] + Math.cos(ang)*rad, py = C[1] + Math.sin(ang)*rad, court = 1 - .42*envol - .3*eclat;
      const ep = mix(a.w, b.w, w)*(1 + .5*envol - .2*eclat), seul = i % 2 ? 1 - eclat : 1;      /* la ronde est aérée : un morceau sur deux s'efface */
      /* un morceau sur quatre laisse derrière lui un tracé qui s'amincit jusqu'à disparaître */
      if (i % 8 === 0 && sillage > .01) for (let k = 0; k < 14; k++) {
        const t0 = ang + sillage*1.35*(1 - k/14), t1 = ang + sillage*1.35*(1 - (k + 1)/14); m.lineWidth = ep*(.15 + .75*(k + 1)/14);
        m.beginPath(); m.moveTo(C[0] + Math.cos(t0)*rad, C[1] + Math.sin(t0)*rad); m.lineTo(C[0] + Math.cos(t1)*rad, C[1] + Math.sin(t1)*rad); m.stroke(); }
      if (seul < .05) continue;
      m.lineWidth = ep*seul; m.beginPath();
      const g = rot + tour(a0, b.a)*0;
      P0.forEach((q, k) => { const [dx, dy] = tournerV(mix(q[0]-c0[0], b.p[k][0]-b.c[0], w)*court, mix(q[1]-c0[1], b.p[k][1]-b.c[1], w)*court, g), x = px + dx, y = py + dy; k ? m.lineTo(x, y) : m.moveTo(x, y); });
      m.stroke();
    }
    gl.bindTexture(gl.TEXTURE_2D, source); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, masque);
    const s = (.45 + .9*Math.sin(w*Math.PI)*(1 - .6*eclat))*E*2;
    passe(flou, source, cibles[0].f, masque.width, masque.height, false, [s/masque.width, 0]);
    passe(flou, cibles[0].t, cibles[1].f, masque.width, masque.height, false, [0, s/masque.height]);
    passe(seuil, cibles[1].t, null, toile.width, toile.height, true);
  }
  let p = 0, cible = 0, avant, tourne = false, ensuite = null, rot = 0, vitesse = 0, sillage = 0, retourDe = null;
  function pas(x) {
    const dt = Math.min(.034, (x - (avant ?? x))/1000); avant = x;
    p = cible > p ? Math.min(cible, p + dt/.85) : Math.max(cible, p - dt/.9);
    if (cible) {                                     /* survol : la ronde prend sa vitesse, toujours en anti-horaire */
      vitesse += (borne((p - .5)*2)*2.6 - vitesse)*Math.min(1, dt*4);
      rot -= vitesse*dt; sillage += (vitesse*.42 - sillage)*Math.min(1, dt*3);
    } else if (retourDe) {                           /* relâché : on finit le tour, les morceaux redessinent le kouglof */
      const u = doux(borne(1 - p/retourDe.p));
      rot = mix(retourDe.rot, -tau, u); sillage = retourDe.sillage*(1 - borne(u*1.6));
    }
    image(p, rot, sillage);
    if (p === 1 && ensuite) { const va = ensuite; ensuite = null; location.href = va; }
    if (cible || p > 0) return requestAnimationFrame(pas);
    tourne = false; rot = vitesse = sillage = 0; lien.classList.remove('vivant');
  }
  function aller(c) {
    if (c === cible) return;
    cible = c;
    if (!c) retourDe = {p: p || 1, rot: ((rot % tau) - tau) % tau, sillage};
    else { rot = rot % tau; vitesse = 0; retourDe = null; }
    if (tourne || (!c && !p)) return;
    if (!p) { placer(); image(0); lien.classList.add('vivant'); }
    tourne = true; avant = undefined; requestAnimationFrame(pas);
  }
  lien.addEventListener('pointerenter', () => aller(1));
  lien.addEventListener('pointerleave', () => { ensuite = null; aller(0); });
  lien.addEventListener('focus', () => aller(1)); lien.addEventListener('blur', () => aller(0));
  lien.addEventListener('click', ev => { if (p === 1 || ev.metaKey || ev.ctrlKey || ev.shiftKey) return; ev.preventDefault(); ensuite = lien.href; aller(1); });
  addEventListener('pageshow', () => { p = cible = rot = vitesse = sillage = 0; tourne = false; ensuite = null; lien.classList.remove('vivant'); });
  window.rejouerLogo = (x, r, s) => { placer(); lien.classList.add('vivant'); image(x, r, s); };
})();

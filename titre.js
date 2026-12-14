/* le titre : un kouglof se trace au pinceau, puis s'étale et écrit les mots */
(() => {
  const h = document.querySelector('h1.pinceau');
  if (!h || !window.TITRE || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const fixe = h.querySelector('svg.fixe'), scene = fixe.cloneNode(false);
  scene.setAttribute('class', 'scene'); h.append(scene); h.classList.add('joue');
  const chemins = TITRE.map(() => scene.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'path')));
  const borne = x => Math.min(1, Math.max(0, x));
  const doux = x => x < .5 ? 4*x*x*x : 1 - (-2*x + 2) ** 3 / 2;
  const sortie = x => 1 - (1 - x) ** 3;
  const mix = (a, b, t) => a + (b - a) * t;
  /* même pinceau que les dessins fixes : épaisseur qui respire, bords tremblés, bouts ronds */
  function pinceau(P, w, f) {
    const S = [0];
    for (let i = 1; i < P.length; i++) S.push(S[i-1] + Math.hypot(P[i][0]-P[i-1][0], P[i][1]-P[i-1][1]));
    const L = S[S.length-1];
    const larg = s => w/2 * (1 + .13*Math.sin(s/9 + f[0]) + .07*Math.sin(s/3.1 + f[1])) * (.86 + .14*Math.min(1, Math.min(s, L-s)/10));
    const trem = (s, k) => .28*Math.sin(s/2.3 + f[k]) + .16*Math.sin(s/1.1 + f[k+1]);
    const G = [], D = [], Nn = [];
    P.forEach((p, i) => {
      const a = P[Math.max(0, i-1)], b = P[Math.min(P.length-1, i+1)], dx = b[0]-a[0], dy = b[1]-a[1], d = Math.hypot(dx, dy) || 1;
      const nx = -dy/d, ny = dx/d, hw = larg(S[i]); Nn.push([nx, ny]);
      G.push([p[0] + nx*(hw + trem(S[i],2)), p[1] + ny*(hw + trem(S[i],2))]);
      D.push([p[0] - nx*(hw + trem(S[i],3)), p[1] - ny*(hw + trem(S[i],3))]);
    });
    const bout = (p, n, r) => { const a0 = Math.atan2(n[1], n[0]); return Array.from({length: 9}, (_, k) => { const a = a0 - Math.PI*(k+1)/10; return [p[0] + r*Math.cos(a), p[1] + r*Math.sin(a)]; }); };
    const dern = P.length - 1;
    const poly = [...G, ...bout(P[dern], Nn[dern], larg(L)), ...D.reverse(), ...bout(P[0], [-Nn[0][0], -Nn[0][1]], larg(0))];
    return 'M' + poly.map(q => q[0].toFixed(2) + ' ' + q[1].toFixed(2)).join('L') + 'Z';
  }
  const TRACE = 1.5, PAUSE = .35, ETALE = 1.25, DECAL = .45, FIN = TRACE + PAUSE + DECAL + ETALE;
  const vb = scene.viewBox.baseVal, cx = vb.x + vb.width/2, cy = 35;
  const NK = 1 + Math.max(...TITRE.map(s => s.k));
  function image(t) {
    TITRE.forEach((s, i) => {
      const trace = sortie(borne((t - s.k/NK * TRACE*.72) / (TRACE*.28)));
      const u = doux(borne((t - TRACE - PAUSE - s.d*DECAL) / ETALE));
      if (trace <= 0) { chemins[i].setAttribute('d', ''); return; }
      const N = s.a.p.length, n = Math.max(2, Math.round(trace * N));
      const creux = Math.sin(u * Math.PI);                       /* 0 au départ et à l'arrivée, 1 au milieu */
      const souffle = 1 + .035*Math.sin(borne((t - TRACE*.8) / (PAUSE + TRACE*.2)) * Math.PI);
      let P = (u ? s.a.p : s.a.p.slice(0, n)).map((p, k) => {
        const q = s.b.p[k], ax = cx + (p[0]-cx)*souffle, ay = cy + (p[1]-cy)*souffle;
        return [mix(ax, q[0], u), mix(ay, q[1], u)];
      });
      if (u > 0 && u < 1) {
        /* la pâte se ramasse en gouttes, tourne, puis s'étire en lettres */
        const mx = P.reduce((a, p) => a + p[0], 0)/P.length, my = P.reduce((a, p) => a + p[1], 0)/P.length;
        const g = 1 - .68*creux, ang = .55*creux, c = Math.cos(ang), sn = Math.sin(ang);
        const X = cx + (mx-cx)*c - (my-cy)*sn*1.6, Y = cy + (mx-cx)*sn*.35 + (my-cy)*c;
        P = P.map(p => [X + (p[0]-mx)*g, Y + (p[1]-my)*g]);
      }
      chemins[i].setAttribute('d', pinceau(P, mix(s.a.w, s.b.w, u) * (1 + .6*creux), u < .5 ? s.a.f : s.b.f));
    });
  }
  let debut;
  const pas = m => { debut ??= m; const t = (m - debut)/1000; image(Math.min(t, FIN)); if (t < FIN) requestAnimationFrame(pas); };
  image(0); requestAnimationFrame(pas);
  window.rejouerTitre = image;
})();

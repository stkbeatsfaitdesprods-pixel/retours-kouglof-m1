/* le titre : un seul trait dessine le kouglof, puis se déroule pour écrire D A et G A ;
   les autres lettres se tracent une à une */
(() => {
  const h = document.querySelector('h1.pinceau');
  if (!h || !window.TITRE || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const fixe = h.querySelector('svg.fixe'), scene = fixe.cloneNode(false);
  scene.setAttribute('class', 'scene'); h.append(scene); h.classList.add('joue');
  const chemin = () => scene.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'path'));
  const G = TITRE.g, A = TITRE.a, cg = G.map(chemin), ca = A.map(chemin);
  const borne = x => Math.min(1, Math.max(0, x));
  const doux = x => x < .5 ? 4*x*x*x : 1 - (-2*x + 2) ** 3 / 2;
  const mix = (a, b, t) => a + (b - a) * t;
  const long = P => P.reduce((s, p, i) => i ? s + Math.hypot(p[0]-P[i-1][0], p[1]-P[i-1][1]) : 0, 0);

  /* un trait au pinceau : bords légèrement tremblés, bouts ronds ; P = [[x, y, largeur]] */
  function brosse(P, f) {
    if (P.length < 2) return '';
    const S = [0];
    for (let i = 1; i < P.length; i++) S.push(S[i-1] + Math.hypot(P[i][0]-P[i-1][0], P[i][1]-P[i-1][1]));
    const demi = i => P[i][2]/2 * (1 + .09*Math.sin(S[i]/9 + f) + .05*Math.sin(S[i]/3.1 + 2*f));
    const trem = (i, k) => .24*Math.sin(S[i]/2.3 + k) + .13*Math.sin(S[i]/1.1 + 2*k);
    const g = [], d = [], N = [];
    let dernier = [0, 1];
    P.forEach((p, i) => {
      const a = P[Math.max(0, i-2)], b = P[Math.min(P.length-1, i+2)], dx = b[0]-a[0], dy = b[1]-a[1], l = Math.hypot(dx, dy);
      const n = l > .01 ? [-dy/l, dx/l] : dernier; dernier = n; N.push(n);
      const w = demi(i);
      g.push([p[0] + n[0]*(w + trem(i, f)), p[1] + n[1]*(w + trem(i, f))]);
      d.push([p[0] - n[0]*(w + trem(i, f+2)), p[1] - n[1]*(w + trem(i, f+2))]);
    });
    const bout = (p, n, r) => { const a0 = Math.atan2(n[1], n[0]); return Array.from({length: 9}, (_, k) => { const a = a0 - Math.PI*(k+1)/10; return [p[0] + r*Math.cos(a), p[1] + r*Math.sin(a)]; }); };
    const z = P.length - 1;
    const poly = [...g, ...bout(P[z], N[z], demi(z)), ...d.reverse(), ...bout(P[0], [-N[0][0], -N[0][1]], demi(0))];
    return 'M' + poly.map(q => q[0].toFixed(2) + ' ' + q[1].toFixed(2)).join('L') + 'Z';
  }
  /* les liaisons (largeur nulle) coupent le trait en morceaux */
  function morceaux(P, f) {
    let d = '', run = [];
    for (const p of P) { if (p[2] > .15) run.push(p); else { d += brosse(run, f); run = []; } }
    return d + brosse(run, f);
  }

  const DESSIN = 1.6, DEPART = 1.75, PAS = .24, DUREE = 1.25, ECRIT = DEPART + 1.2, PLUME = 2.0;
  const FIN = Math.max(DEPART + 3*PAS + DUREE, ECRIT + PLUME);
  const nv = G.map(P => P.filter(p => p[2] > .15).length), totalG = nv.reduce((a, b) => a + b);
  const la = A.map(long), totalA = la.reduce((a, b) => a + b);

  /* un seul fil par groupe : le morceau de kouglof, une boucle de liaison, puis la lettre */
  const fils = G.map((P, g) => {
    const a = P.map(p => [p[0], p[1], p[2]]), b = P.map(p => [p[3], p[4], p[5]]);
    const dir = (p, q) => { const l = Math.hypot(q[0]-p[0], q[1]-p[1]) || 1; return [(q[0]-p[0])/l, (q[1]-p[1])/l]; };
    const fin = a[a.length-1], deb = b[0], ta = dir(a[a.length-8], fin), tb = dir(deb, b[7]);
    const d = Math.hypot(deb[0]-fin[0], deb[1]-fin[1]), f = 12 + d*.45;
    const c1 = [fin[0] + ta[0]*f, fin[1] + ta[1]*f], c2 = [deb[0] - tb[0]*f, deb[1] - tb[1]*f];
    const pont = Array.from({length: 70}, (_, i) => { const t = (i+1)/71, m = 1-t;
      return [m*m*m*fin[0] + 3*m*m*t*c1[0] + 3*m*t*t*c2[0] + t*t*t*deb[0], m*m*m*fin[1] + 3*m*m*t*c1[1] + 3*m*t*t*c2[1] + t*t*t*deb[1], mix(3.9, 5.4, t)]; });
    const tout = [...a, ...pont, ...b], S = [0];
    for (let i = 1; i < tout.length; i++) S.push(S[i-1] + Math.hypot(tout[i][0]-tout[i-1][0], tout[i][1]-tout[i-1][1]));
    return {tout, S, la: S[a.length-1], lb: S[a.length + pont.length], fin: S[S.length-1]};
  });
  function image(t) {
    /* 1. la plume dessine le kouglof d'un seul élan */
    let reste = Math.round(doux(borne(t / DESSIN)) * totalG);
    /* 2. puis le fil se dévide : la tête écrit la lettre pendant que la queue quitte le kouglof */
    fils.forEach((F, g) => {
      let vus = Math.max(0, Math.min(nv[g], reste)); reste -= vus;
      const v = borne((t - DEPART - g*PAS) / DUREE);
      let pts = [];
      if (!v) { for (let k = 0; k < G[g].length; k++) { const p = G[g][k]; if (p[2] > .15 && vus-- <= 0) break; pts.push(p); } }
      else {
        const tete = mix(F.la, F.fin, doux(v)), queue = mix(0, F.lb, doux(borne(v*1.12 - .12)));
        pts = F.tout.filter((p, i) => F.S[i] >= queue - .01 && F.S[i] <= tete + .01);
      }
      cg[g].setAttribute('d', morceaux(pts, g*1.7 + .4));
    });
    /* 3. les autres lettres, trait après trait */
    let encre = borne((t - ECRIT) / PLUME) * totalA;
    A.forEach((P, i) => {
      const f = borne(encre / la[i]); encre -= la[i];
      const n = f > 0 ? Math.max(2, Math.round(f * P.length)) : 0;
      ca[i].setAttribute('d', brosse(P.slice(0, n).map(p => [p[0], p[1], 6.2]), i*2.3));
    });
  }
  let debut;
  const pas = m => { debut ??= m; const t = (m - debut)/1000; image(Math.min(t, FIN)); if (t < FIN) requestAnimationFrame(pas); };
  image(0); requestAnimationFrame(pas);
  window.rejouerTitre = image;
})();

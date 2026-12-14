/* les mots en écriture sont des dessins (tracés en Playground) : même lettrage partout, sans fichier de police en ligne */
(() => {
  const T = window.TRACES;
  if (!T) return;
  const NS = 'http://www.w3.org/2000/svg';
  const morceaux = mot => mot.split(/\s+/).filter(Boolean);
  const connu = mot => morceaux(mot).length && morceaux(mot).every(m => T.mots[m]);
  /* mêmes mesures qu'un canvas, lues sur le dessin */
  window.mesurer = (g, mot) => {
    if (!connu(mot)) return g.measureText(mot);
    const k = parseFloat(g.font.match(/[\d.]+px/)[0]) / 1000;
    let x = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    morceaux(mot).forEach((m, i) => {
      const t = T.mots[m]; if (i) x += T.esp;
      x0 = Math.min(x0, x + t.b[0]); x1 = Math.max(x1, x + t.b[2]); y0 = Math.min(y0, t.b[1]); y1 = Math.max(y1, t.b[3]); x += t.w;
    });
    return {width: x*k, actualBoundingBoxLeft: -x0*k, actualBoundingBoxRight: x1*k, actualBoundingBoxAscent: -y0*k, actualBoundingBoxDescent: y1*k};
  };
  window.ecrire = (g, mot, x, y) => {
    if (!connu(mot)) return g.fillText(mot, x, y);
    const k = parseFloat(g.font.match(/[\d.]+px/)[0]) / 1000;
    g.save(); g.translate(x, y); g.scale(k, k);
    morceaux(mot).forEach(m => { g.fill(new Path2D(T.mots[m].d)); g.translate(T.mots[m].w + T.esp, 0); });
    g.restore();
  };
  const dessin = mot => {
    const t = T.mots[mot], el = document.createElement('mot-t'), cache = document.createElement('mot-v'), ancre = document.createElement('mot-a');
    const svg = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
    el.style.width = t.w/1000 + 'em';
    cache.textContent = mot;
    svg.setAttribute('viewBox', `0 -1000 ${t.w} 1000`); svg.setAttribute('aria-hidden', 'true');
    svg.style.width = t.w/1000 + 'em'; p.setAttribute('d', t.d);
    svg.append(p); ancre.append(svg); el.append(cache, ancre);
    return el;
  };
  const passer = racine => {
    const w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT), textes = [];
    let n;
    while ((n = w.nextNode())) {
      const p = n.parentElement;
      if (!p || !n.textContent.trim() || p.closest('mot-v,script,style,title,template')) continue;
      if (getComputedStyle(p).fontFamily.includes('Playground')) textes.push(n);
    }
    textes.forEach(n => n.replaceWith(...n.textContent.split(/(\s+)/).filter(Boolean).map(m => T.mots[m] ? dessin(m) : document.createTextNode(m))));
  };
  passer(document.body);
  /* Safari peut lancer ce script avant que la feuille de style soit lue : on repasse ensuite, puis on remet en page */
  const repasser = () => { passer(document.body); dispatchEvent(new Event('resize')); };
  addEventListener('load', repasser); addEventListener('pageshow', repasser); document.fonts.ready.then(repasser);
  new MutationObserver(es => es.forEach(e => e.addedNodes.forEach(n => {
    const r = n.nodeType === 1 ? n : n.parentElement;
    if (r && r.isConnected && !r.closest('mot-t')) passer(r);
  }))).observe(document.body, {childList: true, subtree: true});
})();

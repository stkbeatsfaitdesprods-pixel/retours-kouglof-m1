const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tous = s => [...document.querySelectorAll(s)];

const io = new IntersectionObserver(es => {
  let n = 0;
  es.forEach(e => { if (!e.isIntersecting) return; e.target.style.setProperty('--d', Math.min(n++, 6) * 60 + 'ms'); e.target.classList.add('vu'); io.unobserve(e.target); });
}, { rootMargin: '0px 0px -6% 0px' });
tous('.rv,.rideau').forEach(el => io.observe(el));

/* filtre par personne */
const filtre = document.querySelector('.filtre');
const filtrer = qui => {
  filtre.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.qui === qui));
  tous('.fiche').forEach(f => { f.hidden = !!qui && !f.dataset.eleves.split(' ').includes(qui); });
  tous('.fiche:not([hidden]) .rv, .fiche:not([hidden]) .rideau').forEach(el => el.classList.add('vu'));
};
filtre?.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  document.startViewTransition && !calme ? document.startViewTransition(() => filtrer(b.dataset.qui)) : filtrer(b.dataset.qui);
});

/* carrousel : tourne toujours, ralentit sous la souris, le prénom suit le pointeur */
const car = document.querySelector('.carrousel');
if (car) {
  const piste = car.querySelector('.piste'), puce = document.querySelector('.etiquette');
  [...piste.children].forEach(a => { const c = a.cloneNode(true); c.tabIndex = -1; c.setAttribute('aria-hidden', 'true'); piste.append(c); });
  const NORMAL = calme ? 0 : 70, LENT = calme ? 0 : 16;
  let x = 0, v = NORMAL, cible = NORMAL, avant = performance.now(), mx = 0, my = 0, px = 0, py = 0, sous = null;
  const tour = t => {
    const dt = Math.min(t - avant, 50) / 1000; avant = t;
    v += (cible - v) * Math.min(1, dt * 5);
    const moitie = piste.scrollWidth / 2;
    if (moitie) x = (x + v * dt) % moitie;
    piste.style.transform = `translate3d(${-x}px,0,0)`;
    px += (mx - px) * Math.min(1, dt * 14); py += (my - py) * Math.min(1, dt * 14);
    puce.style.transform = `translate3d(${px + 16}px,${py + 16}px,0)`;
    requestAnimationFrame(tour);
  };
  requestAnimationFrame(tour);
  const nommer = () => {
    const a = document.elementFromPoint(mx, my)?.closest('.carrousel a');
    if (a !== sous) { sous = a; if (a) puce.textContent = a.dataset.nom; puce.classList.toggle('la', !!a); }
  };
  car.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse') return; cible = LENT; mx = px = e.clientX; my = py = e.clientY; });
  car.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; mx = e.clientX; my = e.clientY; nommer(); });
  car.addEventListener('pointerleave', () => { cible = NORMAL; sous = null; puce.classList.remove('la'); });
  setInterval(() => sous && nommer(), 150);
  addEventListener('scroll', () => sous && nommer(), { passive: true });
  car.addEventListener('click', e => {
    const a = e.target.closest('a'); if (!a) return;
    e.preventDefault();
    filtrer('');
    const f = document.getElementById(a.hash.slice(1));
    f.scrollIntoView({ behavior: calme ? 'auto' : 'smooth' });
  });
}

/* image agrandie : un clic à côté ferme */
const vis = document.querySelector('.visionneuse'), grand = vis.querySelector('img');
let serie = [], n = 0;
const voir = () => { grand.src = serie[n].src; grand.alt = serie[n].alt; vis.querySelectorAll('.prec,.suiv').forEach(b => b.hidden = serie.length < 2); };
const aller = s => { n = (n + s + serie.length) % serie.length; voir(); };
document.addEventListener('click', e => {
  const p = e.target.closest('.ph'); if (!p) return;
  serie = [...p.closest('.visuel').querySelectorAll('.ph img')]; n = serie.indexOf(p.querySelector('img')); voir(); vis.showModal();
});
vis.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b) +b.dataset.a ? aller(+b.dataset.a) : vis.close();
  else if (e.target !== grand) vis.close();
});
vis.addEventListener('keydown', e => { if (e.key === 'ArrowRight') aller(1); if (e.key === 'ArrowLeft') aller(-1); });

/* retour détaillé */
const det = document.querySelector('.detail'), dedans = det.querySelector('.dedans');
document.addEventListener('click', e => {
  const b = e.target.closest('.voir'); if (!b) return;
  dedans.replaceChildren(b.nextElementSibling.content.cloneNode(true)); det.showModal(); dedans.scrollTop = 0;
});
det.addEventListener('click', e => { if (e.target === det || e.target.closest('.croix')) det.close(); });

/* en forçant le défilement : en bas, section suivante ; en haut, section précédente */
const suivante = document.querySelector('.suivante'), precedente = document.querySelector('.precedente');
const SEUIL = 700;
let force = 0, sens = 0, dernier = 0, arme = false, parti = false, retombe, doigt = null;
const bord = d => d > 0 ? innerHeight + scrollY >= document.documentElement.scrollHeight - 3 : scrollY <= 2;
const jauger = () => {
  const p = Math.min(1, force / SEUIL);
  suivante.style.setProperty('--p', sens > 0 ? p : 0);
  precedente.style.setProperty('--p', sens < 0 ? p : 0);
  precedente.classList.toggle('la', sens < 0 && p > .04);
};
const raz = () => { force = 0; jauger(); };
const pousser = (d, s) => {
  if (parti || document.querySelector('dialog[open]')) return;
  if (s !== sens) { sens = s; force = 0; }
  force = Math.max(0, force + d * s); jauger();
  clearTimeout(retombe); retombe = setTimeout(raz, 600);
  if (force >= SEUIL) {
    parti = true;
    if (s < 0) sessionStorage.setItem('parLeBas', '1');
    setTimeout(() => location.assign(s > 0 ? suivante.href : precedente.href), 180);
  }
};
addEventListener('wheel', e => {
  const s = Math.sign(e.deltaY), t = performance.now(), nouveau = t - dernier > 160 || s !== sens; dernier = t;
  if (!s) return;
  if (!bord(s)) { arme = false; sens = s; raz(); return; }
  if (nouveau) arme = true;              // l'élan qui a mené au bord ne compte pas
  sens = sens || s;
  if (arme) pousser(Math.max(-120, Math.min(120, e.deltaY)), s);
}, { passive: true });
addEventListener('touchstart', e => { doigt = e.touches[0].clientY; arme = true; }, { passive: true });
addEventListener('touchmove', e => {
  if (doigt === null) return;
  const y = e.touches[0].clientY, d = doigt - y; doigt = y;
  if (d && bord(Math.sign(d))) pousser(d * 2.2, Math.sign(d));
}, { passive: true });
addEventListener('pageshow', () => { parti = false; arme = false; raz(); });
/* venu d'en bas : on arrive au pied de la section, pour continuer à remonter */
if (sessionStorage.getItem('parLeBas')) {
  sessionStorage.removeItem('parLeBas');
  const enBas = () => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
  enBas(); addEventListener('load', enBas);
}
/* titres en capitales */
const majuscules = racine => racine.querySelectorAll('h2,h3').forEach(h => {
  const t = h.textContent.replace(/[^\p{L}]/gu, '');
  if (t && t === t.toUpperCase()) h.classList.add('maj');
});
majuscules(document);
new MutationObserver(() => majuscules(document.querySelector('.detail') || document)).observe(document.body, { childList: true, subtree: true });

/* titres des affiches : largeur ajustée à la colonne, centrage sur la hauteur d'x */
(() => {
  const poser = () => document.querySelectorAll('.poster').forEach(po => {
    const h = po.querySelector('h1'), lignes = [...h.querySelectorAll('.lg')];
    const etroit = matchMedia('(max-width:860px)').matches;
    lignes.forEach(l => l.querySelector('.base') || l.append(Object.assign(document.createElement('i'), {className: 'base'})));
    h.style.fontSize = '200px'; h.style.top = '0px';
    const large = Math.max(...lignes.map(l => l.offsetWidth));
    let corps = 200 * (po.clientWidth * (etroit ? .84 : .66)) / large;
    corps = Math.min(corps, po.clientHeight * (etroit ? .3 : .52), 360);
    h.style.fontSize = corps + 'px';
    const g = document.createElement('canvas').getContext('2d');
    g.font = corps + 'px ' + getComputedStyle(h).fontFamily;
    /* vraie hauteur d'x : lue sur des lettres rondes et droites, pas sur le x, qui déborde dans cette écriture */
    const hx = ['o', 'u', 'n', 'e'].map(c => g.measureText(c).actualBoundingBoxAscent).sort((a, b) => a - b);
    const x = (hx[1] + hx[2]) / 2;
    po.dataset.x = x;
    /* centrage sur l'encre réelle de chaque ligne, paraphes compris */
    lignes.forEach(l => {
      const m = g.measureText(l.textContent);
      l.style.left = (m.width / 2 - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2) + 'px';
    });
    const base = l => { const b = l.querySelector('.base'); let y = 0; for (let n = b; n && n !== h; n = n.offsetParent) y += n.offsetTop; return y; };
    const milieu = (base(lignes[0]) - x + base(lignes[lignes.length - 1])) / 2;
    h.style.top = (po.clientHeight * .5 - milieu) + 'px';
  });
  const montrer = () => { poser(); document.querySelectorAll('.poster').forEach(p => p.classList.add('pret')); };
  Promise.all([document.fonts.load('200px Playground'), document.fonts.load('200px "Pinyon Script"'), document.fonts.ready]).then(montrer, montrer);
  setTimeout(montrer, 2500); addEventListener('resize', poser); addEventListener('pageshow', () => document.fonts.ready.then(poser));
})();

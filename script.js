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

/* en forçant le défilement en bas de page, on passe à la section suivante */
const suivante = document.querySelector('.suivante');
const SEUIL = 700;
let force = 0, dernier = 0, arme = false, parti = false, retombe, doigt = null;
const enBas = () => innerHeight + scrollY >= document.documentElement.scrollHeight - 3;
const jauger = () => suivante.style.setProperty('--p', Math.min(1, force / SEUIL));
const pousser = d => {
  if (parti || document.querySelector('dialog[open]')) return;
  force = Math.max(0, force + d); jauger();
  clearTimeout(retombe); retombe = setTimeout(() => { force = 0; jauger(); }, 600);
  if (force >= SEUIL) { parti = true; setTimeout(() => location.assign(suivante.href), 180); }
};
addEventListener('wheel', e => {
  const t = performance.now(), nouveau = t - dernier > 160; dernier = t;
  if (!enBas()) { arme = false; force = 0; jauger(); return; }
  if (nouveau) arme = true;              // l'élan qui a mené en bas ne compte pas
  if (arme) pousser(Math.max(-120, Math.min(120, e.deltaY)));
}, { passive: true });
addEventListener('touchstart', e => { doigt = enBas() ? e.touches[0].clientY : null; }, { passive: true });
addEventListener('touchmove', e => { if (doigt === null) return; const y = e.touches[0].clientY; pousser((doigt - y) * 2.2); doigt = y; }, { passive: true });
addEventListener('pageshow', () => { parti = false; force = 0; arme = false; jauger(); });

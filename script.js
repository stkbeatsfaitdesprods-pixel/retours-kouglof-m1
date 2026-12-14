const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tous = s => [...document.querySelectorAll(s)];

const io = new IntersectionObserver(es => {
  let n = 0;
  es.forEach(e => { if (!e.isIntersecting) return; e.target.style.setProperty('--d', Math.min(n++, 6) * 60 + 'ms'); e.target.classList.add('vu'); io.unobserve(e.target); });
}, { rootMargin: '0px 0px -6% 0px' });
devoile.then(() => tous('.rv,.rideau').forEach(el => io.observe(el)));

/* passage d'une page à l'autre : le fond sombre prend tout l'écran, puis s'en va */
const racine = document.documentElement;
const passer = window.aller = (url, sens = 1, depart) => {
  if (calme) return location.assign(url);
  if (document.querySelector('.voile')) return;
  const v = document.createElement('div'); v.className = 'voile';
  if (depart) {                                    /* il part du bloc qu'on est en train de pousser, sans saut */
    const r = depart.getBoundingClientRect(), c = depart.cloneNode(true);
    c.style.height = r.height + 'px'; c.style.minHeight = '0';
    v.append(c); document.body.append(v);
    const o = { duration: 650, easing: 'cubic-bezier(.76,0,.24,1)', fill: 'forwards' };
    const haut = sens > 0 ? r.top : r.bottom - innerHeight;
    v.animate([{ transform: `translateY(${haut}px)` }, { transform: 'none' }], o);
    c.animate([{ transform: 'none', opacity: 1 }, { transform: `translateY(${(innerHeight - r.height) / 2}px)`, opacity: 0 }], o);
  } else {
    document.body.append(v);
    v.animate([{ transform: `translateY(${sens * 100}%)` }, { transform: 'none' }], { duration: 550, easing: 'cubic-bezier(.76,0,.24,1)', fill: 'forwards' });
  }
  sessionStorage.setItem('voile', sens > 0 ? 'bas' : 'haut');
  fetch(url).catch(() => {});
  setTimeout(() => location.assign(url), 660);
};
if (racine.classList.contains('arrive')) {
  const images = tous('.poster img, .ouverture img').map(i => i.decode().catch(() => {}));
  Promise.race([Promise.all([document.fonts.ready, ...images]), new Promise(r => setTimeout(r, 1200))]).then(() => requestAnimationFrame(() => {
    racine.classList.add('leve');
    setTimeout(devoiler, 250);
    setTimeout(() => racine.classList.remove('arrive', 'leve', 'bas', 'haut'), 900);
  }));
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]');
  if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const u = new URL(a.href);
  if (u.origin !== location.origin || !u.pathname.endsWith('.html') || u.pathname === location.pathname) return;
  e.preventDefault(); passer(a.href);
});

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
  let prise = null, glisse = false;
  const tour = t => {
    const dt = Math.min(t - avant, 50) / 1000; avant = t;
    const moitie = piste.scrollWidth / 2;
    if (!prise) {                                   /* après un lancer, l'élan retombe en douceur vers l'allure normale */
      v += (cible - v) * Math.min(1, dt * (Math.abs(v - cible) > 120 ? 2.2 : 5));
      x += v * dt;
    }
    if (moitie) x = ((x % moitie) + moitie) % moitie;
    piste.style.transform = `translate3d(${-x}px,0,0)`;
    px += (mx - px) * Math.min(1, dt * 14); py += (my - py) * Math.min(1, dt * 14);
    puce.style.transform = `translate3d(${px + 14}px,${py + 16}px,0)`;
    requestAnimationFrame(tour);
  };
  requestAnimationFrame(tour);
  /* on attrape les affiches et on les tire ou on les lance, dans les deux sens */
  car.addEventListener('dragstart', e => e.preventDefault());
  car.addEventListener('pointerdown', e => { if (e.button) return; prise = { id: e.pointerId, x: e.clientX, d: e.clientX, t: e.timeStamp, v: 0 }; glisse = false; v = 0; });
  addEventListener('pointermove', e => {
    if (!prise || e.pointerId !== prise.id) return;
    const d = e.clientX - prise.x, dt = Math.max(8, e.timeStamp - prise.t) / 1000;
    if (!glisse && Math.abs(e.clientX - prise.d) > 6) { glisse = true; car.classList.add('tire'); puce.classList.remove('la'); }
    x -= d; prise.v = prise.v * .4 + (-d / dt) * .6; prise.x = e.clientX; prise.t = e.timeStamp;
  });
  const lacher = e => {
    if (!prise || e.pointerId !== prise.id) return;
    v = e.timeStamp - prise.t > 90 ? 0 : Math.max(-4000, Math.min(4000, prise.v));
    prise = null; car.classList.remove('tire');
  };
  addEventListener('pointerup', lacher); addEventListener('pointercancel', lacher);
  /* pavé tactile ou molette horizontale : les affiches suivent les doigts */
  car.addEventListener('wheel', e => {
    const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
    if (Math.abs(dx) <= Math.abs(e.shiftKey ? 0 : e.deltaY)) return;
    e.preventDefault(); x += dx; v = cible;
  }, { passive: false });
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
    if (glisse) { glisse = false; return; }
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
    passer(s > 0 ? suivante.href : precedente.href, s, s > 0 ? suivante : null);
  }
};
addEventListener('wheel', e => {
  const s = Math.sign(e.deltaY), t = performance.now(), nouveau = t - dernier > 160 || s !== sens; dernier = t;
  if (!s || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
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
addEventListener('pageshow', e => {
  parti = false; arme = false; raz();
  if (e.persisted) { tous('.voile').forEach(v => v.remove()); sessionStorage.removeItem('voile'); racine.classList.remove('arrive', 'leve', 'bas', 'haut'); devoiler(); }
});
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
  const montrer = () => { poser(); devoile.then(() => requestAnimationFrame(() => document.querySelectorAll('.poster').forEach(p => p.classList.add('pret')))); };
  Promise.all([document.fonts.load('200px Playground'), document.fonts.load('200px "Pinyon Script"'), document.fonts.ready]).then(montrer, montrer);
  setTimeout(montrer, 2500); addEventListener('resize', poser); addEventListener('pageshow', () => document.fonts.ready.then(poser));
})();

/* la recette se tape lettre à lettre, s'efface, passe au conseil suivant */
(() => {
  const r = document.querySelector('.recette'); if (!r || calme) return;
  const lignes = r.dataset.lignes.split('|'), mot = r.querySelector('span');
  let n = 0, k = 0, sens = 1;
  const frappe = () => {
    const t = lignes[n]; k += sens; mot.textContent = t.slice(0, k);
    let dans = sens > 0 ? 55 + Math.random() * 70 : 28;
    if (sens > 0 && k >= t.length) { sens = -1; dans = 1700; }
    else if (sens < 0 && k <= 0) { sens = 1; n = (n + 1) % lignes.length; dans = 260; }
    setTimeout(frappe, dans);
  };
  mot.textContent = ''; devoile.then(() => setTimeout(frappe, 500));
})();

/* titres : 12 px entre le bas réel du mot rouge, boucles comprises, et le haut des noms */
(() => {
  const g = document.createElement('canvas').getContext('2d');
  const marque = el => el.querySelector('.base') || el.insertBefore(Object.assign(document.createElement('i'), {className: 'base'}), el.firstChild);
  /* le point le plus bas du mot, mesuré seulement au-dessus des noms : une boucle plus loin ne creuse pas l'écart */
  const creux = (mot, police, large) => {
    const c = document.createElement('canvas'), h = c.getContext('2d', {willReadFrequently: true});
    const corps = parseFloat(police), marge = corps*.4;
    h.font = police; c.width = Math.ceil(h.measureText(mot).width + marge*2); c.height = Math.ceil(corps*2);
    h.font = police; h.fillText(mot, marge, corps);
    const d = h.getImageData(0, 0, Math.min(c.width, Math.ceil(large + marge)), c.height).data, w = d.length/4/c.height;
    for (let y = c.height - 1; y > corps; y--) for (let x = 0; x < w; x++) if (d[(y*w + x)*4 + 3] > 90) return y - corps;
    return 0;
  };
  const bord = (mot, police) => {
    const c = document.createElement('canvas'), h = c.getContext('2d', {willReadFrequently: true});
    const corps = parseFloat(police), marge = Math.ceil(corps*.5);
    c.width = Math.ceil(corps*1.5) + marge; c.height = Math.ceil(corps*2);
    h.font = police; h.fillText(mot, marge, corps);
    const d = h.getImageData(0, 0, c.width, c.height).data;
    for (let x = 0; x < c.width; x++) for (let y = 0; y < c.height; y++) if (d[(y*c.width + x)*4 + 3] > 90) return x - marge;
    return 0;
  };
  const caler = t => {
    const fond = t.querySelector('.fond'), devant = t.querySelector('.devant');
    const a = marque(fond), b = marque(devant);
    if (!t.offsetParent && !t.getClientRects().length) return;
    const y = i => { let v = 0; for (let n = i; n && n !== t; n = n.offsetParent) v += n.offsetTop; return v; };
    const f = getComputedStyle(fond); g.font = f.fontSize + ' ' + f.fontFamily;
    const bas = creux(fond.textContent, g.font, devant.offsetWidth);
    /* le C de cette écriture paraît rentré : on ramène son encre au bord des noms */
    if (fond.textContent[0] === 'C') fond.style.marginLeft = -bord(fond.textContent, g.font) + 'px';
    const s = getComputedStyle(devant); g.font = s.fontWeight + ' ' + s.fontSize + ' ' + s.fontFamily;
    const cap = g.measureText('H').actualBoundingBoxAscent;
    const ecart = y(a) + bas + 12 + cap - y(b), marge = parseFloat(devant.style.marginTop) || 0;
    if (Math.abs(ecart) > .5) devant.style.marginTop = (marge + ecart) + 'px';
  };
  const suivi = new ResizeObserver(es => es.forEach(e => caler(e.target)));
  const prendre = () => tous('.titre').forEach(t => { suivi.observe(t); caler(t); });
  prendre(); document.fonts.ready.then(prendre); addEventListener('resize', prendre);
  new MutationObserver(prendre).observe(document.querySelector('.detail .dedans'), { childList: true });
  addEventListener('click', () => requestAnimationFrame(prendre));
})();

/* bandeau du bas : lent en permanence ; il n'accélère que pendant qu'on force pour passer à la page suivante */
(() => {
  let x = 0, m = 1, avant = performance.now();
  const tour = t => {
    const dt = Math.min(t - avant, 50) / 1000; avant = t;
    const rubans = tous('.ruban');
    if (rubans.length && !calme) {
      const cible = 1 + (+rubans[0].closest('.suivante').style.getPropertyValue('--p') || 0) * 40;
      m += (cible - m) * Math.min(1, dt * (cible > m ? 3.5 : 1.6));
      const demi = rubans[0].scrollWidth / 2;
      if (demi) { x = (x + demi / 90 * m * dt) % demi; rubans.forEach(el => el.style.transform = `translate3d(${-x}px,0,0)`); }
    }
    requestAnimationFrame(tour);
  };
  requestAnimationFrame(tour);
})();

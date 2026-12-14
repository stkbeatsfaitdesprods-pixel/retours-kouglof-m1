const io = new IntersectionObserver(es => {
  let n = 0;
  es.forEach(e => { if (!e.isIntersecting) return; e.target.style.setProperty('--d', Math.min(n++, 6) * 55 + 'ms'); e.target.classList.add('vu'); io.unobserve(e.target); });
}, { rootMargin: '0px 0px -6% 0px' });
document.querySelectorAll('.rv').forEach(el => io.observe(el));

const filtre = document.querySelector('.filtre');
filtre?.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const appliquer = () => {
    filtre.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    document.querySelectorAll('.fiche').forEach(f => { f.hidden = !!b.dataset.qui && !f.dataset.eleves.split(' ').includes(b.dataset.qui); });
    document.querySelectorAll('.fiche:not([hidden]) .rv').forEach(el => el.classList.add('vu'));
  };
  document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches ? document.startViewTransition(appliquer) : appliquer();
});

const dlg = document.querySelector('dialog'), grand = dlg.querySelector('img');
let serie = [], n = 0;
const voir = () => { grand.src = serie[n].src; grand.alt = serie[n].alt; dlg.querySelectorAll('[data-a="1"],[data-a="-1"]').forEach(b => b.hidden = serie.length < 2); };
const aller = s => { n = (n + s + serie.length) % serie.length; voir(); };
document.addEventListener('click', e => {
  const p = e.target.closest('.ph'); if (!p) return;
  serie = [...p.closest('.visuel').querySelectorAll('img')]; n = serie.indexOf(p.querySelector('img')); voir(); dlg.showModal();
});
dlg.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) { if (e.target === dlg) dlg.close(); return; } +b.dataset.a ? aller(+b.dataset.a) : dlg.close(); });
dlg.addEventListener('keydown', e => { if (e.key === 'ArrowRight') aller(1); if (e.key === 'ArrowLeft') aller(-1); });

{
  const choix = document.getElementById('choix'), prec = document.getElementById('prec'), suiv = document.getElementById('suiv');
  const montrer = (id, url) => {
    if (![...choix.options].some(o => o.value === id)) id = 'dewever';
    choix.value = id;
    document.querySelectorAll('.gouv').forEach(g => g.classList.toggle('on', g.id === id));
    document.querySelectorAll('.barres a').forEach(a => a.classList.toggle('on', a.dataset.g === id));
    prec.disabled = choix.selectedIndex === 0; suiv.disabled = choix.selectedIndex === choix.options.length - 1;
    if (url) history.replaceState(null, '', '#' + id);
  };
  const aller = d => montrer(choix.options[choix.selectedIndex + d].value, true);
  prec.addEventListener('click', () => aller(-1)); suiv.addEventListener('click', () => aller(1));
  choix.addEventListener('change', () => montrer(choix.value, true));
  document.querySelector('.barres').addEventListener('click', e => {
    const a = e.target.closest('a'); if (!a) return; e.preventDefault(); montrer(a.dataset.g, true);
    document.querySelector('.table-kern').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  addEventListener('hashchange', () => montrer(location.hash.slice(1)));
  montrer(location.hash.slice(1) || 'dewever');
}

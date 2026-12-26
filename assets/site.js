document.documentElement.classList.add('js');
{
  const base = document.body.dataset.base, dlg = document.getElementById('recherche'), q = document.getElementById('q'), sortie = document.getElementById('resultats');
  const plier = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’]/g, "'").toLowerCase();
  const ech = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let idx;
  const ouvrir = () => { idx ??= window.INDEX.map(e => ({ ...e, pt: plier(e.t), pr: plier(e.r), px: plier(e.x) })); if (!dlg.open) dlg.showModal(); q.select(); };
  document.getElementById('ouvrir-recherche').addEventListener('click', ouvrir);
  document.addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); ouvrir(); } });
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  const extrait = (e, mots) => {
    const i = Math.min(...mots.map(m => e.px.indexOf(m)).filter(i => i >= 0));
    if (mots.some(m => e.pr.includes(m)) || !isFinite(i)) return ech(e.r);
    // Les textes plié et original ont la même longueur, sauf caractères rares : on reste prudent.
    const d = Math.max(0, i - 60); return (d ? '… ' : '') + ech(e.x.slice(d, d + 170)) + ' …';
  };
  q.addEventListener('input', () => {
    const mots = plier(q.value).split(/\s+/).filter(m => m.length > 1);
    if (!mots.length) { sortie.innerHTML = ''; return; }
    const r = idx.map(e => {
      let s = 0;
      for (const m of mots) { const k = (e.pt.startsWith(m) ? 14 : e.pt.includes(m) ? 9 : 0) + (e.pr.includes(m) ? 4 : 0) + (e.px.includes(m) ? 1 : 0); if (!k) return null; s += k; }
      return { e, s: s + (e.u.startsWith('articles/') ? 2 : 0) };
    }).filter(Boolean).sort((a, b) => b.s - a.s).slice(0, 20);
    sortie.innerHTML = r.length ? '<ul>' + r.map(({ e }) => `<li><a href="${base + ech(e.u)}"><strong>${ech(e.t)}</strong><small>${ech(e.c)}</small><span>${extrait(e, mots)}</span></a></li>`).join('') + '</ul>' : '<p>Aucun résultat. Essayez un mot plus court ou un nom de famille.</p>';
  });
  dlg.querySelector('form').addEventListener('submit', e => { const a = sortie.querySelector('a'); if (document.activeElement === q && a) { e.preventDefault(); dlg.close(); location.href = a.href; } });
  sortie.addEventListener('click', e => { if (e.target.closest('a')) dlg.close(); });
}

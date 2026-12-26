{
  const $ = id => document.getElementById(id), corps = $('gens'), lignes = [...corps.rows];
  const plier = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const maj = () => {
    const nom = plier($('f-nom').value), parti = $('f-parti').value, langue = $('f-langue').value, tri = $('f-tri').value;
    let n = 0;
    for (const r of lignes) { const ok = r.dataset.nom.includes(nom) && (!parti || r.dataset.parti.split('|').includes(parti)) && (!langue || r.dataset.langue === langue); r.hidden = !ok; r.style.display = ok ? '' : 'none'; n += ok; }
    lignes.sort((a, b) => tri === 'jours' ? b.dataset.jours - a.dataset.jours : tri === 'debut' ? a.dataset.debut.localeCompare(b.dataset.debut) : a.dataset.cle.localeCompare(b.dataset.cle, 'fr'));
    corps.append(...lignes); $('compte').textContent = n + (n > 1 ? ' personnes' : ' personne');
  };
  for (const id of ['f-nom', 'f-parti', 'f-langue', 'f-tri']) $(id).addEventListener('input', maj);
  const voulu = new URLSearchParams(location.search).get('nom'); if (voulu) $('f-nom').value = voulu;
  maj();
}

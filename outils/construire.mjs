// Construit le site à partir de contenu/. Aucune dépendance : node outils/construire.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const R = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const lire = f => fs.readFileSync(path.join(R, f), 'utf8');
const json = f => JSON.parse(lire('contenu/donnees/' + f + '.json'));
const ecrire = (f, t) => { fs.mkdirSync(path.dirname(path.join(R, f)), { recursive: true }); fs.writeFileSync(path.join(R, f), t); };

const SITE = 'https://ouaisfieu.github.io/le-kern/';
const NOM = 'Le kern, encyclopédie';
const ETAT = '2026-12-26';
const ORDRE_CAT = ['Comprendre', 'Fonctionner', 'Histoire', 'Débattre', 'Repères'];
const INTRO_CAT = {
  Comprendre: 'Ce qu’est le kern, qui y siège, ce que le droit en dit.',
  Fonctionner: 'Le chemin d’une décision, du groupe de travail au Moniteur.',
  Histoire: 'D’un comité de 1923 à la crise de 2026.',
  Débattre: 'Les critiques, les défenses, les pistes de réforme.',
  Repères: 'Procédures, idées reçues et zones d’ombre.',
};
const PAGES = { gouvernements: 'Gouvernements', personnes: 'Personnes', chronologie: 'Chronologie', glossaire: 'Glossaire', bibliographie: 'Bibliographie', methode: 'Méthode' };

const sources = json('sources'), donnees = json('gouvernements'), chrono = json('chronologie'), glossaire = json('glossaire');
const gouv = donnees.gouvernements, femmes = new Set(donnees.femmes);

const ech = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Espaces insécables et apostrophes à la française, hors balises.
const typo = h => h.split(/(<[^>]+>)/).map((x, i) => i % 2 ? x : x
  .replace(/'/g, '’').replace(/« /g, '«\u00a0').replace(/ »/g, '\u00a0»')
  .replace(/ ([;!?])/g, '\u202f$1').replace(/ :/g, '\u00a0:')
  .replace(/(\d) (\d{3}|milliards?|millions?)/g, '$1\u00a0$2').replace(/n° /g, 'n°\u00a0')).join('');
const plier = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const ancre = s => plier(s.replace(/<[^>]+>/g, '')).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const dateFr = (d, long = true) => d ? new Date(d + 'T12:00:00Z').toLocaleDateString('fr-BE', { day: 'numeric', month: long ? 'long' : 'short', year: 'numeric', timeZone: 'UTC' }).replace(/^1 /, '1er ') : 'en cours';

function charger(f) {
  const [, tete, corps] = lire(f).match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  const m = Object.fromEntries(tete.split('\n').map(l => { const i = l.indexOf(':'); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
  return { ...m, corps, slug: path.basename(f, '.md') };
}
const articles = fs.readdirSync(path.join(R, 'contenu/articles')).filter(f => f.endsWith('.md')).map(f => charger('contenu/articles/' + f))
  .sort((a, b) => ORDRE_CAT.indexOf(a.cat) - ORDRE_CAT.indexOf(b.cat) || a.ordre - b.ordre);
const parSlug = Object.fromEntries(articles.map(a => [a.slug, a]));

function cible(c, base) {
  if (c.startsWith('page:')) { const p = c.slice(5); if (!PAGES[p]) throw Error('page inconnue : ' + c); return [base + p + '.html', PAGES[p]]; }
  if (!parSlug[c]) throw Error('article inconnu : ' + c);
  return [base + 'articles/' + c + '.html', parSlug[c].titre];
}

// Petit rendu Markdown : titres, listes, tableaux, citations, liens, références.
function rendre(md, base) {
  const refs = [], toc = [];
  const ligne = t => {
    let h = ech(t);
    h = h.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, c, l) => { const [u, n] = cible(c, base); return `<a href="${u}">${l || (n[0].toLowerCase() + n.slice(1))}</a>`; });
    h = h.replace(/(?:\[\^[\w-]+\])+/g, g => '<span class="refs">' + [...g.matchAll(/\[\^([\w-]+)\]/g)].map(([, k]) => {
      if (!sources[k]) throw Error('source inconnue : ' + k);
      let i = refs.findIndex(r => r.k === k); if (i < 0) { refs.push({ k, n: 0 }); i = refs.length - 1; }
      const n = ++refs[i].n;
      return `<a class="ref" id="r-${k}-${n}" href="#s-${k}" aria-label="Référence ${i + 1}">${i + 1}</a>`;
    }).join('') + '</span>');
    h = h.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, l, u) => `<a href="${/^https?:/.test(u) ? u : base + u}">${l}</a>`);
    h = h.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>');
    return typo(h);
  };
  const L = md.split('\n'), out = [];
  for (let i = 0; i < L.length;) {
    const l = L[i];
    if (!l.trim()) { i++; continue; }
    let m;
    if (m = l.match(/^(#{2,3}) (.+)$/)) {
      const t = ligne(m[2]), id = ancre(t); if (m[1].length === 2) toc.push([id, t]);
      out.push(`<h${m[1].length} id="${id}">${t}</h${m[1].length}>`); i++;
    } else if (l.startsWith('|')) {
      const rows = []; while (i < L.length && L[i].startsWith('|')) rows.push(cellules(L[i++]));
      const tete = rows[0].map(ligne);
      out.push(`<div class="defile"><table><thead><tr>${tete.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${rows.slice(2).map(r => '<tr>' + r.map((c, j) => `<td data-l="${tete[j].replace(/<[^>]+>/g, '')}"><div>${ligne(c)}</div></td>`).join('') + '</tr>').join('')}</tbody></table></div>`);
    } else if (/^(- |\d+\. )/.test(l)) {
      const ol = /^\d/.test(l), re = ol ? /^\d+\. / : /^- /, it = [];
      while (i < L.length && re.test(L[i])) it.push(ligne(L[i++].replace(re, '')));
      const b = ol ? 'ol' : 'ul'; out.push(`<${b}>${it.map(x => `<li>${x}</li>`).join('')}</${b}>`);
    } else if (l.startsWith('> ')) {
      out.push(`<aside class="note"><p>${ligne(l.slice(2))}</p></aside>`); i++;
    } else if (l.trim() === '{{femmes}}') { out.push(tableFemmes()); i++; }
    else { const p = []; while (i < L.length && L[i].trim() && !/^(#|\||- |\d+\. |> |\{\{)/.test(L[i])) p.push(L[i++]); out.push(`<p>${ligne(p.join(' '))}</p>`); }
  }
  return { html: out.join('\n'), refs, toc };
}
// Découpe une ligne de tableau sans couper les liens [[a|b]].
const cellules = l => l.replace(/\[\[([^\]]+)\]\]/g, m => m.replace('|', '\u0001')).slice(1, -1).split('|').map(c => c.trim().replace('\u0001', '|'));

const refsHtml = refs => !refs.length ? '' : `<section class="sources" aria-labelledby="sources"><h2 id="sources">Références</h2><ol>${refs.map(({ k, n }) => {
  const s = sources[k];
  return `<li id="s-${k}">${typo(`${ech(s.a)}, <a href="${ech(s.u)}">${ech(s.t)}</a>${s.d ? ', ' + ech(s.d) : ''}.`)}${s.via ? ' <span class="via">d’après dossier</span>' : ''} <span class="retour">${Array.from({ length: n }, (_, i) => `<a href="#r-${k}-${i + 1}" aria-label="Retour au texte, appel ${i + 1}">↑</a>`).join(' ')}</span></li>`;
}).join('')}</ol></section>`;

/* ---------- Données dérivées ---------- */
const jours = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
const personnes = {};
for (const g of gouv) for (const v of g.vpm) {
  const p = personnes[v.nom] ??= { nom: v.nom, partis: [], l: v.l, mandats: [] };
  if (!p.partis.includes(v.parti)) p.partis.push(v.parti);
  p.mandats.push({ g: g.nom, id: g.id, de: v.de || g.de, a: v.a || g.a || ETAT, cours: !v.a && !g.a });
}
const gens = Object.values(personnes).map(p => ({ ...p, jours: p.mandats.reduce((s, m) => s + jours(m.de, m.a), 0) }))
  .sort((a, b) => b.jours - a.jours);
for (const f of femmes) if (!personnes[f]) throw Error('femme inconnue : ' + f);
const duree = j => { const a = Math.floor(j / 365.25), m = Math.floor((j - a * 365.25) / 30.44); return [a && `${a} an${a > 1 ? 's' : ''}`, m && `${m} mois`].filter(Boolean).join(' ') || `${j} jours`; };
const initial = g => g.vpm.filter(v => !v.de);
function tableFemmes() {
  return `<div class="defile"><table><thead><tr><th scope="col">Vice-Première ministre</th><th scope="col">Parti</th><th scope="col">Gouvernements</th></tr></thead><tbody>${donnees.femmes.map(n => { const p = personnes[n]; return `<tr><td data-l="Nom"><div>${n}</div></td><td data-l="Parti"><div>${p.partis.join(', ')}</div></td><td data-l="Gouvernements"><div>${p.mandats.map(m => m.g).join(', ')}</div></td></tr>`; }).join('')}</tbody></table></div>`;
}

/* ---------- Gabarit ---------- */
function page({ f, titre, resume, corps, cls = '', scripts = '', noindex }) {
  const base = '../'.repeat(f.split('/').length - 1), url = SITE + (f === 'index.html' ? '' : f);
  const nav = [['index.html#articles', 'Articles', f.startsWith('articles/')], ...['gouvernements', 'personnes', 'chronologie', 'glossaire', 'bibliographie'].map(p => [p + '.html', PAGES[p], f === p + '.html'])];
  const t = f === 'index.html' ? NOM : `${titre} – ${NOM}`;
  ecrire(f, `<!DOCTYPE html>
<html lang="fr-BE">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${typo(ech(t))}</title>
<meta name="description" content="${typo(ech(resume))}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">`}
<meta property="og:title" content="${typo(ech(titre))}"><meta property="og:description" content="${typo(ech(resume))}"><meta property="og:type" content="website"><meta property="og:locale" content="fr_BE"><meta property="og:url" content="${url}">
<link rel="icon" href="${base}assets/icone.svg" type="image/svg+xml">
<link rel="stylesheet" href="${base}assets/style.css">
</head>
<body class="${cls}" data-base="${base}">
<a class="saut" href="#contenu">Aller au contenu</a>
<header class="tete">
<a class="marque" href="${base}index.html"><svg viewBox="0 0 32 32" aria-hidden="true"><circle class="chair" cx="16" cy="16" r="15"/><ellipse class="noyau" cx="16" cy="16" rx="7" ry="8.5"/></svg>Le kern</a>
<nav aria-label="Navigation principale">${nav.map(([u, n, on]) => `<a href="${base + u}"${on ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</nav>
<button class="chercher" id="ouvrir-recherche" type="button">Rechercher</button>
</header>
<dialog id="recherche" aria-label="Rechercher dans l’encyclopédie"><form method="dialog"><label for="q">Rechercher</label><div class="champ"><input id="q" type="search" autocomplete="off" placeholder="Un mot, un nom, une date"><button type="submit">Fermer</button></div></form><div id="resultats" aria-live="polite"></div></dialog>
<main id="contenu">
${corps}
</main>
<footer class="pied"><div><p><strong>Le kern</strong>, encyclopédie libre du comité restreint du gouvernement fédéral belge.</p><p>État des informations : ${dateFr(ETAT)}. Site indépendant, sans cookie ni mesure d’audience.</p></div><nav aria-label="Pied de page"><a href="${base}methode.html">Méthode</a><a href="${base}articles/points-discutes.html">Points discutés</a><a href="${base}articles/idees-recues.html">Idées reçues</a><a href="https://github.com/ouaisfieu/le-kern">Code et corrections</a></nav></footer>
<script src="${base}assets/index-recherche.js" defer></script><script src="${base}assets/site.js" defer></script>${scripts}
</body>
</html>
`);
}
// Évite la coupure de « vice-Premier » en fin de ligne dans les grands corps.
const uni = h => h.replace(/vice-Premi[^\s<]+/gi, m => `<span class="uni">${m}</span>`);
const entete = (titre, resume, sur = '') => `<header class="titre">${sur}<h1>${uni(typo(ech(titre)))}</h1><p class="chapo">${uni(typo(ech(resume)))}</p></header>`;
const carte = (a, base = '') => `<li><a href="${base}articles/${a.slug}.html">${typo(ech(a.titre))}</a><p>${typo(ech(a.resume))}</p></li>`;

/* ---------- Articles ---------- */
const index = [];
const texte = h => h.replace(/<span class="refs">.*?<\/span>/g, '').replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();
articles.forEach((a, i) => {
  const { html, refs, toc } = rendre(a.corps, '../');
  const av = articles[i - 1], ap = articles[i + 1], f = `articles/${a.slug}.html`;
  const mots = texte(html).split(' ').length;
  page({ f, titre: a.titre, resume: a.resume, cls: 'p-article', corps: `<article>
${entete(a.titre, a.resume, `<p class="fil"><a href="../index.html#${ancre(a.cat)}">${a.cat}</a> · ${Math.max(1, Math.round(mots / 220))} min de lecture</p>`)}
<div class="colonnes">
${toc.length > 1 ? `<nav class="plan" aria-label="Plan de l’article"><p>Dans cet article</p><ol>${toc.map(([id, t]) => `<li><a href="#${id}">${t.replace(/<a [^>]*>|<\/a>/g, '')}</a></li>`).join('')}</ol></nav>` : '<div></div>'}
<div class="texte">
${html}
${a.voir ? `<section class="voir"><h2 id="voir-aussi">Voir aussi</h2><ul>${a.voir.split(',').map(s => { const [u, n] = cible(s.trim(), '../'); return `<li><a href="${u}">${typo(ech(n))}</a></li>`; }).join('')}</ul></section>` : ''}
${refsHtml(refs)}
<details class="citer"><summary>Citer cet article</summary><p>${typo(`« ${ech(a.titre)} », <em>${NOM}</em>, état au ${dateFr(ETAT)}, ${SITE}${f}`)}</p></details>
</div></div>
<nav class="suite" aria-label="Articles voisins">${av ? `<a href="${av.slug}.html"><span>Précédent</span>${typo(ech(av.titre))}</a>` : '<span></span>'}${ap ? `<a href="${ap.slug}.html"><span>Suivant</span>${typo(ech(ap.titre))}</a>` : ''}</nav>
</article>` });
  index.push({ u: f, t: a.titre, c: a.cat, r: a.resume, x: texte(html) });
});

/* ---------- Pages rédigées ---------- */
for (const p of ['bibliographie', 'methode']) {
  const a = charger(`contenu/${p}.md`), { html } = rendre(a.corps, '');
  page({ f: p + '.html', titre: a.titre, resume: a.resume, cls: 'p-article', corps: `<article>${entete(a.titre, a.resume)}<div class="colonnes"><div></div><div class="texte">${html}</div></div></article>` });
  index.push({ u: p + '.html', t: a.titre, c: 'Page', r: a.resume, x: texte(html) });
}

/* ---------- Gouvernements ---------- */
const etiq = l => `<span class="l l-${l}">${l}</span>`;
const siege = (v, role) => `<li class="siege ${role ? 'pm' : ''}"><strong>${ech(v.nom)}</strong><span>${ech(v.parti)} ${etiq(v.l)}</span>${role ? '<em>Premier ministre</em>' : v.de || v.a ? `<em>${v.de ? 'dès le ' + dateFr(v.de, false) : ''}${v.de && v.a ? ', ' : ''}${v.a ? 'jusqu’au ' + dateFr(v.a, false) : ''}</em>` : ''}</li>`;
const rg = 'Six décennies de kerns : qui y siégeait, de quel parti, dans quel équilibre linguistique.';
page({ f: 'gouvernements.html', titre: 'Les gouvernements et leur kern', resume: rg, cls: 'p-large', scripts: '<script src="assets/gouvernements.js" defer></script>', corps: `${entete('Les gouvernements et leur kern', rg)}
<section class="table-kern" aria-label="Composition par gouvernement"><div class="commande"><button type="button" id="prec" aria-label="Gouvernement précédent">←</button><label for="choix">Gouvernement</label><select id="choix">${gouv.map(g => `<option value="${g.id}"${g.id === 'dewever' ? ' selected' : ''}>${ech(g.nom)} (${g.de.slice(0, 4)}${g.a ? '-' + g.a.slice(0, 4) : ''})</option>`).join('')}</select><button type="button" id="suiv" aria-label="Gouvernement suivant">→</button></div>
${gouv.map(g => { const i = initial(g), nl = i.filter(v => v.l === 'NL').length; return `<div class="gouv" id="${g.id}"><h2>${ech(g.nom)}</h2><p class="dates">${g.a ? `Du ${dateFr(g.de)} au ${dateFr(g.a)}` : `Depuis le ${dateFr(g.de)}`}</p><ul class="sieges">${siege(g.pm, 1)}${g.vpm.map(v => siege(v)).join('')}</ul><p class="bilan">${typo(i.length ? `À la formation : ${i.length} vice-Premier${i.length > 1 ? 's' : ''} ministre${i.length > 1 ? 's' : ''}, dont ${i.length - nl} francophone${i.length - nl > 1 ? 's' : ''} et ${nl} néerlandophone${nl > 1 ? 's' : ''}. Femmes au cours du mandat : ${g.vpm.filter(v => femmes.has(v.nom)).length}.` : 'Aucun vice-Premier ministre.')}</p>${g.note ? `<p class="remarque">${typo(ech(g.note))}</p>` : ''}</div>`; }).join('\n')}</section>
<section class="graphe"><h2>Jusqu’à sept <span class="uni">vice-Premiers</span> ministres</h2><p>Nombre de vice-Premiers ministres à la formation de chaque gouvernement. Le Premier ministre n’est pas compté.</p><p class="legende"><span><i class="b-FR"></i>Francophones</span><span><i class="b-NL"></i>Néerlandophones</span></p>
<ol class="barres">${gouv.map(g => { const i = initial(g), fr = i.filter(v => v.l === 'FR').length, nl = i.length - fr; return `<li><a href="#${g.id}" data-g="${g.id}" title="${ech(g.nom)} : ${fr} FR, ${nl} NL"><span class="n">${ech(g.nom)}</span><span class="an">${g.de.slice(0, 4)}</span><span class="b">${'<i class="b-FR"></i>'.repeat(fr)}${'<i class="b-NL"></i>'.repeat(nl)}</span><span class="v">${i.length}</span></a></li>`; }).join('')}</ol>
<p class="remarque">Source : base Belelite de la Commission royale d’histoire, complétée et comparée à Wikipédia. Avant 1980 environ, le comité restreint accueillait souvent d’autres ministres. <a href="methode.html#les-donnees">Voir la méthode</a>.</p></section>` });
for (const g of gouv) index.push({ u: `gouvernements.html#${g.id}`, t: 'Gouvernement ' + g.nom, c: 'Gouvernement', r: `${g.de.slice(0, 4)}-${g.a ? g.a.slice(0, 4) : ''} · ${g.pm.nom}`, x: g.vpm.map(v => `${v.nom} ${v.parti}`).join(' ') + ' ' + g.note });

/* ---------- Personnes ---------- */
const partis = [...new Set(gens.flatMap(p => p.partis))].sort((a, b) => a.localeCompare(b, 'fr'));
const rp = `Les ${gens.length} personnes qui ont porté le titre de vice-Premier ministre depuis 1961.`;
page({ f: 'personnes.html', titre: 'Les vice-Premiers ministres', resume: rp, cls: 'p-large', scripts: '<script src="assets/personnes.js" defer></script>', corps: `${entete('Les vice-Premiers ministres', rp)}
<section class="chiffres"><p><strong>${gens.length}</strong> titulaires</p><p><strong>${femmes.size}</strong> femmes, la première en 1999</p><p><strong>${duree(gens[0].jours)}</strong> pour ${ech(gens[0].nom)}, la plus longue durée cumulée</p></section>
<form class="filtres" onsubmit="return false"><label>Nom<input id="f-nom" type="search" placeholder="Filtrer"></label><label>Parti<select id="f-parti"><option value="">Tous</option>${partis.map(p => `<option>${ech(p)}</option>`).join('')}</select></label><label>Langue<select id="f-langue"><option value="">Toutes</option><option value="FR">Francophone</option><option value="NL">Néerlandophone</option></select></label><label>Trier par<select id="f-tri"><option value="jours">Durée</option><option value="debut">Première entrée</option><option value="nom">Nom</option></select></label></form><p id="compte" aria-live="polite">${gens.length} personnes</p>
<div class="defile"><table class="gens"><thead><tr><th scope="col">Nom</th><th scope="col">Parti</th><th scope="col">Langue</th><th scope="col">Durée cumulée</th><th scope="col">Gouvernements</th></tr></thead><tbody id="gens">${gens.map(p => `<tr data-nom="${ech(plier(p.nom))}" data-cle="${ech(plier(p.nom.split(' ').slice(1).join(' ')))}" data-parti="${ech(p.partis.join('|'))}" data-langue="${p.l}" data-jours="${p.jours}" data-debut="${p.mandats[0].de}"><td data-l="Nom"><div><strong>${ech(p.nom)}</strong></div></td><td data-l="Parti"><div>${ech(p.partis.join(', '))}</div></td><td data-l="Langue"><div>${etiq(p.l)}</div></td><td data-l="Durée"><div>${duree(p.jours)}</div></td><td data-l="Gouvernements"><div>${p.mandats.map(m => `<a href="gouvernements.html#${m.id}">${ech(m.g)}</a>`).join(', ')}</div></td></tr>`).join('')}</tbody></table></div>
<p class="remarque">Durées calculées à partir des dates de la base Belelite, périodes d’affaires courantes comprises, arrêtées au ${dateFr(ETAT)} pour les titulaires en place. Les Premiers ministres ne sont repris que s’ils ont aussi été vice-Premiers ministres.</p>` });
for (const p of gens) index.push({ u: `personnes.html?nom=${encodeURIComponent(p.nom)}`, t: p.nom, c: 'Personne', r: `${p.partis.join(', ')} · ${p.mandats[0].de.slice(0, 4)}-${p.mandats.at(-1).cours ? '' : p.mandats.at(-1).a.slice(0, 4)}`, x: p.mandats.map(m => m.g).join(' ') });

/* ---------- Chronologie, glossaire ---------- */
const rc = 'Un siècle en vingt-cinq dates, de l’entre-deux-guerres à la crise de 2026.';
if (chrono.length !== 25) throw Error('chronologie : ajuster le chapô, ' + chrono.length + ' dates');
page({ f: 'chronologie.html', titre: 'Chronologie', resume: rc, corps: `<article>${entete('Chronologie', rc)}<ol class="frise">${chrono.map(c => { const [u] = cible(c.art, ''); return `<li><time>${typo(ech(c.date))}</time><p>${typo(ech(c.fait))} <a href="${u}">Lire l’article<span class="vh"> : ${ech(parSlug[c.art].titre)}</span></a></p></li>`; }).join('')}</ol></article>` });
index.push({ u: 'chronologie.html', t: 'Chronologie', c: 'Page', r: rc, x: chrono.map(c => c.date + ' ' + c.fait).join(' ') });
const rl = 'Les mots de la vie gouvernementale belge, expliqués en une phrase.';
glossaire.sort((a, b) => a.mot.localeCompare(b.mot, 'fr'));
page({ f: 'glossaire.html', titre: 'Glossaire', resume: rl, corps: `<article>${entete('Glossaire', rl)}<dl class="lexique">${glossaire.map(g => { const [u] = cible(g.art, ''); return `<div id="${ancre(g.mot)}"><dt>${typo(ech(g.mot))}</dt><dd>${typo(ech(g.sens))} <a href="${u}">En savoir plus<span class="vh"> sur ${ech(g.mot)}</span></a></dd></div>`; }).join('')}</dl></article>` });
for (const g of glossaire) index.push({ u: 'glossaire.html#' + ancre(g.mot), t: g.mot, c: 'Glossaire', r: g.sens, x: '' });

/* ---------- Accueil ---------- */
const autour = [['Verlinden', -90], ['Quintin', -50], ['Matz', -12], ['Beenders', 28], ['Van Bossuyt', 66], ['Francken', 114], ['Crucke', 152], ['Bihet', 192], ['Simonet', 230]];
const arizona = gouv.at(-1), nomCourt = n => n.split(' ').slice(1).join(' ');
const fruit = `<svg class="fruit" viewBox="0 0 600 600" role="img" aria-labelledby="fruit-t fruit-d"><title id="fruit-t">Le Conseil des ministres et le kern du gouvernement De Wever</title><desc id="fruit-d">Un fruit coupé. Dans le noyau, les six membres du kern : ${[arizona.pm, ...arizona.vpm].map(v => v.nom).join(', ')}. Dans la chair, les neuf autres ministres : ${autour.map(a => a[0]).join(', ')}.</desc>
<circle class="peau" cx="300" cy="300" r="298"/><circle class="chair" cx="300" cy="300" r="284"/>
<g class="fibres">${Array.from({ length: 36 }, (_, i) => { const a = (i * 10 + (i % 3)) * Math.PI / 180, r = i % 2 ? 196 : 210; return `<path d="M${(300 + 176 * Math.cos(a)).toFixed(1)} ${(300 + 176 * Math.sin(a)).toFixed(1)}L${(300 + r * Math.cos(a)).toFixed(1)} ${(300 + r * Math.sin(a)).toFixed(1)}"/>`; }).join('')}</g>
<path class="creux" d="M300 118C392 118 462 200 462 304S388 486 300 486 138 408 138 304 208 118 300 118Z"/><path class="noyau" d="M300 128C386 128 452 206 452 304S384 476 300 476 148 402 148 304 214 128 300 128Z"/><path class="reflet" d="M196 214C216 172 254 150 294 148"/>
<g class="dedans">${[arizona.pm, ...arizona.vpm].map((v, i) => `<text x="300" y="${215 + i * 38}"${i ? '' : ' class="pm"'}>${nomCourt(v.nom)}</text>`).join('')}</g>
<g class="dehors">${autour.map(([n, a]) => `<text x="${(300 + 226 * Math.cos(a * Math.PI / 180)).toFixed(0)}" y="${(307 + 236 * Math.sin(a * Math.PI / 180)).toFixed(0)}">${n}</text>`).join('')}</g></svg>`;
const ra = 'Encyclopédie libre et sourcée du kern, le comité restreint où se prennent les grandes décisions du gouvernement fédéral belge.';
page({ f: 'index.html', titre: 'Le kern', resume: ra, cls: 'p-accueil', corps: `<section class="une"><div class="une-texte"><h1>Le kern, noyau du pouvoir belge</h1><p class="chapo">${typo('Le Premier ministre et ses vice-Premiers ministres s’y retrouvent. Aucune loi ne prévoit leur réunion. C’est pourtant là que se prennent les grandes décisions du pays.')}</p><p class="actions"><a class="bouton" href="articles/kern.html">Commencer par l’essentiel</a><a href="articles/idees-recues.html">Tester ses idées reçues</a></p></div>
<figure>${fruit}<figcaption>Le gouvernement De Wever : quinze ministres, dont six au kern.</figcaption></figure></section>
<section class="actu"><p><strong>En ce moment.</strong> ${typo('Le gouvernement De Wever est démissionnaire depuis le 12 décembre 2026, faute d’accord sur le budget 2027.')} <a href="articles/crise-2026.html">Comprendre la crise</a></p></section>
<section class="rubriques" id="articles">${ORDRE_CAT.map(c => `<section id="${ancre(c)}"><header><h2>${c}</h2><p>${INTRO_CAT[c]}</p></header><ul>${articles.filter(a => a.cat === c).map(a => carte(a)).join('')}</ul></section>`).join('')}</section>
<section class="outils"><h2>Explorer les données</h2><ul><li><a href="gouvernements.html"><strong>${gouv.length}</strong> étapes gouvernementales depuis 1961, avec la composition du kern</a></li><li><a href="personnes.html"><strong>${gens.length}</strong> vice-Premiers ministres, à filtrer par parti et par langue</a></li><li><a href="chronologie.html"><strong>${chrono.length}</strong> dates pour suivre l’histoire du kern</a></li><li><a href="glossaire.html"><strong>${glossaire.length}</strong> mots expliqués en une phrase</a></li></ul></section>` });

page({ f: '404.html', titre: 'Page introuvable', resume: 'Cette page n’existe pas.', noindex: true, corps: `<article>${entete('Page introuvable', 'Cette adresse ne mène à rien. Essayez la recherche ou revenez à l’accueil.')}<p><a class="bouton" href="index.html">Retour à l’accueil</a></p></article>` });
// La page 404 peut être servie à n'importe quelle profondeur : liens absolus.
ecrire('404.html', lire('404.html').replace('<head>', `<head>\n<base href="${SITE}">`));

/* ---------- Fichiers annexes ---------- */
ecrire('assets/index-recherche.js', 'window.INDEX=' + JSON.stringify(index) + ';\n');
const urls = ['', ...Object.keys(PAGES).map(p => p + '.html'), ...articles.map(a => `articles/${a.slug}.html`)];
ecrire('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${SITE}${u}</loc><lastmod>${ETAT}</lastmod></url>`).join('\n')}\n</urlset>\n`);
ecrire('.nojekyll', '');
// Retire les articles supprimés de contenu/.
for (const f of fs.readdirSync(path.join(R, 'articles'))) if (!parSlug[f.replace('.html', '')]) fs.unlinkSync(path.join(R, 'articles', f));
const utilisees = new Set(articles.flatMap(a => [...a.corps.matchAll(/\[\^([\w-]+)\]/g)].map(m => m[1])));
for (const k in sources) if (!utilisees.has(k)) console.warn('source inutilisée :', k);
console.log(`${articles.length} articles, ${gouv.length} gouvernements, ${gens.length} personnes, ${index.length} entrées de recherche`);

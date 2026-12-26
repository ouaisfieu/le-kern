# Le kern, encyclopédie

Site statique consacré au kern, le comité restreint du gouvernement fédéral belge.

## Publier

Dans *Settings → Pages*, choisir *Deploy from a branch*, puis `main` et `/ (root)`. Le site paraît sur <https://ouaisfieu.github.io/le-kern/>.

## Modifier

- `contenu/articles/` : un fichier Markdown par article
- `contenu/donnees/` : gouvernements, sources, chronologie, glossaire
- `contenu/bibliographie.md` et `contenu/methode.md`
- `assets/` : style, scripts et polices

Reconstruire ensuite les pages HTML, avec Node 18 ou plus récent et sans rien installer :

```
node outils/construire.mjs
```

Syntaxe propre au site : `[[slug]]` ou `[[slug|texte]]` pour un lien interne, `[^cle]` pour une référence de `sources.json`. Le script s'arrête si un lien interne ou une source n'existe pas.

`google904c7912b51bcbda.html` sert à la validation Google : ne pas le supprimer.

Polices Literata et Schibsted Grotesk sous licence OFL (voir `assets/polices/`).

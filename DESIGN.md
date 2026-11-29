# Life OS · direction visuelle

Life OS est un carnet de bord personnel utilisé chaque jour, souvent tôt le matin, pour passer de la réflexion à une action. Le tableau de bord donne donc la priorité à la prochaine tâche réelle. L’interface adopte un bleu poudré sur une base bleu nuit, rappelant un carnet de travail calme et lisible. Les modules conservent les mêmes contrôles, repères et couleurs.

## Repères permanents

| Rôle | Mode sombre | Mode clair |
| --- | --- | --- |
| Fond | `#101a25` | `#edf3f6` |
| Surface | `#172330` | `#fbfdfe` |
| Texte | `#f0f3f5` | `#182b39` |
| Texte secondaire | `#a3b5c1` | `#547082` |
| Action | `#a8c9de` | `#246586` |
| Note chaude | `#edc2ad` | `#8e513e` |

Les variables `--bg`, `--surface`, `--side`, `--line`, `--fg`, `--soft`, `--accent` et `--warm` de `design.css` portent ces valeurs. Le système utilise une fonte à empattements pour les titres de lecture et une fonte sans empattements pour les commandes et les données. Les boutons gardent leur libellé en français et un état de focus visible. Le motif circulaire du tableau de bord accompagne le jour courant. Les données réelles restent au premier plan.

La grille se replie en une colonne sur téléphone. Les informations et actions restent visibles sans survol. Les animations se coupent lorsque le système demande une réduction du mouvement.

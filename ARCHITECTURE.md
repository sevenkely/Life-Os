# Architecture de Life OS

Life OS fonctionne sur un appareil à la fois. L’interface React en TypeScript utilise Tailwind CSS, un bouton adapté de shadcn/ui et Recharts pour les bilans. Le navigateur charge les ressources de la PWA depuis son cache après la première ouverture.

| Fichier | Responsabilité |
| --- | --- |
| main.tsx | Navigation, tableau de bord, réglages, export et restauration |
| Modules.tsx et moduleActions.ts | Planning, routines, habitudes, journal, cartes mémoire, objectifs et passage à l’action |
| Insights.tsx et metrics.ts | Chronomètre, agrégations par période, bilans et connexion facultative à Ollama |
| model.ts | Validation des données, dates à Madagascar, révisions et transactions IndexedDB |
| scripts/cache.mjs | Construction du service worker et du cache de la version distribuée |

## Du geste à la mesure

- Une routine figure dans le planning chaque jour à partir de sa date de début. La cocher aujourd’hui laisse les autres journées disponibles.
- Le score de discipline est la proportion des habitudes actives cochées pour la date choisie. En l’absence d’habitudes, le tableau de bord affiche un tiret.
- Une carte mémorisée revient après deux jours, puis à intervalles doublés jusqu’à 365 jours. Une carte oubliée revient le lendemain.
- Transformer une pensée crée une tâche dans le planning et marque la pensée comme traitée dans la même écriture.
- Le chronomètre conserve son heure de départ. Une séance terminée à cheval sur minuit est ventilée entre les deux journées. Les semaines commencent le lundi.
- Les horaires initiaux de 04 h 30 et 21 h 15 correspondent aux milieux des plages que tu as indiquées. Tu peux les changer dans Paramètres.

## Conservation

Le navigateur garde les données sur l’origine qui a servi l’application. Ouvre toujours la même adresse avec le même profil. Une exportation JSON contient le journal et les autres entrées en clair. Garde-la dans un emplacement privé. L’importation vérifie la version, les champs et les identifiants avant de proposer le remplacement. Le contrôle de révision dans IndexedDB évite qu’un autre onglet écrase des changements plus récents.

Les cinq piliers sont des catégories. Les entrées personnelles, les validations et les statistiques commencent vides. Seul le coach optionnel contacte un service, sur la boucle locale de l’appareil, quand tu soumets une question.

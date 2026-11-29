# Life OS

## Ouvrir l'application

La version publiée est disponible à [life-os-personnel.vercel.app](https://life-os-personnel.vercel.app/). Crée ton compte, confirme ton adresse e-mail si Supabase le demande, puis connecte-toi. Sur Android et PC, utilise le menu du navigateur pour installer la PWA après le premier chargement.

Les données personnelles sont dans Supabase avec un accès limité au compte connecté. IndexedDB conserve une copie locale liée à ce compte. Les changements faits hors connexion attendent la reconnexion. Si plusieurs appareils ont changé la même version, choisis la copie à garder dans Paramètres. Exporte d'abord une sauvegarde JSON.

## Activer le coach Gemini

1. Crée une clé API sur [Google AI Studio](https://aistudio.google.com/apikey).
2. Ouvre les [secrets Edge Functions du projet Life OS](https://supabase.com/dashboard/project/ibhqobebswpspnwdeaix/functions/secrets).
3. Ajoute la clé **Key** `GEMINI_API_KEY` et la **Value** qui est ta clé Gemini, puis enregistre.

La clé doit rester dans Supabase. Elle n'appartient ni au code de la PWA ni aux variables publiques Vercel. La fonction `life-coach` utilise par défaut `gemini-3.5-flash-lite` ; l'ancien réglage `GEMINI_MODEL=gemini-2.5-flash` est automatiquement remplacé par ce modèle. Tu peux choisir un autre modèle accessible à ta clé avec le secret `GEMINI_MODEL`. Le coach transmet uniquement la question que tu saisis lorsque tu appuies sur « Interroger le coach ».

Dans **Supabase → Authentication → URL Configuration**, renseigne `https://life-os-personnel.vercel.app` comme **Site URL** et ajoute cette adresse aux URL de redirection autorisées. Ce réglage permet aux courriels de confirmation de revenir à l'application.

## Récupérer le journal local précédent

Avant de remplacer la version locale, ouvre-la sur `http://localhost:4173`, puis utilise **Paramètres → Exporter mes données**. Après connexion sur Vercel, importe le fichier JSON dans **Paramètres → Importer une sauvegarde**. Les deux adresses et les différents comptes ont des données locales distinctes.

## Code et développement

`main.tsx` gère la navigation et la connexion. `cloud.ts` gère Auth, la synchronisation et l'appel de la fonction. `model.ts` valide les sauvegardes et conserve une copie IndexedDB par utilisateur. `Modules.tsx` gère planning, routines, habitudes, journal, cartes et objectifs. `Insights.tsx` gère concentration, bilans et coach. Le SQL de la base et la fonction sont dans `supabase/`.

La distribution statique est dans `dist/`. Pour la reconstruire sans téléchargement de dépendances, lance `node scripts/build-offline.cjs`. `node --test model.test.ts metrics.test.ts tests/modules.test.ts` vérifie la logique. `node tests/cloud-smoke.mjs` vérifie les parcours cloud avec un serveur local lancé par `node scripts/serve.mjs` et des réponses simulées. `vercel.json` définit la compilation et le dossier servi sur Vercel.

Le lanceur Windows **Lancer-Life-OS.cmd** sert également la version compilée sur `http://localhost:4173` avec Node.js installé. Ce mode utilise le même compte Supabase. Une connexion est nécessaire au premier accès.

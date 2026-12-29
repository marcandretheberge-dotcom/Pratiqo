# Café : conversations, personnes et navigation

Date : 2026-12-29. Branche : `claude/cafe-social-quality`, à partir de `origin/main` (`b620275b`).

**État : copie locale. Rien n'est fusionné, déployé ni appliqué à une base hébergée.**

## Ce qui change pour les membres

| Avant | Maintenant |
|---|---|
| Aucun signe d'un nouveau message | Nombre sur l'onglet Messages, dans la liste et dans le titre de la page |
| Impossible de savoir si le message a été lu | « Envoi… », « Envoyé », « Vu » (conversations privées seulement) |
| Un message en erreur bloquait la page | Il reste dans le fil : « Réessayer » ou « Supprimer » |
| Aucune réaction | 👍 ❤️ 😂 😮 😢 🙏, une par personne et par message |
| Liste sans dernier message | Dernier message, heure, présence, recherche dès 6 conversations |
| Lire un message privé faisait perdre de vue la table | La place à la table est gardée, avec un bouton « Y retourner » |
| Grandes cartes sur téléphone | Liste compacte, fiche de profil, 12 personnes puis « Voir plus » |
| Menu en haut sur téléphone | Barre en bas, conversation en plein écran |

Le français du Café emploie maintenant « tu » partout.

## « Vu » : décision à connaître

La version du 16 novembre excluait les accusés de lecture. Ils sont ajoutés ici, avec ces limites :

- privé seulement, jamais aux tables ;
- envoyé uniquement si la conversation est vraiment à l'écran, au bas du fil ;
- jamais deviné : les messages d'avant la mise à jour ne sont ni « non lus » ni « vus ».

Il n'y a pas de réglage pour le désactiver.

## Base de données

`supabase/migrations/20261229150000_cafe_conversation_state.sql` ajoute deux tables privées (`community_reads`, `community_reactions`), sans accès direct pour personne, et enveloppe les deux fonctions existantes sans changer leur nom ni leur signature.

- **Ordre :** indifférent. Sans la migration, le site cache les non lus, « Vu » et les réactions.
- **Vérifier après application :** RLS actif et aucun droit sur les deux tables ; nombre de messages et de contacts inchangé ; une conversation existante affiche 0 non lu.
- **Retour en arrière du site :** remettre l'ancienne version. Elle ignore les nouveaux champs.
- **Retour en arrière de la base :** à éviter, l'ajout est sans effet sur l'ancien site. Si nécessaire, supprimer les deux fonctions publiques, puis renommer et ramener dans `public` `community_people_snapshot_base` et `community_people_command_base` avec leurs droits `service_role`. Garder les deux tables.

## Application iPhone

L'application cache l'en-tête et se repère à des éléments précis. `tests/cafe/peopleFirstUi.test.tsx` les vérifie : trois boutons directs dans la navigation, nombre dans le deuxième, bouton « Mon profil » unique, section « Mes conversations » et bouton « Écrire » dans chaque conversation.

## Vérifications

```bash
npm run test:cafe-people
npm run test:cafe-community
npm run test:cafe-pr2b
npm run test:cafe-pr3b-room
node --import tsx scripts/cafe-community-browser.ts   # aperçu démarré, voir cafe-community.yml
```

Résultats du 2026-12-29, sur ordinateur local :

- les 34 fichiers de `tests/cafe` passent ; types et lint sans erreur ;
- la vérification navigateur de GitHub passe sur les pages réellement construites (1280 et 320 px) ;
- clavier de téléphone simulé : la conversation et les menus restent utilisables ;
- 320 à 1280 px, français, anglais, espagnol : aucun débordement, aucune erreur WCAG A/AA détectée par axe.

Sous Windows, `next build --debug-build-paths` ignore les pages de `app/` (séparateurs `\`). GitHub, sous Linux, n'est pas touché.

## Pas encore vérifié

- Vrai iPhone et vrai Android, surtout le clavier dans la conversation.
- Deux vrais comptes sur le système local complet (`tools/cafe-local/acceptance.ts`, adapté mais pas relancé).

## Hors de cette étape

Fil public avec publications et commentaires, photos dans les messages, « est en train d'écrire », notifications par courriel ou téléphone, historique au-delà de 100 messages, filtre de mots offensants.

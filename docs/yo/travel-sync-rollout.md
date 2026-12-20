# Points et voyages synchronisés : mise en service

Phase 1 du plan de paiement mondial (`docs/yo/CHECKOUT_MONDIAL_PLAN.md`, pas encore versionné) et item 11 de la feuille de route du 27 novembre. Un apprenant connecté retrouve le même solde de points et le même voyage sur le site et dans l'application.

## Ce qui est construit

| Pièce | Fichier |
|---|---|
| Registre de points en ajout seulement et voyages, côté serveur | `supabase/migrations/20261220120000_yo_travel_sync.sql` |
| Route du compte (lecture, départ, tampon) | `app/api/yo/travel/route.ts` |
| Contrat partagé et liste des destinations | `lib/yo/trips/travelAccount.ts` |
| Synchronisation de l'appareil vers le compte | `lib/yo/trips/travelSync.ts`, `lib/yo/trips/travelClient.ts` |
| Carte des coins d'Italie branchée sur le compte | `components/yo/italian/coins/ItalyCoinsMap.tsx` |
| Tests | `npm run test:yo-travel` (base PGlite jetable) |

**Les règles sont dans la base**, les mêmes que sur l'appareil :
- 2 000 points de bienvenue, une seule fois par compte ;
- +200 par mois, les mois manqués rattrapés une seule fois ;
- avion 1 500, arrêt 200 ;
- l'ordre des arrêts et le tampon de l'arrêt précédent sont exigés ;
- revenir dans un arrêt est gratuit.

Chaque mouvement a un identifiant unique par compte. Un double clic, un deuxième appareil ou une requête rejouée ne débite donc jamais deux fois.

**À la première connexion**, les départs payés sur l'appareil sont rejoués dans le compte. Les 2 000 points de bienvenue de l'appareil ne sont pas ajoutés une deuxième fois. Une sauvegarde qui appartient à un autre compte n'est jamais rejouée.

## Limites connues

- Les villes « reportées » (gagnées avant les points, sans débit) ne sont pas rejouées, parce que le serveur ne peut pas les vérifier. La carte des coins est cachée, donc aucun apprenant réel n'est concerné.
- Les leçons elles-mêmes restent enregistrées sur l'appareil. Le compte garde les arrêts, les tampons et les points, et la révision espacée de l'italien a déjà sa propre synchronisation (`yo_srs_items`, drapeau `YO_SRS_SERVER_ENABLED`).
- Connecté, il faut le réseau pour voir son solde. Il n'y a pas de copie hors ligne du compte.
- Achats et remboursements : les types `purchase` et `refund` existent, mais rien ne les écrit encore. Ce sera le travail des webhooks de paiement de la phase 2.

## Mise en service (accord de Marc-André requis à chaque étape)

1. Appliquer la migration à la base Supabase de production.
2. Ajouter `YO_TRAVEL_SERVER_ENABLED=true` aux variables du serveur (Vercel).
3. Ajouter `NEXT_PUBLIC_YO_TRAVEL_SERVER_ENABLED=true` à la compilation, puis redéployer.
4. Vérifier avec deux appareils et un compte de test :
   - même solde ;
   - un départ fait sur le téléphone apparaît sur le site ;
   - un double clic ne débite qu'une fois.

Tant que les drapeaux sont faux, la route répond 404 et rien ne change pour les apprenants.

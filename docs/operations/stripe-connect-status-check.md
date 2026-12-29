# Vérification quotidienne des statuts Stripe

Date : 2026-12-29. **État : éteinte tant que la variable `STRIPE_STATUS_CHECK` n'existe pas.**

## Pourquoi

Les réservations se fient au statut Stripe enregistré chez Pratiqo. Stripe envoie un avis à chaque changement. Un avis refusé pendant trois jours est perdu : c'est arrivé à 18 avis du 8 décembre 2026, avant la correction de l'adresse le 17 décembre.

Une fois par jour, cette vérification relit chaque compte chez Stripe et compare.

## Deux modes

| Mode | Effet |
|---|---|
| `report` (par défaut) | Compte ce qui changerait. N'enregistre rien. |
| `apply` | Enregistre les différences. |

Toujours commencer par `report`. La règle actuelle de Pratiqo bloque aussi un enseignant quand Stripe annonce une information à fournir **plus tard**, même si Stripe accepte ses paiements aujourd'hui (voir `docs/payments/stripe-connect-identity-payment-activation-audit.md`). Enregistrer sans regarder pourrait donc rendre des enseignants non réservables.

## Lire le résultat

Les totaux sont dans les journaux privés de Vercel, à la ligne `[cron/stripe-connect-status]`. Le dépôt GitHub est public : ses journaux n'affichent que le code de réponse.

- `changed` : statuts différents de Stripe.
- `becomeBookable` : enseignants qui redeviendraient réservables.
- `stopBeingBookable` : enseignants qui ne le seraient plus, dont `stopOnlyForLaterInfo` seulement pour une information future.
- `blockedOnlyForLaterInfo` : tous les enseignants bloqués uniquement par la règle décrite plus haut.
- `unreachable` : compte supprimé ou détaché de Pratiqo. Rien n'est modifié, une personne doit regarder.
- `failed` : panne passagère, nouvel essai le lendemain.
- `incomplete` : la vérification n'a pas pu lire tout le monde.

## Mise en marche, dans cet ordre

Chaque étape demande un accord distinct.

1. Mettre le code en ligne. Rien ne tourne encore.
2. GitHub, onglet Actions, « Stripe status check », « Run workflow », mode `report`. Lire les totaux.
3. Si `stopOnlyForLaterInfo` n'est pas zéro, décider d'abord de la règle de réservation.
4. Relancer en mode `apply`.
5. Variable du dépôt `STRIPE_STATUS_CHECK=apply` pour une vérification chaque jour, vers 5 h à Montréal.

Pour arrêter : supprimer la variable. Aucun redéploiement.

## Protections

- N'écrit que les champs de statut Stripe, jamais un paiement, un virement ou un profil.
- N'écrase jamais un statut plus récent ni un compte remplacé pendant la vérification.
- Refuse une clé Stripe de test en production.
- Au plus 200 comptes et 40 secondes par passage, les plus anciens d'abord.

## Vérifications

```bash
npx tsx tests/payments/connectStatusCheck.test.ts
npm run test:payments
```

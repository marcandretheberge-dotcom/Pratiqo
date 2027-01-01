# Messages de l’équipe Pratiqo

## Reporter un cours

1. Dans **Admin → Réservations**, choisis la personne à contacter. Le bouton de l’élève et celui du prof ouvrent deux échanges privés distincts.
2. Vérifie le nom, le courriel et la date affichés. Choisis **Proposer un changement de date** pour préparer un message adapté à cette personne. Relis-le dans la langue du destinataire et ajuste l’heure et le fuseau au besoin.
3. Envoie le message. Le destinataire peut répondre à l’équipe. Sa réponse apparaît dans **Admin → Messages**. Tous les administrateurs partagent le même état de lecture.
4. Après confirmation, modifie la réservation dans le processus habituel. Aucun message ne déplace, n’annule ou ne rembourse le cours.

Pour écrire sans réservation, ouvre **Admin → Messages → Écrire à une personne** et cherche un nom ou un courriel. On peut aussi partir de la fiche du membre.

## Annoncer un changement à tout le monde

Choisis **Créer une annonce** dans la messagerie, puis **Vérifier l’annonce**. Relis le texte et le nombre de comptes, coche la confirmation et publie. Garde les renseignements personnels et les problèmes de réservation dans les conversations privées.

Chaque compte actif d’élève ou de prof reçoit une seule annonce, même s’il utilise les trois espaces. Les administrateurs, invités, comptes anonymes, bannis, désactivés ou en cours de suppression sont exclus. Le nombre est revérifié à l’envoi. S’il change, la publication est annulée et un nouvel aperçu est nécessaire. La liste exacte est fixée à l’envoi. Les futurs inscrits ne reçoivent pas les anciennes annonces. Les réponses sont désactivées.

## Expérience du membre

L’enveloppe ouvre la même boîte sur Pratiqo, YoPratiqo et le Café des langues pour la personne connectée. Le compteur indique les conversations non lues. La boîte se rafraîchit automatiquement à l’écran. Les messages restent séparés des discussions entre prof et élève et des salons du Café. L’interface existe en français, en anglais et en espagnol. Le texte envoyé reste dans la langue de rédaction.

Les conversations de l’équipe ne génèrent ni courriel ni SMS. Le membre peut choisir de recevoir des alertes Web pour ses messages privés. Pour une urgence, une personne absente de l’application peut manquer le message. Le compteur interne ne vaut pas confirmation du client.

## Alertes facultatives par appareil

Dans **Messages de Pratiqo**, toucher **Activer les alertes**, puis accepter la demande du navigateur. Pour revenir sur ce choix, ouvrir la même boîte sur le même appareil et toucher **Désactiver**. L’option apparaît uniquement lorsque le service est configuré et le navigateur compatible. Sur iPhone, ajouter le site à l’écran d’accueil à partir de Safari, puis ouvrir cette icône. Cette version ne fournit pas d’alertes natives à l’app TestFlight.

- Un message privé envoyé par un administrateur ou une réponse de l’équipe peut déclencher une alerte. Les annonces générales et les réponses des membres restent dans la messagerie.
- Une annulation confirmée par un prof ou un élève dans le parcours de réservation peut créer un avis privé pour l’autre personne si elle avait déjà activé les alertes. L’avis contient la référence du cours et permet de répondre à l’équipe. Les courriels de confirmation et la conversation entre les deux participants restent inchangés.
- L’écran verrouillé affiche seulement le nom de Pratiqo et un avis générique dans la langue du navigateur. Un toucher ouvre la boîte protégée. L’utilisateur dont la session a expiré doit se reconnecter.
- Le service de notification reçoit une requête vide. Le serveur conserve l’adresse de livraison de chaque navigateur dans une table privée, à concurrence de huit appareils par compte. Le navigateur révoque l’abonnement à la déconnexion ou au changement de compte. Les réponses 404 et 410 du fournisseur retirent la version périmée. Garder ces adresses hors des journaux et des outils de suivi.
- L’envoi est tenté une fois, après la réponse du serveur, avec une durée de vie de 15 minutes chez le fournisseur. Le navigateur peut regrouper les alertes. La livraison peut échouer et aucune relance automatique n’est programmée. Un échec ne modifie ni la réservation, ni les paiements, ni les messages déjà enregistrés.

## Vérification avant mise en service

- Dans un environnement isolé, appliquer `supabase/migrations/20261231120000_pratiqo_inbox.sql` après les migrations de profils, de réservations et de gestion des comptes. Appliquer ensuite `supabase/migrations/20261231130000_pratiqo_inbox_push.sql` et déployer le code web correspondant. Conserver le schéma `pratiqo_mail` hors de l’API publique. Seul le serveur appelle `public.pratiqo_inbox`.
- Vérifier les connexions Supabase et la configuration existante du limiteur Upstash. En production, une panne du limiteur peut bloquer la recherche et les envois. Aucune clé privilégiée ne va dans le navigateur.
- Utiliser uniquement des comptes fictifs dans cet environnement. Lier un élève et un prof à une réservation, garder un autre élève hors de celle-ci. Tester les deux raccourcis et vérifier que ni le prof ni le tiers ne peuvent lire un message envoyé à l’élève. Vérifier la réponse dans le compte administrateur et l’absence de modification au calendrier.
- Sur téléphone, ouvrir la même conversation depuis chacun des trois espaces, tester le grand texte, le mode sombre, l’actualisation après lecture et le changement de compte. Vérifier les chemins dans la WebView avec une session réelle de test.
- Tester l’annonce uniquement dans une base isolée peuplée de comptes fictifs. Modifier le nombre de destinataires entre aperçu et confirmation et vérifier qu’il n’y a aucune livraison partielle. Refaire l’aperçu et vérifier la livraison unique et l’absence de réponse.
- Inclure les échanges privés dans les procédures internes de conservation, d’accès et d’anonymisation. La demande de suppression bloque l’accès du membre. La suppression physique de son profil supprime ses échanges privés par cascade. Une demande seule n’efface pas le contenu conservé pour examen.
- En cas de problème de déploiement, revenir à la version web précédente en conservant les données pour diagnostic. Ne pas supprimer le schéma pour revenir en arrière.

### Configuration des alertes

1. Par défaut `PRATIQO_WEB_PUSH_ENABLED=false`. La boîte reste utilisable sans clé. Prévoir une clé de signature VAPID EC P-256 propre à chaque environnement dans le gestionnaire de secrets du serveur. Ne pas la communiquer par messagerie ou la déposer dans Git. Le format de `PRATIQO_WEB_PUSH_PRIVATE_KEY` est PKCS#8 DER en base64. Le serveur en déduit la clé publique. Conserver la même clé entre les déploiements. Un changement de clé exige une nouvelle activation.
2. Pour générer la valeur dans un terminal privé hors des journaux de déploiement, utiliser `node -e "process.stdout.write(require('node:crypto').generateKeyPairSync('ec',{namedCurve:'prime256v1'}).privateKey.export({format:'der',type:'pkcs8'}).toString('base64'))"`. Ne jamais préfixer la variable par `NEXT_PUBLIC_`.
3. Activer `PRATIQO_WEB_PUSH_ENABLED=true` dans l’environnement de test HTTPS isolé. Tester un message privé avec l’application en arrière-plan, sa réouverture après expiration de session et l’absence de détails à l’écran verrouillé. Faire un essai d’annulation avec deux comptes fictifs sans paiement. Vérifier que seule l’autre personne reçoit l’avis et que les annonces générales restent silencieuses. Vérifier aussi le refus, la désactivation, la déconnexion et le changement de compte.
4. Pour suspendre les alertes, repasser le paramètre à `false` et redéployer. Conserver la clé. Les abonnés peuvent toujours désactiver leur appareil.

Références techniques — [Web Push chez Apple](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers), [WebKit et l’écran d’accueil](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/), [RFC 8292](https://www.rfc-editor.org/rfc/rfc8292.html), [RFC 8030](https://www.rfc-editor.org/rfc/rfc8030.html).

### Tests locaux

Depuis la racine du dépôt avec les dépendances installées, les tests utilisent des identités simulées et PostgreSQL en mémoire.

```sh
node --import tsx --test --test-reporter=tap --test-concurrency=1 tests/messaging/teamInboxApi.test.ts tests/messaging/teamInboxDatabase.test.ts tests/messaging/teamInboxUi.test.tsx tests/admin/messageEntry.test.ts tests/app/officialInboxLink.test.tsx
node --import tsx --test --test-concurrency=1 tests/messaging/teamInboxPush.test.ts tests/messaging/teamInboxPushDatabase.test.ts tests/messaging/inboxAlerts.test.tsx tests/app/inboxPushWorker.test.ts tests/auth/productSignIn.test.ts
node node_modules/typescript/bin/tsc --noEmit --incremental false
```

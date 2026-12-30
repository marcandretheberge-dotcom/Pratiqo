# Une progression par personne — 29 décembre 2026

État : brouillon à relire, branche `claude/yo-learning-owner`. Rien en ligne, aucun changement de base de données.

## Le problème

Leçons, mots et réponses écrites étaient enregistrés dans le navigateur sous des noms communs. Une deuxième personne sur le même appareil voyait donc ceux de la première, dans **toutes** les langues, pas seulement à Montevideo.

## La protection (tout YoPratiqo)

Les règles sont dans `lib/yo/learningOwner.ts`. Elles sont appliquées à deux endroits :

- `components/yo/LearningOwner.tsx` entoure chaque page YoPratiqo ;
- `public/voyages/owner.js` protège les voyages français de Bologne et de Montevideo, des pages à part que la première version de cette protection ne couvrait pas. Ce fichier est généré : `node scripts/build-learning-owner.mjs`.

| Situation | Ce qui se passe |
|---|---|
| Déconnexion | Les leçons de la personne sont rangées à son nom ; l’écran redevient vide |
| Autre compte sur l’appareil | Il commence à zéro ou retrouve les siennes |
| Retour de la première personne | Elle retrouve tout |
| Visiteur qui se connecte pendant sa visite | **Rien n’est ajouté automatiquement.** La question ci-dessous est posée avant d’ouvrir la leçon |
| Réponse « Continuer sans importer » | Le compte ouvre ses propres leçons. Celles de la visite refusée sont **fermées pour tout le monde**, aussi après la déconnexion. La visite suivante est nouvelle : ses propres leçons peuvent être proposées normalement |
| Réponse « Ajouter ma progression » | Les leçons rejoignent ce compte, une seule fois. Si le compte en avait déjà : le carnet de Montevideo ouvre la sauvegarde la plus avancée ; les voyages de Bologne et de Montevideo **réunissent les deux**, jour par jour, et gardent tous les tampons, cartes et paires ; les escales terminées du carnet s’additionnent ; ailleurs, celle du compte reste ouverte. Les sauvegardes d’origine sont toujours conservées à part |
| Question laissée sans réponse | Seul le premier compte interrogé peut encore répondre ; le compte suivant n’est pas interrogé |
| Visite sans compte terminée : « Terminer ma visite », navigateur fermé, ou deux heures sans activité | Ses leçons sont **fermées pour tout le monde**. La personne suivante, avec ou sans compte, commence à zéro. Une page restée ouverte se ferme aussi |
| Leçons d’avant la protection, sans propriétaire connu | **Cachées à tout le monde**, même à la première visite sans compte. Elles restent sur l’appareil, rien n’est effacé |
| Hors ligne ou connexion expirée | Ce n’est pas une déconnexion : rien ne disparaît |
| Deux onglets | L’autre onglet ferme la leçon ouverte |
| Appareil plein | Message clair ; jamais les leçons d’une autre personne |

Le son, la vibration et le confort de lecture restent des réglages de l’appareil.

### La question

> **Continuer ton apprentissage?**
> Tu as commencé un parcours sur cet appareil. Veux-tu l’ajouter à ton compte?
> [Ajouter ma progression] [Continuer sans importer]

- Elle montre l’adresse du compte, quand la page la connaît, et précise que la plus grande partie de la progression reste sur l’appareil.
- Les deux boutons ont la même importance. Recharger la page n’est pas une réponse.
- Elle porte seulement sur **la visite en cours** : la même session du navigateur, sans pause de deux heures. Un « oui » ne prouve pas à qui sont des réponses plus anciennes.
- Un refus ferme seulement les leçons proposées. Il ne bloque pas les visites suivantes.
- Regarder une page sans répondre à rien ne compte pas comme une progression : aucune question.

Exemple : une enfant apprend sans compte sur l’iPad familial, puis un parent se connecte et choisit « Continuer sans importer ». Les réponses de l’enfant ne s’ouvrent plus pour personne. Pour garder ses leçons d’une visite à l’autre, il lui faut un compte.

Pour reconnaître la visite, un témoin nécessaire (`pratiqo_guest`) contient un numéro au hasard, sans aucune donnée sur la personne. Il disparaît normalement à la fermeture du navigateur. Certains navigateurs rouvrent leur dernière session avec ses témoins : c’est pourquoi la visite se termine aussi après deux heures sans activité. Le texte proposé pour la politique de confidentialité (section 7.1, en français, en anglais et en espagnol) est dans cette même demande : il serait publié en même temps que la protection, une fois relu. Mettre aussi à jour la date du document ce jour-là.

### Sans compte : commencer tout de suite

Règle approuvée le 30 décembre 2026 pour la première version Web : on apprend sans compte, et chaque nouvelle visite part de zéro. Les leçons d’une visite précédente ne sont jamais importées.

1. **Avis discret avant la première leçon.** « En mode invité, tu repars à zéro à ta prochaine visite. Connecte-toi pour conserver ta progression. » Une bande en haut de la page, jamais une fenêtre. « Compris » la ferme pour toute la visite ; dans un voyage, commencer la séance la ferme aussi.
2. **L’offre de Yoppo après la première mission réussie.** « Garder ma progression » mène à la connexion, puis à la question ci-dessus. Après « Plus tard », rien n’est redemandé pendant cette visite, dans aucun onglet, même déjà ouvert. L’offre attend la fin du film et des autres fenêtres. Elle dit « sur cet appareil » : seules les escales de Montevideo se retrouvent ailleurs, donc elle ne promet pas plus.
3. **« Terminer ma visite »**, au bas de chaque page YoPratiqo et des voyages, et dans le menu des pages qui en ont un. Après une confirmation, les leçons se ferment pour tout le monde, dans tous les onglets, et aucun compte ne peut les recevoir. Rien n’est effacé du navigateur : la page le dit, et explique comment le faire.

Une « mission réussie » : une leçon ou une escale terminée, ou une séance terminée dans un voyage. Rejouer une séance ne compte pas. Les textes et le signal sont dans `lib/yo/guestVisit.ts`, l’écran dans `components/yo/GuestVisit.tsx`, et la version des voyages dans `lib/yo/learningOwner.page.ts`.

### Ce que cette règle coûte

1. **Le jour de la mise en ligne**, la progression gardée seulement dans le navigateur disparaît de l’écran pour tout le monde. Ce qui est déjà enregistré dans un compte revient.
2. **Sans compte, les leçons durent une visite.** Quelqu’un qui revient le lendemain sans compte recommence à zéro, et ne peut pas ajouter les leçons de la veille en s’inscrivant.
3. **Refuser l’ajout ferme ces leçons pour tout le monde**, y compris pour la personne qui les a faites sans compte.
4. Les leçons fermées occupent de la place dans le navigateur. Sur un appareil très partagé, elles peuvent finir par le remplir ; la page affiche alors un message clair au lieu d’ouvrir les leçons de quelqu’un d’autre.

Ces effets viennent de la règle demandée : ne jamais montrer ni donner des réponses dont on ne connaît pas l’auteur. Rien n’est supprimé, donc une récupération reste possible si une meilleure preuve d’appartenance est trouvée. L’avis et l’offre de Yoppo adoucissent le point 2.

**Corrigé après la cinquième relecture :**

- *« Plus tard ».* Avec deux leçons déjà ouvertes, finir une mission dans le deuxième onglet rouvrait l’offre refusée dans le premier. Une réponse ne peut plus être reprise par un autre onglet, et les onglets ouverts suivent aussitôt.
- *La connexion ramène au même cours.* `vue`, `niveau` et `scene` sont gardés dans l’adresse de retour (`lib/auth/productReturn.ts`), seulement avec les valeurs que les pages connaissent.
- *Le bouton de sortie.* Un visiteur ne lit plus « Quitter et garder ma place », puisque sa place ne dure qu’une visite. Il lit « Retour au carnet » à Montevideo, et « Retour au parcours » dans les cours, où le bouton mène à la page du cours. Une personne connectée garde les mots d’origine (`components/yo/guestContext.ts`).

**Corrigé après la quatrième relecture :** un compte et un visiteur avaient chacun terminé les cinq jours d’un voyage, et le visiteur venait de gagner son tampon. L’ajout gardait une seule des deux sauvegardes, donc le tampon pouvait disparaître. Les deux sont maintenant réunies, le tampon est envoyé au compte et il apparaît sur le deuxième appareil, même si les cinq jours y étaient déjà.

**Corrigé après la troisième relecture :** jusque-là, toutes les personnes sans compte partageaient les mêmes leçons. La suivante voyait donc les réponses de la précédente après un refus ou une visite terminée, et un seul refus bloquait toutes les visites suivantes.

### L’application

La version destinée à l’App Store (branche `claude/yo-app-store-ready`) range déjà les leçons hors ligne par compte et n’ajoute jamais celles d’un visiteur toute seule. Vérifié en exécutant son code de sauvegarde avec un visiteur et deux comptes, sans le modifier. L’ancien code de l’application, encore sur `main`, ne sépare pas les comptes hors ligne : **ne pas publier cette ancienne version**.

### Trouvé en testant deux onglets

La bannière de témoins (en ligne depuis juin) écrivait une valeur d’essai à chaque lecture. Deux onglets Pratiqo ouverts se réveillaient donc sans fin, environ 30 000 fois par seconde, jusqu’à faire planter le navigateur d’essai. Lire le choix n’écrit plus rien. C’est un commit séparé, qui peut être repris seul.

**Limite honnête :** les leçons rangées restent dans le navigateur, sans date d’expiration, jusqu’à ce que la personne ou le navigateur les efface. La section 12 de la politique de confidentialité le précise maintenant. Le site ne les montre plus, mais une personne qui sait inspecter un navigateur pourrait les lire. Sur un ordinateur public, il faudra une option « Effacer de cet appareil », utile seulement une fois la sauvegarde dans le compte en place.

## Vérifié

- `tests/yo/learningOwner.test.ts` : accord, refus, nouvelle visite après un refus, visite terminée, session de navigateur rouverte, question sans réponse, leçons sans propriétaire, interruption, appareil plein, tampon gagné sans compte, avis et offre dits une seule fois par visite, « Plus tard » qui tient avec deux onglets, visite terminée par la personne, et `owner.js` à jour.
- `tests/yo/learningOwner.browser.mjs` : vraies pages, moteurs de Safari et de Chrome. Un visiteur et deux comptes ; carnet de Montevideo, allemand écrit, voyages de Bologne et de Montevideo ouverts directement ; plusieurs onglets ; fermeture et réouverture du navigateur ; visite terminée sur une page restée ouverte ; première visite sans compte avec d’anciennes réponses ; deuxième compte après un refus ; réponse hors ligne ; connexion expirée ; fenêtre de l’application ; avis, offre de Yoppo, « Plus tard » et « Terminer ma visite » dans les leçons et les deux voyages ; retour au même cours et au même niveau après la connexion.
- `tests/yo/journeyReplies.test.mjs` et `tests/yo/journeyPassport.test.mjs` : sur un écran de 320 × 568, le bouton de la séance reste au-dessus de la barre du bas malgré l’avis.
- `tests/auth/productSignIn.test.ts` : le cours, la vue et le niveau traversent les deux façons de se connecter ; toute valeur inconnue est retirée.
- `tests/legal/*.test.ts` : les huit fichiers passent. Une leçon peut changer en même temps qu’un texte légal, mais seulement comme leçon : la règle est dans `tests/helpers/yoLessonScope.ts`.
- `tests/privacy/cookieConsent.test.ts` : lire le choix des témoins n’écrit rien.
- Reste à faire par une personne : un vrai iPhone, avec de vraies connexions Google et Apple.

## Proposition : retrouver Montevideo sur un autre appareil

### Étape A — les escales terminées, sans changer la base (construite, branche `claude/yo-montevideo-sync`)

La table `yopratiqo_progress_snapshots` existe déjà. Elle garde une ligne par personne et par module, et une règle empêche un module terminé de redevenir « commencé ». La route existante `/api/yo/progress` sert à écrire et à lire.

| | Carnet audio | Voyage en français |
|---|---|---|
| Ce qui est gardé dans le compte | Les cinq escales | Les cinq séances et le tampon |
| Sur un autre appareil | On reprend au début de la première escale non terminée | Les séances terminées sont cochées, la suivante est prête, le tampon est là |
| Code | `components/yo/spanish/MontevideoGuidePreview.tsx` | `public/voyages/montevideo/voyage.js`, par `owner.js` |

- Règles communes : `lib/yo/montevideoAccount.ts`. Noms enregistrés : `lib/yo/spanish/montevideoStops.ts`. **Ne jamais renommer, réutiliser ou déplacer un de ces noms.**
- **Seul le nom de l’escale terminée quitte l’appareil** : aucune réponse écrite, aucun score, aucune position dans une leçon.
- Hors ligne, l’escale attend dans les leçons de la personne et part quand ce même compte est de nouveau en ligne. Si une autre personne se connecte entre-temps, rien ne part à son nom.
- Sans compte, rien n’est envoyé. Si un visiteur choisit « Ajouter ma progression », ses escales terminées rejoignent aussi le compte.
- Une leçon ouverte n’est jamais interrompue : ce qui vient d’un autre appareil s’affiche au retour sur la carte.
- Une réponse écrite sur un autre appareil n’est pas recréée : la séance est cochée, sans message.
- Un réseau lent n’empêche pas de commencer : après trois secondes, la page n’attend plus le compte.

**À savoir**

1. Le partage avec un prof est approuvé depuis le 30 décembre 2026 : facultatif, rien n’est coché au départ, pour une seule réservation, annulable. **La personne choisit ce qu’elle veut pratiquer** : des objectifs (comprendre quand on parle vite, parler avec plus d’assurance…), jusqu’à dix expressions de ses leçons terminées, réussies ou non, et, seulement si elle le coche, ses leçons elles-mêmes. YoPratiqo propose trois expressions, puis dix sur demande. Ce qui a été raté ou trouvé avec un indice passe en premier dans ces suggestions ; ce tri se fait sur l’appareil, et ni la page, ni le serveur, ni le prof n’apprennent pourquoi une expression est proposée. Un accord donné auparavant pour des leçons ne couvre jamais des objectifs ou des expressions : il faut un nouveau choix. Le prof lit les objectifs, les expressions et une idée de jeu de rôle de deux minutes (`lib/yopratiqo/openingActivity.ts`), une fois la réservation confirmée ; jamais une erreur, un indice, une réponse, un résultat ou une date d’activité. Un nom de lieu ou d’épisode n’aide pas un prof : les leçons sont décrites par ce qu’elles font travailler (`lib/yopratiqo/teacherLessonNotes.ts`), et le défi culturel du voyage n’est pas partagé. Si l’envoi échoue, la réservation et le paiement continuent ; la page de confirmation montre l’état réel et propose de réessayer (`lib/yopratiqo/practiceShare.ts`). La carte apparaît pour les cours qui enregistrent les leçons terminées dans le compte : Montevideo, modules dominicains 2 à 5 et japonais. **Ordre de mise en ligne : la demande #582, puis la migration `20261230120000` (réservation confirmée seulement, relue puis appliquée), puis ce partage.**
2. La page du voyage français ne sait pas renouveler une connexion expirée. Dans ce cas, la séance attend sur l’appareil et part à la prochaine page YoPratiqo ouverte.
3. Bologne et les autres cours ne sont pas inclus.
4. Dans l’application, les voyages hors ligne gardent leur propre rangement : rien n’y change ici.

Vérifié : `tests/yo/montevideoAccount.test.ts` passe par la vraie route avec une base remplacée ; `tests/yo/learningOwner.browser.mjs twoDevices` joue sur deux appareils, moteurs de Safari et de Chrome, avec coupure de réseau, réponse en retard, connexion expirée et deuxième personne. Reste à faire : un vrai iPhone et un vrai compte.

### Étape B — l’endroit exact, avec un ajout à la base (à approuver)

À faire seulement si l’étape A ne suffit pas. Une nouvelle table, sans toucher aux autres.

**Corrigé après la relecture :** la première proposition gardait une seule ligne par leçon et acceptait toute version différente du cours. Un téléphone resté hors ligne avec une ancienne version pouvait donc écraser une progression plus récente. Maintenant, **chaque version du cours a sa propre ligne** : une ancienne version ne peut plus toucher à la ligne d’une nouvelle, et dans une même version la position ne fait qu’avancer.

```sql
-- PROPOSITION, NON APPLIQUÉE. Annulation : supprimer la fonction, puis la table.
CREATE TABLE public.yo_montevideo_places (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  item text NOT NULL CHECK (item ~ '^(notebook|arrival|game:[a-z0-9:_-]{1,80})$'),
  course_version smallint NOT NULL CHECK (course_version BETWEEN 1 AND 999),
  reached smallint NOT NULL CHECK (reached BETWEEN 0 AND 1000),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, item, course_version)
);
ALTER TABLE public.yo_montevideo_places ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.yo_montevideo_places FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.yo_montevideo_places TO service_role;

-- Une version n’écrit que sur sa propre ligne, et seulement vers l’avant.
CREATE FUNCTION public.save_yo_montevideo_place(p_user uuid, p_item text, p_version smallint, p_reached smallint)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog, public, pg_temp AS $$
  INSERT INTO public.yo_montevideo_places AS saved (user_id, item, course_version, reached)
  VALUES (p_user, p_item, p_version, p_reached)
  ON CONFLICT (user_id, item, course_version) DO UPDATE SET reached = excluded.reached, updated_at = now()
  WHERE excluded.reached > saved.reached;
$$;
REVOKE ALL ON FUNCTION public.save_yo_montevideo_place(uuid, text, smallint, smallint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_yo_montevideo_place(uuid, text, smallint, smallint) TO service_role;
```

- **Lecture :** un appareil demande seulement la ligne de sa propre version. S’il n’y en a pas (cours mis à jour), il reprend au début de la première escale non terminée, grâce à l’étape A. Les escales terminées, elles, ne dépendent pas de la version.
- **Serveur :** il refuse un numéro de version qu’il ne connaît pas, et prend la personne dans la connexion, jamais dans la demande.
- **Numéro de version :** il augmente seulement quand l’ordre ou le nombre des étapes change.

Seulement des positions : jamais les réponses écrites, ni les points, ni l’accès payant.

`tests/yo/montevideoPlacesProposal.test.mjs` exécute ce texte exact dans une base jetable : ancienne version arrivée après la nouvelle, demandes en désordre ou répétées, deux personnes, accès fermé aux navigateurs, annulation.

### Avant de promettre « ta progression est sauvegardée »

Terminer une escale sur un appareil, la retrouver sur un deuxième, recommencer hors ligne, puis avec une deuxième personne : sur le Web et sur un vrai iPhone.

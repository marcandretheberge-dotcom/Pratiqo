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
| Réponse « Continuer sans importer » | Le compte ouvre ses propres leçons. Celles du visiteur restent à part, reviennent après la déconnexion, et ne seront **plus jamais proposées à un compte**, ni au même ni à un autre |
| Réponse « Ajouter ma progression » | Les leçons rejoignent ce compte, une seule fois. Si le compte en avait déjà : Montevideo ouvre la sauvegarde la plus avancée, ailleurs celle du compte reste ouverte, et l’autre est toujours conservée à part |
| Question laissée sans réponse | Seul le premier compte interrogé peut encore répondre ; le compte suivant n’est pas interrogé |
| Leçons d’un visiteur, plus de deux heures après sa dernière page ou après la fermeture du navigateur | Elles restent au visiteur. **Aucun compte ne peut les prendre** |
| Leçons d’avant la protection, sans propriétaire connu | **Cachées à tout le monde**, même à la première visite sans compte. Elles restent sur l’appareil, rien n’est effacé |
| Hors ligne ou connexion expirée | Ce n’est pas une déconnexion : rien ne disparaît |
| Deux onglets | L’autre onglet ferme la leçon ouverte |
| Appareil plein | Message clair ; jamais les leçons d’une autre personne |

Le son, la vibration et le confort de lecture restent des réglages de l’appareil.

### La question

> **Continuer ton apprentissage?**
> Tu as commencé un parcours sur cet appareil. Veux-tu l’ajouter à ton compte?
> [Ajouter ma progression] [Continuer sans importer]

- Elle montre l’adresse du compte, quand la page la connaît, et précise que la progression reste sur l’appareil.
- Les deux boutons ont la même importance. Recharger la page n’est pas une réponse.
- Elle est posée seulement si les leçons ont été faites dans **la même session du navigateur**, avec une page ouverte il y a moins de deux heures. Sinon, elle n’est pas posée du tout : un « oui » ne prouve pas à qui sont des réponses écrites.
- Continuer d’anciennes leçons ne les rajeunit pas : une fois la visite terminée, elles restent au visiteur.
- Regarder une page sans répondre à rien ne compte pas comme une progression : aucune question.

Exemple : une enfant apprend sans compte sur l’iPad familial, puis un parent se connecte. Le parent choisit « Continuer sans importer » et l’enfant retrouve ses leçons après la déconnexion.

Pour reconnaître la session, un témoin nécessaire (`pratiqo_guest`) est gardé jusqu’à la fermeture du navigateur. Il contient un numéro au hasard, sans aucune donnée sur la personne. Le texte proposé pour la politique de confidentialité (section 7.1, en français, en anglais et en espagnol) est dans cette même demande : il serait publié en même temps que la protection, une fois relu. Mettre aussi à jour la date du document ce jour-là.

### Ce que cette règle coûte

1. **Le jour de la mise en ligne**, la progression gardée seulement dans le navigateur disparaît de l’écran pour tout le monde. Ce qui est déjà enregistré dans un compte revient.
2. **Quelqu’un qui essaie sans compte pendant plusieurs jours, puis s’inscrit**, recommence à zéro dans son compte. Ses anciennes leçons restent visibles seulement hors connexion à un compte.
3. Après un refus, les prochaines leçons sans compte sur cet appareil ne sont plus proposées non plus, parce qu’elles se mélangent à celles qui ont été refusées.

Ces trois effets viennent de la règle demandée : ne jamais donner à un compte des réponses dont on ne connaît pas l’auteur. Rien n’est supprimé, donc une récupération reste possible si une meilleure preuve d’appartenance est trouvée.

### L’application

La version destinée à l’App Store (branche `claude/yo-app-store-ready`) range déjà les leçons hors ligne par compte et n’ajoute jamais celles d’un visiteur toute seule. Vérifié en exécutant son code de sauvegarde avec un visiteur et deux comptes, sans le modifier. L’ancien code de l’application, encore sur `main`, ne sépare pas les comptes hors ligne : **ne pas publier cette ancienne version**.

### Trouvé en testant deux onglets

La bannière de témoins (en ligne depuis juin) écrivait une valeur d’essai à chaque lecture. Deux onglets Pratiqo ouverts se réveillaient donc sans fin, environ 30 000 fois par seconde, jusqu’à faire planter le navigateur d’essai. Lire le choix n’écrit plus rien. C’est un commit séparé, qui peut être repris seul.

**Limite honnête :** les leçons rangées restent dans le navigateur. Le site ne les montre plus, mais une personne qui sait inspecter un navigateur pourrait les lire. Sur un ordinateur public, il faudra une option « Effacer de cet appareil », utile seulement une fois la sauvegarde dans le compte en place.

## Vérifié

- `tests/yo/learningOwner.test.ts` : accord, refus définitif, visite terminée, question sans réponse, leçons sans propriétaire, interruption, appareil plein, et `owner.js` à jour.
- `tests/yo/learningOwner.browser.mjs` : vraies pages, moteurs de Safari et de Chrome. Un visiteur et deux comptes ; carnet de Montevideo, allemand écrit, voyages de Bologne et de Montevideo ouverts directement ; plusieurs onglets ; fermeture et réouverture du navigateur ; première visite sans compte avec d’anciennes réponses ; deuxième compte après un refus ; réponse hors ligne ; connexion expirée ; fenêtre de l’application.
- `tests/privacy/cookieConsent.test.ts` : lire le choix des témoins n’écrit rien.
- Reste à faire par une personne : un vrai iPhone, avec de vraies connexions Google et Apple.

## Proposition : retrouver Montevideo sur un autre appareil

### Étape A — les escales terminées, sans changer la base

La table `yopratiqo_progress_snapshots` existe déjà. Elle garde une ligne par personne et par module, et une règle empêche un module terminé de redevenir « commencé ».

1. Ajouter les cinq escales au catalogue du cours, avec un identifiant stable chacune.
2. Envoyer « commencée » et « terminée » par la route existante `/api/yo/progress`.
3. Garder les envois en attente hors ligne, avec le compte capturé au moment de l’action, comme l’italien.
4. Sur un nouvel appareil : reprendre au début de la première escale non terminée.

À savoir : les escales terminées pourraient alors apparaître dans le résumé partagé avec un prof, seulement si la personne accepte le partage pendant une réservation.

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

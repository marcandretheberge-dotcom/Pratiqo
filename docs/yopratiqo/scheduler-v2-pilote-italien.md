# YoPratiqo · Contrat du pilote italien de révision espacée

P2, après la Semaine 1. Ce contrat corrige les transitions, le budget pré-voyage et la mesure de rappel proposés par Muse le 3 décembre. Activation réservée au pilote italien après validation de la synchro. Les autres langues et les progressions v1 restent compatibles.

## Test d’acceptation principal

Un apprenant produit la bonne réponse sans aide, au premier essai, à chaque échéance. L’horloge simulée démarre à J0.

| Jour | Prochaine échéance affichée | État après la réponse |
| --- | --- | --- |
| 0 | J1 | en révision |
| 1 | J4 | en révision |
| 4 | J11 | en révision |
| 11 | J25 | maîtrisé, prime unique de 50 XP |
| 25 | J55 | maîtrisé |
| 55 | J115 | maîtrisé |
| 115 | J205 | maîtrisé |
| 205 | aucune | ancré, prime unique de 50 XP |

Les sept délais sont 1, 3, 7, 14, 30, 60 et 90 jours. Distinguer le dernier délai en attente de la réussite terminale. À J204, vérifier que le mot figure encore dans le calendrier et que le compteur de mots ancrés vaut zéro. Une révision anticipée ou une exposition intercalaire ne démontre pas 90 jours de rétention. Dans ce cas, garder le dernier délai en attente et recalculer l’échéance depuis l’exposition. Une réponse révélée ou erronée fait reculer d’un palier. Un double échec en leçon puis en repratique remet le mot au palier initial. Rejouer une tentative ou synchroniser deux appareils ne doit jamais doubler la prime. Tester la perte puis la reconquête de l’ancrage.

## Date de départ et capacité

Date facultative par langue, sur l’écran de destination et modifiable dans les réglages. Une date absente ou passée conserve le calendrier nominal. Le budget quotidien de 20 révisions avancées est ajustable. Calculer le plan sur la file entière avant pagination, et privilégier les paliers fragiles avec départage stable. Seuls les mots effectivement avancés reçoivent une échéance pré-départ. Conserver l’échéance nominale des autres. Avec 21 candidats de même priorité, un seul jour admissible et un budget de 20, vérifier 20 déplacements et une échéance intacte, y compris après rafraîchissement. Afficher « 20 à revoir avant ton départ ». Aucune promesse de report au retour avec la seule date de départ.

## Rappel sans aide après au moins 30 jours

Par apprenant et par langue, prendre les premières tentatives de production des 90 derniers jours. Pour chaque tentative, retrouver la dernière exposition connue du même mot strictement avant la tentative, même si elle précède la fenêtre d’observation. Inclure les indices révélateurs, corrections, leçons, reconnaissances et récapitulatifs ayant effectivement montré la réponse. Dénominateur : premières tentatives avec historique exploitable et délai réel ≥ 30 jours. Numérateur : réussites sans aide parmi ces tentatives. Les échecs et réussites assistées admissibles comptent au dénominateur. Une nouvelle tentative de la même question ne change pas le résultat initial. En cas d’historique incomplet, exclure l’observation.

Vérifier J0 réussite, J29 réponse révélée, J30 réussite : zéro observation admissible. Vérifier le délai exact de 30 jours, la séparation par langue, le dédoublonnage hors ligne, 19 observations sans pourcentage et 15 réussites sur 20 affichant 75 %. Tant que les événements ne permettent pas de reconstruire les expositions, afficher « Pas encore assez de données ».

## Vérification avant activation

Rejouer une progression italienne v1 et conserver ses échéances jusqu’à la prochaine tentative. Vérifier le même parcours sur le client et le serveur, puis via l’onglet À réviser, les compteurs et le fil d’activité. Confirmer que l’état ancré, les événements d’exposition et l’unicité des récompenses sont représentables dans le stockage réel avant de décider des migrations.
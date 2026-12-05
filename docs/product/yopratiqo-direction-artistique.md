# YoPratiqo · Direction artistique

L’interface prend la forme d’un atlas de voyage. Une photo permet de reconnaître la destination. Yoppo joue le rôle du compagnon qui aide à accomplir une action sur place. À Bologne, on voit les portiques, on tient un billet pour Florence et on cherche son train sur le tableau des départs.

## Le personnage et les lieux

| Élément | Règle de production | Application à Bologne |
| --- | --- | --- |
| Yoppo | Partir des poses approuvées du registre du compagnon. Conserver silhouette, proportions, sac et couleur des mains lors d’un redimensionnement ou d’une animation. | Pose carte au départ, guide au moment de l’indice, célébration au terme de la mission. |
| Destination | Choisir un lieu identifiable. Conserver l’auteur, la source, la licence et les modifications dans le dossier des images. Rendre le crédit consultable depuis l’exercice. | Les portiques de Girolamus figurent sur la couverture. Le libellé « Bologna Centrale » situe la mission. |
| Carte | Employer les mêmes poses que dans la mission. Les monuments peuvent être illustrés à partir d’un repère réel. Ils doivent rester lisibles à la taille d’un nœud de carte. | Les portiques donnent le motif à reprendre pour la future étape sur la carte. |
| Objet à manipuler | Le visuel sert à prendre une décision dans la langue cible. Les informations nécessaires à l’action restent disponibles en texte. | Deux trains vont à Florence. Le billet donne l’heure qui permet de choisir le bon. |

Pour accueillir une nouvelle destination, valider une photo créditée, une pose de Yoppo et une interaction ancrée dans le lieu avant de décliner le reste du parcours. Le futur rig Rive devra reproduire le personnage de référence aux tailles réelles de l’accueil, de la carte et de la leçon.

## Type, couleurs et commandes

| Usage | Traitement |
| --- | --- |
| Titre de voyage | Newsreader, casse de phrase, sur deux lignes si nécessaire. Sur une photo, vérifier la lisibilité aux deux extrémités du recadrage. |
| Annotation du journal | Caveat pour une note courte. Une instruction, une heure ou une correction garde la police de lecture. |
| Consigne et action | Inter. Une consigne, l’objet à consulter, puis les réponses dans l’ordre de lecture. Les commandes tactiles visent au moins 44 pixels CSS. |
| Surfaces et signalétique | Réutiliser les couleurs de surface, de texte et de lien de Pratiqo. Réserver une couleur locale à un objet reconnaissable, comme l’ambre du tableau ferroviaire. Doubler une couleur d’état d’un mot ou d’un pictogramme. |
| Lisibilité | Vérifier clavier, mise au point visible, texte français long, recadrage mobile et thèmes pris en charge. Sur les écrans partagés, examiner les états clair et sombre ensemble. |

Les polices sont servies par l’application. Leurs licences accompagnent les fichiers. [Newsreader et Caveat](../../public/fonts/yo/)

## Films et gestes

- Dans la leçon, l’affiche et « Continuer » sont disponibles dès l’ouverture. « Lire le film » lance le téléchargement. Le film respecte le choix de son de l’élève. Passer, interrompre ou reprendre la lecture préserve son résultat.
- Au Café, l’affiche reprend la première image du montage Japon–Marrakech–Paris. La boucle silencieuse peut démarrer une fois la page chargée et le navigateur disponible. En économie de données ou avec mouvements réduits, la personne choisit « Lire la vidéo ». L’accès au choix des langues reste indépendant de la lecture.
- Pour les nouveaux visuels, viser 200 Ko pour le héros mobile et 150 Ko par état d’animation. Mesurer à la fois la taille du fichier livré et les requêtes réellement faites avant la première action.

## Bologne · Destination de référence

![Deux écrans mobiles de la mission de Bologne, tableau des départs et annonce de changement de voie](assets/visual-polish/bologna-mobile.webp)

Ces deux captures proviennent de la même mission en français, à 390 × 844 pixels. La photo des portiques est de Girolamus, sous licence CC BY-SA 4.0. [Source et crédit](../../public/images/yo/italian/culture/CREDITS.md)

| Moment | Ce que l’élève doit pouvoir faire |
| --- | --- |
| Arrivée | Reconnaître Yoppo et le lieu, lire le billet et choisir le bon horaire sans fermer une introduction. |
| Au guichet | Demander de quelle voie part le train. Dans le parcours guidé, réécouter la phrase ou ouvrir l’indice. |
| Changement de voie | Écouter ou lire l’annonce, puis sélectionner le nouveau quai. |
| Lendemain | Rouvrir le parcours hors ligne sur le même appareil, essayer un autre trajet et retrouver le résultat obtenu avec ou sans correction. |

Le lot de référence passe de 1 006 075 à 482 985 octets pour les fichiers statiques comptabilisés par le générateur. Les deux enregistrements et le service worker sont comptés séparément. Les trois poses WebP totalisent 55 378 octets. L’image de ville et la pose carte pèsent ensemble 81 916 octets.

Après modification, reconstruire le lot et parcourir l’aller et le défi du lendemain. Vérifier le petit téléphone (320 px), le téléphone (390 px) et la fenêtre large (1 100 px). Couper le réseau après le téléchargement et essayer un mauvais quai avant de corriger. [Sources de la mission et vérification navigateur](../../tools/italy-by-train/)

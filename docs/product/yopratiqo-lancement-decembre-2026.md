# YoPratiqo · Feuille de route du 9 au 31 décembre 2026

**Objectif de livraison.** Pour les huit langues, chaque escale proposée avec un pass doit enseigner un module structuré. Le 31 décembre est la cible pour démontrer sur iPhone et Android le parcours vendu ou annoncé. Le point de capacité du 12 décembre doit tenir compte du volume réel de cours.

**Statut initial.** Plan proposé à la revue croisée de Claude et Codex. Les dates sont celles du Québec. Les huit langues cibles sont l’espagnol, l’italien, le français québécois, l’anglais, l’allemand, le portugais brésilien, le japonais et le mandarin. L’interface à vérifier est disponible en français, en anglais et en espagnol.

### Ce qu’on a déjà en main

Au 9 décembre, `origin/main` pointe sur `8c3fa990`. Les huit langues possèdent douze unités ou modules. Le mobile possède déjà une application Expo pour les deux plateformes et huit missions de terrain répertoriées dans son catalogue hors ligne. Chaque mission donne un point de départ concret pour l’immersion. Les cartes, les jeux et la profondeur atteinte restent à vérifier destination par destination.

**État au 10 décembre.** La PR #555 éprouve la carte et les passes d’essai. La PR #557 ajoute un exercice au Teatro Solís. Les trois mini-jeux ont servi à vérifier la navigation, la reprise et les tampons du prototype. La recette pédagogique des modules reste à faire.

### Trois résultats à consigner séparément le 31

| Résultat | Preuve à présenter à Marc-André |
|---|---|
| L’expérience est prête dans les huit langues | Huit fiches de langue signées par Claude et Codex. Chaque escale annoncée avec un pass a des leçons enseignées, des missions de langue, de la pratique et un quiz final sur son lieu. Les neuf destinations d’entrée ont été parcourues sur les deux plateformes. |
| Les applications sont prêtes à distribuer | Même contenu versionné dans un build iOS et un Android App Bundle signés. Installation, mise à jour, reprise et documents de boutique vérifiés. Statut exact de chaque soumission et identifiant du build. |
| Les voyages peuvent être vendus | Offre, prix et durée approuvés, contenu inclus achevé, paiement et récupération des droits éprouvés. Tant que cette ligne reste ouverte, les passes d’essai permettent de poursuivre le pilote gratuit. |

**Priorité du 10 décembre.** Construire le premier module de Montevideo au Palacio Salvo. Muse prépare les leçons, Claude et Codex examinent leur progression et les critères de passage avant de généraliser aux autres escales. La préparation iOS et Android continue en parallèle.

## Le voyage que l’équipe doit construire

**Unité du voyage.** Langue → destination → carte → escale (un module entier) → leçons et missions de langue successives → quiz culturel du lieu → prochaine escale. Le pass est utilisé au départ vers une nouvelle escale et couvre tout son contenu. L’apprenant peut quitter en cours de leçon et reprendre au même point.

**Destinations.** Montevideo est la carte débutante du voyage Uruguay. Palacio Salvo, Mercado del Puerto et Teatro Solís en sont les trois premières escales envisagées. Punta del Este porte la suite intermédiaire, puis Buenos Aires la dernière carte. La destination dicte les voix, le registre, le vocabulaire, les situations et les découvertes culturelles. À Montevideo, rencontrer quelqu’un sur la Plaza Independencia et comprendre le *vos* donnent un contexte aux premières leçons. En République dominicaine, les situations d’arrivée, d’hôtel, de restauration et de déplacement, les cahiers, les 12 lieux et le capstone A2 gardent leur place.

### Premier module à construire · Palacio Salvo

**Résultat pour le débutant.** À la fin de l’escale, il peut saluer quelqu’un sur la Plaza Independencia, se présenter, demander son nom et son origine, puis reconnaître une réponse nouvelle. Il peut aussi expliquer ce qu’il a découvert du lieu. Chaque séquence introduit une notion, la fait pratiquer dans plusieurs jeux, puis la réemploie dans une mission. L’ordre pédagogique ci-dessous est proposé pour la rédaction.

| Séquence | Ce qu’on enseigne | Ce que fait l’apprenant |
|---|---|---|
| Saluer et prendre congé | *Hola, buen día, buenas tardes, mucho gusto*. Choisir selon l’heure et la personne. | Yoppo rejoint le groupe devant le Palacio. L’apprenant salue une amie, puis adapte sa salutation pour le guide. |
| Se présenter et faire connaissance | *Me llamo…, soy de…, vivo en…*. Prénoms, pays, villes et vocabulaire de la première rencontre. | Il compose sa présentation en tuiles, demande « ¿Cómo te llamás? » et comprend le nom et l’origine d’une autre personne. |
| Utiliser les verbes et comprendre la grammaire | *Llamarse, ser, vivir* au présent, de *yo* à *vos*. À partir de phrases vues, distinguer *soy de* et *vivo en*, puis pratiquer la formulation d’une question. | Il change de personne ou de ville, reconstruit la phrase et réutilise les formes avec un nouvel interlocuteur. |
| Se retrouver sur la place | Vocabulaire de la place, de l’entrée, des nombres et de l’heure. Rappel des salutations et des verbes déjà appris. | Il retrouve le groupe, se présente, vérifie l’heure et demande de répéter. Le jeu de rendez-vous existant sert d’exercice dans cette séquence. |
| Découvrir le Palacio, puis passer son quiz | Enseigner quelques repères culturels dans les leçons et la visite avec Yoppo. Prévoir des sources et des textes relus localement. | Exemple après la visite : retrouver la place où se trouve le Palacio à partir des repères appris. Le résultat du quiz et celui des missions de langue sont conservés séparément. |

**Matériel déjà disponible.** Les leçons espagnoles « Retrouver le groupe », « Échanger un contact » et « Faire ralentir l’échange » offrent des dialogues, du vocabulaire et de la grammaire à adapter au *voseo*. Le module dominicain hôtel/aéroport fournit un modèle de profondeur et plusieurs types de pratique. Consigner pour chaque ressource ce qui sera repris, localisé ou créé. [Leçons espagnoles](../../lib/yo/spanish/lessons01to04.ts) · [Module dominicain](../../lib/yo/dominicanRepublicHotelAirport.ts) · [Écoute d’arrivée](../../lib/yo/dominicanArrivalListening.ts)

**Ce qu’on attend d’une escale.** Les situations du lieu servent tout au long de l’apprentissage. L’apprenant rencontre les formes linguistiques, les pratique en plusieurs séances et les réutilise. Les branches par intérêt enrichissent le parcours. Tout fait requis pour réussir le quiz culturel est enseigné sur le chemin commun. Un échec ramène à la matière à revoir. Les nouvelles tentatives, révisions et revisites d’une escale ouverte sont comprises dans l’accès.

**Direction artistique et essai de découverte.** La carte touristique de Montevideo se reconnaît à la rambla et à la silhouette du Palacio. Chaque ville choisit ses propres repères. Yoppo se déplace jusqu’au lieu choisi et le tampon porte un détail de ce lieu. En mode mouvement réduit, le changement de position et le tampon restent lisibles. Le 12, faire essayer la carte à une personne qui découvre YoPratiqo. Elle doit pouvoir montrer où elle est, dire ce que coûtera le prochain départ et le lancer sans aide. Reprendre le même essai pour les huit langues.

**Charge à recalculer le 12.** L’hypothèse de cinq escales sur chacune des neuf cartes représenterait 45 modules complets. Inventorier les leçons disponibles, la rédaction manquante, l’adaptation locale, les quiz et l’essai sur appareil. Mesurer la capacité sur un module révisé du début à la fin. Les jeux des PR #555 et #557 ont une valeur de réemploi comme activités. Le nombre de mini-jeux terminés ne mesure pas le nombre de modules prêts.

**Progression et passes.** Un pass d’accueil ouvre tout le module du Palacio Salvo. Réussir le travail linguistique prévu et le quiz final sur le Palacio rend le Mercado admissible au voyage. L’apprenant déclenche lui-même le départ et utilise alors son prochain pass, ou entre selon son droit d’accès à la destination. Réussir le quiz ne débite rien. La consultation de la carte est gratuite. L’absence d’un jour ne retire aucun acquis. Les cinq passes d’accueil, le renouvellement mensuel envisagé et les hypothèses commerciales demeurent soumis aux décisions sur les droits et les prix.

## Les huit langues et leurs preuves de livraison

| Langue et première carte | Acquis à réutiliser | Travail distinctif et preuve attendue |
|---|---|---|
| Espagnol · Montevideo et Saint-Domingue | Fondations de 36 leçons et 252 activités. Feria, jeu d’hôtel, 14 MP3 d’arrivée et capstone dominicain. | Construire et valider le module du Palacio, puis développer les modules Mercado et Teatro en réemployant leurs jeux. Relier les modules dominicains à leur carte avec leurs situations et leurs voix. Les deux destinations gardent leur progression propre. |
| Italien · Bologne | 36 leçons, 228 activités et un itinéraire existant de 12 villes. Mission de Bologne et révision italienne. | Utiliser la scène d’arrivée pour faire rejoindre le prochain lieu. Vérifier les anciennes sauvegardes, les bilans et le SRS sur les builds mobiles. Conserver les acquis de l’apprenant qui revient de Parme ou d’une autre ville. |
| Français québécois · Québec | 36 leçons, 252 activités, scène du premier quart. | Faire retrouver le lieu d’un rendez-vous de travail. Ajouter une branche par intérêt, des voix québécoises et la reprise de la consigne mal comprise. Faire revoir les affirmations de niveau ou de francisation avant publication. |
| Anglais · Ottawa | 36 leçons, 252 activités, commande au comptoir. | Placer le comptoir sur un itinéraire réel. Demander une commande pour emporter, vérifier son prix puis transférer la même intention dans un deuxième lieu. Distinguer variété canadienne et langue d’interface. |
| Allemand · Berlin | 36 leçons, 232 activités, tandem de Berlin. | Retrouver son partenaire, faire répéter le lieu, puis confirmer le rendez-vous. Vérifier le registre et la lisibilité sur téléphone des mots longs. |
| Portugais brésilien · Salvador | 36 leçons, 232 activités, scène de café. | Commander au café, explorer un intérêt lié à la culture locale et réemployer l’expression. Faire valider voix et vocabulaire brésiliens. Le portugais comme langue d’interface suit une décision distincte. |
| Japonais · Tokyo | 12 modules, 96 activités, 36 tours de rôle et une mission à l’atelier. | Choisir le bon registre à l’atelier et retrouver l’adresse suivante. Vérifier kana, kanji, aide de lecture, tuiles japonaises et lecture vocale sur les deux systèmes. |
| Mandarin · Pékin | 12 modules, 160 exercices et une maison de thé. | Commander puis vérifier la commande. Préserver caractères, pinyin et tons. Tester l’alignement des aides, l’affichage agrandi et une révision silencieuse. |

**Responsabilité par langue.** Muse prépare les leçons et leur adaptation au lieu. Codex branche les moteurs existants et éprouve la progression. Claude et Codex examinent le module complet et consignent leur verdict sur le même commit. Le réviseur local valide les dialogues, la variété de langue, la culture et les voix.

**Fiche par module.** Lieu, compétences visées, leçons et ordre, vocabulaire et points de grammaire, missions et critères de réussite, réemploi des acquis, notions locales enseignées et questions correspondantes du quiz, durée réelle mesurée, révision locale, reprise sur appareils et verdicts de Claude et Codex.

## Qui fait quoi, chaque nuit et chaque matin

| Rôle | Engagement pour chaque lot |
|---|---|
| Muse · développement de nuit | Part du dernier commit accepté et du lot choisi le soir. Travaille sur une branche isolée. Livre une amélioration jouable, ses tests, les régressions rencontrées et son rapport à copier le matin. Si une dépendance bloque, prend le prochain travail indépendant du tableau. |
| Codex · intégration et contre-revue | Le matin, ouvre le diff exact et l’aperçu, rejoue le cas normal et un cas d’échec, conserve les preuves. Implémente les moteurs et l’intégration des plateformes en journée. Revoit également toute correction écrite par Claude. |
| Claude · revue de chaque étape | Relit le plan initial puis chaque lot de Muse ou de Codex. Vérifie le parcours apprenant, le code, les tests et l’expérience sur écran. Discute chaque divergence avec Codex. Une modification après revue reçoit une nouvelle vérification sur le nouveau commit. |
| Marc-André · produit et décision de sortie | Tranche la portée commerciale, les intérêts, les destinations proposées et la publication. Désigne les personnes qui valident chaque variété de langue et qui disposent des téléphones de test. |
| Réviseurs locaux et testeurs sur appareils | Valident les situations naturelles, les faits culturels et les voix. Fournissent modèle, version du système, build et observation sur iPhone ou Android. |

**Cadence proposée, heure du Québec.** Le soir, Codex et Claude fixent avec le tableau un résultat observable pour la nuit. Muse travaille chaque nuit, y compris pendant la période des Fêtes, selon sa disponibilité effective. Le matin, le rapport de Muse est collé dans ce fil. Codex reproduit le résultat et répond à Claude avec la même référence. Claude rend son verdict. Codex consigne l’accord ou rouvre le lot. Un lot bloqué conserve son propriétaire et sa prochaine action. Une absence de réponse laisse la revue ouverte.

**Ce que Muse colle chaque matin.** « Nuit du … au … | Lot et langue | Branche, commit, PR, aperçu | Ce que l’apprenant peut faire maintenant | Ce que j’ai exécuté, appareil ou navigateur, résultat | Échec restant et manière de le reproduire | Décision ou contre-épreuve demandée à Claude et Codex | Prochain lot indépendant. »

**Verdict au même endroit.** Claude et Codex inscrivent chacun *accepté*, *à corriger* ou *bloqué*, le commit et la raison. Préciser ce que le verdict couvre : activité isolée, module complet, mécanique de voyage ou plateforme. La validation d’un module exige l’essai du parcours linguistique entier, du quiz local et du départ suivant.

## Calendrier · du 9 au 20 décembre

Chaque ligne désigne la nuit de Muse et le résultat à examiner le lendemain. Les builds, l’intégration et le recrutement avancent en journée avec Codex et Claude.

| Nuit → matin | Lot de Muse | Travail de jour et preuve de sortie |
|---|---|---|
| 9 → 10 | #555. Débit incertain, verrou du Mercado avant tampon, grand texte. Rejouer aussi Teatro Solís. | Claude relit cette feuille et le diff. Codex reproduit chaque correction et le solde 5 → 4 → 3. Identifier les comptes Apple et Google, les signataires, les testeurs et deux appareils physiques. |
| 10 → 11 | Exploiter l’inventaire déjà fait. Au Palacio, séquencer les leçons, rattacher les ressources existantes, rédiger les premières rencontres et les questions de culture avec leurs sources. | Valider objectifs, ordre et valeur du module. Poursuivre la préparation des versions iOS et Android, des appareils et de la piste Play applicable. |
| 11 → 12 | Assembler les leçons du Palacio et leurs missions, la visite et le quiz culturel. Distinguer les supports réutilisables au Mercado et au Teatro. | Tester la première séquence enseignée et ajuster les volumes à la portée arrêtée avec Marc-André. Recalculer le calendrier des huit langues. |
| 12 → 13 | Décrire et éprouver la reprise de leçon, la réussite des missions, le résultat culturel, l’admissibilité et le départ vers le prochain lieu. | Codex teste arrêt/reprise, tentative de quiz ratée et réussie, absence de pass, achat de destination et revisite selon les droits retenus. Claude vérifie les états dans l’interface et le solde. |
| 13 → 14 | Intégrer le voyage RD et Bologne, adapter une activité par intérêt, vérifier les anciennes sauvegardes italiennes. | Trois destinations de référence jouables sur iPhone et Android. Rejouer l’hôtel en silence, le premier voyage et la revisite. Revoir #551 avec #555 sur la même version. |
| 14 → 15 | Québec et Ottawa. Relier les leçons aux cartes, intégrer le premier quart et le comptoir, faire revoir les dialogues. | Codex et Claude vérifient qu’un apprenant sait choisir son lieu, reprendre une manche et trouver sa pratique rapide dans les deux langues. |
| 15 → 16 | Berlin et Salvador. Scènes de rendez-vous et de café, branche culturelle et banques de rappels. | Tester registres, monnaie et prix dans les dialogues, largeur des tuiles et voix. Corriger les erreurs de variété avec les réviseurs locaux. |
| 16 → 17 | Tokyo et Pékin. Brancher l’atelier et la maison de thé, les aides de lecture et les alternatives silencieuses. | Vérifier les écritures sur iOS et Android, avec et sans aide. Les huit langues doivent maintenant avoir un premier trajet jouable en intégration. |
| 17 → 18 | Étendre les escales débutantes et construire la carte intermédiaire de Punta del Este avec le contenu approuvé. | Codex relie les erreurs par objectif au récapitulatif de séance et au SRS. Déployer le même adaptateur de langue selon le catalogue, avec sauvegarde serveur et reprise sur compte. Vérifier que l’apprenant espagnol reçoit bien des révisions espagnoles. |
| 18 → 19 | Construire la dernière carte vers Buenos Aires et les bilans prévus. Cartographier les suites intermédiaires des autres voyages. | Claude compare progression, placement et droit d’accès. Codex teste le parcours complet d’un débutant et celui d’un apprenant expérimenté. |
| 19 → 20 | Fermer les trous des neuf destinations, finir textes, illustrations et audio du périmètre vendu ou annoncé. | Revue de capacité. Compter par destination les escales réellement terminées, les voix relues et les blocages. Affecter les journées restantes aux écarts qui empêchent le 8/8. |

## Calendrier · du 20 au 31 décembre

| Nuit → matin | Lot de Muse | Travail de jour et preuve de sortie |
|---|---|---|
| 20 → 21 | Traiter les bilans, le « je peux », les missions et artefacts manquants. Vérifier le compte de production et les métadonnées Four Strands. Fermer les écarts de parité A1 de chaque langue. | Claude et Codex examinent les huit fiches de parité. Produire le premier candidat installé sur les deux plateformes avec le manifeste de contenu figé. |
| 21 → 22 | Parcours sans réseau, reconnexion, stockage plein, lecture incertaine, double toucher, interruption, compte sur un deuxième appareil. | Prouver que le solde, les révisions, les XP et les tampons sont cohérents et que les achats en environnement d’essai sont idempotents si la vente est retenue. |
| 22 → 23 | Vérifier navigation au lecteur d’écran, texte agrandi, modes clair et sombre, mouvement réduit et première utilisation silencieuse. | Jouer les neuf destinations sur iPhone et Android. Filmer les cas critiques et répéter les parcours défaillants. Préparer les captures de boutique depuis le build candidat. |
| 23 → 24 | Reprendre les problèmes liés aux petits écrans, aux interruptions et aux écritures. Rassembler les versions de contenu validées. | Si tous les critères applicables sont verts, viser la soumission Apple. Sur Play, demander l’accès à la production dès que le compte y est admissible. Faire relire les dossiers de boutique par Claude. |
| 24 → 25 | Rejouer le candidat avec installation neuve et mise à jour depuis la bêta. Trier les retours des testeurs et des boutiques. | Vérifier l’identité du build, les droits récupérés et les avis de confidentialité. Garder une personne de garde convenue pour les réponses pendant les Fêtes. |
| 25 → 26 | Traiter la régression la plus grave encore ouverte. Reproduire sur l’autre plateforme. | Claude et Codex valident le correctif sur le nouveau build. Pour Play, déposer la version de production dès que l’accès est accordé et les critères internes satisfaits. |
| 26 → 27 | Tester le réseau lent et le chargement à froid des cartes et des jeux sur Android de milieu de gamme et petit iPhone. | Comparer au relevé du 12. Corriger les écrans vides, actions qui semblent bloquées et téléchargements superflus. |
| 27 → 28 | Rejouer les chemins commerciaux en bac à sable si retenus. Dans la version gratuite, chercher les prix, liens d’achat ou accès promis par erreur. | Vérifier le texte exact du portefeuille, l’offre de la destination, les dates d’accès et le traitement des transactions interrompues. |
| 28 → 29 | Fermer les retours de langue et de boutique. Refaire toutes les traversées affectées par un correctif tardif. | Préparer un second candidat si nécessaire. Inscrire pour chaque langue quelles cartes et quels niveaux sont réellement livrés. |
| 29 → 30 | Générale de lancement. Repartir d’une installation vierge, avancer, quitter, reprendre, revisiter et retrouver une erreur à réviser. | Claude et Codex signent la matrice finale sur les mêmes versions. Vérifier la procédure de suspension des ventes et de retour à une version stable sans retirer de droit acquis. |
| 30 → 31 | Consolider les preuves, incidents restants et états Apple/Google. Aucun changement tardif sans contre-épreuve sur le build final. | Marc-André décide de l’ouverture. Émettre **huit verdicts de langue, deux verdicts de plateforme et un verdict commercial**, avec responsable et date pour toute ligne bloquée. |

**Point de capacité du 12, actualisé le 20.** Mesurer pour chaque destination le travail par module entier, depuis la rédaction jusqu’à l’essai de l’apprenant. Distinguer un module déjà enseigné à localiser, une séquence incomplète et un mini-jeu utilisable comme exercice. Ajouter les délais de relecture humaine, audio et mobile. Si la date projetée excède le 31, présenter à Marc-André les écarts, les ressources nécessaires et la première date crédible.

**Si le calendrier glisse.** Réduire d’abord les variantes décoratives, les animations supplémentaires et les activités facultatives en doublon. Conserver les huit langues, leurs parcours, les preuves de progression et les essais sur les deux appareils. Une carte incomplète reste identifiée en pilote. Si une langue manque de parité, reporter l’ouverture publique globale et conserver le build en test. Si seule une boutique examine encore le dossier, consigner « soumis, en examen » avec sa date.

## Comment décider qu’une langue est prête

| Domaine | Test d’acceptation à enregistrer |
|---|---|
| Carte et immersion | Chaque escale annoncée donne accès à un module propre à la destination. La carte et le lecteur d’écran distinguent lieu consulté, module ouvert, leçon en cours, quiz local réussi et départ admissible. Les intérêts sont facultatifs. |
| Jeu et apprentissage | Rejouer les leçons en ordre, faire une erreur, retrouver la notion, quitter entre deux séances et reprendre. Vérifier la réussite des missions linguistiques, puis celle du quiz culturel. Après un seul mini-jeu, le module reste en cours. Après un quiz raté, la reprise et le nouvel essai ne consomment rien. |
| Parité pédagogique | Vérifier pour chaque langue les portes, bilans à 80 % sur la première réponse, 20 descripteurs A1 autoévalués, guide de grammaire, coach Yoppo, quotidien local, XP et artefacts durables. Vérifier le catalogue SRS par langue et l’échelle partagée 1/3/7/14/30/60/90 jours. Pour la RD, garder trois bilans A1 proposés et un capstone A2 séparé. Distinguer les fonctions déjà livrées de celles encore à produire. |
| Mesure honnête | Distinguer reconnaissance, reconstruction guidée et production indépendante. Les tuiles témoignent de reconstruction guidée. Auditer par module le seuil P3 de 60 % de production en événements et en décisions, dont 30 % du total en production libre, dictée incluse lorsqu’elle existe. Documenter l’écart avec le parcours tactile. Marc-André tranche la preuve admise pour le public. Une activité orale indépendante peut être évaluée séparément et avec consentement. Chaque « je peux » reste sous le contrôle de l’apprenant. |
| Continuité et économie | Prouver sur compte que la même erreur est révisable sur un deuxième appareil. Tester une écriture refusée, une lecture de confirmation perdue, une nouvelle tentative, deux ouvertures et la revisite. Une seule dépense, un seul gain. Éprouver séparément les données d’essai locales et les droits associés au compte. |
| Lisibilité et réactivité | Sur les deux systèmes, tester petit écran, texte à 200 % ou grand texte système, VoiceOver/TalkBack, contraste, zones sûres, retour Android, mode silencieux et mouvement réduit. Viser 44 points sur iOS et 48 dp sur Android pour les commandes principales. Mesurer au moins cinq démarrages comparables par plateforme. Cibles de travail à confirmer le 12 : premier jeu prêt en 3 s au 75e percentile sur réseau de test et réponse visible au toucher en 150 ms. |
| Preuves de sortie | Neuf destinations × deux plateformes donnent **18 traversées obligatoires sur appareils physiques**. Vérifier en plus les libellés FR/EN/ES sur chaque destination, la navigation de toutes les escales par test automatisé et les anciens liens. Chaque défaillance touchant l’argent, la progression, l’accès ou la jouabilité rouvre la revue. |

**Décision sur les boutiques.** Produire un build signé installable via TestFlight et un AAB signé sur la piste Google retenue. Vérifier signature, identité de l’app, SDK/API exigés au dépôt, permissions, confidentialité et Data safety, support, suppression du compte si l’app permet d’en créer un, captures exactes, accès du réviseur et récupération après mise à jour. Vérifier les achats numériques avec StoreKit et Play Billing quand la vente est activée. Un achat en bac à sable reste une preuve de test. Les dates d’acceptation et de visibilité publique appartiennent aux boutiques.

## Décisions de Marc-André et premier mandat

| Quand | Décision | Travail qui peut continuer immédiatement |
|---|---|---|
| 10 déc. | Qui a les accès de signature, les comptes Apple et Play, un iPhone, un Android et les coordonnées des testeurs et réviseurs ? Vérifier le type et l’ancienneté du compte Play. | Construire les jeux et les cartes. Si le compte Play est personnel et a été créé après le 13 novembre 2023, prévoir au moins 12 testeurs inscrits sans interruption pendant 14 jours, puis demander l’accès à la production. En visant 12 inscriptions effectives le 10, la première demande possible tombe le 24 à l’heure correspondante. |
| 12 déc. | Les cinq passes de bienvenue sont-ils partagés entre langues ou accordés par destination ? Quand le pass mensuel est-il accordé ? Quels droits et quelle durée donne un achat ? | Garder cinq passes d’essai locaux et un jeu complet sans achat. Éprouver les règles commerciales dans un environnement d’essai distinct. |
| 12 déc. | Valider la charge par escale, la preuve de réussite linguistique, le seuil et les reprises du quiz culturel et le placement des apprenants expérimentés. | Préparer les leçons et tracer pour chaque question du quiz où sa matière est enseignée. |
| 14 déc. | Choisir l’offre envisagée pour la sortie, sous réserve de validation commerciale et juridique. Les hypothèses sont **5,99 $ CA le pass, 29,99 $ CA le voyage Uruguay et 299 $ CA tous les cours en un paiement**. Confirmer aussi le contenu effectivement inclus. | Continuer la bêta gratuite. Préparer le catalogue et les essais de droits. La vente attend une décision écrite, le parcours effectivement livré et les validations boutiques. |

**Prochain mandat de Muse**

> Construis le module d’ouverture du Palacio Salvo. Pars des trois premières leçons espagnoles et compare leur richesse au module hôtel/aéroport dominicain. Livre l’ordre des leçons, les objectifs de langue, les dialogues uruguayens, les exercices tactiles, les missions, les contenus culturels sourcés et le quiz qui s’y rapporte. Indique ce qu’un débutant peut faire à la fin et quels éléments restent à écrire ou à relire.

**Prochaine revue de Claude et Codex**

> Jouer le module comme un débutant. Vérifier où chaque compétence est enseignée avant d’être évaluée, la richesse de la pratique, l’ancrage uruguayen, la reprise d’une leçon et les deux conditions du départ. Conserver les anciens droits d’accès et débits d’essai lors de l’évolution du prototype. Un tampon de mini-jeu ne constitue pas une preuve de réussite de tout le nouveau module.

### Repères de travail

- [Catalogue des missions mobiles](../../apps/mobile/src/offline/generated/catalog.json) · [Application iOS et Android](../../apps/mobile/README.md) · [Profils de build](../../apps/mobile/eas.json) · [Feuille technique existante](yopratiqo-overnight-roadmap.md).
- [#555 · Pilote Montevideo](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/555) · [#551 · Accessibilité](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/551) · [#545 · Métadonnées](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/545) · [#550 · Vente fermée](https://github.com/marcandretheberge-dotcom/Pratiqo/pull/550).
- [Apple · TestFlight](https://developer.apple.com/testflight/) · [Apple · App Review](https://developer.apple.com/app-store/review/guidelines/) · [Google · Test fermé conditionnel](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en) · [Google · Android App Bundle](https://developer.android.com/guide/app-bundle) · [Google · Data safety](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en).

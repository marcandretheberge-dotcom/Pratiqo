window.yoTalkData={
  "city": "bologne",
  "scenes": [
    {
      "id": "cafe",
      "title": "Au café",
      "role": "La barista",
      "ask": [
        "Buongiorno!",
        "Bonjour !"
      ],
      "paths": [
        {
          "pick": [
            "Un cappuccino, per favore.",
            "Un cappuccino, s’il vous plaît."
          ],
          "turns": [
            {
              "ask": [
                "Con che latte?",
                "Avec quel lait ?"
              ],
              "goal": "Choisis du lait d’avoine.",
              "say": [
                "Con latte d’avena, grazie.",
                "Avec du lait d’avoine, merci."
              ],
              "wrong": [
                "Con latte di soia, grazie.",
                "Soia veut dire « soya ». Cherche le mot qui désigne l’avoine."
              ]
            },
            {
              "ask": [
                "Anche un cornetto?",
                "Un croissant aussi ?"
              ],
              "goal": "Ajoute un croissant à la crème.",
              "say": [
                "Sì, uno alla crema.",
                "Oui, un à la crème."
              ],
              "wrong": [
                "No, solo il cappuccino.",
                "Tu viens de refuser le croissant. Demande celui à la crème."
              ]
            }
          ],
          "end": "Ton cappuccino au lait d’avoine et ton croissant à la crème sont prêts."
        },
        {
          "pick": [
            "Un caffè, per favore.",
            "Un espresso, s’il vous plaît."
          ],
          "turns": [
            {
              "ask": [
                "Normale o decaffeinato?",
                "Ordinaire ou décaféiné ?"
              ],
              "goal": "Demande un décaféiné.",
              "say": [
                "Un decaffeinato, grazie.",
                "Un décaféiné, merci."
              ],
              "wrong": [
                "Un caffè normale, grazie.",
                "Normale désigne le café ordinaire, avec caféine."
              ]
            },
            {
              "ask": [
                "Lo beve qui?",
                "Vous le prenez ici ?"
              ],
              "goal": "Tu préfères l’emporter.",
              "say": [
                "No, da portare via.",
                "Non, pour emporter."
              ],
              "wrong": [
                "Sì, lo bevo qui.",
                "Qui signifie « ici ». Demande ton café pour emporter."
              ]
            }
          ],
          "end": "Tu repars avec ton décaféiné."
        }
      ]
    },
    {
      "id": "hotel",
      "title": "À la réception",
      "role": "La réceptionniste",
      "ask": [
        "Ha una prenotazione?",
        "Vous avez une réservation ?"
      ],
      "paths": [
        {
          "pick": [
            "Sì, ho prenotato.",
            "Oui, j’ai réservé."
          ],
          "turns": [
            {
              "ask": [
                "Come si chiama?",
                "Comment vous appelez-vous ?"
              ],
              "goal": "Présente-toi sous le nom de Nina Rossi.",
              "say": [
                "Mi chiamo Nina Rossi.",
                "Je m’appelle Nina Rossi."
              ],
              "wrong": [
                "Mi chiamo Nina Russo.",
                "Le nom de ta réservation se termine par « i »."
              ]
            },
            {
              "ask": [
                "Una notte, giusto?",
                "Une nuit, c’est bien ça ?"
              ],
              "goal": "Rectifie la durée. Tu restes deux nuits.",
              "say": [
                "No, resto due notti.",
                "Non, je reste deux nuits."
              ],
              "wrong": [
                "Sì, solo una notte.",
                "Tu as confirmé une seule nuit. Il en faut deux."
              ]
            }
          ],
          "end": "La réception retrouve ta réservation et confirme tes deux nuits."
        },
        {
          "pick": [
            "No, cerco una camera.",
            "Non, je cherche une chambre."
          ],
          "turns": [
            {
              "ask": [
                "Singola o doppia?",
                "Simple ou double ?"
              ],
              "goal": "Demande une chambre pour une personne.",
              "say": [
                "Una singola, per favore.",
                "Une chambre simple, s’il vous plaît."
              ],
              "wrong": [
                "Una doppia, per favore.",
                "Doppia désigne une chambre double."
              ]
            },
            {
              "ask": [
                "Con colazione?",
                "Avec le déjeuner ?"
              ],
              "goal": "Tu déjeuneras en ville. Refuse le déjeuner.",
              "say": [
                "No, senza colazione.",
                "Non, sans déjeuner."
              ],
              "wrong": [
                "Sì, con colazione.",
                "Con veut dire « avec ». Il te faut le contraire."
              ]
            }
          ],
          "end": "Tu prends une chambre simple sans déjeuner."
        }
      ]
    },
    {
      "id": "taxi",
      "title": "En taxi",
      "role": "La chauffeuse",
      "ask": [
        "Dove andiamo?",
        "Où allons-nous ?"
      ],
      "paths": [
        {
          "pick": [
            "Alla stazione, per favore.",
            "À la gare, s’il vous plaît."
          ],
          "turns": [
            {
              "ask": [
                "Bologna Centrale?",
                "La gare de Bologne Centrale ?"
              ],
              "goal": "Confirme que c’est bien la gare centrale.",
              "say": [
                "Sì, a Bologna Centrale.",
                "Oui, à Bologne Centrale."
              ],
              "wrong": [
                "No, alla stazione degli autobus.",
                "Tu viens de demander la gare routière."
              ]
            },
            {
              "ask": [
                "Ha fretta?",
                "Vous êtes pressé ?"
              ],
              "goal": "Précise que ton train part bientôt.",
              "say": [
                "Sì, il treno parte tra poco.",
                "Oui, le train part bientôt."
              ],
              "wrong": [
                "No, ho molto tempo.",
                "Tu viens de dire que tu as beaucoup de temps."
              ]
            }
          ],
          "end": "La chauffeuse sait que tu dois bientôt prendre ton train à Bologne Centrale."
        },
        {
          "pick": [
            "All’aeroporto, per favore.",
            "À l’aéroport, s’il vous plaît."
          ],
          "turns": [
            {
              "ask": [
                "Partenze o arrivi?",
                "Départs ou arrivées ?"
              ],
              "goal": "Tu vas chercher quelqu’un aux arrivées.",
              "say": [
                "Agli arrivi, grazie.",
                "Aux arrivées, merci."
              ],
              "wrong": [
                "Alle partenze, grazie.",
                "Partenze indique les départs."
              ]
            },
            {
              "ask": [
                "Le serve una ricevuta?",
                "Il vous faut un reçu ?"
              ],
              "goal": "Demande un reçu pour la course.",
              "say": [
                "Sì, una ricevuta, grazie.",
                "Oui, un reçu, merci."
              ],
              "wrong": [
                "No, non serve.",
                "Tu viens de dire que tu n’en as pas besoin."
              ]
            }
          ],
          "end": "Tu descends aux arrivées avec ton reçu."
        }
      ]
    },
    {
      "id": "restaurant",
      "title": "À la trattoria",
      "role": "La serveuse",
      "ask": [
        "Cosa prende?",
        "Que prenez-vous ?"
      ],
      "paths": [
        {
          "pick": [
            "Vorrei le tagliatelle.",
            "Je voudrais des tagliatelles."
          ],
          "turns": [
            {
              "ask": [
                "Al ragù o ai funghi?",
                "Au ragù ou aux champignons ?"
              ],
              "goal": "Choisis la sauce à la viande.",
              "say": [
                "Al ragù, per favore.",
                "Au ragù, s’il vous plaît."
              ],
              "wrong": [
                "Ai funghi, per favore.",
                "Funghi signifie « champignons »."
              ]
            },
            {
              "ask": [
                "Vuole del parmigiano?",
                "Vous voulez du parmesan ?"
              ],
              "goal": "Demande un peu de parmesan.",
              "say": [
                "Sì, solo un po’.",
                "Oui, juste un peu."
              ],
              "wrong": [
                "No, niente formaggio.",
                "Niente formaggio signifie « pas de fromage »."
              ]
            }
          ],
          "end": "On te sert des tagliatelles au ragù avec un peu de parmesan."
        },
        {
          "pick": [
            "Prendo i tortellini.",
            "Je prends les tortellinis."
          ],
          "turns": [
            {
              "ask": [
                "In brodo o alla panna?",
                "Dans le bouillon ou à la crème ?"
              ],
              "goal": "Commande les tortellinis dans le bouillon.",
              "say": [
                "In brodo, grazie.",
                "Dans le bouillon, merci."
              ],
              "wrong": [
                "Alla panna, grazie.",
                "Panna veut dire « crème »."
              ]
            },
            {
              "ask": [
                "E da bere?",
                "Et comme boisson ?"
              ],
              "goal": "Prends de l’eau pétillante.",
              "say": [
                "Acqua frizzante, per favore.",
                "De l’eau pétillante, s’il vous plaît."
              ],
              "wrong": [
                "Acqua naturale, per favore.",
                "Acqua naturale désigne l’eau plate."
              ]
            }
          ],
          "end": "Tu accompagnes tes tortellinis au bouillon d’une eau pétillante."
        }
      ]
    },
    {
      "id": "ticket",
      "title": "Un billet de train",
      "role": "La guichetière",
      "ask": [
        "Per dove?",
        "Pour quelle destination ?"
      ],
      "paths": [
        {
          "pick": [
            "Un biglietto per Modena.",
            "Un billet pour Modène."
          ],
          "turns": [
            {
              "ask": [
                "Solo andata?",
                "Un aller simple ?"
              ],
              "goal": "Demande l’aller-retour.",
              "say": [
                "Andata e ritorno, grazie.",
                "Un aller-retour, merci."
              ],
              "wrong": [
                "Sì, solo andata.",
                "Solo andata veut dire « aller simple »."
              ]
            },
            {
              "ask": [
                "Quando torna?",
                "Quand revenez-vous ?"
              ],
              "goal": "Précise que tu reviens ce soir.",
              "say": [
                "Torno questa sera.",
                "Je reviens ce soir."
              ],
              "wrong": [
                "Torno domani mattina.",
                "Domani mattina signifie « demain matin »."
              ]
            }
          ],
          "end": "Tu fais l’aller-retour à Modène dans la journée."
        },
        {
          "pick": [
            "Due biglietti per Firenze.",
            "Deux billets pour Florence."
          ],
          "turns": [
            {
              "ask": [
                "Per oggi o per domani?",
                "Pour aujourd’hui ou pour demain ?"
              ],
              "goal": "Choisis demain matin.",
              "say": [
                "Per domani mattina.",
                "Pour demain matin."
              ],
              "wrong": [
                "Per oggi pomeriggio.",
                "Oggi pomeriggio signifie « cet après-midi »."
              ]
            },
            {
              "ask": [
                "Volete posti vicini?",
                "Vous voulez des places voisines ?"
              ],
              "goal": "Demande à voyager côte à côte.",
              "say": [
                "Sì, due posti vicini.",
                "Oui, deux places côte à côte."
              ],
              "wrong": [
                "No, vanno bene separati.",
                "Separati indique que des places séparées te conviennent."
              ]
            }
          ],
          "end": "Vous avez deux places voisines pour Florence demain matin."
        }
      ]
    },
    {
      "id": "directions",
      "title": "Trouver son chemin",
      "role": "Ton amie au téléphone",
      "ask": [
        "Dove sei adesso?",
        "Où es-tu en ce moment ?"
      ],
      "paths": [
        {
          "pick": [
            "Sono sotto i portici.",
            "Je suis sous les portiques."
          ],
          "turns": [
            {
              "ask": [
                "Vedi le due torri?",
                "Tu vois les deux tours ?"
              ],
              "goal": "Dis que tu ne les vois pas.",
              "say": [
                "No, non le vedo.",
                "Non, je ne les vois pas."
              ],
              "wrong": [
                "Sì, le vedo bene.",
                "Tu as dit que tu les voyais bien."
              ]
            },
            {
              "ask": [
                "Cosa vedi?",
                "Qu’est-ce que tu vois ?"
              ],
              "goal": "Signale la pharmacie devant toi.",
              "say": [
                "Vedo una farmacia.",
                "Je vois une pharmacie."
              ],
              "wrong": [
                "Vedo una libreria.",
                "Libreria veut dire « librairie »."
              ]
            }
          ],
          "end": "Ton amie te rejoint devant la pharmacie sous les portiques."
        },
        {
          "pick": [
            "Sono in piazza.",
            "Je suis sur la place."
          ],
          "turns": [
            {
              "ask": [
                "Cerchi il museo?",
                "Tu cherches le musée ?"
              ],
              "goal": "Précise que tu cherches le musée Morandi.",
              "say": [
                "Sì, il Museo Morandi.",
                "Oui, le musée Morandi."
              ],
              "wrong": [
                "No, cerco il mercato.",
                "Mercato désigne le marché."
              ]
            },
            {
              "ask": [
                "Gira a destra dopo il bar.",
                "Tourne à droite après le café."
              ],
              "goal": "Confirme la direction en la répétant.",
              "say": [
                "A destra dopo il bar?",
                "À droite après le café ?"
              ],
              "wrong": [
                "A sinistra dopo il bar?",
                "Sinistra signifie « gauche »."
              ]
            }
          ],
          "end": "Tu as confirmé où tourner pour rejoindre le musée."
        }
      ]
    },
    {
      "id": "shop",
      "title": "Au marché",
      "role": "La marchande",
      "ask": [
        "Cosa cerca?",
        "Que cherchez-vous ?"
      ],
      "paths": [
        {
          "pick": [
            "Cerco una sciarpa.",
            "Je cherche un foulard."
          ],
          "turns": [
            {
              "ask": [
                "Le piace quella blu?",
                "Le bleu vous plaît ?"
              ],
              "goal": "Demande le prix du foulard bleu.",
              "say": [
                "Quanto costa quella blu?",
                "Combien coûte le bleu ?"
              ],
              "wrong": [
                "Quanto costa quella rossa?",
                "Rossa désigne la couleur rouge."
              ]
            },
            {
              "ask": [
                "Venti euro. La prende?",
                "Vingt euros. Vous le prenez ?"
              ],
              "goal": "Le prix te convient. Accepte.",
              "say": [
                "Sì, la prendo.",
                "Oui, je le prends."
              ],
              "wrong": [
                "No, è troppo cara.",
                "Tu trouves le foulard trop cher et tu refuses."
              ]
            }
          ],
          "end": "Tu choisis le foulard bleu au prix proposé."
        },
        {
          "pick": [
            "Cerco una borsa.",
            "Je cherche un sac."
          ],
          "turns": [
            {
              "ask": [
                "Questa costa trenta euro.",
                "Celui-ci coûte trente euros."
              ],
              "goal": "Demande un sac moins cher.",
              "say": [
                "Ne ha una meno cara?",
                "Vous en avez un moins cher ?"
              ],
              "wrong": [
                "Ne ha una più grande?",
                "Più grande concerne la taille du sac."
              ]
            },
            {
              "ask": [
                "Questa piccola costa quindici.",
                "Ce petit sac coûte quinze euros."
              ],
              "goal": "Demande à payer par carte.",
              "say": [
                "Posso pagare con la carta?",
                "Je peux payer par carte ?"
              ],
              "wrong": [
                "Posso pagare in contanti?",
                "In contanti signifie « en argent comptant »."
              ]
            }
          ],
          "end": "Tu choisis le petit sac et demandes à payer par carte."
        }
      ]
    },
    {
      "id": "friends",
      "title": "Faire connaissance",
      "role": "Sam",
      "ask": [
        "Ciao! Io sono Sam. Come ti chiami?",
        "Salut ! Moi, c’est Sam. Comment tu t’appelles ?"
      ],
      "paths": [
        {
          "pick": [
            "Mi chiamo Nina.",
            "Je m’appelle Nina."
          ],
          "turns": [
            {
              "ask": [
                "Di dove sei?",
                "D’où viens-tu ?"
              ],
              "goal": "Dis que tu viens de Montréal.",
              "say": [
                "Sono di Montréal.",
                "Je viens de Montréal."
              ],
              "wrong": [
                "Sono di Bologna.",
                "Bologna est le nom italien de Bologne."
              ]
            },
            {
              "ask": [
                "Cosa facciamo stasera?",
                "Qu’est-ce qu’on fait ce soir ?"
              ],
              "goal": "Invite Sam au cinéma.",
              "say": [
                "Andiamo al cinema insieme?",
                "On va au cinéma ensemble ?"
              ],
              "wrong": [
                "Andiamo al museo insieme?",
                "Museo veut dire « musée »."
              ]
            }
          ],
          "end": "Tu t’es présentée à Sam et tu lui as proposé une soirée au cinéma."
        },
        {
          "pick": [
            "Mi chiamo Alex.",
            "Je m’appelle Alex."
          ],
          "turns": [
            {
              "ask": [
                "Come stai?",
                "Comment ça va ?"
              ],
              "goal": "Réponds que tu vas bien et remercie Sam.",
              "say": [
                "Sto bene, grazie.",
                "Je vais bien, merci."
              ],
              "wrong": [
                "Sto male, grazie.",
                "Male indique que tu vas mal."
              ]
            },
            {
              "ask": [
                "Ti va un caffè?",
                "Ça te dit de prendre un café ?"
              ],
              "goal": "Accepte et propose demain matin.",
              "say": [
                "Sì, domani mattina va bene?",
                "Oui, demain matin, ça va ?"
              ],
              "wrong": [
                "Sì, stasera va bene?",
                "Stasera signifie « ce soir »."
              ]
            }
          ],
          "end": "Tu proposes à Sam de prendre un café demain matin."
        }
      ]
    }
  ],
  "audio": {
    "Con che latte?": "../dialogues/bologne/84233f667e7c.mp3",
    "Anche un cornetto?": "../dialogues/bologne/757bc7d5fd4f.mp3",
    "Normale o decaffeinato?": "../dialogues/bologne/2f9807f555ea.mp3",
    "Lo beve qui?": "../dialogues/bologne/431821d6bf7e.mp3",
    "Ha una prenotazione?": "../dialogues/bologne/6fa985b21d80.mp3",
    "Una notte, giusto?": "../dialogues/bologne/e7932dcf9c96.mp3",
    "Singola o doppia?": "../dialogues/bologne/927f4e1fd0af.mp3",
    "Con colazione?": "../dialogues/bologne/2f3e1441fc8d.mp3",
    "Dove andiamo?": "../dialogues/bologne/45992a296f44.mp3",
    "Bologna Centrale?": "../dialogues/bologne/04a2af950f94.mp3",
    "Ha fretta?": "../dialogues/bologne/f749911870e5.mp3",
    "Partenze o arrivi?": "../dialogues/bologne/b9311a6d98b5.mp3",
    "Le serve una ricevuta?": "../dialogues/bologne/c0fc7234f42b.mp3",
    "Cosa prende?": "../dialogues/bologne/177e5d44a379.mp3",
    "Al ragù o ai funghi?": "../dialogues/bologne/8d5a1b664529.mp3",
    "Vuole del parmigiano?": "../dialogues/bologne/d67ebca7331f.mp3",
    "In brodo o alla panna?": "../dialogues/bologne/e8eb7b69d9b2.mp3",
    "E da bere?": "../dialogues/bologne/2f6d16e1c313.mp3",
    "Per dove?": "../dialogues/bologne/45062d3ee1ec.mp3",
    "Solo andata?": "../dialogues/bologne/8a93180f88d3.mp3",
    "Quando torna?": "../dialogues/bologne/65a8389dc07f.mp3",
    "Per oggi o per domani?": "../dialogues/bologne/b1117c0cdb55.mp3",
    "Volete posti vicini?": "../dialogues/bologne/0e0e1441addb.mp3",
    "Vedi le due torri?": "../dialogues/bologne/b02ef39f6f1c.mp3",
    "Cosa vedi?": "../dialogues/bologne/efc1a5a5e84e.mp3",
    "Cerchi il museo?": "../dialogues/bologne/02acbe38ebd4.mp3",
    "Gira a destra dopo il bar.": "../dialogues/bologne/27570cf1a59d.mp3",
    "Cosa cerca?": "../dialogues/bologne/df3ab0d259d9.mp3",
    "Le piace quella blu?": "../dialogues/bologne/87b63ca2e97f.mp3",
    "Venti euro. La prende?": "../dialogues/bologne/f0b433716981.mp3",
    "Questa costa trenta euro.": "../dialogues/bologne/b0e64df597e9.mp3",
    "Questa piccola costa quindici.": "../dialogues/bologne/99746ded3c51.mp3",
    "Cosa facciamo stasera?": "../dialogues/bologne/5bed8068f798.mp3",
    "Ti va un caffè?": "../dialogues/bologne/9db04e7c60d1.mp3"
  }
};

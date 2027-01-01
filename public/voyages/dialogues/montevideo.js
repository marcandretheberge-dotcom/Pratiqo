window.yoTalkData={
  "city": "montevideo",
  "scenes": [
    {
      "id": "cafe",
      "title": "Au café",
      "role": "La barista",
      "ask": [
        "Buen día, ¿qué te sirvo?",
        "Bonjour, qu’est-ce que je te sers ?"
      ],
      "paths": [
        {
          "pick": [
            "Un cortado, por favor.",
            "Un espresso avec une touche de lait, s’il te plaît."
          ],
          "turns": [
            {
              "ask": [
                "¿Con azúcar?",
                "Avec du sucre ?"
              ],
              "goal": "Demande ton café sans sucre.",
              "say": [
                "Sin azúcar, gracias.",
                "Sans sucre, merci."
              ],
              "wrong": [
                "Con azúcar, gracias.",
                "Con signifie « avec ». Tu veux ton café sans sucre."
              ]
            },
            {
              "ask": [
                "¿Querés algo para comer?",
                "Tu veux manger quelque chose ?"
              ],
              "goal": "Commande deux croissants.",
              "say": [
                "Dos medialunas, por favor.",
                "Deux croissants, s’il te plaît."
              ],
              "wrong": [
                "Una medialuna, por favor.",
                "Una désigne un seul croissant. Il t’en faut deux."
              ]
            }
          ],
          "end": "Tu as commandé un cortado sans sucre et deux croissants."
        },
        {
          "pick": [
            "Un jugo de naranja.",
            "Un jus d’orange."
          ],
          "turns": [
            {
              "ask": [
                "¿Grande o chico?",
                "Grand ou petit ?"
              ],
              "goal": "Choisis un petit verre.",
              "say": [
                "Uno chico, gracias.",
                "Un petit, merci."
              ],
              "wrong": [
                "Uno grande, gracias.",
                "Grande signifie « grand »."
              ]
            },
            {
              "ask": [
                "¿Te lo preparo para llevar?",
                "Je te le prépare pour emporter ?"
              ],
              "goal": "Tu vas boire ton jus sur place.",
              "say": [
                "No, lo tomo acá.",
                "Non, je le bois ici."
              ],
              "wrong": [
                "Sí, para llevar.",
                "Para llevar indique que tu veux l’emporter."
              ]
            }
          ],
          "end": "Tu bois ton petit jus d’orange au café."
        }
      ]
    },
    {
      "id": "hotel",
      "title": "À l’hôtel",
      "role": "La réceptionniste",
      "ask": [
        "Hola, buen día.",
        "Bonjour !"
      ],
      "paths": [
        {
          "pick": [
            "Tengo una reserva.",
            "J’ai une réservation."
          ],
          "turns": [
            {
              "ask": [
                "¿A nombre de quién?",
                "À quel nom ?"
              ],
              "goal": "La réservation est au nom d’Ana Paz.",
              "say": [
                "A nombre de Ana Paz.",
                "Au nom d’Ana Paz."
              ],
              "wrong": [
                "A nombre de Ana Pérez.",
                "Vérifie le nom de famille. Ta réservation est au nom de Paz."
              ]
            },
            {
              "ask": [
                "¿Trajiste tu documento?",
                "Tu as ta pièce d’identité ?"
              ],
              "goal": "Présente ton passeport.",
              "say": [
                "Sí, acá tenés mi pasaporte.",
                "Oui, voici mon passeport."
              ],
              "wrong": [
                "No, está en el auto.",
                "Tu as dit que ta pièce d’identité était dans la voiture."
              ]
            }
          ],
          "end": "La réceptionniste retrouve ta réservation et vérifie ton passeport."
        },
        {
          "pick": [
            "Quiero dejar la valija.",
            "Je veux laisser ma valise."
          ],
          "turns": [
            {
              "ask": [
                "¿Cuántas valijas tenés?",
                "Combien de valises as-tu ?"
              ],
              "goal": "Précise que tu n’as qu’une valise.",
              "say": [
                "Tengo una sola.",
                "J’en ai une seule."
              ],
              "wrong": [
                "Tengo dos valijas.",
                "Dos veut dire « deux »."
              ]
            },
            {
              "ask": [
                "¿A qué hora volvés?",
                "À quelle heure reviens-tu ?"
              ],
              "goal": "Tu reviendras à cinq heures.",
              "say": [
                "Vuelvo a las cinco.",
                "Je reviens à cinq heures."
              ],
              "wrong": [
                "Vuelvo a las siete.",
                "Siete veut dire « sept »."
              ]
            }
          ],
          "end": "Tu laisses ta valise à la réception jusqu’à cinq heures."
        }
      ]
    },
    {
      "id": "taxi",
      "title": "En taxi",
      "role": "La chauffeuse",
      "ask": [
        "¿Adónde vamos?",
        "Où va-t-on ?"
      ],
      "paths": [
        {
          "pick": [
            "A la Plaza Independencia.",
            "À la place de l’Indépendance."
          ],
          "turns": [
            {
              "ask": [
                "¿Dónde te dejo?",
                "Où est-ce que je te dépose ?"
              ],
              "goal": "Demande à descendre devant le Palacio Salvo.",
              "say": [
                "Frente al Palacio Salvo.",
                "Devant le Palacio Salvo."
              ],
              "wrong": [
                "Frente al Teatro Solís.",
                "Tu as nommé le théâtre. Cherche le palais."
              ]
            },
            {
              "ask": [
                "¿Acá está bien?",
                "Ça va ici ?"
              ],
              "goal": "Demande à avancer encore un peu.",
              "say": [
                "Un poco más adelante, por favor.",
                "Un peu plus loin, s’il te plaît."
              ],
              "wrong": [
                "Sí, acá está bien.",
                "Acá signifie « ici ». Tu veux aller un peu plus loin."
              ]
            }
          ],
          "end": "Tu te fais déposer devant le Palacio Salvo, un peu plus loin."
        },
        {
          "pick": [
            "A la terminal Tres Cruces.",
            "Au terminus Tres Cruces."
          ],
          "turns": [
            {
              "ask": [
                "¿A qué hora sale tu ómnibus?",
                "À quelle heure part ton autobus ?"
              ],
              "goal": "Ton autobus part à trois heures.",
              "say": [
                "Sale a las tres.",
                "Il part à trois heures."
              ],
              "wrong": [
                "Sale a las dos.",
                "Las dos signifie « deux heures »."
              ]
            },
            {
              "ask": [
                "¿Tenés equipaje atrás?",
                "Tu as des bagages à l’arrière ?"
              ],
              "goal": "Rappelle à la chauffeuse que ta valise est dans le coffre.",
              "say": [
                "Sí, mi valija está en el baúl.",
                "Oui, ma valise est dans le coffre."
              ],
              "wrong": [
                "No, llevo todo conmigo.",
                "Tu dis que tu as tout avec toi."
              ]
            }
          ],
          "end": "À Tres Cruces, tu signales ta valise avant de descendre pour prendre l’autobus."
        }
      ]
    },
    {
      "id": "restaurant",
      "title": "Au restaurant",
      "role": "La serveuse",
      "ask": [
        "¿Qué vas a comer?",
        "Qu’est-ce que tu vas manger ?"
      ],
      "paths": [
        {
          "pick": [
            "Quiero un chivito.",
            "Je voudrais un chivito."
          ],
          "turns": [
            {
              "ask": [
                "¿Al pan o al plato?",
                "En sandwich ou à l’assiette ?"
              ],
              "goal": "Précise que tu le veux en sandwich.",
              "say": [
                "Al pan, por favor.",
                "En sandwich, s’il te plaît."
              ],
              "wrong": [
                "Al plato, por favor.",
                "Al plato correspond à la version servie à l’assiette."
              ]
            },
            {
              "ask": [
                "¿Con papas fritas?",
                "Avec des frites ?"
              ],
              "goal": "Tu préfères une salade.",
              "say": [
                "No, mejor con ensalada.",
                "Non, plutôt avec une salade."
              ],
              "wrong": [
                "Sí, con papas fritas.",
                "Papas fritas désigne les frites."
              ]
            }
          ],
          "end": "Tu prends un chivito en sandwich avec une salade."
        },
        {
          "pick": [
            "Quiero dos empanadas.",
            "Je voudrais deux empanadas."
          ],
          "turns": [
            {
              "ask": [
                "¿De qué gusto?",
                "À quoi ?"
              ],
              "goal": "Commande une empanada au fromage et une à la viande.",
              "say": [
                "Una de queso y otra de carne.",
                "Une au fromage et l’autre à la viande."
              ],
              "wrong": [
                "Las dos de carne.",
                "Las dos de carne donne deux empanadas à la viande."
              ]
            },
            {
              "ask": [
                "¿Y para tomar?",
                "Et à boire ?"
              ],
              "goal": "Demande de l’eau sans bulles.",
              "say": [
                "Agua sin gas, por favor.",
                "De l’eau plate, s’il te plaît."
              ],
              "wrong": [
                "Agua con gas, por favor.",
                "Con gas indique de l’eau pétillante."
              ]
            }
          ],
          "end": "Tu as choisi deux empanadas différentes et de l’eau plate."
        }
      ]
    },
    {
      "id": "ticket",
      "title": "Au terminus",
      "role": "La guichetière",
      "ask": [
        "¿Para dónde viajás?",
        "Où vas-tu ?"
      ],
      "paths": [
        {
          "pick": [
            "Un pasaje a Colonia.",
            "Un billet pour Colonia."
          ],
          "turns": [
            {
              "ask": [
                "¿Ida o ida y vuelta?",
                "Aller simple ou aller-retour ?"
              ],
              "goal": "Tu n’as pas encore choisi la date du retour. Prends un aller simple.",
              "say": [
                "Solo ida, gracias.",
                "Un aller simple, merci."
              ],
              "wrong": [
                "Ida y vuelta, gracias.",
                "Vuelta inclut le trajet de retour."
              ]
            },
            {
              "ask": [
                "¿Ventanilla o pasillo?",
                "Fenêtre ou couloir ?"
              ],
              "goal": "Tu aimerais regarder le paysage.",
              "say": [
                "Prefiero la ventanilla.",
                "Je préfère la fenêtre."
              ],
              "wrong": [
                "Prefiero el pasillo.",
                "Pasillo désigne le couloir."
              ]
            }
          ],
          "end": "Tu as un aller simple pour Colonia, côté fenêtre."
        },
        {
          "pick": [
            "Dos pasajes a Punta del Este.",
            "Deux billets pour Punta del Este."
          ],
          "turns": [
            {
              "ask": [
                "¿Viajan hoy?",
                "Vous voyagez aujourd’hui ?"
              ],
              "goal": "Précise que vous partez demain.",
              "say": [
                "No, viajamos mañana.",
                "Non, nous voyageons demain."
              ],
              "wrong": [
                "Sí, viajamos hoy.",
                "Hoy signifie « aujourd’hui »."
              ]
            },
            {
              "ask": [
                "¿De mañana o de tarde?",
                "Le matin ou l’après-midi ?"
              ],
              "goal": "Choisis un départ en après-midi.",
              "say": [
                "De tarde, por favor.",
                "L’après-midi, s’il te plaît."
              ],
              "wrong": [
                "De mañana, por favor.",
                "De mañana veut dire « le matin »."
              ]
            }
          ],
          "end": "Vous partez à deux pour Punta del Este demain après-midi."
        }
      ]
    },
    {
      "id": "directions",
      "title": "Trouver son chemin",
      "role": "Une passante",
      "ask": [
        "¿Qué estás buscando?",
        "Qu’est-ce que tu cherches ?"
      ],
      "paths": [
        {
          "pick": [
            "Busco el Teatro Solís.",
            "Je cherche le Teatro Solís."
          ],
          "turns": [
            {
              "ask": [
                "¿Ves la esquina?",
                "Tu vois le coin de la rue ?"
              ],
              "goal": "Confirme que tu vois le coin.",
              "say": [
                "Sí, veo la esquina.",
                "Oui, je vois le coin."
              ],
              "wrong": [
                "No, no la veo.",
                "Tu as dit que tu ne le voyais pas."
              ]
            },
            {
              "ask": [
                "Doblá a la izquierda.",
                "Tourne à gauche."
              ],
              "goal": "Vérifie qu’il faut tourner à gauche au coin.",
              "say": [
                "¿A la izquierda en la esquina?",
                "À gauche au coin ?"
              ],
              "wrong": [
                "¿A la derecha en la esquina?",
                "Derecha veut dire « droite »."
              ]
            }
          ],
          "end": "Tu as vérifié de quel côté tourner pour rejoindre le théâtre."
        },
        {
          "pick": [
            "Busco la rambla.",
            "Je cherche la promenade du bord de l’eau."
          ],
          "turns": [
            {
              "ask": [
                "¿Vas a pie?",
                "Tu y vas à pied ?"
              ],
              "goal": "Tu préfères y aller en autobus.",
              "say": [
                "No, voy en ómnibus.",
                "Non, j’y vais en autobus."
              ],
              "wrong": [
                "Sí, voy caminando.",
                "Caminando veut dire « en marchant »."
              ]
            },
            {
              "ask": [
                "La parada está enfrente.",
                "L’arrêt est en face."
              ],
              "goal": "Vérifie si tu dois traverser la rue.",
              "say": [
                "¿Tengo que cruzar la calle?",
                "Est-ce que je dois traverser la rue ?"
              ],
              "wrong": [
                "¿Tengo que pagar ahora?",
                "Pagar veut dire « payer ». Tu veux savoir où passer."
              ]
            }
          ],
          "end": "Tu repères l’arrêt pour la rambla et tu demandes s’il faut traverser."
        }
      ]
    },
    {
      "id": "shop",
      "title": "À la feria",
      "role": "La marchande",
      "ask": [
        "¿Qué te interesa?",
        "Qu’est-ce qui t’intéresse ?"
      ],
      "paths": [
        {
          "pick": [
            "Me gusta ese mate.",
            "J’aime ce récipient à maté."
          ],
          "turns": [
            {
              "ask": [
                "¿El de madera?",
                "Celui en bois ?"
              ],
              "goal": "Confirme ton choix et demande le prix.",
              "say": [
                "Sí, ¿cuánto cuesta?",
                "Oui, combien coûte-t-il ?"
              ],
              "wrong": [
                "Sí, ¿de dónde es?",
                "De dónde sert à demander l’origine."
              ]
            },
            {
              "ask": [
                "Son quinientos pesos.",
                "Ça fait cinq cents pesos."
              ],
              "goal": "Demande s’il y en a un moins cher.",
              "say": [
                "¿Tenés uno más barato?",
                "Tu en as un moins cher ?"
              ],
              "wrong": [
                "¿Tenés uno más chico?",
                "Más chico veut dire « plus petit »."
              ]
            }
          ],
          "end": "Tu connais le prix du récipient à maté en bois et tu compares les options."
        },
        {
          "pick": [
            "Busco una camiseta.",
            "Je cherche un chandail."
          ],
          "turns": [
            {
              "ask": [
                "¿Qué talle usás?",
                "Quelle taille portes-tu ?"
              ],
              "goal": "Demande la grande taille.",
              "say": [
                "Un talle grande, por favor.",
                "Une grande taille, s’il te plaît."
              ],
              "wrong": [
                "Un talle chico, por favor.",
                "Chico désigne la petite taille."
              ]
            },
            {
              "ask": [
                "Esta sale seiscientos pesos.",
                "Celui-ci coûte six cents pesos."
              ],
              "goal": "Demande si tu peux payer par carte.",
              "say": [
                "¿Puedo pagar con tarjeta?",
                "Je peux payer par carte ?"
              ],
              "wrong": [
                "¿Puedo pagar en efectivo?",
                "En efectivo veut dire « en argent comptant »."
              ]
            }
          ],
          "end": "Tu as trouvé ta taille et tu vérifies si la carte est acceptée."
        }
      ]
    },
    {
      "id": "friends",
      "title": "Proposer une sortie",
      "role": "Une nouvelle connaissance",
      "ask": [
        "¿Y vos, cómo te llamás?",
        "Et toi, comment tu t’appelles ?"
      ],
      "paths": [
        {
          "pick": [
            "Me llamo Ana. Soy de Canadá.",
            "Je m’appelle Ana. Je viens du Canada."
          ],
          "turns": [
            {
              "ask": [
                "¿Tenés tiempo mañana?",
                "Tu as du temps demain ?"
              ],
              "goal": "Accepte et propose d’aller au théâtre.",
              "say": [
                "Sí, ¿vamos al teatro?",
                "Oui, on va au théâtre ?"
              ],
              "wrong": [
                "Sí, ¿vamos al museo?",
                "Museo signifie « musée »."
              ]
            },
            {
              "ask": [
                "¿Nos vemos en la puerta del teatro?",
                "On se retrouve à l’entrée du théâtre ?"
              ],
              "goal": "Accepte et propose sept heures.",
              "say": [
                "Sí, a las siete.",
                "Oui, à sept heures."
              ],
              "wrong": [
                "Sí, a las seis.",
                "Seis veut dire « six »."
              ]
            }
          ],
          "end": "Tu as proposé un rendez-vous à sept heures devant le théâtre."
        },
        {
          "pick": [
            "Soy Alex. Mucho gusto.",
            "Moi, c’est Alex. Enchanté."
          ],
          "turns": [
            {
              "ask": [
                "¿Y vos, dónde vivís?",
                "Et toi, où habites-tu ?"
              ],
              "goal": "Dis que tu habites à Montréal.",
              "say": [
                "Vivo en Montreal.",
                "J’habite à Montréal."
              ],
              "wrong": [
                "Vivo en Montevideo.",
                "La ville indiquée est Montevideo."
              ]
            },
            {
              "ask": [
                "¿Salimos a caminar?",
                "On va marcher ?"
              ],
              "goal": "Accepte et propose une promenade sur la rambla.",
              "say": [
                "Sí, ¿vamos a la rambla?",
                "Oui, on va sur la rambla ?"
              ],
              "wrong": [
                "Sí, ¿vamos al parque?",
                "Parque désigne le parc."
              ]
            }
          ],
          "end": "Tu proposes une balade sur la rambla."
        }
      ]
    }
  ],
  "audio": {
    "¿Con azúcar?": "../dialogues/montevideo/ce8da17a10f0.mp3",
    "¿Querés algo para comer?": "../dialogues/montevideo/0e5d84f6c912.mp3",
    "¿Grande o chico?": "../dialogues/montevideo/411891d244f8.mp3",
    "¿Te lo preparo para llevar?": "../dialogues/montevideo/47b7fc39ec42.mp3",
    "¿A nombre de quién?": "../dialogues/montevideo/526ece890ec8.mp3",
    "¿Trajiste tu documento?": "../dialogues/montevideo/11050a36533b.mp3",
    "¿Cuántas valijas tenés?": "../dialogues/montevideo/c49a462b9193.mp3",
    "¿A qué hora volvés?": "../dialogues/montevideo/55c12c083a59.mp3",
    "¿Adónde vamos?": "../dialogues/montevideo/9e69f1d9d954.mp3",
    "¿Dónde te dejo?": "../dialogues/montevideo/e1088c6c1980.mp3",
    "¿Acá está bien?": "../dialogues/montevideo/cbb37c9ec12c.mp3",
    "¿A qué hora sale tu ómnibus?": "../dialogues/montevideo/8969e12cf313.mp3",
    "¿Tenés equipaje atrás?": "../dialogues/montevideo/432d4e645837.mp3",
    "¿Qué vas a comer?": "../dialogues/montevideo/e6510c385480.mp3",
    "¿Al pan o al plato?": "../dialogues/montevideo/f21d28389b31.mp3",
    "¿Con papas fritas?": "../dialogues/montevideo/085cb69f41a1.mp3",
    "¿De qué gusto?": "../dialogues/montevideo/95df99d5b8fa.mp3",
    "¿Para dónde viajás?": "../dialogues/montevideo/6a6a65c38ceb.mp3",
    "¿Ida o ida y vuelta?": "../dialogues/montevideo/b7a534cb4343.mp3",
    "¿Ventanilla o pasillo?": "../dialogues/montevideo/a861625f8c27.mp3",
    "¿Viajan hoy?": "../dialogues/montevideo/efebad18624e.mp3",
    "¿De mañana o de tarde?": "../dialogues/montevideo/4c97e38059e2.mp3",
    "¿Qué estás buscando?": "../dialogues/montevideo/953ab271a9e0.mp3",
    "¿Ves la esquina?": "../dialogues/montevideo/ab1e414bcea4.mp3",
    "Doblá a la izquierda.": "../dialogues/montevideo/7f5c67e17828.mp3",
    "¿Vas a pie?": "../dialogues/montevideo/2e57a2d2acbf.mp3",
    "La parada está enfrente.": "../dialogues/montevideo/58f473a15ba5.mp3",
    "¿Qué te interesa?": "../dialogues/montevideo/a98b99545bc2.mp3",
    "¿El de madera?": "../dialogues/montevideo/b128a0739191.mp3",
    "Son quinientos pesos.": "../dialogues/montevideo/55f7b5ff5aea.mp3",
    "¿Qué talle usás?": "../dialogues/montevideo/653f8add787f.mp3",
    "Esta sale seiscientos pesos.": "../dialogues/montevideo/3107d06a1643.mp3",
    "¿Salimos a caminar?": "../dialogues/montevideo/346f8edda74b.mp3",
    "Buen día, ¿qué te sirvo?": "../dialogues/montevideo/6bbba231ba5f.mp3",
    "¿Nos vemos en la puerta del teatro?": "../dialogues/montevideo/a100d6cc8546.mp3",
    "¿Y para tomar?": "../dialogues/montevideo/e9257c7b9960.mp3"
  }
};

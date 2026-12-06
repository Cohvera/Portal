export const KNOWLEDGE_LIBRARY = {
  "version": "2026-12-06.1",
  "title": "Q-HOME · Loxone achtergrondbibliotheek",
  "sources": [
    {
      "id": "compendium",
      "title": "Compendium (1).pdf",
      "pages": 50,
      "sha256": "de83400fcd7b7c08dcd07f0c98ec1c1863256cdf4ccd89b2c49c7145209ce20d"
    },
    {
      "id": "lighting",
      "title": "E-book - Verlichting.pdf",
      "pages": 12,
      "sha256": "b771af79021225fe0f70457c7c0bef00997fe9ae2982794532f2f27e1ea775e3"
    },
    {
      "id": "energy",
      "title": "Energiebrochure.pdf",
      "pages": 24,
      "sha256": "068282747fa4ff2b364c81a80afcc64227515378502ddcfa11a98c12f1c889aa"
    },
    {
      "id": "checklist",
      "title": "Smart Home Checklist_nl.pdf",
      "pages": 2,
      "sha256": "b5a6a2b59b98cca8c1a855423bb29ed82e5dd7c14fab006989760f9b24a75374"
    },
    {
      "id": "whitepaper",
      "title": "Whitepaper - Huis- & gebouwautomatisering.pdf",
      "pages": 29,
      "sha256": "cd63a148744a232badb0482b1526e6135d512919ad2c4dcc6c53dc4c1e121b40"
    }
  ],
  "topics": [
    {
      "id": "lighting",
      "title": "Verlichting",
      "group": "facilities",
      "aliases": [
        "Verlichting",
        "Lichtsturing"
      ],
      "summary": "Een lichtsfeer combineert meerdere lampen tot een passende verlichting, bijvoorbeeld om te koken, te lezen of te ontspannen. Loxone kan verlichting aansturen via een drukknop, de app of gekoppelde sensoren. Welke lampen kunnen dimmen of van kleur veranderen, hangt af van de geplaatste verlichting.",
      "options": [
        {
          "id": "presence",
          "label": "Aanwezigheid en daglicht",
          "text": "De verlichting reageert op aanwezigheid en houdt rekening met het beschikbare daglicht."
        },
        {
          "id": "night",
          "label": "Gedimd nachtlicht",
          "text": "Tijdens de ingestelde nachtperiode wordt bij aanwezigheid een gedimde lichtsfeer gebruikt."
        },
        {
          "id": "app",
          "label": "Lichtsferen aanpassen in de app",
          "text": "Je kunt de voorziene lichtsferen in de Loxone App kiezen en aanpassen."
        },
        {
          "id": "central",
          "label": "Centraal uitschakelen",
          "text": "De verlichting is opgenomen in de centrale uitschakelfunctie van de woning."
        }
      ],
      "prompts": [
        "Welke lichtkringen, dimfuncties en kleuren zijn werkelijk aangesloten?",
        "Welke aanwezigheidsmelders, nalooptijden en nachtperioden gelden?",
        "Welke knoppen kiezen een specifieke sfeer?"
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            20,
            21,
            39
          ]
        },
        {
          "id": "lighting",
          "pages": [
            8,
            9,
            10
          ]
        },
        {
          "id": "whitepaper",
          "pages": [
            22
          ]
        }
      ]
    },
    {
      "id": "shading",
      "title": "Zonwering en rolluiken",
      "group": "facilities",
      "aliases": [
        "Zonwering en rolluiken",
        "Zonwering",
        "Rolluiken"
      ],
      "summary": "Zonwering regelt de hoeveelheid zonlicht en de privacy in een ruimte. Met de juiste koppelingen kan Loxone rekening houden met zonrichting, zonneschijn en de ruimtetemperatuur. Handmatige bediening en automatische regeling vullen elkaar aan; de precieze werking verschilt per raam en type zonwering.",
      "options": [
        {
          "id": "automatic",
          "label": "Automatische zonwering",
          "text": "De zonwering wordt automatisch aangestuurd op basis van de ingestelde zonne- en klimaatvoorwaarden."
        },
        {
          "id": "privacy",
          "label": "Sluiten voor privacy",
          "text": "De geselecteerde zonwering sluit volgens de ingestelde avond- of privacyregeling."
        },
        {
          "id": "manual",
          "label": "Bediening via knop en app",
          "text": "Je kunt de geselecteerde zonwering bedienen via de toegewezen drukknoppen en de Loxone App."
        },
        {
          "id": "contact",
          "label": "Rekening houden met open deuren",
          "text": "De regeling houdt bij de betrokken elementen rekening met gekoppelde raam- of deurcontacten."
        }
      ],
      "prompts": [
        "Type zonwering, oriëntatie, looptijden en veilige positie per element bevestigen.",
        "Wat gebeurt er na handbediening en wanneer wordt automatisch bedrijf hervat?",
        "Storm- en vorstbescherming afzonderlijk bevestigen; niet afleiden uit de aanwezigheid van een zonweringsblok."
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            16,
            17,
            44
          ]
        },
        {
          "id": "whitepaper",
          "pages": [
            24
          ]
        },
        {
          "id": "checklist",
          "pages": [
            2
          ]
        }
      ]
    },
    {
      "id": "heating",
      "title": "Verwarming en ruimteregeling",
      "group": "facilities",
      "aliases": [
        "Verwarming",
        "Intelligente ruimteregeling"
      ],
      "summary": "De ruimteregeling vergelijkt de gemeten temperatuur met de gewenste temperatuur voor een zone. Comforttijden en een zuiniger regime kunnen op elkaar worden afgestemd. De intelligente regeling kan leren hoe vroeg ze moet starten. Afzonderlijke regeling per kamer is alleen mogelijk waar de installatie en aansluitingen dat ondersteunen.",
      "options": [
        {
          "id": "schedule",
          "label": "Comfort- en ecoplanning",
          "text": "De verwarming volgt de ingestelde comforttijden en het zuinigere regime buiten die tijden."
        },
        {
          "id": "zones",
          "label": "Afzonderlijke zones",
          "text": "De hieronder vermelde zones hebben een eigen temperatuurregeling."
        },
        {
          "id": "window",
          "label": "Reactie op open ramen",
          "text": "Bij een geopend, gekoppeld raam wordt de verwarmingsvraag aangepast volgens de ingestelde regeling."
        },
        {
          "id": "app",
          "label": "Temperaturen en planning in de app",
          "text": "Je kunt de beschikbare temperaturen en tijdplanning bekijken en aanpassen in de Loxone App."
        }
      ],
      "prompts": [
        "Welke warmtebron, ventielen en zones worden werkelijk aangestuurd?",
        "Noteer comforttemperaturen, tijden en de regeling bij afwezigheid.",
        "Een ruimteblok bewijst geen actieve koeling of directe warmtepompkoppeling."
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            18,
            19,
            40
          ]
        },
        {
          "id": "whitepaper",
          "pages": [
            23
          ]
        },
        {
          "id": "energy",
          "pages": [
            7
          ]
        },
        {
          "id": "checklist",
          "pages": [
            1
          ]
        }
      ]
    },
    {
      "id": "cooling",
      "title": "Koeling",
      "group": "facilities",
      "aliases": [
        "Koeling"
      ],
      "summary": "Koeling verlaagt de temperatuur via de gekoppelde koelinstallatie. Dat verschilt van het beperken van opwarming met zonwering of nachtventilatie. De beschikbare koelzones en de omschakeling tussen verwarmen en koelen hangen af van de installatie.",
      "options": [
        {
          "id": "active",
          "label": "Actieve koeling gekoppeld",
          "text": "De vermelde zones worden actief gekoeld via de aangesloten koelinstallatie."
        },
        {
          "id": "schedule",
          "label": "Koeling volgens regeling",
          "text": "De koeling volgt de ingestelde temperatuur- en tijdvoorwaarden."
        }
      ],
      "prompts": [
        "Actieve koeling, koeling via warmtepomp en passieve koeling duidelijk onderscheiden.",
        "Welke zones, grenswaarden en omschakeling zijn ingesteld?"
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            18,
            19,
            40
          ]
        },
        {
          "id": "energy",
          "pages": [
            7
          ]
        },
        {
          "id": "whitepaper",
          "pages": [
            23
          ]
        }
      ]
    },
    {
      "id": "ventilation",
      "title": "Ventilatie",
      "group": "facilities",
      "aliases": [
        "Ventilatie"
      ],
      "summary": "Ventilatie voert verse lucht aan en gebruikte lucht af. Loxone kan het ventilatieniveau afstemmen op de beschikbare metingen, zoals aanwezigheid, vochtigheid of CO2. Welke waarden de regeling gebruikt, hangt af van de geïnstalleerde sensoren en de koppeling met het ventilatiesysteem.",
      "options": [
        {
          "id": "humidity",
          "label": "Sturing op vochtigheid",
          "text": "De ventilatieregeling gebruikt de gekoppelde vochtigheidsmetingen."
        },
        {
          "id": "co2",
          "label": "Sturing op CO2",
          "text": "De ventilatieregeling gebruikt de gekoppelde CO2-metingen."
        },
        {
          "id": "boost",
          "label": "Tijdelijke verhoogde ventilatie",
          "text": "Je kunt de afgesproken verhoogde ventilatiestand tijdelijk activeren."
        },
        {
          "id": "night",
          "label": "Nachtelijke ventilatieregeling",
          "text": "De ventilatie heeft een afzonderlijk ingestelde nachtregeling."
        }
      ],
      "prompts": [
        "Bevestig welke installatie, standen, sensoren en terugmeldingen gekoppeld zijn.",
        "Noteer de bediening en de voorwaarden voor verhoogde of nachtelijke ventilatie."
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            18,
            40
          ]
        },
        {
          "id": "energy",
          "pages": [
            7,
            16
          ]
        },
        {
          "id": "checklist",
          "pages": [
            1
          ]
        },
        {
          "id": "whitepaper",
          "pages": [
            23
          ]
        }
      ]
    },
    {
      "id": "audio",
      "title": "Multimedia en muziek",
      "group": "facilities",
      "aliases": [
        "Multimedia",
        "Multimedia en muziek",
        "Audio"
      ],
      "summary": "Bij multiroomaudio kan muziek per ruimte of in meerdere ruimtes samen worden afgespeeld. Aangesloten luidsprekers kunnen daarnaast worden gebruikt voor een deurbel, wekker of melding. Die extra toepassingen zijn afzonderlijke koppelingen en zijn niet automatisch in elke audiozone actief.",
      "options": [
        {
          "id": "controls",
          "label": "Bediening via knop en app",
          "text": "De audiozones zijn te bedienen via de toegewezen drukknoppen en de Loxone App."
        },
        {
          "id": "doorbell",
          "label": "Deurbel via luidsprekers",
          "text": "Het belsignaal klinkt via de geselecteerde luidsprekers."
        },
        {
          "id": "alarm",
          "label": "Alarmmelding via luidsprekers",
          "text": "De geselecteerde luidsprekers geven de afgesproken alarmmelding weer."
        },
        {
          "id": "auto",
          "label": "Muziek bij aanwezigheid",
          "text": "In de vermelde ruimtes start muziek onder de afgesproken aanwezigheids- en tijdvoorwaarden."
        }
      ],
      "prompts": [
        "Welke zones, bronnen en volumes zijn ingesteld?",
        "Bevestig deurbel, alarm, wekker en automatische start afzonderlijk."
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            22,
            42
          ]
        },
        {
          "id": "whitepaper",
          "pages": [
            12,
            26
          ]
        },
        {
          "id": "checklist",
          "pages": [
            2
          ]
        }
      ]
    },
    {
      "id": "intercom",
      "title": "Intercom en deurcommunicatie",
      "group": "facilities",
      "aliases": [
        "Intercom"
      ],
      "summary": "De intercom maakt communicatie met bezoekers aan de deur mogelijk. Beeld, spraak, belmeldingen en het openen van een deur zijn afzonderlijke onderdelen van de inrichting. Bediening buitenshuis hangt ook af van de ingestelde externe toegang.",
      "options": [
        {
          "id": "video",
          "label": "Beeld en spraak in de app",
          "text": "Je kunt bezoekers via de gekoppelde intercom zien en spreken in de Loxone App."
        },
        {
          "id": "unlock",
          "label": "Deur openen vanuit de app",
          "text": "De gekoppelde deur kan met de juiste rechten vanuit de app worden geopend."
        },
        {
          "id": "notify",
          "label": "Belmelding",
          "text": "De ingestelde gebruikers ontvangen een melding wanneer wordt aangebeld."
        }
      ],
      "prompts": [
        "Welke deur, camera, audio, belbestemmingen en ontgrendeling zijn gekoppeld?",
        "Werkt de verbinding lokaal én op afstand en voor welke gebruikers?"
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            23,
            43
          ]
        },
        {
          "id": "whitepaper",
          "pages": [
            27
          ]
        },
        {
          "id": "checklist",
          "pages": [
            2
          ]
        }
      ]
    },
    {
      "id": "access",
      "title": "Toegangscontrole",
      "group": "facilities",
      "aliases": [
        "Toegang",
        "Toegangscontrole"
      ],
      "summary": "Toegangscontrole bepaalt wie een gekoppelde deur of poort mag bedienen. Codes en NFC-tags kunnen aan gebruikers en tijdsgebonden rechten worden gekoppeld. Het openen van een deur en het uitschakelen van een alarm zijn afzonderlijke acties die bewust op elkaar worden afgestemd.",
      "options": [
        {
          "id": "nfc",
          "label": "Code of NFC",
          "text": "De vermelde toegangen zijn te bedienen met de ingestelde codes of NFC-tags."
        },
        {
          "id": "rights",
          "label": "Gebruikersrechten",
          "text": "De toegangsrechten zijn per gebruiker of gebruikersgroep ingericht."
        },
        {
          "id": "temporary",
          "label": "Tijdelijke toegang",
          "text": "Tijdelijke of eenmalige toegang is ingericht volgens de afgesproken rechten."
        },
        {
          "id": "disarm",
          "label": "Alarm uitschakelen bij toegang",
          "text": "De afgesproken toegangshandeling schakelt ook de betrokken alarmzone uit."
        }
      ],
      "prompts": [
        "Noteer deuren, gebruikersgroepen en tijdsbeperkingen; neem geen pincodes op in het rapport.",
        "Controleer de actie bij geldige en ongeldige toegang en bij verlies van een tag."
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            23,
            43
          ]
        },
        {
          "id": "whitepaper",
          "pages": [
            13,
            27
          ]
        },
        {
          "id": "checklist",
          "pages": [
            2
          ]
        }
      ]
    },
    {
      "id": "windows",
      "title": "Raam- en deurcontacten",
      "group": "sensors",
      "aliases": [
        "Ramen",
        "Raamsensoren",
        "Raam- en deurcontacten"
      ],
      "summary": "Een contact meldt of een raam of deur open of gesloten is. Die informatie kan zichtbaar worden gemaakt en gebruikt worden door klimaatregeling, alarm of zonwering. De aanwezigheid van een contact betekent niet dat al die koppelingen ook zijn ingesteld.",
      "options": [
        {
          "id": "overview",
          "label": "Statusoverzicht",
          "text": "De gekoppelde raam- en deurcontacten zijn zichtbaar in het statusoverzicht."
        },
        {
          "id": "climate",
          "label": "Koppeling met klimaat",
          "text": "De gekoppelde contacten beïnvloeden de afgesproken verwarmings- of koelregeling."
        },
        {
          "id": "alarm",
          "label": "Koppeling met alarm",
          "text": "De vermelde contacten zijn opgenomen in de afgesproken alarmbewaking."
        },
        {
          "id": "shading",
          "label": "Koppeling met zonwering",
          "text": "De gekoppelde contacten beïnvloeden de zonwering bij de betrokken deuren of ramen."
        }
      ],
      "prompts": [
        "Welke ramen/deuren zijn geïdentificeerd en getest?",
        "Controleer de betekenis van open, gesloten en eventueel gekanteld."
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            34,
            35,
            40,
            45
          ]
        },
        {
          "id": "checklist",
          "pages": [
            2
          ]
        }
      ]
    },
    {
      "id": "energy",
      "title": "Zonne-installatie en energiebeheer",
      "group": "facilities",
      "aliases": [
        "Zonne-installatie",
        "Energiemanagement"
      ],
      "summary": "Energiemeting maakt productie en verbruik zichtbaar. Energiebeheer gaat een stap verder: gekoppelde verbruikers kunnen volgens prioriteit of beschikbare energie worden gestuurd. Een uitlezing van zonnepanelen of een batterij betekent daarom niet automatisch dat Loxone die installatie ook actief aanstuurt.",
      "options": [
        {
          "id": "monitor",
          "label": "Productie en verbruik zichtbaar",
          "text": "De aangesloten energiemetingen tonen de beschikbare productie- en verbruiksgegevens."
        },
        {
          "id": "surplus",
          "label": "Sturing op overschot",
          "text": "De vermelde verbruikers worden gestuurd op basis van het gemeten energieoverschot."
        },
        {
          "id": "priority",
          "label": "Prioriteiten voor verbruikers",
          "text": "De gekoppelde verbruikers volgen de afgesproken prioriteiten."
        },
        {
          "id": "battery",
          "label": "Batterij actief gekoppeld",
          "text": "De batterij is voor de hieronder beschreven regeling actief gekoppeld."
        }
      ],
      "prompts": [
        "Welke meters, omvormer en batterij leveren gegevens of ontvangen opdrachten?",
        "Beschrijf de prioriteiten en reservegrenzen; vermeld geen gegarandeerde besparing."
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            24,
            25,
            46
          ]
        },
        {
          "id": "energy",
          "pages": [
            9,
            11
          ]
        },
        {
          "id": "checklist",
          "pages": [
            1
          ]
        }
      ]
    },
    {
      "id": "energy_monitor",
      "title": "Energiestromen en metingen",
      "group": "facilities",
      "aliases": [
        "Energie Stroom Monitor",
        "Energiemonitor"
      ],
      "summary": "Een energiestroomoverzicht brengt de gekoppelde productie, het verbruik, de opslag en de uitwisseling met het net samen. Het helpt om te begrijpen waar energie vandaan komt en naartoe gaat. Het overzicht zelf schakelt geen verbruikers.",
      "options": [
        {
          "id": "live",
          "label": "Actuele energiestromen",
          "text": "De gekoppelde actuele energiestromen zijn zichtbaar in de Loxone App."
        },
        {
          "id": "history",
          "label": "Historische gegevens",
          "text": "De beschikbare meetgegevens worden in de ingerichte statistieken bijgehouden."
        }
      ],
      "prompts": [
        "Welke waarden zijn gemeten, berekend of niet beschikbaar?",
        "Controleer de richting van netafname en injectie en de eenheden."
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            25,
            46
          ]
        },
        {
          "id": "energy",
          "pages": [
            11,
            13
          ]
        }
      ]
    },
    {
      "id": "charging",
      "title": "Laadpaal",
      "group": "facilities",
      "aliases": [
        "Laadpaal",
        "Wallbox"
      ],
      "summary": "Een gekoppelde laadpaal kan vanuit Loxone worden bediend en opgevolgd. Afhankelijk van de installatie kunnen laadmodi rekening houden met beschikbaar vermogen of zonne-overschot. Vermogensgrenzen, toegang en eventuele verrekening moeten voor de betrokken laadpaal apart worden vastgelegd.",
      "options": [
        {
          "id": "modes",
          "label": "Laadmodi",
          "text": "Je kunt wisselen tussen de hieronder vermelde laadmodi."
        },
        {
          "id": "solar",
          "label": "Laden op zonne-overschot",
          "text": "De laadregeling houdt rekening met het gemeten zonne-overschot."
        },
        {
          "id": "limit",
          "label": "Dynamische vermogensbegrenzing",
          "text": "Het laadvermogen wordt beperkt volgens de ingestelde vermogensgrenzen van de installatie."
        },
        {
          "id": "access",
          "label": "Toegang tot laden",
          "text": "Het starten van een laadsessie volgt de afgesproken toegangsrechten."
        }
      ],
      "prompts": [
        "Welke laadmodi en minimale/maximale vermogens zijn daadwerkelijk ingesteld?",
        "PV-regeling, lastmanagement en verrekening afzonderlijk bevestigen."
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            25,
            46
          ]
        },
        {
          "id": "energy",
          "pages": [
            18
          ]
        },
        {
          "id": "whitepaper",
          "pages": [
            11
          ]
        }
      ]
    },
    {
      "id": "load",
      "title": "Lastmanagement",
      "group": "facilities",
      "aliases": [
        "Lastmanager",
        "Lastmanagement"
      ],
      "summary": "Lastmanagement bewaakt het gezamenlijke elektrische vermogen en kan geselecteerde verbruikers begrenzen of tijdelijk afschakelen. De werking hangt af van de metingen, de ingestelde grens en de prioriteit van de aangesloten verbruikers.",
      "options": [
        {
          "id": "limit",
          "label": "Vermogensgrens ingesteld",
          "text": "De regeling gebruikt de afgesproken totale vermogensgrens."
        },
        {
          "id": "priorities",
          "label": "Afschakelvolgorde",
          "text": "De geselecteerde verbruikers volgen de afgesproken begrenzings- of afschakelvolgorde."
        }
      ],
      "prompts": [
        "Noteer meetpunt, vermogensgrens, prioriteiten en hervatvoorwaarden."
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            25,
            46
          ]
        },
        {
          "id": "energy",
          "pages": [
            9
          ]
        }
      ]
    },
    {
      "id": "prices",
      "title": "Energieprijzen en planning",
      "group": "facilities",
      "aliases": [
        "Spot Price Optimizer",
        "Prijsoptimalisatie"
      ],
      "summary": "Een prijsafhankelijke regeling kan verschuifbare verbruikers laten werken op geschikte momenten binnen een opgegeven tijdvenster. Dat vraagt een passende prijsbron en duidelijke comfort- of beschikbaarheidsvoorwaarden.",
      "options": [
        {
          "id": "planning",
          "label": "Prijsafhankelijke planning",
          "text": "De vermelde verbruikers gebruiken de ingestelde prijsafhankelijke planning."
        }
      ],
      "prompts": [
        "Welke prijsbron, verbruikers, tijdvensters en minimale beschikbaarheid gelden?"
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            46
          ]
        },
        {
          "id": "energy",
          "pages": [
            11
          ]
        }
      ]
    },
    {
      "id": "intrusion",
      "title": "Inbraakalarm",
      "group": "comfort",
      "aliases": [
        "Alarm",
        "Inbraakalarm"
      ],
      "summary": "Een inbraakalarm bewaakt geselecteerde sensoren wanneer een alarmzone is ingeschakeld. Dag- en nachtbewaking kunnen verschillende delen van de woning omvatten. Vertragingen, meldingen en hoorbare of zichtbare signalen worden per project ingesteld.",
      "options": [
        {
          "id": "zones",
          "label": "Dag- en nachtzones",
          "text": "De bewaking gebruikt de hieronder beschreven dag- en nachtzones."
        },
        {
          "id": "delay",
          "label": "In- en uitgangsvertraging",
          "text": "De afgesproken in- en uitgangsvertragingen zijn ingesteld."
        },
        {
          "id": "notify",
          "label": "Alarmmeldingen",
          "text": "De ingestelde gebruikers ontvangen de afgesproken alarmmeldingen."
        },
        {
          "id": "signals",
          "label": "Licht of geluid bij alarm",
          "text": "Bij een alarm worden de hieronder beschreven licht- of geluidssignalen geactiveerd."
        }
      ],
      "prompts": [
        "Welke sensoren en zones zijn actief en hoe wordt in- en uitgeschakeld?",
        "Test meldingsbestemmingen en acties; neem geen codes op."
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            27,
            41
          ]
        },
        {
          "id": "whitepaper",
          "pages": [
            25
          ]
        },
        {
          "id": "checklist",
          "pages": [
            2
          ]
        }
      ]
    },
    {
      "id": "technical_alarm",
      "title": "Technisch alarm",
      "group": "comfort",
      "aliases": [
        "Technisch Alarm",
        "Technisch alarm",
        "Brand- en watermeldcentrale"
      ],
      "summary": "Technische bewaking bundelt signalen zoals waterdetectie, rook of een andere aangesloten storing. De detectiebron en de daaropvolgende waarschuwingen moeten apart worden bekeken. Welke signalen en acties gelden, staat hieronder bij de woning.",
      "options": [
        {
          "id": "water",
          "label": "Waterdetectie aangesloten",
          "text": "De vermelde watersensoren zijn opgenomen in de technische bewaking."
        },
        {
          "id": "smoke",
          "label": "Rookmelders aangesloten",
          "text": "De vermelde rookmelders zijn gekoppeld aan de technische bewaking."
        },
        {
          "id": "notify",
          "label": "Waarschuwingsketen",
          "text": "Bij de afgesproken signalen wordt de beschreven waarschuwingsketen gestart."
        }
      ],
      "prompts": [
        "Welke concrete detectiebronnen zijn aangesloten?",
        "Welke signalen, ontvangers en acties zijn getest?"
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            27,
            34,
            41
          ]
        },
        {
          "id": "whitepaper",
          "pages": [
            25
          ]
        }
      ]
    },
    {
      "id": "presence",
      "title": "Aanwezigheidsdetectie",
      "group": "sensors",
      "aliases": [
        "Aanwezigheidsdetectie"
      ],
      "summary": "Aanwezigheidsdetectie levert informatie over het gebruik van een ruimte. Afhankelijk van het sensortype worden beweging en andere signalen gecombineerd. Dezelfde informatie kan verschillende functies ondersteunen, maar elke koppeling moet in de programmatie zijn voorzien.",
      "options": [
        {
          "id": "light",
          "label": "Voor verlichting",
          "text": "De aanwezigheidssignalen worden gebruikt door de vermelde lichtregeling."
        },
        {
          "id": "climate",
          "label": "Voor klimaat",
          "text": "De aanwezigheidssignalen worden gebruikt door de vermelde klimaatregeling."
        },
        {
          "id": "alarm",
          "label": "Voor alarm",
          "text": "De geselecteerde aanwezigheidssignalen worden gebruikt in de alarmbewaking."
        }
      ],
      "prompts": [
        "Welke zones worden gedetecteerd en wat zijn de nalooptijden?",
        "Controleer gebruik bij stilzitten en bij verlaten van de ruimte."
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            34,
            39
          ]
        },
        {
          "id": "lighting",
          "pages": [
            8
          ]
        },
        {
          "id": "checklist",
          "pages": [
            2
          ]
        }
      ]
    },
    {
      "id": "temperature",
      "title": "Temperatuurmeting",
      "group": "sensors",
      "aliases": [
        "Temperatuurmeting"
      ],
      "summary": "Temperatuurmetingen geven de regeling informatie over het klimaat in de ruimte. Een sensor kan in een drukknop of apart toestel zitten. Een gemeten temperatuur is niet hetzelfde als een afzonderlijk regelbare verwarmingszone.",
      "options": [
        {
          "id": "view",
          "label": "Temperatuur zichtbaar",
          "text": "De vermelde temperaturen zijn zichtbaar in het ingerichte overzicht."
        },
        {
          "id": "regulation",
          "label": "Gebruikt voor regeling",
          "text": "De vermelde metingen worden gebruikt voor de gekoppelde klimaatregeling."
        }
      ],
      "prompts": [
        "Welke sensor is aan welke zone toegewezen?",
        "Zijn correcties of gemiddelde waarden ingesteld?"
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            19,
            34,
            40
          ]
        },
        {
          "id": "checklist",
          "pages": [
            1
          ]
        }
      ]
    },
    {
      "id": "humidity",
      "title": "Luchtvochtigheid en CO2",
      "group": "sensors",
      "aliases": [
        "Luchtvochtigheid",
        "CO2",
        "Ruimteklimaatsensor"
      ],
      "summary": "Vochtigheid en CO2 geven aanvullende informatie over het binnenklimaat. Ze kunnen een ventilatieregeling ondersteunen wanneer de juiste sensoren en koppelingen aanwezig zijn. Niet elk toestel meet alle waarden.",
      "options": [
        {
          "id": "view",
          "label": "Meetwaarden zichtbaar",
          "text": "De hieronder vermelde klimaatmetingen zijn zichtbaar in de app."
        },
        {
          "id": "ventilation",
          "label": "Gebruikt voor ventilatie",
          "text": "De geselecteerde meetwaarden worden gebruikt door de ventilatieregeling."
        }
      ],
      "prompts": [
        "Vermeld exact welke waarden en sensoren beschikbaar zijn."
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            18,
            40
          ]
        },
        {
          "id": "whitepaper",
          "pages": [
            23
          ]
        },
        {
          "id": "checklist",
          "pages": [
            1
          ]
        }
      ]
    },
    {
      "id": "water",
      "title": "Watersensoren",
      "group": "sensors",
      "aliases": [
        "Watersensoren"
      ],
      "summary": "Een watersensor signaleert water op de plaats waar hij is aangebracht. Een koppeling met de technische bewaking kan bewoners waarschuwen. Het automatisch afsluiten van water is een aparte voorziening en mag niet uit de aanwezigheid van een sensor worden afgeleid.",
      "options": [
        {
          "id": "notify",
          "label": "Melding bij water",
          "text": "Detectie door de vermelde sensoren geeft de afgesproken melding."
        }
      ],
      "prompts": [
        "Waar liggen de sensoren en wie krijgt de melding?",
        "Een afsluitklep alleen vermelden als deze werkelijk is gekoppeld."
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            27,
            34
          ]
        },
        {
          "id": "checklist",
          "pages": [
            2
          ]
        }
      ]
    },
    {
      "id": "smoke",
      "title": "Rookmelders",
      "group": "sensors",
      "aliases": [
        "Rookmelders"
      ],
      "summary": "Rookmelders waarschuwen bij rookdetectie. Een koppeling met Loxone kan het signaal doorgeven aan aanvullende meldingen of acties in de woning. Het type melder, de plaatsing en de gekoppelde reacties worden afzonderlijk vastgelegd.",
      "options": [
        {
          "id": "notify",
          "label": "Doorgifte aan Loxone",
          "text": "De vermelde rookmelders geven hun alarm door aan Loxone."
        },
        {
          "id": "actions",
          "label": "Aanvullende waarschuwingen",
          "text": "De beschreven aanvullende waarschuwingen worden door het rookalarm geactiveerd."
        }
      ],
      "prompts": [
        "Welke melders zijn aangesloten en getest?",
        "Maak onderscheid tussen rookdetectie en een temperatuurafhankelijke waarschuwing."
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            27,
            34,
            41
          ]
        },
        {
          "id": "checklist",
          "pages": [
            2
          ]
        }
      ]
    },
    {
      "id": "glass",
      "title": "Glasbreukmelders",
      "group": "sensors",
      "aliases": [
        "Glasbreukmelders"
      ],
      "summary": "Glasbreukbewaking is een aanvullende voorziening bij de inbraakbewaking. De werking hangt af van het gebruikte toestel en de gekozen koppeling met het alarm. De concrete invulling staat bij deze woning.",
      "options": [
        {
          "id": "alarm",
          "label": "Opgenomen in alarm",
          "text": "De vermelde glasbreuksignalen zijn opgenomen in de alarmbewaking."
        }
      ],
      "prompts": [
        "Bevestig type, detectiegebied en aangesloten ingang.",
        "Leg vast hoe de detectie praktisch is gecontroleerd."
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            27,
            41
          ]
        }
      ]
    },
    {
      "id": "weather",
      "title": "Weergegevens",
      "group": "sensors",
      "aliases": [
        "Weersensoren",
        "Weerstation"
      ],
      "summary": "Weergegevens kunnen afkomstig zijn van lokale sensoren of een weerservice. Ze kunnen worden gebruikt voor zonwering, beregening en beschermingsfuncties. De bron, plaatsing en koppeling bepalen welke gegevens bruikbaar zijn voor de woning.",
      "options": [
        {
          "id": "view",
          "label": "Weergegevens zichtbaar",
          "text": "De beschikbare weergegevens zijn zichtbaar in de app."
        },
        {
          "id": "shading",
          "label": "Gebruikt door zonwering",
          "text": "De vermelde weergegevens worden gebruikt door de zonweringsregeling."
        }
      ],
      "prompts": [
        "Welke waarden komen van lokale sensoren en welke van een dienst?",
        "Bevestig de gekoppelde beschermingsfuncties afzonderlijk."
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            16,
            17,
            35
          ]
        },
        {
          "id": "checklist",
          "pages": [
            2
          ]
        }
      ]
    },
    {
      "id": "leave",
      "title": "Huis verlaten",
      "group": "comfort",
      "aliases": [
        "Huis verlaten",
        "Alles uit",
        "AllesUIT"
      ],
      "summary": "Huis verlaten is een centraal commando voor het moment waarop de laatste bewoner vertrekt. Het kan verschillende functies samen naar een afgesproken afwezigheidsstand brengen. Welke verlichting, muziek, klimaatregeling of alarmzones meedoen, wordt per woning bepaald.",
      "options": [
        {
          "id": "lights",
          "label": "Verlichting uit",
          "text": "Bij Huis verlaten wordt de geselecteerde verlichting uitgeschakeld."
        },
        {
          "id": "audio",
          "label": "Muziek uit",
          "text": "Bij Huis verlaten wordt de geselecteerde muziekweergave gestopt."
        },
        {
          "id": "climate",
          "label": "Klimaat naar afwezigheid",
          "text": "De gekoppelde klimaatregeling schakelt naar het afgesproken afwezigheidsregime."
        },
        {
          "id": "alarm",
          "label": "Alarm inschakelen",
          "text": "Het commando activeert de afgesproken alarmbewaking."
        }
      ],
      "prompts": [
        "Welke knop of app-bediening activeert het commando?",
        "Controleer wat wordt uitgezonderd en welke alarmvertraging geldt."
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            28,
            29,
            45
          ]
        },
        {
          "id": "whitepaper",
          "pages": [
            28
          ]
        }
      ]
    },
    {
      "id": "night",
      "title": "Goedenacht",
      "group": "comfort",
      "aliases": [
        "Goedenacht",
        "Goede nacht",
        "Nachtmodus"
      ],
      "summary": "De nachtmodus past de woning aan het slapen aan. Denk aan andere verlichting, stillere audio of bewaking van geselecteerde zones. De betrokken ruimtes, activering en terugkeer naar de dagwerking worden per woning ingesteld.",
      "options": [
        {
          "id": "nightlight",
          "label": "Zacht nachtlicht",
          "text": "In de vermelde ruimtes wordt bij aanwezigheid de ingestelde nachtverlichting gebruikt."
        },
        {
          "id": "audio",
          "label": "Audio aanpassen",
          "text": "De geselecteerde audiozones volgen de afgesproken nachtinstellingen."
        },
        {
          "id": "alarm",
          "label": "Nachtbewaking",
          "text": "De geselecteerde alarmzones worden voor de nacht bewaakt."
        }
      ],
      "prompts": [
        "Welke ruimtes, perioden en knoppen horen bij Goedenacht?",
        "Een drievoudige klik naast het bed is een standaardvoorstel; controleer de werkelijke toewijzing."
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            14,
            28,
            29,
            45
          ]
        },
        {
          "id": "whitepaper",
          "pages": [
            28
          ]
        }
      ]
    },
    {
      "id": "wake",
      "title": "Goedemorgen en wekker",
      "group": "comfort",
      "aliases": [
        "Goedemorgen",
        "Wekker"
      ],
      "summary": "Een wekfunctie kan op gekozen dagen en tijden acties starten. Verlichting, audio en zonwering kunnen daarbij samenwerken als ze gekoppeld zijn. De tijden en acties worden afgestemd op de bewoners.",
      "options": [
        {
          "id": "light",
          "label": "Wekken met licht",
          "text": "Op de ingestelde wektijden wordt de afgesproken verlichting geactiveerd."
        },
        {
          "id": "audio",
          "label": "Wekken met muziek",
          "text": "Op de ingestelde wektijden wordt de afgesproken muziek afgespeeld."
        },
        {
          "id": "shading",
          "label": "Zonwering openen",
          "text": "De geselecteerde zonwering wordt volgens de afgesproken ochtendregeling geopend."
        }
      ],
      "prompts": [
        "Welke dagen, tijden, sluimerfunctie en uitzonderingen zijn ingesteld?"
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            21,
            42,
            44
          ]
        },
        {
          "id": "whitepaper",
          "pages": [
            26
          ]
        }
      ]
    },
    {
      "id": "holiday",
      "title": "Huis diepe slaap",
      "group": "comfort",
      "aliases": [
        "Huis diepe slaap",
        "Afwezigheidsmodus",
        "Vakantiemodus"
      ],
      "summary": "Bij langere afwezigheid kunnen andere instellingen gelden dan bij dagelijks vertrek. Een vakantiestand kan klimaat, geselecteerde verbruikers en bewaking samen aanpassen. Aanwezigheidssimulatie en het voorbereiden van de terugkeer zijn afzonderlijke keuzes.",
      "options": [
        {
          "id": "climate",
          "label": "Vakantieregime",
          "text": "De klimaatregeling gebruikt het afgesproken regime voor langere afwezigheid."
        },
        {
          "id": "simulation",
          "label": "Aanwezigheidssimulatie",
          "text": "De geselecteerde functies bootsen aanwezigheid na tijdens de ingestelde afwezigheid."
        },
        {
          "id": "return",
          "label": "Terugkeer voorbereiden",
          "text": "De woning wordt volgens de ingestelde terugkeerplanning voorbereid."
        }
      ],
      "prompts": [
        "Hoe activeert en beëindigt de klant deze modus?",
        "Leg uitzonderingen en de terugkeerplanning vast."
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            29,
            45
          ]
        },
        {
          "id": "whitepaper",
          "pages": [
            28
          ]
        }
      ]
    },
    {
      "id": "storm",
      "title": "Stormbeveiliging",
      "group": "comfort",
      "aliases": [
        "Stormbeveiliging"
      ],
      "summary": "Stormbeveiliging kan gevoelige zonwering naar een veilige positie sturen en de bediening tijdelijk blokkeren. Hiervoor zijn passende windinformatie en per element ingestelde voorwaarden nodig. De veilige positie is niet voor elk type zonwering dezelfde.",
      "options": [
        {
          "id": "safe",
          "label": "Veilige positie en blokkering",
          "text": "De vermelde elementen gaan bij de ingestelde windvoorwaarde naar hun veilige positie en volgen de afgesproken blokkering."
        }
      ],
      "prompts": [
        "Welke windbron, drempel, vertraging, veilige stand en vrijgave gelden per element?",
        "Gebruik geen brochurewaarde als bewezen projectinstelling."
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            16,
            29,
            35,
            44
          ]
        },
        {
          "id": "whitepaper",
          "pages": [
            24
          ]
        }
      ]
    },
    {
      "id": "frost",
      "title": "Vorstbeveiliging",
      "group": "comfort",
      "aliases": [
        "Vorstbeveiliging"
      ],
      "summary": "Bij zonwering kan een combinatie van koude en vocht aanleiding zijn om beweging te blokkeren en vastvriezen te vermijden. Dit is een andere functie dan vorstbescherming van een verwarmingszone. De bedoelde toepassing, meetgegevens en vrijgave worden voor de woning gespecificeerd.",
      "options": [
        {
          "id": "shading",
          "label": "Vorstbescherming zonwering",
          "text": "De vermelde zonwering volgt de ingestelde blokkering bij kans op vastvriezen."
        },
        {
          "id": "heating",
          "label": "Vorstbescherming verwarming",
          "text": "De vermelde verwarmingszones volgen het afgesproken vorstbeschermingsregime."
        }
      ],
      "prompts": [
        "Gaat het om zonwering, verwarming of beide?",
        "Welke meetwaarden, grenswaarden en vrijgave zijn ingesteld?"
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            16,
            29,
            40,
            44
          ]
        }
      ]
    },
    {
      "id": "panic",
      "title": "Paniek- en noodalarm",
      "group": "comfort",
      "aliases": [
        "Paniek- en noodalarm",
        "Paniek - Noodalarm",
        "Paniekalarm"
      ],
      "summary": "Een noodbediening laat een bewoner bewust een waarschuwing activeren. De bediening en de daaropvolgende meldingen of acties worden vooraf afgesproken. De klant moet weten waar de functie zit en hoe een onbedoelde activatie wordt beëindigd.",
      "options": [
        {
          "id": "button",
          "label": "Noodbediening ingesteld",
          "text": "De hieronder vermelde bediening activeert de afgesproken noodmelding."
        },
        {
          "id": "chain",
          "label": "Meldingsketen ingesteld",
          "text": "De noodmelding volgt de beschreven meldingsketen."
        }
      ],
      "prompts": [
        "Welke knop/drukduur, ontvangers en beëindiging zijn afgesproken?"
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            26,
            27,
            41
          ]
        },
        {
          "id": "whitepaper",
          "pages": [
            25
          ]
        }
      ]
    },
    {
      "id": "room_off",
      "title": "Ruimte uit",
      "group": "comfort",
      "aliases": [
        "Ruimte uit",
        "Ruimte verlaten"
      ],
      "summary": "Ruimte uit is een lokaal commando om de geselecteerde functies van één ruimte samen uit te schakelen. In de Loxone-drukknopstandaard wordt hiervoor een dubbele klik in het midden gebruikt. De feitelijke toewijzing en uitzonderingen worden per ruimte vastgelegd.",
      "options": [
        {
          "id": "light",
          "label": "Verlichting uit",
          "text": "Het commando schakelt de geselecteerde verlichting van de ruimte uit."
        },
        {
          "id": "audio",
          "label": "Muziek uit",
          "text": "Het commando stopt de geselecteerde muziek in de ruimte."
        }
      ],
      "prompts": [
        "Welke knoppen en functies horen bij de ruimte?",
        "Blijven bepaalde apparaten bewust ingeschakeld?"
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            28,
            45
          ]
        },
        {
          "id": "whitepaper",
          "pages": [
            8,
            28
          ]
        }
      ]
    },
    {
      "id": "cleaning",
      "title": "Poetsmodus",
      "group": "comfort",
      "aliases": [
        "Poetsmodus",
        "Poetsmode"
      ],
      "summary": "Een eigen bedrijfsmodus kan de woning tijdelijk anders laten werken voor een specifieke activiteit. Voor Poetsmodus wordt de concrete werking per woning afgesproken. De afspraken voor deze woning staan hieronder.",
      "options": [
        {
          "id": "custom",
          "label": "Projectafspraak actief",
          "text": "De hieronder beschreven Poetsmodus is voor deze woning ingericht."
        }
      ],
      "prompts": [
        "Wat verandert aan licht, aanwezigheid, alarm of bediening?",
        "Hoe wordt de modus gestart, gestopt en eventueel automatisch beëindigd?"
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            45
          ]
        },
        {
          "id": "whitepaper",
          "pages": [
            28
          ]
        }
      ]
    },
    {
      "id": "arrival",
      "title": "Huis betreden",
      "group": "comfort",
      "aliases": [
        "Huis betreden"
      ],
      "summary": "Bij thuiskomst kunnen de gekoppelde functies terugkeren naar de gewenste aanwezigheidssituatie. Toegang, alarm en comfortacties worden daarbij apart geconfigureerd. De concrete thuiskomstactie is een projectafspraak.",
      "options": [
        {
          "id": "disarm",
          "label": "Alarm uitschakelen",
          "text": "De afgesproken thuiskomsthandeling schakelt de betrokken alarmbewaking uit."
        },
        {
          "id": "comfort",
          "label": "Comfortacties",
          "text": "De hieronder beschreven comfortacties worden bij thuiskomst uitgevoerd."
        }
      ],
      "prompts": [
        "Wat activeert thuiskomst en voor welke gebruikers?",
        "Welke acties volgen wel en niet bij toegang van een bezoeker?"
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            23,
            43,
            45
          ]
        },
        {
          "id": "whitepaper",
          "pages": [
            27,
            28
          ]
        }
      ]
    },
    {
      "id": "central",
      "title": "Centrale bediening",
      "group": "comfort",
      "aliases": [
        "Centrale bediening"
      ],
      "summary": "Een centraal commando kan verschillende voorzieningen tegelijk bedienen. Zo kunnen afzonderlijke functies samenwerken rond een dagelijkse handeling. De naam van een commando vertelt niet welke acties er allemaal aan gekoppeld zijn; die worden hieronder beschreven.",
      "options": [
        {
          "id": "custom",
          "label": "Gekoppelde acties bevestigd",
          "text": "De hieronder beschreven centrale acties zijn voor deze woning ingericht."
        }
      ],
      "prompts": [
        "Welke trigger, deelnemende functies en uitzonderingen gelden?"
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            29,
            45
          ]
        },
        {
          "id": "whitepaper",
          "pages": [
            28
          ]
        }
      ]
    },
    {
      "id": "irrigation",
      "title": "Beregening",
      "group": "facilities",
      "aliases": [
        "Beregening"
      ],
      "summary": "Beregening kan worden gestuurd met een tijdplanning of met beschikbare weer- en vochtgegevens. Bij gebruik van een waterreservoir kan ook het waterniveau een voorwaarde zijn. De actieve zones en voorwaarden hangen af van de aangesloten installatie.",
      "options": [
        {
          "id": "schedule",
          "label": "Tijdplanning",
          "text": "De beregeningszones volgen de hieronder beschreven tijdplanning."
        },
        {
          "id": "conditions",
          "label": "Weer- of vochtvoorwaarden",
          "text": "De beregening gebruikt de hieronder beschreven weer- of vochtvoorwaarden."
        }
      ],
      "prompts": [
        "Welke zones, tijden, sensoren en waterbron zijn gekoppeld?"
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            25
          ]
        }
      ]
    },
    {
      "id": "touch",
      "title": "Loxone-drukknopstandaard",
      "group": "comfort",
      "aliases": [
        "Drukknopstandaard",
        "Bediening"
      ],
      "summary": "De Loxone-drukknopstandaard geeft de knoppen in de woning een herkenbare indeling. In het midden bedien je verlichting en lichtsferen, links de zonwering en rechts de muziek. Een dubbele klik in het midden is bedoeld voor Ruimte uit; een drievoudige klik kan een centrale functie activeren. Welke knoppen en functies aanwezig zijn, blijft een afspraak voor de woning.",
      "options": [
        {
          "id": "standard",
          "label": "Standaardbediening toegepast",
          "text": "De vermelde drukknoppen volgen de Loxone-drukknopstandaard, met de hieronder beschreven uitzonderingen."
        }
      ],
      "prompts": [
        "Welke Touch-types en afwijkende toewijzingen zijn er?",
        "Leg de centrale functie bij drie klikken per locatie vast; slaapkamer en inkom kunnen verschillen."
      ],
      "sources": [
        {
          "id": "compendium",
          "pages": [
            28,
            29
          ]
        },
        {
          "id": "lighting",
          "pages": [
            9
          ]
        },
        {
          "id": "whitepaper",
          "pages": [
            8
          ]
        }
      ]
    }
  ]
};

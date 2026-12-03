# Odoo 20-koppeling

De implementatie staat op `feat/odoo-middleware`, gebaseerd op Portal `0a97b2a`.
De koppeling is nog niet geïnstalleerd of live getest op odoo.cohvera.be.

## Wat wordt gesynchroniseerd?

De Portal en Odoo wisselen projecten in beide richtingen uit. Bestaande Portal-projecten blijven hun huidige ID en Plenion-/Teamleader-bronidentiteit behouden. Nieuwe Odoo-projecten krijgen een stabiele Portal-identiteit met bron `ODOO`; de bestaande projectschermen en project-API kunnen ze daarna gebruiken.

| Portal | Odoo | Gedrag |
|---|---|---|
| Naam | `project.project.name` | In beide richtingen |
| Klantnaam | `cohvera_customer` | Tekst, in beide richtingen |
| Verantwoordelijke | `cohvera_owner` | Tekst, in beide richtingen |
| Projectstatus | `cohvera_status` | Tekst, in beide richtingen |
| Einddatum | `cohvera_due_date` | Datum of leeg, in beide richtingen |

De Cohvera-velden zijn zichtbaar op het tabblad **Cohvera Portal** van een Odoo-project. Odoo-klantrecords (`partner_id`), gebruikers (`user_id`), projectfasen en de standaard Odoo-planningsdatums worden niet automatisch uit namen afgeleid. Daarvoor zijn afzonderlijke expliciete mappings nodig. Taken, documenten, orders, facturen en bronstatusgeschiedenis vallen buiten deze eerste projectadapter.

Alle huidige hoofdprojecten uit de Portal-projectselectie van het gekozen bedrijf worden meegenomen. Historische Plenion-projecten buiten de huidige selectie en onderliggende brondocumenten worden niet opnieuw geëxporteerd. In Odoo moet een bestaand project expliciet **Synchroniseren met Cohvera** aangevinkt hebben om nieuw naar de Portal te komen. Een door de Portal aangemaakt Odoo-project krijgt dit vinkje automatisch.

De koppeling schrijft niet terug naar Plenion of Teamleader. Hun volgende import kan eigen bronvelden opnieuw actualiseren. De Portal houdt die bronvelden gescheiden van de gedeelde projectvelden. Controleer bij wijzigingen door andere koppelingen de resultaten; verschillen aan hetzelfde gedeelde veld worden als conflict behandeld.

## Installeren

1. Installeer `connectors/odoo/cohvera_connector` als Odoo 20-add-on op een testkopie. Voeg de bovenliggende map toe aan het Odoo-addons-pad, herstart Odoo, werk de applijst bij en installeer **Cohvera Portal Connector**. De hosting moet eigen add-ons en JSON-2 API-toegang ondersteunen.
2. Stel in Odoo bij elk te koppelen bedrijf de **Cohvera-bedrijfscode** in: bijvoorbeeld `TOMME`, `WARCO` of `QHOME`. Selecteer voor elk Portal-bedrijf het juiste numerieke Odoo-bedrijfsnummer. De integratie controleert beide.
3. Maak een afzonderlijke Odoo-integratiegebruiker. Geef die lees-, aanmaak- en schrijfrechten op de gewenste projecten, toegang tot de juiste bedrijven en de groep **Cohvera Portal-synchronisatie**. Maak voor deze gebruiker een API-sleutel aan. Ken alleen de benodigde bedrijfs- en projectrechten toe; het add-on gebruikt geen verhoogde rechten voor projectmutaties.
4. Stel op de Portal-server `ODOO_URL=https://odoo.cohvera.be` en `ODOO_TOKEN_ENCRYPTION_KEY` in. De sleutel is 32 willekeurige bytes als 64 hextekens, bijvoorbeeld via `openssl rand -hex 32`. Bewaar hem stabiel, samen met een beveiligde back-up. De API-sleutels worden met AES-256-GCM in de database versleuteld.
5. Bouw en start de Portal met de gebruikelijke deployment. Voer de nieuwe Prisma-migratie uit via de bestaande migratieservice (`prisma migrate deploy`). De Docker-configuratie geeft de nieuwe instellingen door aan de API.
6. Open **Tools & Middleware → Odoo-connector**, selecteer het bedrijf en vul de Odoo-databasenaam, het Odoo-bedrijfsnummer en de API-sleutel in. De browser ontvangt de opgeslagen sleutel nooit terug. Alleen een Portal-beheerder kan verbindingen en automatische synchronisatie instellen.
7. Test de verbinding, voer een **Proefcontrole** uit en bekijk de projectresultaten in het log. Die proefcontrole schrijft geen projecten of koppelingen, maar bewaart wel een controlelog.
8. Voer een handmatige synchronisatie uit op de testkopie. Controleer naam en één datumwijziging in beide richtingen, een gelijktijdige wijziging, twee achtereenvolgende synchronisaties en de scheiding tussen bedrijven. Zet daarna desgewenst automatisch synchroniseren aan: elke 15 minuten, ook als het scherm gesloten is.

Voer dezelfde controles uit voordat de productieverbinding wordt geactiveerd. De databasenaam en het Odoo-bedrijfsnummer kunnen na het ontstaan van projectkoppelingen niet via het scherm worden veranderd. Een andere omgeving of het aanpassen van `ODOO_URL` vereist een gecontroleerde migratie van de koppelingen. Gebruik altijd afzonderlijke Portal-databases en sleutels voor test en productie.

## Conflicten en herstel

De synchronisatie vergelijkt voor elk veld de vorige bevestigde waarde met de huidige Portal- en Odoo-waarde. Wijzigingen aan verschillende velden worden samengevoegd. Gelijke wijzigingen zijn veilig bij herhaling. Als hetzelfde veld aan beide kanten verschillend is gewijzigd, wordt het gehele project overgeslagen en als conflict getoond. Maak de waarden op beide plaatsen gelijk en synchroniseer opnieuw om het conflict op te lossen.

Odoo verwerkt vergelijken en schrijven in één transactie met een projectslot. Een unieke bedrijf/projectcode voorkomt duplicaten, ook bij het opnieuw proberen na een verloren antwoord. De Portal controleert na de Odoo-aanroep of het lokale project ondertussen gewijzigd is; de vorige vergelijkingsbasis blijft dan behouden voor herstel bij de volgende poging.

Een run is geen enkele transactie over beide systemen: reeds bevestigde projecten blijven behouden wanneer een later project mislukt. Fouten en conflicten tellen niet als een volledig geslaagde synchronisatie. Per poging worden maximaal de eerste 100 projectresultaten in het log bewaard; de verwerking zelf is niet tot 100 projecten beperkt. De synchronisatie vernieuwt tijdens de verwerking een exclusieve lease. Daardoor kunnen grote selecties doorlopen zonder tijdslimiet die steeds dezelfde eerste projecten opnieuw verwerkt. Na een procesherstart verloopt de lease uiterlijk na 15 minuten en gebruikt de volgende poging opnieuw de bestaande projectcodes. Odoo-kandidaten worden per 100 opgehaald.

Verwijderingen, archivering en het uitzetten van het Odoo-vinkje verwijderen geen projecten in de andere toepassing. Ontbrekende of ontoegankelijke gekoppelde Odoo-projecten geven een fout en worden niet stilzwijgend opnieuw aangemaakt. Gelijknamige bestaande projecten worden niet automatisch gekoppeld; controleer dit vóór de eerste overdracht om functionele duplicaten te vermijden. De vaste codes voorkomen duplicaten door herhaalde overdrachten.

## Hergebruik vanuit andere modules

`OdooMiddleware.client(companyCode)` levert dezelfde centrale, bedrijfgebonden `OdooClient` op. Andere servermodules kunnen die gebruiken met `client.call(model, method, parameters)`. De transportlaag voegt JSON-2-authenticatie, de database en het toegestane Odoo-bedrijf toe. Geef nooit een door de browser gekozen model of methode rechtstreeks door; een moduleadapter bepaalt zijn toegestane bewerkingen en controleert eerst de module- en bedrijfsrechten.

Elke volgende adapter, bijvoorbeeld voor werkbonnen, klantrecords of orders, krijgt eigen veldmappings, vaste recordidentiteiten, transacties en conflictregels. De gedeelde verbinding is hiervoor beschikbaar; deze eerste release synchroniseert uitsluitend de hierboven beschreven projectvelden. Zakelijke acties zoals het boeken van facturen worden niet automatisch geactiveerd.

## Validatie

- 13 Node-tests: transport, versleuteling, foutafscherming, bedrijfscontext, antwoordvalidatie en synchronisatieverloop met vervangende opslag.
- 8 Python-tests: driewegvergelijking, gelijktijdige wijzigingen, herhaalde overdracht en het leegmaken van datums.
- Typecontrole van API en web; de productieversie van het web bouwt succesvol (met bestaande CSS-waarschuwingen).
- Volledige lokale suites: 142 API-tests geslaagd, 3 bestaande omgevingstests overgeslagen; 89 schermtests geslaagd.
- Aanvullende installatie- en transactietests voor de add-on staan in `cohvera_connector/tests`. Voer die uit in een echte Odoo 20-testdatabase; de lokale werkruimte bevat geen draaiende Odoo-/PostgreSQL-installatie.

Live installatie, echte API-rechten, database-migratie en volledige heen-en-terugsynchronisatie moeten nog op de testomgeving worden gecontroleerd. De databasenaam, het Odoo-bedrijfsnummer, hostingtoegang voor de add-on en een API-sleutel zijn daarvoor nodig. Deel de API-sleutel via het verbindingsscherm, niet in de chat.

## Technische bronnen

- [Odoo 20 JSON-2 API](https://www.odoo.com/documentation/20.0/developer/reference/external_api.html)
- [Odoo 20 ORM en toegangscontrole](https://www.odoo.com/documentation/20.0/developer/reference/backend/orm.html)
- [Odoo 20 projectformulier](https://github.com/odoo/odoo/blob/20.0/addons/project/views/project_project_views.xml)

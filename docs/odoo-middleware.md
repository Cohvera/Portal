# Odoo 20 Enterprise-koppeling

De Portal bevat de middlewaretransportlaag, projectadapter, planner en beheerpagina. De bijbehorende Odoo-uitbreiding staat in [Cohvera/odoo-connector](https://github.com/Cohvera/odoo-connector), versie **v0.4.0** / add-on **20.0.4.0.0** / protocol **2**. Installeer beide kanten vóór automatische synchronisatie wordt ingeschakeld.

## Statusmapping in de Odoo-middleware

Open **Tools & Middleware → Odoo Enterprise → Statusmapping naar Odoo** voor het geselecteerde bedrijf. Test eerst de verbinding. Met **Bronstatussen en Odoo-fasen ophalen** worden de bronstatussen van de huidige projecten en de toegankelijke actieve Odoo-projectfasen opgehaald. Kies **Mijn mapping gebruiken**, selecteer per bronstatus een fase en sla op. Voorbeeld: Plenion ‘02 - Offerte’ → Odoo ‘To Do’, ‘In uitvoering’ → ‘In Progress’. De gebruiker kiest deze vertaling; de koppeling raadt geen inhoudelijke statusbetekenissen.

Elke mapping hoort bij één bedrijf en één bron. Plenion gebruikt bij voorkeur het vaste `STAT`-nummer; Teamleader gebruikt zijn statuscode. Ontbreekt een bron-ID/code, dan wordt de bronstatusnaam als identiteit gebruikt. Een naamswijziging zonder bron-ID kan dus een nieuwe mapping vereisen. Meerdere bronstatussen mogen dezelfde Odoo-fase gebruiken. De oorspronkelijke bronstatus blijft behouden; een Engelse Odoo-fasenaam wordt niet als nieuwe Plenion-status opgeslagen.

**Opslaan pauzeert automatische synchronisatie.** Voer daarna een **Proefcontrole** uit: het log toont de huidige en gekozen Odoo-fase. **Nu synchroniseren** past de keuze ook op bestaande gekoppelde projecten toe, inclusief projecten die nu op New staan of een andere fase hebben. De expliciete mapping bepaalt de fase richting Odoo; andere velden behouden hun normale conflictcontrole. Er wordt niets naar Plenion of Teamleader teruggeschreven.

Zonder geldige mapping wordt een bronproject in deze modus overgeslagen en gemeld. Er wordt voor dat project geen fase of project aangemaakt. Alleen eigen bedrijfsfasen en gedeelde fasen zijn beschikbaar; gearchiveerde fasen en fasen met automatische e-mailtemplates worden niet toegepast. Controleer bedrijfskeuze, mappings en proefcontrole voordat je automatisch synchroniseren opnieuw inschakelt.

De bestaande modus **Automatisch op basis van statusnaam** blijft behouden voor bestaande verbindingen. Alleen die modus zoekt of maakt fasen op naam en meldt afwijkende handmatige Odoo-fasen als conflict. Eigen Portal- en Odoo-projecten blijven in beide richtingen werken. Het scherm en opslaan vereisen respectievelijk `projects.read` en `projects.manage` binnen het gekozen bedrijf. Opslaan gebruikt een revisie en dezelfde synchronisatievergrendeling, en legt de wijziging vast in de auditlog.

Updatevolgorde: zet automatische synchronisatie uit; vervang de Odoo-add-on door v0.4.0; herstart de Odoo-service op de server; voer de module-upgrade uit via Apps; rol deze Portal-versie uit inclusief Prisma-migratie `20261205220000_odoo_status_mapping`; test de verbinding en stel de mapping in. Een Odoo-herstart vervangt de module-upgrade niet.

De statusverbetering in v0.4.0 wordt pas actief nadat zowel de nieuwe Odoo-uitbreiding als de Portal-aanpassing zijn uitgerold. Zet automatische synchronisatie tijdens de update tijdelijk uit, werk Odoo na een herstart via Apps bij en voer daarna eerst een proefcontrole uit.

## Eigen gegevens voor Warco, Q-Home en Tomme

Odoo is **Odoo 20 Enterprise**. Warco, Q-Home en Tomme hebben ieder hun eigen Odoo-bedrijfsrecord en bedrijfsgegevens, ook wanneer ze dezelfde Enterprise-database gebruiken. De databasenaam alleen is daarom onvoldoende als bedrijfsidentiteit.

| Portal-bedrijf | Vaste Portal-code | Odoo-bestemming |
|---|---|---|
| Warco | `WARCO` | Eigen `res.company.id` |
| Q-Home | `QHOME` | Eigen `res.company.id` |
| Tomme | `TOMME` | Eigen `res.company.id` |

De echte numerieke Odoo-bedrijfsnummers worden ingevuld tijdens de installatie; de code gokt die niet. Per Portal-bedrijf worden database, eigen Odoo-bedrijfsnummer en versleutelde API-sleutel opgeslagen. Iedere aanvraag gebruikt precies één toegestaan bedrijf en controleert de geconfigureerde Cohvera-code in Odoo. De verbindingstest controleert protocol, Enterprise-editie, bedrijfscode én bedrijfsnummer.

Odoo geeft bij ieder projectantwoord de bedrijfscode en het bedrijfsnummer terug; de Portal weigert afwijkende antwoorden vóór opslag. Databasevoorwaarden verbinden iedere projectkoppeling met hetzelfde bedrijf als het project en de Odoo-verbinding. Dezelfde Odoo-bestemming kan niet aan twee Portal-bedrijven worden toegewezen. Een gekoppeld Odoo-project kan niet naar een ander bedrijf worden verplaatst; een gedeeld Odoo-project zonder bedrijf kan niet worden aangevinkt.

In **Projecten** staan het Odoo-bedrijf en het gekoppelde Odoo-projectnummer bij het project. Ook de project-API voor andere modules geeft de bedrijfsidentiteit mee. Bestaande Portal-rechten blijven bepalen welke bedrijven een gebruiker mag bekijken. Bij ‘Alle bedrijven’ worden alleen projecten van toegestane bedrijven gecombineerd, met hun eigen bedrijfslabel.

## Projectvelden en selectie

Naam gebruikt `project.project.name`. Klantnaam, verantwoordelijke, projectstatus en einddatum gebruiken `cohvera_customer`, `cohvera_owner`, `cohvera_status` en `cohvera_due_date`. Naam, klantnaam, verantwoordelijke en einddatum worden in beide richtingen uitgewisseld. De projectstatus bepaalt nu ook de echte Odoo-projectfase. Voor eigen Portal- en Odoo-projecten werkt de status in beide richtingen; voor Plenion- en Teamleaderprojecten blijft de ontvangen bronstatus leidend. In automatische naammodus wordt een afwijkende Odoo-status als conflict gemeld. Met een expliciete mapping bepaalt de bronstatus de gekozen Odoo-fase. De Cohvera-velden zijn zichtbaar op het tabblad **Cohvera Portal** van een Odoo-project.

Odoo-klantrecords, gebruikers en standaard planningsdatums worden niet automatisch uit namen afgeleid. In automatische naammodus worden projectfasen gekoppeld aan de zichtbare statusnaam, eerst binnen het eigen bedrijf. Ontbrekende fasen worden met normale gebruikersrechten voor dat bedrijf aangemaakt. De integratiegebruiker moet daarvoor projectfasen mogen aanmaken; er worden geen rechten verhoogd. Nieuwe fasen krijgen geen automatische e-mail en worden niet op basis van hun naam financieel afgesloten. Taken, documenten, orders, facturen en bronstatusgeschiedenis vallen buiten deze eerste adapter.

De huidige hoofdprojecten uit de Portal-projectselectie van het gekozen bedrijf worden meegenomen. Historische Plenion-projecten buiten die selectie en onderliggende brondocumenten worden niet opnieuw geëxporteerd. Een bestaand Odoo-project komt alleen nieuw naar de Portal als **Synchroniseren met Cohvera** is aangevinkt. Door de Portal aangemaakte Odoo-projecten krijgen dit vinkje automatisch.

Bestaande Portal-ID's en Plenion-/Teamleader-bronidentiteiten blijven behouden. Nieuwe Odoo-projecten krijgen een stabiele Portal-identiteit met bron `ODOO`. Er wordt niet teruggeschreven naar Plenion of Teamleader.

## Installeren en testen

1. Installeer de map `cohvera_connector` uit [de aparte repository, tag v0.4.0](https://github.com/Cohvera/odoo-connector/tree/v0.4.0) op een Odoo 20 Enterprise-testkopie. Voeg de bovenliggende map toe aan het addons-pad, herstart Odoo, werk de applijst bij en installeer **Cohvera Portal Enterprise Connector**. De add-on vereist `project` en `web_enterprise`; de hosting moet eigen add-ons en JSON-2 API-toegang ondersteunen.
2. Selecteer in Odoo bij de bedrijfsinstellingen respectievelijk `WARCO`, `QHOME` en `TOMME` als **Cohvera-bedrijfscode**. Iedere code mag aan één Odoo-bedrijf worden toegewezen. Noteer de echte numerieke bedrijfsnummers.
3. Maak een afzonderlijke integratiegebruiker met toegang tot de juiste bedrijven, lees-/aanmaak-/schrijfrechten voor de gewenste projecten en de groep **Cohvera Portal-synchronisatie**. Maak een API-sleutel aan. Eigen gebruikers per bedrijf zijn mogelijk; een gebruiker met toegang tot alle drie bedrijven wordt per aanvraag tot één bedrijf beperkt.
4. Stel op de Portal-server `ODOO_URL=https://odoo.cohvera.be` en `ODOO_TOKEN_ENCRYPTION_KEY` in. De sleutel is 32 willekeurige bytes als 64 hextekens, bijvoorbeeld via `openssl rand -hex 32`. Bewaar die stabiel met een beveiligde back-up. API-sleutels worden met AES-256-GCM in de database versleuteld.
5. Bouw en start de Portal via de gebruikelijke deployment. Voer de nieuwe Prisma-migraties uit via de migratieservice (`prisma migrate deploy`). De Docker-configuratie geeft de nieuwe instellingen door aan de API.
6. Open **Tools & Middleware → Odoo Enterprise**, kies een bedrijf en vul de database, het eigen Odoo-bedrijfsnummer en de API-sleutel in. Alleen een Portal-beheerder kan verbindingen en automatische synchronisatie instellen. De browser ontvangt de opgeslagen sleutel nooit terug.
7. Test de verbinding en voer een **Proefcontrole** uit. Die schrijft geen projectgegevens of koppelingen, maar bewaart een controlelog met maximaal de eerste 100 projectresultaten.
8. Voer een handmatige synchronisatie uit op de testkopie. Controleer per bedrijf een wijziging in beide richtingen, een conflict en een herhaalde overdracht. Test ook bewust een verkeerd bedrijfsnummer: dat moet worden geweigerd. Activeer daarna desgewenst automatisch synchroniseren, elke 15 minuten.

De productiedatabasenaam, drie juiste Odoo-bedrijfsnummers, hostingtoegang voor de add-on en de benodigde API-sleutels zijn nog nodig voor livegang. Deel API-sleutels via het verbindingsscherm, niet in de chat of GitHub. Test en productie gebruiken afzonderlijke Portal-databases en sleutels.

De bestemming kan na het ontstaan van projectkoppelingen niet via het scherm worden veranderd. Een gewijzigd serveradres wordt ook vóór verzending van credentials geweigerd. Een andere omgeving of het herbestemmen van een bedrijfsrecord vereist een gecontroleerde migratie. Bestaande foutieve of dubbele toewijzingen laten de nieuwe databasevoorwaarden bewust niet passeren: herstel zulke gegevens voordat de migratie wordt uitgerold.

## Projectfasen en broncontrole

Bestaande gekoppelde projecten die op de standaardfase New bleven staan, krijgen bij de volgende echte synchronisatie de passende fase, zonder dat een nieuw project wordt aangemaakt. In automatische naammodus wordt een al handmatig gekozen afwijkende niet-standaardfase bij deze eerste overstap als conflict gemeld. Met een expliciete mapping wordt de gekozen doelfase toegepast. De proefcontrole maakt geen fasen aan.

De Portal verstuurt exact dezelfde status als het projectoverzicht. Voor Plenion en Teamleader gaat het om sourceStatusLabel, niet om de algemene lokale status Actief. De laatst gekoppelde Odoo-fase maakt latere fasewijzigingen herkenbaar. Odoo mag bronstatussen niet overschrijven; ook een foutief antwoord van een oudere connector wordt door de Portal geweigerd.

Er wordt niets teruggeschreven naar Plenion of Teamleader. Hun koppelingen blijven uitsluitend gegevens in de Portal importeren. Een toekomstige terugschrijfroute vraagt afzonderlijke expliciete controle en goedkeuring. Meer informatie: [statusregels van de connector](https://github.com/Cohvera/odoo-connector/blob/v0.4.0/docs/status-sync.md).

## Conflicten en herstel

De synchronisatie vergelijkt per veld de vorige bevestigde waarde met de huidige Portal- en Odoo-waarde. Wijzigingen aan verschillende velden worden samengevoegd. Gelijke wijzigingen zijn veilig bij herhaling. Als hetzelfde veld verschillend is gewijzigd, wordt het gehele project overgeslagen en als conflict getoond. Maak de waarden op beide plaatsen gelijk en synchroniseer opnieuw om het conflict op te lossen.

Odoo verwerkt vergelijken en schrijven in één transactie met een projectslot. Een unieke bedrijf/projectcode voorkomt duplicaten bij het opnieuw proberen na een verloren antwoord. Na het Odoo-antwoord controleert de Portal of het lokale project ondertussen is gewijzigd en of de synchronisatie nog de juiste lease heeft, voordat de snapshot wordt bevestigd.

Een run is geen enkele transactie over beide systemen. Reeds bevestigde projecten blijven behouden wanneer een later project mislukt. Fouten en conflicten tellen niet als een volledig geslaagde synchronisatie. De lease wordt tijdens verwerking vernieuwd; na een procesherstart verloopt die uiterlijk na 15 minuten. Odoo-kandidaten worden per 100 opgehaald.

Verwijderingen, archivering en het uitzetten van het Odoo-vinkje verwijderen geen projecten in de andere toepassing. Ontbrekende of ontoegankelijke gekoppelde Odoo-projecten worden niet stilzwijgend opnieuw aangemaakt. Gelijknamige bestaande projecten worden niet automatisch gekoppeld; controleer dit vóór de eerste overdracht. De vaste codes voorkomen duplicaten door herhaalde overdrachten.

## Hergebruik vanuit andere modules

`OdooMiddleware.client(companyCode)` levert een centrale bedrijfgebonden `OdooClient` voor servermodules. `client.call(model, method, parameters)` voegt JSON-2-authenticatie, database en het toegestane Odoo-bedrijf toe. Een moduleadapter controleert eerst de module- en bedrijfsrechten en bepaalt zelf de toegestane bewerkingen en bedrijfsfilters. Geef geen door de browser gekozen model of methode rechtstreeks door.

De project-API geeft aanvullend `odoo: {companyCode, odooCompanyId, remoteId}` terug wanneer een project gekoppeld is. Een module moet de bedrijfsidentiteit bewaren bij buitenlandse recordreferenties; hetzelfde numerieke recordnummer op zichzelf is geen algemene bedrijfsreferentie.

Volgende adapters, bijvoorbeeld werkbonnen, klantrecords of orders, krijgen eigen mappings, vaste recordidentiteiten, transacties en conflictregels. De gedeelde verbinding is beschikbaar; deze release synchroniseert uitsluitend de beschreven projectvelden. Zakelijke acties zoals facturen boeken worden niet automatisch geactiveerd.

## Validatie

De lokale API-suite slaagt met 167 tests; omgevings- en PostgreSQL-integratietests worden lokaal overgeslagen zonder testdatabase. De mappingtests controleren ook revisies, rechten, pauzeren, bedrijfsgrenzen en overslaan zonder mapping. Alle 90 schermtests slagen. De aparte Odoo-repository heeft 18 unit-tests voor conflicten en bedrijfsgrenzen, plus syntax-/XML-controles. API en web worden gecontroleerd op types en de webproductieversie wordt gebouwd.

Portal-CI schakelt `ODOO_DATABASE_TESTS=1` in na de migraties en test met echte PostgreSQL-voorwaarden dat dubbele Odoo-bedrijfstoewijzing, een verkeerde bedrijfscode/ID-combinatie, een projectkoppeling naar een ander bedrijf en het verplaatsen van een gekoppeld project worden geweigerd.

De Odoo-repository bevat daarnaast installatietests voor een echte Odoo 20 Enterprise-testdatabase. Die vereisen de Enterprise-runtime en zijn niet door de lokale unit-tests vervangen. Echte Odoo-installatie, API-rechten en volledige productie-overdracht moeten nog op de doelomgeving worden gecontroleerd.

Bronnen: [Odoo 20 JSON-2 API](https://www.odoo.com/documentation/20.0/developer/reference/external_api.html) en [het protocol van de connector](https://github.com/Cohvera/odoo-connector/blob/v0.4.0/docs/protocol.md).

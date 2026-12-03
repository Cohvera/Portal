# Plenion-offertedeadlines en statusgeschiedenis

## Onderzoek en bronvelden

Gecontroleerd op Portal main dfb0df9 (2026-12-03). De bestaande reader selecteert uitsluitend PROJ.Deadline als deadline (Cohvera/qbox-connector, plenion/server/reader.py, PORTAL_QUERY/PORTAL_FIELDS). De Portal-monitor beschrijft Deadline -> deadline. parseReaderImport normaliseert dat veld per bronrecord naar dates.deadline; importReaderProjects bewaart de hoofdrecordwaarde in sourceDates en elke documentwaarde in sourceDocuments[].dates. De projecten-API levert deze velden via de bestaande bedrijfs- en projectrechten. Sales leest alleen de deadline van hetzelfde offertebronrecord. Creatie, documentdatum, uitvoering, oplevering, Portal dueDate en een andere projectmap worden nooit als vervanging gebruikt.

**Bronverificatie geblokkeerd:** het schermlabel Planning / Off.deadline is zichtbaar in de aangeleverde screenshot, maar die screenshot bevat geen datum of technische veldnaam. De koppeling Off.deadline = PROJ.Deadline is daarom nog niet bewezen. De toegankelijke lokale bestanden bevatten geen authentiek Haalter Potrell-bronrecord. De bestaande Haaltert-fixtures en QA-server zijn synthetisch en gelden niet als bronbewijs. Browserinzage in de geopende Portal kon niet doorgaan omdat de browserlocatie niet betrouwbaar kon worden vastgesteld. Er wordt geen alternatieve HFSQL-kolom geraden en 04/12/2026 wordt niet hardgecodeerd. Houd de PR in concept totdat voor het juiste bedrijf, bronrecord en versie de waarde in Planning / Off.deadline is vergeleken met PROJ.Deadline, readerexport, API en UI. Als het scherm een andere kolom gebruikt, moet die eerst expliciet in de reader en het importcontract worden toegevoegd.

De publieke [Plenion-projectinformatie](https://www.plenion.be/oplossingen/projectbeheer-en-nacalculatie) en [supportpagina](https://www.plenion.be/support) leveren geen door ons bevestigde technische tabelbeschrijving voor een volledige offerte-statushistoriek. In deze taak is geen live HFSQL-database of besloten Plenion-supportportaal onderzocht. `StatDat` is een veld voor de huidige bronstatus in de bestaande koppeling, geen bewijs dat alle eerdere statusdatums bewaard blijven of dat iedere installatie dat veld automatisch bijwerkt. Dat is een begrenzing van het onderzoek, geen bewering dat Plenion geen interne historiek heeft.

## Deadlineweergave

- Alleen de ontvangen deadline van het offertebronrecord zelf geldt. Ontbrekend of ongeldig: **Niet ingesteld**. Geen projectmapfallback. Een hoofdproject zonder actuele gekoppelde offerte telt nog steeds als eigen offertebronrecord in status 01.
- Dagen worden berekend ten opzichte van de kalenderdatum in Europe/Brussels. De klok wordt iedere minuut ververst en herstelt bij een volgende verversing na een slapend tabblad. Geen tijdstip wordt verzonnen voor een datum zonder uur.
- Alle statussen: verlopen en vandaag rood, 1 t/m 7 kalenderdagen oranje, vanaf 8 dagen groen, ontbrekend neutraal. De status verandert de deadlinekleur niet.
- De projectgroep toont de vroegste deadline van open onderdelen binnen de geselecteerde periode/status. Per onderdeel blijven eigen deadline en bron zichtbaar.

## Detailselectie en donut

Standaard toont de gegroepeerde detailtabel uitsluitend 01 / 02 / 03 (In opmaak, Voltooid door calculator, Verstuurd). Gewonnen (05/06/07) en Verloren (04) blijven in de statistieken. Een expliciete statuskeuze via dropdown, donutsegment of legenda toont uitsluitend de bijbehorende offerte-identiteiten binnen jaar/maand. Uitgeklapte groepen bevatten geen andere statussen of perioden. Reset herstelt de open tabel en alle statistieken. Bedrijfswissels resetten status en paginering. De donut behoudt de volledige periodeverdeling, zodat andere statussen selecteerbaar blijven, inclusief nul via de legenda. Segmenten werken met muis, Enter en spatie; de legenda gebruikt knoppen. De bestaande companyCode + sourceId-ontdubbeling, actieve revisies en toegangsselectie blijven leidend. Het aantal detailoffertes is geen aantal projectgroepen.

## Registratie tijdens Q-box-sync

Een nieuwe tabel `ProjectSourceStatusEvent` bewaart de eerste ontvangen bronstand (baseline) en latere statusovergangen per project en bronrecord-ID. Documentnamen worden niet als identiteit gebruikt. De bestaande, per bedrijf afgeschermde projecten-API levert deze gebeurtenissen mee. Project- en documentdetails tonen de geschiedenis.

De registratie gebeurt in dezelfde transactie en import-lock als de bestaande `importReaderProjects`-sync: zowel automatische Q-box-aanlevering als handmatige readerimport gebruiken deze route. Afgewezen, oudere en identieke snapshots maken geen dubbele historie. Database-uniqueness beschermt dezelfde project/record/observatie-combinatie.

Elke gebeurtenis bevat oude/nieuwe status-ID, code en omschrijving; bronrecord en nummer; `observedAt` van de geaccepteerde Q-box-bronstand; de vorige observatiedatum; en, indien bruikbaar, de oorspronkelijke `StatDat`. Bronwaarden zonder tijdzone blijven als brontekst bewaard. Ontbrekende, onveranderde, toekomstige, voor creatie of voor de vorige waarnemingsdag gelegen statusdatums worden niet gebruikt als exacte bronwijzigingsdatum.

Een eerste ontvangen record is geen bewezen nieuwe offerte of nieuwe overgang. Bij ingebruikname wordt de laatst opgeslagen echte bronstand als baseline bewaard. Een nieuw bronrecord-ID start een eigen baseline. Terugkerende records kunnen een lange observatieperiode hebben; de UI maakt die periode zichtbaar. Tussenliggende statuswissels die tussen twee snapshots plaatsvinden zijn niet reconstrueerbaar. De sync schrijft niet naar de Plenion-database en wijzigt geen Q-box-configuratie of readerselectie.

## SLA

De eerste geregistreerde overgang naar 03 behoudt zijn verzenddatum, ook wanneer de offerte later 05/06/07 wordt. Bruikbare Plenion-StatDat heeft voorrang. Zonder die datum wordt bij een daadwerkelijk waargenomen overgang de eerstvolgende syncwaarneming gebruikt: een bovengrens/benadering, gemarkeerd met **≈** en **syncwaarneming**, inclusief de waarnemingsperiode in de historie. Het gemiddelde vermeldt hoeveel meetwaarden op syncwaarnemingen berusten. Een baseline zonder verzenddatum bewijst geen verzendmoment en wordt niet alsnog als verzending geteld.

De SLA blijft in kalenderdagen vanaf Aangemaakt. Geen SLA-norm wordt verzonnen. Oudere volledig ontbrekende verzendhistorie wordt niet achteraf ingevuld. De oorspronkelijke aanmaakmaand blijft de statistiektrigger.

## Deploy en verificatie

Er is een additieve Prisma-migratie `20261201213000_project_source_status_history` nodig. De bestaande Docker Compose-service `migrate` voert `prisma migrate deploy` uit voordat API/web starten. De normale build/deployroute blijft van toepassing; de migratie mag niet worden overgeslagen. Er wordt geen productieomgeving door deze wijziging gedeployed.

Controleer na deployment en een succesvolle sync: de bekende offerte met deadline; een echte 01 → 02-overgang; vervolgens 02 → 03 → 05 met bewaarde verzenddatum; en een record met ontbrekende StatDat. Een statuswijziging wordt pas zichtbaar na een geaccepteerde volledige snapshot binnen de ingestelde readerselectie.

Gerichte commando's: `pnpm test:sales`, `pnpm test:source-status`, frontend/API-typecontrole, Prisma-validatie en frontend-productiebuild. De nieuwe bronstatus-tests worden expliciet in CI uitgevoerd. Een echte PostgreSQL-migratierun of productie-HFSQL-test is lokaal niet uitgevoerd; CI past de migratie toe op PostgreSQL.

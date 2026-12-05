# Cohvera Portal MCP

De portal biedt een MCP-server op **https://portal.cohvera.be/api/mcp**
(lokaal: `http://localhost:3000/api/mcp`). Externe AI-assistenten kunnen daarmee
dezelfde bedrijfsgegevens lezen en geselecteerde wijzigingen uitvoeren.

## Verbinden

1. Meld je met je eigen Microsoft-account aan bij de portal.
2. Open **AI-koppelingen** (`/settings/mcp`).
3. Maak een persoonlijke sleutel aan met een herkenbare naam, de bedoelde
   bedrijven en een geldigheid van 7, 30 of 90 dagen. Standaard is de sleutel
   alleen-lezen. Schrijftoegang is optioneel.
4. Bewaar de sleutel direct: de portal toont hem één keer.
5. Voeg in je MCP-client een **Streamable HTTP**-server toe met het bovenstaande
   adres en header `Authorization: Bearer <persoonlijke sleutel>`.

Dit werkt met clients die een Bearer-token of eigen HTTP-headers ondersteunen.
Een client die uitsluitend interactieve OAuth-aanmelding ondersteunt, kan deze
koppeling nog niet rechtstreeks gebruiken: OAuth-discovery en dynamische
clientregistratie worden niet aangeboden. Gebruik geen portalsessiecookies,
Warehouse-, Q-box-, Teamleader-sleutels of Entra-applicatietokens als MCP-sleutel.

De server is stateless: elke aanvraag wordt opnieuw geauthenticeerd. Er zijn
geen MCP-sessie-ID's of SSE-abonnementen. `GET` en `DELETE` geven 405; alleen
`POST` wordt ondersteund. De officiële TypeScript MCP SDK verzorgt initialisatie,
protocolonderhandeling, schema's en JSON-RPC-fouten.

## Beschikbare tools

| Tool | Functie | Bedrijfsrecht |
| --- | --- | --- |
| `list_companies` | Toegewezen actieve bedrijven | Persoonlijke sleutel |
| `search_projects`, `get_project`, `get_project_activity` | Projecten en recente bronwijzigingen | `projects.read` |
| `list_tasks` | Taken met status- en verantwoordelijke-filter | `tasks.read` |
| `list_quotations`, `get_sales_dashboard` | Plenion-offertes, waarde, deadline, status, SLA en maandcijfers | `projects.read` |
| `list_inspections` | Keuringsdossiers | `inspections.read` |
| `get_strategy` | Warco-roadmap | `strategy.read` |
| `list_processes` | Gedeelde bedrijfsprocessen | Minstens één actief toegewezen bedrijf |
| `list_notifications` | Bedrijfsnotificaties | `notifications.read` |
| `list_audit_events` | Bedrijfsaudit | `audit.read` |
| `list_tools` | Ingeschakelde plugins | `plugins.read` |
| `update_project` | Portalprojectvelden bijwerken | `projects.manage` |
| `create_task`, `update_task`, `delete_task` | Projecttaken beheren | `tasks.manage` |
| `create_inspection`, `update_inspection` | Keuringsdossiers beheren | `inspections.write` |
| `update_strategy_action` | Warco-roadmapactie bijwerken | `strategy.manage` |

Een sleutel met schrijftoegang krijgt de schrijftools te zien. De actuele
bedrijfsrol wordt voor elke actie alsnog gecontroleerd. De sleutel geeft geen
platformbeheerrechten; accountbeheer, integratiesleutels, plugininstallaties,
bronimports en Odoo-synchronisatie zijn niet via MCP beschikbaar. Projecten
worden uitsluitend uit gekoppelde bronnen geïmporteerd. De MCP-server maakt geen
nieuwe projecten aan en past geen Plenion-bronoffertes aan.

`search_projects` gebruikt een cursor (maximaal 100 resultaten). De overige
lijsttools met `offset`/`limit` leveren `items`, `total` en `nextOffset`. De
offerteberekeningen delen hun implementatie met Sales > Offertes in de portal;
ontbrekende prijzen of datums worden niet verzonnen. `priceCents` is in eurocent,
dashboardwaarden zijn in EUR. Andere salesdashboardtabs bevatten demodata en
worden niet als echte KPI's aangeboden. De lijsten gebruiken de laatst succesvol
geïmporteerde brongegevens; ze starten geen nieuwe bronimport.

## Wijzigingen: voorbeeld en eenmalige bevestiging

1. Roep een schrijftool aan met `confirmed: false` (de standaard).
2. Toon de teruggegeven tool, velden en het doelbedrijf aan de gebruiker.
3. Vraag expliciete goedkeuring voor die wijziging.
4. Herhaal precies dezelfde argumenten met `confirmed: true` en de ontvangen
   `confirmationId`.

De bevestiging is tien minuten geldig, aan de sleutel, tool en volledige
aanvraag gebonden en wordt atomair één keer verbruikt. Een gewijzigde aanvraag,
andere sleutel, verlopen bevestiging of herhaling wordt geweigerd. De server kan
geen menselijke goedkeuring vaststellen; de client moet die daadwerkelijk vragen.
Bij een mislukte schrijfaanvraag moet een nieuw voorbeeld worden gemaakt. Versies
voor strategie en keuringen blijven vereist. De voorbeeldstap toont de geplande
velden; de bestaande controllers voeren de volledige bedrijfsvalidatie uit bij
de uitvoering. Goedgekeurde wijzigingsaanvragen krijgen vóór uitvoering een
`mcp.change.requested` auditvermelding; die vermelding betekent geen gegarandeerd
succes. Bestaande module-auditregistratie blijft van toepassing.

## Toegang en beheer

Sleutels bevatten 256 willekeurige bits. Alleen een SHA-256-hash wordt opgeslagen.
Een sleutel is aan de gebruiker, tenant, bedrijven en einddatum gebonden. De
gebruiker kan uitsluitend zijn eigen sleutels bekijken en intrekken. Intrekken,
verlopen, een inactief account en ingetrokken bedrijfsrechten werken vanaf de
volgende aanvraag. Een sleutel neemt geen `Portal.Admin`-rechten over. Externe
MCP-aanvragen accepteren uitsluitend de MCP-sleutel, ook in ontwikkelmodus.

Bewaar sleutels als geheim in de MCP-client, gebruik HTTPS en maak voor iedere
assistent een aparte sleutel. Trek een verloren sleutel direct in via
AI-koppelingen. CORS/origincontrole laat alleen de portalwebsite toe; clients
buiten de browser mogen zonder Origin-header verbinden.

## Installatie en validatie

De gewone database-uitrol moet eerst migratie `20261205120000_mcp_tokens`
toepassen. Er zijn geen aanvullende omgevingsvariabelen nodig. De bestaande
Caddy- en Next.js-routering voor `/api/*` maakt `/api/mcp` bereikbaar.

```sh
pnpm install --no-frozen-lockfile
pnpm db:generate
pnpm --filter @cohvera/database exec prisma migrate deploy
pnpm typecheck
pnpm --filter @cohvera/api exec tsx --test src/mcp/*.test.ts
```

De tests controleren de echte MCP SDK-client, initialisatie en tools over
Streamable HTTP en in-memory transport, toegangscontrole, intrekken/verlopen,
argumentvalidatie en het wijzigingsproces. Databasetoegang is in deze tests
vervangen door testgegevens; ze testen geen productiegegevens of live Microsoft-
aanmelding. De bestaande salesregressietests controleren de gedeelde rekenregels.
CI draait daarnaast met `MCP_DATABASE_TESTS=1` de PostgreSQL-integratietest na
het toepassen van de migraties, inclusief gelijktijdige bevestigingsaanvragen.

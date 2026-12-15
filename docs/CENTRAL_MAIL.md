# Centrale Warehouse-mailservice

De Portal-backend en een afzonderlijke `mail-worker` gebruiken bestaande PostgreSQL-opslag en bestaande `ENTRA_*`-appconfiguratie. Er zijn geen gebruikerssessies, `/me`-endpoints of extra Microsoft-beheerrechten nodig. Er worden geen mails gemarkeerd als gelezen, verplaatst of verwijderd. Redis is niet nodig voor deze wachtrij: PostgreSQL bewaart opdrachten, versies, leases, status en checkpoints duurzaam.

## Configuratie en uitrollen

Voeg aan de bestaande **serveromgeving** toe; kopieer nooit secrets naar de frontend:

```dotenv
MAIL_ENABLED=true
MAIL_ADDRESS=warehouse@cohvera.be
MAIL_ALLOWED_MODULES=portal,inventory
MAIL_GRAPH_BASE_URL=https://graph.microsoft.com/v1.0
MAIL_GRAPH_SCOPE=https://graph.microsoft.com/.default
MAIL_POLL_INTERVAL_SECONDS=60
MAIL_MAX_RETRIES=5
```

`ENTRA_TENANT_ID`, `ENTRA_CLIENT_ID` en `ENTRA_CLIENT_SECRET` blijven de bestaande backendwaarden. De bestaande app moet de door Remko ingestelde, tot Warehouse beperkte Mail.Read- en Mail.Send-rechten gebruiken. Geen nieuw admin consent aanvragen. `MAIL_ENABLED` is standaard uit totdat de serverconfiguratie bewust geactiveerd wordt. Alleen de publieke Microsoft Graph-cloud wordt ondersteund; afwijkende basis-URL's/scopes worden geweigerd.

Maak eerst een bestaande PostgreSQL-back-up. Bouw vervolgens de API en worker, voer de normale Portal-migraties uit en herstart API/worker via de bestaande deploymentprocedure. De migratie `20261215120000_central_mail` voegt alleen nieuwe tabellen toe. De Compose-worker heeft `restart: unless-stopped`, wacht op de migraties en heeft geen publieke poort. Bij een volledige serverherstart start hij via Docker opnieuw. Controleer met `docker compose ps mail-worker` en `docker compose logs --tail=100 mail-worker`; de logs bevatten geen toegangstokens, secrets of mailinhoud.

Het bestaande algemene `migrate`-commando voert ook de bestaande seed uit; volg bij productie de eigen bestaande procedure voor migraties/seed. De nieuwe service vereist geen nieuwe seed of Microsoft-adminactie.

## Gebruik vanuit Portal/modules

De bestaande Portal-aanmelding en controles op de herkomst van muterende aanvragen blijven gelden. Portaalbeheerders hebben toegang. Andere actieve Portal-gebruikers krijgen alleen toegang met een expliciete bedrijfsrolpermissie:

- `mail.warehouse.read`: status, berichtinhoud en bijlagen lezen.
- `mail.warehouse.process`: verwerking bevestigen met de actuele inhoudshash.
- `mail.warehouse.send`: verzendopdrachten registreren en hun status bekijken.
- `mail.warehouse.manage`: een geblokkeerde synchronisatie opnieuw inplannen.

Deze permissies worden niet automatisch toegekend aan alle Portal-gebruikers. De module moet in `MAIL_ALLOWED_MODULES` staan; standaard `portal,inventory`. Er is geen generieke proxy naar andere mailboxen. Bestaande Warehouse-projectsleutels, MCP- en service-tokens krijgen door deze wijziging geen mailtoegang. Een toekomstige machinekoppeling moet expliciet in het bestaande autorisatiemodel worden toegevoegd. De huidige rechtstreekse Inventory-import is nog niet automatisch omgeschakeld naar deze service.

API (achter de bestaande Portal-API/proxy):

| Aanvraag | Functie |
| --- | --- |
| `GET /mail/status` | Instellingen aanwezig, actief/uit, syncstatus en aantallen per verzendstatus; geen secrets/cursors |
| `GET /mail/messages?status=NEW&offset=0` | 50 lokaal gesynchroniseerde berichten; status leeg, NEW of PROCESSED |
| `GET /mail/messages/{id}` | Metadata, HTML/afgeleide leesbare tekst en lijst bijlagen |
| `GET /mail/attachments/{id}` | Bijlage downloaden als bestand, nooit inline uitvoeren |
| `POST /mail/messages/{id}/processed` | `{ "module":"inventory", "contentHash":"actuele hash" }`; weigert verouderde inhoud |
| `POST /mail/outbox` | Verzendopdracht met expliciete module, vaste idempotentiesleutel en mailinhoud |
| `GET /mail/outbox/{id}` | Aanvaard/onbekend/mislukt, aantal pogingen en bewijs in Verzonden items |
| `POST /mail/sync/retry` | Opnieuw inplannen na herstel van configuratie/toegang; wist geen synccheckpoint |

Ontvangen HTML blijft onbetrouwbare inhoud. Modules moeten die sanitizen voordat ze HTML weergeven; de API voert niets uit. Bijlagen hebben stabiele interne identifiers en inhoudshashes. Ondersteuning van ontvangen bestandsbijlagen inclusief PDF; item-/referentiebijlagen blijven als niet-ondersteunde metadata zichtbaar. Per bericht maximaal 100 bijlagen en circa 30 MB gedecodeerde inhoud. Verzendbijlagen zijn in totaal maximaal 2,5 MB; grotere mails vereisen later een aparte uploadoplossing. Voor een persistente fout blijft het checkpoint staan en verschijnt na het ingestelde aantal pogingen status FAILED. Herstel de oorzaak en plan opnieuw in.

Verzendvoorbeeld **alleen ter illustratie; dit verstuurt nog niets**:

```json
{
  "module": "portal",
  "idempotencyKey": "warehouse-test-20261215-01",
  "mail": {
    "subject": "Test Cohvera Warehouse",
    "contentType": "HTML",
    "body": "<p>Test vanuit Cohvera Portal</p>",
    "to": ["remko@cohvera.be"],
    "cc": [],
    "bcc": [],
    "attachments": []
  }
}
```

Bijlagen: `{ "name":"bon.pdf", "contentType":"application/pdf", "contentBytes":"BASE64" }`. Plain text gebruikt `contentType: "Text"`. De afzender kan niet in de payload worden overschreven. Dezelfde idempotentiesleutel met identieke inhoud/actor/module retourneert dezelfde opdracht; afwijkende inhoud geeft 409. Een HTTP-succes bij het registreren is geen verzending: lees daarna de opdrachtstatus.

## Betrouwbaarheid en statussen

- Inbox-sync gebruikt Graph Delta Queries. De volledige nextLink wordt na elke verwerkte pagina opgeslagen; de deltaLink vervangt hem na de laatste pagina. Een afgebroken pagina kan opnieuw worden verwerkt zonder dubbele rijen. Een verlopen deltaLink (410) start een nieuwe volledige scan met dezelfde deduplicatie.
- Berichten en bijlagen worden samen in één transactie opgeslagen. Verwerkingsstatus blijft behouden bij ongewijzigde inhoud; gewijzigde inhoud wordt opnieuw NEW. Verwijderingen uit de Inbox worden lokaal als `removed` opgeslagen, niet verwijderd uit andere systemen.
- Tijdelijke syncfouten en 429 volgen oplopende wachttijd en Retry-After. Een mislukte synchronisatie wordt na `MAIL_MAX_RETRIES` onderbroken voor beheercontrole.
- Een verzendopdracht wordt atomair geclaimd met een databaselease. Meerdere workers claimen dezelfde opdracht niet tegelijk. Wachtrijopdrachten blijven na een herstart bestaan.
- `QUEUED`/`RETRY`: nog te proberen. Alleen expliciet geweigerde 429-verzoeken en tijdelijke tokenproblemen worden automatisch opnieuw geprobeerd, tot het ingestelde maximum.
- `SENDING`: opdracht is geclaimd en kan onderweg zijn. Een crash/afgelopen lease wordt `UNKNOWN`, nooit stilzwijgend opnieuw ingepland.
- `ACCEPTED`: Graph retourneerde 202. Dit bevestigt aanvaarding, niet definitieve aflevering.
- `UNKNOWN`: time-out/verbindingsverlies/5xx tijdens verzenden; Microsoft kan de mail al aanvaard hebben. Geen automatische herverzending of herstelknop. Controleer eerst Verzonden items en eventueel Exchange-trace.
- `FAILED`: expliciet geweigerd of maximum van veilige herpogingen bereikt. De foutcode bevat geen providerinhoud of credentials.
- De service zoekt met een eigen `x-cohvera-job-id` naar een kopie in Verzonden items. `sent_copy_id` is bewijs van die kopie, niet van aflevering aan de ontvanger. Per ronde worden maximaal de laatste 500 verzonden berichten gecontroleerd, met maximaal 100 wachtende controles; een niet-gevonden kopie blijft onbekend en veroorzaakt geen herverzending. Wachtende bewijscontroles worden iedere 15 minuten opnieuw ingepland. Definitieve aflevering en eventuele bounces blijven een afzonderlijke operationele controle.

De worker verwerkt maximaal 10 Inbox-pagina's per ronde zodat de eerste grote import de verzendwachtrij niet onbeperkt blokkeert. Tokens worden in het geheugen gecachet en minimaal twee minuten voor verval opnieuw gevraagd. Bij 401 wordt eenmalig opnieuw aangemeld; mailinhoud, credentials en cursorlinks komen niet in logs.

## Verificatie

Geautomatiseerd: TypeScript, Prisma-schemavalidatie, tokenvernieuwing, mailbox-/module-/gebruikersautorisatie, HTTP 202/429/time-outbeleid, HTML/tekst/CC/BCC/bijlagen, SQL-migratie, PDF-opslag, idempotentie, verlopen verzendlease, herstart met bestaand checkpoint, delta-replay en Verzonden-items-bewijs. De optionele opslagtest gebruikt een geïsoleerde PostgreSQL/WASM-engine, geen productiegegevens:

```sh
cd apps/api
node --import tsx --test src/mail/mail.test.ts
# Extra: zet MAIL_TEST_PGLITE_MODULE op een geïnstalleerde @electric-sql/pglite module
# om de optionele PostgreSQL-opslagtest mee te draaien.
```

Na uitrollen nog **live controleren** met bestaande servercredentials:

1. Status lezen en workerlogs controleren zonder aangemelde browser.
2. Testmail met PDF naar Warehouse laten sturen; Inbox, tekst en bijlage controleren.
3. Worker/server herstarten en verifiëren dat bericht/bijlage eenmaal aanwezig blijven.
4. Eén expliciet goedgekeurde testverzending registreren; 202 en kopie in Verzonden items controleren. Definitieve ontvangst afzonderlijk bevestigen.
5. Controleren dat een niet-toegestane Portal-gebruiker en andere mailbox geweigerd worden.
6. Tijdelijk netwerkverlies simuleren in een testomgeving: sync hervat, onduidelijke verzending wordt UNKNOWN en wordt niet dubbel verstuurd.

Er zijn vanuit de ontwikkeling geen live mails verzonden en geen rechten gewijzigd.

Bronnen: [app-only authenticatie](https://learn.microsoft.com/en-us/graph/auth-v2-service), [message delta](https://learn.microsoft.com/en-us/graph/api/message-delta?view=graph-rest-1.0), [sendMail/202](https://learn.microsoft.com/en-us/graph/api/user-sendmail?view=graph-rest-1.0).

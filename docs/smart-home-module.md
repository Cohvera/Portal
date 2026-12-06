# Smart Home-module

De module **Smart Home · Fase 2 & 5** staat in Tools & Solutions op /tools/smart-home.
De beheerder kiest firma’s via de bestaande knop **Bedrijven · Wijzigen**.
De migratie activeert QHOME als beginselectie, zonder latere bedrijfskeuzes te overschrijven.

## Gebruik

1. Kies een bedrijf in de portal.
2. Open de Smart Home-tool en zoek een bestaand portalproject.
3. Start of open het dossier. De vaste Cohvera-projectreferentie blijft bovenaan zichtbaar.
4. **Bewaar project** bewaart fase 2, fase 5, foto's, rapportselecties en de configuratie-PDF samen in PostgreSQL.
5. Een bestaand JSON-project kan via **Reservekopie inlezen** worden overgenomen. Controleer het doelproject en klik daarna Bewaar project.
6. **Reservekopie downloaden** maakt een lokale JSON-kopie, zonder de centrale versie bij te werken.
7. PDF-rapporten en de annex worden zoals voordien lokaal gegenereerd.

Projecten komen uit de bestaande portalbronnen. Deze module maakt geen nieuwe portalprojecten aan en schrijft niet terug naar Odoo, Teamleader of Plenion. De opgehaalde projectnaam, klant, referentie en adres dienen als startwaarden voor een nieuw dossier. Dossierinhoud mag daarna eigen documenttekst bevatten; de centrale koppeling gebruikt altijd het onveranderlijke project-ID plus de firma uit de API-route.

## Rechten en opslag

- Bestaande Cohvera-sessie, projects.read voor raadplegen en projects.manage voor centraal opslaan.
- Bedrijfslidmaatschap en tooltoewijzing worden bij iedere API-aanvraag gecontroleerd, ook bij rechtstreeks openen van een URL.
- Een leesgebruiker kan het dossier bekijken/exporteren en lokaal bewerken, maar kan niet centraal opslaan.
- Eén SmartHomeDossier per portalproject. De versiecontrole weigert oude of gelijktijdige writes met HTTP 409.
- Bij conflict of verlopen sessie blijft de lokale inhoud staan; download een reservekopie vóór opnieuw openen.
- Auditlog bevat actor, project en versie; geen foto's, teksten of configuratieinhoud.
- Maximaal 40 MB projectinhoud; de API-bodylimiet is 42 MB voor de omhulling.
- Een historisch dossier blijft via zijn project-ID toegankelijk zolang bedrijfstoegang en tooltoewijzing gelden. De projectkiezer volgt dezelfde actuele bronselectie als de portal.
- De bestaande losse Sites-app blijft onafhankelijk. Er is geen automatische synchronisatie met eerder gedownloade bestanden.

## Uitrol

Merge de wijziging en voer de normale portaldeployment uit (sh scripts/deploy.sh).
De nieuwe migratie 20261206210000_smart_home_dossiers moet vóór de nieuwe API worden toegepast; de bestaande Compose-migratieservice doet dit. Bouw API én web opnieuw.

Controleer na uitrol:
- QHOME ziet de nieuwe tool; andere firma’s pas na toewijzing door een portalbeheerder.
- Een bestaand project kan gekozen worden; bewaren en heropenen herstelt beide fasen.
- De tweede gelijktijdige bewerking kan de eerste niet stil overschrijven.
- JSON-reservekopie, PDF-export en configuratieannex werken.

Rollback: rol API/web terug. Laat de nieuwe tabel staan zodat opgeslagen dossiers behouden blijven. Verwijder geen projectdata.

## Onderhoud en validatie

De volledige bestaande werkruimte is opgenomen onder apps/web/public/smart-home/.
Deze bundel is afkomstig van versie 22 van de zelfstandige Q-HOME-app
(commit 369e35ddd79f1ef768566e4c49c40148578de445), met een Cohvera-opslagadapter
in portal-project.js en aanpassingen in app.js/index.html.
De bronbibliotheek, exporttemplates, afbeeldingen en licentiebestanden zijn mee opgenomen.
Werk toekomstige uitbreidingen hier bij; er wordt geen externe website ingeladen.

Gerichte tests:

    SMART_HOME_INTEGRATION_TEST=1 pnpm --filter @cohvera/api exec tsx --test src/smart-home.test.ts

Gebruik uitsluitend een geïsoleerde, gemigreerde developmentdatabase met seeddata.
De test verwijdert alleen zijn eigen synthetische projecten/auditregels.

# Projecttiming en executive boardrapport

Het offertescherm toont per projectgroep de leeftijd en de countdown, zonder openklappen. Projecttiming omvat alle actuele offertes en deeloffertes van de geselecteerde projectgroep. De aantallen en bedragen blijven de gekozen jaar-, maand- en statusfilter volgen.

## Leeftijd en deadline

- Zolang een projectgroep minstens één offerte met fase In opmaak (01) of Voltooid door calculator (02) bevat, wordt N dagen open getoond.
- De Plenion-projectaanmaakdatum is de eerste keuze. Zonder bruikbare projectdatum wordt de oudste open offerte gebruikt, expliciet gelabeld. Portal-importdatums worden niet gebruikt.
- Zonder open offerte heet de leeftijd N dagen sinds aanmaak. Een ontbrekende of toekomstige datum levert geen fictieve nul of negatieve leeftijd op.
- Een geldige projectdeadline heeft voorrang voor de projectcountdown. Anders geldt de vroegste open deeloffertedeadline. Per deelofferte blijft haar eigen deadline zichtbaar.
- De klok gebruikt kalenderdagen in Europe/Brussels; verstuurde of gewonnen projectgroepen blijven niet als actief te laat doorlopen.

## Executive PDF exporteren

De knop bovenaan maakt een lokale PDF-download. Er wordt geen document naar de board gestuurd en er wordt geen bestand op de server opgeslagen. De bestaande, per bedrijf toegestane useProjects-selectie is de enige gegevensbron. De geselecteerde bedrijfscontext, jaar, maand en status worden vastgelegd op het moment van klikken; het ophalen van rapportlettertypen verandert die selectie niet.

Het rapport bevat een executive samenvatting met werkelijke aantallen, bedragen en datadekking, deadline-opvolging, SLA en grafieken. De volledige projectbijlage bevat alle geselecteerde projectgroepen, ook buiten de zichtbare schermpagina, met bedrijf, verantwoordelijke, leeftijd/bron, deadline, countdown, documentaantallen en waarde. De prioriteitssortering toont eerst open projecten met verstreken/nabije of ontbrekende deadlines; gesloten commerciële groepen volgen daarna.

De leeswijzer vermeldt bronstanden, rapportmoment, rekenregels en beperkingen. Ontbrekende bedragen zijn geen nul. Conversie wordt niet afgeleid uit de beperkte statusselectie. Sync-gebaseerde SLA-metingen blijven als benadering herkenbaar. Projectrisico's kunnen onderdelen buiten de geselecteerde maand/status bevatten: de projecttiming gaat over het volledige project, en dat staat expliciet in scherm en rapport.

De PDF gebruikt de al beschikbare jsPDF-/autoTable-packages en lokale LiberationSans-lettertypen. Er zijn geen nieuwe dependencies, API-routes, databasevelden of migraties. De PDF-module wordt pas bij export geladen. Tijdens export is de knop geblokkeerd; bij fouten volgt een melding en kan opnieuw worden geprobeerd. Laden of een mislukte projectopvraag geeft geen export van gedeeltelijke cijfers.

## Verificatie

`pnpm test:sales` omvat nu ook de boardrapport-tests. Deze controleren datumbronnen, toekomstige/ontbrekende datums, jaar/maand/statusselecties, volledige projectbijlagen voorbij schermpaginering, gemengde bedrijven, bedragen, lege selecties en de aanmaak van een geldig PDF-bestand met ingesloten lettertypen. De export is daarnaast gerenderd en visueel nagekeken op meerdere pagina's, lange projectnamen, paginering, ontbrekende waarden en accenten/eurotekens.

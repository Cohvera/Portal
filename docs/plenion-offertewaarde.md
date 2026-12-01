# Prijs calculatie project in het offerteoverzicht

Bron: `PROJ.CalcPrijs`, onder Extra exportgegevens → Offertes → Prijs calculatie project. De bestaande export en import bewaren dit als `extra_fields.CalcPrijs` en `sourceDocuments[].extraFields.CalcPrijs`.

Het Sales-offerteoverzicht toont het bedrag per offerte, de som per projectgroep binnen de selectie, de totale offertewaarde en de gemiddelde offertewaarde exclusief btw. Jaar, maand, status en bedrijfsrechten gelden voor alle berekeningen. Alleen actuele offertedocumenten binnen de bestaande Sales-statusselectie tellen mee. Projectmapbedragen, afgesloten versies en dubbele bron-ID’s binnen hetzelfde bedrijf tellen niet mee.

Ontbrekende of ongeldige bedragen blijven ‘Niet beschikbaar’. Nul is een geldig bedrag. De som en het gemiddelde gebruiken uitsluitend geldige bedragen; beide kaarten tonen hoeveel van de geselecteerde offertes een bedrag hebben. Zonder geldige bedragen zijn totaal en gemiddelde onbekend. Bedragen worden in gehele centen verwerkt; het gemiddelde wordt op centen afgerond. ODBC-brontekst zonder duizendtalscheiding mag een punt of komma als decimaalteken gebruiken, met maximaal twee significante decimalen en eventuele extra nullen.

## Ingebruikname

1. Werk de Q-box-reader bij naar versie 3.12: vernieuw de readerbestanden, bouw de image opnieuw en vervang ook het losse `sync.py`. Bestaande verbindings- en bedrijfsconfiguratie behouden.
2. Publiceer deze Portal-wijziging.
3. Vink voor elk gewenst bedrijf ‘Prijs calculatie project’ aan en sla de exportinstellingen op.
4. Voer een volledige sync uit. Vergelijk bijvoorbeeld offerte 1806860 met € 82.208,30 in de aangeleverde Plenion-weergave en controleer de ontvangen versie.

De eerdere analyse in de Central Data-documentatie valideerde `PROJ.CalcPrijs` als revisietotaal exclusief btw met 19/20 overeenkomsten. Deze wijziging neemt de bronwaarde over; zij herberekent of corrigeert die niet.

# Uitvoering rastervragen

`queryInto` berekent de vier celgrenzen direct. De bestaande lijst en deduplicatie blijven behouden. De gerichte test vergelijkt lege, negatieve en meercellige gebieden met `query`.

De eerste test verwachtte ten onrechte een lijst als retourwaarde. De test is gecorrigeerd naar het bestaande contract, dat het aantal gevonden items teruggeeft. Zie de daaropvolgende gerichte testuitslag. Er is geen tijdmeting uitgevoerd.

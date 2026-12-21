# Uitvoering tellerpoort en huisdiercache

De inhoudspoort bewaakt nu ook de som van de gemiddelde framebudgetten. De huisdiercache leest opslag na opslaan of een wijziging uit een ander venster opnieuw.

`node --check` op de gewijzigde JavaScript-bestanden slaagde. De gerichte tests `content_budget_test`, `frame_budget_test`, `perf_kleine_lussen_test`, `pets_test` en `hitchlog_test` slaagden.

De werkitemrun omvat deze wijzigingen. De overige punten van blok B blijven op hun issues staan. Er is geen Electron-, beeld- of tijdmeting uitgevoerd. Het dekkingspercentage is niet gemeten. De nulwaarden in het automatisch gemaakte runoverzicht zijn standaardwaarden.

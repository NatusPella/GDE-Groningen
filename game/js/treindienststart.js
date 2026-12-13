// Een treindienst starten op een station (#985, eigenaarsfeedback 20-11): bij de kaartautomaat kiest de speler een
// dienst (verzonnen vervoerder Noorderspoor, een richting, de haltes op de kaart) en stapt in een trein die op het
// perron klaarstaat. Het is de bestaande machinistdienst (machinist.js, machinistrules.js, traindrive.js): dezelfde
// regels, hetzelfde loon, dezelfde medailles. De regels van wat er klaarstaat staan in ovmissie.js (puur, met test);
// dit bestand is de lijm. Meldt zich in main.js als kind (de regelkaart tikt per beeld).
//
// Samen spelen (#1584): de trein is wereldtoestand voor iedereen gelijk; elke speler kan de dienst starten en is dan de
// machinist met een eigen dienststaat, cabine en loon. De host start hem hier; een gast vraagt het de host (bericht
// { k: 'trein', a: 'dienst' }), die in treinrijders.js de trein neerzet en zijn dienst bijhoudt. Anderen rijden mee als
// conducteur of passagier via treincoop.js (#492). De beloning volgt dienstBeloning (machinist.js), per speler.

import { parkTrain, placeTrain, clearTrackFor } from './railway.js';
import { board, quitTrainDrive } from './traindrive.js';
import { startDienst, serviceRunning, endService } from './machinist.js';
import { zetDienstStarter, stationOptiesBij } from './stationtravel.js';
import { zetRijderHaken } from './treinrijders.js';
import { updateTrainDriving, rijderGebruik, neemCabStaat, zetCabStaat } from './traindrive.js';
import { neemDienstStaat, zetDienstStaat, getService } from './machinist.js';
import { newCab } from './treincabine.js';
import { gastTreinDienst } from './coopnet.js';
import { startKaart, toonRegelkaart } from './regelkaart.js';
import { treinPlek, stationKaart } from './ovmissie.js';

let kaart = null;
const FREE_S = 300; // s: zo lang houdt de dienstregeling afstand van het stuk waar jij begint

// De trein van de lijn van deze dienst staat klaar op het perron en jij zit erin. False als de trein niet klaarstaat;
// een tekst als je wel instapte maar er geen dienst kwam (dan stap je weer uit en zegt de tekst waarom, #1481: eerst
// stond je in de cabine met de melding dat de trein niet klaarstond).
zetRijderHaken({
  stationOptiesBij, stapInTrein: board, updateTrainDriving, rijderGebruik, neemCabStaat, zetCabStaat, neemDienstStaat, zetDienstStaat,
  startDienst, serviceRunning, endService, getService, quitTrainDrive, parkTrain, placeTrain, clearTrackFor, newCab, treinPlek,
});

function startTreindienst(w, station, optie) {
  if (w.coopRole === 'client') { // een gast vraagt de host, die de trein neerzet (treinrijders.js); de uitslag komt als melding terug
    return gastTreinDienst(w, optie.key) ? 'Je vraagt de dienst aan' : 'Geen verbinding met de sessie';
  }
  const t = optie && optie.trein;
  if (!t || w.trainDriving || t.state === 'player' || t.state === 'mission') {
    w.addMessage('De trein staat nu niet klaar. Probeer het over een minuut.', 3);
    return false;
  }
  // een dienst die nog openstond terwijl je niet meer rijdt (uitgestapt, geladen): die is voorbij, anders weigert startDienst
  if (serviceRunning()) endService(w);
  const pl = treinPlek(optie);
  Object.assign(t, { c: pl.c, dir: pl.cab, target: optie.idx, v: 0, pv: 0 });
  parkTrain(t); // 'parked': een klaargezette trein, geen kaping en dus geen sterren
  placeTrain(t);
  clearTrackFor(t, optie.s - 200, optie.s + 200, w, FREE_S);
  board(w, { t, cab: pl.cab });
  if (startDienst(w, t, null) === false) {
    // geen dienst (geen halte meer voor je kant): niet in een cabine zonder dienst laten staan
    quitTrainDrive(w, true);
    return 'Geen dienst vanaf dit perron: kies de andere richting';
  }
  try { kaart = startKaart({ kaart: stationKaart(optie) }, 'trein:' + optie.key); } catch (e) { kaart = null; }
  return true;
}

zetDienstStarter(startTreindienst);

function tik(dt, w) {
  if (!kaart) return;
  if (!w.trainDriving) { kaart = null; return; }
  toonRegelkaart(w, kaart, dt);
}

export const treinDienstKind = { id: 'treindienststart', tickPhase: 'late', tick: tik };


// Dedicated server (#1460): de log. Constitution 4 en 10: geen IP-adressen, geen persoonsnamen en geen koppelcode in het logbestand.
// Elke regel gaat door `schoon`, ook als de aanroeper zelf al voorzichtig was: wat op een adres, een koppelcode of een
// poortadres lijkt, wordt vervangen. Spelers zijn alleen `speler-<plek>`; de server logt aantallen, nooit namen.
import fs from 'node:fs';

const IPV4 = /\b\d{1,3}(?:\.\d{1,3}){3}(?::\d{1,5})?\b/g;
const IPV6 = /(?:[0-9a-fA-F]{0,4}:){1,7}:(?:[0-9a-fA-F]{1,4}(?::[0-9a-fA-F]{1,4}){0,6})?|\b(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}\b/g; // alleen echte IPv6-vormen (met :: of acht groepen): een tijd als 00:12:30 blijft staan
const KOPPELCODE = /GDE2-[^\s]+/g;

export function schoon(tekst) {
  return String(tekst == null ? '' : tekst).replace(KOPPELCODE, '[koppelcode]').replace(IPV4, '[adres]').replace(IPV6, '[adres]');
}

const RANG = { stil: 0, fout: 1, info: 2, debug: 3 };

const MAX_WACHTRIJ = 1000;

// uit(regel) schrijft naar de console; bestand (optioneel) krijgt dezelfde schone regels. De klok is los gezet voor de test.
export function maakLog({ niveau = 'info', bestand = '', uit = (r) => console.log(r), klok = () => new Date(), maxRij = MAX_WACHTRIJ } = {}) {
  const rang = RANG[niveau] ?? RANG.info;
  const limiet = Math.max(1, Number(maxRij) || MAX_WACHTRIJ);
  let pad = bestand || '';
  const wachtrij = [];
  let gepland = null;
  let bezig = false;
  let gesloten = false;
  const plan = () => {
    if (gesloten || gepland || bezig || !pad || !wachtrij.length) return;
    gepland = setImmediate(spoel);
    if (gepland.unref) gepland.unref();
  };
  const spoel = () => {
    gepland = null;
    if (gesloten || bezig || !pad || !wachtrij.length) return;
    bezig = true;
    const blok = wachtrij.splice(0, wachtrij.length).join('');
    fs.promises.appendFile(pad, blok)
      .catch(() => { /* een volle schijf mag de server niet stoppen */ })
      .finally(() => {
        bezig = false;
        if (!gesloten && wachtrij.length) plan();
      });
  };
  const schrijf = (soort, tekst) => {
    if ((RANG[soort] ?? 9) > rang) return;
    const regel = `${klok().toISOString()} ${soort.padEnd(5)} ${schoon(tekst)}`;
    uit(regel);
    if (pad && !gesloten) {
      if (wachtrij.length >= limiet) wachtrij.shift();
      wachtrij.push(regel + '\n');
      plan();
    }
  };
  return {
    fout: (t) => schrijf('fout', t), info: (t) => schrijf('info', t), debug: (t) => schrijf('debug', t),
    sluit: () => {
      if (gesloten) return;
      gesloten = true;
      if (gepland) { clearImmediate(gepland); gepland = null; }
      if (pad && wachtrij.length) {
        const blok = wachtrij.splice(0, wachtrij.length).join('');
        try { fs.appendFileSync(pad, blok); } catch (e) { /* een volle schijf mag de server niet stoppen */ }
      }
      pad = '';
    },
  };
}

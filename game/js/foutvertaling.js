// Vertaaltabel voor bekende fouten (#1617, B061/B070): een foutmelding zegt wat er misging en wat de speler kan doen, in het Nederlands, zonder
// technisch Engels. Puur: geen DOM (scripts/foutvertaling_test.mjs). loaderror.js (laadscherm) en fouttoast.js (de kaart in het spel) gebruiken
// hem; de technische tekst blijft in het foutrapport. Elke regel: { id, patroon, oorzaak, stap }. De eerste die past wint, dus de
// specifieke regels staan bovenaan.
export const FOUT_REGELS = [
  { id: 'webgl', patroon: /webgl|gl context|context lost|getcontext/i, oorzaak: 'Je scherm of browser kan het 3D-beeld niet maken of kwijtgeraakt.', stap: 'Zet hardwareversnelling aan, werk je videodriver bij of probeer een andere browser, en laad het spel opnieuw.' },
  { id: 'opslag-vol', patroon: /quotaexceeded|quota.*exceeded|storage.*full|ENOSPC|no space left/i, oorzaak: 'De schijf of de opslag van de browser zit vol.', stap: 'Maak ruimte vrij en probeer het opnieuw; je laatste bewaarstand blijft staan.' },
  { id: 'opslag-geblokkeerd', patroon: /securityerror.*storage|localstorage.*(denied|disabled|not available)|access is denied for this document|storage.*(blocked|disabled)/i, oorzaak: 'De browser staat geen opslag toe voor dit spel (privévenster of geblokkeerde cookies).', stap: 'Sta opslag toe voor deze site of open het spel in een gewoon venster, anders raak je je voortgang kwijt.' },
  { id: 'geheugen', patroon: /out of memory|allocation failed|array buffer allocation|invalid array length|ENOMEM/i, oorzaak: 'Er is te weinig geheugen vrij.', stap: 'Sluit andere programma\'s of tabbladen, kies bij Instellingen een lagere kwaliteit en start het spel opnieuw.' },
  { id: 'wereld-bestand', patroon: /ENOENT|\b404\b|not found.*(\.gdt|tile|world)|\.gdt|tegel.*(ontbreekt|niet gevonden)/i, oorzaak: 'Een bestand van de wereld ontbreekt of is beschadigd.', stap: 'Installeer het spel opnieuw; je bewaarstanden blijven bewaard.' },
  { id: 'netwerk', patroon: /failed to fetch|networkerror|network request failed|load failed|ERR_INTERNET|ERR_NETWORK|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|fetch.*failed/i, oorzaak: 'De verbinding met het internet viel weg of is niet bereikbaar.', stap: 'Controleer je verbinding en probeer het nog eens; het spel zelf werkt ook zonder internet.' },
  { id: 'samenspelen', patroon: /[i]ce (failed|connection)|webrtc|rtcpeerconnection|datachannel|signal(l)?ing|broker.*(unreachable|failed)/i, oorzaak: 'De verbinding met de andere spelers kwam niet tot stand.', stap: 'Probeer het opnieuw, laat iemand een nieuwe kamer maken of speel zonder Samen spelen verder; sommige netwerken (school, werk) blokkeren dit.' },
  { id: 'geluid', patroon: /audiocontext|the (audio|play) (request|method)|notallowederror|autoplay|decodeaudiodata|unable to decode audio/i, oorzaak: 'De browser start het geluid pas na een klik, of een geluidsbestand liet zich niet lezen.', stap: 'Klik of druk een toets in het spel; blijft het stil, kijk dan bij Instellingen of het geluid aanstaat.' },
  { id: 'bewaarstand', patroon: /unexpected token.*json|json\.parse|is not valid json|save.*(corrupt|damaged|kapot)|bewaarstand.*(kapot|beschadigd)/i, oorzaak: 'Een bewaarstand of instellingenbestand is beschadigd.', stap: 'Kies een andere bewaarstand; de reservekopie in Bewaren en laden kan helpen.' },
  { id: 'gamepad', patroon: /gamepad|getgamepads|hid device|navigator\.hid/i, oorzaak: 'De controller reageert niet zoals verwacht.', stap: 'Trek de controller los, sluit hem opnieuw aan en druk een knop in.' },
];

// De vertaling van een fout (Error, string of iets anders): { id, oorzaak, stap } of null als de fout onbekend is
export function vertaalFout(err) {
  const tekst = String((err && (err.name ? err.name + ': ' : '') + (err.message || '')) || err || '');
  if (!tekst.trim()) return null;
  for (const r of FOUT_REGELS) if (r.patroon.test(tekst)) return { id: r.id, oorzaak: r.oorzaak, stap: r.stap };
  return null;
}

// De zin voor de speler: oorzaak en vervolgstap, of null voor een onbekende fout (dan blijft de standaardtekst)
export function foutZin(err) {
  const v = vertaalFout(err);
  return v ? `${v.oorzaak} ${v.stap}` : null;
}

// De bekende modelplaatsen (scripts/lib/gebouwregister_bekende_modellen.json) als bronnen voor het gebouwregister (game/js/gebouwregister.js,
// ADR 0090). Alleen voor de test en het rapport: het spel zelf registreert zijn bronnen in de code die het model bouwt (zie het
// migratieplan in docs/GEBOUWREGISTER-INVENTARIS.md). De snapshot kent per model alleen een naam en een punt, geen sleutel.
import fs from 'node:fs';

// snapshot-bron -> { soort, prio, tag }: de nieuwe hero-branches zijn hero; wat met de hand is geplaatst of in landmarks3d.js staat is ook
// 'hero' maar met een lagere prio (het oude model wordt reserve onder de nieuwe, ADR 0090 punt 3); de kits zijn kit; thuis3d.js is gameplay.
export const SNAPSHOT_SOORT = {
  stad3: { soort: 'hero', prio: 0 }, erfgoed: { soort: 'hero', prio: 0 }, prov: { soort: 'hero', prio: 0 }, h17: { soort: 'hero', prio: 0 }, steden: { soort: 'hero', prio: 0 },
  landmarkkits: { soort: 'kit', prio: 0 },
  'stad.json': { soort: 'hero', prio: -10, tag: 'handmatig' },
  'landmarks3d.js': { soort: 'hero', prio: -10, tag: 'handmatig' },
  'thuis3d.js (b.model, home.js)': { soort: 'gameplay', prio: 0, tag: 'thuis3d' },
  'thuis3d.js (b.model)': { soort: 'gameplay', prio: 0, tag: 'thuis3d' },
};
export const snapshotItems = (pad = new URL('./gebouwregister_bekende_modellen.json', import.meta.url)) => JSON.parse(fs.readFileSync(pad, 'utf8')).items;

// Een stabiele id per item: bron, naam en plek (twee modellen van dezelfde naam op een andere plek zijn andere items).
const kort = (t) => { let h = 2166136261; for (const c of String(t)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36).slice(0, 4); };
export const itemId = (it) => `${it.src}:${veiligeNaam(it.name, it.x, it.y) || '-'}~${kort(it.name)}@${Math.round(it.x)},${Math.round(it.y)}`;

// Registreert de hele snapshot. oplos(item) mag een sleutel ({ sleutel }) of een plek ({ plek }) teruggeven; standaard een plek van 15 m
// (een punt: voor dubbel({ puntNabij: true })).
export function registreerSnapshot(register, items = snapshotItems(), oplos = (it) => ({ plek: { x: it.x, y: it.y, r: 15 } })) {
  let n = 0;
  for (const it of items) {
    const s = SNAPSHOT_SOORT[it.src];
    if (!s) throw new Error(`onbekende snapshotbron: ${it.src}`);
    const herkenning = oplos(it);
    if (!herkenning) continue;
    register.registreer({ soort: s.soort, id: itemId(it), prio: s.prio, builder: `${it.src}:${veiligeNaam(it.name, it.x, it.y)}`, tags: s.tag ? [s.tag] : [], ...herkenning });
    n++;
  }
  return n;
}

// Constitution 2: geen echte merken, bedrijven of organisaties in wat wij schrijven. Een naam uit de kaartdata die er op lijkt (een
// telecombedrijf, een energiebedrijf, een kerkgenootschap of centrum met eigen naam, een familienaam op een molen of villa) gaat als een
// neutrale sleutel `plek_<x>_<y>` in de snapshot en het rapport; het gebouw blijft vindbaar op zijn OSM- of BAG-sleutel.
const MERK = /KPN|Gasunie|Energy Academy|Jehovah|Vipassana|Rigpa|Diamantweg|\bCEC\b|Destiny|Magnalia|Pinkster|Apostolisch|Heiligen der Laatste|Eyüp|Al-Rahma|Christian Church|Rozema|Excalibur|Filadelfia|Edens|Dijkstra|Udema|Heymans|Sonnevanck|Hilghestede|Alberda|Hardenberg|Stoomgemaal|\bAldi\b|Lidl|Jumbo|Albert Heijn|\bIkea\b|\bHema\b|Kruidvat|\bShell\b|Philips|Rabo|\bING\b|ABN|Hornbach|Gamma|Praxis|PostNL|\bDHL\b|Eneco|Nuon|Essent|Vattenfall|Tesla|Heineken|Grolsch|McDonald|Burger King|\bKFC\b|Starbucks|Avebe|Nedmag|Cosun|Zeeman|Blokker|Intratuin|Mediamarkt|Coolblue|Bosch|Siemens|Unilever|Danone|Friesland ?Campina|Vomar|Dekamarkt|\bPlus\b|\bSpar\b|Dirk|Bauhaus|Karwei|Gall|Lely|Renault|Opel|Peugeot|Volkswagen|Ford\b|Audi|BMW|Mercedes|Toyota|Volvo/i;
// Een kaartnaam wordt alleen getoond als hij een gewone soort noemt (kerk, molen, borg, toren, flat, hal, school, ...) en niet op een merk, bedrijf,
// organisatie of persoon lijkt; al het andere gaat als neutrale sleutel (het gebouw blijft op zijn OSM- of BAG-sleutel te vinden).
const VEILIG = /^(Kerk |Hervormde |Dorpskerk|Synagoge|Stadhuis|Raadhuis|Gemeentehuis|Winkelcentrum |Bedrijfshal |Woonflat |Kantoorgebouw |Zorgcentrum |Zorgflat |Schoolcampus |Sportcentrum |Hotel |Fabrieks?hal|Hoofdstation|Martinitoren|Martinikerk|Groninger Museum|Forum Groningen|Euroborg|Goudkantoor|Academiegebouw|Prinsenhof|Provinciehuis|Korenbeurs|Stadsschouwburg|Pakhuis (Friesland|Overijssel)|Het Groot Handelshuis|Calmershuis|Atlas$|House of Groningen|Der Aa-kerk|Sint-Jozefkathedraal|Gemaal De Waterwolf|Watertoren Noord)/;
export const isMerknaam = (naam) => MERK.test(String(naam || ''));
export const veiligeNaam = (naam, x, y) => (!naam ? '' : isMerknaam(naam) || !VEILIG.test(naam) ? `plek_${Math.round(x)}_${Math.round(y)}` : naam);

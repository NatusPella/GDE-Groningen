// Regels van de fotomodus (fotomodus.js, #199). Puur, geen browser.
//   node scripts/fotomodus_test.mjs
import * as F from '../game/js/fotomodus.js';
import { BASE_KEYS } from '../game/js/storagekeys.js';

let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, info); } };

const p = F.createPhoto({ x: 100, y: 50, z: 1.7 }, 14.5);
check('start: nog niet actief, hud verborgen, wereld bevroren', !p.active && p.hideHud && p.frozen);
p.fov = 5; p.dof = 3; p.focus = 9999; p.cam.roll = 2; p.cam.pitch = 5; p.cam.z = -4;
F.clampPhoto(p);
check('clamp fov/dof/focus/roll/pitch/hoogte', p.fov === 20 && p.dof === 1 && p.focus === 200 && p.cam.roll === 0.5 && p.cam.pitch === 1.45 && p.cam.z === 0.3, JSON.stringify(p));

for (let i = 0; i < 400; i++) F.stepFreeCam(p, { fwd: 1, boost: true }, 0.1);
const d = Math.hypot(p.cam.x - 100, p.cam.y - 50);
check('vrije camera blijft binnen de straal', d <= F.LIMITS.roamRadius + 1e-6, d);
const q = F.createPhoto({ x: 0, y: 0 }, 12);
F.stepFreeCam(q, { fwd: 1 }, 1);
check('vooruit bij yaw 0 gaat in +y', q.cam.y > 0 && Math.abs(q.cam.x) < 1e-9);
F.stepFreeCam(q, { up: 1 }, 100);
check('hoogte begrensd', q.cam.z <= 60);

check('zeven filters, eerste is geen', F.FILTERS.length === 7 && F.FILTER_IDS[0] === 'geen');
F.setFilter(q, 'bestaatniet'); check('onbekend filter wordt geen', q.filter === 'geen');
F.cycleFilter(q, -1); check('cyclisch terug naar laatste', q.filter === F.FILTER_IDS[F.FILTER_IDS.length - 1]);
F.cycleFilter(q, 1); check('en weer vooruit', q.filter === 'geen' && F.filterCss(q) === 'none');
check('geen filter is winters', !F.FILTERS.some((f) => /sneeuw|winter|vorst|ijs/i.test(f.naam + f.id)));

const w0 = q.weather; F.cycleWeather(q, 1);
check('weer cyclisch: null -> helder', w0 === null && q.weather === 'helder');
F.cycleWeather(q, -1); F.cycleWeather(q, -1);
check('terug langs null naar onweer', q.weather === 'onweer');
check('zoals het is', F.weatherLabel(F.createPhoto()) === 'Zoals het is');
q.hour = -1; F.clampPhoto(q); check('uur wikkelt rond', q.hour === 23);
check('uurlabel', F.hourLabel(7.5) === '07:30' && F.hourLabel(24) === '00:00');

const r = F.createPhoto(); r.focus = 10;
check('geen dof geen waas', F.blurAt(r, 100) === 0);
r.dof = 1;
check('op focus scherp, ver weg waas', F.blurAt(r, 10) === 0 && F.blurAt(r, 100) > 0.5);
check('waas binnen 0..1', F.blurAt(r, 1e6) <= 1 && F.blurAt(r, 0.01) <= 1);

const mk = (i, extra = {}) => F.makeShot({ id: 's' + i, plaats: 'Groningen', dagLabel: 'Vr 14 aug', hour: 9, weather: 'helder', filter: 'zomer', ...extra });
let list = [];
for (let i = 0; i < 30; i++) list = F.addShot(list, mk(i));
check('galerij begrensd, nieuwste eerst', list.length === F.GALLERY.max && list[0].id === 's29');
list = F.addShot(list, mk(25));
check('zelfde id komt vooraan en niet dubbel', list[0].id === 's25' && list.filter((s) => s.id === 's25').length === 1);
check('verwijderen', F.removeShot(list, 's25').length === list.length - 1);
check('te grote thumb valt weg', mk(1, { thumb: 'data:image/jpeg;base64,' + 'A'.repeat(20000) }).thumb === '');
check('kleine thumb blijft', mk(1, { thumb: 'data:image/jpeg;base64,AAAA' }).thumb.length > 0);
check('geen javascript: als thumb', mk(1, { thumb: 'javascript:alert(1)' }).thumb === '');
check('onbekend filter/weer genormaliseerd', mk(1, { filter: 'x' }).filter === 'geen' && mk(1, { weather: 'sneeuw' }).weer === null);

const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) }; };
const st = mem();
check('lege opslag geeft lege galerij', F.loadGallery(st).length === 0);
check('opslaan en laden', F.saveGallery(st, list) && F.loadGallery(st).length === list.length);
st.setItem(F.GALLERY.key, '{kapot');
check('kapotte opslag geeft lege galerij', F.loadGallery(st).length === 0);
check('geen opslag breekt niet', F.loadGallery(null).length === 0 && F.saveGallery(null, list) === false);
const full = { getItem: () => null, setItem(k, v) { if (v.includes('data:image')) throw new Error('vol'); this.last = v; } };
check('volle schijf: thumbs vallen weg', F.saveGallery(full, [mk(1, { thumb: 'data:image/jpeg;base64,AAAA' })]) && !full.last.includes('data:image'));
const never = { getItem: () => null, setItem() { throw new Error('vol'); } };
check('altijd vol geeft false zonder te crashen', F.saveGallery(never, list) === false);

check('opslagsleutel geregistreerd', BASE_KEYS.gallery === F.GALLERY.key);
check('bestandsnaam veilig', F.shotFileName('Zuidlaren / Ünï', 7) === 'gde-zuidlaren-uni-007.png' && F.shotFileName('', 1) === 'gde-groningen-001.png');

// terug bij de speler (#435): de vrije camera dwaalt, maar H brengt hem thuis
const thuis = F.createPhoto({ x: 5, y: 6, z: 2 }, 10);
F.stepFreeCam(thuis, { fwd: 1, up: 1 }, 2);
thuis.cam.yaw = 0.7; thuis.cam.pitch = 0.5; thuis.cam.roll = 0.3;
F.resetFreeCam(thuis);
check('reset: terug op de plek van de speler', thuis.cam.x === 5 && thuis.cam.y === 6 && thuis.cam.z === 5, JSON.stringify(thuis.cam));
check('reset: kijkt recht vooruit, zonder kanteling, zelfde richting', thuis.cam.pitch === 0 && thuis.cam.roll === 0 && thuis.cam.yaw === 0.7, JSON.stringify(thuis.cam));

// kantelen op C en V, en Escape sluit de fotomodus zonder het pauzemenu (#435):
// E is in het spel instappen, dus E kantelt niet; M en Escape blijven van de foto
const fs = await import('node:fs');
const fu = fs.readFileSync(new URL('../game/js/fotomodusui.js', import.meta.url), 'utf8');
const pm = fs.readFileSync(new URL('../game/js/pausemenu.js', import.meta.url), 'utf8');
check('kantelen op C en V', /k === 'c'\) p\.cam\.roll -= 0\.03/.test(fu) && /k === 'v'\) p\.cam\.roll \+= 0\.03/.test(fu));
check('E kantelt niet (E is instappen)', !/k === 'e'\)[^\n]*roll/.test(fu) && fu.includes('E is in het spel instappen'));
check('de knoppenbalk noemt C V bij Kantelen', fu.includes("KEYBTN('C V', 'Kantelen')"));
check('Escape sluit de foto en opent het pauzemenu niet', fu.includes("k === 'escape'") && pm.includes('if (isPhotoMode()) return;'));

// #980: één hero-taal voor Foto's: een kop met de stand, een galerij met lagen in het
// bijschrift, Weghalen als kleine actie per foto en de uitleg open in een strook
// in plaats van achter "Meer opties". De galerij staat nog steeds vóór de uitleg (#611).
const panel = fu.slice(fu.indexOf('export function renderFotoPanel'), fu.indexOf('// true als de klik van de fotomodus was'));
const gezicht = fu.slice(fu.indexOf('function heroHtml'));
const sectie = fu.slice(fu.indexOf('function heroHtml'), fu.indexOf('// true als de klik van de fotomodus was'));
check('de galerij staat vóór de uitleg in het paneel', panel.indexOf('foto-gal') >= 0 && panel.indexOf('foto-gal') < panel.indexOf('+ voet)'));
check('de hero staat bovenaan met de stand als badge', /ds-z-kaart[^"]* foto-hero/.test(gezicht) && /\$\{n\} van \$\{F\.GALLERY\.max\} foto's/.test(gezicht));
check('de hero zegt met één zin wat je hier doet', /ds-z-kaart__tekst/.test(gezicht) && /nieuwste eerst/.test(gezicht));
const kaart = fu.slice(fu.indexOf('function kaartHtml'), fu.indexOf('function voetHtml'));
const bijschrift = kaart.slice(kaart.indexOf('<figcaption'), kaart.indexOf('</figcaption>'));
check('het bijschrift staat in lagen: plek, dag en uur, bestand', /foto-plek/.test(bijschrift) && /foto-wanneer/.test(bijschrift) && /foto-bestand/.test(bijschrift));
check('Weghalen is een kleine actie per foto, niet een blok eronder', /foto-weg" data-foto-del=/.test(kaart) && !/Weghalen/.test(bijschrift));
check('de knop om te starten staat in het eerste beeld, vóór de uitleg', sectie.indexOf('data-foto-start') < sectie.indexOf('foto-noot'));
check('de telling staat in de hero, niet als losse regel', !/foto-count/.test(fu) && /\$\{n\} van/.test(gezicht));
check('geen "Meer opties"-vouw meer bij Foto\'s', !/data-fold="foto-uitleg"/.test(fu) && !/data-fold-body="foto-uitleg"/.test(fu));
check('de uitleg staat open in een compacte strook', /foto-voet/.test(fu) && /foto-noot/.test(fu));
check('de stijl woont bij de module, met de eigen id', /function zetFotoCss/.test(fu) && /style-fotos/.test(fu));

// #985: de galerij zegt het als de oudste foto wegvalt
check('galerijnoot: ruimte is stil', F.galerijNoot(5) === '' && F.galerijNoot(22) === '');
check('galerijnoot: bijna vol waarschuwt vooraf', /nu vol \(24 van 24\)/.test(F.galerijNoot(23)));
check('galerijnoot: vol zegt dat de oudste weg is en het bestand blijft', /vol \(24\).*oudste foto.*bestand blijft/.test(F.galerijNoot(24)));
check('galerijnoot volgt het maximum', /\(3\)/.test(F.galerijNoot(3, 3)));

// #1460: "Opgeslagen als ..." en de galerijregel pas als toBlob een bestand gaf
{
  const { readFileSync } = await import('node:fs');
  const ui = readFileSync(new URL('../game/js/fotomodusui.js', import.meta.url), 'utf8');
  const blob = ui.slice(ui.indexOf('out.toBlob((blob) => {'), ui.indexOf("}, 'image/png');"));
  check('de galerij en de melding staan in de toBlob-terugroep', blob.length > 0 && /F\.saveGallery\(st, F\.addShot\(nu, shot\)\)/.test(blob) && /say\(`Opgeslagen als/.test(blob));
  check('buiten toBlob geen addShot en geen Opgeslagen meer', (ui.match(/F\.addShot\(/g) || []).length === 1 && (ui.match(/say\(`Opgeslagen als/g) || []).length === 1);
}

// #1640: sluitergeluid, balk weg, vaste fotomap
{
  const sp = F.createPhoto({ x: 5, y: 6, z: 1.7 }, 12);
  const ev = F.shutterEvent(sp);
  check('sluitergebeurtenis is de bestaande camera_shutter op de plek van de camera', ev.kind === 'camera_shutter' && ev.x === 5 && ev.y === 6);
  check('kapotte camera geeft geen NaN in het sluitergeluid', Number.isFinite(F.shutterEvent({ cam: { x: NaN, y: Infinity } }).x));
  check('balk staat aan bij het begin', sp.bar === true);
  check('B zet de balk weg en weer terug', F.toggleBar(sp) === false && F.toggleBar(sp) === true);
  check('K zet het kader aan en weer uit, standaard uit', sp.kader === false && F.toggleKader(sp) === true && F.toggleKader(sp) === false);
  const ui = fs.readFileSync(new URL('../game/js/fotomodusui.js', import.meta.url), 'utf8');
  check('takeShot zet het sluitergeluid in de wereldgebeurtenissen', ui.includes('.push(F.shutterEvent(photo.p))'));
  check('in de app gaat de foto via saveFoto, in het web via een download', ui.includes('d.saveFoto(file') && ui.includes('a.download = file'));
}

console.log(bad ? `${bad} van ${n} mislukt` : `fotomodus_test ok (${n} checks)`);
process.exit(bad ? 1 : 0);

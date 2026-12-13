// Snel laden met F9 (#1043): bevestiging, Samen spelen (voorstel en akkoord, geen hostrecht) en de foutroutes. Pure regels met nagebootste afhankelijkheden.
import assert from 'node:assert/strict';
import { maakSnelLaden, SNEL_TEKST, BEVESTIG_SEC, vraagTekst } from '../game/js/snelladenregels.js';
let n = 0;
const t = async (naam, f) => { await f(); n++; console.log('ok  ' + naam); };
function bank({ samen = false, host = false, snel = true, laad = { ok: true }, stopOk = true, stem = 'ja' } = {}) {
  const b = { tijd: 100, meldingen: [], geladen: 0, gestopt: 0, voorgesteld: 0 };
  b.l = maakSnelLaden({
    nu: () => b.tijd, samen: () => samen, host: () => host, bestaat: async () => snel,
    laad: async () => { b.geladen++; return laad; }, stop: () => { b.gestopt++; return stopOk; },
    akkoord: (ga, nee) => { b.voorgesteld++; b.stemMet = { ga, nee }; if (stem === 'ja') ga(); else if (stem === 'nee') nee(); },
    melding: (x) => b.meldingen.push(x), fout: (w) => 'fout:' + w,
  });
  return b;
}
const klaar = () => new Promise((r) => setTimeout(r, 5));
await t('eerste F9 vraagt, laadt niet', async () => { const b = bank(); assert.equal(await b.l.druk(), 'vraag'); assert.equal(b.geladen, 0); assert.equal(b.meldingen.at(-1), SNEL_TEKST.vraag); });
await t('tweede F9 binnen de tijd laadt en meldt het', async () => { const b = bank(); await b.l.druk(); b.tijd += 2; assert.equal(await b.l.druk(), 'geladen'); assert.equal(b.geladen, 1); assert.equal(b.meldingen.at(-1), SNEL_TEKST.geladen); });
await t('te laat is weer een eerste druk', async () => { const b = bank(); await b.l.druk(); b.tijd += BEVESTIG_SEC + 1; assert.equal(await b.l.druk(), 'vraag'); assert.equal(b.geladen, 0); });
await t('zonder snelle savegame: melding, nooit laden, ook niet na twee keer drukken', async () => { const b = bank({ snel: false }); assert.equal(await b.l.druk(), 'geen'); assert.equal(await b.l.druk(), 'geen'); assert.equal(b.geladen, 0); assert.equal(b.meldingen.at(-1), SNEL_TEKST.geenSnel); });
await t('mislukt laden zegt de reden en laat het spel staan', async () => { const b = bank({ laad: { ok: false, why: 'weg' } }); await b.l.druk(); assert.equal(await b.l.druk(), 'mislukt'); assert.equal(b.meldingen.at(-1), 'fout:weg'); });
await t('na een geslaagde lading begint het opnieuw met een vraag', async () => { const b = bank(); await b.l.druk(); await b.l.druk(); assert.equal(await b.l.druk(), 'vraag'); });
await t('Samen spelen, wie de sessie draait: eerst het voorstel, pas na ja stopt de sessie en laadt het', async () => {
  const b = bank({ samen: true, host: true }); assert.equal(await b.l.druk(), 'vraag'); assert.equal(b.meldingen.at(-1), SNEL_TEKST.vraagHost);
  assert.equal(await b.l.druk(), 'stemt'); await klaar(); assert.equal(b.voorgesteld, 1); assert.equal(b.gestopt, 1); assert.equal(b.geladen, 1);
});
await t('Samen spelen: zeggen de anderen nee, dan blijft alles zoals het was', async () => {
  const b = bank({ samen: true, host: true, stem: 'nee' }); await b.l.druk(); await b.l.druk(); await klaar();
  assert.equal(b.gestopt, 0); assert.equal(b.geladen, 0); assert.equal(b.meldingen.at(-1), SNEL_TEKST.niet);
});
await t('Samen spelen: tijdens de stemming telt een extra F9 niet', async () => {
  const b = bank({ samen: true, host: true, stem: 'wacht' }); await b.l.druk(); assert.equal(await b.l.druk(), 'stemt'); assert.equal(await b.l.druk(), 'bezig'); assert.equal(b.voorgesteld, 1);
  b.stemMet.ga(); await klaar(); assert.equal(b.geladen, 1);
});
await t('Samen spelen, een gast: verlaat zijn eigen sessie zonder stemming (de anderen spelen door)', async () => {
  const b = bank({ samen: true, host: false }); await b.l.druk(); assert.equal(b.meldingen.at(-1), SNEL_TEKST.vraagGast);
  assert.equal(await b.l.druk(), 'geladen'); assert.equal(b.voorgesteld, 0); assert.equal(b.gestopt, 1);
});
await t('Samen spelen: lukt het stoppen van de sessie niet, dan wordt er niets geladen', async () => {
  const b = bank({ samen: true, host: false, stopOk: false }); await b.l.druk(); assert.equal(await b.l.druk(), 'stop'); assert.equal(b.geladen, 0);
});
await t('alleen spelen heeft nooit een stemming en stopt niets', async () => { const b = bank(); await b.l.druk(); await b.l.druk(); assert.equal(b.voorgesteld, 0); assert.equal(b.gestopt, 0); });
await t('teksten: kort genoeg voor de HUD (14 woorden), Nederlands, F9 en F5 genoemd', () => {
  for (const x of Object.values(SNEL_TEKST)) assert.ok(x.split(/\s+/).length <= 14, x);
  assert.match(vraagTekst({ samen: false }), /{F9}/); assert.match(SNEL_TEKST.geenSnel, /{F5}/);
});
console.log(n + '/' + n);

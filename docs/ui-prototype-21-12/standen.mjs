// Alle schermen van het prototype als [naam, script dat het scherm klaarzet]. Gedeeld door controle.mjs en controller.mjs.
import net from 'node:net';
export async function alleStanden(c) {
  const standen = [];
  if (await c.evalJs('!!PROEF.B')) return standenB(c); // route-b.html
  for (const v of ['', 'nieuw', 'laden', 'samen']) standen.push(['hoofdmenu-' + (v || 'start'), `S.scherm='titel';S.vel='${v}'`]);
  const { tabs, subs, scenes, instel } = await c.evalJs(`({tabs:PROEF.TABS.map(t=>t[0]),subs:Object.fromEntries(Object.entries(PROEF.SUBS).map(([k,v])=>[k,v.map(x=>x[0])])),scenes:Object.keys(PROEF.SCENES),instel:PROEF.INSTEL.map(x=>x[0])})`);
  for (const t of tabs) for (const s of subs[t] || ['']) {
    if (s === 'instellingen') for (const g of instel) standen.push([`pauze-instel-${g}`, `S.scherm='pauze';S.tab='${t}';S.sub['${t}']='${s}';S.kies.instel='${g}'`]);
    else standen.push([`pauze-${t}${s ? '-' + s : ''}`, `S.scherm='pauze';S.tab='${t}';S.sub['${t}']='${s}'`]);
  }
  for (const s of scenes) standen.push(['hud-' + s, `S.scherm='spel';S.scene='${s}'`]);
  standen.push(['hud-alles', `S.scherm='spel';S.scene='rijden';S.stand='alles'`], ['hud-wiel', `S.stand='slim';S.scene='lopen';S.wiel=0`], ['hud-berichten', `S.wiel=-1;S.scene='gezocht';for(const k of ['tel','radio','geld'])PROEF.H[k]=Date.now()+9e4`]);
  const { diep, laad } = await c.evalJs(`({diep:PROEF.UIT.meting.DIEP,laad:PROEF.UIT.meting.LAAD})`);
  const thuisbij = { visboek: 'doen', bericht: 'doen', spellen: 'systeem', controller: 'systeem', aanraken: 'systeem', oefenen: 'systeem', nieuws: 'systeem', rol: 'systeem', klembord: 'systeem', melden: 'systeem', uitnodigen: 'samen', spelers: 'systeem', thuis: 'nu', zoeken: 'nu' };
  standen.push(['kaart-gekozen', `S.wiel=-1;S.scherm='pauze';PROEF.DOE.kaartdoel()`], ['kaart-lagen', `S.kaart.sel='';S.kaart.open='vervoer'`], ['kaart-dichtbij', `S.kaart.open='zoek'`], ['kaart-stad', `S.kaart.open='';S.kaart.z=2;delete S.kaart.uit.gebied`], ['kaart-grunn', `PROEF.DOE.zoom(1);PROEF.DOE.zoom(1)`]);
  for (const p of ['outfits', 'top', 'hair', 'hat', 'glasses', 'outer', 'bottom', 'shoes', 'back', 'extra']) standen.push(['kleding-' + p, `S.scherm='pauze';S.tab='bezit';S.sub.bezit='kleding';S.plek='${p}'`]);
  standen.push(['kleding-tessa', `S.wie='tessa';S.plek='top';PROEF.DOE.trek('top','jurk.mint')`], ['kleding-winkel', `S.wie='tammo';S.winkel='winkel';S.scherm='winkel';S.plek='outer';PROEF.DOE.trek('outer','regenjas.mosterd');PROEF.DOE.trek('hat','bucket_hat.zand')`], ['kleding-maker', `S.winkel='maker';S.plek='lijf'`], ['kleding-maker-outfits', `S.plek='outfits'`], ['kleding-tessa-outfits', `S.winkel='winkel';S.scherm='pauze';S.wie='tessa';PROEF.DOE.vast(2)`]);
  for (const d of diep) standen.push(['diep-' + d, `S.scherm='pauze';S.tab='${thuisbij[d] || 'bezit'}';S.sub.doen='mensen';S.sub.systeem='over';S.diep='${d}'`]);
  const winkels = await c.evalJs('PROEF.UIT.meting.WINKEL');
  for (const t of ['percelen', 'team', 'machines', 'erf', 'kas']) standen.push(['diep-boer-' + t, `S.scherm='pauze';S.tab='bedrijven';S.sub.bedrijven='boerderij';S.diep='';S.kies.boer='${t}'`]);
  standen.push(['diep-boer-koop', `S.kies.boer='percelen';S.kies.perceel=6`], ['diep-boer-leeg', `S.kies.perceel=4`], ['diep-boer-velden', `S.kies.perceel=0;S.kies.boer='velden'`]);
  for (const t of ['elf', 'stand', 'training', 'snel']) standen.push(['diep-voetbal-' + t, `S.scherm='pauze';S.tab='doen';S.sub.doen='spelers';S.diep='';S.kies.club='${t}'`]);
  for (const t of ['deel', 'stadion', 'kopen', 'tenue']) standen.push(['diep-club-' + t, `S.club=true;S.scherm='pauze';S.tab='bedrijven';S.sub.bedrijven='club';S.diep='';S.kies.eigenclub='${t}'`]);
  standen.push(['diep-club-bieden', `S.kies.eigenclub='deel';S.kies.deel=3`], ['diep-club-geen', `S.club=false;S.sub.bedrijven='bord';S.kies.koopsoort='alles';S.kies.koop=4`], ['diep-club-weer', `S.club=true;S.kies.koop=0;delete S.kies.deel;S.kies.eigenclub='deel'`]);
  for (const w of winkels) standen.push(['winkel-' + w, `S.wie='tammo';PROEF.DOE.winkelin('${w}')`]);
  for (const f of ['stripe', 'rimStyle', 'spoiler', 'glow', 'motor']) standen.push(['winkel-tuning-' + f, `PROEF.DOE.winkelin('tuning');PROEF.DOE.tunevoor(0);S.auto.glow='cyaan';S.motor.turbo=true;PROEF.DOE.tc('${f}')`]);
  standen.push(['winkel-mand', `PROEF.DOE.winkelin('snack');PROEF.DOE.mand('snack','eierbal','1');PROEF.DOE.mand('snack','patat','1')`]);
  for (const l of laad) standen.push(['laden-' + l, `S.diep='';S.scherm='laden';S.laad='${l}';PROEF.UIT.meting.zetLaad(.55)`]);
  standen.push(['vraag', `S.scherm='pauze';S.tab='systeem';S.sub.systeem='opslaan';S.vraag='stoppen'`]);
  standen.push(['pad-kaart', `S.vraag='';S.apparaat='xbox';S.scherm='pauze';S.tab='kaart';S.kaart.z=1;S.kaart.x=0;S.kaart.y=0;S.kaart.sel='';S.kaart.open=''`], ['pad-vraag', `S.apparaat='ps';S.tab='systeem';S.sub.systeem='opslaan';S.vraag='';PROEF.DOE.vraag('stoppen')`]);
  const dicht = `S.apparaat='toets';S.diep='';S.wiel=-1;S.vraag='';S.scherm='pauze';`;
  standen.push(['snel-wiel', `${dicht}S.sub.bedrijven='burger';S.scherm='spel';S.scene='lopen';S.wiel=0`]);
  standen.push(['snel-tip', `${dicht}S.scherm='spel';S.scene='lopen';for(const k in PROEF.H)delete PROEF.H[k];S.tip='boerderij';PROEF.H.tip=Date.now()+9e4`], ['snel-tip-club', `S.scene='boer';S.tip='spelers'`], ['snel-erf', `S.scene='boer';delete PROEF.H.tip;PROEF.teken();PROEF.toets('Escape')`], ['snel-trekker', `S.scherm='spel';S.scene='trekker';PROEF.teken();PROEF.toets('Escape')`], ['snel-veld', `S.scherm='spel';S.scene='voetbal';PROEF.teken();PROEF.toets('Escape')`], ['snel-verhaal', `S.scherm='spel';S.scene='opdracht';PROEF.teken();PROEF.toets('Escape')`]);
  return standen;
}
// De schermen van route B, elk met de drie voorbeeldspelers waar dat iets uitmaakt.
async function standenB(c) {
  const l = [], p = `S.diep='';S.vraag='';S.wiel=-1;S.apparaat='toets';`, { subs, spel, scenes, zaak } = await c.evalJs(`({subs:Object.fromEntries(Object.entries(PROEF.SUBS).map(([k,v])=>[k,v.map(x=>x[0])])),spel:Object.entries(PROEF.B.SPEL).map(([k,v])=>[k,Object.keys(v.delen||{}),!!v.vrij||k==='voetbal']),scenes:Object.keys(PROEF.SCENES).filter(k=>k.startsWith('b_')),zaak:Object.keys(PROEF.B.ZAAK)})`);
  for (const w of ['nieuw', 'vol', 'half']) {
    l.push([`${w}-nu`, `${p}PROEF.B.zetSpeler('${w}');S.scherm='pauze';S.tab='nu'`]);
    for (const t of ['spelen', 'bezit', 'bedrijven']) for (const s of t === 'bedrijven' ? await c.evalJs(`(PROEF.B.zetSpeler('${w}'),PROEF.SUBS.bedrijven.map(x=>x[0]))`) : subs[t]) if (w === 'half' || !['kleding', 'garage', 'spullen', 'verhaal', 'album'].includes(s)) l.push([`${w}-${t}-${s}`, `${p}S.scherm='pauze';S.tab='${t}';S.sub['${t}']='${s}'`]);
    for (let i = 0; i < 4; i++) l.push([`${w}-velden-${i}`, `${p}S.kies.veldsoort='${i}';PROEF.DOE.spel('boer','velden')`]);
  }
  for (const t of ['prestaties', 'veroverd', 'dagboek', 'fotos']) l.push(['album-' + t, `${p}S.scherm='pauze';S.tab='spelen';S.sub.spelen='album';S.kies.album='${t}'`]);
  for (const [k, delen, vrij] of spel) for (const d of ['verder', ...(vrij ? ['vrij'] : []), ...delen]) l.push([`spel-${k}-${d}`, `${p}PROEF.B.zetSpeler('vol');PROEF.DOE.spel('${k}','${d}')`]);
  l.push(['spel-bewaard', `${p}S.bewaard={trein:'Loppersum'};PROEF.DOE.spel('trein')`], ['nu-bewaard', `${p}S.bezig='trein';S.scherm='pauze';S.tab='nu'`]);
  l.push(['kort-vraag', `${p}PROEF.B.zetSpeler('vol');S.rit='boer';PROEF.DOE.begin('trein')`], ['zaak-weer', `${p}S.rit=''`]);
  for (const z of [...zaak, 'bord']) l.push(['zaak-' + z, `${p}PROEF.DOE.diep('${z}')`]);
  for (const t of ['deel', 'stadion', 'kopen', 'tenue']) l.push(['zaak-club-' + t, `${p}S.kies.eigenclub='${t}';S.kies.blad_voetbal='club';PROEF.DOE.diep('club')`]);
  l.push(['zaak-wagen', `${p}S.kies.blad_horeca='wagen';PROEF.DOE.diep('burger')`], ['zaak-wagens', `${p}S.kies.blad_vracht='wagens';PROEF.DOE.diep('vrachtzaak')`]);
  for (const t of ['vrij', 'velden', 'percelen', 'team', 'machines', 'erf', 'kas']) l.push(['zaak-boer-' + t, `${p}S.kies.blad_boer='${t}';PROEF.DOE.diep('boerderij')`]);
  l.push(['mensen', `${p}S.tab='spelen';S.sub.spelen='verhaal';S.diep='mensen'`], ['spelletjes', `${p}S.tab='spelen';S.sub.spelen='sport';S.diep='spelletjes'`]);
  for (const s of scenes) l.push(['hud-' + s, `${p}S.scherm='spel';S.scene='${s}'`], ['kort-' + s, `${p}S.scene='${s}';S.rit=PROEF.SCENES['${s}'].kort;S.scherm='kort';S.kies.kort='${s === 'b_klein' ? '' : 'toetsen'}'`]);
  l.push(['wiel', `${p}S.scherm='spel';S.scene='b_trein';S.wiel=0`]);
  for (const [t, s] of [['samen', ''], ...subs.systeem.map((x) => ['systeem', x]), ['kaart', '']]) l.push([`${t}${s && '-' + s}`, `${p}S.scherm='pauze';S.tab='${t}';S.sub['${t}']='${s}'`]);
  return l;
}
// Een vrije poort voor de eigen Chrome, zodat controles naast elkaar kunnen draaien. Begint bij het procesnummer: vroeg iedereen tegelijk
// om een willekeurige vrije poort, dan kregen er soms twee dezelfde en sloot de een de Chrome van de ander.
export const vrijePoort = async () => { for (let p = 20000 + (process.pid % 9000); ; p++) { const vrij = await new Promise((klaar) => { const s = net.createServer().once('error', () => klaar(false)).listen(p, '127.0.0.1', () => s.close(() => klaar(true))); }); if (vrij) return p; } };

// Maakt per kledingstuk een doorzichtige laag voor het prototype: de figuurbouwer en de kleding zijn die van het spel (docs/kleding-poppetje.html
// bevat de spelmodules). Elke laag is het verschil tussen het figuur met en zonder dat stuk, dus de lagen passen op elkaar.
// Draaien: node docs/ui-prototype-21-12/maak_kleding.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchChrome, tmpProfile } from '../../scripts/qa/chrome_page_harness.mjs';
import { parsePiece, colorHex, colorName, piecePrice } from '../../game/js/clothingdata.js';
const here = path.dirname(fileURLToPath(import.meta.url));
const WHO = {
  tammo: { female: false, skin: 0x9a6b45, hair: ['short', 'curly', 'bun'], hc: 'naturel', kaal: 'bald' },
  tessa: { female: true, skin: 0xe0b48a, hair: ['long', 'ponytail', 'bun'], hc: 'zwart', kaal: 'bun' },
};
const VIEWS = ['voor', 'rechtsvoor', 'achter', 'linksvoor'];
const PIECES = {
  hat: 'stadjerspet.roest stadjerspet.groen stadjerspet.marine sportpet.wit sportpet.felrood bucket_hat.zand bucket_hat.lavendel zonnehoed.creme',
  glasses: 'zonnebril.zwart leesbril.zwart sportbril.oranje',
  top: 'tshirt.wit tshirt.geel tshirt.rood tshirt.blauw polo.wit polo.bos polo.lichtblauw overhemd.wit overhemd.roze zomerhemd.mosterd zomerhemd.olijf trui.marine trui.bordeaux hoodie.grijs hoodie.bos jurk.mint jurk.felrood',
  outer: 'jack.blauw jack.oranje denim_jasje.jeans denim_jasje.wit leren_jack.zwart leren_jack.cognac regenjas.mosterd korte_jas.rood',
  bottom: 'jeans.nachtblauw jeans.wit jeans.antraciet chino.zand chino.olijf korte_broek.kaki korte_broek.marine bermuda.turquoise rok.felrood rok.jeans',
  shoes: 'gympen.ecru gympen.schoenzwart hardloopschoen.oranje hardloopschoen.mint laarzen.espresso laarzen.cognac teenslippers.turquoise nette_schoenen.schoenzwart',
  neck: 'nekdoek.rood sjaaltje.mint',
  face: 'stoppels.natuur volbaard.natuur snor.natuur',
  jewel: 'ketting.mosterd',
  wrist: 'horloge.zwart',
  hands: 'fietshandschoen.zwart',
  back: 'rugzak.mosterd rugzak.marine schoudertas.cognac tote.creme',
};
// de kleuren die alleen in de vaste sets van één personage zitten (SETS in game/js/clothingdata.js)
const SET_STUKKEN = {
  tammo: { hat: 'stadjerspet.bos stadjerspet.oranje stadjerspet.bordeaux stadjerspet.inktzwart', outer: 'jack.groen jack.olijf jack.marine jack.zwart', bottom: 'jeans.bruin jeans.zand jeans.diepzwart', shoes: 'gympen.wit gympen.donkerbruin' },
  tessa: { outer: 'korte_jas.groen korte_jas.mosterd korte_jas.roze korte_jas.zeeblauw korte_jas.zwart', bottom: 'jeans.jeans jeans.creme jeans.saliegroen jeans.diepzwart', shoes: 'laarzen.wit laarzen.ecru laarzen.schoenzwart' },
};
import { SETS } from '../../game/js/clothingdata.js';
const HUID = [0xf0cfae, 0xe0b48a, 0xc68f63, 0x9a6b45, 0x6f4a30, 0x4a3123];
const W = 300, H = 540;
const url = pathToFileURL(path.join(here, '..', 'kleding-poppetje.html')).href;
const run = async (name, who, port) => {
  const c = await launchChrome({ debugPort: port, profileDir: tmpProfile('gde-kleding'), url, args: ['--window-size=900,900'] });
  const all = {};
  try {
    for (let i = 0; i < 80 && !(await c.evalJs('!!(window.__poppetje&&window.__poppetje.person)')); i++) await new Promise((r) => setTimeout(r, 250));
    await c.evalJs(`(()=>{const P=__poppetje,S=P.S,T=P.THREE;S.female=${who.female};S.skin=${who.skin};S.playing=false;S.t=0.4;S.anim='staan';S.view.grid=false;S.exact=true;
      for(const o of P.scene.children){if(o.type==='GridHelper')o.visible=false;if(o.geometry&&o.geometry.type==='CircleGeometry'){o.material.colorWrite=false;o.material.depthWrite=false}}
      window.shot=(worn,hair,view)=>{S.worn=worn;S.hairStyle=hair;S.hairColor='${who.hc}';P.rebuild(true);const g=(k)=>{P.scene.background=new T.Color(k);return P.viewCanvas(view,${W},${H}).getContext('2d').getImageData(0,0,${W},${H})};
        const a=g(0),b=g(0xffffff),d=a.data,e=b.data;for(let i=0;i<d.length;i+=4){const al=255-Math.max(0,Math.min(255,((e[i]-d[i])+(e[i+1]-d[i+1])+(e[i+2]-d[i+2]))/3));const k=al>3?255/al:0;for(let j=0;j<3;j++)d[i+j]=Math.min(255,d[i+j]*k);d[i+3]=al>3?al:0}return a};
      window.laag=(n,o)=>{const q=n.data,r=o&&o.data;const keep=new Uint8Array(${W * H});let x0=${W},y0=${H},x1=-1,y1=-1;
        for(let p=0;p<keep.length;p++){const i=p*4;if(q[i+3]<4)continue;if(!r||Math.abs(q[i]-r[i])+Math.abs(q[i+1]-r[i+1])+Math.abs(q[i+2]-r[i+2])>18||Math.abs(q[i+3]-r[i+3])>24)keep[p]=1}
        const im=new ImageData(${W},${H});for(let p=0;p<keep.length;p++){let v=keep[p];if(!v)continue;const x=p%${W},y=(p/${W})|0,i=p*4;if(r){let b=0;for(const o of [-1,1,-${W},${W}])b+=keep[p+o]||0;if(!b)continue}for(let j=0;j<4;j++)im.data[i+j]=q[i+j];x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
        if(x1<0)return null;const w=x1-x0+1,h=y1-y0+1,c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').putImageData(im,-x0,-y0);return [x0,y0,w,h,c.toDataURL('image/webp',.82)]};return 1})()`);
    for (const view of VIEWS) {
      const lagen = all[view] = {};
      const one = async (key, worn, hair, ref) => { lagen[key] = await c.evalJs(`(()=>{window.R??={};const k=${JSON.stringify(view + ref)};const n=shot(${JSON.stringify(worn)},'${hair}','${view}');${ref ? 'return laag(n,R[k])' : `R[${JSON.stringify(view)}+'${key}']=n;return laag(n,null)`}})()`); };
      await one('basis', {}, who.kaal, '');
      await one('wit', { top: 'tshirt.wit' }, who.kaal, '');
      for (const [slot, list] of Object.entries(PIECES)) for (const p of [...list.split(' '), ...(SET_STUKKEN[name][slot] || '').split(' ').filter(Boolean)]) {
        if (slot === 'hat') { for (const h of who.hair) await one(`${p}|${h}`, { hat: p }, h, 'basis'); if (view === 'voor' && !who.female) await one(`${p}|los`, { hat: p }, 'bald', 'basis'); }
        else if (slot === 'outer' || slot === 'back') await one(p, { top: 'tshirt.wit', [slot]: p }, who.kaal, 'wit');
        else await one(p, { [slot]: p }, who.kaal, 'basis');
      }
      for (const h of who.hair) await one(`|${h}`, {}, h, 'basis');
      for (const [i, k] of HUID.entries()) { await c.evalJs(`(__poppetje.S.skin=${k},1)`); await one(`huid${i}`, {}, who.kaal, ''); }
      await c.evalJs(`(__poppetje.S.skin=${who.skin},1)`);
      delete lagen.wit;
    }
  } finally { await c.close(); }
  return [name, all];
};
const res = Object.fromEntries(await Promise.all(Object.entries(WHO).map(([n, w], i) => run(n, w, 9193 + i))));
const info = {};
for (const [slot, list] of Object.entries(PIECES)) info[slot] = [...new Set([...list.split(' '), ...Object.values(SET_STUKKEN).flatMap((s) => (s[slot] || '').split(' ').filter(Boolean))])].map((p) => { const x = parsePiece(p); if (!x) throw new Error('onbekend stuk: ' + p); return { id: p, soort: x.item.id, naam: x.item.label, kleur: p.split('.')[1], hex: '#' + colorHex(p.split('.')[1]).toString(16).padStart(6, '0'), kleurnaam: colorName(p.split('.')[1]), prijs: piecePrice(p) }; });
const mis = []; for (const [n, v] of Object.entries(res)) for (const [k, l] of Object.entries(v)) for (const [p, x] of Object.entries(l)) if (!x) mis.push(`${n}/${k}/${p}`);
fs.writeFileSync(path.join(here, 'kleding.js'), `// Gemaakt door maak_kleding.mjs uit de figuurbouwer van het spel. Niet met de hand wijzigen.\nwindow.GDE_KLEDING = ${JSON.stringify({ maat: [W, H], haar: Object.fromEntries(Object.entries(WHO).map(([n, w]) => [n, w.hair])), huid: HUID.map((k) => '#' + k.toString(16).padStart(6, '0')), sets: Object.fromEntries([['tammo', 'tammo'], ['tessa', 'anita']].map(([n, c]) => [n, SETS.filter((s) => s.char === c).map((s) => ({ id: s.key, naam: s.label, stukken: s.pieces }))])), stukken: info, lagen: res })};\n`);
console.log('kleding.js', Math.round(fs.statSync(path.join(here, 'kleding.js')).size / 1024), 'kB', mis.length ? 'leeg: ' + mis.join(' ') : '');

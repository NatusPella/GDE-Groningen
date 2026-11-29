import {execFileSync} from 'node:child_process';import fs from 'node:fs';
const D='C:/Users/abuis/GIT/GDE-Groningen/.work/issues/';
const a=JSON.parse(fs.readFileSync(D+'open2.json','utf8'));const b=JSON.parse(fs.readFileSync(D+'board2.json','utf8'));
const OPT={Bugs:'0dc06335',Wensen:'088a5002',Bezig:'4aafdcdf',Review:'feb7d45a',Klaar:'65953b73'};
const items={};b.items.forEach(i=>{if(i.content&&i.content.number)items[i.content.number]={id:i.id,st:i.status}});
const epics=new Set([735,1095,1106,1121,1150,1151,1155,1170]);
const gh=(args)=>execFileSync('gh',args,{encoding:'utf8'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let done=0,log=[];
for(const i of a.sort((x,y)=>x.number-y.number)){
 const L=i.labels.map(l=>l.name);let t;
 if(epics.has(i.number))t='Bezig';
 else if(L.includes('klaar-op-branch')||L.includes('hertest')||L.includes('wacht-beeld')||i.number===846||i.number===833)t='Review';
 else t=L.includes('bug')?'Bugs':'Wensen';
 let it=items[i.number];
 try{
  if(!it){const r=JSON.parse(gh(['project','item-add','5','--owner','NatusPella','--url','https://github.com/NatusPella/GDE-Groningen/issues/'+i.number,'--format','json']));it={id:r.id,st:null};await sleep(500)}
  if(it.st!==t){gh(['project','item-edit','--id',it.id,'--project-id','PVT_kwHOAFYh_s4BnXMi','--field-id','PVTSSF_lAHOAFYh_s4BnXMizhl8LLE','--single-select-option-id',OPT[t]]);log.push(i.number+':'+(it.st||'nieuw')+'>'+t);await sleep(500)}
  done++;
 }catch(e){log.push('FOUT '+i.number+' '+String(e.message).slice(0,100));if(/rate/i.test(e.message)){break}}
}
fs.writeFileSync(D+'boardlog.txt',log.join('\n'));console.log('klaar',done,'wijzigingen',log.length);

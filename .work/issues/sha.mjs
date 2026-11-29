import {execSync} from 'node:child_process';import fs from 'node:fs';
const D='C:/Users/abuis/GIT/GDE-Groningen/.work/issues/';
const f=JSON.parse(fs.readFileSync(D+'full.json','utf8'));
const run=c=>{try{return execSync(c,{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()}catch{return null}};
const cache={};
const res={};
for(const i of f){const txt=i.comments.map(c=>c.body).join('\n');const shas=[...new Set([...txt.matchAll(/\b([0-9a-f]{9})\b/g)].map(m=>m[1]).filter(s=>/[a-f]/.test(s)&&/\d/.test(s)))];
 const r={inMain:[],notMain:[]};
 for(const s of shas){ if(!(s in cache)){const ok=run(`git cat-file -t ${s}`);cache[s]=ok==='commit'?(run(`git merge-base --is-ancestor ${s} origin/main && echo y`)==='y'?'main':'other'):'none'}
  if(cache[s]==='main')r.inMain.push(s);else if(cache[s]==='other')r.notMain.push(s);}
 res[i.number]=r;}
fs.writeFileSync(D+'sha.json',JSON.stringify(res));
for(const i of f.sort((a,b)=>a.number-b.number)){const r=res[i.number];if(r.inMain.length||r.notMain.length)console.log(i.number,'main:'+r.inMain.length,'NOTmain:'+r.notMain.length)}

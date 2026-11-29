import {execSync} from 'node:child_process';import fs from 'node:fs';
const D='C:/Users/abuis/GIT/GDE-Groningen/.work/issues/';
const f=JSON.parse(fs.readFileSync(D+'full.json','utf8'));
const run=c=>{try{return execSync(c,{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()}catch{return null}};
const cs={},cb={};
const sha=s=>cs[s]??=(run(`git cat-file -t ${s}`)==='commit'?(run(`git merge-base --is-ancestor ${s} origin/main && echo y`)==='y'?'M':'B'):'?');
const brs=new Set(run('git for-each-ref --format=%(refname:short) refs/heads').split('\n'));
const br=b=>cb[b]??=(brs.has(b)?(run(`git merge-base --is-ancestor ${b} origin/main && echo y`)==='y'?'M':'B'):'?');
const res={};
for(const i of f){const t=i.comments.map(c=>c.body).join('\n');
 const shas=[...new Set([...t.matchAll(/\b([0-9a-f]{7,12})\b/g)].map(m=>m[1]).filter(s=>/[a-f]/.test(s)&&/\d/.test(s)))];
 const bl=[...new Set([...t.matchAll(/(?:branch|tak)\s+`?([\w\-\/.]+)`?/g)].map(m=>m[1]).filter(b=>brs.has(b)))];
 res[i.number]={sha:shas.map(s=>s+':'+sha(s)).filter(x=>!x.endsWith('?')),br:bl.map(b=>b+':'+br(b))};}
fs.writeFileSync(D+'sha2.json',JSON.stringify(res));
for(const n of Object.keys(res)){const r=res[n];const bad=r.sha.filter(x=>x.endsWith('B'));const badb=r.br.filter(x=>x.endsWith('B'));if(bad.length||badb.length)console.log(n,'notmain sha:',bad.join(','),'br:',badb.join(','))}

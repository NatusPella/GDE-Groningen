import {execSync} from 'node:child_process';
import fs from 'node:fs';
const D='C:/Users/abuis/GIT/GDE-Groningen/.work/issues/';
const a=JSON.parse(fs.readFileSync(D+'open.json','utf8'));
const run=c=>execSync(c,{maxBuffer:1e9,encoding:'utf8'});
const main=run('git log origin/main --format=%h%x09%s%n%b%x00 -z').split('\0').filter(Boolean);
const mainBy={};
for(const e of main){const sh=e.split('\t')[0].trim();for(const m of e.matchAll(/#(\d{2,4})\b/g)){(mainBy[m[1]]??=[]).push(e.split('\n')[0].slice(0,100)+(/Closes #\d+/i.test(e)&&new RegExp('(Closes|Fixes) #'+m[1]+'\b','i').test(e)?' [CLOSES]':''));}}
const br=run('git for-each-ref --format=%(refname:short) refs/heads refs/remotes').split('\n').filter(x=>x&&!x.includes('origin/main')&&x!=='main'&&!x.includes('HEAD'));
const brBy={};
for(const b of br){let l='';try{l=run(`git log origin/main..${b} --format=%s`)}catch{continue}
for(const m of l.matchAll(/#(\d{2,4})\b/g)){(brBy[m[1]]??=new Set()).add(b)}}
const out={};
for(const i of a){out[i.number]={main:(mainBy[i.number]||[]),br:[...(brBy[i.number]||[])]};}
fs.writeFileSync(D+'ev.json',JSON.stringify(out,null,1));
for(const i of a.sort((x,y)=>x.number-y.number)){const e=out[i.number];console.log(i.number,'main:'+e.main.length,(e.main.some(x=>x.includes('CLOSES'))?'CLOSES ':''),'br:'+e.br.slice(0,3).join(','))}

import fs from 'node:fs';
const f=JSON.parse(fs.readFileSync('C:/Users/abuis/GIT/GDE-Groningen/.work/issues/full.json','utf8'));
const [n0,len,...ids]=process.argv.slice(2);
for(const id of ids){const i=f.find(x=>x.number==id);const c=i.comments;const l=c[c.length-1];console.log('#'+id+' BODY: '+i.body.replace(/\s+/g,' ').slice(0,+n0));console.log('   LAST: '+(l?l.body.replace(/\s+/g,' ').slice(-+len):'-'));}

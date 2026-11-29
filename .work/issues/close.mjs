import {execFileSync} from 'node:child_process';import fs from 'node:fs';
const T='Opgeschoond 21-11 (issue-opschoning, docs/ISSUES-OPSCHONING-21-11.md). ';
const L=[
[1089,'completed','Opgelost op origin/main: commit a23de445f (waterindex.js: eigen naam _polyIndex met typecontrole, guards in boatContext en nodigUit, regressietest waterindex_polycache_test). Heropen als de fout terugkomt.'],
[1012,'completed','Opgelost op origin/main: commit 78d2879bb (volle Kiekdoar-tekst bewaard, lange kop 6 regels, lange woorden breken af; nieuwskaart_test). Heropen als de melding weer wordt afgekapt.'],
[1028,'completed','Gebouwd op origin/main: commit 1d17fb40b (plaatsnaamborden en wegwijzers omver te rijden; bord_omver_test, coopextra-regel). Heropen bij afwijking in het spel.'],
[1031,'completed','Opgelost op origin/main: commits 21e21133d (gezwaaide toets en rem bij sloten) en d3eeff48c (sloten dieper uitgesneden, minder kartelige rand); ditchsweep_test en ditchterrain_test. Heropen bij afwijking in het spel.'],
[1034,'completed','Opgelost op origin/main: commit 190c7fda7 (geen valse terugzetting bij knooppunten, geen lus, Dollard zonder zeelimiet; edge_grens_test). Heropen met plek, voertuig en tijd als het terugkomt.'],
[1054,'completed','Opgelost op origin/main: commit 7dd7382bb (reisopties-kaart scrolt binnen het scherm, onder Lagen). In beeld gezien op 1920x1080.'],
[1055,'completed','Opgelost op origin/main: commit 7dd7382bb (Nu starten blijft in beeld, vinkje rechtsonder in de rij). In beeld gezien op 1920x1080.'],
[1056,'completed','Opgelost op origin/main: commit e2ee1dd2c (stappen onder de primaire waarde; kop toont 0 VAN 5 DOELPUNTEN; simhud_layout_test).'],
[1058,'completed','Opgelost op origin/main: commit f5a36ca86 (vaste zones: missiekaart onder het paneel in de heli-ronde). In beeld gezien op 1920x1080 en 1280x720.'],
[1041,'completed','Opgelost op origin/main: commits 48e31e44d en 7226d397f (ca. 130 plekken naar {TOKEN}, icon_sweep in test_all licht; Electron-run met 0 bevindingen).'],
[984,'completed','Opgelost op origin/main: commit ab9bc3701 (laden zet je terug op de plek van de save, saveplek.js). Heropen als het in het spel anders blijkt.'],
[950,'completed','Op origin/main speelt de intake met de accountmanager al in het kantoorset (cutscenes_akte4.js); regressietest in commit 2ab7107ca.'],
[844,'completed','Acceptatie gehaald op origin/main (commits bc87cdc47, 6063384fd en volgende): drie Te-doen-rijen met place-doel zonder spoilers (uitkijk, evenement, dierenboek). Een vierde kandidaat (wijk verkennen) wordt een eigen issue als de eigenaar dat wil.'],
[982,'completed','Opgelost op origin/main (o.a. commit db4f7f846 en de net-testbank): met vier echte Electron-instanties zijn de suites net, kamer en vier groen; wegvallen van 8 s herstelt binnen 5 s, aanraakgast stuurt goed door. De hard wegvallende host zit in #1059.'],
[1017,'completed','Opgelost op origin/main: commit 1f2a7fe6c (cursor op het resultaatscherm, advies over vier standen, gpudiag). De lage fps op de pc van Nikky wordt verder gevolgd in #1015.'],
[1014,'not planned','Dubbel van #1017 (zelfde melding van Nikky: na de benchmark niets aanklikken); de oplossing staat op origin/main in commit 1f2a7fe6c.'],
[1094,'not planned','Niet reproduceerbaar: met een verse wereld uit origin/main is landfile_test 38/38 groen (0 gefaald) en kwam de fout "79 landsporen op het stadsspoor" niet terug; de gate had een verouderde wereld. Heropen als de releasegate dit opnieuw meldt.'],
];
const only=process.argv[2];
for(const [n,reason,txt] of L){
 if(only&&only!==String(n))continue;
 try{execFileSync('gh',['issue','close',String(n),'--reason',reason,'--comment',T+txt],{stdio:'inherit'});}catch(e){console.log('FOUT',n,e.message);process.exit(1)}
 await new Promise(r=>setTimeout(r,1200));
}

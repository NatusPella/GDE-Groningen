// #1682: de doelzin van een bijbaanstap krijgt een plaatsnaam, zonder bestaande plekken dubbel te noemen.
//   node scripts/doelplek_test.mjs
import { doelMetPlek, MAX_DOEL_PLEK } from '../game/js/doelplek.js';
let n = 0, bad = 0;
const is = (g, w, m) => { n++; if (g !== w) { bad++; console.log(`FOUT ${m}: ${JSON.stringify(g)} <> ${JSON.stringify(w)}`); } };
is(doelMetPlek('Rij drie melkritten', 'Warffum'), 'Rij drie melkritten in Warffum', 'plek erbij');
is(doelMetPlek('Rij drie melkritten', ''), 'Rij drie melkritten', 'geen plek: ongewijzigd');
is(doelMetPlek('Ga naar de brug aan het Damsterdiep', 'Appingedam'), 'Ga naar de brug aan het Damsterdiep', 'Ga naar noemt al een plek');
is(doelMetPlek('Vaar twee keer met het veer voor het zout', 'Lauwersoog'), 'Vaar twee keer met het veer voor het zout', 'voor het ... telt als plekmelding niet; blijft veilig');
is(doelMetPlek('Doe drie rondes in Warffum', 'Warffum'), 'Doe drie rondes in Warffum', 'plek staat er al in');
is(doelMetPlek('Doe drie bietenrondes', 'Hoogkerk'), 'Doe drie bietenrondes in Hoogkerk', 'kleine letter blijft zonder voorzetsel');
is(doelMetPlek('Doe drie bietenrondes en breng alle bieten daarna naar de suikerfabriek van de provincie', 'Hoogkerk'), 'Doe drie bietenrondes en breng alle bieten daarna naar de suikerfabriek van de provincie', 'te lang: ongewijzigd');
is(doelMetPlek('', 'Hoogkerk'), '', 'leeg doel');
is(doelMetPlek(undefined, 'Hoogkerk'), '', 'geen doel');
is(MAX_DOEL_PLEK > 44, true, 'ruimer dan MAX_DOEL');
console.log(`doelplek_test: ${n - bad}/${n}`);
process.exit(bad ? 1 : 0);

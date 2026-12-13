// Is there an own snack outlet within r metres of (x, y)? snackketen.js registers the real query
// (setOwnedOutletQuery); sidejob_snackbar.js asks it here, so the side job does not import the
// chain (that closed an import cycle via shops.js, #1460).
let query = () => false;
export function setOwnedOutletQuery(fn) { query = typeof fn === 'function' ? fn : () => false; }
export const eigenVestigingBij = (x, y, r = 60) => !!query(x, y, r);

// Het aantal snackbars van Kroketkoning (snackketen.js registreert het echte antwoord): zo telt de keten mee in de eindscore van de wagen (#1378, S7)
// zonder dat snackvan.js of snacklive.js snackketen.js (en shops.js) importeren.
let barQuery = () => 0;
export function setBarCountQuery(fn) { barQuery = typeof fn === 'function' ? fn : () => 0; }
export const barCount = () => Math.max(0, Math.floor(Number(barQuery()) || 0));

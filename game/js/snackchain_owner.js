// Is there an own snack outlet within r metres of (x, y)? snackketen.js registers the real query
// (setOwnedOutletQuery); sidejob_snackbar.js asks it here, so the side job does not import the
// chain (that closed an import cycle via shops.js, #1460).
let query = () => false;
export function setOwnedOutletQuery(fn) { query = typeof fn === 'function' ? fn : () => false; }
export const eigenVestigingBij = (x, y, r = 60) => !!query(x, y, r);

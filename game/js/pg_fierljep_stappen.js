// De stappenstrook van de fierljepsprong (puur, zonder three; #989).
// #989: de drie stappen van een sprong als een strook (gedaan, nu, straks) in plaats van alleen de zin erboven
const STAPPEN = ['Aanloop', 'Polsstok', 'Klimmen'];
export function stappenStrook(phase) {
  const nu = phase === 'aim1' ? 0 : phase === 'aim2' ? 1 : phase === 'climb' ? 2 : -1;
  if (nu < 0) return '';
  return `<div class="pg-order" role="list" aria-label="Stappen van de sprong">${STAPPEN.map((n, i) => `<span role="listitem" class="${i < nu ? 'ok' : i === nu ? 'nu' : ''}"${i === nu ? ' aria-current="step"' : ''}>${i + 1} ${n}</span>`).join('')}</div>`;
}

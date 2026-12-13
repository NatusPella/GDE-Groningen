// De toetsregels van de duif-modus (#989): niet zeven per stand, maar de drie of vier die nu tellen; de rest (`meer`) staat er de
// eerste seconden na een standwissel en daarna stil. Puur: pigeonmode.js maakt er de toetsplaatjes van.
export const HINT_MEER_S = 10;

// key: 'fly' | 'landing' | 'ride' | 'ground' | 'ground-food' | 'ground-carry'; zwerm: of er een zwerm achter je vliegt
export function hintRijen(key, zwerm = false) {
  const zw = [zwerm ? 'zwerm wegsturen' : 'zwerm roepen'];
  const r = (k, label, o = {}) => ({ k, label, hot: !!o.hot, meer: !!o.meer });
  if (key.startsWith('fly')) return [r('WASD', 'sturen'), r('Spatie', 'klapwieken'), r('E', 'landen'), r('X', 'stoppen'), r('Shift', 'duiken', { meer: true }), r('F', 'poepen', { meer: true }), r('Q', zw[0], { meer: true })];
  if (key.startsWith('landing')) return [r('E', 'landen afbreken', { hot: true }), r('Spatie', 'klapwieken'), r('X', 'stoppen'), r('F', 'poepen', { meer: true })];
  if (key.startsWith('ride')) return [r('Spatie', 'opstijgen'), r('A / D', 'draaien'), r('X', 'stoppen'), r('F', 'poepen', { meer: true }), r('C', 'koeren', { meer: true })];
  const e = key.startsWith('ground-food') ? r('E', 'patat pikken', { hot: true }) : key.startsWith('ground-carry') ? r('E', 'opeten', { hot: true }) : r('E', 'pikken');
  return [r('WASD', 'lopen'), r('Spatie', 'opstijgen'), e, r('X', 'weer mens worden', { hot: true }), r('C', 'koeren', { meer: true }), r('F', 'poepen', { meer: true }), r('Q', zw[0], { meer: true })];
}

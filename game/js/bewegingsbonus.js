// De huidige bewegingsbonus van deze speler (collectrewards.js bewegingsBonus), zodat player.js hem leest zonder de hele
// verzamelketen te importeren. collectrewardslive.js zet hem bij elke telling. Geen imports; lokaal per speler.
let nu = { trede: 0, adem: 1, loop: 1 };
export const getBewegingsBonus = () => nu;
export function setBewegingsBonus(b) {
  nu = b && Number.isFinite(b.adem) && Number.isFinite(b.loop) ? { trede: b.trede | 0, adem: b.adem, loop: b.loop } : { trede: 0, adem: 1, loop: 1 };
}

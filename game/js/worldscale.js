// De ene bron voor de maten van de wereld (golf10, pakket 3 stap 9; docs/ART-DIRECTION.md 4.4). Zes bestanden hadden elk een eigen
// LEVEL_HEIGHT van 3,1; die importeren nu hier. Pure getallen: geen THREE, geen DOM.
export const LEVEL_HEIGHT = 3.1; // vloer tot vloer, in m

// De overige maten uit de stijlgids (m), voor wie een nieuw ding op schaal wil zetten.
export const WORLD_SIZES = Object.freeze({
  person: 1.78, doorH: 2.05, doorW: 0.9, level: LEVEL_HEIGHT, curb: 0.12,
  signBottom: 2.2, signBottomPedestrian: 2.0, streetNameSign: 2.9,
  lampResidential: 5.6, bench: 1.7, bollard: 0.9, wheeliebin: 1.1, minThickness: 0.06, maxFrame: 0.09,
});

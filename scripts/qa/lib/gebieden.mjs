// De controlegebieden (WGS84 [w, s, e, n]); elk is klein genoeg voor een paar Mapillary-vakken van 0,01 graad.
export const GEBIEDEN = {
  paddepoel: { nl: 'Paddepoel (woonwijk)', bbox: [6.535, 53.232, 6.565, 53.248], soort: 'woonwijk' },
  binnenstad: { nl: 'Binnenstad Groningen', bbox: [6.553, 53.211, 6.580, 53.226], soort: 'binnenstad' },
  helpman: { nl: 'Helpman (woonwijk)', bbox: [6.535, 53.200, 6.565, 53.215], soort: 'woonwijk' },
  vinkhuizen: { nl: 'Vinkhuizen (woonwijk)', bbox: [6.500, 53.225, 6.530, 53.240], soort: 'woonwijk' },
  oosterpoort: { nl: 'Oosterpoort (stadsrand)', bbox: [6.575, 53.205, 6.600, 53.218], soort: 'stadswijk' },
  dorp: { nl: 'Winsum (dorp)', bbox: [6.505, 53.325, 6.530, 53.337], soort: 'dorp' },
  platteland: { nl: 'Platteland ten oosten van de stad', bbox: [6.700, 53.300, 6.730, 53.315], soort: 'platteland' },
  ring: { nl: 'Zuidelijke ringweg (A7)', bbox: [6.520, 53.188, 6.580, 53.200], soort: 'ring' },
  kust: { nl: 'Lauwersoog (kust)', bbox: [6.190, 53.395, 6.215, 53.410], soort: 'kust' },
};
export const PROVINCIE = [6.15, 52.90, 7.25, 53.50];

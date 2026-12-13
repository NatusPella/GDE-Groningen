// De huidtint van de twee hoofdpersonen, op één plek (#1516): de wereld en de scènes (models3d_people.js) en de Samen-spelen-figuren
// (coopplayers.js) gebruikten twee bronnen voor Tammo (een houtkleur uit het gebouwenpalet, 0xb8956a, die onder daglicht bijna bruin
// werd, en 0xe0b48a). Tammo en Tessa zijn blank (issue #1516, bijbel 28-11): 0xe0b48a ligt in het bereik van de rest van de verhaalcast (storycast.js:
// 0xe2b48e tot 0xecc8a8). Puur (geen three), zodat coopplayers.js en de tests het zonder model kunnen laden.
export const TAMMO_SKIN = 0xe0b48a;
export const TESSA_SKIN = 0xe0b48a;

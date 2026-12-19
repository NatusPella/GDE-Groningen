// Echte automerken en -modellen (constitution 2): geen van deze woorden, en geen naam die er een letter vanaf zit, mag een verzonnen
// merk- of modelnaam in de speltekst zijn (scripts/vehicle_catalog_test.mjs en scripts/merkenregister_check.mjs lezen dit).
// Alleen kleine letters, zonder accenten; samengestelde namen staan los (de test zoekt per woord en per hele naam).
export const VERBODEN_MERKEN = [
  'volkswagen', 'vw', 'opel', 'renault', 'peugeot', 'citroen', 'toyota', 'ford', 'kia', 'hyundai', 'skoda', 'seat', 'audi', 'bmw', 'mercedes',
  'volvo', 'fiat', 'nissan', 'mazda', 'suzuki', 'honda', 'dacia', 'tesla', 'mini', 'smart', 'mitsubishi', 'subaru', 'lexus', 'porsche', 'jeep',
  'jaguar', 'alfa', 'romeo', 'lancia', 'saab', 'cupra', 'polestar', 'byd', 'mg', 'xpeng', 'lynk', 'genesis', 'ferrari', 'lamborghini', 'bentley',
  'bugatti', 'maserati', 'chevrolet', 'dodge', 'chrysler', 'cadillac', 'buick', 'lincoln', 'ram', 'daf', 'scania', 'iveco', 'man', 'lada', 'tata',
  'maybach', 'rover', 'daihatsu', 'isuzu', 'ssangyong', 'aiways', 'nio', 'ora', 'ds', 'trabant', 'wartburg', 'zastava', 'yugo', 'saturn',
  'pontiac', 'oldsmobile', 'plymouth', 'mercury', 'hummer', 'rivian', 'lucid', 'fisker', 'koenigsegg', 'pagani', 'mclaren', 'lotus', 'morgan',
  'bristol', 'tvr', 'caterham', 'aston', 'martin', 'vauxhall', 'holden', 'proton', 'perodua', 'tatra', 'seat', 'cupra', 'omoda', 'jaecoo',
  'leapmotor', 'zeekr', 'smart', 'mahindra', 'infiniti', 'acura', 'scion', 'datsun', 'austin', 'morris', 'triumph', 'dkw', 'borgward',
  'horch', 'wanderer', 'simca', 'talbot', 'matra', 'panhard', 'delage', 'bmc', 'steyr', 'puch', 'ktm', 'piaggio', 'vespa', 'yamaha', 'kawasaki',
  'harley', 'ducati', 'aprilia', 'gilera', 'sym', 'kymco', 'peugeot', 'batavus', 'gazelle', 'sparta', 'giant',
];
export const VERBODEN_MODELLEN = [
  'polo', 'golf', 'passat', 'tiguan', 'touran', 'touareg', 'arteon', 'beetle', 'kever', 'scirocco', 'jetta', 'lupo', 'fox', 'corsa', 'astra', 'insignia',
  'mokka', 'zafira', 'meriva', 'adam', 'karl', 'clio', 'megane', 'captur', 'kadjar', 'scenic', 'twingo', 'zoe', 'kangoo', 'trafic', 'master', 'espace',
  'laguna', 'fluence', 'koleos', 'arkana', 'austral', 'rafale', 'canyon', 'partner', 'rifter', 'expert', 'boxer', 'traveller', 'berlingo', 'saxo',
  'xsara', 'picasso', 'cactus', 'aircross', 'yaris', 'aygo', 'corolla', 'auris', 'prius', 'rav4', 'camry', 'avensis', 'hilux', 'proace', 'verso',
  'focus', 'fiesta', 'kuga', 'puma', 'mondeo', 'galaxy', 'transit', 'ranger', 'mustang', 'escort', 'capri', 'sierra', 'cortina', 'picanto',
  'sportage', 'ceed', 'stonic', 'niro', 'rio', 'sorento', 'soul', 'i10', 'i20', 'i30', 'tucson', 'kona', 'ioniq', 'octavia', 'fabia', 'superb',
  'kodiaq', 'kamiq', 'karoq', 'scala', 'enyaq', 'ibiza', 'leon', 'ateca', 'arona', 'tarraco', 'toledo', 'a1', 'a3', 'a4', 'a6', 'q2', 'q3', 'q5',
  'qashqai', 'juke', 'micra', 'leaf', 'note', 'almera', 'primera', 'navara', 'x-trail', 'sprinter', 'crafter', 'vivaro', 'movano', 'vito', 'viano',
  'caddy', 'transporter', 'multivan', 'daily', 'ducato', 'jumper', 'doblo', 'panda', 'punto', 'tipo', 'bravo', 'stilo', 'uno', 'cinquecento', 'seicento',
  'swift', 'jimny', 'vitara', 'ignis', 'cx-5', 'cx-3', 'mx-5', 'civic', 'jazz', 'crv', 'accord', 'sandero', 'duster', 'logan', 'jogger', 'spring',
  'xc40', 'xc60', 'xc90', 'v40', 'v60', 'v70', 's60', 'cooper', 'countryman', 'outlander', 'colt', 'lancer', 'impreza', 'forester', 'legacy',
  'model s', 'model 3', 'model x', 'model y', 'cybertruck', 'id3', 'id4', 'id.3', 'id.4', 'e-up', 'citigo', 'mii', 'up', 'taigo', 'tcross', 't-roc',
  'polestar', 'wrangler', 'renegade', 'compass', 'cherokee', 'defender', 'discovery', 'evoque', 'cayenne', 'macan', 'cayman', 'boxster', '911',
  'corvette', 'camaro', 'challenger', 'charger', 'viper', 'f-150', 'bronco', 'gt-r', 'supra', 'skyline', 'impala', 'beetle', 'bulli',
];

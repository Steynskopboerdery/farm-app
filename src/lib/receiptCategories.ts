// Divisions and categories for costs and money received, with the words that usually point to each one on a
// South African farm slip (English and Afrikaans). The farm can add its own categories ('custom:<id>').

export const EXPENSE_DIVISIONS = ['crops', 'livestock', 'vehicles', 'infrastructure', 'labour', 'general'] as const
export type ExpenseDivision = (typeof EXPENSE_DIVISIONS)[number]
export type Division = ExpenseDivision | 'income'
export const ALL_DIVISIONS: Division[] = [...EXPENSE_DIVISIONS, 'income']

export interface BuiltIn { key: string; division: Division; words: string[] }

// Words are matched as whole words or word starts (so 'herbic' finds 'herbicide', 'onkruiddoder' too when listed).
export const BUILT_INS: BuiltIn[] = [
  // Planting / crops
  { key: 'seed', division: 'crops', words: ['seed', 'saad', 'sade', 'cultivar', 'kultivar', 'wheat seed', 'canola seed', 'koringsaad', 'kanolasaad', 'pannar', 'sensako', 'pioneer', 'dekalb', 'oat seed', 'hawersaad', 'lupin seed'] },
  { key: 'fertiliser', division: 'crops', words: ['fertiliser', 'fertilizer', 'kunsmis', 'misstof', 'map', 'dap', 'lan', 'urea', 'ureum', 'npk', 'superphosphate', 'superfosfaat', 'potash', 'kalium', 'ammonium', 'top dress', 'bolmis', 'kompos', 'compost', 'manure'] },
  { key: 'herbicide', division: 'crops', words: ['herbicide', 'herbisied', 'onkruiddoder', 'onkruid', 'weedkiller', 'glyphosate', 'glifosaat', 'roundup', 'paraquat', 'gramoxone', 'clethodim', 'select', 'axial', 'lontrel', 'mcpa', '2,4-d', 'atrazine', 'trifluralin', 'treflan', 'sakura', 'boxer', 'avadex', 'centurion', 'stomp', 'sencor', 'metsulfuron', 'ally', 'basta', 'diquat'] },
  { key: 'pesticide', division: 'crops', words: ['insecticide', 'insektdoder', 'pesticide', 'plaagdoder', 'karate', 'lambda', 'cypermethrin', 'chlorpyrifos', 'dursban', 'dimethoate', 'aphid', 'plantluis', 'bollworm', 'snail bait', 'slakgif', 'metaldehyde', 'methomyl', 'fastac', 'decis', 'bulldock', 'coragen', 'imidacloprid', 'thiamethoxam', 'confidor'] },
  { key: 'fungicide', division: 'crops', words: ['fungicide', 'fungisied', 'swamdoder', 'tebuconazole', 'folicur', 'prosaro', 'amistar', 'azoxystrobin', 'propiconazole', 'tilt', 'opus', 'copper', 'koper', 'mancozeb', 'rust', 'roes'] },
  { key: 'lime', division: 'crops', words: ['lime', 'kalk', 'dolomite', 'dolomiet', 'calcitic', 'kalsitiese', 'gypsum', 'gips', 'agri lime', 'landboukalk'] },
  { key: 'irrigation', division: 'crops', words: ['irrigation', 'besproeiing', 'drip', 'drup', 'sprinkler', 'sproeier', 'pivot', 'spilpunt', 'dripper', 'micro jet', 'mikrospuit'] },
  { key: 'contract_work', division: 'crops', words: ['contract', 'kontrak', 'contractor', 'kontrakteur', 'spraying service', 'spuitwerk', 'harvesting', 'stroop', 'oes ', 'baling', 'baal', 'planting service', 'plantwerk', 'aerial spray', 'lugbespuiting', 'ploughing', 'ploeg', 'per ha', 'per hektaar'] },
  // Livestock / animals
  { key: 'feed', division: 'livestock', words: ['feed', 'voer', 'lucerne', 'lusern', 'hay', 'hooi', 'bale', 'bales', 'straw', 'strooi', 'pellets', 'korrels', 'maize meal', 'mieliemeel', 'hominy', 'oats', 'hawer', 'barley', 'gars', 'silage', 'kuilvoer', 'molasses', 'melasse', 'creep feed', 'kruipvoer', 'ration', 'rantsoen', 'meal'] },
  { key: 'lick', division: 'livestock', words: ['lick', 'lek', 'supplement', 'aanvulling', 'salt', 'sout', 'phosphate lick', 'fosfaatlek', 'protein lick', 'proteinlek', 'winter lick', 'winterlek', 'mineral', 'minerale', 'block', 'blok', 'urea lick', 'premix', 'voermol', 'vitamin', 'vitamien'] },
  { key: 'vet', division: 'livestock', words: ['vet', 'veearts', 'veterinary', 'veterinêr', 'medicine', 'medisyne', 'antibiotic', 'antibiotika', 'injection', 'inspuiting', 'syringe', 'spuit naald', 'needle', 'naald', 'terramycin', 'penicillin', 'oxytet', 'wound', 'wond', 'consultation', 'konsultasie', 'pregnancy scan', 'dragtigheid'] },
  { key: 'dosing', division: 'livestock', words: ['dose', 'doseer', 'dosing', 'drench', 'dip', 'dipping', 'dipstof', 'pour on', 'pour-on', 'opgiet', 'worm', 'wurm', 'ivermectin', 'ivomec', 'dectomax', 'cydectin', 'tick', 'bosluis', 'blowfly', 'brommer', 'lice', 'luise', 'scab', 'brandsiekte', 'zolvix', 'valbazen', 'closantel', 'parasite', 'parasiet'] },
  { key: 'vaccines', division: 'livestock', words: ['vaccine', 'vaccination', 'entstof', 'inenting', 'onderstebo', 'pulpy kidney', 'bloednier', 'multivax', 'covexin', 'botulism', 'lamsiekte', 'anthrax', 'miltsiekte', 'brucella', 'rvf', 'rift valley', 'blue tongue', 'bloutong', 'pasteurella', 'enterotoxaemia', 'enterotoksemie'] },
  { key: 'shearing', division: 'livestock', words: ['shearing', 'skeer', 'shearer', 'skeerder', 'wool pack', 'wolsak', 'woolpack', 'classing', 'klassering', 'skeerspan', 'crutching', 'kruisskeer'] },
  { key: 'buy_sheep', division: 'livestock', words: ['ewes', 'ooie', 'rams', 'ramme', 'lambs', 'lammers', 'sheep', 'skape', 'dohne', 'merino', 'dorper', 'meatmaster', 'sa mutton', 'vleismerino'] },
  { key: 'buy_cattle', division: 'livestock', words: ['cattle', 'beeste', 'heifer', 'vers', 'verse', 'cows', 'koeie', 'bull', 'bul', 'weaner', 'speenkalf', 'calves', 'kalwers', 'angus', 'bonsmara', 'nguni', 'simmentaler', 'hereford'] },
  { key: 'buy_other_animals', division: 'livestock', words: ['goats', 'bokke', 'boer goat', 'boerbok', 'pigs', 'varke', 'poultry', 'pluimvee', 'chickens', 'hoenders', 'horse', 'perd'] },
  { key: 'ear_tags', division: 'livestock', words: ['ear tag', 'eartag', 'oorplaatjie', 'oormerk', 'tags', 'plaatjies', 'tag applicator'] },
  // Vehicles / machinery
  { key: 'fuel', division: 'vehicles', words: ['diesel', 'petrol', 'fuel', 'brandstof', 'unleaded', 'loodvry', '50ppm', '500ppm', 'ulp', 'lrp', 'paraffin', 'paraffien', 'litres diesel', 'gasoline', 'adblue'] },
  { key: 'oil', division: 'vehicles', words: ['oil', 'olie', 'lubricant', 'smeermiddel', 'grease', 'ghries', 'hydraulic', 'hidroulies', 'engine oil', 'enjinolie', 'gear oil', 'rataolie', 'coolant', 'koelmiddel', '15w40', '10w40', '5w30', 'transmission fluid', 'atf'] },
  { key: 'parts', division: 'vehicles', words: ['part', 'parts', 'onderdeel', 'onderdele', 'filter', 'bearing', 'laer', 'belt', 'v-belt', 'hose', 'battery', 'batterye', 'sparkplug', 'vonkprop', 'blade', 'lem', 'tine', 'tand', 'disc', 'skottel', 'nut', 'moer', 'bolt', 'bout', 'seal', 'seël', 'pump part', 'clutch', 'koppelaar', 'brake', 'rem', 'globe', 'bulb', 'fuse', 'smelter'] },
  { key: 'repairs', division: 'vehicles', words: ['repair', 'herstel', 'service', 'diens', 'labour charge', 'arbeidskoste', 'workshop', 'werkswinkel', 'mechanic', 'werktuigkundige', 'welding', 'sweis', 'overhaul', 'opknapping', 'callout', 'uitroep', 'machinery', 'masjinerie', 'tractor', 'trekker'] },
  { key: 'tyres', division: 'vehicles', words: ['tyre', 'tyres', 'tire', 'tires', 'band', 'bande', 'tube', 'binneband', 'puncture', 'pap band', 'wheel alignment', 'balancing', 'balansering'] },
  // Infrastructure
  { key: 'fencing', division: 'infrastructure', words: ['fence', 'fencing', 'heining', 'draad', 'wire', 'jackal proof', 'jakkalsproef', 'droppers', 'staanders', 'standards', 'pale', 'poles', 'gate', 'hek', 'barbed', 'doring', 'bonnox', 'veldspan', 'electric fence', 'elektriese heining', 'energiser', 'insulator', 'isolator', 'staples', 'krammetjies', 'straining', 'span'] },
  { key: 'water', division: 'infrastructure', words: ['water', 'pump', 'pomp', 'borehole', 'boorgat', 'trough', 'drinkbak', 'tank', 'dam', 'pipe', 'pyp', 'hdpe', 'pvc', 'valve', 'kraan', 'ball valve', 'vlotterklep', 'float valve', 'windmill', 'windpomp', 'solar pump', 'sonpomp', 'reservoir', 'jojo'] },
  { key: 'buildings', division: 'infrastructure', words: ['cement', 'sement', 'brick', 'stene', 'sand', 'stone', 'klip', 'roof', 'dak', 'ibr', 'zinc', 'sink', 'timber', 'hout', 'paint', 'verf', 'nails', 'spykers', 'shed', 'skuur', 'kraal', 'hardware', 'hardeware', 'build it', 'builders', 'plumbing', 'loodgieter', 'door', 'deur', 'window', 'venster'] },
  { key: 'electricity', division: 'infrastructure', words: ['electricity', 'elektrisiteit', 'eskom', 'prepaid', 'voorafbetaal', 'kwh', 'municipal', 'munisipaal', 'solar panel', 'sonpaneel', 'inverter', 'omsetter', 'generator', 'kragopwekker', 'cable', 'kabel', 'electrical', 'elektries'] },
  // Labour
  { key: 'wages', division: 'labour', words: ['wage', 'wages', 'loon', 'lone', 'salary', 'salaris', 'payroll', 'betaalstaat', 'uif', 'werkloosheid', 'paye', 'bonus', 'overtime', 'oortyd'] },
  { key: 'casual_labour', division: 'labour', words: ['casual', 'los arbeid', 'losarbeid', 'day labour', 'dagloon', 'day worker', 'dagwerker', 'piece work', 'stukwerk', 'temporary', 'tydelik', 'labour hire'] },
  // General / overheads
  { key: 'insurance', division: 'general', words: ['insurance', 'versekering', 'premium', 'premie', 'santam', 'mutual', 'oak', 'hollard', 'old mutual', 'crop insurance', 'oesversekering', 'policy', 'polis'] },
  { key: 'licences', division: 'general', words: ['licence', 'license', 'lisensie', 'registration', 'registrasie', 'fee', 'fees', 'fooi', 'fooie', 'membership', 'lidmaatskap', 'subscription', 'subskripsie', 'levy', 'heffing', 'bank charges', 'bankkoste', 'roadworthy', 'padwaardig', 'permit'] },
  { key: 'transport', division: 'general', words: ['transport', 'vervoer', 'freight', 'vrag', 'delivery', 'aflewering', 'courier', 'koerier', 'haulage', 'trucking', 'toll', 'tol', 'cartage'] },
  { key: 'office', division: 'general', words: ['office', 'kantoor', 'stationery', 'skryfbehoeftes', 'printer', 'paper', 'papier', 'airtime', 'lugtyd', 'data', 'telephone', 'telefoon', 'cellphone', 'selfoon', 'internet', 'postage', 'posgeld', 'accounting', 'rekenmeester', 'bookkeeping', 'software', 'ink'] },
  { key: 'other', division: 'general', words: [] },
  // Money received
  { key: 'wool', division: 'income', words: ['wool', 'wol', 'mohair', 'bkb', 'cape wools', 'wool sale', 'wolverkope', 'fleece', 'vag', 'micron', 'mikron', 'clip', 'skeersel'] },
  { key: 'livestock_sale', division: 'income', words: ['auction', 'vandisie', 'veiling', 'livestock sale', 'veeverkoping', 'abattoir', 'slagpale', 'carcass', 'karkas', 'lambs sold', 'slaughter', 'slag', 'feedlot', 'voerkraal'] },
  { key: 'crop_sale', division: 'income', words: ['grain', 'graan', 'silo', 'delivery note', 'afleweringsbrief', 'wheat sold', 'tons delivered', 'ton gelewer', 'canola delivered', 'grade', 'graad', 'protea', 'overberg agri grain', 'grain payment', 'graanbetaling'] },
  { key: 'other_income', division: 'income', words: [] },
]

/** Words on a slip that say money came in (an account sale, remittance, payout), not money going out. */
export const INCOME_WORDS = ['account sale', 'rekeningverkoop', 'remittance', 'betaaladvies', 'proceeds', 'opbrengs', 'nett proceeds', 'netto opbrengs', 'payout', 'uitbetaling', 'credit advice', 'kredietadvies', 'statement of sale', 'verkoopstaat', 'amount due to you', 'paid to you', 'aan u betaal', 'producer', 'produsent', 'seller', 'verkoper']

const BY_KEY = new Map(BUILT_INS.map((b) => [b.key, b]))
// Keys used before divisions existed.
const LEGACY: Record<string, string> = { labour: 'wages', machinery: 'repairs' }

export interface CustomCategory { id: string; division: string; name: string; deleted_at?: string | null }
export const customKey = (id: string) => `custom:${id}`
export const isCustom = (key: string) => key.startsWith('custom:')

/** The division a category belongs to (custom categories carry their own). */
export function divisionOf(key: string, custom: CustomCategory[] = []): Division {
  if (isCustom(key)) return (custom.find((c) => customKey(c.id) === key)?.division as Division) ?? 'general'
  return BY_KEY.get(LEGACY[key] ?? key)?.division ?? 'general'
}

/** Categories offered in a division: built-in first, then the farm's own (not deleted). */
export function categoriesIn(division: Division, custom: CustomCategory[] = []): string[] {
  return [
    ...BUILT_INS.filter((b) => b.division === division).map((b) => b.key),
    ...custom.filter((c) => c.division === division && !c.deleted_at).map((c) => customKey(c.id)),
  ]
}

/** A category's name: custom ones by their saved name (still shown after deleting, for old entries). */
export function categoryLabel(key: string, custom: CustomCategory[], t: (k: string) => string): string {
  if (isCustom(key)) return custom.find((c) => customKey(c.id) === key)?.name ?? t('rcCat_other')
  return t(`rcCat_${LEGACY[key] ?? key}`)
}

/** Which line of the yearly budget a cost counts under. */
export function budgetCategoryOf(category: string, division?: string | null, custom: CustomCategory[] = []): string {
  const key = LEGACY[category] ?? category
  const div = division ?? divisionOf(key, custom)
  if (div === 'crops') return 'crop_inputs'
  if (div === 'labour') return 'labour'
  if (div === 'vehicles') return 'fuel'
  if (div === 'infrastructure') return 'overheads'
  if (div === 'livestock') {
    if (key === 'feed' || key === 'lick') return 'feed'
    if (key === 'shearing') return 'labour'
    if (['vet', 'dosing', 'vaccines', 'ear_tags'].includes(key)) return 'vet'
    return 'other'
  }
  if (key === 'insurance') return 'insurance'
  if (key === 'other') return 'other'
  return 'overheads'
}

/** Which group of the season cost report a cost counts under. */
export function reportCategoryOf(category: string, division?: string | null, custom: CustomCategory[] = []): string {
  const key = LEGACY[category] ?? category
  const div = division ?? divisionOf(key, custom)
  if (div === 'crops') {
    if (key === 'seed') return 'seed'
    if (key === 'fertiliser' || key === 'lime') return 'fertiliser'
    if (['herbicide', 'pesticide', 'fungicide'].includes(key)) return 'spray'
    if (key === 'contract_work') return 'fieldwork'
    return 'other'
  }
  if (div === 'vehicles') return key === 'fuel' || key === 'oil' ? 'fuel' : 'machinery'
  if (div === 'labour') return 'labour'
  if (div === 'livestock') return 'livestock'
  if (div === 'infrastructure') return 'infrastructure'
  return 'other'
}

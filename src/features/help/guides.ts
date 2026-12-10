// The How to use guides: groups (as on the menu) and step-by-step guides, in English and Afrikaans.
// Pictures live in public/help/<shot>.webp and are made by the test browser with the made-up Reference farm
// (.claude/skills/test-in-browser/help-shots.json + make-help-images.py): the thing to tap is circled with the step number.
import type { Area } from '../../farm/FarmProvider'

export interface Words { en: string; af: string }
export interface Step extends Words { shot?: string }
export type GroupId = 'start' | 'farm' | 'animals' | 'money' | 'people' | 'more'

export interface HelpGroup { id: GroupId; emoji: string; title: Words; about: Words; ownerOnly?: boolean }
export interface Guide {
  id: string
  group: GroupId
  emoji: string
  title: Words
  summary: Words
  /** How to get there on a phone, and on a computer when it differs. */
  where: Words
  whereComputer?: Words
  /** The screen the "Open" button goes to. */
  to?: string
  ownerOnly?: boolean
  area?: Area
  steps: Step[]
  /** Extra words people may search for. */
  keywords?: string
}

const w = (en: string, af: string): Words => ({ en, af })
const s = (en: string, af: string, shot?: string): Step => ({ en, af, shot })

export const HELP_GROUPS: HelpGroup[] = [
  { id: 'start', emoji: '🧭', title: w('Getting started', 'Om te begin'), about: w('Find your way around, the ➕ button, language and working without signal.', 'Kry jou pad, die ➕-knoppie, taal en werk sonder sein.') },
  { id: 'farm', emoji: '🌾', title: w('Farm', 'Plaas'), about: w('Home, the map, fields and camps, sprays and crops, water, rain, weather and predictions.', 'Tuis, die kaart, lande en kampe, spuite en gewasse, water, reën, weer en voorspellings.') },
  { id: 'animals', emoji: '🐑', title: w('Animals', 'Diere'), about: w('Flocks and herds, doses and vaccinations, lambing and shearing, counts, grazing and minerals.', 'Troppe en kuddes, doserings en entings, lam en skeer, tellings, weiding en minerale.') },
  { id: 'money', emoji: '💰', title: w('Money', 'Geld'), about: w('Receipts, invoices, payroll, bank, budget, reports, tax year and the accountant export. Owners only.', 'Strokies, fakture, betaalstaat, bank, begroting, verslae, belastingjaar en uitvoer vir die rekenmeester. Net eienaars.'), ownerOnly: true },
  { id: 'people', emoji: '👷', title: w('People', 'Mense'), about: w('Adding workers, invites, the work schedule, leave and messages.', 'Werkers byvoeg, uitnodigings, die werkrooster, verlof en boodskappe.') },
  { id: 'more', emoji: '📦', title: w('More', 'Meer'), about: w('The store, tractors and fuel, map pins and settings.', 'Die stoor, trekkers en brandstof, kaartspelde en instellings.') },
]

export const GUIDES: Guide[] = [
  // ---------- Getting started ----------
  {
    id: 'find-your-way', group: 'start', emoji: '🧭', title: w('Find your way around', 'Kry jou pad'),
    summary: w('The bottom bar, the Menu and switching farms.', 'Die onderste balk, die Kieslys en tussen plase wissel.'),
    where: w('Everywhere: bottom bar and ☰ Menu (top right)', 'Oral: onderste balk en ☰ Kieslys (regs bo)'),
    whereComputer: w('The green menu on the left shows everything', 'Die groen kieslys links wys alles'),
    to: '/menu', keywords: 'menu navigate find where bottom bar',
    steps: [
      s('The bar at the bottom takes you to the places you use most: Home, Map, Fields and Animals. The round ➕ in the middle records something quickly.', 'Die balk onder neem jou na die plekke wat jy die meeste gebruik: Tuis, Kaart, Lande en Diere. Die ronde ➕ in die middel teken vinnig iets aan.', 'nav-bottom'),
      s('Everything else is in the Menu: tap ☰ at the top right (on Home it sits on the farm photo).', 'Alles anders is in die Kieslys: tik ☰ regs bo (op Tuis is dit op die plaasfoto).', 'nav-menu'),
      s('The Menu is split into groups: Farm, Animals, Money (owners), People and More. Tap a tile to open it.', 'Die Kieslys is in groepe verdeel: Plaas, Diere, Geld (eienaars), Mense en Meer. Tik ’n teël om dit oop te maak.', 'nav-menupage'),
      s('Have more than one farm? Tap the farm name at the top left to switch.', 'Het jy meer as een plaas? Tik die plaasnaam links bo om te wissel.', 'nav-farm'),
      s('On a computer the green menu on the left shows every group all the time, and the map gets a list of fields on the right.', 'Op ’n rekenaar wys die groen kieslys links altyd elke groep, en die kaart kry ’n lys lande aan die regterkant.', 'fy-pc'),
    ],
  },
  {
    id: 'quick-add', group: 'start', emoji: '➕', title: w('Record something fast (➕)', 'Teken vinnig iets aan (➕)'),
    summary: w('A spray, fertiliser, harvest, animal event, rain, fuel or pin in a few taps.', '’n Spuit, kunsmis, oes, diergebeurtenis, reën, brandstof of speld in ’n paar tikke.'),
    where: w('The round ➕ in the bottom bar', 'Die ronde ➕ in die onderste balk'),
    whereComputer: w('+ Add at the top of the green menu', '+ Voeg by bo-aan die groen kieslys'),
    keywords: 'add quick record new plus',
    steps: [
      s('Tap the round ➕ in the bottom bar.', 'Tik die ronde ➕ in die onderste balk.', 'add-fab'),
      s('Choose what you want to record: spray, fertiliser, harvest, planting, other work, reminder, animal event, rain, fuel or a pin.', 'Kies wat jy wil aanteken: spuit, kunsmis, oes, plant, ander werk, herinnering, diergebeurtenis, reën, brandstof of ’n speld.', 'add-sheet'),
      s('Choose the field (or the flock/herd for animals). The form opens with the field already filled in.', 'Kies die land (of die trop/kudde vir diere). Die vorm maak oop met die land reeds ingevul.', 'qa-pick'),
      s('Fill in what you know and tap Save. No signal? It is kept on the phone and sent when signal returns.', 'Vul in wat jy weet en tik Stoor. Geen sein nie? Dit word op die foon gehou en gestuur wanneer daar weer sein is.', 'qa-save'),
    ],
  },
  {
    id: 'language', group: 'start', emoji: '🗣️', title: w('Language and date format', 'Taal en datumformaat'),
    summary: w('Switch between English and Afrikaans, and choose how dates look.', 'Wissel tussen Engels en Afrikaans, en kies hoe datums lyk.'),
    where: w('Menu → ⚙️ Settings', 'Kieslys → ⚙️ Instellings'), to: '/settings', keywords: 'afrikaans english taal date',
    steps: [
      s('Open Settings and tap English or Afrikaans. Every screen changes at once; each person chooses for their own phone.', 'Maak Instellings oop en tik Engels of Afrikaans. Elke skerm verander dadelik; elkeen kies vir hul eie foon.', 'set-lang'),
      s('Under Date format choose 31/03/2027, 31 Mar 2027 or 2027-03-31. Tapping a date box still opens the calendar.', 'Kies onder Datumformaat 31/03/2027, 31 Mrt 2027 of 2027-03-31. As jy op ’n datumblokkie tik, maak die kalender steeds oop.', 'set-date'),
    ],
  },
  {
    id: 'offline-voice', group: 'start', emoji: '📶', title: w('No signal, and speaking notes', 'Geen sein nie, en notas inpraat'),
    summary: w('The app works in the land without signal, and you can talk instead of type.', 'Die app werk in die land sonder sein, en jy kan praat in plaas van tik.'),
    where: w('Works everywhere in the app', 'Werk oral in die app'), keywords: 'offline signal voice microphone speak',
    steps: [
      s('Without signal the app still opens with the last farm information it saw. A bar at the top says you are offline.', 'Sonder sein maak die app steeds oop met die laaste plaasinligting wat dit gesien het. ’n Balk bo sê jy is sonder sein.', 'off-bar'),
      s('Anything you save without signal waits on the phone (⏳ shows how many) and is sent by itself when signal returns. Do not log out while things are waiting.', 'Enigiets wat jy sonder sein stoor, wag op die foon (⏳ wys hoeveel) en word self gestuur wanneer daar weer sein is. Moenie uitteken terwyl goed nog wag nie.', 'off-wait'),
      s('Every notes box has a 🎤 button: tap it and speak in English or Afrikaans; the words are typed for you.', 'Elke notablokkie het ’n 🎤-knoppie: tik dit en praat in Engels of Afrikaans; die woorde word vir jou getik.', 'off-mic'),
      s('Add the app to your home screen (Share or ⋮ → Add to Home Screen) so it opens like a normal app.', 'Voeg die app by jou tuisskerm (Deel of ⋮ → Voeg by tuisskerm) sodat dit soos ’n gewone app oopmaak.', 'off-home'),
    ],
  },

  // ---------- Farm ----------
  {
    id: 'home', group: 'farm', emoji: '🏠', title: w('Home: today’s jobs', 'Tuis: vandag se take'),
    summary: w('Jobs to do, weather, alerts and the farm photo.', 'Take om te doen, weer, waarskuwings en die plaasfoto.'),
    where: w('Bottom bar → 🏠 Home', 'Onderste balk → 🏠 Tuis'), whereComputer: w('Green menu → Farm → Home', 'Groen kieslys → Plaas → Tuis'), to: '/', keywords: 'tasks jobs today tick done',
    steps: [
      s('Home shows the jobs that are due. Tick a job when it is done; it moves to Completed jobs (untick to reopen it).', 'Tuis wys die take wat moet gebeur. Merk ’n taak af wanneer dit klaar is; dit skuif na Voltooide take (haal die merk af om dit weer oop te maak).', 'home-jobs'),
      s('Home shows overdue jobs and the next 2 weeks; tap Show all tasks for the rest. Tap ✕ next to a job that was missed or isn’t needed, or Clear all missed to clear every overdue one. Cleared jobs go to Completed jobs, where you can put one back.', 'Tuis wys agterstallige take en die volgende 2 weke; tik Wys alle take vir die res. Tik ✕ langs ’n taak wat gemis is of nie nodig is nie, of Vee alle gemiste uit om al die agterstallige uit te vee. Uitgeveede take gaan na Klaar take, waar jy een kan terugsit.', 'home-clear'),
      s('The farm photo at the top has the Menu (☰) and, for owners, the 🧾 receipt button. Change the photo in Settings → 🏡 Farm.', 'Die plaasfoto bo het die Kieslys (☰) en, vir eienaars, die 🧾-strokie-knoppie. Verander die foto in Instellings → 🏡 Plaas.', 'home-banner'),
      s('Scroll down for the weather, alerts (late doses, low stock) and what is planned.', 'Rol af vir die weer, waarskuwings (laat doserings, min voorraad) en wat beplan is.', 'home-weather'),
    ],
  },
  {
    id: 'tasks', group: 'farm', emoji: '📅', title: w('Tasks and calendar', 'Take en kalender'),
    summary: w('See every task on a calendar, add a task, with or without a date.', 'Sien elke taak op ’n kalender, voeg ’n taak by, met of sonder ’n datum.'),
    where: w('Home → Tasks → 📅 Calendar, or Menu → 📅 Tasks and calendar', 'Tuis → Take → 📅 Kalender, of Kieslys → 📅 Take en kalender'),
    whereComputer: w('Green menu → Farm → Tasks and calendar', 'Groen kieslys → Plaas → Take en kalender'), to: '/tasks', keywords: 'tasks calendar day morning afternoon todo to do clash double',
    steps: [
      s('The calendar shows how many tasks each day has. Tap a day to see its tasks underneath; tick one when it is done or tap ✕ to clear it.', 'Die kalender wys hoeveel take elke dag het. Tik ’n dag om sy take onder te sien; merk een af as dit klaar is of tik ✕ om dit uit te vee.', 'tk-day'),
      s('Tap + Add task. Type what needs doing, then pick a date and Any time, Morning or Afternoon. Tick No date for something that just needs doing some time.', 'Tik + Voeg taak by. Tik wat gedoen moet word, kies dan ’n datum en Enige tyd, Oggend of Middag. Merk Geen datum vir iets wat net een of ander tyd gedoen moet word.', 'tk-cal'),
      s('If that day already has a task, a yellow box lists it. Tap Move to the next free day, choose the free morning or afternoon, or Keep both on this day.', 'As daardie dag reeds ’n taak het, wys ’n geel blokkie dit. Tik Skuif na die volgende vry dag, kies die vry oggend of middag, of Hou albei op hierdie dag.', 'tk-warn'),
      s('Tap Open this day › to see that day on its own page: every task in full, ‹ › to step to the day before or after, and + Add a task on this day. On a computer each day in the calendar shows its task headlines; tap a day and it opens bigger.', 'Tik Maak hierdie dag oop › om daardie dag op sy eie bladsy te sien: elke taak volledig, ‹ › om na die vorige of volgende dag te gaan, en + Voeg ’n taak op hierdie dag by. Op ’n rekenaar wys elke dag in die kalender sy take se opskrifte; tik ’n dag en dit maak groter oop.'),
      s('Tasks without a date are listed under To do at the bottom.', 'Take sonder ’n datum staan onder Om te doen heel onder.', 'tk-todo'),
    ],
  },
  {
    id: 'map-draw', group: 'farm', emoji: '✏️', title: w('Draw a field or camp on the map', '’n Land of kamp op die kaart teken'),
    summary: w('Draw the outline so the app knows the size and can show it on the map.', 'Teken die grens sodat die app die grootte ken en dit op die kaart kan wys.'),
    where: w('Bottom bar → 🗺 Map → ✎ Draw outline', 'Onderste balk → 🗺 Kaart → ✎ Teken grens'), to: '/map', ownerOnly: true, area: 'map', keywords: 'outline boundary draw edit hectares',
    steps: [
      s('Open the Map and tap ✎ Draw outline.', 'Maak die Kaart oop en tik ✎ Teken grens.', 'map-draw'),
      s('Tap the corners of the field one by one. Tap the first corner again to finish.', 'Tik die hoeke van die land een vir een. Tik weer op die eerste hoek om klaar te maak.', 'map-corners'),
      s('Choose which field or camp it is (or make a new one) and save. The size in hectares is worked out for you.', 'Kies watter land of kamp dit is (of maak ’n nuwe een) en stoor. Die grootte in hektaar word vir jou uitgewerk.', 'map-save'),
      s('To fix an outline later: tap the field on the map → Edit outline. Drag dots, use Remove dots / Fewer dots, or Cut out an area you cannot use (trees, vlei).', 'Om ’n grens later reg te maak: tik die land op die kaart → Wysig grens. Sleep kolletjies, gebruik Verwyder kolletjies / Minder kolletjies, of Sny ’n stuk uit wat jy nie kan gebruik nie (bome, vlei).', 'map-field'),
    ],
  },
  {
    id: 'map-layers', group: 'farm', emoji: '🗺️', title: w('Map layers: greenness, water, geology', 'Kaartlae: groenheid, water, geologie'),
    summary: w('Show crop greenness and weak spots, water pipes and tanks, and other layers on the map.', 'Wys gewasgroenheid en swak kolle, waterpype en tenks, en ander lae op die kaart.'),
    where: w('Map → 🗺 Layers', 'Kaart → 🗺 Lae'), to: '/map', area: 'map', keywords: 'layers greenness ndvi weak spots satellite live recent true colour water geology',
    steps: [
      s('On the Map tap 🗺 Layers.', 'Tik 🗺 Lae op die Kaart.', 'map-layers'),
      s('Tick what you want to see, for example 🌱 Crop greenness or Water. Close the list to look at the map.', 'Merk wat jy wil sien, byvoorbeeld 🌱 Gewasgroenheid of Water. Maak die lys toe om na die kaart te kyk.', 'map-layersheet'),
      s('With Crop greenness on, the card at the bottom has a date slider: slide or tap ‹ › to see an earlier satellite picture of the whole farm, with the crop health bar for that day. Switch between Greenness and Weak spots (parts weaker than the rest of that field). Grey is cloud. New pictures are fetched every week.', 'Met Gewasgroenheid aan het die kaart onder ’n datumskuifbalk: skuif of tik ‹ › om ’n vroeër satellietfoto van die hele plaas te sien, met die gewasgesondheidsbalk vir daardie dag. Wissel tussen Groenheid en Swak kolle (dele swakker as die res van daardie land). Grys is wolke. Nuwe foto’s word elke week gehaal.', 'map-green'),
      s('Tick 🛰 Live satellite (recent) to see the newest clear satellite picture of the farm, a few days old. It is blurrier than the normal photo (10 m squares) but shows this week: harvested lands, green lands, full dams. The date is shown top left.', 'Merk 🛰 Lewendige satelliet (onlangs) om die nuutste helder satellietfoto van die plaas te sien, ’n paar dae oud. Dit is vaer as die gewone foto (10 m-blokkies) maar wys hierdie week: geoeste lande, groen lande, vol damme. Die datum wys links bo.', 'map-live'),
      s('Tap any field to see its name, size and latest greenness, and open its details.', 'Tik enige land om sy naam, grootte en jongste groenheid te sien, en sy besonderhede oop te maak.', 'map-field'),
    ],
  },
  {
    id: 'map-pin', group: 'farm', emoji: '📍', title: w('Pin a problem on the map', '’n Probleem op die kaart vasspeld'),
    summary: w('Broken fence, erosion, weeds, a leak: pin it where it is.', 'Stukkende heining, erosie, onkruid, ’n lek: speld dit vas waar dit is.'),
    where: w('Map → 📍 Add a pin', 'Kaart → 📍 Voeg ’n speld by'), to: '/map', area: 'map', keywords: 'pin fence erosion weeds problem',
    steps: [
      s('On the Map tap 📍 Add a pin.', 'Tik 📍 Voeg ’n speld by op die Kaart.', 'map-pin'),
      s('Tap the place on the map (or use ◎ My location when you stand there).', 'Tik die plek op die kaart (of gebruik ◎ My ligging as jy daar staan).', 'pin-place'),
      s('Choose what it is, add a note or photo and save. All pins are listed under Menu → Map pins, where you mark them as dealt with.', 'Kies wat dit is, voeg ’n nota of foto by en stoor. Alle spelde is gelys onder Kieslys → Kaartspelde, waar jy hulle as afgehandel merk.', 'pin-save'),
    ],
  },
  {
    id: 'spray', group: 'farm', emoji: '💧', title: w('Record a spray', '’n Spuit aanteken'),
    summary: w('Product, rate, total used, cost and the wind and weather at the time.', 'Produk, dosis, totaal gebruik, koste en die wind en weer op daardie tyd.'),
    where: w('Fields → the field → Sprays → + Add (or ➕ → Spray)', 'Lande → die land → Spuite → + Voeg by (of ➕ → Spuit)'), to: '/land', area: 'fields', keywords: 'spray herbicide chemical wind withholding template',
    steps: [
      s('Open Fields and tap the field.', 'Maak Lande oop en tik die land.', 'land-list'),
      s('Under Sprays tap + Add.', 'Tik + Voeg by onder Spuite.', 'field-spray'),
      s('Use a 📋 template if you saved one (it fills in the products), or choose the product from the store.', 'Gebruik ’n 📋 sjabloon as jy een gestoor het (dit vul die produkte in), of kies die produk uit die stoor.', 'spray-form'),
      s('Type the rate per hectare; the total is worked out from the field size. Add the price to get the cost.', 'Tik die dosis per hektaar; die totaal word uit die landgrootte uitgewerk. Voeg die prys by om die koste te kry.', 'spray-rate'),
      s('The wind, temperature and humidity are filled in from the weather for that time (kept for 2 days). Check them, add notes and tap Save. Tap ＋ Save as template to reuse it next time.', 'Die wind, temperatuur en humiditeit word ingevul uit die weer vir daardie tyd (2 dae gehou). Kontroleer dit, voeg notas by en tik Stoor. Tik ＋ Stoor as sjabloon om dit volgende keer weer te gebruik.', 'spray-wind'),
    ],
  },
  {
    id: 'crop-records', group: 'farm', emoji: '🌾', title: w('Planting, fertiliser and harvest', 'Plant, kunsmis en oes'),
    summary: w('What is planted, fertiliser put on, and tons harvested, per field and season.', 'Wat geplant is, kunsmis gegee, en ton geoes, per land en seisoen.'),
    where: w('Fields → the field', 'Lande → die land'), to: '/land', area: 'fields', keywords: 'plant seed fertiliser harvest yield tons season',
    steps: [
      s('Open Fields and tap the field.', 'Maak Lande oop en tik die land.', 'land-list'),
      s('Choose Planted for harvest or Grazing at the top, then tap Crop planted to set the crop, date and seed.', 'Kies Geplant vir oes of Weiding bo, en tik dan Gewas geplant om die gewas, datum en saad te stel.', 'field-crop'),
      s('Fertiliser, Other work and Harvest each have their own + Add.', 'Kunsmis, Ander werk en Oes het elk hul eie + Voeg by.', 'field-fert'),
      s('Fill in the form and Save. Season totals, cost per hectare and the season history at the bottom update by themselves.', 'Vul die vorm in en Stoor. Seisoentotale, koste per hektaar en die seisoengeskiedenis onder werk self by.', 'cr-save'),
      s('Add reminders for the field (spray, fertilise, plant…) at the bottom; they show on Home when due.', 'Voeg herinneringe vir die land by (spuit, bemes, plant…) onder; hulle wys op Tuis wanneer dit tyd is.', 'field-remind'),
    ],
  },
  {
    id: 'crop-health', group: 'farm', emoji: '🛰️', title: w('Crop health from the satellite', 'Gewasgesondheid van die satelliet'),
    summary: w('See how green a field is, where it is weaker, and its greenness through the season.', 'Sien hoe groen ’n land is, waar dit swakker is, en sy groenheid deur die seisoen.'),
    where: w('Fields → the field → Crop health', 'Lande → die land → Gewasgesondheid'), to: '/land', area: 'fields', keywords: 'ndvi satellite greenness zones nitrogen',
    steps: [
      s('Open the field and scroll to Crop health.', 'Maak die land oop en rol na Gewasgesondheid.', 'field-health'),
      s('Tap to check: the newest clear satellite picture is read (free, every few days). You see a greenness map and the field split into weaker, average and stronger zones.', 'Tik om te kontroleer: die nuutste helder satellietfoto word gelees (gratis, elke paar dae). Jy sien ’n groenheidskaart en die land in swakker, gemiddelde en sterker sones verdeel.', 'ch-check'),
      s('Through the season shows a line of greenness for every clear picture. Fill in from the satellite fills the last 8 months.', 'Deur die seisoen wys ’n lyn van groenheid vir elke helder foto. Vul in van die satelliet vul die laaste 8 maande in.', 'ch-season'),
      s('Use it to know where to look. Check the land yourself and ask the agronomist before changing rates.', 'Gebruik dit om te weet waar om te kyk. Gaan kyk self en vra die agronoom voordat jy dosisse verander.', 'ch-zones'),
    ],
  },
  {
    id: 'soil-test', group: 'farm', emoji: '🧪', title: w('Soil test and fertiliser starting point', 'Grondontleding en kunsmis-beginpunt'),
    summary: w('Type in the lab results; see N, P, K and lime as a starting point.', 'Tik die laboratoriumuitslae in; sien N, P, K en kalk as ’n beginpunt.'),
    where: w('Fields → the field → Soil test', 'Lande → die land → Grondontleding'), to: '/land', ownerOnly: true, area: 'fields', keywords: 'soil lab ph lime nitrogen phosphorus potassium',
    steps: [
      s('Open the field and scroll to Soil test.', 'Maak die land oop en rol na Grondontleding.', 'field-soil'),
      s('Add the lab results: pH, phosphorus, potassium, carbon and clay (more under the fold).', 'Voeg die laboratoriumuitslae by: pH, fosfor, kalium, koolstof en klei (meer onder die vou).', 'soil-form'),
      s('Choose the crop and target yield to see a starting point for N, P, K and lime. Check it with your agronomist.', 'Kies die gewas en teikenopbrengs om ’n beginpunt vir N, P, K en kalk te sien. Kontroleer dit met jou agronoom.', 'soil-advice'),
    ],
  },
  {
    id: 'trace', group: 'farm', emoji: '🛰', title: w('Trace field outlines from the satellite', 'Landgrense van die satelliet natrek'),
    summary: w('Let the app suggest better outlines from satellite pictures.', 'Laat die app beter grense uit satellietfoto’s voorstel.'),
    where: w('Fields → 🛰 Trace fields from the satellite', 'Lande → 🛰 Trek lande van die satelliet na'), to: '/land/trace', ownerOnly: true, area: 'fields', keywords: 'trace outline satellite boundary',
    steps: [
      s('On Fields tap 🛰 Trace fields from the satellite (or 🛰 on one field’s page).', 'Tik 🛰 Trek lande van die satelliet na op Lande (of 🛰 op een land se bladsy).', 'land-trace'),
      s('Wait while a few clear pictures load (they are free; use Wi-Fi if you can).', 'Wag terwyl ’n paar helder foto’s laai (hulle is gratis; gebruik Wi-Fi as jy kan).', 'trace-wait'),
      s('Each field shows Sure, Fairly sure or Not sure. Tick the ones you want and save. Undo is there if it looks wrong. Outlines you fixed by hand are left alone.', 'Elke land wys Seker, Taamlik seker of Nie seker nie. Merk die wat jy wil hê en stoor. Ontdoen is daar as dit verkeerd lyk. Grense wat jy met die hand reggemaak het, word gelos.', 'trace-res'),
    ],
  },
  {
    id: 'plant-check', group: 'farm', emoji: '🔍', title: w('Check a sick plant from a photo', '’n Siek plant uit ’n foto nagaan'),
    summary: w('Take a photo; see what it could be and what to check.', 'Neem ’n foto; sien wat dit kan wees en wat om na te gaan.'),
    where: w('Menu → Farm → 🔍 Plant checks', 'Kieslys → Plaas → 🔍 Plantkontroles'), to: '/plant-check/history', area: 'fields', keywords: 'disease photo sick plant pest',
    steps: [
      s('Tap 🔍 Check a sick plant.', 'Tik 🔍 Gaan ’n siek plant na.', 'pc-start'),
      s('Take up to 3 photos close up. The field is found from where you stand; choose the crop and growth stage.', 'Neem tot 3 foto’s van naby. Die land word gevind uit waar jy staan; kies die gewas en groeistadium.', 'pc-photo'),
      s('Tap What could it be? You get up to 3 possible causes with how sure, the signs and what to check.', 'Tik Wat kan dit wees? Jy kry tot 3 moontlike oorsake met hoe seker, die tekens en wat om na te gaan.', 'pc-ask'),
      s('Choose the one that fits (or type your own), how bad it is, and save. Ask your agronomist before you spray.', 'Kies die een wat pas (of tik jou eie), hoe erg dit is, en stoor. Vra jou agronoom voor jy spuit.', 'pc-pick'),
    ],
  },
  {
    id: 'water', group: 'farm', emoji: '💧', title: w('Water: points, pipes and levels', 'Water: punte, pype en vlakke'),
    summary: w('Boreholes, tanks, troughs, valves and pipes on one map, with how full they are.', 'Boorgate, tenks, krippe, kleppe en pype op een kaart, met hoe vol hulle is.'),
    where: w('Menu → Farm → 💧 Water', 'Kieslys → Plaas → 💧 Water'), to: '/water', area: 'water', keywords: 'water borehole tank pipe valve trough dam level',
    steps: [
      s('Tap + Water point, then tap the place on the map and fill in what it is (borehole, tank, trough, valve…).', 'Tik + Waterpunt, tik dan die plek op die kaart en vul in wat dit is (boorgat, tenk, krip, klep…).', 'water-add'),
      s('Tap + Pipe and tap along the pipe’s route; start and end on a water point and it joins on. Add the size and material.', 'Tik + Pyp en tik langs die pyp se roete; begin en eindig op ’n waterpunt en dit sluit aan. Voeg die grootte en materiaal by.', 'water-pipe'),
      s('⛰️ Will water flow? checks the height along a pipe or route: runs by itself, or needs a pump.', '⛰️ Sal water vloei? toets die hoogte langs ’n pyp of roete: loop self, of het ’n pomp nodig.', 'water-flow'),
      s('Tap a tank or dam to record how full it is, or write a "How it works" note for a valve.', 'Tik ’n tenk of dam om aan te teken hoe vol dit is, of skryf ’n "Hoe dit werk"-nota vir ’n klep.', 'water-tank'),
    ],
  },
  {
    id: 'rain', group: 'farm', emoji: '🌧️', title: w('Record rain', 'Reën aanteken'),
    summary: w('Read the gauge and add it; see totals for the week, month and year.', 'Lees die meter en voeg dit by; sien totale vir die week, maand en jaar.'),
    where: w('Menu → Farm → 🌧️ Rain gauge (or ➕ → Rain)', 'Kieslys → Plaas → 🌧️ Reënmeter (of ➕ → Reën)'), to: '/rain', area: 'rain', keywords: 'rain gauge mm',
    steps: [
      s('Type the millimetres (today’s date is filled in; change it if needed).', 'Tik die millimeter (vandag se datum is ingevul; verander dit as nodig).', 'rain-form'),
      s('Choose the gauge if you have more than one, and tap Save. Readings and totals show below.', 'Kies die meter as jy meer as een het, en tik Stoor. Lesings en totale wys onder.', 'rain-save'),
    ],
  },
  {
    id: 'weather', group: 'farm', emoji: '⛅', title: w('Weather and spray conditions', 'Weer en spuittoestande'),
    summary: w('The forecast for the farm, with wind for spraying.', 'Die voorspelling vir die plaas, met wind vir spuit.'),
    where: w('Menu → Farm → ⛅ Weather', 'Kieslys → Plaas → ⛅ Weer'), to: '/weather', area: 'weather', keywords: 'forecast wind rain temperature',
    steps: [
      s('The Weather page shows the coming days and hours for your farm: rain, temperature and wind.', 'Die Weer-bladsy wys die komende dae en ure vir jou plaas: reën, temperatuur en wind.', 'wx-days'),
      s('Use the hourly wind to plan sprays. When you record a spray the conditions are filled in for you.', 'Gebruik die uurlikse wind om spuite te beplan. Wanneer jy ’n spuit aanteken, word die toestande vir jou ingevul.', 'wx-wind'),
    ],
  },
  {
    id: 'outlook', group: 'farm', emoji: '🔮', title: w('Predictions', 'Voorspellings'),
    summary: w('Likely rain, prices and the calendar for the year, as ranges.', 'Waarskynlike reën, pryse en die kalender vir die jaar, as reekse.'),
    where: w('Menu → Farm → 🔮 Predictions', 'Kieslys → Plaas → 🔮 Voorspellings'), to: '/outlook', area: 'outlook', keywords: 'predict outlook price el nino',
    steps: [
      s('Choose the year. The summary shows likely rain and prices as ranges, from history and outlooks.', 'Kies die jaar. Die opsomming wys waarskynlike reën en pryse as reekse, uit geskiedenis en vooruitskattings.', 'outlook'),
      s('The more rain you record, the better the predictions fit your own farm. They are not promises: use your own judgement.', 'Hoe meer reën jy aanteken, hoe beter pas die voorspellings by jou eie plaas. Dit is nie beloftes nie: gebruik jou eie oordeel.', 'ol-tip'),
    ],
  },

  // ---------- Animals ----------
  {
    id: 'add-group', group: 'animals', emoji: '🐑', title: w('Add a flock or herd', '’n Trop of kudde byvoeg'),
    summary: w('Groups of sheep or cattle with how many, breed, tag and where they graze.', 'Groepe skape of beeste met hoeveel, ras, merk en waar hulle wei.'),
    where: w('Bottom bar → 🐑 Animals → + Add group', 'Onderste balk → 🐑 Diere → + Voeg groep by'), to: '/livestock', area: 'animals', keywords: 'flock herd group sheep cattle',
    steps: [
      s('Open Animals and tap + Add group.', 'Maak Diere oop en tik + Voeg groep by.', 'ls-add'),
      s('Choose sheep or cattle, give it a name, the kind (ewes, rams, lambs…), the number of animals, breed and tag. Choose the camp or field where they graze and Save.', 'Kies skape of beeste, gee dit ’n naam, die soort (ooie, ramme, lammers…), die aantal diere, ras en merk. Kies die kamp of land waar hulle wei en Stoor.', 'ls-form'),
      s('Tap the group in the list to open it any time.', 'Tik die groep in die lys om dit enige tyd oop te maak.', 'ls-group'),
    ],
  },
  {
    id: 'animal-event', group: 'animals', emoji: '💉', title: w('Doses, vaccinations, births and sales', 'Doserings, entings, geboortes en verkope'),
    summary: w('Record what happened to a group; see which doses are due.', 'Teken aan wat met ’n groep gebeur het; sien watter doserings uitstaan.'),
    where: w('Animals → the group → + Record event (or ➕ → Animal event)', 'Diere → die groep → + Teken gebeurtenis aan (of ➕ → Diergebeurtenis)'), to: '/livestock', area: 'animals', keywords: 'dose dosing vaccinate vaccination birth death sale weigh',
    steps: [
      s('Open Animals and tap the group.', 'Maak Diere oop en tik die groep.', 'ls-group'),
      s('Tap + Record event and choose what happened: birth, vaccination, dosing, weighing, moved, sale, death or other.', 'Tik + Teken gebeurtenis aan en kies wat gebeur het: geboorte, enting, dosering, weeg, geskuif, verkoop, dood of ander.', 'grp-event'),
      s('Use a 📋 template for doses you give often; it also sets when the next dose is due. Save.', 'Gebruik ’n 📋 sjabloon vir doserings wat jy gereeld gee; dit stel ook wanneer die volgende dosering moet gebeur. Stoor.', 'ev-tpl'),
      s('Doses due on the Animals page lists the next dose per flock; late ones are red.', 'Doserings wat uitstaan op die Diere-bladsy wys die volgende dosering per trop; laat een is rooi.', 'ls-doses'),
    ],
  },
  {
    id: 'breeding', group: 'animals', emoji: '🐏', title: w('Plan mating, lambing and shearing', 'Beplan paring, lam en skeer'),
    summary: w('Set the joining dates; the lambing or calving window is worked out.', 'Stel die paringsdatums; die lam- of kalfvenster word uitgewerk.'),
    where: w('Animals → the group → Breeding / Shearing → + Add', 'Diere → die groep → Teling / Skeer → + Voeg by'), to: '/livestock', area: 'animals', keywords: 'mating joining lambing calving shearing rams',
    steps: [
      s('Open the group. Under Breeding tap + Add and fill in when the rams or bulls go in and come out. The lambing or calving window is shown.', 'Maak die groep oop. Tik + Voeg by onder Teling en vul in wanneer die ramme of bulle ingaan en uitkom. Die lam- of kalfvenster word gewys.', 'grp-breed'),
      s('Under Shearing tap + Add and set the planned date. Both show on the Animals calendar and as reminders.', 'Tik + Voeg by onder Skeer en stel die beplande datum. Albei wys op die Diere-kalender en as herinneringe.', 'grp-shear'),
    ],
  },
  {
    id: 'head-count', group: 'animals', emoji: '🔢', title: w('Count animals', 'Diere tel'),
    summary: w('Record a head count and see if any are missing.', 'Teken ’n telling aan en sien of daar enige makeer.'),
    where: w('Animals → the group → Head count → + Count', 'Diere → die groep → Telling → + Tel'), to: '/livestock', area: 'animals', keywords: 'count missing head',
    steps: [
      s('Open the group and under 🔢 Head count tap + Count.', 'Maak die groep oop en tik + Tel onder 🔢 Telling.', 'grp-count'),
      s('Type how many you counted and where. If it is fewer than expected, the app shows how many are missing.', 'Tik hoeveel jy getel het en waar. As dit minder is as verwag, wys die app hoeveel makeer.', 'hc-form'),
    ],
  },
  {
    id: 'grazing', group: 'animals', emoji: '🌿', title: w('Grazing and minerals', 'Weiding en minerale'),
    summary: w('Pasture test results turned into lick and mineral suggestions.', 'Weidingtoetsuitslae omgesit in lek- en mineraalvoorstelle.'),
    where: w('Menu → Animals → 🌿 Grazing & minerals', 'Kieslys → Diere → 🌿 Weiding & minerale'), to: '/grazing', area: 'grazing', keywords: 'pasture lick minerals grazing',
    steps: [
      s('Each field or camp with animals is listed. Add a pasture test from the lab report.', 'Elke land of kamp met diere is gelys. Voeg ’n weidingtoets uit die laboratoriumverslag by.', 'grazing'),
      s('The suggestions come from the advice rules at the bottom; change them to what your vet or nutritionist advises.', 'Die voorstelle kom uit die advies-reëls onder; verander dit na wat jou veearts of voedingkundige aanbeveel.', 'gz-rules'),
    ],
  },

  // ---------- Money ----------
  {
    id: 'receipt', group: 'money', emoji: '🧾', title: w('Add a receipt', '’n Strokie byvoeg'),
    summary: w('Photo of a slip or invoice; the lines are read and sorted into costs for you.', 'Foto van ’n strokie of faktuur; die lyne word gelees en vir jou in koste gesorteer.'),
    where: w('Home → 🧾 button on the farm photo', 'Tuis → 🧾-knoppie op die plaasfoto'), whereComputer: w('Home → 🧾, or Menu → Money', 'Tuis → 🧾, of Kieslys → Geld'), to: '/receipt', ownerOnly: true, keywords: 'receipt slip invoice cost expense photo vat',
    steps: [
      s('On Home tap the small 🧾 button on the farm photo.', 'Tik op Tuis die klein 🧾-knoppie op die plaasfoto.', 'rc-home'),
      s('Tap Take a photo and photograph the slip, or tap “or choose a photo or PDF” for one you already have.', 'Tik Neem ’n foto en fotografeer die strokie, of tik “of kies ’n foto of PDF” vir een wat jy reeds het.', 'rc-sheet'),
      s('Check the lines. The supplier, date, VAT and every line are read; lines it is unsure of are orange. Fix them and Save.', 'Kontroleer die lyne. Die verskaffer, datum, BTW en elke lyn word gelees; lyne waaroor dit onseker is, is oranje. Maak reg en Stoor.', 'rc-read'),
      s('Correct a category once and the app remembers it for that supplier. Wool, animal or crop payouts become sales.', 'Korrigeer ’n kategorie een keer en die app onthou dit vir daardie verskaffer. Wol-, dier- of gewasuitbetalings word verkope.', 'rc-cat'),
    ],
  },
  {
    id: 'invoice', group: 'money', emoji: '🧾', title: w('Invoices and money received', 'Fakture en geld ontvang'),
    summary: w('Make an invoice, send it as PDF, and record payments.', 'Maak ’n faktuur, stuur dit as PDF, en teken betalings aan.'),
    where: w('Menu → Money → 🧾 Sales & invoices', 'Kieslys → Geld → 🧾 Verkope & fakture'), to: '/sales', ownerOnly: true, keywords: 'invoice sale customer debtor paid',
    steps: [
      s('Tap + New invoice.', 'Tik + Nuwe faktuur.', 'inv-new'),
      s('Choose or add the customer, then add what you sold: description, quantity, unit, price and the field it came from. VAT is added if you are VAT registered (Settings). Save.', 'Kies of voeg die kliënt by, voeg dan by wat jy verkoop het: beskrywing, hoeveelheid, eenheid, prys en die land waarvandaan dit kom. BTW word bygevoeg as jy BTW-geregistreer is (Instellings). Stoor.', 'inv-form'),
      s('Open the invoice to share the PDF. When paid, record it under Money received; Debtors shows who still owes.', 'Maak die faktuur oop om die PDF te deel. Wanneer betaal, teken dit aan onder Geld ontvang; Debiteure wys wie nog skuld.', 'inv-tabs'),
    ],
  },
  {
    id: 'payroll', group: 'money', emoji: '💵', title: w('Payroll and payslips', 'Betaalstaat en betaalstrokies'),
    summary: w('Wages from the work diary, UIF, payslips and a bank payment file.', 'Lone uit die werkdagboek, WVF, betaalstrokies en ’n bankbetalingslêer.'),
    where: w('Menu → Money → 💵 Payroll', 'Kieslys → Geld → 💵 Betaalstaat'), to: '/payroll', ownerOnly: true, keywords: 'wages salary payslip uif paye pay run',
    steps: [
      s('First set how each person is paid: per day, hour or month, the rate, UIF and their bank account.', 'Stel eers hoe elke persoon betaal word: per dag, uur of maand, die tarief, WVF en hul bankrekening.', 'pay-people'),
      s('Tap + New pay run. Days or hours come from the work diary; check them and add overtime, bonus or deductions.', 'Tik + Nuwe betaalronde. Dae of ure kom uit die werkdagboek; kontroleer dit en voeg oortyd, bonus of aftrekkings by.', 'pay-new'),
      s('Finalise the run: wages and the farm’s UIF are booked as costs. Print payslips and make the payment file for the bank.', 'Handel die ronde af: lone en die plaas se WVF word as koste geboek. Druk betaalstrokies en maak die betalingslêer vir die bank.', 'pay-final'),
    ],
  },
  {
    id: 'bank', group: 'money', emoji: '🏦', title: w('Bank: statements and payment files', 'Bank: state en betalingslêers'),
    summary: w('Match the bank statement to receipts and wages; make payment files.', 'Pas die bankstaat by strokies en lone; maak betalingslêers.'),
    where: w('Menu → Money → 🏦 Bank', 'Kieslys → Geld → 🏦 Bank'), to: '/bank', ownerOnly: true, keywords: 'bank statement csv payment eft supplier',
    steps: [
      s('Choose your bank.', 'Kies jou bank.', 'bank-pick'),
      s('Download the statement as CSV from your banking app or website, then tap 📥 Import a statement and choose it. Lines already imported are skipped.', 'Laai die staat as CSV van jou bank-app of webwerf af, tik dan 📥 Voer ’n staat in en kies dit. Lyne wat reeds ingevoer is, word oorgeslaan.', 'bank-import'),
      s('Pay suppliers makes one payment file to upload in your business banking, where you approve it with your PIN.', 'Betaal verskaffers maak een betalingslêer om in jou besigheidsbankdienste op te laai, waar jy dit met jou PIN goedkeur.', 'bank-tabs'),
    ],
  },
  {
    id: 'budget', group: 'money', emoji: '📒', title: w('Budget and cash flow', 'Begroting en kontantvloei'),
    summary: w('Plan the year and see money coming in and going out by month.', 'Beplan die jaar en sien geld wat inkom en uitgaan per maand.'),
    where: w('Menu → Money → 📒 Budget & cash flow', 'Kieslys → Geld → 📒 Begroting & kontantvloei'), to: '/budget', ownerOnly: true, keywords: 'budget cash flow plan',
    steps: [
      s('Choose the year and start from last year, from your planning figures (fields planted and animals) or empty.', 'Kies die jaar en begin van verlede jaar, van jou beplanningsyfers (lande geplant en diere) of leeg.', 'bud-start'),
      s('Change any line. The cash flow shows each month, and actual costs and sales are compared as you go.', 'Verander enige lyn. Die kontantvloei wys elke maand, en werklike koste en verkope word vergelyk soos jy gaan.', 'bud-edit'),
    ],
  },
  {
    id: 'reports', group: 'money', emoji: '📊', title: w('Reports and graphs', 'Verslae en grafieke'),
    summary: w('Yield per field, where the money goes and profit per field.', 'Opbrengs per land, waarheen die geld gaan en wins per land.'),
    where: w('Menu → Money → 📊 Reports & graphs', 'Kieslys → Geld → 📊 Verslae & grafieke'), to: '/reports', ownerOnly: true, keywords: 'report graph yield profit',
    steps: [
      s('Choose the year and the report. Tap 📊 Show graph to see it as a picture.', 'Kies die jaar en die verslag. Tik 📊 Wys grafiek om dit as ’n prent te sien.', 'rep'),
      s('Tap a row to highlight it. The more you record (costs, harvests, sales), the more the reports show.', 'Tik ’n ry om dit uit te lig. Hoe meer jy aanteken (koste, oeste, verkope), hoe meer wys die verslae.', 'rep-row'),
    ],
  },
  {
    id: 'tax', group: 'money', emoji: '🧮', title: w('Tax year', 'Belastingjaar'),
    summary: w('Livestock at SARS values, wear and tear, monthly PAYE and UIF, and a file for the accountant.', 'Vee teen SAID-waardes, slytasie, maandelikse LBS en WVF, en ’n lêer vir die rekenmeester.'),
    where: w('Menu → Money → 🧮 Tax year', 'Kieslys → Geld → 🧮 Belastingjaar'), to: '/tax', ownerOnly: true, keywords: 'tax sars livestock standard value wear tear emp201 paye uif sdl accountant',
    steps: [
      s('Choose the tax year (1 March – end of February).', 'Kies die belastingjaar (1 Maart – einde Februarie).', 'tax-years'),
      s('Livestock: type the start and end counts per kind (the end count is filled in from your groups) and tap Save counts. Count your animals on 28 February.', 'Vee: tik die begin- en eindtellings per soort (die eindtelling word uit jou groepe ingevul) en tik Stoor tellings. Tel jou diere op 28 Februarie.', 'tax-ls'),
      s('Tractors and equipment: + Add equipment with price and date bought; the wear and tear for the year is worked out.', 'Trekkers en toerusting: + Voeg toerusting by met prys en datum gekoop; die slytasie vir die jaar word uitgewerk.', 'tax-eq'),
      s('Monthly PAYE and UIF come from finalised pay runs: type them into the EMP201 on eFiling by the 7th. Download the 📗 Excel or 📄 PDF for your accountant; SARS links are at the bottom.', 'Maandelikse LBS en WVF kom uit afgehandelde betaalrondes: tik dit teen die 7de in die EMP201 op eFiling. Laai die 📗 Excel of 📄 PDF vir jou rekenmeester af; SAID-skakels is onder.', 'tax-dl'),
    ],
  },
  {
    id: 'export', group: 'money', emoji: '📤', title: w('Export for the accountant', 'Uitvoer vir die rekenmeester'),
    summary: w('Every record in Excel, or a one-page PDF summary with VAT.', 'Elke rekord in Excel, of ’n opsomming van een bladsy as PDF met BTW.'),
    where: w('Menu → Money → 📤 Export', 'Kieslys → Geld → 📤 Uitvoer'), to: '/export', ownerOnly: true, keywords: 'export excel pdf accountant vat',
    steps: [
      s('Choose the period: a tax year, a calendar year or other dates.', 'Kies die tydperk: ’n belastingjaar, ’n kalenderjaar of ander datums.', 'exp-period'),
      s('Tap 📗 Excel file (all records) or 📄 PDF summary and share it with your accountant (WhatsApp, email…).', 'Tik 📗 Excel-lêer (alle rekords) of 📄 PDF-opsomming en deel dit met jou rekenmeester (WhatsApp, e-pos…).', 'exp'),
    ],
  },

  // ---------- People ----------
  {
    id: 'team-add', group: 'people', emoji: '👷', title: w('Add workers and invite them', 'Werkers byvoeg en nooi'),
    summary: w('List everyone who works on the farm; invite those with a phone to the app.', 'Lys almal wat op die plaas werk; nooi die met ’n foon na die app.'),
    where: w('Menu → People → 👷 Team → Staff', 'Kieslys → Mense → 👷 Span → Werkers'), to: '/team', area: 'team', keywords: 'worker staff invite whatsapp employee',
    steps: [
      s('Open Team and tap Staff.', 'Maak Span oop en tik Werkers.', 'team-tabs'),
      s('Tap + Add someone and fill in their name and details. Add everyone, also people without a phone.', 'Tik + Voeg iemand by en vul hul naam en besonderhede in. Voeg almal by, ook mense sonder ’n foon.', 'team-add'),
      s('To give someone the app (owners): Settings → 👥 People, type their email and tap Invite, then 💬 to send the invite on WhatsApp. They log in with that email.', 'Om iemand die app te gee (eienaars): Instellings → 👥 Mense, tik hul e-pos en tik Nooi, dan 💬 om die uitnodiging op WhatsApp te stuur. Hulle teken in met daardie e-pos.', 'set-team'),
      s('Workers see fields, animals and tasks, never money or bank details. Switch extra permissions on per worker.', 'Werkers sien lande, diere en take, nooit geld of bankbesonderhede nie. Skakel ekstra regte per werker aan.', 'team-perm'),
    ],
  },
  {
    id: 'schedule', group: 'people', emoji: '📅', title: w('Work schedule and leave', 'Werkrooster en verlof'),
    summary: w('Who works when, and leave requests.', 'Wie werk wanneer, en verlofaansoeke.'),
    where: w('Menu → People → 👷 Team', 'Kieslys → Mense → 👷 Span'), to: '/team', area: 'team', keywords: 'schedule roster shift leave',
    steps: [
      s('On Schedule, move between weeks with ‹ ›. Tap + Add on a day to put someone on a shift.', 'Op Rooster skuif tussen weke met ‹ ›. Tik + Voeg by op ’n dag om iemand op ’n skof te sit.', 'team-sched'),
      s('Leave shows requests from workers; approve or decline them. Workers ask for leave from their own phone.', 'Verlof wys aansoeke van werkers; keur goed of weier. Werkers vra verlof vanaf hul eie foon.', 'team-leave'),
    ],
  },
  {
    id: 'messages', group: 'people', emoji: '💬', title: w('Messages', 'Boodskappe'),
    summary: w('Chat with one person, or send a message to everyone on the farm.', 'Gesels met een persoon, of stuur ’n boodskap aan almal op die plaas.'),
    where: w('💬 at the top of the screen', '💬 bo-aan die skerm'), to: '/chat', area: 'chat', keywords: 'chat message whatsapp everyone',
    steps: [
      s('Tap 💬 at the top. 📢 Everyone is for messages from the owner to all; tap a person for a private chat.', 'Tik 💬 bo. 📢 Almal is vir boodskappe van die eienaar aan almal; tik ’n persoon vir ’n privaat gesprek.', 'chat'),
      s('A red number shows unread messages. Switch on phone notifications in Settings to get them straight away.', '’n Rooi nommer wys ongeleesde boodskappe. Skakel foonkennisgewings in Instellings aan om dit dadelik te kry.', 'msg-unread'),
    ],
  },

  // ---------- More ----------
  {
    id: 'store', group: 'more', emoji: '📦', title: w('The store and stock-take', 'Die stoor en voorraadopname'),
    summary: w('Seed, fertiliser and chemicals in the store; stock goes down as you record use.', 'Saad, kunsmis en chemikalieë in die stoor; voorraad gaan af soos jy gebruik aanteken.'),
    where: w('Menu → More → 📦 Inventory & costs', 'Kieslys → Meer → 📦 Voorraad & koste'), to: '/inventory', area: 'inventory', keywords: 'store stock inventory chemicals seed fertiliser stock-take',
    steps: [
      s('Tap + Add store item for each product, with the amount you have. When you record a spray or fertiliser "from the store", it is taken off.', 'Tik + Voeg stooritem by vir elke produk, met die hoeveelheid wat jy het. Wanneer jy ’n spuit of kunsmis "uit die stoor" aanteken, word dit afgetrek.', 'inv-item'),
      s('📝 Stock-take: type what you counted, see the differences and save. 📊 Season totals shows each product’s total per season and per field.', '📝 Voorraadopname: tik wat jy getel het, sien die verskille en stoor. 📊 Seisoentotale wys elke produk se totaal per seisoen en per land.', 'inv-tabs2'),
    ],
  },
  {
    id: 'vehicles', group: 'more', emoji: '🚜', title: w('Tractors and fuel', 'Trekkers en brandstof'),
    summary: w('Hours or km, fuel filled and services due.', 'Ure of km, brandstof ingegooi en dienste wat moet gebeur.'),
    where: w('Menu → More → 🚜 Tractors & fuel (or ➕ → Fuel)', 'Kieslys → Meer → 🚜 Trekkers & brandstof (of ➕ → Brandstof)'), to: '/vehicles', area: 'vehicles', keywords: 'tractor fuel diesel service hours',
    steps: [
      s('Tap + Add vehicle: name, kind, registration and how often it needs a service.', 'Tik + Voeg voertuig by: naam, soort, registrasie en hoe gereeld dit ’n diens nodig het.', 'veh-add'),
      s('Open a vehicle to log fuel, hours or km and services. A reminder comes up when a service is due.', 'Maak ’n voertuig oop om brandstof, ure of km en dienste aan te teken. ’n Herinnering verskyn wanneer ’n diens moet gebeur.', 'veh-log'),
    ],
  },
  {
    id: 'pins', group: 'more', emoji: '📍', title: w('Map pins list', 'Lys van kaartspelde'),
    summary: w('All pinned problems in one list; mark them dealt with.', 'Alle vasgespelde probleme in een lys; merk hulle as afgehandel.'),
    where: w('Menu → More → 📍 Map pins', 'Kieslys → Meer → 📍 Kaartspelde'), to: '/pins', area: 'pins', keywords: 'pin problem fence',
    steps: [
      s('Tap 🗺️ Add a pin to add one on the map. Open a pin to see it, add notes or mark it dealt with.', 'Tik 🗺️ Voeg ’n speld by om een op die kaart by te voeg. Maak ’n speld oop om dit te sien, notas by te voeg of dit as afgehandel te merk.', 'pins'),
    ],
  },
  {
    id: 'settings', group: 'more', emoji: '⚙️', title: w('Settings and notifications', 'Instellings en kennisgewings'),
    summary: w('Notifications, home photo, farm details for invoices, VAT, team, and viewing as a worker.', 'Kennisgewings, tuisfoto, plaasbesonderhede vir fakture, BTW, span, en kyk soos ’n werker.'),
    where: w('Menu → ⚙️ Settings', 'Kieslys → ⚙️ Instellings'), to: '/settings', keywords: 'settings notifications vat photo logout',
    steps: [
      s('Settings is a list: tap a section to open it. 🔔 Phone notifications: switch them on to get chats, tasks and a short summary every morning at 07:30.', 'Instellings is ’n lys: tik ’n afdeling om dit oop te maak. 🔔 Foonkennisgewings: skakel dit aan om boodskappe, take en ’n kort opsomming elke oggend om 07:30 te kry.', 'set-notify'),
      s('Owners also set the farm details used on invoices (VAT number, bank details), the Home photo and the team here.', 'Eienaars stel ook hier die plaasbesonderhede wat op fakture gebruik word (BTW-nommer, bankbesonderhede), die Tuisfoto en die span.', 'set-biz'),
      s('In the Menu, 👁 View as worker shows the app as a worker sees it, without money.', 'In die Kieslys wys 👁 Kyk as werker die app soos ’n werker dit sien, sonder geld.', 'menu-worker'),
    ],
  },
]

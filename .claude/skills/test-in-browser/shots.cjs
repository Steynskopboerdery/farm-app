const { chromium } = require('playwright');
const fx = require('./fixtures.json');
// REF (on unless REF=0): pages show the made-up Reference farm (reference-farm.json, made by
// scripts/reference-farm/make_reference_farm.py --json), never a real farm's data.
const REFD = process.env.REF !== '0' ? require('./reference-farm.json') : null;
if (REFD) REFD.farm = { created_at: '2026-01-10T08:00:00Z', hero_photo_path: null, deleted_at: null, ...REFD.farm };
const FARM = REFD ? REFD.farm : fx.farm, UID = 'd439c69e-91a6-4922-8964-bdf5a4bc1fa3';
const user = { id: UID, aud: 'authenticated', role: 'authenticated', email: 'owner@example.com', user_metadata: process.env.TOUR === 'new' ? { full_name: 'Nicholas' } : process.env.TOUR === 'old' ? { tour_seen: true, tour_version: +(process.env.TOURV || 1), full_name: 'Nicholas' } : { tour_seen: true, tour_version: 99, full_name: 'Nicholas' }, app_metadata: {}, created_at: '2026-10-01T00:00:00Z' };
const session = { access_token: 'x', refresh_token: 'y', token_type: 'bearer', expires_in: 360000, expires_at: Math.floor(Date.now()/1000) + 360000, user };
const groups = [
 ['Dohne Merino ooie','sheep','Dohne Merino','ewes',500],['Dohne Merino ramme','sheep','Dohne Merino','rams',12],
 ['Lammers 2026','sheep','Dohne Merino','lambs',625],['Angus koeie','cattle','Angus','cows',50],['Angus bulle','cattle','Angus','bulls',2]
].map(([name,species,breed,cls,quantity],i)=>({id:'g'+i,farm_id:FARM.id,name,species,breed,class:cls,quantity,camp_id:null,field_id:null,notes:null,is_sample:false,created_at:'2026-10-30T09:30:44Z',updated_at:'2026-10-30T09:30:44Z',deleted_at:null}));
const tasks = [
 ['Weeg lammers vir die mark','2026-12-01','general','g2'],['Somerstoppel: kontroleer water & suipings','2027-01-11','general','g0'],
 ['Berei ooie en ramme voor vir paring','2027-02-01','general','g1'],['Spuit ooie & ramme met Multimin','2027-02-01','vaccination','g0'],
].map(([title,due_date,type,group_id],i)=>({id:'t'+i,farm_id:FARM.id,type,title,due_date,status:'open',field_id:null,camp_id:null,group_id,assigned_to:null,notes:null,done_at:null,is_sample:false,created_at:'2026-10-30T09:30:44Z',updated_at:'2026-10-30T09:30:44Z',deleted_at:null,pin_id:null}));
const FB = [
 {id:'f1',user_id:'w1',created_at:'2026-12-07T08:10:00Z',name:'Wessel Steyn',phone:'082 555 1234',email:'wessel@example.com',role:'owner',rating:4,hardest:'map',comment:'Die kaart se name lê oor mekaar. Andersins baie goed.',farm:{name:'Spitskop'}},
 {id:'f2',user_id:'w2',created_at:'2026-12-06T15:40:00Z',name:'Hermi',phone:null,email:'hermi@example.com',role:'owner',rating:5,hardest:'nothing',comment:null,farm:{name:'Môreson'}},
 {id:'f3',user_id:'w1',created_at:'2026-11-30T07:02:00Z',name:'Wessel Steyn',phone:'082 555 1234',email:'wessel@example.com',role:'owner',rating:3,hardest:'slow',comment:'Stadig om oop te maak in die lande.',farm:{name:'Spitskop'}}];
groups[0].field_id = '003696e8-863a-4941-a880-c61e33274d08'; groups[0].tag = 'Rooi oorplaatjie'; groups[0].notes = 'Ou ooie, 4-6 jaar. Skeer voor lam.';
const breeding_plans = [{ id: 'b1', farm_id: FARM.id, group_id: 'g0', joining_start_date: '2026-11-01', joining_end_date: '2026-12-15', expected_birth_start: '2027-03-31', expected_birth_end: '2027-05-14', group: { name: 'Dohne Merino ooie', species: 'sheep' }, deleted_at: null }];
const shearing_plans = [{ id: 's1', farm_id: FARM.id, group_id: 'g0', planned_date: '2027-02-15', done_date: null, group: { name: 'Dohne Merino ooie' }, deleted_at: null }];
const wp = (id, kind, name, lat, lng, extra = {}) => ({ id, farm_id: FARM.id, kind, name, lat, lng, notes: null, check_every_days: null, capacity_litres: null, height_m: null, stand_m: null, depth_m: null, sensor_kind: null, sensor_id: null, created_at: '2026-12-08T08:00:00Z', updated_at: '2026-12-08T08:00:00Z', created_by: null, deleted_at: null, ...extra });
const water_points = [
  wp('w1', 'borehole', 'Boorgat by die huis', -34.3105, 20.3858, { depth_m: 80, sensor_kind: 'pressure', sensor_id: 'BG-1' }),
  wp('w2', 'tank', 'JoJo op die bult', -34.3080, 20.3832, { capacity_litres: 10000, stand_m: 3, height_m: 196 }),
  wp('w3', 'windpump', 'Windpomp Land 9', -34.3010, 20.3920, { depth_m: 45 }),
  wp('w4', 'dam', 'Groot dam', -34.2960, 20.3950, { capacity_litres: 2500000 }),
  wp('w5', 'valve', 'Klep by kraal', -34.3060, 20.3860, { notes: 'Draai die linkerhandvatsel toe om water na kamp 3 te stuur; maak albei oop vir die krippe by die kraal.' }),
  wp('w6', 'trough', 'Krip kamp 3', -34.3030, 20.3890, { capacity_litres: 1500 }),
];
const water_checks = [['w2', 70, 'ok'], ['w4', 35, 'low'], ['w6', 90, 'ok']].map(([id, level_pct, status], i) => ({ id: 'c' + i, farm_id: FARM.id, water_point_id: id, date: '2026-12-07', status, level_pct, reading: null, notes: null, source: i === 0 ? 'sensor' : 'manual', created_at: '2026-12-07T08:00:00Z', updated_at: '2026-12-07T08:00:00Z', created_by: null, deleted_at: null }));
const water_pipes = [{ id: 'p1', farm_id: FARM.id, name: 'Hooflyn na kraal', kind: 'main', diameter_mm: 50, material: '50 mm HDPE', line: { type: 'LineString', coordinates: [[20.3832, -34.3080], [20.3860, -34.3060], [20.3890, -34.3030]] }, from_point_id: 'w2', to_point_id: 'w6', notes: null, created_at: '2026-12-08T08:00:00Z', updated_at: '2026-12-08T08:00:00Z', created_by: null, deleted_at: null }];
const G0 = groups[0] && groups[0].id, F0 = fx.fields[0] && fx.fields[0].id, F1 = fx.fields[1] && fx.fields[1].id;
const base = { farm_id: FARM.id, created_at: '2026-11-01T08:00:00Z', updated_at: '2026-11-01T08:00:00Z', created_by: null, deleted_at: null };
const animal_events = [
  { ...base, id: 'e1', group_id: G0, animal_id: null, type: 'dosing', date: '2026-11-08', product: 'Ivomec', quantity: 200, next_due: '2026-12-06', notes: null },
  { ...base, id: 'e2', group_id: G0, animal_id: null, type: 'vaccination', date: '2026-11-20', product: 'Multivax P', quantity: 200, next_due: '2026-12-15', notes: null },
];
const seasons = [{ ...base, id: 's26', year: 2026, label: '2026' }];
const inventory_items = [
  { ...base, id: 'i1', category: 'chemical', name: 'Roundup', unit: 'L', reorder_level: 50, notes: null },
  { ...base, id: 'i2', category: 'fertiliser', name: 'Urea', unit: 'kg', reorder_level: null, notes: null },
];
const inventory_movements = [
  { ...base, id: 'm1', item_id: 'i1', date: '2026-04-01', quantity: 200, unit_cost: 95, field_operation_id: null, notes: null, stock_take: false },
  { ...base, id: 'm2', item_id: 'i1', date: '2026-06-01', quantity: -60, unit_cost: null, field_operation_id: 'o1', notes: null, stock_take: false },
  { ...base, id: 'm3', item_id: 'i2', date: '2026-04-01', quantity: 5000, unit_cost: 12, field_operation_id: null, notes: null, stock_take: false },
];
const op = (id, field_id, type, product, total_amount, unit, date) => ({ ...base, id, field_id, season_id: 's26', type, product, rate: null, rate_unit: null, total_amount, unit, cost: 900, date, withholding_period_days: null, inventory_item_id: null, notes: null });
const field_operations = [op('o1', F0, 'spray', 'Roundup', 40, 'L', '2026-06-01'), op('o2', F1, 'spray', 'Roundup', 20, 'L', '2026-06-02'), op('o3', F0, 'spray', 'Lontrel', 3, 'L', '2026-07-10'), op('o4', F0, 'fertiliser', 'Urea', 1500, 'kg', '2026-05-01')];
const record_templates = [{ ...base, id: 't1', kind: 'spray', name: 'Canola voor-plant', data: { product: 'Roundup', rate: '2', rateUnit: 'L/ha' } }];
const soil_tests = [{ ...base, id: 'st1', field_id: F0, date: '2026-02-10', lab: 'Bemlab', depth_cm: 15, ph_kcl: 4.6, ph_water: null, p_mg_kg: 18, k_mg_kg: 70, ca_mg_kg: null, mg_mg_kg: null, na_mg_kg: null, s_mg_kg: null, zn_mg_kg: null, cu_mg_kg: null, b_mg_kg: null, organic_c_pct: 1.1, clay_pct: 15, acid_sat_pct: 4, resistance_ohm: null, notes: null }];
const plantings = [{ ...base, id: 'pl1', field_id: F0, season_id: 's26', crop: 'barley', planting_date: '2026-04-20' }, { ...base, id: 'pl0', field_id: F0, season_id: 's25', crop: 'lucerne', planting_date: '2021-04-20' }];
const T = { soil_tests, plantings, animal_events, seasons, inventory_items, inventory_movements, field_operations, record_templates, water_points, water_checks, water_pipes, breeding_plans, shearing_plans, app_feedback: process.env.ADMIN === '1' ? FB : [], weather_log: [{ hour: new Date(Date.now() - 86400000).toISOString().slice(0, 10) + 'T06:00:00+00:00', wind_kmh: 11, gust_kmh: 19, wind_dir: 160, temp_c: 18.4, humidity: 71 }], fields: fx.fields, farms: [FARM], livestock_groups: groups, tasks, pay_runs: [{ id: 'pr1', farm_id: FARM.id, period_start: '2026-10-01', period_end: '2026-10-31', pay_date: '2026-10-31', status: 'final' }, { id: 'pr2', farm_id: FARM.id, period_start: '2026-11-01', period_end: '2026-11-30', pay_date: '2026-11-30', status: 'final' }], pay_lines: [{ pay_run_id: 'pr1', farm_id: FARM.id, gross: 7200, paye: 0, uif_employee: 72, uif_employer: 72, net: 7128 }, { pay_run_id: 'pr1', farm_id: FARM.id, gross: 18000, paye: 950, uif_employee: 177.12, uif_employer: 177.12, net: 16872 }, { pay_run_id: 'pr2', farm_id: FARM.id, gross: 7600, paye: 0, uif_employee: 76, uif_employer: 76, net: 7524 }], farm_assets: [{ id: 'as1', farm_id: FARM.id, name: 'John Deere 6930', kind: 'tractor', bought_on: '2025-08-15', cost: 1450000, method: '12b', years: null, sold_on: null, sold_for: null }, { id: 'as2', farm_id: FARM.id, name: 'Implement shed', kind: 'building', bought_on: '2026-05-01', cost: 240000, method: 'straight', years: 10, sold_on: null, sold_for: null }, { id: 'as3', farm_id: FARM.id, name: 'Old bakkie', kind: 'vehicle', bought_on: '2026-04-01', cost: 0, method: 'straight', years: 5, sold_on: null, sold_for: null }] };
if (REFD) { for (const [k, v] of Object.entries(REFD)) if (Array.isArray(v)) T[k] = v; T.farms = [FARM]; }
const stamp = (r) => ({ created_at: '2026-11-01T08:00:00Z', updated_at: '2026-11-01T08:00:00Z', deleted_at: null, ...r });
for (const k of Object.keys(T)) if (Array.isArray(T[k])) T[k] = T[k].map(stamp);
// A small PostgREST stand-in: eq/neq/in/is/gt/gte/lt/lte filters, order, limit and simple embeds (alias:table(cols)).
function pgFilter(rows, url, table) {
  for (const [key, val] of url.searchParams) {
    if (['select', 'order', 'limit', 'offset', 'or', 'and', 'on_conflict', 'columns'].includes(key) || key.includes('.')) continue;
    const m = val.match(/^(not\.)?(eq|neq|in|is|gt|gte|lt|lte|like|ilike)\.(.*)$/); if (!m) continue;
    const [, not, op, raw] = m;
    const test = (x) => {
      const v = x == null ? null : String(x);
      if (op === 'eq') return v === raw; if (op === 'neq') return v !== raw;
      if (op === 'is') return raw === 'null' ? x == null : String(x) === raw;
      if (op === 'in') return raw.replace(/^\(|\)$/g, '').split(',').map((t) => t.replace(/^"|"$/g, '')).includes(v);
      if (v == null) return false;
      const a = isNaN(+v) || isNaN(+raw) ? v : +v, b = isNaN(+v) || isNaN(+raw) ? raw : +raw;
      if (op === 'gt') return a > b; if (op === 'gte') return a >= b; if (op === 'lt') return a < b; if (op === 'lte') return a <= b;
      return true;
    };
    rows = rows.filter((r) => (not ? !test(r[key]) : test(r[key])));
  }
  const order = url.searchParams.get('order');
  if (order) { const [col, dir] = order.split(',')[0].split('.'); rows = [...rows].sort((a, b) => (a[col] ?? '') < (b[col] ?? '') ? (dir === 'desc' ? 1 : -1) : (a[col] ?? '') > (b[col] ?? '') ? (dir === 'desc' ? -1 : 1) : 0); }
  const sel = url.searchParams.get('select') || '';
  const embeds = [...sel.matchAll(/(?:(\w+):)?(\w+)(?:!\w+)?\(([^()]*)\)/g)];
  if (embeds.length) rows = rows.map((r) => {
    const o = { ...r };
    for (const [, alias, tbl] of embeds) {
      const name = alias || tbl, rel = T[tbl] || [];
      const fk = [name + '_id', tbl.replace(/s$/, '') + '_id', tbl.replace(/ies$/, 'y') + '_id'].find((k) => k in r);
      if (fk) o[name] = rel.find((x) => x.id === r[fk]) || null;
      else { const back = table.replace(/s$/, '') + '_id'; o[name] = rel.filter((x) => x[back] === r.id); }
    }
    return o;
  });
  const limit = +url.searchParams.get('limit'); if (limit) rows = rows.slice(0, limit);
  return rows;
}
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ acceptDownloads: true, viewport: { width: +(process.env.VW||390), height: +(process.env.VH||844) }, deviceScaleFactor: +(process.env.DSF||2) });
  await ctx.addInitScript(([s, fid]) => {
    localStorage.setItem('sb-eozzivvksyhuhwidoobj-auth-token', JSON.stringify(s));
    localStorage.setItem('farm.selected', fid); localStorage.setItem('farm.opens.'+s.user.id, '0'); if (location.search.includes('af')) localStorage.setItem('farm.lang','af'); sessionStorage.setItem('farm.chosen', fid);
  }, [session, FARM.id]);
  await ctx.route(/supabase\.co/, async (route) => {
    const req = route.request(), url = new URL(req.url()), p = url.pathname;
    if (global.SLOW && p.startsWith('/rest/')) await new Promise(r => setTimeout(r, 25000));
    const json = (body, status = 200, headers = {}) => route.fulfill({ status, contentType: 'application/json', headers: { 'content-range': '0-0/0', ...headers }, body: JSON.stringify(body) });
    if (p.startsWith('/auth/v1/user')) return json(user);
    if (p.startsWith('/auth/')) return json(session);
    if (p.endsWith('/rpc/is_app_admin')) return json(process.env.ADMIN === '1');
    if (p.endsWith('/rpc/staff_directory')) return json((T.staff || []).map(({ id, full_name, job_title, user_id, active }) => ({ id, full_name, job_title, user_id, active: active ?? true })));
    if (p.startsWith('/rest/v1/rpc/')) return json(p.endsWith('accept_invites') ? 0 : []);
    if (p.startsWith('/rest/v1/')) {
      const table = p.split('/')[3];
      if (req.method() === 'POST' && table === 'crop_health') { const body = JSON.parse(req.postData() || '[]'); for (const r of [].concat(body)) { T.crop_health = (T.crop_health || []).filter((x) => !(x.area_id === r.area_id && x.date === r.date)).concat(r); } T.crop_health.sort((a, b) => a.date < b.date ? -1 : 1); return json([]); }
      if (req.method() !== 'GET' && req.method() !== 'HEAD') return json([]);
      let rows = T[table] || [];
      if (table === 'farm_members' && /farm[:(]|farms\(/.test(url.searchParams.get('select') || '')) rows = [{ role: 'owner', permissions: {}, farm: FARM, created_at: FARM.created_at }];
      else if (table === 'farm_members') rows = pgFilter((T.farm_members || []).map((m, i) => ({ id: 'm' + i, permissions: {}, ...m })), url, table);
      else rows = pgFilter(rows, url, table);
      const one = (req.headers()['accept'] || '').includes('vnd.pgrst.object');
      if (one) return rows.length ? json(rows[0]) : json({ code: 'PGRST116', message: 'none' }, 406);
      return json(rows, 200, { 'content-range': `0-${Math.max(rows.length-1,0)}/${rows.length}` });
    }
    if (p.endsWith('/functions/v1/outlook')) { // real public rain history for the Swellendam area, made-up prices; OLDATE=2026-06-15 pretends the season is only that far
      const o = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'outlook-mock.json'), 'utf8')), d = process.env.OLDATE;
      if (d) { const c = o.climate.data, m = Number(d.slice(5, 7)) - 1, share = Number(d.slice(8)) / 30; c.lastDate = d; c.currentYearRain = c.currentYearRain.map((v, i) => (i < m ? v : i === m ? Math.round(v * share) : 0)); c.years['2026'].rain = c.years['2026'].rain.map((v, i) => (i < m ? v : null)); }
      return json(o);
    }
    if (p.endsWith('/functions/v1/weather')) { // a made-up, steady forecast for 9 days (MET Norway shape)
      const t0 = new Date(); t0.setUTCMinutes(0, 0, 0); const ts = [];
      for (let h = 0; h < 216; h++) {
        const d = new Date(t0.getTime() + h * 3600e3), lh = (d.getUTCHours() + 2) % 24, day = Math.floor(h / 24);
        const temp = 14 + 9 * Math.sin((lh - 8) / 24 * 2 * Math.PI) + (day % 3), wind = 2 + 4 * Math.max(0, Math.sin((lh - 9) / 24 * 2 * Math.PI)) + (day === 2 ? 5 : 0);
        const rain = day === 3 && lh > 12 ? 1.2 : 0, sym = rain ? 'rain' : lh > 6 && lh < 19 ? (day === 1 ? 'partlycloudy_day' : 'clearsky_day') : 'clearsky_night';
        const det = { precipitation_amount: rain, probability_of_precipitation: rain ? 80 : 5 };
        ts.push({ time: d.toISOString().replace('.000', ''), data: { instant: { details: { air_temperature: +temp.toFixed(1), wind_speed: +wind.toFixed(1), wind_speed_of_gust: +(wind * 1.6).toFixed(1), wind_from_direction: 140, relative_humidity: 60 } }, next_1_hours: { summary: { symbol_code: sym }, details: det }, next_6_hours: { summary: { symbol_code: sym }, details: { ...det, precipitation_amount: rain * 6 } }, next_12_hours: { summary: { symbol_code: sym } } } });
      }
      return json({ properties: { meta: { updated_at: t0.toISOString() }, timeseries: ts } });
    }
    if (p.startsWith('/storage/') && req.method() === 'POST') return json({ Key: 'x', Id: 'x' });
    if (p.startsWith('/storage/')) return route.fulfill({ status: 404, body: '' });
    return json({});
  });
  // Geology/water layers: heights come through the app's /api/dem (passed on to the real free store here),
  // the rock map is answered as "nothing found". Saved layers are counted.
  global.SAVED = [];
  await ctx.route(/localhost:4192\/api\/(dem|geology|read-photo)/, async (route) => {
    const u = new URL(route.request().url());
    if (u.pathname === '/api/read-photo' && global.PLANT) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ result: { photoOk: true, healthy: false, crop: 'barley', causes: [{ name: 'Net blotch', kind: 'disease', confidence: 70, signs: 'Brown net-like stripes on the leaves', check: 'Look at lower leaves on several plants', action: 'Fungicide for net blotch, ask the agronomist' }, { name: 'Nitrogen shortage', kind: 'deficiency', confidence: 25, signs: 'Pale older leaves', check: 'Compare with greener patches', action: 'Nitrogen top-dress' }], note: '' } }) });
    if (u.pathname === '/api/geology') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"type":"FeatureCollection","features":[]}' });
    const n = u.pathname.match(/(Copernicus_DSM_COG_10_\w+_DEM)\.tif$/)[1];
    const h = route.request().headers().range ? { Range: route.request().headers().range } : {};
    const r = await fetch(`https://copernicus-dem-30m.s3.amazonaws.com/${n}/${n}.tif`, { headers: h });
    const hd = {}; for (const k of ['content-type', 'content-range']) if (r.headers.get(k)) hd[k] = r.headers.get(k);
    return route.fulfill({ status: r.status, headers: hd, body: Buffer.from(await r.arrayBuffer()) });
  });
  ctx.on('request', (req) => { if (req.url().includes('/rest/v1/map_layers') && req.method() === 'POST') global.SAVED.push(JSON.parse(req.postData() || '{}').key); });
  const page = await ctx.newPage();
  if (process.env.LOGW === '1') page.on('request', (r) => { const u = r.url(); if (r.method() !== 'GET' && r.method() !== 'HEAD' && /\/(rest|storage)\/v1\//.test(u) && !u.includes('usage_events')) { let body = ''; try { body = JSON.stringify(JSON.parse(r.postData() || 'null')) } catch { body = '(file)' } console.log('[WRITE]', r.method(), u.split('/v1/')[1].split('?')[0], body.slice(0, 260)); } });
  // every crash or console error is printed with the screen it happened on
  page.on('pageerror', (e) => console.log('[PAGE ERROR', global.CUR, ']', e.message.slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|tile|arcgisonline|net::ERR/.test(m.text())) console.log('[CONSOLE', global.CUR, ']', m.text().slice(0, 300)); });
  // HELP=1: pictures for the How to use page. Reads help-shots.json, saves <id>.png and boxes.json in the
  // current folder (the box is the thing to circle). make-help-images.py then marks, crops and shrinks them.
  if (process.env.HELP) {
    const spec = require('./help-shots.json').filter((x) => !process.env.ONLY || process.env.ONLY.split(',').includes(x.id));
    const boxes = {};
    const loc = (t) => {
      const re = (x) => new RegExp(x);
      if (t.section) return page.locator('section, .card').filter({ has: page.locator('h2, h3', { hasText: re(t.section) }) }).locator(t.css).filter({ hasText: re(t.hasText) }).first();
      if (t.css) return t.hasText ? page.locator(t.css).filter({ hasText: re(t.hasText) }).first() : page.locator(t.css).first();
      if (t.role) return page.getByRole(t.role, { name: re(t.name) }).first();
      if (t.label) return page.getByLabel(re(t.label)).first();
      return page.getByText(re(t.text)).first();
    };
    for (const x of spec) {
      global.CUR = x.id;
      await page.goto('http://localhost:4192' + x.path); await page.waitForTimeout(+(process.env.WAIT || 2500));
      try {
        for (const a of x.pre || []) {
          if (a.offline) { await ctx.setOffline(true); continue; }
          if (a.plant) { global.PLANT = true; continue; }
          if (a.waitFor) { await loc(a.waitFor).waitFor({ timeout: a.timeout || 60000 }); await page.waitForTimeout(800); continue; }
          if (a.press) { const el = loc(a.press); await el.focus(); for (const k of a.keys) { await page.keyboard.press(k); await page.waitForTimeout(80); } await page.waitForTimeout(a.after || 500); continue; }
          if (a.wait) { await page.waitForTimeout(a.wait); continue; }
          if (a.fill) { await loc(a.fill).fill(a.value); await page.waitForTimeout(300); continue; }
          if (a.select) { await loc(a.select).selectOption(a.value); await page.waitForTimeout(300); continue; }
          if (a.files) { await page.locator(a.files).first().setInputFiles(require('path').join(__dirname, a.file || 'sample-receipt.png')); await page.waitForTimeout(a.after || 1500); continue; }
          if (a.mouse) { for (const [mx, my] of a.mouse) { await page.mouse.click(mx, my); await page.waitForTimeout(350); } continue; }
          if (a.route) { await page.route('**/api/read-photo', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(a.route) })); continue; }
          if (a.eval) { await page.evaluate(a.eval); await page.waitForTimeout(500); continue; }
          if (a.click.css === '.area-label') { const bb = await loc(a.click).boundingBox(); await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height + 14); } else await loc(a.click).click({ timeout: 8000 }); await page.waitForTimeout(800); }
        const el = loc(x.t); await el.waitFor({ timeout: 10000 });
        await el.evaluate((e) => e.scrollIntoView({ block: 'center' })); await page.waitForTimeout(500);
        const b = await el.boundingBox();
        boxes[x.id] = { n: x.n, box: b };
      } catch (e) { console.log('NOT FOUND', x.id, String(e.message).split('\n')[0]); boxes[x.id] = { n: x.n, box: null }; }
      if (process.env.LOGCARD) console.log(x.id, (await page.locator(process.env.LOGCARD).first().innerText().catch(() => '-')).replace(/\n/g, ' | ').slice(0, 200));
      await page.screenshot({ path: x.id + '.png' });
      await ctx.setOffline(false); global.PLANT = false; await page.unroute('**/api/read-photo').catch(() => {});
    }
    require('fs').writeFileSync('boxes.json', JSON.stringify(boxes, null, 1));
    await b.close(); return;
  }
  const shots = process.argv.slice(2);
  for (const s of shots) {
    const [path, name, full] = s.split('|');
    global.CUR = path;
    await page.goto('http://localhost:4192' + path); await page.waitForTimeout(+(process.env.WAIT||3500));
    if (full === 'taxdl') { // download the Tax year Excel and PDF, check they are real files
      const fs = require('fs');
      for (const label of [/Excel file/, /^📄 PDF$/]) {
        const btn = page.getByRole('button', { name: label }); await btn.waitFor({ timeout: 20000 });
        const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), btn.click()]);
        const path = name + '_' + dl.suggestedFilename().replace(/\s+/g, '_'); await dl.saveAs(path);
        console.log('downloaded', path, fs.statSync(path).size, 'bytes');
      }
      await page.locator('h2', { hasText: /Where to read more/ }).scrollIntoViewIfNeeded(); await page.waitForTimeout(400);
      await page.screenshot({ path: name + '.png' }); continue;
    }
    if (full && full.startsWith('search:')) { // type in the How to use search box
      await page.getByRole('searchbox').or(page.locator('input[type=search]')).first().fill(full.slice(7)); await page.waitForTimeout(500);
      console.log('results', await page.locator('a.help-row').count()); await page.screenshot({ path: name + '.png' }); continue;
    }
    if (full && full.startsWith('jump:')) { // tap a group chip on How to use
      await page.getByRole('link', { name: new RegExp(full.slice(5)) }).first().click(); await page.waitForTimeout(800);
      await page.screenshot({ path: name + '.png' }); continue;
    }
    if (full && full.startsWith('eval:')) { await page.waitForTimeout(1500); console.log(name, JSON.stringify(await page.evaluate(full.slice(5)))); continue; }
    if (full && full.startsWith('inject:')) { // try a look: load <file>.css (and <file>.js if there) into the page, then screenshot
      const fs = require('fs'), base = full.slice(7);
      if (process.env.ZOOMIN) for (let z = 0; z < +process.env.ZOOMIN; z++) { await page.locator('.leaflet-control-zoom-in').click(); await page.waitForTimeout(700); }
      if (process.env.PANY) { await page.mouse.move(200, 500); await page.mouse.down(); await page.mouse.move(200, 500 - +process.env.PANY, { steps: 12 }); await page.mouse.up(); await page.waitForTimeout(1500); }
      await page.addStyleTag({ content: fs.readFileSync(base + '.css', 'utf8') });
      if (fs.existsSync(base + '.js')) await page.evaluate(fs.readFileSync(base + '.js', 'utf8'));
      if (process.env.CLICKLABEL) { await page.locator('.area-label', { hasText: new RegExp('^' + process.env.CLICKLABEL + '$') }).first().click({ force: true }).catch(() => {}); await page.waitForTimeout(900);
        await page.addStyleTag({ content: fs.readFileSync(base + '.css', 'utf8') }); if (fs.existsSync(base + '.js')) await page.evaluate(fs.readFileSync(base + '.js', 'utf8')); }
      await page.waitForTimeout(2500); await page.screenshot({ path: name + '.png' }); continue;
    }
    if (full === 'addtask') { // Tasks page: add a task on a busy day, see the warning, move it, save
      const saves = []; page.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/rest/v1/tasks')) saves.push(r.postData()); });
      await page.getByRole('button', { name: /^\+ Add task$/ }).click(); await page.waitForTimeout(300);
      await page.getByLabel(/What needs doing/).fill('Check the dam wall');
      await page.locator('.task-when input[type=date]').fill('2026-12-12'); await page.waitForTimeout(300);
      await page.getByRole('button', { name: /^Save$/ }).click(); await page.waitForTimeout(300);
      console.log('warning', await page.locator('.clash-box').innerText().catch(() => 'none'), '| saves after first tap', saves.length);
      await page.screenshot({ path: name + '_warn.png', fullPage: true });
      await page.getByRole('button', { name: /^Afternoon$/ }).first().click(); await page.waitForTimeout(200);
      console.log('after afternoon', await page.locator('.clash-box').count());
      await page.getByRole('button', { name: /Move to/ }).click(); await page.waitForTimeout(300);
      console.log('after move', await page.locator('.clash-box').count());
      await page.getByRole('button', { name: /^Save$/ }).click(); await page.waitForTimeout(800);
      console.log('saved', saves.join(' | '));
      await page.screenshot({ path: name + '.png', fullPage: true }); continue;
    }
    if (full === 'dosetask') { // Animal event: next dose on a busy day; warning, add-too, save
      const saves = []; page.on('request', (r) => { if (r.method() === 'POST' && r.url().includes('/rest/v1/tasks')) saves.push(r.postData()); });
      await page.getByLabel(/Remind me about the next one/).fill('2026-12-12'); await page.waitForTimeout(400);
      console.log('warning', (await page.locator('.clash-box').innerText().catch(() => 'none')).replace(/\n+/g, ' / '));
      await page.screenshot({ path: name + '_warn.png', fullPage: true });
      await page.getByRole('button', { name: /^Save$/ }).click(); await page.waitForTimeout(300);
      console.log('saves after first tap', saves.length, '| nudge', await page.locator('.clash-box.nudge').count());
      await page.getByRole('button', { name: /Add it to this day too/ }).click(); await page.waitForTimeout(200);
      await page.getByRole('button', { name: /^Save$/ }).click(); await page.waitForTimeout(1200);
      console.log('saved', saves.join(' | ')); continue;
    }
    if (full === 'scrolltop') { // scroll down, tap a link to another page: the new page must start at the top
      await page.mouse.wheel(0, 3000); await page.waitForTimeout(400);
      const before = await page.evaluate(() => window.scrollY);
      await page.locator('a[href^="/settings/"]').last().click(); await page.waitForTimeout(600);
      console.log('scroll before', before, '| after opening', page.url().split('4192')[1], await page.evaluate(() => window.scrollY)); continue;
    }
    if (full === 'cleartasks') { // Home: tap ✕ on one task, then Clear all missed; log the saves
      page.on('dialog', (d) => d.accept());
      const saves = []; page.on('request', (r) => { if (r.method() === 'PATCH' && r.url().includes('/rest/v1/tasks')) saves.push(r.postData()); });
      await page.getByRole('button', { name: /^Clear: missed or not needed: Pour-on/ }).click(); await page.waitForTimeout(800);
      await page.getByRole('button', { name: /Clear all missed/ }).click(); await page.waitForTimeout(800);
      console.log('task saves', saves.length, saves.join(' | '));
      await page.locator('.completed-jobs summary').click(); await page.waitForTimeout(300);
      await page.locator('.completed-jobs').scrollIntoViewIfNeeded(); await page.screenshot({ path: name + '.png' }); continue;
    }
    if (full === 'zoom') {
      await page.screenshot({ path: name + '_fit.png' });
      for (const [k, n] of [['out1', 1], ['out2', 1], ['in', 4]]) {
        for (let i = 0; i < n; i++) { await page.locator(k === 'in' ? '.leaflet-control-zoom-in' : '.leaflet-control-zoom-out').click(); await page.waitForTimeout(700); }
        await page.waitForTimeout(800); await page.screenshot({ path: name + '_' + k + '.png' });
      }
      continue;
    }
    if (full === 'spraylog') {
      // a spray yesterday at 08:00: filled in from the saved weather; then a date with nothing saved
      const y = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      const vals = async () => page.evaluate(() => [...document.querySelectorAll('fieldset input, fieldset select')].map((e) => e.value).join(' / '));
      await page.locator('input[type=date]').first().fill(y);
      await page.locator('input[type=time]').fill('08:00'); await page.waitForTimeout(1500);
      console.log('yesterday 08:00:', await vals());
      console.log('note:', await page.locator('fieldset p.tiny').allInnerTexts());
      await page.locator('fieldset').last().scrollIntoViewIfNeeded(); await page.screenshot({ path: name + '.png' });
      await page.locator('input[type=date]').first().fill('2025-03-01'); await page.waitForTimeout(1500);
      console.log('2025-03-01:', await vals());
      console.log('note:', await page.locator('fieldset p.tiny').allInnerTexts());
      await page.screenshot({ path: name + '_old.png' }); continue;
    }
    if (full === 'home') {
      await page.locator('.completed-jobs summary').click(); await page.waitForTimeout(400);
      await page.screenshot({ path: name + '.png', fullPage: true });
      await page.locator('.photo-btn').click(); await page.waitForTimeout(400);
      await page.screenshot({ path: name + '_rc.png' }); continue;
    }
    if (full === 'slow') {
      await page.waitForTimeout(2500);           // first visit: data saved on the phone
      global.SLOW = true;                        // now every database request takes 25 seconds
      const t0 = Date.now(); await page.reload();
      console.log('saved:', await page.evaluate(() => { const c = JSON.parse(localStorage.getItem('farm.cache') || '{}'); return JSON.stringify((c.clientState?.queries || []).map(q => [q.queryKey, q.state.status])) }));
      await page.waitForTimeout(4000);
      console.log('after 4s:', (await page.locator('body').innerText()).slice(0, 200).replace(/\n/g, ' / '));
      await page.getByText('Weeg lammers vir die mark').first().waitFor({ timeout: 20000 });
      console.log('jobs visible after', Date.now() - t0, 'ms on very slow signal');
      await page.screenshot({ path: name + '.png' }); global.SLOW = false; continue;
    }
    if (full === 'layers') {
      await page.locator('.map-tools button', { hasText: /Layers|Lae/ }).click(); await page.waitForTimeout(600);
      const row = page.locator('.layer-row', { hasText: /greenness|groenheid/i }); await row.scrollIntoViewIfNeeded();
      console.log('row:', (await row.innerText()).replace(/\n/g, ' / '), '| disabled:', await row.locator('input').isDisabled());
      await page.screenshot({ path: name + '.png' }); continue;
    }
    if (full === 'geo') {
      await page.locator('.map-tools button', { hasText: /Layers|Lae/ }).click(); await page.waitForTimeout(500);
      await page.screenshot({ path: name + '_before.png' });
      await page.locator('.geo-make button').click();
      await page.locator('.geo-make p', { hasText: /Done|Klaar|Could not|Kon nie|Draw|Teken/ }).waitFor({ timeout: 60000 });
      console.log('message:', await page.locator('.geo-make').innerText());
      console.log('saved layers:', global.SAVED.join(', '));
      await page.screenshot({ path: name + '.png' }); continue;
    }
    if (full === 'flows') {
      const F = process.env.F;
      const step = async (label, fn) => { try { await fn(); console.log('STEP OK:', label); } catch (e) { console.log('STEP FAILED:', label, e.message.split('\n')[0]); await page.screenshot({ path: name + '_fail_' + label.replace(/\W+/g, '_') + '.png' }); } };
      await step('plant check save', async () => {
        global.PLANT = true;
        await page.goto('http://localhost:4192/plant-check?field=' + F); await page.waitForTimeout(2500);
        await page.locator('input[type=file]').setInputFiles(__dirname + '/sample-receipt.png'); await page.waitForTimeout(800);
        await page.locator('select').nth(1).selectOption('barley');
        await page.locator('button', { hasText: /What could it be/ }).click();
        await page.locator('.cause-card').first().waitFor({ timeout: 10000 }); await page.locator('.cause-card').first().click();
        await page.locator('button.chip', { hasText: 'Medium' }).click();
        await page.locator('button', { hasText: 'Save on the field' }).click(); await page.waitForTimeout(2500);
        console.log('  after save at:', page.url().replace('http://localhost:4192', ''));
      });
      await step('stock-take save', async () => {
        await page.goto('http://localhost:4192/inventory/stock-take'); await page.waitForTimeout(2500);
        await page.locator('label.count-box input').first().fill('100');
        await page.locator('button', { hasText: /Check the differences/ }).click(); await page.waitForTimeout(500);
        await page.screenshot({ path: name + '_stock.png' });
        await page.locator('button', { hasText: /Save the corrections/ }).click(); await page.waitForTimeout(2000);
        console.log('  after save at:', page.url().replace('http://localhost:4192', ''));
      });
      await step('soil test save', async () => {
        await page.goto('http://localhost:4192/land/field/' + F); await page.waitForTimeout(2500);
        await page.locator('button', { hasText: 'Add soil test' }).click(); await page.waitForTimeout(400);
        const form = page.locator('form', { has: page.locator('input[placeholder^="Bemlab"]') });
        await form.locator('input[inputmode=decimal]').first().fill('4.9');
        await form.locator('button.primary').click(); await page.waitForTimeout(1500);
      });
      await step('spray template fills form', async () => {
        await page.goto('http://localhost:4192/land/field/' + F + '/record/spray'); await page.waitForTimeout(2500);
        await page.locator('.template-bar button.chip', { hasText: 'Canola voor-plant' }).click(); await page.waitForTimeout(400);
        const vals = await page.locator('form input').evaluateAll((els) => els.map((e) => e.value).filter(Boolean));
        console.log('  form now has:', vals.join(' | '));
      });
      await step('dosing event with next dose', async () => {
        await page.goto('http://localhost:4192/livestock/group/g0/event'); await page.waitForTimeout(2500);
        await page.screenshot({ path: name + '_event.png', fullPage: true });
      });
      await step('doses due on Animals', async () => {
        await page.goto('http://localhost:4192/livestock'); await page.waitForTimeout(2500);
        const txt = await page.locator('body').innerText();
        console.log('  doses list shows Ivomec?', /Ivomec/.test(txt), '| Multivax?', /Multivax/.test(txt));
      });
      continue;
    }
    if (full === 'check') {
      const text = await page.locator('body').innerText();
      const bad = /Something went wrong|Iets het verkeerd|is not defined|Cannot read|undefined is not|\bNaN\b|\{[a-z]+\}/.exec(text);
      console.log('OK?', path, bad ? 'PROBLEM: ' + bad[0] + ' … ' + text.slice(Math.max(0, bad.index - 80), bad.index + 80).replace(/\n/g, ' / ') : 'fine', '|', text.slice(0, 70).replace(/\n/g, ' / '));
      await page.screenshot({ path: name + '.png' }); continue;
    }
    if (full === 'trace') {
      await page.screenshot({ path: name + '_pick.png' });
      await page.locator('button.btn.primary', { hasText: /Trace|Trek/ }).click();
      const t0 = Date.now();
      await page.locator('h2', { hasText: /Results|Uitslae/ }).or(page.locator('.error')).first().waitFor({ timeout: 180000 });
      console.log('traced in', Math.round((Date.now() - t0) / 1000), 's');
      console.log((await page.locator('.trace-list').last().innerText()).slice(0, 1500));
      await page.screenshot({ path: name + '.png' });
      await page.screenshot({ path: name + '_full.png', fullPage: true });
      const req = page.waitForRequest((r) => r.url().includes('/rest/v1/fields') && r.method() === 'PATCH', { timeout: 10000 }).catch(() => null);
      await page.locator('button.btn.primary', { hasText: /Save|Stoor/ }).click();
      const r = await req; if (r) { const body = JSON.parse(r.postData()); console.log('saved', Object.keys(body).join(','), body.boundary_source, body.boundary_geojson.coordinates[0].length, 'corners'); }
      await page.waitForTimeout(800); await page.screenshot({ path: name + '_saved.png' }); continue;
    }
    if (full === 'waterlayer') {
      await page.locator('.map-tools button', { hasText: /Layers|Lae/ }).click(); await page.waitForTimeout(400);
      await page.locator('.layer-row', { hasText: /Water:/ }).locator('input').check(); await page.waitForTimeout(800);
      console.log('pins on main map:', await page.locator('.water-pin').count());
      await page.locator('.layer-sheet button[aria-label]').first().click(); await page.waitForTimeout(400);
      await page.screenshot({ path: name + '.png' });
      await page.locator('.water-pin').first().click(); await page.waitForTimeout(1200);
      console.log('after tap:', page.url(), await page.locator('.sensor-key, .card-head h2').first().innerText().catch(() => '-'));
      await page.screenshot({ path: name + '_open.png', fullPage: false }); continue;
    }
    if (full.startsWith('el:')) { // screenshot just the card whose heading matches
      const el = page.locator('section, .card', { has: page.locator('h2', { hasText: new RegExp(full.slice(3)) }) }).first();
      await el.waitFor({ timeout: 20000 }); await page.waitForTimeout(800); await el.screenshot({ path: name + '.png' }); continue;
    }
    if (full === 'pipesnap') {
      await page.waitForTimeout(1500);
      await page.locator('button', { hasText: /\+ Pipe|\+ Pyp/ }).click(); await page.waitForTimeout(500);
      const pins = page.locator('.water-pin');
      const box = async (i) => { const b = await pins.nth(i).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
      const titles = await pins.evaluateAll((els) => els.map((e) => e.getAttribute('title')));
      const a = titles.indexOf('JoJo op die bult'), z = titles.indexOf('Krip kamp 3');
      const [x1, y1] = await box(a), [x2, y2] = await box(z);
      await page.mouse.click(x1 + 3, y1 + 2); await page.waitForTimeout(300);
      await page.mouse.click((x1 + x2) / 2 + 20, (y1 + y2) / 2); await page.waitForTimeout(300);
      await page.mouse.click(x2 - 2, y2 + 3); await page.waitForTimeout(300);
      await page.mouse.click(x2 - 2, y2 + 3); await page.waitForTimeout(1000);
      const sel = page.locator('select');
      const vals = await sel.evaluateAll((els) => els.map((e) => e.options[e.selectedIndex] && e.options[e.selectedIndex].text));
      console.log('pipe form selects:', vals.join(' | '));
      await page.screenshot({ path: name + '.png' }); continue;
    }
    if (full === 'plantcheck') {
      global.PLANT = true;
      await page.locator('input[type=file]').setInputFiles(__dirname + '/sample-receipt.png'); await page.waitForTimeout(800);
      await page.locator('select').nth(1).selectOption('barley');
      await page.locator('button', { hasText: /What could it be/ }).click();
      await page.locator('.cause-card').first().waitFor({ timeout: 10000 });
      await page.locator('.cause-card').nth(1).click();
      await page.screenshot({ path: name + '.png', fullPage: true }); continue;
    }
    if (full === 'water') {
      await page.waitForTimeout(1500);
      console.log('pins on map:', await page.locator('.water-pin').count(), 'pipes:', await page.locator('path.leaflet-interactive').count());
      await page.screenshot({ path: name + '_top.png' });
      await page.screenshot({ path: name + '.png', fullPage: true });
      await page.getByText('Klep by kraal').first().click(); await page.waitForTimeout(600);
      await page.screenshot({ path: name + '_valve.png' });
      await page.getByText('Hooflyn na kraal').last().click(); await page.waitForTimeout(400);
      await page.locator('button', { hasText: /Height check|Hoogtetoets/ }).click();
      await page.locator('.flow-verdict').waitFor({ timeout: 60000 });
      console.log('verdict:', await page.locator('.flow-verdict').innerText());
      await page.locator('.height-check').screenshot({ path: name + '_check.png' }); continue;
    }
    if (full === 'dots') {
      await page.locator('.map-panel-list button', { hasText: 'Land 7 ' }).first().click(); await page.waitForTimeout(1500);
      await page.getByRole('button', { name: /Edit outline|Wysig/ }).click(); await page.waitForTimeout(800);
      const n = () => page.locator('.marker-icon:not(.marker-icon-middle)').count();
      console.log('dots at start', await n()); await page.screenshot({ path: name + '_1.png' });
      await page.getByRole('button', { name: /Fewer dots/ }).click(); await page.waitForTimeout(600);
      console.log('after fewer', await n());
      await page.getByRole('button', { name: /Fewer dots/ }).click(); await page.waitForTimeout(600);
      console.log('after fewer x2', await n()); await page.screenshot({ path: name + '_2.png' });
      await page.getByRole('button', { name: /Remove dots/ }).click(); await page.waitForTimeout(600);
      await page.locator('.marker-icon:not(.marker-icon-middle)').first().click(); await page.waitForTimeout(600);
      console.log('after tap', await n()); await page.screenshot({ path: name + '_3.png' }); continue;
    }
    if (full === 'cut') {
      await page.locator('.map-panel-list button', { hasText: 'Land 7 ' }).first().click(); await page.waitForTimeout(1500);
      await page.getByRole('button', { name: /Edit outline/ }).click(); await page.waitForTimeout(800);
      await page.getByRole('button', { name: /Cut out an area/ }).click(); await page.waitForTimeout(500);
      for (const [x, y] of [[760, 420], [880, 420], [900, 520], [770, 530]]) { await page.mouse.click(x, y); await page.waitForTimeout(250); }
      await page.screenshot({ path: name + '_1.png' });
      await page.getByRole('button', { name: /Cut out$/ }).click(); await page.waitForTimeout(800);
      await page.screenshot({ path: name + '_2.png' });
      const req = page.waitForRequest(r => r.method() === 'PATCH');
      await page.getByRole('button', { name: /^Save$/ }).click();
      const r = await req; const body = JSON.parse(r.postData()); console.log(r.url().split('?')[0].split('/').pop(), 'saved ha', body.hectares ?? body.area_ha, 'rings', JSON.stringify(Object.keys(body)), body.boundary_geojson.type, body.boundary_geojson.coordinates.length);
      await page.waitForTimeout(1200); await page.screenshot({ path: name + '_3.png' }); continue;
    }
    if (full === 'animals') {
      const sec = page.locator('section, .card', { hasText: 'Animals here' }).last();
      await sec.scrollIntoViewIfNeeded(); await sec.screenshot({ path: name + '.png' }); continue;
    }
    if (full === 'date') {
      const box = page.locator('.date-box').first(); await box.scrollIntoViewIfNeeded();
      console.log('shown before:', await box.innerText());
      await page.locator('.date-native').first().fill('2027-03-31'); await page.waitForTimeout(300);
      console.log('shown after:', await box.innerText());
      await page.locator('label', { has: box }).first().screenshot({ path: name + '.png' }); continue;
    }
    if (full === 'df') {
      const sec = page.locator('section, .card', { hasText: 'Date format' }).last(); await sec.scrollIntoViewIfNeeded();
      await sec.getByRole('button', { name: /Mar/ }).click(); await page.waitForTimeout(300);
      await sec.screenshot({ path: name + '.png' }); console.log('saved choice', await page.evaluate(() => localStorage.getItem('farm.dateFormat'))); continue;
    }
    if (full === 'receipt') {
      let hit = null;
      await page.route('**/api/read-photo', async (route) => { hit = JSON.parse(route.request().postData()); await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ model: 'test', result: { supplier: 'Nexus Agri', date: '2026-12-01', total_amount: 1150, vat_amount: 150, payment_method: 'account', kind: 'expense', description: 'Roundup', items: [{ description: 'Roundup PowerMax 20L', quantity: 1, unit: 'each', amount: 1150, category: null, confidence: 'medium' }], confidence: 'medium' } }) }); });
      await page.locator('input[type=file]').first().setInputFiles(require('path').join(__dirname, 'sample-receipt.png')); await page.waitForTimeout(3000);
      console.log('sent to Cloudflare reader:', !!hit, hit && hit.mode, hit && hit.categories && hit.categories.length, 'categories');
      await page.screenshot({ path: name + '.png', fullPage: true }); continue;
    }
    if (full === 'tour') {
      for (let i = 0; i < 14; i++) {
        const sheet = page.locator('.tour-sheet'); if (!(await sheet.count())) break;
        console.log(i + 1, (await sheet.locator('h2').innerText()), '|', (await sheet.locator('.tour-new').count()) ? 'WHATS NEW' : '');
        if (i === 0) await page.screenshot({ path: name + '.png' });
        const next = sheet.getByRole('button', { name: /Next/ }); if (!(await next.count())) break; await next.click(); await page.waitForTimeout(200);
      }
      continue;
    }
    if (full === 'greenpix') {
      await page.locator('.map-tools button', { hasText: /Layers|Lae/ }).click(); await page.waitForTimeout(500);
      await page.locator('.layer-row', { hasText: /greenness/i }).locator('input').check();
      await page.locator('.layer-sheet .card-head button').click(); await page.waitForTimeout(300);
      const t0 = Date.now();
      await page.locator('.green-card', { hasText: /Satellite picture of/ }).waitFor({ timeout: 180000 });
      console.log('picture after', Math.round((Date.now() - t0) / 1000), 's:', await page.locator('.green-card').innerText());
      await page.waitForTimeout(1500); await page.screenshot({ path: name + '_green.png' });
      await page.locator('.green-card button', { hasText: 'Weak spots' }).click(); await page.waitForTimeout(1200);
      await page.screenshot({ path: name + '_patch.png' });
      // tap a field through the picture
      const vp = page.viewportSize(); await page.mouse.click(vp.width * 0.42, vp.height * 0.45); await page.waitForTimeout(800);
      console.log('after tap:', (await page.locator('.map-sheet').first().innerText().catch(() => 'no sheet')).slice(0, 200).replace(/\n/g, ' / '));
      await page.screenshot({ path: name + '_tap.png' }); continue;
    }
    if (full === 'greenmap') {
      // All fields' greenness from the real satellite store, then the coloured map layer.
      await page.locator('.map-tools button', { hasText: /Layers|Lae/ }).click(); await page.waitForTimeout(500);
      const t0 = Date.now();
      await page.getByRole('button', { name: /Update greenness for all fields/ }).click();
      await page.getByText(/^Done: |Could not/).waitFor({ timeout: 590000 });
      console.log('took', Math.round((Date.now() - t0) / 1000), 's:', await page.locator('.geo-make p.tiny').allInnerTexts());
      const rows = T.crop_health || []; console.log('rows', rows.length, 'fields', new Set(rows.map((r) => r.area_id)).size);
      await page.waitForTimeout(1500); await page.screenshot({ path: name + '_sheet.png' });
      await page.locator('.layer-sheet .btn.small[aria-label]').first().click().catch(() => {}); await page.waitForTimeout(1200);
      await page.screenshot({ path: name + '.png' }); continue;
    }
    if (full === 'greenhist') {
      // Season history for one field from the real satellite store; saved rows are kept in the mock.
      const card = page.locator('section, .card', { hasText: 'Crop health' }).last();
      await card.getByRole('button', { name: /Fill in from the satellite/ }).scrollIntoViewIfNeeded();
      const t0 = Date.now();
      await card.getByRole('button', { name: /Fill in from the satellite/ }).click();
      await card.getByText(/new points added|Could not/).waitFor({ timeout: 280000 });
      console.log('took', Math.round((Date.now() - t0) / 1000), 's:', await card.locator('.chh p.small').allInnerTexts());
      console.log('rows:', JSON.stringify((T.crop_health || []).map((r) => [r.date, r.ndvi, r.cloud])));
      await card.locator('.chh').scrollIntoViewIfNeeded(); await page.waitForTimeout(600);
      const svg = card.locator('.chh svg'); if (await svg.count()) { const b = await svg.boundingBox(); await page.mouse.move(b.x + b.width * 0.5, b.y + b.height / 2); await page.waitForTimeout(300); }
      await card.locator('.chh').screenshot({ path: name + '.png' }); continue;
    }
    if (full === 'crophealth') {
      // Real satellite pictures (sentinel-cogs on AWS, reachable from the build machine); Supabase stays mocked.
      const card = page.locator('section, .card', { hasText: 'Crop health' }).last();
      await card.scrollIntoViewIfNeeded(); await card.getByRole('button', { name: /Check from satellite/ }).click();
      await card.locator('canvas').waitFor({ timeout: 60000 }); await page.waitForTimeout(500);
      await card.screenshot({ path: name + '_1.png' });
      await card.locator('select').last().waitFor({ timeout: 60000 }).catch(() => {});
      const want = process.env.DATE || 'Sep';
      const opt = await card.locator('select').last().locator('option').evaluateAll((os, w) => (os.find((o) => o.textContent.includes(w) || o.value.includes(w)) || {}).value, want);
      if (opt) {
        await card.locator('select').last().selectOption(opt); await page.waitForTimeout(1500);
        await card.locator('canvas').waitFor({ timeout: 60000 });
        await page.waitForFunction(() => !document.body.innerText.includes('Fetching the newest'), null, { timeout: 60000 });
        await card.getByRole('button', { name: 'Zones' }).click().catch(() => {});
        const base = card.locator('input[placeholder="150"]'); if (await base.count()) await base.fill('150');
        await page.waitForTimeout(400); await card.screenshot({ path: name + '_2.png' });
      }
      console.log((await card.innerText()).replace(/\n+/g, ' / ').slice(0, 900)); continue;
    }
    if (full === 'pick') {
      await page.locator('.map-panel-list button', { hasText: 'Land 7 ' }).first().click(); await page.waitForTimeout(1500);
      await page.screenshot({ path: name + '.png' }); continue;
    }
    if (full === 'survey') {
      await page.screenshot({ path: name + '_1.png' });
      await page.getByRole('radio').nth(3).click(); await page.waitForTimeout(400);
      await page.screenshot({ path: name + '_2.png' });
      await page.locator('.fb-options .chip').nth(1).click(); await page.waitForTimeout(400);
      await page.locator('.fb-sheet textarea').fill('Die kaart is te besig');
      await page.locator('.fb-sheet input').first().fill('Wessel Steyn');
      await page.locator('.fb-sheet input[type=tel]').fill('082 555 1234');
      await page.screenshot({ path: name + '_3.png' });
      const req = page.waitForRequest(r => r.url().includes('app_feedback') && r.method() === 'POST');
      await page.getByText(/Send|Stuur/).click();
      console.log('POST body:', (await req).postData());
      await page.waitForTimeout(500);
      await page.screenshot({ path: name + '_4.png' });
    } else await page.screenshot({ path: name + '.png', fullPage: full === 'full' });
    console.log(name, (await page.locator('body').innerText()).slice(0, +(process.env.TXT || 150)).replace(/\n/g, ' / '));
  }
  await b.close();
})();

// SLOW2

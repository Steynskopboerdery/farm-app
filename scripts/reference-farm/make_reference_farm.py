# Makes the SQL for the "Reference farm": a made-up farm with every part of the app filled in, used to show
# people the app and for the How to use pictures. Nothing here is real farm data. Run:
#   python3 scripts/reference-farm/make_reference_farm.py > /tmp/ref.sql
# then run the SQL on Supabase. It first removes the old Reference farm data, so it can be run again.
import json, math, uuid, random
from datetime import date, timedelta

random.seed(7)
NS = uuid.UUID('6f1c1e0a-5b8e-4c55-9d0e-0a7e5ef00000')
def R(name): return str(uuid.uuid5(NS, name))  # the real id
def U(name): return '~' + name  # turned into the same id by the database (uuid v5), keeps the SQL short

FARM = R('farm')
OWNER = 'd439c69e-91a6-4922-8964-bdf5a4bc1fa3'  # Nicholas (owner of the Reference farm)
WORKERS = [  # made-up people; they have no password and cannot log in
    ('w1', 'Sipho Mokoena', 'Foreman', 'reference-sipho@example.com'),
    ('w2', 'Johan Pieterse', 'Tractor driver', 'reference-johan@example.com'),
    ('w3', 'Anna Jacobs', 'Livestock', 'reference-anna@example.com'),
]
LAT0, LNG0 = -34.4400, 19.9200
KM_LAT = 1 / 111.0
KM_LNG = 1 / (111.0 * math.cos(math.radians(abs(LAT0))))

out = []
def q(v):
    if v is None: return 'null'
    if isinstance(v, bool): return 'true' if v else 'false'
    if isinstance(v, (int, float)): return repr(round(v, 6)) if isinstance(v, float) else str(v)
    if isinstance(v, (dict, list)) and not (isinstance(v, list) and v and isinstance(v[0], int)):
        return "'" + json.dumps(v, ensure_ascii=False).replace("'", "''") + "'::jsonb"
    if isinstance(v, list): return "'{" + ','.join(str(x) for x in v) + "}'"
    if isinstance(v, date): return f"'{v.isoformat()}'"
    return "'" + str(v).replace("'", "''") + "'"
def jv(v):
    if isinstance(v, date): return v.isoformat()
    if isinstance(v, list) and v and isinstance(v[0], int): return v
    return v
ROWS = {}  # every row by table, for the test pictures (--json)
def ins(table, rows):
    ROWS.setdefault(table, []).extend(rows)
    # Rows are grouped by which columns they fill, so a column left empty keeps its default (e.g. permissions, stock_take).
    groups = {}
    for r in rows:
        key = tuple(c for c in r if c != 'farm_id' and r[c] is not None)
        groups.setdefault(key, []).append(r)
    for cols, grp in groups.items():
        data = {'c': list(cols), 'r': [[jv(r[c]) for c in cols] for r in grp]}  # column names once, then rows of values
        j = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
        has_farm = 'farm_id' in grp[0]
        sel = ','.join(f'x.{c}' for c in cols)
        out.append(f"insert into public.{table} ({'farm_id,' if has_farm else ''}{','.join(cols)}) select {chr(39) + FARM + chr(39) + '::uuid,' if has_farm else ''}{sel} "
                   f"from jsonb_populate_recordset(null::public.{table}, pg_temp.fx($j${j}$j$::jsonb)) x;")
def F(**k): return {'farm_id': FARM, **k}
def D(x):
    y, m, d = (int(v) for v in x.split('-'))
    return date(y, m, d)

# ---------- clean out an earlier run ----------
TABLES = ['messages', 'chat_reads', 'bank_lines', 'payees', 'pay_lines', 'pay_runs', 'staff_pay', 'work_diary', 'shifts',
          'leave_requests', 'staff', 'payments', 'invoices', 'sale_items', 'sales', 'customers', 'costs', 'budget_lines',
          'budget_years', 'planning_estimates', 'tax_livestock', 'farm_assets', 'vehicle_logs', 'vehicles', 'map_pins',
          'water_checks', 'water_pipes', 'water_points', 'rain_readings', 'tasks', 'head_counts', 'shearing_plans',
          'breeding_plans', 'animal_events', 'pasture_tests', 'mineral_advice_rules', 'livestock_groups', 'crop_health',
          'plant_checks', 'soil_tests', 'record_templates', 'inventory_movements', 'inventory_items', 'harvests',
          'field_operations', 'plantings', 'seasons', 'camps', 'fields', 'species_reference', 'farm_settings', 'farm_members', 'farm_invites']
out.append("""create or replace function pg_temp.fx(j jsonb) returns jsonb language sql as $f$
  select jsonb_agg((select jsonb_object_agg(j->'c'->>(i - 1)::int, case when jsonb_typeof(v) = 'string' and left(v #>> '{}', 1) = '~'
    then to_jsonb(extensions.uuid_generate_v5('6f1c1e0a-5b8e-4c55-9d0e-0a7e5ef00000'::uuid, substr(v #>> '{}', 2))::text) else v end)
    from jsonb_array_elements(r) with ordinality as t(v, i)))
  from jsonb_array_elements(j->'r') r $f$;""")
out.append("do $d$ declare t text; begin foreach t in array array[" + ','.join(f"'{t}'" for t in TABLES) +
           f"] loop execute format('delete from public.%I where farm_id = %L', t, '{FARM}'); end loop; end $d$;")
out.append(f"delete from public.farms where id = '{FARM}';")

# ---------- people (made-up logins with no password) ----------
for k, name, title, email in WORKERS:
    out.append(f"""insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '{R(k)}', 'authenticated', 'authenticated', '{email}', '', now(), '{{"provider":"email","providers":["email"]}}', '{{"full_name":"{name}","reference_farm":true}}', now(), now())
on conflict (id) do nothing;""")

# ---------- farm ----------
ins('farms', [dict(id=FARM, name='Reference farm', location_text='Made-up farm for showing the app (Overberg)', total_hectares=420,
                   map_center_lat=LAT0 - 0.009, map_center_lng=LNG0 + 0.015, map_zoom=14, created_by=OWNER, setup_completed_at='2026-01-10T08:00:00Z')])
ins('farm_members', [F(user_id=OWNER, role='owner', email='owner@reference.example', display_name='Nicholas (owner)', created_by=OWNER)] +
    [F(user_id=U(k), role='worker', email=email, display_name=name, created_by=OWNER,
       permissions={})
     for k, name, title, email in WORKERS])
ins('species_reference', [F(id=R('sp-sheep'), species='sheep', gestation_days=147), F(id=R('sp-cattle'), species='cattle', gestation_days=283)])
ins('farm_settings', [F(legal_name='Reference Farm (Pty) Ltd', address='Plot 1, Reference Road, Overberg, 7000', phone='000 000 0000',
                        email='accounts@reference.example', vat_registered=True, vat_number='4000000000', vat_rate=15, invoice_prefix='REF',
                        next_invoice_number=7, payment_terms_days=30, bank_name='Example Bank', bank_account_name='Reference Farm (Pty) Ltd',
                        bank_account_number='0000000001', bank_branch_code='000000', bank_account_type='cheque',
                        invoice_footer='Made-up farm: for showing the app only.', grazing_ha=160, ha_per_lsu=6, pays_sdl=False)])

# ---------- seasons ----------
S25, S26 = U('s2025'), U('s2026')
ins('seasons', [F(id=S25, year=2025, label='2025'), F(id=S26, year=2026, label='2026')])

# ---------- fields and camps (simple shapes laid out in a block) ----------
def rect(x0, y0, w, h, skew=0.0):
    pts = [(x0, y0), (x0 + w, y0 + skew), (x0 + w, y0 + h + skew), (x0, y0 + h)]
    ring = [[round(LNG0 + x * KM_LNG, 6), round(LAT0 - y * KM_LAT, 6)] for x, y in pts]
    return {'type': 'Polygon', 'coordinates': [ring + [ring[0]]]}, round(w * h * 100, 1)
FIELDS = [  # key, name, x, y, w, h, use, soil
    ('f1', 'Land 1 – Windmill', 0.0, 0.0, 0.75, 0.55, 'crop', 'Sandy loam'),
    ('f2', 'Land 2 – Long land', 0.8, 0.0, 0.6, 0.7, 'crop', 'Shale'),
    ('f3', 'Land 3 – Koppie', 1.45, 0.0, 0.55, 0.6, 'crop', 'Shale'),
    ('f4', 'Land 4 – Dam side', 2.05, 0.0, 0.7, 0.5, 'crop', 'Clay loam'),
    ('f5', 'Land 5 – Bluegum', 0.0, 0.6, 0.7, 0.6, 'crop', 'Sandy loam'),
    ('f6', 'Land 6 – Road', 0.75, 0.75, 0.65, 0.5, 'crop', 'Shale'),
    ('f7', 'Land 7 – Lucerne', 1.45, 0.65, 0.5, 0.45, 'grazing', 'Clay loam'),
    ('f8', 'Land 8 – Pasture', 2.0, 0.55, 0.75, 0.55, 'grazing', 'Clay loam'),
]
frows, FH = [], {}
for k, name, x, y, w, h, use, soil in FIELDS:
    g, ha = rect(x, y, w, h, 0.02 * (hash(k) % 3))
    FH[k] = ha
    frows.append(F(id=U(k), name=name, hectares=ha, boundary_geojson=g, boundary_source='manual', soil_type=soil, use=use,
                   pasture_type='Lucerne' if k == 'f7' else ('Ryegrass and clover' if k == 'f8' else None), notes=None, created_by=OWNER))
ins('fields', frows)
CAMPS = [('c1', 'Camp A – Kraal', 0.0, 1.25, 0.9, 0.7, 'Natural veld'), ('c2', 'Camp B – River', 0.95, 1.3, 0.9, 0.7, 'Natural veld'),
         ('c3', 'Camp C – Hill', 1.9, 1.15, 0.85, 0.8, 'Renosterveld')]
ins('camps', [F(id=U(k), name=n, hectares=rect(x, y, w, h)[1], boundary_geojson=rect(x, y, w, h)[0], boundary_source='manual', pasture_type=p, created_by=OWNER)
              for k, n, x, y, w, h, p in CAMPS])

# ---------- crops ----------
CROP = {  # field: (2025 crop, 2026 crop, cultivar 2026)
    'f1': ('canola', 'wheat', 'SST 0127'), 'f2': ('wheat', 'canola', 'Diamond'), 'f3': ('wheat', 'barley', 'Elim'),
    'f4': ('lupins', 'wheat', 'SST 0127'), 'f5': ('barley', 'oats', 'Overberg'), 'f6': ('wheat', 'lupins', 'Wonga'),
}
SEED = {'wheat': (100, 9.5), 'canola': (4, 160), 'barley': (90, 8.5), 'oats': (80, 7.0), 'lupins': (90, 11.0)}
YIELD = {'wheat': 3.6, 'canola': 1.7, 'barley': 3.9, 'oats': 2.8, 'lupins': 1.9}
pl, hv = [], []
for k, (c25, c26, cv) in CROP.items():
    ha = FH[k]
    for yr, sid, crop, cultivar in ((2025, S25, c25, None), (2026, S26, c26, cv)):
        kg, price = SEED[crop]
        pdate = D(f'{yr}-04-{18 + int(k[1])}')
        pl.append(F(id=U(f'pl-{k}-{yr}'), field_id=U(k), season_id=sid, crop=crop, cultivar=cultivar, seed_kg=round(kg * ha),
                    seed_cost=round(kg * ha * price), planting_date=pdate, expected_harvest_date=D(f'{yr}-11-{20 + int(k[1])}'), created_by=OWNER))
        done = yr == 2025 or k in ('f2', 'f3', 'f6')  # 2026: canola, barley and lupins already in
        if done:
            y = round(YIELD[crop] * random.uniform(0.85, 1.15), 2)
            hv.append(F(id=U(f'hv-{k}-{yr}'), field_id=U(k), season_id=sid, date=D(f'{yr}-11-{12 + int(k[1]) * 2}'), tons=round(y * ha, 1),
                        hectares_harvested=ha, created_by=OWNER))
pl.append(F(id=U('pl-f7'), field_id=U('f7'), season_id=S26, crop='lucerne', cultivar='SA Standard', seed_kg=round(20 * FH['f7']),
            seed_cost=round(20 * FH['f7'] * 95), planting_date=D('2024-04-10'), created_by=OWNER))
ins('plantings', pl); ins('harvests', hv)

# ---------- store, sprays and fertiliser ----------
ITEMS = [('i-roundup', 'chemical', 'Roundup', 'L', 40), ('i-prosaro', 'chemical', 'Prosaro', 'L', 10), ('i-lontrel', 'chemical', 'Lontrel', 'L', 5),
         ('i-map', 'fertiliser', 'MAP', 'kg', 2000), ('i-lan', 'fertiliser', 'LAN (28)', 'kg', 3000), ('i-wheatseed', 'seed', 'Wheat seed SST 0127', 'kg', None),
         ('i-diesel', 'other', 'Diesel', 'L', 1000), ('i-lick', 'feed', 'Winter lick', 'kg', 500)]
ins('inventory_items', [F(id=U(k), category=c, name=n, unit=u, reorder_level=r, created_by=OWNER) for k, c, n, u, r in ITEMS])
UNIT = {'Roundup': 95, 'Prosaro': 780, 'Lontrel': 610, 'MAP': 14.2, 'LAN (28)': 9.8}
ops, mv = [], []
for yr, sid in ((2025, S25), (2026, S26)):
    for k in CROP:
        ha = FH[k]; n = int(k[1])
        plan = [('spray', 'Roundup', 2.0, 'L/ha', D(f'{yr}-04-{5 + n}'), 'i-roundup'),
                ('fertiliser', 'MAP', 120, 'kg/ha', D(f'{yr}-04-{18 + n}'), 'i-map'),
                ('fertiliser', 'LAN (28)', 150, 'kg/ha', D(f'{yr}-06-{10 + n}'), 'i-lan'),
                ('spray', 'Lontrel', 0.3, 'L/ha', D(f'{yr}-06-{20 + n}'), 'i-lontrel'),
                ('spray', 'Prosaro', 0.8, 'L/ha', D(f'{yr}-07-{14 + n}'), 'i-prosaro')]
        for i, (typ, prod, rate, ru, d, item) in enumerate(plan):
            tot = round(rate * ha, 1); oid = U(f'op-{k}-{yr}-{i}')
            spray = typ == 'spray'
            ops.append(F(id=oid, field_id=U(k), season_id=sid, type=typ, date=d, product=prod, inventory_item_id=U(item), rate=rate, rate_unit=ru,
                         total_amount=tot, unit='L' if spray else 'kg', cost=round(tot * UNIT[prod], 2), withholding_period_days=28 if prod == 'Prosaro' else None,
                         spray_time='07:30' if spray else None, wind_kmh=8 if spray else None, gust_kmh=14 if spray else None, wind_dir=135 if spray else None,
                         temp_c=14 if spray else None, humidity=72 if spray else None, weather_source='logged' if spray else None, created_by=U('w2')))
            if yr == 2026:
                mv.append(F(id=U(f'mv-{k}-{i}'), item_id=U(item), date=d, quantity=-tot, field_operation_id=oid, created_by=U('w2')))
ops.append(F(id=U('op-f7-cut'), field_id=U('f7'), season_id=S26, type='other', date=D('2026-11-02'), product='Lucerne cut and baled', total_amount=420,
             unit='bales', cost=6300, notes='First cut of the season, 420 small bales.', created_by=U('w2')))
ins('field_operations', ops)
for k, c, n, u, r in ITEMS:
    if k in ('i-wheatseed',): continue
    buy = {'i-roundup': 600, 'i-prosaro': 260, 'i-lontrel': 80, 'i-map': 32000, 'i-lan': 36000, 'i-diesel': 12000, 'i-lick': 4000}[k]
    price = {'i-diesel': 21.4, 'i-lick': 7.2}.get(k, UNIT.get(n, 10))
    mv.append(F(id=U(f'buy-{k}'), item_id=U(k), date=D('2026-03-15'), quantity=buy, unit_cost=price, notes='Bought for the 2026 season', created_by=OWNER))
mv.append(F(id=U('st-roundup'), item_id=U('i-roundup'), date=D('2026-09-30'), quantity=-6, notes='Stock-take: 6 L less than the records', stock_take=True, created_by=OWNER))
ins('inventory_movements', mv)
ins('record_templates', [F(id=U('tpl1'), kind='spray', name='Wheat pre-plant', data={'product': 'Roundup', 'rate': '2', 'rateUnit': 'L/ha'}, created_by=OWNER),
                         F(id=U('tpl2'), kind='dosing', name='Ewes before lambing', data={'product': 'Ivomec', 'quantity': ''}, created_by=OWNER)])
ins('soil_tests', [F(id=U('st-f1'), field_id=U('f1'), date=D('2026-02-12'), lab='Example Soil Lab', depth_cm=15, ph_kcl=5.1, p_mg_kg=28, k_mg_kg=95,
                     ca_mg_kg=620, mg_mg_kg=140, organic_c_pct=1.3, clay_pct=14, acid_sat_pct=3, created_by=OWNER),
                   F(id=U('st-f2'), field_id=U('f2'), date=D('2026-02-12'), lab='Example Soil Lab', depth_cm=15, ph_kcl=4.6, p_mg_kg=19, k_mg_kg=68,
                     ca_mg_kg=410, mg_mg_kg=95, organic_c_pct=1.0, clay_pct=18, acid_sat_pct=9, notes='Low pH: lime before the next planting.', created_by=OWNER),
                   F(id=U('st-f4'), field_id=U('f4'), date=D('2026-02-13'), lab='Example Soil Lab', depth_cm=15, ph_kcl=5.6, p_mg_kg=34, k_mg_kg=120,
                     organic_c_pct=1.6, clay_pct=24, acid_sat_pct=1, created_by=OWNER)])
ins('plant_checks', [F(id=U('pc1'), field_id=U('f1'), date=D('2026-08-14'), lat=LAT0 - 0.002, lng=LNG0 + 0.004, crop='wheat', growth_stage='Tillering',
                       photo_paths=[], diagnosis='Septoria leaf blotch', confirmed=True, severity='light',
                       notes='Spots on the lower leaves along the bluegums. Sprayed Prosaro.', created_by=U('w1'))])
ch = []
for k, *_ in FIELDS:
    base = 0.25 + 0.05 * (int(k[1]) % 3)
    for i, d in enumerate([D('2026-04-20') + timedelta(days=16 * j) for j in range(15)]):
        peak = 0.82 if k not in ('f7', 'f8') else 0.7
        x = i / 14
        v = base + (peak - base) * math.sin(min(1, x * 1.4) * math.pi / 2) - (0.45 * max(0, x - 0.75) * 4 if k in ('f2', 'f3', 'f6') else 0)
        ch.append({'farm_id': FARM, 'area_id': U(k), 'area_kind': 'field', 'date': d, 'ndvi': round(max(0.15, v + random.uniform(-0.02, 0.02)), 3), 'cloud': 2})
ins('crop_health', ch)

# ---------- animals ----------
GR = [('g-ewes', 'Merino ewes', 'sheep', 'Merino', 'ewes', 420, 'c1', None, 'Blue ear tag'),
      ('g-rams', 'Merino rams', 'sheep', 'Merino', 'rams', 10, 'c3', None, None),
      ('g-lambs', 'Lambs 2026', 'sheep', 'Merino', 'lambs', 365, None, 'f8', 'Yellow ear tag'),
      ('g-cows', 'Bonsmara cows', 'cattle', 'Bonsmara', 'cows', 60, 'c2', None, None),
      ('g-bulls', 'Bonsmara bulls', 'cattle', 'Bonsmara', 'bulls', 3, 'c3', None, None),
      ('g-calves', 'Calves 2026', 'cattle', 'Bonsmara', 'calves', 48, 'c2', None, None)]
ins('livestock_groups', [F(id=U(k), name=n, species=s, breed=b, **{'class': c}, quantity=qn, camp_id=U(cp) if cp else None,
                           field_id=U(fd) if fd else None, tag=t, created_by=OWNER) for k, n, s, b, c, qn, cp, fd, t in GR])
ev = [
    ('e1', 'g-ewes', 'dosing', '2026-11-05', 420, 'Ivomec', None, '2027-02-05'),
    ('e2', 'g-ewes', 'vaccination', '2026-10-20', 420, 'Multivax P', None, '2027-10-20'),
    ('e3', 'g-lambs', 'weighing', '2026-11-28', 365, None, 34.5, None),
    ('e4', 'g-lambs', 'sale', '2026-10-15', 120, None, None, None),
    ('e5', 'g-lambs', 'birth', '2026-06-20', 485, None, None, None),
    ('e6', 'g-cows', 'dosing', '2026-11-12', 60, 'Dectomax pour-on', None, '2026-12-12'),
    ('e7', 'g-calves', 'birth', '2026-09-25', 50, None, None, None),
    ('e8', 'g-calves', 'death', '2026-10-02', 2, None, None, None),
    ('e9', 'g-cows', 'vaccination', '2026-08-01', 60, 'Lumpy skin', None, '2027-08-01'),
]
ins('animal_events', [F(id=U(k), group_id=U(g), type=t, date=D(d), quantity=qn, product=p, weight_kg=w, next_due=D(nd) if nd else None,
                        notes={'e4': '120 lambs to the abattoir, see sales.', 'e8': 'Two calves lost in the cold front.'}.get(k), created_by=U('w3'))
                      for k, g, t, d, qn, p, w, nd in ev] +
     [F(id=U('e10'), group_id=U('g-lambs'), type='moved', date=D('2026-11-01'), quantity=365, from_camp_id=U('c1'), to_field_id=U('f8'),
        notes='Weaned onto the pasture.', created_by=U('w3'))])
ins('breeding_plans', [F(id=U('bp1'), group_id=U('g-ewes'), joining_start_date=D('2026-11-15'), joining_end_date=D('2026-12-20'), gestation_days=150,
                         expected_birth_start=D('2027-04-14'), expected_birth_end=D('2027-05-19'), males_used=8, created_by=OWNER),
                       F(id=U('bp2'), group_id=U('g-cows'), joining_start_date=D('2026-12-01'), joining_end_date=D('2027-02-28'), gestation_days=283,
                         expected_birth_start=D('2027-09-10'), expected_birth_end=D('2027-12-07'), males_used=3, created_by=OWNER)])
ins('shearing_plans', [F(id=U('sh1'), group_id=U('g-ewes'), planned_date=D('2026-08-20'), done_date=D('2026-08-22'), kg_wool=1890, created_by=OWNER),
                       F(id=U('sh2'), group_id=U('g-ewes'), planned_date=D('2027-02-15'), created_by=OWNER)])
ins('head_counts', [F(id=U('hc1'), group_id=U('g-ewes'), date=D('2026-12-01'), counted=418, expected=420, camp_id=U('c1'), notes='Two short: check the river fence.', created_by=U('w3')),
                    F(id=U('hc2'), group_id=U('g-cows'), date=D('2026-12-01'), counted=60, expected=60, camp_id=U('c2'), created_by=U('w3'))])
ins('pasture_tests', [F(id=U('pt1'), camp_id=U('c2'), date=D('2026-09-10'), protein_pct=7.5, phosphorus_pct=0.11, calcium_pct=0.4, magnesium_pct=0.18, created_by=OWNER)])
ins('mineral_advice_rules', [F(id=U('mr1'), species='any', nutrient='phosphorus_pct', comparison='below', threshold=0.15, suggestion='Give a phosphate lick.', created_by=OWNER)])

# ---------- tasks, rain, water, pins ----------
TK = [('t1', 'Check river fence: two ewes short', '2026-12-10', 'general', None, 'c2', None, 'w3', 'open'),
      ('t2', 'Harvest Land 1 – Windmill', '2026-12-14', 'harvest', 'f1', None, None, 'w2', 'open'),
      ('t3', 'Pour-on for the cows', '2026-12-12', 'general', None, None, 'g-cows', 'w3', 'open'),
      ('t4', 'Service the green tractor (500 h)', '2026-12-18', 'general', None, None, None, 'w2', 'open'),
      ('t5', 'Clean the troughs in Camp A', '2026-12-08', 'general', None, 'c1', None, 'w1', 'open'),
      ('t6', 'Harvest Land 2 – Long land', '2026-11-16', 'harvest', 'f2', None, None, 'w2', 'done'),
      ('t7', 'Weigh the lambs', '2026-11-28', 'general', None, None, 'g-lambs', 'w3', 'done'),
      ('t8', 'Fix the gate at the shed', None, 'general', None, None, None, None, 'open'),
      ('t9', 'Order new ear tags', None, 'general', None, None, None, None, 'open'),
      ('t10', 'Move the Merino ewes to Camp B', '2026-12-12', 'general', None, 'c2', 'g-ewes', 'w1', 'open')]
HALF = {'t10': 'afternoon'}
ins('tasks', [F(id=U(k), title=ti, due_date=D(d) if d else None, time_of_day=HALF.get(k), type=ty, field_id=U(fd) if fd else None, camp_id=U(c) if c else None, group_id=U(g) if g else None,
                assigned_to=U(a) if a else None, status=st, done_at=(d + 'T15:00:00Z') if st == 'done' else None, created_by=OWNER) for k, ti, d, ty, fd, c, g, a, st in TK])
RAIN = {1: 12, 2: 8, 3: 22, 4: 38, 5: 61, 6: 74, 7: 69, 8: 58, 9: 41, 10: 27, 11: 16, 12: 6}
rr = []
for m, tot in RAIN.items():
    days = [5, 14, 23] if tot > 30 else [11, 24]
    for i, dd in enumerate(days):
        d = D(f'2026-{m:02d}-{dd:02d}')
        if d > D('2026-12-08'): continue
        rr.append(F(id=U(f'rain-{m}-{dd}'), date=d, mm=round(tot / len(days) + (2 if i == 0 else -1), 1), gauge='House', created_by=U('w1')))
ins('rain_readings', rr)
def pt(x, y): return LAT0 - y * KM_LAT, LNG0 + x * KM_LNG
WP = [('wp1', 'borehole', 'Borehole at the house', 0.4, 1.95, dict(depth_m=90, sensor_kind='pressure', sensor_id='REF-BH-1')),
      ('wp2', 'tank', 'Hill tank', 1.2, 2.0, dict(capacity_litres=20000, stand_m=2, height_m=210, check_every_days=7)),
      ('wp3', 'dam', 'Big dam', 2.45, 0.53, dict(capacity_litres=3000000)),
      ('wp4', 'trough', 'Trough Camp A', 0.5, 1.5, dict(capacity_litres=1500, check_every_days=3)),
      ('wp5', 'trough', 'Trough Camp B', 1.4, 1.6, dict(capacity_litres=1500, check_every_days=3)),
      ('wp6', 'valve', 'Valve at the kraal', 0.8, 1.7, dict(notes='Close the left handle to send all water to Camp B.')),
      ('wp7', 'windpump', 'Windpump Camp C', 2.3, 1.5, dict(depth_m=40))]
ins('water_points', [F(id=U(k), kind=kd, name=n, lat=pt(x, y)[0], lng=pt(x, y)[1], created_by=OWNER, **{
    c: e.get(c) for c in ('capacity_litres', 'stand_m', 'height_m', 'depth_m', 'sensor_kind', 'sensor_id', 'check_every_days', 'notes')}) for k, kd, n, x, y, e in WP])
ins('water_checks', [F(id=U('wc1'), water_point_id=U('wp2'), date=D('2026-12-08'), status='ok', level_pct=80, source='manual', created_by=U('w1')),
                     F(id=U('wc2'), water_point_id=U('wp3'), date=D('2026-12-05'), status='low', level_pct=35, source='manual', created_by=U('w1')),
                     F(id=U('wc3'), water_point_id=U('wp4'), date=D('2026-12-08'), status='ok', level_pct=90, source='manual', created_by=U('w3')),
                     F(id=U('wc4'), water_point_id=U('wp5'), date=D('2026-12-07'), status='broken', level_pct=10, source='manual',
                       notes='Float valve stuck.', created_by=U('w3'))])
def line(*xy): return {'type': 'LineString', 'coordinates': [[round(pt(x, y)[1], 6), round(pt(x, y)[0], 6)] for x, y in xy]}
ins('water_pipes', [F(id=U('pp1'), name='Borehole to hill tank', kind='main', diameter_mm=50, material='50 mm HDPE', line=line((0.4, 1.95), (1.2, 2.0)),
                      from_point_id=U('wp1'), to_point_id=U('wp2'), created_by=OWNER),
                    F(id=U('pp2'), name='Tank to troughs', kind='branch', diameter_mm=32, material='32 mm HDPE', line=line((1.2, 2.0), (0.8, 1.7), (0.5, 1.5)),
                      from_point_id=U('wp2'), to_point_id=U('wp4'), created_by=OWNER),
                    F(id=U('pp3'), name='Valve to Camp B', kind='branch', diameter_mm=32, material='32 mm HDPE', line=line((0.8, 1.7), (1.4, 1.6)),
                      from_point_id=U('wp6'), to_point_id=U('wp5'), created_by=OWNER)])
ins('map_pins', [F(id=U('pin1'), kind='fence', title='Fence down at the river', lat=pt(1.3, 1.98)[0], lng=pt(1.3, 1.98)[1], notes='Two poles out after the rain.', created_by=U('w3')),
                 F(id=U('pin2'), kind='erosion', title='Wash-away in Land 5', lat=pt(0.3, 1.0)[0], lng=pt(0.3, 1.0)[1], created_by=U('w1')),
                 F(id=U('pin3'), kind='weeds', title='Ryegrass patch', lat=pt(1.0, 0.3)[0], lng=pt(1.0, 0.3)[1], resolved_at='2026-07-01T10:00:00Z', created_by=U('w2'))])

# ---------- vehicles and equipment ----------
VH = [('v1', 'Green tractor 6R', 'tractor', 'hours', 500, 'REF 001'), ('v2', 'Small tractor', 'tractor', 'hours', 250, None),
      ('v3', 'Farm bakkie', 'bakkie', 'km', 15000, 'REF 123 WP'), ('v4', 'Combine harvester', 'harvester', 'hours', 300, None)]
ins('vehicles', [F(id=U(k), name=n, kind=kd, meter=m, service_interval=si, registration=r, fuel_item_id=U('i-diesel'), created_by=OWNER) for k, n, kd, m, si, r in VH])
vl = []
for i, (k, read0) in enumerate((('v1', 4120), ('v3', 86200), ('v4', 1480), ('v2', 2210))):
    for j in range(4):
        vl.append(F(id=U(f'vl-{k}-{j}'), vehicle_id=U(k), kind='fuel', date=D('2026-09-01') + timedelta(days=24 * j + i), litres=180 - 30 * i,
                    reading=read0 + (40 if k != 'v3' else 900) * (j + 1), from_store=True, created_by=U('w2')))
vl.append(F(id=U('vl-svc'), vehicle_id=U('v1'), kind='service', date=D('2026-07-10'), reading=3800, notes='500-hour service: oil and filters.', created_by=U('w2')))
ins('vehicle_logs', vl)
ins('farm_assets', [F(id=U('a1'), name='Green tractor 6R', kind='tractor', vehicle_id=U('v1'), bought_on=D('2024-08-01'), cost=1450000, method='12b'),
                    F(id=U('a2'), name='Combine harvester', kind='tractor', vehicle_id=U('v4'), bought_on=D('2022-10-15'), cost=2100000, method='12b'),
                    F(id=U('a3'), name='Planter 6 m', kind='implement', bought_on=D('2025-03-20'), cost=380000, method='12b'),
                    F(id=U('a4'), name='Boom sprayer', kind='implement', bought_on=D('2026-05-02'), cost=265000, method='12b'),
                    F(id=U('a5'), name='Farm bakkie', kind='vehicle', vehicle_id=U('v3'), bought_on=D('2023-06-01'), cost=520000, method='straight', years=5),
                    F(id=U('a6'), name='Implement shed', kind='building', bought_on=D('2021-09-01'), cost=640000, method='straight', years=20),
                    F(id=U('a7'), name='Chainsaw', kind='other', bought_on=D('2026-06-11'), cost=6200, method='small'),
                    F(id=U('a8'), name='Old disc harrow', kind='implement', bought_on=D('2019-02-01'), cost=90000, method='12b', sold_on=D('2026-05-10'), sold_for=35000)])

# ---------- money: customers, sales, invoices, payments, costs ----------
CU = [('cu1', 'Example Grain Co-op', 'Grain desk', 'grain@example.com'), ('cu2', 'Example Wool Brokers', 'Wool office', 'wool@example.com'),
      ('cu3', 'Example Abattoir', 'Buying office', 'buy@example.com')]
ins('customers', [F(id=U(k), name=n, contact_person=cp, email=e, phone='000 000 0000', vat_number='4999999999', created_by=OWNER) for k, n, cp, e in CU])
SALES = [  # key, customer, date, description, category, items[(desc, qty, unit, price, field, group)], status, paid
    ('sa1', 'cu1', '2025-12-10', 'Wheat 2025', 'crop_sale', [('Wheat B2', 210, 't', 5600, 'f2', None)], 'paid', True),
    ('sa2', 'cu1', '2025-12-18', 'Canola 2025', 'crop_sale', [('Canola', 70, 't', 8900, 'f1', None)], 'paid', True),
    ('sa3', 'cu2', '2026-09-30', 'Wool clip 2026', 'wool', [('Merino wool, 19 micron', 1890, 'kg', 98, None, 'g-ewes')], 'paid', True),
    ('sa4', 'cu3', '2026-10-15', 'Lambs to the abattoir', 'livestock_sale', [('Lambs, 120 head', 120, 'head', 1650, None, 'g-lambs')], 'paid', True),
    ('sa5', 'cu1', '2026-11-25', 'Canola 2026', 'crop_sale', [('Canola', 72, 't', 9100, 'f2', None)], 'sent', False),
    ('sa6', 'cu1', '2026-12-04', 'Barley 2026', 'crop_sale', [('Malting barley', 140, 't', 4900, 'f3', None)], 'sent', False),
]
sales, items, invs, pays = [], [], [], []
for n, (k, cu, d, desc, cat, its, st, paid) in enumerate(SALES, 1):
    sales.append(F(id=U(k), customer_id=U(cu), season_id=S25 if d < '2026-01' else S26, date=D(d), description=desc, category=cat, created_by=OWNER))
    sub = 0
    for i, (de, qy, un, pr, fd, gp) in enumerate(its):
        items.append(F(id=U(f'{k}-i{i}'), sale_id=U(k), description=de, quantity=qy, unit=un, unit_price=pr, vat_applicable=True,
                       field_id=U(fd) if fd else None, group_id=U(gp) if gp else None, created_by=OWNER))
        sub += qy * pr
    vat = round(sub * 0.15, 2)
    invs.append(F(id=U(f'inv-{k}'), sale_id=U(k), customer_id=U(cu), invoice_number=f'REF-{n:04d}', issue_date=D(d), due_date=D(d) + timedelta(days=30),
                  status=st, vat_rate=15, subtotal=sub, vat_amount=vat, total=round(sub + vat, 2), sent_at=d + 'T10:00:00Z',
                  paid_at=(str(D(d) + timedelta(days=21)) + 'T09:00:00Z') if paid else None, created_by=OWNER))
    if paid:
        pays.append(F(id=U(f'pay-{k}'), invoice_id=U(f'inv-{k}'), date=D(d) + timedelta(days=21), amount=round(sub + vat, 2), method='eft', reference=f'REF-{n:04d}', created_by=OWNER))
ins('sales', sales); ins('sale_items', items); ins('invoices', invs); ins('payments', pays)

COSTS = [  # date, division, category, amount incl VAT, supplier, description, field
    ('2026-03-15', 'crops', 'fertiliser', 870000, 'Example Fertiliser Co', 'MAP and LAN for 2026', None),
    ('2026-03-15', 'crops', 'herbicide', 120000, 'Example Agri Supplies', 'Roundup and Lontrel', None),
    ('2026-03-18', 'crops', 'fungicide', 203000, 'Example Agri Supplies', 'Prosaro', None),
    ('2026-04-02', 'crops', 'seed', 268000, 'Example Seed Co', 'Seed for 2026', None),
    ('2026-02-20', 'crops', 'lime', 64000, 'Example Lime Works', 'Lime for Land 2', 'f2'),
    ('2026-11-20', 'crops', 'contract_work', 48000, 'Example Contractors', 'Harvesting help, canola', 'f2'),
    ('2026-05-04', 'livestock', 'lick', 28800, 'Example Feeds', 'Winter lick, 4 t', None),
    ('2026-10-20', 'livestock', 'vaccines', 6400, 'Example Vet Supplies', 'Multivax P', None),
    ('2026-11-05', 'livestock', 'dosing', 5200, 'Example Vet Supplies', 'Ivomec', None),
    ('2026-08-22', 'livestock', 'shearing', 18900, 'Example Shearing Team', 'Shearing 420 ewes', None),
    ('2026-09-01', 'vehicles', 'fuel', 256800, 'Example Fuel Depot', 'Diesel 12 000 L', None),
    ('2026-07-10', 'vehicles', 'repairs', 23500, 'Example Tractor Workshop', '500-hour service', None),
    ('2026-06-14', 'vehicles', 'tyres', 18400, 'Example Tyres', 'Two bakkie tyres', None),
    ('2026-04-28', 'infrastructure', 'fencing', 34500, 'Example Hardware', 'Fence wire and droppers, Camp B', None),
    ('2026-08-05', 'infrastructure', 'water', 9800, 'Example Hardware', 'Float valves and pipe fittings', None),
    ('2026-10-01', 'infrastructure', 'electricity', 7300, 'Example Power', 'Electricity, September', None),
    ('2026-01-15', 'general', 'insurance', 42000, 'Example Insurance', 'Crop and vehicle insurance', None),
    ('2026-03-01', 'general', 'office', 1850, 'Example Telecom', 'Phone and data', None),
]
crows = [F(id=U(f'cost-{i}'), date=D(d), division=dv, category=c, amount=a, vat_amount=round(a * 15 / 115, 2), supplier=s, description=de,
           field_id=U(fd) if fd else None, season_id=S26, created_by=OWNER) for i, (d, dv, c, a, s, de, fd) in enumerate(COSTS)]

# ---------- people: staff, pay, shifts, leave, diary ----------
STAFF = [('w1', 'Sipho Mokoena', 'Foreman', 'permanent', 'monthly', 9800), ('w2', 'Johan Pieterse', 'Tractor driver', 'permanent', 'monthly', 8200),
         ('w3', 'Anna Jacobs', 'Livestock', 'permanent', 'daily', 380), ('w4', 'Piet Koopman', 'General worker', 'seasonal', 'daily', 320)]
ins('staff', [F(id=U(f'staff-{k}'), user_id=U(k) if k != 'w4' else None, full_name=n, job_title=t, phone='000 000 0000', employment_type=et,
                start_date=D('2022-03-01') if k != 'w4' else D('2026-10-01'), work_days=[1, 2, 3, 4, 5], annual_leave_days=15, sick_leave_days=10,
                family_leave_days=3, active=True, created_by=OWNER) for k, n, t, et, pb, r in STAFF])
ins('staff_pay', [{'staff_id': U(f'staff-{k}'), 'farm_id': FARM, 'pay_basis': pb, 'rate': r, 'uif': True, 'paye': 0, 'account_holder': n,
                   'bank_name': 'Example Bank', 'account_number': f'00000000{i + 2}', 'branch_code': '000000', 'account_type': 'savings'}
                  for i, (k, n, t, et, pb, r) in enumerate(STAFF)])
runs, lines = [], []
for m in (9, 10, 11):
    rid = U(f'run-{m}')
    end = (D(f'2026-{m + 1:02d}-01') - timedelta(days=1))
    runs.append(F(id=rid, period_start=D(f'2026-{m:02d}-01'), period_end=end, pay_date=end, status='final', created_by=OWNER))
    tot_gross = tot_uif_er = 0
    for k, n, t, et, pb, r in STAFF:
        if k == 'w4' and m < 10: continue
        units = 1 if pb == 'monthly' else (21 if k == 'w3' else 18)
        basic = r * units; ot = 650 if (k == 'w2' and m == 11) else 0; bonus = 0
        gross = basic + ot + bonus; uif = round(min(gross, 17712) * 0.01, 2)
        lines.append(F(id=U(f'line-{m}-{k}'), pay_run_id=rid, staff_id=U(f'staff-{k}'), pay_basis=pb, rate=r, units=units, basic=basic, overtime=ot,
                       bonus=bonus, deductions=0, uif_employee=uif, uif_employer=uif, paye=0, gross=gross, net=round(gross - uif, 2)))
        tot_gross += gross; tot_uif_er += uif
    crows.append(F(id=U(f'cost-wages-{m}'), date=end, division='labour', category='wages', amount=round(tot_gross + tot_uif_er, 2), vat_amount=0,
                   supplier=None, description=f'Wages and UIF, {end.strftime("%B %Y")}', season_id=S26, pay_run_id=rid, created_by=OWNER))
runs.append(F(id=U('run-12'), period_start=D('2026-12-01'), period_end=D('2026-12-31'), pay_date=D('2026-12-31'), status='draft', created_by=OWNER))
ins('costs', crows); ins('pay_runs', runs); ins('pay_lines', lines)
sh = []
for dd in range(7, 12):
    d = D(f'2026-12-{dd:02d}')
    sh += [F(id=U(f'sh-{dd}-w1'), staff_id=U('staff-w1'), date=d, start_time='07:00', end_time='16:00', work='Fences and water', camp_id=U('c2'), created_by=OWNER),
           F(id=U(f'sh-{dd}-w2'), staff_id=U('staff-w2'), date=d, start_time='06:30', end_time='17:00', work='Harvest' if dd >= 10 else 'Service the tractor',
             field_id=U('f1') if dd >= 10 else None, created_by=OWNER),
           F(id=U(f'sh-{dd}-w3'), staff_id=U('staff-w3'), date=d, start_time='07:00', end_time='15:30', work='Animals: count and check', camp_id=U('c1'), created_by=OWNER)]
ins('shifts', sh)
ins('leave_requests', [F(id=U('lv1'), staff_id=U('staff-w1'), type='annual', start_date=D('2026-12-21'), end_date=D('2026-12-24'), days=4, status='pending',
                         reason='Christmas with family', created_by=U('w1')),
                       F(id=U('lv2'), staff_id=U('staff-w3'), type='sick', start_date=D('2026-11-17'), end_date=D('2026-11-18'), days=2, status='approved',
                         reason='Flu', decided_by=OWNER, decided_at='2026-11-17T08:00:00Z', created_by=U('w3'))])
wd = []
for i, d in enumerate([D('2026-12-01') + timedelta(days=j) for j in range(8) if (D('2026-12-01') + timedelta(days=j)).weekday() < 5]):
    for k, note in (('w2', 'Harvesting Land 6'), ('w3', 'Moved lambs, checked troughs'), ('w4', 'Cleaned the shed')):
        wd.append(F(id=U(f'wd-{i}-{k}'), staff_id=U(f'staff-{k}'), date=d, hours=9 if k == 'w2' else 8, notes=note, created_by=OWNER))
ins('work_diary', wd)

# ---------- chats ----------
MSG = [('w1', OWNER, '2026-12-08T06:45:00Z', 'Morning! Trough in Camp B is broken again, the float valve is stuck.'),
       (OWNER, 'w1', '2026-12-08T06:52:00Z', 'Thanks Sipho. There are spare valves in the store, second shelf.'),
       ('w1', OWNER, '2026-12-08T09:30:00Z', 'Fixed. Water is running again.'),
       ('w2', OWNER, '2026-12-08T15:10:00Z', 'Land 6 is done, 74 t lupins. Starting Land 1 on Thursday if the weather holds.'),
       (OWNER, 'w2', '2026-12-08T15:20:00Z', 'Great work Johan. Please do the 500-hour service before Land 1.'),
       ('w3', OWNER, '2026-12-01T16:05:00Z', 'Counted the ewes: 418 of 420. I think two went through the river fence.'),
       (OWNER, 'w3', '2026-12-01T16:20:00Z', 'Pin it on the map please, I added a job to fix the fence.'),
       (OWNER, None, '2026-12-07T05:30:00Z', 'Everyone: harvest starts this week. Toolbox talk at the shed at 07:00 on Monday.'),
       ('w1', None, '2026-12-07T05:41:00Z', 'Will be there.')]
def who(x): return OWNER if x == OWNER else (U(x) if x else None)
out.append('alter table public.messages disable trigger notify_message;')
ins('messages', [F(id=U(f'msg-{i}'), sender_id=who(s), recipient_id=who(r), created_at=t, body=b) for i, (s, r, t, b) in enumerate(MSG)])
out.append('alter table public.messages enable trigger notify_message;')

# ---------- budget, planning, tax, bank ----------
ins('budget_years', [F(year=2026, opening_balance=350000, created_by=OWNER), F(year=2027, opening_balance=520000, created_by=OWNER)])
BL = [('income', 'crops', 'Wheat', 2150000, [12]), ('income', 'crops', 'Canola', 760000, [11, 12]), ('income', 'wool', 'Wool clip', 185000, [9]),
      ('income', 'livestock', 'Lambs', 390000, [10, 11]), ('expense', 'fertiliser', 'Fertiliser', 870000, [3, 6]),
      ('expense', 'herbicide', 'Sprays', 323000, [3, 7]), ('expense', 'seed', 'Seed', 268000, [4]), ('expense', 'fuel', 'Diesel', 300000, [3, 9]),
      ('expense', 'wages', 'Wages', 420000, list(range(1, 13))), ('expense', 'insurance', 'Insurance', 42000, [1])]
ins('budget_lines', [F(id=U(f'bl-{i}'), year=2026, kind=k, category=c, label=l, amount=a, months=m, sort=i, created_by=OWNER) for i, (k, c, l, a, m) in enumerate(BL)])
ins('planning_estimates', [F(id=U('pe1'), kind='crop', name='wheat', yield_t_per_ha=3.6, price_per_t=5600, input_cost_per_ha=7800, created_by=OWNER),
                           F(id=U('pe2'), kind='crop', name='canola', yield_t_per_ha=1.7, price_per_t=9000, input_cost_per_ha=7200, created_by=OWNER),
                           F(id=U('pe3'), kind='crop', name='barley', yield_t_per_ha=3.9, price_per_t=4900, input_cost_per_ha=7000, created_by=OWNER),
                           F(id=U('pe4'), kind='livestock', name='sheep', cost_per_head_per_year=420, weaning_pct=115, price_per_head=1650,
                             wool_kg_per_head=4.5, wool_price_per_kg=98, created_by=OWNER),
                           F(id=U('pe5'), kind='livestock', name='cattle', cost_per_head_per_year=2600, weaning_pct=85, price_per_head=9500, created_by=OWNER)])
TAXL = [('sheep', 'ewes', 400), ('sheep', 'rams', 10), ('sheep', 'lambs', 0), ('cattle', 'cows', 58), ('cattle', 'bulls', 3), ('cattle', 'calves', 0)]
VAL = {('sheep', 'ewes'): 6, ('sheep', 'rams'): 6, ('sheep', 'lambs'): 2, ('cattle', 'cows'): 40, ('cattle', 'bulls'): 50, ('cattle', 'calves'): 4}
ins('tax_livestock', [{'farm_id': FARM, 'as_at': D('2026-02-28'), 'species': s, 'class': c, 'quantity': n, 'value_each': VAL[(s, c)]} for s, c, n in TAXL])
ins('payees', [{'id': U('py1'), 'farm_id': FARM, 'name': 'Example Fertiliser Co', 'bank_name': 'Example Bank', 'account_number': '0000000101', 'branch_code': '000000', 'account_type': 'cheque', 'reference': 'REF FARM'},
               {'id': U('py2'), 'farm_id': FARM, 'name': 'Example Fuel Depot', 'bank_name': 'Example Bank', 'account_number': '0000000102', 'branch_code': '000000', 'account_type': 'cheque', 'reference': 'REF FARM'}])
ins('bank_lines', [{'id': U(f'bk{i}'), 'farm_id': FARM, 'account_label': 'Cheque', 'date': D(d), 'description': de, 'amount': a, 'line_key': f'ref-{i}', 'status': st}
                   for i, (d, de, a, st) in enumerate([('2026-12-01', 'EXAMPLE FUEL DEPOT', -256800, 'open'), ('2026-12-02', 'EXAMPLE ABATTOIR PAYMENT', 227700, 'open'),
                                                        ('2026-12-03', 'BANK FEES', -185, 'open'), ('2026-11-30', 'SALARIES NOV', -27900, 'open')])])

import sys, os
if len(sys.argv) > 2 and sys.argv[1] == '--json':
    # Test data for the screenshot script: the same rows with real ids, no SQL.
    def real(v):
        if isinstance(v, str) and v.startswith('~'): return R(v[1:])
        if isinstance(v, date): return v.isoformat()
        return v
    data = {t: [{k: real(v) for k, v in r.items() if v is not None} for r in rows] for t, rows in ROWS.items()}  # empty = the table default
    data['farm'] = data.pop('farms')[0]
    json.dump(data, open(sys.argv[2], 'w'), ensure_ascii=False, indent=0)
    print('wrote', sys.argv[2], sum(len(v) for v in data.values() if isinstance(v, list)), 'rows'); sys.exit()
helper, body = out[0], out[1:]
parts, cur = [], []
for st in body:
    if cur and sum(len(x) for x in cur) + len(st) > 28000 and not st.startswith('alter table public.messages enable'):
        parts.append(cur); cur = []
    cur.append(st)
parts.append(cur)
folder = sys.argv[1] if len(sys.argv) > 1 else '.'
for i, p in enumerate(parts, 1):
    open(os.path.join(folder, f'ref-{i}.sql'), 'w').write(helper + '\n' + '\n'.join(p) + '\n')
print(len(parts), 'files')

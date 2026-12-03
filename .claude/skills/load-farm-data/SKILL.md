---
name: load-farm-data
description: Use when Nicholas asks to add or change real farm data in FarmPlans (fields, camps, outlines, water pins, staff, map layers). Looks at the data first, makes the change in Supabase and confirms.
---

# Load farm data

Data is in Supabase project `eozzivvksyhuhwidoobj`. Spitskop farm id: `b4671dee-d3d0-4f49-8724-7fd2d912beb6`. Nicholas asked for this kind of work to just be done, so no need to ask again for what he requested.

1. **Look first.** Query the table (Supabase `execute_sql`) for what already exists, so nothing is duplicated. Spitskop has 39 fields (491.9 ha) loaded from the paper farm map; only "OUD – Ou Skool" has a drawn outline.
2. Make the change with SQL scoped by `farm_id`. Use inserts/updates, not deletes. Before any delete or bulk update, show Nicholas what will change and ask.
3. Outlines are GeoJSON polygons in the fields table; map pins (boreholes, springs, dams, water) are map pins; map layers are in `map_layers` (per farm). Check the column names with `list_tables` before writing.
4. Re-read the rows after the change and confirm the counts. Tell Nicholas in plain language what was added.
5. Never put money or bank details anywhere a worker can read, and never copy private details to outside services.

Still open (from the notes): the remaining field outlines, and the two boreholes, springs and dams as water pins.

# Fresh-food keeping times (seed table)

Research date: 2026-10-31. Purpose: seed data for fresh-food keeping times (README answer 4: a researched table is the primary source; unknown items are web-searched later and appended).

## Method and sources

- **Primary dataset: USDA FSIS FoodKeeper data**, version 128 (`FMA-Data-v128.xlsx`, modified 2018-09-06, marked `Current_Version: Yes`), cited per row as `FK #<product ID>`.
  - Owner URL: <https://www.fsis.usda.gov/shared/data/EN/foodkeeper.json> (listed on <https://catalog.data.gov/dataset/fsis-foodkeeper-data>). FSIS returns HTTP 403 to automated fetches, so the file was read from the Internet Archive's copy of that exact URL: <https://web.archive.org/web/20250702182320/https://www.fsis.usda.gov/shared/data/EN/foodkeeper.json> (SHA-256 of the decompressed JSON: `037df0d301126acd8a48824506f04d49d8be1a1144b81fa69e4170228dc2e91a`).
  - Field documentation: <https://www.fsis.usda.gov/sites/default/files/media_file/2020-06/Data-Documentation-FoodKeeper-Application.pdf>.
- **FDA Refrigerator & Freezer Storage Chart** (March 2018), <https://www.fda.gov/media/74435/download>, cited as `FDA chart`. Used to cross-check meat, poultry, seafood, eggs and leftovers. Fridge = 40°F (4°C), freezer = 0°F (−18°C).
- **FDA, "Are You Storing Food Safely?"**, <https://www.fda.gov/consumers/consumer-updates/are-you-storing-food-safely>, cited as `FDA 2h`: refrigerated foods must not sit at room temperature for more than 2 hours, or 1 hour when the air is above 90°F (32°C).
- **UK Food Standards Agency, Home food fact checker**, <https://www.gov.uk/government/publications/home-food-fact-checker/home-food-fact-checker>, cited as `FSA rice`: cool rice quickly, ideally within 1 hour; keep it in the fridge and eat it within 24 hours; reheat it only once.
- **FSANZ 2-hour/4-hour rule**, <https://www.foodstandards.gov.au/business/food-safety/2-hour-4-hour-rule>, cited as `FSANZ 2/4`: total time between 5°C and 60°C under 2 h means the food can go back in the fridge; 2–4 h means use it now and do not refrigerate it again; over 4 h means throw it away.
- **Thai Department of Health, Bureau of Nutrition (สำนักโภชนาการ กรมอนามัย)**, <https://nutrition2.anamai.moph.go.th/th/rrhlnews/207900>, cited as `TH DoH`: reheat cooked food that has stood for more than 2 h; do not eat cooked food that has stood for more than 4 h without reheating; store cooked and fresh food below 5°C. Heat warning about coconut-milk dishes: <https://multimedia.anamai.moph.go.th/news/news120563/>.

### How to read the table

- **`—`** means the source gives no number; use the package date when there is one.
- **Units:** converted to days with 1 week = 7 days and 1 month = 30 days.
- **days_use** is the conservative value for reminders. It is `days_min`, or lower when a stricter primary source exists (for example, rice).
- **Start date (clock):** FoodKeeper has two kinds of fields. `DOP_*` counts from the date of purchase. Plain fields count from the package date or the date the food was cooked. `*_After_Opening` counts from opening. The notes column shows which applies: **purchase**, **cooked**, **opened**, or **package**. If a package date comes first, it wins.
- **Freezer times are for quality only.** Food kept at −18°C stays safe indefinitely (FDA chart). The app can treat the freezer as a "best quality by" reminder.
- **Room temperature (~30°C, Thailand):** No primary source gives day counts for perishables at tropical room temperature. Perishable rows therefore use `days_use = 0` with the hour limit in notes. Thai kitchens are often above 32°C, so the **1-hour** limit (`FDA 2h`) is the safer default. FoodKeeper `Pantry` values assume a temperate pantry (about 20°C). Rows that reuse them for Thai room temperature are labelled `estimate (temperate pantry)` and count as "no primary source" for 30°C.
- **Row source kinds:** `FK #ID` / `FDA chart` = direct primary source. `proxy: FK #ID` = the closest FoodKeeper item, because the Thai item is not listed (caveat in notes). `no primary source (estimate)` = our own conservative estimate, clearly not sourced.

## Main table

| item | Thai name | category | location | days_min | days_max | days_use | source | notes |
|---|---|---|---|---|---|---|---|---|
| Pork, whole cuts (chops, loin, shoulder, ribs) | หมู (ชิ้น) | meat | fridge | 3 | 5 | 3 | FK #63, #64, #72, #74; FDA chart | purchase |
| Pork, whole cuts | หมู (ชิ้น) | meat | freezer | 120 | 360 | 120 | FK #63, #74 | quality only |
| Pork, ground / minced | หมูสับ | meat | fridge | 1 | 2 | 1 | FK #73; FDA chart | purchase |
| Pork, ground / minced | หมูสับ | meat | freezer | 90 | 120 | 90 | FK #73; FDA chart | quality only |
| Beef, whole cuts (steak, stew cubes) | เนื้อวัว | meat | fridge | 3 | 5 | 3 | FK #40, #41; FDA chart | purchase |
| Beef, whole cuts | เนื้อวัว | meat | freezer | 120 | 360 | 120 | FK #40; FDA chart (steaks 6–12 mo) | quality only |
| Beef, ground / minced | เนื้อสับ | meat | fridge | 1 | 2 | 1 | FK #43; FDA chart | purchase |
| Beef, ground / minced | เนื้อสับ | meat | freezer | 90 | 120 | 90 | FK #43; FDA chart | quality only |
| Variety meats (liver, intestine, etc.) | เครื่องใน | meat | fridge | 1 | 2 | 1 | FDA chart | purchase |
| Variety meats | เครื่องใน | meat | freezer | 90 | 120 | 90 | FDA chart | quality only |
| Chicken, parts (breast, thigh, leg) | ไก่ (ชิ้น) | poultry | fridge | 1 | 2 | 1 | FK #116, #117, #118; FDA chart | purchase |
| Chicken, parts | ไก่ (ชิ้น) | poultry | freezer | 270 | 270 | 270 | FK #117; FDA chart | quality only |
| Chicken, whole | ไก่ทั้งตัว | poultry | fridge | 1 | 2 | 1 | FK #113; FDA chart | purchase |
| Chicken, whole | ไก่ทั้งตัว | poultry | freezer | 360 | 360 | 360 | FK #113; FDA chart | quality only |
| Chicken, ground / minced | ไก่สับ | poultry | fridge | 1 | 2 | 1 | FK #115 | purchase |
| Chicken, ground / minced | ไก่สับ | poultry | freezer | 90 | 120 | 90 | FK #115 | quality only |
| Raw meat, poultry, seafood (all) | เนื้อสัตว์/อาหารทะเลดิบ | meat/poultry/seafood | room | 0 | 0 | 0 | FDA 2h | ≤2 h total out of fridge; ≤1 h above 32°C |
| Fish, lean (e.g. tilapia, sea bass, snapper) | ปลา (เนื้อขาว) เช่น ปลานิล ปลากะพง | seafood | fridge | 1 | 2 | 1 | FK #144, #145; FDA chart | purchase. FoodKeeper lists cod/pollock/etc.; Thai species classed by fat content |
| Fish, lean | ปลา (เนื้อขาว) | seafood | freezer | 120 | 240 | 120 | FK #144, #145; FDA chart | quality only |
| Fish, fatty (e.g. mackerel, salmon, catfish) | ปลาทู ปลาแซลมอน ปลาดุก | seafood | fridge | 1 | 2 | 1 | FK #146; FDA chart | purchase |
| Fish, fatty | ปลาทู ปลาแซลมอน ปลาดุก | seafood | freezer | 60 | 90 | 60 | FK #146; FDA chart | quality only |
| Shrimp | กุ้ง | seafood | fridge | 1 | 3 | 1 | FK #151; FDA chart (1–2 d) | purchase |
| Shrimp | กุ้ง | seafood | freezer | 90 | 540 | 90 | FDA chart (3–6 mo); FK #151 (6–18 mo) | quality only; sources differ, FDA used |
| Squid | ปลาหมึก | seafood | fridge | 1 | 3 | 1 | FK #152; FDA chart (1–2 d) | purchase |
| Squid | ปลาหมึก | seafood | freezer | 90 | 540 | 90 | FDA chart (3–6 mo); FK #152 (6–18 mo) | quality only; FDA used |
| Shellfish, live (mussels, clams, oysters, crab) | หอยแมลงภู่ หอยลาย หอยนางรม ปู (เป็น) | seafood | fridge | 1 | 10 | 1 | FK #157 (1–2 d); FK #160 (5–10 d) | purchase. FoodKeeper has two conflicting entries; the stricter one is used. Discard any that die before cooking |
| Shellfish, live | หอย ปู (เป็น) | seafood | freezer | 60 | 90 | 60 | FK #157 | quality only |
| Shellfish, shucked | หอยแกะเปลือก | seafood | fridge | 3 | 10 | 3 | FK #153 | purchase |
| Shellfish, shucked | หอยแกะเปลือก | seafood | freezer | 90 | 120 | 90 | FK #153 | quality only |
| Fish, cooked | ปลาปรุงสุก | leftovers | fridge | 3 | 4 | 3 | FK #148; FDA chart | cooked |
| Fish, cooked | ปลาปรุงสุก | leftovers | freezer | 30 | 60 | 30 | FK #148 (FDA chart: 4–6 mo) | quality only |
| Shellfish, cooked | อาหารทะเลปรุงสุก | leftovers | fridge | 3 | 4 | 3 | FK #162 | cooked |
| Shellfish, cooked | อาหารทะเลปรุงสุก | leftovers | freezer | 30 | 90 | 30 | FK #162 | quality only |
| Eggs, in shell | ไข่ไก่ (ทั้งเปลือก) | eggs | fridge | 21 | 35 | 21 | FK #21; FDA chart | purchase. Do not freeze in shell |
| Eggs, in shell | ไข่ไก่ (ทั้งเปลือก) | eggs | room | — | — | 7 | **no primary source (estimate)** | US sources assume washed, refrigerated eggs (2 h rule). Thai eggs are sold unrefrigerated; no primary source covers 30°C. Prefer the fridge |
| Eggs, raw yolks/whites | ไข่แดง/ไข่ขาวดิบ | eggs | fridge | 2 | 4 | 2 | FK #22; FDA chart | opened (cracked) |
| Eggs, raw yolks/whites | ไข่แดง/ไข่ขาวดิบ | eggs | freezer | 360 | 360 | 360 | FK #22; FDA chart | quality only |
| Eggs, hard-boiled | ไข่ต้ม | eggs | fridge | 7 | 7 | 7 | FK #23; FDA chart | cooked. Do not freeze |
| Tofu, packaged (firm) | เต้าหู้แข็ง (แพ็ก) | soy | fridge | 7 | 7 | 7 | FK #168 | purchase; the package date wins if earlier. FoodKeeper does not split soft/firm |
| Tofu, packaged | เต้าหู้ (แพ็ก) | soy | freezer | 150 | 150 | 150 | FK #168 | quality only; texture becomes spongy; not for silken/egg tofu |
| Tofu, soft / unpackaged market tofu | เต้าหู้อ่อน / เต้าหู้ขาวตลาด | soy | fridge | — | — | 2 | **no primary source (estimate)** | Unpackaged, unpasteurized; keep in water, change water daily |
| Fresh rice noodles / fresh egg noodles | ก๋วยเตี๋ยวเส้นสด (เส้นใหญ่ เส้นเล็ก) / บะหมี่เหลือง | noodles | fridge | 3 | 5 | 2 | proxy: FK #177 (cooked pasta) | FoodKeeper has no fresh rice noodle. days_use lowered to 2 (estimate); noodles harden in the fridge |
| Fresh rice noodles | ก๋วยเตี๋ยวเส้นสด | noodles | room | — | — | 1 | **no primary source (estimate)** | Sold unrefrigerated in Thailand; follow the package date if any |
| Fresh noodles | เส้นสด | noodles | freezer | 30 | 60 | 30 | proxy: FK #177 | quality only |
| Cooked rice | ข้าวสวย | leftovers | fridge | 1 | 6 | 1 | FSA rice (24 h); FK #178 (4–6 d) | cooked. Sources conflict; the stricter FSA value is used (*Bacillus cereus*). Chill within 1 h, reheat only once |
| Cooked rice | ข้าวสวย | leftovers | freezer | 180 | 180 | 180 | FK #178; FSA rice | quality only; freeze within 1 h of cooking (FSA) |
| Cooked rice | ข้าวสวย | leftovers | room | 0 | 0 | 0 | FSA rice; FDA 2h | Do not leave it in the rice cooker or pot to cool; refrigerate within 1 h |
| Leftovers with meat, fish, poultry or egg | กับข้าวเหลือ (มีเนื้อสัตว์/ไข่) | leftovers | fridge | 3 | 4 | 3 | FK #173; FDA chart | cooked |
| Leftovers with meat, fish, poultry or egg | กับข้าวเหลือ | leftovers | freezer | 60 | 90 | 60 | FK #173; FDA chart | quality only |
| Leftovers without meat (cooked vegetables) | ผัดผักเหลือ | leftovers | fridge | 3 | 4 | 3 | FK #174 | cooked |
| Leftovers without meat | ผัดผักเหลือ | leftovers | freezer | 30 | 60 | 30 | FK #174 | quality only |
| Curries and soups (incl. coconut-milk curries) | แกง ต้ม (รวมแกงกะทิ) | leftovers | fridge | 3 | 4 | 3 | FK #193; FDA chart (soups & stews) | cooked. Thai DoH warns coconut-milk dishes spoil fast in heat |
| Curries and soups | แกง ต้ม | leftovers | freezer | 60 | 90 | 60 | FK #193; FDA chart | quality only |
| Cooked food (all) | อาหารปรุงสุก | leftovers | room | 0 | 0 | 0 | FDA 2h; TH DoH; FSANZ 2/4 | ≤2 h (≤1 h above 32°C). TH DoH: reheat after 2 h; discard if unreheated over 4 h |
| Bread, commercial packaged | ขนมปังแผ่น (แพ็ก) | bakery | room | 14 | 18 | 3 | FK #195 (`estimate (temperate pantry)`); **no primary source for 30°C** | purchase. Mould grows faster at 30°C; days_use 3 is our estimate. The package date wins |
| Bread, commercial packaged | ขนมปังแผ่น (แพ็ก) | bakery | fridge | 14 | 21 | 14 | FK #195 | opened |
| Bread, commercial packaged | ขนมปังแผ่น (แพ็ก) | bakery | freezer | 90 | 150 | 90 | FK #195 | quality only |
| Bread, bakery / homemade | ขนมปังร้านเบเกอรี่/ทำเอง | bakery | room | 3 | 5 | 2 | FK #574 (`estimate (temperate pantry)`) | No preservatives. FK #574's "Refrigerate 2–3 months" looks like a data error (likely a freezer value) and is not used |
| Milk, pasteurized, opened | นมพาสเจอร์ไรส์ (เปิดแล้ว) | dairy | fridge | — | — | 3 | **no primary source (estimate)** | FK #27 gives only "package use-by date". Use the package date; 3 days after opening is our estimate |
| Milk, pasteurized | นมพาสเจอร์ไรส์ | dairy | freezer | 90 | 90 | 90 | FK #27 | quality only |
| Milk, UHT, opened | นม UHT (เปิดแล้ว) | dairy | fridge | 5 | 7 | 5 | FK #644 (shelf-stable milk) | opened. FK #659 (ultra-pasteurized refrigerated milk) gives 7–10 |
| Milk, UHT, unopened | นม UHT (ยังไม่เปิด) | dairy | room | — | — | — | FK #644 | Use the package date (FK: 6–12 mo from purchase) |
| Fish sauce, opened | น้ำปลา (เปิดแล้ว) | condiment | room | — | — | 180 | **no primary source (estimate)** | Not in FoodKeeper. Very high salt; the package date wins if earlier. 180 days after opening is our quality estimate |
| Oyster sauce, opened | ซอสหอยนางรม (เปิดแล้ว) | condiment | fridge | 90 | 180 | 90 | FK #434 | opened |
| Soy sauce, opened | ซีอิ๊ว (เปิดแล้ว) | condiment | fridge | 30 | 30 | 30 | FK #360 | opened. FoodKeeper: safe at room temperature after opening; the limit is quality |
| Chili paste (nam prik pao), opened | น้ำพริกเผา (เปิดแล้ว) | condiment | fridge | — | — | 30 | **no primary source (estimate)** | Not in FoodKeeper; oil- and sugar-based, cooked. Estimate only |
| Thai curry paste, opened | พริกแกง (เปิดแล้ว) | condiment | fridge | 5 | 5 | 5 | FK #560 (Thai red curry paste) | opened. Fresh market paste: no primary source |
| Chili sauce (bottled), opened | ซอสพริก (เปิดแล้ว) | condiment | fridge | 180 | 180 | 180 | FK #348 | opened. FoodKeeper: safe at room temperature; refrigeration is for quality |
| Ketchup, opened | ซอสมะเขือเทศ (เปิดแล้ว) | condiment | fridge | 180 | 180 | 180 | FK #348 | opened |
| Mayonnaise, opened | มายองเนส (เปิดแล้ว) | condiment | fridge | 60 | 60 | 60 | FK #350 | opened. FoodKeeper says commercial mayo is safe at room temperature; at 30°C keep it in the fridge (our call) |
| Coconut milk, canned or UHT box, opened | กะทิกล่อง/กระป๋อง (เปิดแล้ว) | condiment | fridge | 4 | 10 | 4 | FK #602 (canned, 4 d); FK #429 (refrigerated coconut-milk beverage, 7–10 d) | opened. Cooking coconut milk matches #602 |
| Coconut milk, canned, opened | กะทิกล่อง/กระป๋อง (เปิดแล้ว) | condiment | freezer | 90 | 90 | 90 | FK #602 | quality only; may separate |
| Coconut milk, fresh-squeezed (market) | กะทิสด (คั้นสด) | condiment | fridge | — | — | 1 | **no primary source (estimate)** | Not in FoodKeeper. TH DoH: coconut-milk foods spoil quickly in heat |
| Coconut milk, opened or fresh | กะทิ (เปิดแล้ว/สด) | condiment | room | 0 | 0 | 0 | FDA 2h; TH DoH | ≤2 h (≤1 h above 32°C) |
| Morning glory | ผักบุ้ง | vegetable | fridge | 1 | 4 | 1 | proxy: FK #287 (greens) | purchase |
| Chinese kale | คะน้า | vegetable | fridge | 2 | 5 | 2 | proxy: FK #275 (bok choy), FK #423 (kale) | purchase |
| Bok choy | ผักกวางตุ้ง | vegetable | fridge | 2 | 3 | 2 | FK #275 | purchase |
| Leafy greens (all) | ผักใบเขียว | vegetable | freezer | 300 | 360 | 300 | FK #275, #287 | quality only; blanch first |
| Cabbage | กะหล่ำปลี | vegetable | fridge | 7 | 14 | 7 | FK #278 | purchase |
| Cucumber | แตงกวา | vegetable | fridge | 4 | 6 | 4 | FK #283 | purchase. Do not freeze |
| Tomato | มะเขือเทศ | vegetable | room | 7 | 7 | 3 | FK #306 (`estimate (temperate pantry)`) | FoodKeeper: ripen at room temperature, then 7 days; no fridge value. days_use 3 is our estimate for 30°C |
| Tomato (incl. cherry) | มะเขือเทศ (รวมมะเขือเทศราชินี) | vegetable | fridge | 5 | 5 | 5 | FK #600 (cherry tomatoes) | package/ripe; used for all tomatoes |
| Long bean | ถั่วฝักยาว | vegetable | fridge | 3 | 5 | 3 | proxy: FK #273 (green beans) | purchase |
| Long bean | ถั่วฝักยาว | vegetable | freezer | 240 | 240 | 240 | proxy: FK #273 | quality only |
| Bean sprouts | ถั่วงอก | vegetable | fridge | 5 | 10 | 3 | FK #549 | purchase. FK #679 lists 4–6 weeks (looks wrong; not used). days_use lowered to 3 (estimate); a known raw-sprout risk |
| Chili, fresh | พริกสด | vegetable | fridge | 7 | 7 | 7 | FK #548 (hot peppers) | purchase; keep dry |
| Chili, fresh | พริกสด | vegetable | freezer | 270 | 270 | 270 | FK #548 | quality only |
| Thai sweet basil | โหระพา | herb | fridge | 10 | 10 | 10 | FK #509 (basil, fresh) | purchase; leaves discolour in the cold |
| Thai sweet basil | โหระพา | herb | room | 5 | 5 | 2 | FK #509 (`estimate (temperate pantry)`) | Stems in water; days_use 2 is our estimate for 30°C |
| Holy basil | กะเพรา | herb | fridge | 7 | 10 | 7 | proxy: FK #288 (herbs) | purchase |
| Coriander | ผักชี | herb | fridge | 7 | 21 | 7 | FK #506 (cilantro, 14–21); FK #288 (herbs, 7–10) | The stricter general-herb value is used |
| Spring onion | ต้นหอม | herb | fridge | 7 | 7 | 7 | FK #295 | purchase. FK #295 room value (1 month) looks wrong for green onions; not used |
| Lemongrass | ตะไคร้ | herb | fridge | 7 | 9 | 7 | FK #505 | purchase |
| Lemongrass | ตะไคร้ | herb | freezer | 180 | 180 | 180 | FK #505 | quality only |
| Galangal | ข่า | herb | fridge | 14 | 21 | 14 | proxy: FK #286 (ginger root) | purchase |
| Galangal | ข่า | herb | freezer | 180 | 180 | 180 | proxy: FK #286 | quality only |
| Kaffir lime leaf | ใบมะกรูด | herb | fridge | — | — | 7 | **no primary source (estimate)**; closest proxy FK #288 (herbs, 7–10) | purchase |
| Lime | มะนาว | fruit | fridge | 10 | 21 | 10 | FK #256 (citrus) | purchase |
| Lime | มะนาว | fruit | room | 10 | 10 | 5 | FK #256 (`estimate (temperate pantry)`) | days_use 5 is our estimate for 30°C |
| Garlic, whole bulb | กระเทียม (ทั้งหัว) | vegetable | room | 30 | 30 | 30 | FK #285 (`estimate (temperate pantry)`) | Dry, ventilated place |
| Garlic, peeled cloves | กระเทียมแกะกลีบ | vegetable | fridge | 3 | 14 | 3 | FK #285 | opened (peeled) |
| Shallot | หอมแดง | vegetable | room | 30 | 30 | 30 | proxy: FK #294 (onions) (`estimate (temperate pantry)`) | Dry, ventilated place |
| Shallot | หอมแดง | vegetable | fridge | 60 | 60 | 60 | proxy: FK #294 | purchase |
| Mushrooms (oyster, shiitake, enoki, etc.) | เห็ด (นางฟ้า หอม เข็มทอง) | vegetable | fridge | 3 | 7 | 3 | FK #292 | purchase |
| Straw mushroom | เห็ดฟาง | vegetable | fridge | — | — | 1 | **no primary source (estimate)** | Very perishable; not in FoodKeeper |
| Banana | กล้วย | fruit | room | — | — | 3 | FK #251 ("when ripe"); **no primary source for days** | Ripen at room temperature; days_use 3 after ripe is our estimate |
| Banana, ripe | กล้วย (สุก) | fruit | fridge | 3 | 3 | 3 | FK #251 | ripe; skin blackens |
| Banana | กล้วย | fruit | freezer | 60 | 90 | 60 | FK #251 | quality only; peel first |
| Mango | มะม่วง | fruit | room | 3 | 5 | 3 | FK #265 (`estimate (temperate pantry)`) | purchase |
| Mango | มะม่วง | fruit | fridge | 7 | 7 | 7 | FK #265 | purchase/ripe |
| Mango | มะม่วง | fruit | freezer | 180 | 240 | 180 | FK #265 | quality only |
| Papaya | มะละกอ | fruit | room | 3 | 5 | 3 | FK #265 (`estimate (temperate pantry)`) | purchase |
| Papaya | มะละกอ | fruit | fridge | 7 | 7 | 7 | FK #265 | purchase/ripe |
| Pineapple, whole | สับปะรด (ทั้งลูก) | fruit | room | 1 | 2 | 1 | FK #267 (`estimate (temperate pantry)`) | "until ripe, then 1–2 days" |
| Pineapple | สับปะรด | fruit | fridge | 5 | 7 | 5 | FK #267 | ripe |
| Pineapple | สับปะรด | fruit | freezer | 300 | 360 | 300 | FK #267 | quality only |
| Watermelon, whole | แตงโม (ทั้งลูก) | fruit | room | 1 | 2 | 1 | FK #495 (`estimate (temperate pantry)`) | "or until ripe" |
| Watermelon, whole | แตงโม (ทั้งลูก) | fruit | fridge | 3 | 4 | 3 | FK #495 | purchase |
| Watermelon / melon, cut | แตงโม/เมลอน (หั่นแล้ว) | fruit | fridge | 2 | 4 | 2 | FK #264 (melons, after opening) | opened (cut) |
| Guava | ฝรั่ง | fruit | fridge | 2 | 4 | 2 | FK #262 | ripe. Thai guava is eaten crisp (less ripe); may keep longer, no primary source |
| Rambutan / longan | เงาะ / ลำไย | fruit | fridge | 7 | 7 | 7 | proxy: FK #252 (berries incl. lychee) | purchase |
| Apple | แอปเปิล | fruit | room | 21 | 21 | 7 | FK #248 (`estimate (temperate pantry)`) | days_use 7 is our estimate for 30°C |
| Apple | แอปเปิล | fruit | fridge | 28 | 42 | 28 | FK #248 | purchase |
| Orange | ส้ม | fruit | room | 10 | 10 | 5 | FK #256 (`estimate (temperate pantry)`) | days_use 5 is our estimate for 30°C |
| Orange | ส้ม | fruit | fridge | 10 | 21 | 10 | FK #256 | purchase |
| Grapes | องุ่น | fruit | room | 1 | 1 | 1 | FK #261 (`estimate (temperate pantry)`) | |
| Grapes | องุ่น | fruit | fridge | 7 | 7 | 7 | FK #261 | purchase |
| Grapes | องุ่น | fruit | freezer | 30 | 30 | 30 | FK #261 | quality only |
| Fruit, cut (any) | ผลไม้หั่น | fruit | fridge | 4 | 4 | 4 | FK #179 | opened (cut) |
| Fruit, cut (any) | ผลไม้หั่น | fruit | room | 0 | 0 | 0 | FDA 2h | ≤2 h (≤1 h above 32°C) |

## Tropical room temperature

- **FDA 2h:** never leave meat, poultry, seafood, eggs, produce or other foods that need refrigeration at room temperature for more than 2 hours. Above 90°F (32°C), the limit is **1 hour**. Thai afternoons often exceed 32°C, so the app should use 1 hour as the default warning for perishables left out.
- **FSANZ 2/4:** the time between 5°C and 60°C adds up across every period out of the fridge. Under 2 h, the food can go back in the fridge. 2–4 h, use it now. Over 4 h, discard.
- **TH DoH:** reheat cooked food that has stood for more than 2 h; do not eat cooked food left for more than 4 h without reheating; store fresh and cooked food below 5°C.
- **FSA rice:** rice is stricter than other leftovers. Cool it within 1 h and eat it within 24 h.
- FoodKeeper `Pantry` values are for a temperate pantry. At ~30°C produce ripens and rots faster. Every room-temperature row that reuses them has its own estimated `days_use`.

## Gaps

1. **No primary source:** fish sauce (น้ำปลา, opened), chili paste (น้ำพริกเผา), fresh-squeezed coconut milk (กะทิสด), kaffir lime leaf (ใบมะกรูด), straw mushroom (เห็ดฟาง), soft or unpackaged market tofu (เต้าหู้อ่อน/เต้าหู้ขาวตลาด), fresh rice noodles at room temperature (เส้นสด), pasteurized milk after opening (นมพาสเจอร์ไรส์), and unwashed eggs at room temperature (ไข่ไก่). Their values are labelled estimates.
2. **Proxies (Thai item not in FoodKeeper):** morning glory, Chinese kale, long bean, holy basil, galangal, shallot, rambutan/longan, fresh noodles. These use the closest FoodKeeper item; verify them before treating them as sourced.
3. **Room temperature at ~30°C:** no agency gives day counts for produce, bread or eggs at tropical temperatures. All such `days_use` values are our estimates (marked).
4. **Thai FDA (อย.) / Ministry of Public Health:** no household keeping-time table was found. Thai DoH covers only the 2 h / 4 h cooked-food rule and storage below 5°C.
5. **Not cross-checked:** FSANZ, Singapore SFA and other agency sources were not checked against individual item rows beyond the rules cited above.
6. **Source conflicts resolved toward the stricter value:**
   - Cooked rice: FSA 1 day vs FK 4–6 days.
   - Live shellfish: FK #157 vs #160.
   - Shrimp/squid freezer: FDA 3–6 mo vs FK 6–18 mo.
   - Coriander: FK #288 vs #506.
7. **Suspect FoodKeeper values (not used):**
   - #574 homemade bread "Refrigerate 2–3 months".
   - #679 mung bean sprouts "4–6 weeks".
   - #295 spring onion "Pantry 1 month".
8. **FSIS access:** the FoodKeeper data comes from the Internet Archive copy of the FSIS URL because FSIS blocks automated downloads. Re-download from FSIS when it becomes accessible, then check that the version is still 128.

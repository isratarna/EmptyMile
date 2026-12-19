# Empty-Mile: Shared Space on Returning Trucks (Dhaka → Rajshahi Division)

*Revised project proposal. It replaces the first draft in `EmptyMile.docx`.*

---

## 1. The problem

**Freight flows in one direction.** Trucks carry full loads of rice, potatoes, vegetables and raw materials from the districts into Dhaka, then often go back empty or part-empty. In Bangladesh about **35% of all truck trips between districts run empty** (World Bank, 2019).

**Small shippers have no affordable option.** SMEs and wholesalers in Dhaka (Old Dhaka markets such as Chawkbazar, Islampur and Mitford, plus factories in Savar and Gazipur) need to send small loads to the districts. A small load is called LTL (less than truckload): a few hundred kg, not a full truck. These shippers cannot afford to rent a whole truck. A driver cannot organise many small pickups alone, so the empty space goes unused and small shippers overpay.

**Today's options:**

| Option | Weakness for a small shipper |
|---|---|
| Rent a whole truck (direct, Truck Lagbe, Loop Freight) | Pays for space they don't use |
| Parcel and courier services (Sundarban, SA Paribahan, Janani, etc.) | Expensive or refused for bulky or heavy goods |
| Truck-stand brokers and transport agents (Gabtoli, Aminbazar, Tejgaon) | Brokers agree minimum rates among themselves, cash only, no tracking, no clear liability (World Bank, 2019) |

### 1.1 Why Rajshahi Division (northwest) and not Chattogram

| | Dhaka ↔ Chattogram | Dhaka ↔ Rajshahi Division |
|---|---|---|
| Freight volume | Highest in the country | 2nd highest; **highest for domestic freight** (Dhaka–Sirajganj section) |
| Type of freight | Mostly import/export: containers and covered vans, sealed or dedicated | Mostly domestic: farm produce in, wholesale goods out |
| Empty return leg | Probably small: loaded both ways (imports in, garment exports out) | Likely large: produce trucks charge **round-trip fares** (e.g. Rajshahi–Dhaka Tk 27–28k) because they expect to return empty |
| How trucks are hired today | Contracts and freight forwarders | **Broker-dominated** (the market a transparent app competes with) |
| Departure-time reliability | Poor: port and container-depot queues | Better: one main route, one bridge |

Rajshahi Division has 8 districts: Bogura, Sirajganj, Rajshahi, Natore, Pabna, Naogaon, Joypurhat and Chapainawabganj. Bogura and Sirajganj are among the country's top 10 freight-generating districts, and Bogura's Mahasthan market alone ships about 200 truckloads a day to Dhaka at peak season.

> **Check this first, with field data.** No published source measures empty trips per corridor; the table above is inferred from secondary sources (Section 12). Before building, check it with short interviews with shippers and, where possible, truck drivers by phone (Section 10).

---

## 2. The solution

A platform that sells the empty space on returning trucks as small bookable slots. Shippers drop goods at **hubs** in Dhaka, and returning trucks carry them to hubs across Rajshahi Division.

### 2.1 Hub network

Every truck to the northwest crosses the **Bangabandhu Bridge**. After the bridge, the road splits at Hatikumrul (Sirajganj) into branches. So the network is a **trunk road plus branches**, with one hub per district.

```
TRUNK (every truck):
  Dhaka (Gabtoli) ─ Savar ─ Chandra ─ Tangail ─ Bangabandhu Bridge ─ Hatikumrul
                                                                         │
                         ┌───────────────────────────┬───────────────────┘
                         │                           │
NORTH BRANCH:            │                WEST BRANCH:
  Hatikumrul ─ Bogura ─ Joypurhat           Hatikumrul ─ Natore ─ Rajshahi ─ Chapainawabganj
                 │                                         │
                 ├─ Naogaon (spur)                         └─ Pabna (spur)
                 └─ … Rangpur Division (stretch)
SPUR: Hatikumrul ─ Sirajganj town
```

| Hub | Location (candidate; check on site) | Role |
|---|---|---|
| D0 | Gabtoli / Aminbazar truck stand, Dhaka | **Main loading hub.** It is the city's exit to the northwest, and many northwest trucks already wait there |
| D1 | Chandra, Gazipur | Pickup point for Gazipur/Savar factories (stretch goal) |
| T1 | Tangail | Drop-off on the trunk road |
| R1 | Sirajganj (Hatikumrul / town) | Drop-off; branch junction |
| R2 | Bogura | Drop-off; north branch |
| R3 | Joypurhat | Drop-off; north branch |
| R4 | Naogaon | Drop-off; spur off the north branch |
| R5 | Natore | Drop-off; west branch |
| R6 | Rajshahi | Drop-off; west branch |
| R7 | Chapainawabganj | Drop-off; end of the west branch |
| R8 | Pabna | Drop-off; spur off the west branch |

**Adding another division** (Rangpur, Khulna, …) means adding hubs and road branches to the same network. The code stays the same.

Hubs also act as storage. If a truck doesn't fill or leaves early, shipments wait at the hub for the next truck instead of being lost. Shippers in Old Dhaka are about 10 km from Gabtoli, so they use a local van or drop goods at the hub themselves.

> **Check:** the current DMP (Dhaka Metropolitan Police) truck-entry hours and where trucks can park near each hub.

### 2.2 How a truck's route is chosen

A division is not one straight road, but **each truck's return trip is**. A truck from Rajshahi goes home along the west branch; a truck from Joypurhat goes along the north branch.

- When posting a return trip, the owner gives its **final hub** (usually where the truck is based).
- Its **base route** is the shortest road path from D0 to that hub.
- A shipment fits a trip if its drop-off hub is **on the route**, or close enough that the payout covers the **side trip** (e.g. Pabna for a truck going to Rajshahi).

### 2.3 MVP rule: load once

In the MVP, **all shipments are collected at D0 and the truck loads once**. Then it drops off in route order. Extra pickup points such as D1 are a stretch goal (Section 4.4).

---

## 3. Who uses it

| User | What they do | Interface |
|---|---|---|
| **Truck owner** | Registers trucks and drivers, posts a return trip (final hub and time window), sets the lowest payout they will accept | Mobile web app in Bangla, works on a weak signal |
| **Driver** | Sees the list of stops, the loading plan and handover codes | Simple mobile screen in Bangla, large text and icons |
| **Shipper (SME)** | Books a slot with drop-off hub, weight, size, cargo type and declared value; pays; tracks | Mobile or desktop web |
| **Hub operator** | Checks goods in (photo, weighs them), loads trucks to the plan | Tablet or phone |
| **Admin** | Verifies NID and licence, handles damage claims, sets prices, manages hubs | Web dashboard |

The owner and driver are separate roles on purpose. In Bangladesh the owner or a broker usually sets the price, not the driver.

---

## 4. Core CS work: one combined acceptance check

The main technical idea: **accept a shipment only if (a) the trip's earnings still cover the extra driving and (b) all the cargo still fits in the truck in an order where nothing blocks a later drop-off.** Routing and packing are decided together, not by two separate tools.

### 4.1 Inputs

- **Truck:** inside length, width and height (L × W × H), payload limit, cost per km
- **Trip:** final hub, return time window, current stop list (in order), and the shipments already accepted
- **New shipment:** pickup hub, drop hub, items (size, weight, stackable or fragile, loose bulk or box), declared value, deadline, quoted price

### 4.2 Algorithm

```
accept(trip, s):
  # 1. Cheap filters: reject fast
  if trip.weight + s.weight > truck.payload:          reject
  if trip.volume + s.volume > truck.volume * 0.85:    reject   # leave room for packing gaps
  if trip.departure is after s.deadline:              reject

  # 2. Route and money check (OSRM)
  new_stops  = best_insertion(trip.stops, s.drop)     # cheapest position in the stop order
  extra_km   = osrm_distance(new_stops) - osrm_distance(trip.stops)
  extra_cost = extra_km * truck.cost_per_km + new_stop_count * stop_time_cost
  if payout(s) - extra_cost < min_margin:              reject

  # 3. Packing in drop-off order (layered by stop)
  plan = layered_pack(truck, trip.shipments + [s], order = new_stops)
  if plan fails:                                       reject
  if centre_of_gravity(plan) is outside the safe range: reject

  trip.stops = new_stops
  return accept(plan)
```

- **Shipments on the truck's route** add almost no extra km, so they pass step 2 easily.
- **Side-trip shipments** (e.g. Pabna, Naogaon) pay for the extra km, or are rejected and wait at the hub for a truck going that way.
- **best_insertion:** each trip has few stops (usually under 6), so trying every position is fast. This is the standard insertion heuristic for pickup-and-delivery routing.

### 4.3 Packing in drop-off order (layered by stop)

py3dbp packs boxes with no idea of unloading order. It could put Rajshahi cargo in front of Natore cargo, and the driver would have to unload and reload at Natore.

**Fix:** the stop order is fixed for each trip (Section 4.2). So the truck bed is filled in **layers from the front wall toward the door, one layer per stop, last stop first**:

```
layered_pack(truck, shipments, order):
  groups = shipments grouped by drop hub, from LAST stop in order to FIRST
  y = 0                                          # distance from the front wall
  for g in groups:
     box = sub-container(W, H, L - y) placed at y
     result = py3dbp.pack(box, g.items)
     if any item in g does not fit: return FAIL
     y += deepest point reached in this layer   # next layer starts here
  return placements                              # exact x, y, z for every item
```

- The result is always correct: the door-side layer is always the next drop-off.
- If adding a stop changes the order, the whole plan is packed again (cheap: few items per trip).
- The cost is some wasted space between layers. The experiment in Section 6 measures how much.
- Improvement if time allows: after packing, move items from the next layer into the gaps, but only where that blocks nothing.

### 4.4 Stretch goal: pickups along the way (D1 Chandra)

Goods loaded later sit nearer the door. Keep a door-side space for each later pickup, sized from its expected bookings. A shipment from a later pickup is only accepted if its drop-off comes before all cargo behind it, or if it fits inside the kept space.

### 4.5 Irregular cargo

District freight is often sacks, bales and loose goods, not neat cartons.

- **Box items:** declared size, checked at the hub.
- **Sacks:** chosen from common sack sizes (e.g. 50 kg rice sack), packed as a box of that size and weight.
- **Loose or irregular goods:** declared weight plus a rough volume; placed in a floor area kept for bulk goods.
- The **hub operator re-weighs and re-measures** at check-in. If the real cargo is larger, the plan is re-run and the shipper pays the difference or the shipment moves to the next truck.

In practice weight usually runs out before space does, so the weight and balance checks matter as much as the 3D fit.

### 4.6 Fixing departure times (scheduling)

A return truck's departure time is uncertain. Shippers need to know when their goods leave.

- The owner posts a return window: earliest and latest departure from D0.
- **Bookings close** a fixed time before the latest departure (e.g. 4 h) so the hub has time to load.
- **If the truck doesn't fill:** it can leave with what it has, or the owner cancels and the shipments go to the next truck that passes the check before their deadline.
- **If no truck fits before a shipment's deadline:** the shipper is told early and refunded automatically.
- Assignment rule: each shipment goes to the **earliest** truck that passes `accept()`. Comparing other rules (e.g. best fill, least extra km) is an optional experiment.

---

## 5. Trust, payment and liability

| Risk | Fix |
|---|---|
| Fake drivers or shippers | Admin verifies NID, licence and truck registration |
| Cargo lost or damaged | Declared value at booking, photo at hub check-in, one-time code (OTP) at each handover, damage-claim process in the admin panel |
| Who pays for a claim | Owner pays a security deposit; optional cargo insurance later |
| Payment | bKash / Nagad (sandbox in the project); shipper pays upfront and the owner is paid after delivery is confirmed |
| Wrong declared size or weight | Hub re-measures (Section 4.5) |

---

## 6. Experiment: measuring whether it works

Compare three ways of matching shipments on the same test data:

| Method | Rule |
|---|---|
| **A: Weight + volume only** | Accept while weight and volume totals fit (what a basic marketplace does) |
| **B: A + route money check** | Also require the payout to cover the extra km |
| **C: Full combined check** (ours) | B + layered packing in drop-off order + balance check |

**Measurements:**

- Fill rate by weight and by volume
- Earnings per trip and extra km per trip
- **Accepted shipments that can't actually be loaded:** run the packer afterwards on A's and B's accepted bookings and count the ones that don't fit or block a drop-off. This shows why the combined check is needed.
- Space lost to layering (C compared with plain py3dbp with no order)
- Share of shipments to side-trip hubs (Pabna, Naogaon, Sirajganj town) that get served, and how long they wait
- Run time per decision (should stay under 1 s)

**Test data:** a generator for shipments from D0 to all 10 drop-off hubs, weighted by district (more to Bogura and Rajshahi, fewer to spurs). Size and weight mixes come from the shipper interviews (cartons, sacks, loose goods). It also generates returning trucks whose final hubs are spread across the branches. Common Bangladeshi truck types:

| Truck type | Approx. inside size (L × W × H, m) | Payload |
|---|---|---|
| Small open truck | 3.7 × 1.8 × 1.5 | ~1.5 t |
| Medium open truck | 4.3 × 2.1 × 1.8 | ~3 t |
| Large open truck | 5.5 × 2.3 × 2.0 | ~7.5 t |
| Covered van | 6.1 × 2.4 × 2.4 | ~8–10 t |

> These sizes are rough. Check them against published truck specs, and ask the drivers we interview, before the final runs.

---

## 7. Technology

| Part | Choice | Why |
|---|---|---|
| Backend | Python + Django + Django REST Framework (one service) | Ready-made login, accounts and admin panel; same language as the packer, so packing runs in-process with no extra service |
| Packing | py3dbp + our layered wrapper + balance check, inside the backend | py3dbp is Python; our work is the drop-order layer |
| Routing | OSRM with the Bangladesh OpenStreetMap data (Geofabrik) | Free, self-hosted road distances and paths |
| Database | PostgreSQL (add PostGIS only for live tracking, a stretch goal) | Row locks stop two bookings taking the same space; JSONB stores packing plans |
| Frontend | React mobile web app (installable), Bangla first | Owners and drivers use phones |
| Loading view | Three.js | 3D plan coloured by stop, with a step-by-step loading order |
| Payment | bKash / Nagad sandbox | Local mobile payments |

---

## 8. Scope

**MVP (must have)**
- Accounts and verification for owner, driver, shipper, hub operator and admin
- Posting return trips with final hub and time window; booking with cargo details
- Hub network for Dhaka → Rajshahi Division (D0 + 10 drop-off hubs)
- The combined acceptance check (Sections 4.1–4.3), loading once at D0
- Hub check-in with re-measurement; OTP handovers
- 3D loading view coloured by stop
- The experiment in Section 6

**Stretch**
- Rangpur Division: extend the north branch past Bogura (Gaibandha, Rangpur, Dinajpur, …)
- Pickup at D1 Chandra (Section 4.4)
- Filling gaps between layers (Section 4.3)
- Live tracking of the truck
- Return direction (Rajshahi Division → Dhaka) for part-loaded inbound trucks

**Out of scope**
- Door-to-door pickup from shops
- Real insurance, real payment settlement
- Divisions other than Rajshahi (and Rangpur as stretch)

---

## 9. Known limitations

- **Seasonal supply.** The produce peak (roughly winter to early spring) brings the most inbound trucks and so the most empty return space. Off-season there are fewer trucks to fill. Bad harvests also cut supply: in Dec 2026, vegetable truck arrivals at Bogura's collection points fell from 100–150 a day to 50–60.
- **Overloading is common** in Bangladesh. The system enforces the legal payload, which may make it less attractive to some owners than informal deals.
- **Declared sizes are unreliable.** Hub re-measuring reduces this but slows check-in.
- **Loaders may not follow the plan exactly.** The layered approach only needs the *order of layers* to be right, which is easy to follow even if item positions within a layer are not exact.
- **Brokers are well established.** They have strong ties to unions and associations and influence prices (World Bank, 2019). Adoption depends on clearly lower prices and clear liability, which this project assumes but does not prove.
- **Side-trip hubs get slower service.** Pabna, Naogaon and Sirajganj town are served only when a truck heads near them or the payout covers the extra km.
- **Bangabandhu Bridge** tolls and jams add cost and delay; they are included in the extra-cost calculation but vary.
- **Which leg runs empty** is inferred from reports, not measured; our few driver interviews can only check it roughly (Section 1.1).
- **Results come from simulation** with generated test data, not real operations.

---

## 10. Stakeholder interviews before building

1. Interview 3–5 shippers who send goods from Dhaka to Rajshahi Division: online (Facebook) sellers, shop owners or wholesalers we reach through family and friends. By phone, Messenger or in person.
2. Interview 1–2 truck drivers or owners by phone, through people we know.
3. Optional: a short Google Form shared in online seller groups.
4. Check hub locations on maps, and DMP truck-entry hours from news.

Truck-side facts (how many trips run empty) come from the World Bank (2019) and news reports; the report says so.

**Questions for shippers**
- What do you send to Rajshahi Division, how much (kg) and how often?
- How do you send it now (courier, broker, whole truck) and what does it cost?
- What goes wrong: refused goods, damage, delays, no tracking?
- Would you drop goods at a hub in Gabtoli and pay by bKash for a lower fixed price?

**Questions for drivers or owners**
- How often do you go back from Dhaka empty or half-empty, and to which districts?
- How do you find return loads today (broker, phone, waiting at the stand)?
- What payout makes an extra stop or a short side trip worth it?
- Would you post your return trip on an app?

Record the answers in a table (who, role, key answers, which requirement it confirmed or changed). Use them to adjust the test data (Section 6) and the hub list (Section 2.1).

---

## 11. SDG alignment

- **SDG 9: Industry, Innovation & Infrastructure.** Gives SMEs digital freight infrastructure; makes better use of existing trucks and roads.
- **SDG 12: Responsible Consumption & Production.** Fills unused truck space instead of adding more trucks.
- **SDG 13: Climate Action.** Fewer empty-running km means less wasted diesel and CO₂. The experiment reports estimated CO₂ saved: km saved × diesel use × emission factor.

---

## 12. Sources

- World Bank (2019). *Moving Forward: Connectivity and Logistics to Sustain Bangladesh's Success.* 35% of inter-district truck trips empty; Dhaka–Sirajganj highest domestic freight demand; truck-broker market structure. https://documents1.worldbank.org/curated/en/465691618552426339/pdf/Moving-Forward-Connectivity-and-Logistics-to-Sustain-Bangladesh-s-Success.pdf
- The Daily Star. Rajshahi–Dhaka round-trip truck costs. https://www.thedailystar.net/business/agriculture/news/costlier-fuel-cheaper-vegetables-rajshahi-farmers-caught-the-middle-4156031
- The Daily Star. Middlemen, extortion and return-trip fares (BTTC report). https://www.thedailystar.net/business/news/middlemen-extortion-push-vegetable-prices-report-3939561
- Prothom Alo. Mahasthan market truckloads to Dhaka. https://en.prothomalo.com/bangladesh/w73u58x4ss
- Daily Waadaa (18 Dec 2026). Bogura vegetable truck arrivals down. https://www.dailywaadaa.com/economy/2026/12/18/winter-vegetable-prices-up-50100-year-on-year-squeezing-households
- TBS. Dhaka–Chattogram highway congestion. https://www.tbsnews.net/economy/cargo-volume-surges-july-us-tariff-looms-chokes-dhaka-ctg-highway-1206356

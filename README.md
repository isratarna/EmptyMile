<div align="center">

<img src="assets/banner.svg" alt="Empty-Mile banner: a truck driving from Dhaka to Rajshahi" width="100%"/>

<a href="#-the-algorithm"><img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=22&pause=1200&color=06D6A0&center=true&vCenter=true&width=720&lines=Trucks+go+home+empty.+Small+shippers+overpay.;Sell+the+empty+space+as+bookable+slots.;Route+%2B+pack+in+one+acceptance+check.;Nothing+blocks+a+later+drop-off." alt="Typing animation of the project's pitch"/></a>

<p>
  <img src="https://img.shields.io/badge/status-proposal-f0883e?style=for-the-badge" alt="Status: proposal"/>
  <a href="https://github.com/isratarna/EmptyMile/actions/workflows/tests.yml"><img src="https://img.shields.io/github/actions/workflow/status/isratarna/EmptyMile/tests.yml?branch=main&style=for-the-badge&label=tests" alt="Result of the automatic tests"/></a>
  <img src="https://img.shields.io/badge/region-Bangladesh%20%F0%9F%87%A7%F0%9F%87%A9-006a4e?style=for-the-badge" alt="Region: Bangladesh"/>
  <img src="https://img.shields.io/badge/SDG-9%20%C2%B7%2012%20%C2%B7%2013-3a86ff?style=for-the-badge" alt="SDG 9, 12, 13"/>
</p>
<p>
  <img src="https://img.shields.io/badge/Python-Django-092E20?logo=django&logoColor=white" alt="Python + Django"/>
  <img src="https://img.shields.io/badge/PostgreSQL-JSONB-4169E1?logo=postgresql&logoColor=white" alt="PostgreSQL"/>
  <img src="https://img.shields.io/badge/React-PWA-61DAFB?logo=react&logoColor=black" alt="React PWA"/>
  <img src="https://img.shields.io/badge/Three.js-3D%20loading%20view-000000?logo=threedotjs&logoColor=white" alt="Three.js"/>
  <img src="https://img.shields.io/badge/OSRM-OpenStreetMap-7EBC6F?logo=openstreetmap&logoColor=white" alt="OSRM"/>
</p>

**[The problem](#-the-problem)** · **[Hub network](#%EF%B8%8F-hub-network)** · **[Algorithm](#-the-algorithm)** · **[Experiment](#-experiment)** · **[Tech](#%EF%B8%8F-technology)** · **[Run it](#-run-it-on-your-computer)** · **[Roadmap](#%EF%B8%8F-roadmap)** · **[Full proposal](EmptyMile.md)**

</div>

---

## 📊 At a glance

<div align="center">

| 🚚 **35%** | 🌾 **~200** | 🗺️ **8** | 📍 **11** | 💸 **Tk 27–28k** |
|:---:|:---:|:---:|:---:|:---:|
| of inter-district truck trips in Bangladesh run **empty** | truckloads a day from Bogura's Mahasthan market to Dhaka at peak | districts in Rajshahi Division | hubs: 1 loading hub in Dhaka + 10 drop-off hubs | round-trip fare Rajshahi ↔ Dhaka, because trucks **expect to return empty** |

</div>

```mermaid
pie showData
    title Inter-district truck trips in Bangladesh (World Bank, 2019)
    "Loaded" : 65
    "Running empty" : 35
```

---

## 🧩 The problem

> **Freight flows one way.** Trucks bring rice, potatoes and vegetables from the districts into Dhaka, then often go back **empty**. Meanwhile, Dhaka SMEs sending a few hundred kg to the districts (an LTL load: less than a truckload) cannot afford a whole truck.

| Today's option | 😣 Why it fails a small shipper |
|---|---|
| Rent a whole truck (direct, Truck Lagbe, Loop Freight) | Pays for space they don't use |
| Parcel / courier (Sundarban, SA Paribahan, Janani…) | Expensive, or refuses bulky and heavy goods |
| Truck-stand brokers (Gabtoli, Aminbazar, Tejgaon) | Fixed minimum rates, cash only, no tracking, no clear liability |

<details>
<summary><b>🧭 Why Rajshahi Division and not Chattogram?</b> (click to expand)</summary>

| | Dhaka ↔ Chattogram | Dhaka ↔ Rajshahi Division |
|---|---|---|
| Freight volume | Highest in the country | 2nd highest; **highest for domestic freight** |
| Type of freight | Containers, sealed or dedicated | Farm produce in, wholesale goods out |
| Empty return leg | Probably small (loaded both ways) | Likely large (round-trip fares) |
| How trucks are hired | Contracts, forwarders | **Broker-dominated** |
| Departure reliability | Poor (port queues) | Better (one road, one bridge) |

> ⚠️ No published source measures empty trips per corridor. This is inferred from reports and will be checked roughly through interviews with shippers and truck drivers.

</details>

---

## 💡 The idea

**Sell the empty return space as small bookable slots.** Shippers drop goods at a hub in Dhaka, and returning trucks carry them to hubs across Rajshahi Division.

```mermaid
sequenceDiagram
    autonumber
    actor S as 📦 Shipper (SME)
    participant P as 🖥️ Empty-Mile
    actor O as 🚚 Truck owner
    participant H as 🏬 Hub D0 (Gabtoli)
    actor R as 📍 Drop-off hub

    O->>P: Post return trip (final hub, time window, min payout)
    S->>P: Book slot (drop hub, weight, size, cargo type, value)
    P->>P: accept()? route margin + layered packing + balance
    P-->>S: ✅ Booked, pay by bKash / Nagad
    S->>H: Drop goods at hub
    H->>H: Photo, re-weigh, re-measure
    H->>O: Load truck to the 3D plan (layer by layer)
    O->>R: Drive the route, OTP handover at each stop
    R-->>P: Delivery confirmed
    P-->>O: 💰 Payout released
```

---

## 🗺️ Hub network

Every truck heading northwest crosses the **Jamuna Bridge**, then the road splits at **Hatikumrul**. So the network is **one trunk road plus branches**, with one hub per district.

```mermaid
flowchart LR
    D0(["🏁 D0 Dhaka<br/>Gabtoli / Aminbazar"]):::load --> SAV[Savar] --> D1["D1 Chandra<br/>(stretch)"]:::stretch --> T1[T1 Tangail]:::drop --> BB{{"🌉 Jamuna<br/>Bridge"}} --> R1(("R1 Hatikumrul<br/>Sirajganj")):::junction

    R1 -- north branch --> R2[R2 Bogura]:::drop --> R3[R3 Joypurhat]:::drop
    R2 -. spur .-> R4[R4 Naogaon]:::spur
    R2 -. stretch .-> RG["Rangpur Division"]:::stretch
    R1 -- west branch --> R5[R5 Natore]:::drop --> R6[R6 Rajshahi]:::drop --> R7[R7 Chapainawabganj]:::drop
    R5 -. spur .-> R8[R8 Pabna]:::spur
    R1 -. spur .-> ST[Sirajganj town]:::spur

    classDef load fill:#ffd166,stroke:#b8860b,color:#000,font-weight:bold
    classDef drop fill:#3a86ff,stroke:#1d4ed8,color:#fff
    classDef spur fill:#8338ec,stroke:#5b21b6,color:#fff
    classDef junction fill:#06d6a0,stroke:#047857,color:#000
    classDef stretch fill:#30363d,stroke:#8b949e,color:#ccc,stroke-dasharray: 5 5
```

<details>
<summary><b>📍 All hubs</b></summary>

| Hub | Location (candidate) | Role |
|:---:|---|---|
| **D0** | Gabtoli / Aminbazar truck stand, Dhaka | **Main loading hub** |
| D1 | Chandra, Gazipur | Pickup for Gazipur/Savar factories *(stretch)* |
| T1 | Tangail | Drop-off on the trunk road |
| R1 | Sirajganj (Hatikumrul / town) | Drop-off; branch junction |
| R2 | Bogura | Drop-off; north branch |
| R3 | Joypurhat | Drop-off; north branch |
| R4 | Naogaon | Drop-off; spur off the north branch |
| R5 | Natore | Drop-off; west branch |
| R6 | Rajshahi | Drop-off; west branch |
| R7 | Chapainawabganj | Drop-off; end of the west branch |
| R8 | Pabna | Drop-off; spur off the west branch |

</details>

> 🔁 **Each truck's trip home is one straight path** through this network: from D0 to its final hub. A shipment fits if its drop-off is **on that path**, or close enough that the payout covers the **side trip**. Hubs also store goods, so a shipment that misses one truck waits for the next.

---

## 🧠 The algorithm

> **Accept a shipment only if (a) the trip still earns enough to cover the extra driving, and (b) all the cargo still fits in an order where nothing blocks a later drop-off.** Routing and packing are decided together, not by two separate tools.

```mermaid
flowchart TD
    A([📦 New shipment s]) --> W{"⚖️ Weight<br/>≤ payload?"}
    W -- no --> X([❌ Reject: wait at hub<br/>for the next truck])
    W -- yes --> V{"📐 Volume<br/>≤ 85% of truck?"}
    V -- no --> X
    V -- yes --> T{"⏰ Leaves before<br/>deadline?"}
    T -- no --> X
    T -- yes --> R["🛣️ best_insertion()<br/>cheapest spot in stop order<br/>(OSRM road distances)"]
    R --> M{"💰 payout − extra km cost<br/>≥ min margin?"}
    M -- no --> X
    M -- yes --> P["🧱 layered_pack()<br/>one layer per stop,<br/>last stop first"]
    P --> F{"Fits?"}
    F -- no --> X
    F -- yes --> G{"🎯 Centre of gravity<br/>in safe range?"}
    G -- no --> X
    G -- yes --> OK([✅ Accept + save 3D loading plan])

    style OK fill:#06d6a0,color:#000
    style X fill:#ef476f,color:#fff
```

<details>
<summary><b>📜 Pseudocode</b></summary>

```python
def accept(trip, s):
    # 1. Cheap filters: reject fast
    if trip.weight + s.weight > truck.payload:            return REJECT
    if trip.volume + s.volume > truck.volume * 0.85:      return REJECT  # room for packing gaps
    if trip.departure > s.deadline:                       return REJECT

    # 2. Route and money check (OSRM)
    new_stops  = best_insertion(trip.stops, s.drop)       # try every position: < 6 stops
    extra_km   = osrm_distance(new_stops) - osrm_distance(trip.stops)
    extra_cost = extra_km * truck.cost_per_km + new_stop_count * stop_time_cost
    if payout(s) - extra_cost < min_margin:               return REJECT

    # 3. Packing in drop-off order
    plan = layered_pack(truck, trip.shipments + [s], order=new_stops)
    if plan is FAIL or not centre_of_gravity_ok(plan):    return REJECT

    trip.stops = new_stops
    return ACCEPT(plan)
```

</details>

### 🧱 Layered packing: why order matters

Plain `py3dbp` packs boxes with no idea of unloading order. It could put Rajshahi cargo in front of Natore cargo, and the driver would unload and reload at Natore. **Fix:** fill the truck bed in layers from the front wall to the door, **one layer per stop, last stop first.**

<div align="center">
<img src="assets/layered-packing.svg" alt="Animation: truck bed filled with layers for Rajshahi, Natore, Sirajganj and Tangail, from the front wall to the door" width="90%"/>
</div>

```python
def layered_pack(truck, shipments, order):
    y = 0                                               # distance from the front wall
    for group in group_by_drop_hub(shipments, last_stop_first=order):
        box = SubContainer(truck.W, truck.H, truck.L - y, at=y)
        result = py3dbp.pack(box, group.items)
        if result.unfitted: return FAIL
        y += result.deepest_point                       # next layer starts here
    return placements                                   # exact x, y, z per item
```

| Cargo type | How it is handled |
|---|---|
| 📦 Boxes | Declared size, checked at the hub |
| 🌾 Sacks | Picked from common sizes (e.g. 50 kg rice sack), packed as a box |
| 🧺 Loose / irregular | Weight + rough volume; placed in a floor area kept for bulk goods |
| 📏 All | **Hub re-weighs and re-measures.** Bigger than declared → re-plan, pay the difference, or wait for the next truck |

---

## 🚛 Truck fleet (test data)

| Truck type | Inside size L × W × H (m) | Volume (m³) | Payload |
|---|:---:|:---:|:---:|
| 🛻 Small open truck | 3.7 × 1.8 × 1.5 | ≈ 10.0 | ~1.5 t |
| 🚚 Medium open truck | 4.3 × 2.1 × 1.8 | ≈ 16.3 | ~3 t |
| 🚛 Large open truck | 5.5 × 2.3 × 2.0 | ≈ 25.3 | ~7.5 t |
| 🚐 Covered van | 6.1 × 2.4 × 2.4 | ≈ 35.1 | ~8–10 t |

```mermaid
xychart-beta
    title "Inside volume per truck type (m³)"
    x-axis ["Small open", "Medium open", "Large open", "Covered van"]
    y-axis "Volume (m³)" 0 --> 40
    bar [10.0, 16.3, 25.3, 35.1]
    line [10.0, 16.3, 25.3, 35.1]
```

> Sizes are rough. They will be checked against published truck specs before the final runs.

---

## 🔬 Experiment

Three matching methods run on the **same generated test data**:

| Method | Rule | Routing | Packing order | Balance |
|---|---|:---:|:---:|:---:|
| **A** | Weight + volume only (a basic marketplace) | ❌ | ❌ | ❌ |
| **B** | A + route money check | ✅ | ❌ | ❌ |
| **C** *(ours)* | B + layered packing + balance check | ✅ | ✅ | ✅ |

```mermaid
flowchart LR
    G["🎲 Test data generator<br/>shipments to 10 hubs<br/>trucks across branches"] --> A["A: weight + volume"] & B["B: + route money"] & C["C: full check"]
    A & B --> PK["🔍 Run packer afterwards<br/>count bookings that<br/>can't actually be loaded"]
    A & B & C --> MET["📈 Metrics"]
    PK --> MET
```

**What is measured:** fill rate (weight and volume) · earnings and extra km per trip · **accepted bookings that can't actually be loaded** · space lost to layering · how often side-trip hubs (Pabna, Naogaon, Sirajganj town) get served and how long they wait · time per decision (target **< 1 s**) · estimated CO₂ saved.

> Results will be added here once the experiment runs. None are claimed yet.

---

## 🛠️ Technology

```mermaid
flowchart LR
    subgraph Clients["📱 Clients (React PWA, Bangla first)"]
        SH[Shipper] ~~~ OW[Owner] ~~~ DR[Driver] ~~~ HO[Hub operator] ~~~ AD[Admin]
    end
    Clients --> API["🐍 Python + Django<br/>REST Framework"]
    API --> DB[("🐘 PostgreSQL<br/>row locks + JSONB plans")]
    API --> PACK["📦 Packing module<br/>py3dbp + layered wrapper<br/>+ balance check"]
    API --> OSRM["🛣️ OSRM<br/>Bangladesh OSM (Geofabrik)"]
    API --> PAY["💳 bKash / Nagad<br/>sandbox"]
    Clients --> VIEW["🧊 Three.js<br/>3D loading view by stop"]
```

| Part | Choice | Why |
|---|---|---|
| Backend | Python + Django + Django REST Framework (one service) | Ready-made login, accounts and admin panel; same language as the packer, so packing runs in-process with no extra service |
| Packing | py3dbp + layered wrapper + balance check, inside the backend | py3dbp is Python; our work is the drop-order layer |
| Routing | OSRM + Bangladesh OpenStreetMap | Free, self-hosted road distances |
| Database | PostgreSQL (PostGIS for tracking, stretch) | Row locks stop double-booking space; JSONB stores plans |
| Frontend | React installable web app, Bangla first | Owners and drivers use phones |
| Loading view | Three.js | 3D plan coloured by stop, step-by-step order |
| Payment | bKash / Nagad sandbox | Local mobile payments |

---

## 🚀 Run it on your computer

These steps are for Windows and PowerShell. On Mac or Linux, use `python3` instead of `py`, and `.venv/bin/python` instead of `.venv\Scripts\python`.

**1. Install Python and PostgreSQL** (only once). Any Python from 3.11 to 3.14 works.

```powershell
winget install Python.Python.3.12
winget install PostgreSQL.PostgreSQL.17 --interactive
```

The PostgreSQL installer asks you to choose a password. Remember it for step 3. Keep the port as `5432`, and skip "Stack Builder" at the end. Then close PowerShell and open it again.

**2. Get the code and its packages**

```powershell
git clone https://github.com/isratarna/EmptyMile.git
cd EmptyMile\backend
py -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
```

**3. Make the database and your settings file**

```powershell
& "C:\Program Files\PostgreSQL\17\bin\createdb.exe" -U postgres emptymile
Copy-Item .env.example .env
notepad .env
```

In `.env`, replace `YOUR_PASSWORD` with your PostgreSQL password. The `.env` file stays on your computer; Git ignores it.

**4. Fill the database, make an admin account and start**

```powershell
.venv\Scripts\python manage.py migrate
.venv\Scripts\python manage.py createsuperuser
.venv\Scripts\python manage.py runserver
```

| Open this | You see |
|---|---|
| http://localhost:8000/ | The landing page |
| http://localhost:8000/signup/ | Sign up. `/login/` and `/reset/` are next to it |
| http://localhost:8000/account/ | Your account. New users send photos of their papers here |
| http://localhost:8000/hub/ | Today's trips, for hub operators and admins. The next truck to load is in gold |
| http://localhost:8000/hub/trips/2/ | One trip and its loading plan in 3D, step by step |
| http://localhost:8000/admin/ | The admin panel. Log in with the phone and password from `createsuperuser`. Under "Papers", approve or reject what users sent |
| http://localhost:8000/api/me/ | Who is logged in: name, phone, role and whether their papers are approved. 403 when nobody is |
| http://localhost:8000/api/health/ | `{"status": "ok", "database": "ok"}` when the server and the database both work |

**Try sign up without WhatsApp.** Put `DEMO_MODE=True` in `.env` and start the server again. The fake numbers `01000000000` to `01000000099` now get the code `123456`, and nothing is sent. Real numbers never get `123456`.

**Try the 3D loading plan.** Log in with the admin account from step 4 and open `/hub/`. The four trips are samples until trucks and trips have their own tables. The top of [`backend/hub/plans.py`](backend/hub/plans.py) says what a loading plan must contain. The pages are in Bangla; add `?lang=en` to an address to see that page in English.

<details>
<summary><b>📱 Open it on your phone</b></summary>

The phone and the computer must be on the same Wi-Fi.

1. Run `ipconfig` and find the "IPv4 Address" of your Wi-Fi, for example `192.168.0.10`.
2. Add this line to `.env`, with your own address: `ALLOWED_HOSTS=localhost,127.0.0.1,192.168.0.10`
3. Start the server with `.venv\Scripts\python manage.py runserver 0.0.0.0:8000`. If Windows asks, allow private networks only.
4. On the phone, open `http://192.168.0.10:8000/hub/` and log in.

Over plain `http`, a phone does not let the page keep the screen on. That starts to work when the site is online with `https`.

</details>

<details>
<summary><b>💬 Send real codes on WhatsApp</b></summary>

WhatsApp's free test number sends to 5 chosen phones.

1. Make an app at [developers.facebook.com](https://developers.facebook.com/apps) and add WhatsApp to it.
2. On the "API Setup" page, add each phone to the "To" list. Copy the temporary access token and the "Phone number ID".
3. Put them in `.env` as `WHATSAPP_TOKEN` and `WHATSAPP_PHONE_ID`, and start the server again.
4. From each phone, send any message to the test number. WhatsApp delivers our plain text only for 24 hours after that.

The temporary token stops working soon. For a longer one, make a "system user" in Meta's Business Settings.

To reach phones that have not written first, Meta must approve an "authentication" template with a "Copy code" button, in English (US). Then put its name in `WHATSAPP_TEMPLATE`.

If no code arrives, look at the server window. A message that WhatsApp refused is explained there. If nothing is there either, write to the test number again: WhatsApp can accept a message and still not deliver it.

</details>

**Run the tests** with `.venv\Scripts\python manage.py test`. GitHub runs the same tests on every push and pull request.

<details>
<summary><b>🔧 If something goes wrong</b></summary>

| Message | Fix |
|---|---|
| `Set the SECRET_KEY environment variable` | The `.env` file is missing. Do step 3 again |
| `password authentication failed` | The password in `.env` is wrong. If it has `@`, `:`, `/` or `#`, write it URL-encoded (`@` is `%40`) |
| `database "emptymile" does not exist` | Run the `createdb` line in step 3 |
| `connection refused` | PostgreSQL is not running. Open the Windows "Services" app and start `postgresql-x64-17` |
| `Invalid HTTP_HOST header` | Add the address that you opened to `ALLOWED_HOSTS` in `.env` |
| `relation ... does not exist`, or a page breaks after `git pull` | Run `pip install -r requirements.txt` and `migrate` again |

</details>

---

## 👥 Who uses it

| | Role | Does | Interface |
|:---:|---|---|---|
| 🚚 | **Truck owner** | Registers trucks and drivers, posts return trips, sets minimum payout | Mobile web, Bangla, weak-signal friendly |
| 🧑‍✈️ | **Driver** | Sees stops, loading plan, handover codes | Large text and icons, Bangla |
| 📦 | **Shipper (SME)** | Books, pays, tracks | Mobile or desktop web |
| 🏬 | **Hub operator** | Checks goods in (photo, weight), loads to plan | Tablet or phone |
| 🛡️ | **Admin** | Verifies NID and licences, handles claims, sets prices | Web dashboard |

<details>
<summary><b>🔐 Trust, payment and liability</b></summary>

| Risk | Fix |
|---|---|
| Fake drivers or shippers | Admin verifies NID, licence, truck registration |
| Cargo lost or damaged | Declared value, photo at check-in, **OTP at every handover**, claims process |
| Who pays a claim | Owner's security deposit; optional insurance later |
| Payment | Shipper pays upfront; owner paid **after delivery is confirmed** |
| Wrong declared size or weight | Hub re-measures |

</details>

---

## 🛣️ Roadmap

```mermaid
timeline
    title Empty-Mile roadmap
    Interviews : 3–5 shippers (online sellers, shop owners) by phone or in person
               : 1–2 truck drivers by phone
               : Check hubs on maps and DMP truck hours from news
    MVP : Accounts and verification for all 5 roles
        : Return trips, bookings, D0 + 10 hubs
        : Combined acceptance check, load once at D0
        : Hub check-in, OTP handovers, 3D loading view
    Experiment : Methods A vs B vs C on generated data
    Stretch : Rangpur Division
            : Pickup at D1 Chandra
            : Filling gaps between layers
            : Live tracking and the inbound direction
```

---

## 🌍 SDG alignment

<div align="center">

| <img src="https://img.shields.io/badge/SDG-9-F36D25?style=for-the-badge" alt="SDG 9"/> | <img src="https://img.shields.io/badge/SDG-12-BF8B2E?style=for-the-badge" alt="SDG 12"/> | <img src="https://img.shields.io/badge/SDG-13-3F7E44?style=for-the-badge" alt="SDG 13"/> |
|:---:|:---:|:---:|
| **Industry & Infrastructure**<br/>Digital freight for SMEs | **Responsible Production**<br/>Fill trucks, don't add more | **Climate Action**<br/>CO₂ saved = km saved × diesel use × emission factor |

</div>

---

## ⚠️ Known limitations

- 🌱 **Seasonal supply:** most empty return space at the produce peak (winter to early spring); Bogura's vegetable truck arrivals fell from 100–150 to 50–60 a day in Dec 2026.
- ⚖️ **Overloading is common;** enforcing the legal payload may put off some owners.
- 🤝 **Brokers are well established** and tied to unions; adoption needs clearly lower prices.
- 📏 **Declared sizes are unreliable;** re-measuring slows check-in.
- 🧭 **Side-trip hubs get slower service** (Pabna, Naogaon, Sirajganj town).
- 🧪 **Results come from simulation,** not real operations, until field data arrives.

---

## 📚 Sources

- World Bank (2019). [*Moving Forward: Connectivity and Logistics to Sustain Bangladesh's Success*](https://documents1.worldbank.org/curated/en/465691618552426339/pdf/Moving-Forward-Connectivity-and-Logistics-to-Sustain-Bangladesh-s-Success.pdf)
- The Daily Star: [Rajshahi–Dhaka round-trip truck costs](https://www.thedailystar.net/business/agriculture/news/costlier-fuel-cheaper-vegetables-rajshahi-farmers-caught-the-middle-4156031) · [Middlemen, extortion and return-trip fares](https://www.thedailystar.net/business/news/middlemen-extortion-push-vegetable-prices-report-3939561)
- Prothom Alo: [Mahasthan market truckloads to Dhaka](https://en.prothomalo.com/bangladesh/w73u58x4ss)
- Daily Waadaa (18 Dec 2026): [Bogura vegetable truck arrivals down](https://www.dailywaadaa.com/economy/2026/12/18/winter-vegetable-prices-up-50100-year-on-year-squeezing-households)
- TBS: [Dhaka–Chattogram highway congestion](https://www.tbsnews.net/economy/cargo-volume-surges-july-us-tariff-looms-chokes-dhaka-ctg-highway-1206356)

📄 **Full proposal:** [EmptyMile.md](EmptyMile.md)

<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:1b2a5c,100:06d6a0&height=110&section=footer&text=No%20truck%20goes%20home%20empty&fontSize=22&fontColor=ffffff&fontAlignY=70" alt="Footer: No truck goes home empty" width="100%"/>

</div>

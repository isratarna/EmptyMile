# EmptyMile: Shared Space on Returning Trucks

*Report 01 · CSE 3224 Information System Design & Software Engineering Lab*

## 1. Reason for Project Selection

### 1.1 Problem Statement

Trucks in Bangladesh carry goods mostly in one direction. They bring rice, potatoes, vegetables and raw materials from the districts into Dhaka, and then often drive back empty or half-empty. The World Bank (2019) found that about **35% of all truck trips between districts run empty**. An empty trip still uses diesel, pays tolls and pays the driver, so truck owners charge a round-trip fare to cover the empty return. For example, hiring a truck between Rajshahi and Dhaka costs about Tk 27,000–28,000 because the owner expects to go back empty (The Daily Star).

At the same time, small businesses (SMEs) in Dhaka find it hard to send goods to the districts. Wholesalers in Old Dhaka markets such as Chawkbazar, Islampur and Mitford, and small factories in Savar and Gazipur, often need to send only a few hundred kilograms. Such a small load is called a **less-than-truckload (LTL)** shipment. For these loads, shippers can only rent a whole truck, use a costly courier, or go through a truck-stand broker with no tracking and no clear responsibility for damage (Section 2.2).

In short, there is **empty space on trucks leaving Dhaka**, and there are **small shippers in Dhaka who cannot find affordable space**. A driver cannot collect and organise many small loads alone, so the space is wasted and the shippers overpay.

### 1.2 Proposed Solution

We propose **EmptyMile**, a web platform that sells the empty space on returning trucks as small slots that anyone can book. The first version covers the route from **Dhaka to the 8 districts of Rajshahi Division**.

- **Shippers** book a slot online, pay by bKash or Nagad, and drop their goods at a **hub** (a collection point) in Dhaka at the Gabtoli/Aminbazar truck stand.
- **Truck owners** post a return trip: which hub the truck is going to and when it will leave Dhaka.
- **The system** decides which shipments go on which truck. It accepts a shipment only if the trip still makes money after any extra driving, and the goods really fit in the truck in an order that lets every stop unload without moving other cargo.
- **Hub operators** weigh and photograph the goods, then load the truck by a step-by-step loading plan.
- **At each district hub**, goods are handed over with a one-time code (OTP), and the truck owner is paid after delivery.

Figure 1 shows the full flow.

```mermaid
flowchart LR
  s0["Shipper books a slot and pays"]
  s1["Goods dropped at the Dhaka hub"]
  s2["Hub weighs, measures and photographs the goods"]
  s3["System checks route, space and loading order"]
  s4["Truck loaded by the loading plan"]
  s5["Goods handed over at district hubs with OTP"]
  s6["Owner paid after delivery"]
  s0 --> s1 --> s2 --> s3 --> s4 --> s5 --> s6
```

**Figure 1: How EmptyMile works**

### 1.3 Goals

- **G1:** Let small shippers send a few hundred kilograms from Dhaka to Rajshahi Division at a fair, fixed price, without renting a whole truck.
- **G2:** Give truck owners extra income from space that would otherwise travel empty.
- **G3:** Accept only shipments that truly fit, so no booking is refused at loading time.
- **G4:** Make the service safe and open, with verified users, tracking, OTP handovers and a claim process.
- **G5:** Measure, with a simulation, how much our matching method improves truck fill and earnings compared with simpler methods.
- **G6:** Reduce wasted diesel and CO₂ from empty truck trips.

### 1.4 Justification of Our Approach

**Why hubs instead of door-to-door pickup?** A truck cannot visit ten shops in Old Dhaka traffic. When shippers drop goods at one hub, the truck loads once and leaves. The hub also stores goods safely, so if a truck is late or full, a shipment waits for the next truck instead of being lost. We chose Gabtoli/Aminbazar because it is Dhaka's exit to the northwest, and many returning trucks already wait there.

**Why a combined check, and not just weight totals?** A simple marketplace keeps accepting bookings while the total weight and volume are below the truck's limit. In real life, boxes of different shapes leave gaps, and goods for a later stop can block goods for an earlier stop. EmptyMile checks these things together before it accepts a shipment (Figure 2).

```mermaid
flowchart LR
  s0["Weight, space and deadline"]
  s1["Extra distance vs. earnings"]
  s2["Packing in drop-off order"]
  s3["Balance check"]
  s4["Accept or reject"]
  s0 --> s1 --> s2 --> s3 --> s4
```

**Figure 2: The acceptance check for every new shipment**

The packing step fills the truck in layers, from the front wall to the door, one layer per stop, with the last stop first. This way the goods for the next stop are always nearest the door.

**Why start with Rajshahi Division?** The busiest route, Dhaka–Chattogram, mostly carries sealed import and export containers. Its trucks are often loaded both ways, they are hired through contracts and freight forwarders, and port queues and highway jams make timing hard (TBS). The Dhaka–Rajshahi route mostly carries local goods: farm produce comes in and wholesale goods go out. Its trucks charge round-trip fares because they expect to go back empty, and most are hired through brokers, which an open app can compete with. The Dhaka–Sirajganj road section also carries the most domestic freight in the country (World Bank, 2019).

Every truck to this region crosses the Jamuna Bridge (formerly Bangabandhu Bridge) and then splits into a north branch and a west branch, with one hub in each district. This simple road shape makes it a good first region, and more divisions can be added later as new hubs on the same system. Some of these points come from news and reports, not direct measurement, so we will check them through short interviews with shippers and, where possible, truck drivers by phone.

## 2. Background Study

### 2.1 Road Freight in Bangladesh

Road transport is the main way goods move inside Bangladesh. Our reading of reports and news points to four facts:

- **Many trucks run empty.** Figure 3 shows the World Bank's (2019) estimate of how many truck trips between districts carry no load.
- **Brokers control the market.** Truck-stand brokers agree minimum rates among themselves, have strong ties to owner and worker associations, and deal mostly in cash (World Bank, 2019).
- **Return trips raise prices.** Middlemen, extortion and round-trip fares all add to the cost of moving farm produce (The Daily Star).
- **Supply changes with the season.** The produce season (roughly winter to early spring) brings the most trucks into Dhaka, and so the most empty space going back.

```mermaid
pie title Inter-district truck trips
  "Loaded trips" : 65
  "Empty trips" : 35
```

**Figure 3: Share of inter-district truck trips that run empty (World Bank, 2019)**

### 2.2 Existing Solutions

A small shipper in Dhaka has three options today:

- **Whole-truck booking apps** (Truck Lagbe, Loop Freight): the shipper pays for the full truck, even for a small load.
- **Parcel and courier services** (Sundarban, SA Paribahan, Janani): costly for heavy goods, and they often refuse bulky goods.
- **Truck-stand brokers** (Gabtoli, Aminbazar, Tejgaon): fixed rates, cash only, no tracking and no clear responsibility for damage.

### 2.3 The Gap We Fill

Current services either rent out a whole truck or move small parcels. We did not find a local service that does all three of the following: (1) sells small slots on returning trucks, (2) uses hubs to store and load goods, and (3) checks that every booked shipment fits in the truck in unloading order before accepting it. EmptyMile is designed to fill this gap.

## 3. Requirement Analysis

Functional requirements say what the system does. Non-functional requirements say how well it must do it.

### 3.1 Functional Requirements

Each requirement states the input, what the system does, and the output. All requirements are needed in the first version unless marked **(Should)**, which can follow soon after, or **(Could)**, which is nice to have.

#### A. Accounts and Verification (all users)

- **FR-01:** A user registers with name, phone number, password and role (owner, driver, shipper or hub operator); the system confirms the phone by SMS OTP and creates the account.
- **FR-02:** A user logs in with phone and password, logs out, and can reset a forgotten password with an SMS OTP.
- **FR-03:** A user uploads photos of papers for checking (NID for everyone, driving licence for drivers, truck registration for owners); the account status becomes "Pending".
- **FR-04:** The admin approves or rejects each user with a reason. Only verified users can post trips or book slots.
- **FR-05:** A user can switch the screens between Bangla and English; Bangla is the default. (Should)

#### B. Truck Owner

- **FR-06:** The owner adds a truck with its type, inside size (L × W × H), weight limit, running cost per km and registration number; the truck is saved to the profile.
- **FR-07:** The owner adds drivers and assigns a driver to each truck.
- **FR-08:** The owner posts a return trip with the truck, final hub, earliest and latest departure time and lowest payout accepted; the trip opens for booking, and bookings close automatically a fixed time (e.g. 4 hours) before the latest departure.
- **FR-09:** The owner sees how full each trip is (weight and space), its shipments and the expected earnings.
- **FR-10:** The owner can leave early with the current load or cancel the trip; the system moves the shipments to the next suitable truck and informs the shippers.
- **FR-11:** The owner sees past trips and payments for a chosen date range. (Should)

#### C. Shipper

- **FR-12:** The shipper enters the drop-off hub, items (count, size, weight, box/sack/loose, fragile), declared value and deadline; the system shows a price and the earliest available truck.
- **FR-13:** The shipper books the slot and pays by bKash or Nagad (test mode in this project); the system gives a booking ID and a QR code for drop-off.
- **FR-14:** The shipper tracks the shipment by booking ID and gets an SMS or app alert at each step: booked, at hub, loaded, on the way and delivered.
- **FR-15:** The system sends the shipper a handover OTP to share with the receiver.
- **FR-16:** The shipper can cancel before bookings close and gets an automatic refund.
- **FR-17:** The shipper can raise a damage or loss claim with photos and a description; the claim goes to the admin.
- **FR-18:** The shipper can rate the service after delivery. (Could)

#### D. Hub Operator

- **FR-19:** The operator scans the booking QR code, takes a photo and enters the real weight and size. If the goods are bigger than declared, the system checks again and shows the extra charge, or moves the shipment to the next truck.
- **FR-20:** The operator opens the loading plan of a truck: a 3D view coloured by stop and a step-by-step loading list.
- **FR-21:** The operator marks each item as loaded and confirms departure; the shipment status becomes "On the way".
- **FR-22:** At a district hub, the operator confirms arrival and releases goods only after the receiver gives the correct OTP; the shipment becomes "Delivered".
- **FR-23:** The operator sees the goods stored at the hub with their deadlines. (Should)

#### E. Driver

- **FR-24:** The driver sees the stops of the assigned trip in order, with map directions.
- **FR-25:** At each stop, the driver sees which items (which layer) to unload.
- **FR-26:** The driver confirms each handover with a code from the hub operator.

#### F. System (automatic matching and payment)

- **FR-27:** Quick check: the system rejects a new shipment if it breaks the truck's weight limit, would fill more than 85% of the volume, or the truck leaves after the shipment's deadline.
- **FR-28:** Route and money check: the system finds the best position for the new stop, works out the extra road distance, and rejects the shipment if the payout does not cover the extra cost plus a minimum margin.
- **FR-29:** Packing check: the system plans the load in layers from the front wall to the door, last stop first, checks the weight balance, and gives the position of every item, or rejects the shipment.
- **FR-30:** The system gives each shipment to the earliest truck that passes all checks; if none fits before the deadline, it informs the shipper early and refunds.
- **FR-31:** If two bookings try to take the same space at the same time, only one succeeds.
- **FR-32:** The system holds the shipper's payment and pays the owner, minus commission, after all deliveries are confirmed.

#### G. Admin

- **FR-33:** The admin adds and edits hubs (name, location, opening hours).
- **FR-34:** The admin sets pricing rules (rate per kg and volume, commission, minimum margin) without changing code.
- **FR-35:** The admin decides claims using check-in photos and records, and can pay a claim from the owner's security deposit.
- **FR-36:** The admin can block users who break the rules. (Should)
- **FR-37:** The admin sees reports on trips, truck fill, earnings, empty distance saved and CO₂ saved. (Should)
- **FR-38:** The admin runs the simulation, which compares three matching methods on generated test data and exports the results.

### 3.2 Non-Functional Requirements

**Table 1: Non-functional requirements**

|Quality|Requirement|Target or how we check|
|---|---|---|
|Portability|Runs in any modern browser on phone or computer and installs as a web app; no separate Android or iOS app.|Works on Chrome, Edge and Firefox; Android 8 or later|
|Security|Hashed passwords, HTTPS, each role sees only its own screens, only the admin sees NID photos, and no card or wallet details are stored.|No page opens for the wrong role|
|Maintainability|One Python (Django) backend with clear modules (accounts, trips, booking, packing, routing), separate from the web app; code on GitHub with reviews.|A new member can set up the project from the README|
|Reliability|A booking is saved fully or not at all and never double-booked. If packing fails or is too slow, the shipment is rejected. Daily database backup.|No double bookings in load tests|
|Scalability|A new division needs only new hubs and map data, with no code change. The backend can run on more servers.|100 users at once without errors|
|Performance|The acceptance check is fast enough for a shipper to wait for it.|Under 1 second per decision; pages load in under 3 seconds on 3G|
|Reusability|Packing and routing modules have clear inputs and outputs, and the REST API is documented, so they can be reused.|Packing module tested on its own|
|Flexibility|Prices, commission, minimum margin, booking close time and truck types are set from the admin panel.|No code change needed|
|Usability|Bangla first, with large text and icons for drivers. Main tasks need only a few steps.|Posting a trip or booking a slot takes 5 steps or fewer|
|Availability|The service stays online and still works on a weak mobile signal.|99% uptime during a pilot|
|Legal compliance|The system never plans a load above the truck's legal weight limit.|Every plan stays within the payload limit|

## 4. Feasibility Analysis

A feasibility study is a first check of whether the project is worth building. We look at it in three ways: technical (can we build it?), operational (will people use it?) and economical (is it worth the money?).

### 4.1 Technical Feasibility

All the tools we need are free or open source, and the whole backend uses one language, Python:

- **Backend:** Python with Django and Django REST Framework, as one service. Django gives user accounts, login and an admin panel ready-made, which covers much of the admin work (FR-33 to FR-37).
- **Packing:** py3dbp, a ready-made Python packing library, runs inside the same backend, so no separate service is needed; we only add the drop-off order and balance rules.
- **Simulation:** also written in Python, using the same packing and routing code as the live system, so the experiment tests the real logic.
- **Road distances:** OSRM with free OpenStreetMap data for Bangladesh, run on our own server; the backend asks it for road distances.
- **Database:** PostgreSQL, used through Django; its row locks stop double bookings.
- **Web app:** React, installable on phones, Bangla first. The browser side uses JavaScript, as all web apps do.
- **3D loading view:** Three.js, showing the loading plan coloured by stop.
- **Payment:** bKash and Nagad test (sandbox) mode, so no real money is used.
- **Code and teamwork:** Git and GitHub for version control and code review.

We can build the system with our skills, free tools and normal laptops, so the project is **technically feasible**.

### 4.2 Operational Feasibility

- **Shippers** already send goods through brokers and couriers. EmptyMile gives them a lower price, tracking and a receipt, and they only need a phone they already use for bKash or Nagad.
- **Truck owners** only post a trip and accept payouts. **Drivers** only follow a stop list. The Bangla screens use large text and icons, and hub staff can show drivers how to use the app at the truck stand.
- **Hubs** need one or two staff with a phone or tablet and a weighing scale. All hubs exist in the software, while a real pilot could start with a few hubs, such as Dhaka, Sirajganj, Bogura and Rajshahi.
- **Before building**, we will interview a few shippers (shop owners and online sellers who send goods to Rajshahi Division) and one or two truck drivers by phone, to check our requirements and prices.

The main challenges and our plan for each:

- **Brokers are well established:** we offer clearly lower prices and clear responsibility for damage, and brokers can also join as hub agents.
- **Fewer trucks outside the produce season:** hubs store goods until a truck comes; later we can add more divisions and the return direction. For example, vegetable truck arrivals at Bogura fell from 100–150 a day to 50–60 in December 2026 (Daily Waadaa).
- **Overloading is common:** the system keeps to the legal limit, even if some owners prefer informal deals.
- **Loaders may not follow the plan exactly:** only the order of the layers must be right, and each stop has its own colour.
- **Users may not trust a new app:** verified users, an owner security deposit, OTP handovers and a claim process build trust.

The service fits into how goods already move from Dhaka, and each user has only a few simple tasks. The project is **operationally feasible**.

### 4.3 Economical Feasibility (Cost-Benefit Analysis)

During the course project, the cost is almost zero: all software is free, and we use our own laptops and free test accounts. Figure 4 shows the estimated cost of a one-year pilot run with four hubs, which adds up to **Tk 767,000**. **All amounts are estimates.**

- **Direct costs:** cloud server (Tk 3,000 a month), domain name and SSL certificate, SMS for OTP and alerts, and a weighing scale and tablet for each hub (a one-time cost).
- **Indirect costs:** hub staff (4 people at Tk 12,000 a month), training and field survey, and marketing (leaflets at markets and social media ads).

| Item | Estimated pilot cost (Tk) |
|---|---:|
| Hub staff | 576,000 |
| Hub equipment | 100,000 |
| Cloud server | 36,000 |
| Marketing | 30,000 |
| Training and survey | 15,000 |
| SMS | 8,000 |
| Domain and SSL | 2,000 |

**Figure 4: Estimated cost of a one-year pilot, by item**

- **Opportunity cost:** The time and money spent here could go to another project. For the team, it is the time of one semester.
- **Future costs:** More servers as usage grows, payment gateway fees, cargo insurance, handling claims and business registration.
- **Tangible benefits:** Commission income for the platform, extra income for truck owners on return trips, lower shipping costs for shippers, and less diesel burned.
- **Intangible benefits:** More trust and openness in truck hiring, less dependence on brokers, better data on freight flows, cleaner air, and real software experience for the team.

**Break-even estimate.** Suppose an average shipment is 300 kg at about Tk 6 per kg, so the shipper pays about Tk 1,800, and the platform keeps a 10% commission (Tk 180). Over 300 working days, the platform covers its Tk 767,000 yearly cost with about **15 bookings a day**. One medium truck (about 3 tonnes) can carry around 10 such shipments, so this is only **one or two truckloads a day** across the whole network. By comparison, Bogura's Mahasthan market alone sends about 200 truckloads a day to Dhaka in peak season (Prothom Alo), and most of those trucks go back. Figure 5 compares the yearly commission income at different booking levels with the yearly cost.

| Item | Yearly commission income (Tk) |
|---|---:|
| 5 a day | 270,000 |
| 10 a day | 540,000 |
| 15 a day | 810,000 |
| 20 a day | 1,080,000 |

**Figure 5: Yearly commission income by bookings per day (yearly cost: Tk 767,000)**

The deal is also good for each side. A shipper pays about Tk 1,800 for 300 kg instead of hiring a whole truck. A truck owner who fills an otherwise empty return with 10 shipments earns about Tk 16,200 after commission. Since a small share of return trucks is enough to cover the cost, the project is **economically feasible**.

## 5. Sustainability (Aligned SDGs)

EmptyMile makes better use of trucks and roads that already exist, instead of adding more trucks. It supports four UN Sustainable Development Goals (SDGs):

- **SDG 8: Decent Work and Economic Growth.** It lowers shipping costs for small businesses (target 8.3), gives truck owners and drivers extra income, and creates jobs at hubs.
- **SDG 9: Industry, Innovation and Infrastructure.** It gives small shippers easy digital access to freight transport and markets in the districts (target 9.3), and makes better use of the existing highway.
- **SDG 12: Responsible Consumption and Production.** It fills unused truck space instead of sending more trucks, so diesel and trucks are used more efficiently (target 12.2).
- **SDG 13: Climate Action.** Fewer empty kilometres mean less diesel burned and less CO₂. The system reports CO₂ saved as: km saved × diesel used per km × 2.68 kg CO₂ per litre of diesel.

## References

- World Bank (2019). Moving Forward: Connectivity and Logistics to Sustain Bangladesh's Success. https://documents1.worldbank.org/curated/en/465691618552426339/pdf/Moving-Forward-Connectivity-and-Logistics-to-Sustain-Bangladesh-s-Success.pdf
- The Daily Star. Costlier fuel, cheaper vegetables: Rajshahi farmers caught in the middle. https://www.thedailystar.net/business/agriculture/news/costlier-fuel-cheaper-vegetables-rajshahi-farmers-caught-the-middle-4156031
- The Daily Star. Middlemen, extortion push vegetable prices: report. https://www.thedailystar.net/business/news/middlemen-extortion-push-vegetable-prices-report-3939561
- Prothom Alo. Mahasthan market truckloads to Dhaka. https://en.prothomalo.com/bangladesh/w73u58x4ss
- Daily Waadaa (18 December 2026). Winter vegetable prices up 50–100% year on year. https://www.dailywaadaa.com/economy/2026/12/18/winter-vegetable-prices-up-50100-year-on-year-squeezing-households
- The Business Standard (TBS). Cargo volume surge chokes Dhaka–Ctg highway. https://www.tbsnews.net/economy/cargo-volume-surges-july-us-tariff-looms-chokes-dhaka-ctg-highway-1206356
- United Nations. The 17 Sustainable Development Goals. https://sdgs.un.org/goals
- Django and Django REST Framework. https://www.djangoproject.com and https://www.django-rest-framework.org
- py3dbp: 3D bin packing library for Python. https://github.com/enzoruiz/3dbinpacking
- OSRM: Open Source Routing Machine. https://project-osrm.org
- Geofabrik. OpenStreetMap data for Bangladesh. https://download.geofabrik.de/asia/bangladesh.html
- CSE 3224 Lab, Lecture 1: Software Development Life Cycle, requirement analysis and feasibility study.

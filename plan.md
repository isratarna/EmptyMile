# Plan: Landing-Page Scroll Animation

*How we will build the opening animation of the EmptyMile landing page. This is a plan only; nothing here is built yet.*

## 1. What we are building

One long, scroll-driven scene at the top of the landing page. A Bangladeshi truck, drawn only in **white lines on black**, makes one night trip from Dhaka to Rajshahi. It is loaded once at the Gabtoli hub. On the way it stops at drop-off hubs, opens up, and one layer of goods comes out at each stop. Night turns to dawn, and at full light it reaches Rajshahi and unloads the last goods. Then the animation ends and the normal landing-page text begins.

**Reference:** [terminal-industries.com](https://terminal-industries.com/) opens on a truck as its first image, shown photo-real. We want the same opening idea with a line-illustrated truck.

**The story is the product.** A truck going home empty → its space is sold as slots → goods are loaded once, last stop first → at every stop only the door-side layer comes out → the truck comes home full.

## 2. Decisions

| Decision | Why |
|---|---|
| **No loading scene.** The trip starts already loaded at Gabtoli (D0). | The MVP loads once at D0 (`EmptyMile.md` §2.3). The page is about what happens on the road. |
| **Three unloading scenes:** a full one at Tangail (night), a short one at Natore (first light), the final one at Rajshahi (full light). Sirajganj is a quick stop of about 2% of the scroll. | The first stop explains the layers in full. Showing the full version three times would drag, so later stops get shorter. The final stop closes the story. |
| **Unloading rule:** before any unload we show, every earlier stop's layer is already a dashed outline. Only the door-side layer ever comes out. | This is the rule the whole animation exists to show. One wrong frame breaks it. |
| **Side view**, tilted slightly from above so the inside of the truck bed shows when the tarp lifts. | One drawing works for every scene. Side-scrolling roads are simple. The layers from front wall to door read clearly, as in `assets/layered-packing.svg`. |
| **One standalone page:** plain HTML + one SVG + GSAP. No React, no Three.js. | It is 2D line art and needs no build step. The same files can move into the React app later. |
| **Light comes from a black night overlay over the white lines**, not from colour (Section 3.4). | Keeps the white-on-black style in every scene, and it is cheap to animate. |
| **Only one other colour:** warm amber for headlights, the dawn glow and the sun. | Night and morning must look different. Everything else stays white. |
| **Length:** about 8 screen heights on desktop, 6 on phones, with a "Skip intro" link. | Long enough to feel like a journey, short enough that people reach the text. |

## 3. Look

### 3.1 The truck

Draw it from photos of a real Bangladeshi open-body truck (a Tata or Ashok Leyland with a locally built wooden body):

- Flat-front cab. A fringe (ঝালর) across the top of the windscreen. Long side mirrors.
- The tall wooden panel above the cab roof, with truck-art motifs (flowers, birds) as simple line patterns.
- High wooden side boards with plank lines, hinges and latches, and a rear gate.
- A tarpaulin (ত্রিপল) over the load, tied with rope in a zigzag.
- Mud flaps and a painted bumper.
- Lettering: "মায়ের দোয়া" on the front, "১০০ হাত দূরে থাকুন" on the back, and a Rajshahi number plate (রাজশাহী-ট …), because this truck is going home. Check the wording against real photos. Convert all lettering to outlines, so the art needs no Bangla font.

### 3.2 Cargo and people

- **Cargo in four layers**, one per stop, from front wall to door: Rajshahi, Natore, Sirajganj, Tangail. This is the same example trip as the README. Draw 50 kg rice sacks, cartons with tape lines and a bale. Each layer has a small hub label. A space that has been emptied becomes a dashed outline.
- **People**, all line figures:
  - a loader who carries sacks on the shoulder
  - a hub operator with a tablet
  - a receiver who shows the OTP on a phone

  Each person has 2–3 poses that swap, like a flip book. No full rigging.

### 3.3 Scenery

- Gabtoli truck stand: a street lamp and a tea stall with a steaming kettle.
- The National Memorial at Savar on the skyline.
- Trees, electric poles and paddy fields.
- The Jamuna Bridge: a long row of spans and lamps over the river, with the moon reflected in the water.
- The signpost at Hatikumrul (Bogura one way, Natore and Rajshahi the other).
- The drop-off hubs at Tangail, Natore and Rajshahi.
- Stars, the moon and the sun.

Small details along the road make it feel real:

- Kilometre posts with Bangla numerals (for example "রাজশাহী ১২৫ কিমি").
- A lit roadside restaurant where night trucks and buses stop.
- Rickshaw-vans waiting at each hub.
- Winter fog lying over the paddy fields at first light.
- Mango orchards near Rajshahi at full light.

**The Jamuna Bridge gets the most detail** because every trip crosses it:

- the toll booth at the east end
- the long row of spans and lamps
- fishing boats with lanterns, and a char with kash grass
- the separate railway bridge running alongside, with a train on it

Check every place detail against photos before drawing it, for example which side of the road bridge the railway bridge is on.

### 3.4 Light

The background stays `#000` the whole time. Darkness is a black overlay laid over the drawing, so we never recolour the lines themselves (Section 5.2).

| Time | Night overlay | Lines look | Bright things (above the overlay) |
|---|---|---|---|
| Night | 65% black | About 35% white | Headlights (amber), lamps, stars, moon |
| First light | 65% → 30% | About 70% white | An amber glow at the horizon; stars fade out |
| Full light | 0% | 100% white | Sun arc rises, headlights off, hatched shadow under the truck |

The dawn follows a winter trip, the produce peak (`proposal.md` §2.1), when the sun rises in Rajshahi at about 6:40 am.

## 4. Scenes

The scene is pinned. Scroll moves it forward and scrolling back plays it in reverse. The percentages are shares of the total scroll length.

| # | Scroll | Clock | What happens | Caption (draft) |
|---|---|---|---|---|
| 0 | Before any scroll | 11:30 pm | The lines draw themselves in (about 2 s). The loaded truck waits at Gabtoli under a street lamp. The idle loop runs (Section 5.4). Headline and scroll cue. | **Trucks go home empty. We fill them.** |
| 1 | 0–6% | 11:30 pm | Lights down. The lamp goes out, the night overlay fades in (lines dim to about 35%), stars and moon appear, headlights switch on. | This Rajshahi truck came to Dhaka full. Tonight it goes home with four shops' goods. |
| 2 | 6–14% | 11:45 pm | The truck starts and the camera pulls back. It drives off down the highway, with Savar on the skyline. The clock and km counter start. | Loaded once at Gabtoli: last stop in first. |
| 3 | 14–32% | 1:40 am | **Unload 1, Tangail (full).** The truck stops at the hub. Exploded view: the tarp lifts and floats up, the ropes undraw, and the near side board drops away, with dashed guide lines. Inside are the four labelled layers. The receiver shows the OTP, the operator checks it, and the loader carries the Tangail sacks out of the door. That space becomes a dashed outline. Then everything goes back together: board up, tarp down, ropes redrawn. | One layer per stop. The next stop is always by the door. / Tangail: OTP checked, door-side layer out. Nothing else moves. |
| 4 | 32–46% | 2:30 am | **The Jamuna Bridge.** The truck pauses at the toll booth at the east end, since tolls are part of the trip cost (`EmptyMile.md` §9). Then comes the long crossing: spans and lamps pass in rhythm and the moon lies on the water. Fishing boats with lanterns sit on the river, and kash grass grows on a sandbar (char). A night train crosses the railway bridge alongside. | Every truck to the northwest crosses the Jamuna Bridge. |
| 5 | 46–54% | 3:10 am | **Quick stop at the Sirajganj hub** (Hatikumrul), about 2% of the scroll: the rear gate opens for a moment and the Sirajganj layer turns into a dashed outline. Then, at the signpost, the truck takes the west branch. | At Hatikumrul the road splits. This truck goes west. |
| 6 | 54–72% | 5:40 am | **Unload 2, Natore (short).** First light comes up (Section 3.4). Only the rear gate opens, and the Natore layer comes out with an OTP. The layers left inside get a dashed frame to show they were not touched. The gate shuts. | Natore at first light. Again, only the door-side layer comes out. |
| 7 | 72–90% | 6:45 am | **Unload 3, Rajshahi (final).** Full light and sunrise. At the Rajshahi hub the loaders carry out the last layer and fold the tarp, leaving the truck bed empty. A small line-drawn phone shows "Owner paid". | Rajshahi. Delivered, and the owner is paid after delivery. This truck came home full. |
| 8 | 90–100% | — | **Outro.** The camera rises and the road becomes the route line on a line map of Dhaka → Rajshahi Division, with all 11 hubs drawing in. The map fades into the background of the first text section. | **No truck goes home empty.** |

The times and the about 250 km distance are only roughly right. Check them before launch, along with Dhaka's truck-entry hours (`EmptyMile.md` §2.1 already lists that as unchecked).

## 5. How it is built

### 5.1 Files

```
landing/
  index.html   page: stacked art layers, night overlay, captions, trip bar, skip link, text sections
  art/         sky.svg, far.svg, mid.svg, road.svg, truck.svg, lights.svg, plus 5 stills
               (all exported from one Figma file, one top-level frame per layer)
  story.js     the scroll timeline
  style.css    layout
  vendor/      gsap.min.js, ScrollTrigger.min.js, DrawSVGPlugin.min.js (self-hosted, for weak signals)
```

- **Each layer is an `<img>` in the markup**, stacked on top of each other. So the hero frame shows at once, before any script and even without JavaScript.
- **Every file's default state is exactly the hero frame.** Stars, the sun and the parts for later scenes are hidden inside the file itself.
- **`story.js` swaps `truck.svg` and `lights.svg` for inline copies,** with one `fetch` each. Scripts can only move the parts of an inline SVG.
- **The scenery layers stay as `<img>`**, because they only ever move as a whole.

**Run it with a local server.** `fetch` fails when you double-click `index.html`:

```
cd landing
python -m http.server 8000
```

Then open http://localhost:8000.

### 5.2 SVG rules

- **Stroke only.** Strokes are white, with round caps and joins. Outlines are `stroke-width: calc(1.5px / var(--zoom, 1))` and details 1 px on the same pattern (Section 5.3 explains `--zoom`).
- **Hiding lines behind objects:** a shape in front gets a black fill so it covers the lines behind it. This works because the background is always black.
- **Split very wide strips.** If a scenery strip gets wider than about 8,000 px, cut it into one tile per scene, so a phone never has to hold one huge layer.
- **Every moving part is its own named group.** Figma and Inkscape export layer names as `id`s. The groups we need:
  - `cab`, `body`, `tarp`, `ropes`, `side-near`, `gate`, `wheel-f`, `wheel-r`
  - `layer-rajshahi`, `layer-natore`, `layer-sirajganj`, `layer-tangail`
  - `loader`, `operator`, `receiver`
  - `stars`, `moon`, `sun`, `glow`
  - the scenery groups `far`, `mid` and `road`
- **Animate only** `transform`, `opacity` and `stroke-dashoffset`. No SVG filters (blur or glow are slow on phones); make glows from radial gradients instead.

### 5.3 The scroll timeline

- **GSAP ScrollTrigger pins** the scene. One GSAP timeline holds every scene, with a label per scene (`hero`, `lights`, `tangail`, `bridge`, …), and `scrub: 1` ties it to scroll. Reverse playback comes free.
- **Line draw-in and undraw** (the intro and the ropes) use DrawSVG.
- **The camera** scales and moves the stacked layers with CSS transforms. The GPU then just moves finished pictures around instead of redrawing the SVG every frame. This is what makes 30 fps on phones possible.
- **Driving** moves the scenery, not the truck: `far` moves at 0.2×, `mid` at 0.5× and `road` at 1×, which gives depth.
- **Wheels turn with the distance travelled:** angle = distance ÷ (2π × radius) × 360°. Then they never look like they are skidding.
- **Light** is the opacity of three layers: the night overlay (a black `<div>`), the amber horizon glow and the sun. The bright things in `lights.svg` sit above the overlay. Changing opacity is cheap; recolouring every line would not be.
- **Line weight during zooms.** CSS scaling also scales strokes. During the only two zooms (scene 2 and the outro), the timeline tweens `--zoom`, so lines keep their weight. That forces a redraw only while those zooms run.

**Why GSAP and not native CSS scroll animations:** CSS scroll-driven animations now work in Chrome, Safari 26+ and Firefox 159+ ([caniuse](https://caniuse.com/wf-scroll-driven-animations)). But this scene times dozens of parts across nine scenes and updates a live clock and km counter. One GSAP timeline with labels is far less code than that many CSS keyframe sets, and it runs on older browsers too. GSAP and all its plugins are free under its standard license ([Webflow announcement](https://webflow.com/blog/gsap-becomes-free)) as long as users don't pay to see the page, which the landing page doesn't. Read the license again before launch.

### 5.4 The idle loop (no scroll needed)

The scene is never fully still. These loops are CSS keyframes inside `truck.svg` and `lights.svg` themselves, so they already run while the files are still `<img>` tags. They are separate from scroll:

- Engine shake: the body moves about 0.6 px up and down very fast.
- Exhaust puffs: small curls draw in and fade.
- The fringe and mud flaps sway.
- The street lamp flickers before scene 1, and the stars twinkle after it.
- Steam rises from the tea-stall kettle.

The shake also runs at every stop. While the truck drives, the shake changes to a slow bounce on the road.

### 5.5 Captions and the trip bar

- **Captions are HTML text over the scene**, not text inside the SVG. They stay sharp and readable, and screen readers can read them. The timeline fades each one in and out at its label.
- **All caption text lives in one strings file**, with Bangla and English versions.
- **The trip bar** is a thin line along the bottom with a dot per hub (D0, Tangail, Sirajganj, Natore, Rajshahi). Each dot ticks when its layer is unloaded, and the clock and km counter sit beside it. It is updated from the timeline.

### 5.6 Must-haves

- **Reduced motion:** with `prefers-reduced-motion` there is no pinning and no scrubbing. Show the 5 stills exported from Figma (hero, Tangail exploded view, bridge, Natore, Rajshahi), each with its caption, then the text.
- **"Skip intro":** a link at the top jumps straight to the text sections.
- **Phones in portrait:** use `gsap.matchMedia()` for a closer camera, captions at the bottom, and a shorter scroll (6 screens).
- **Normal scrolling only:** no scroll-jacking and no snapping. The mouse wheel, touch, Space, Page Down and the arrow keys all work as usual.
- **Without JavaScript**, the stacked `<img>` layers show the hero frame, and the text follows.

### 5.7 Performance budget

- `truck.svg` has under about 800 elements. All the art together is under 200 KB gzipped.
- The GSAP files together are about 50 KB gzipped (check after download).
- The hero frame must show before the scripts load (`defer` the scripts). The proposal's target is a page load under 3 s on 3G.
- Frame rate: 60 fps on a laptop and at least 30 fps on a mid-range Android phone.

## 6. Build steps (in order)

1. **Storyboard.** Draw nine rough thumbnails on paper, one per scene, and agree on them as a team. *Done when* everyone agrees on the frames.
2. **Draw the truck.** Use the side view and real photos, and give every group from 5.2 its name. *Done when* `truck.svg` opens in a browser showing the hero frame, with every listed `id` present.
3. **Draw the scenery layers and the 5 stills.** *Done when* every place in 3.3 exists, each in its own layer file.
4. **Page skeleton.** Stack the `<img>` layers, swap in the inline copies, and add the draw-in, the idle loop, the headline and the skip link. *Done when* the truck draws itself in and keeps moving with no scroll.
5. **Scroll skeleton.** Add the pin, one timeline with all the scene labels, the captions and the trip bar. So far, scenes are only camera and light changes. *Done when* scrubbing both ways switches captions at the right points **and** a real mid-range Android phone holds 30 fps. If it doesn't, fix the layering now, before any scene work.
6. **Scenes 1–2:** lights down, then the truck drives off.
7. **Scene 3:** the Tangail exploded view, unloading, and putting the truck back together. This is the largest step.
8. **Scenes 4–5:** the bridge and the junction (parallax).
9. **Scenes 6–7:** dawn, the Natore unload, full light and the Rajshahi unload.
10. **Scene 8:** the outro to the map, plus placeholder text sections below it.
11. **Phones, reduced motion, and Bangla and English captions.**
12. **Performance pass** on a real mid-range Android phone, and run the checklist below.

## 7. Checklist before it is done

- [ ] Scrubbing forward and backward through every scene leaves no part out of place.
- [ ] No frame shows a layer coming out while an earlier stop's layer is still inside.
- [ ] Lines stay sharp after each camera zoom (layers scaled by the GPU can blur).
- [ ] The idle loop runs before any scroll and during every stop.
- [ ] The wheels never look like they skid.
- [ ] Reduced motion shows the still frames, captions and text.
- [ ] "Skip intro" and the keyboard both reach the text sections.
- [ ] Portrait phone framing works at 360 px wide.
- [ ] 30 fps or better on a mid-range Android phone in Chrome, and the page works in Firefox and Safari.
- [ ] The hero frame shows within 3 s on a throttled 3G connection.
- [ ] The text sections can be read without the animation (no JS).

## 8. Open decisions

1. **Three unloading scenes or two?** If the scroll feels too long, cut the short Natore scene, but its layer still has to come out: turn it into a quick stop like Sirajganj. The Tangail and Rajshahi scenes must stay.
2. **Amber accent:** is the one warm colour for headlights, dawn and sun fine, or should everything stay white?
3. **Caption language:** Bangla by default with an English switch (FR-05), or English first on the landing page?
4. **Side view vs three-quarter view:** a three-quarter view looks deeper but roughly doubles the drawing work.
5. **Text sections below the animation:** to be written later. The outro's route map can lead into a "Hub network" section.

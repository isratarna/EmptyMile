# Art contract (all SVGs in landing/art/)

Shared rules so independently drawn layers line up. Source: `plan.md` §3 and §5.2.

## Canvas
- Screen frame = **1600 × 900** units. Every file uses `viewBox="0 0 W 900"` and `width="W" height="900"`.
- Ground line (road surface, where tyres touch) is **y = 760**. Horizon is **y = 560**.
- The truck never moves on screen: it faces **right**, spans roughly **x 520–1080**, wheels touch y = 760. Scenery moves left under it.
- Driving: a strip with speed factor `k` is translated left by `d·k`. A feature that should be beside the truck (screen x 800) when the trip has driven `d` sits at strip x = **800 + d·k**.

| File | Width W | k | Contents |
|---|---|---|---|
| sky.svg | 1600 | 0 | nothing but horizon haze lines; may be near-empty |
| far.svg | 2880 | 0.2 | skyline: Savar memorial, distant tree lines, far bank of Jamuna, mango orchards |
| mid.svg | 4800 | 0.5 | trees, electric poles, paddy fields, river + boats + railway bridge, fog bands |
| road.svg | 8000 | 1 | road, km posts, hubs, toll booth, bridge deck & spans & lamps, signpost, Gabtoli tea stall + street lamp |
| truck.svg | 1600 | fixed | truck, cargo layers, people |
| lights.svg | 1600 | fixed | stars, moon, sun, glow, headlights, lamp light (sits above the night overlay) |

## Stops (trip distance `d`)
| Stop | d | road x of hub (k=1) |
|---|---|---|
| Gabtoli (hero) | 0 | 800 |
| Tangail hub | 1600 | 2400 |
| Jamuna Bridge (toll booth at start) | 2400 → 4000 | 3200 → 4800 |
| Sirajganj hub + Hatikumrul signpost | 4400 | 5200 |
| Natore hub | 5200 | 6000 |
| Rajshahi hub | 6400 | 7200 |

## Line style
- **Stroke only**: `fill="none"`, `stroke="#fff"`, `stroke-linecap="round"`, `stroke-linejoin="round"`.
- Outlines: `style="stroke-width: calc(1.5px / var(--zoom, 1))"` via a class `.o`; details class `.d` with `calc(1px / var(--zoom, 1))`. Put these two rules in each file's `<style>`. Never set `fill` in these classes: inline SVG styles apply to the whole page, and `fill: none` there would erase other files' black fills.
- **Occlusion**: a shape in front gets `fill="#000"` to hide lines behind it (background is always black).
- Only other colour: amber `#ffb347`, only in lights.svg.
- **No filters, no blur.** Glows = radial gradients. No `<image>`, no external refs, no fonts required (Bangla `<text>` allowed with `font-family="sans-serif"`).
- Keep each file small: truck.svg < 800 elements; scenery files < 400 elements each.

## Default state = hero frame
Each file opens showing the hero frame (Gabtoli, 11:30 pm, lamp on). Parts for later scenes are present but hidden with `opacity="0"` on their group.

## Idle loops
CSS `@keyframes` inside the SVG's own `<style>`, so they run even as `<img>`. Wrap them in `@media (prefers-reduced-motion: no-preference) { … }`.

## Required ids
- truck.svg: `truck` (root group), `cab`, `body`, `tarp`, `ropes`, `side-near`, `gate`, `wheel-f`, `wheel-r`, `layer-rajshahi`, `layer-natore`, `layer-sirajganj`, `layer-tangail`, `loader`, `operator`, `receiver`, `phone-paid`
- lights.svg: `stars`, `moon`, `sun`, `glow`, `headlights`, `lamp-light`
- far/mid/road.svg: root group `far` / `mid` / `road`

# Animation library (reference: annnimate.com landing page)

These are reusable motion pieces, rebuilt from what the annnimate.com landing page does (studied 2026-12-02). They are **not wired into Dayslip**: nothing in `src/` imports them.

The code is my own React + framer-motion. No GSAP, Lenis or SplitText is needed. Timings and easing match what the site's runtime does, read from its live CSS variables and bundled GSAP calls, and checked by watching the page.

## Use

```tsx
import { BlockWipeHeadline, DigitRoller, RollLabel } from '../animations' // path from src/...
import '../animations/ambient.css' // only if you use the CSS classes
```

- **Dependency:** `framer-motion@11.18.2` is in `package.json` (added back for the Memories slip, which uses `FanCarousel`, `AutoRotator`, `FadeUpStagger`, `DigitRoller` and `BlockWipeHeadline`).
- **Tailwind:** components use inline styles and need no Tailwind content-glob change. If you add Tailwind classes inside `animations/`, add `./animations/**/*.tsx` to `content` in `tailwind.config.ts`.
- **Type-check:** `npx tsc --noEmit -p animations`. The root `tsconfig` only covers `src/`, so `animations/tsconfig.json` extends it.
- **Demo:** run `npx vite animations/demo --port 5190` from `dayslip/` (or use the `dayslip-animations` entry in `hustle/.claude/launch.json`). It previews every piece.

## Shared timing language (`eases.ts`)

| Name | Curve | Site role |
|---|---|---|
| `drift` | `cubic-bezier(.3,.9,.1,1)` | house "glide in" ease |
| `punch` | `cubic-bezier(.7,0,.16,1)` | house sharp in-out (icon turns) |
| `expoOut` | `cubic-bezier(.16,1,.3,1)` | hovers, caption swaps, FAQ lines |
| `expoInOut` | `cubic-bezier(.87,0,.13,1)` | digit rollers, slider moves |
| `power2Out` | `cubic-bezier(.33,1,.68,1)` | list/line reveals |
| `power3InOut` | `cubic-bezier(.76,0,.24,1)` | headline block wipe |
| `backOut` | `cubic-bezier(.34,1.56,.64,1)` | header show/hide overshoot |

The site's duration scale is 0.2 / 0.3 / 0.4 / 0.5 / 0.6 / 0.8 / 1 / 1.2 / 1.6 s. Scroll reveals fire **once** when the element's top crosses 80–85% of the viewport height (`inViewMargin(85)`).

## Catalogue

| # | Name | What it looks like | Trigger | Timing / easing | Component | Reduced motion |
|---|---|---|---|---|---|---|
| 1 | **Headline block wipe** | Each word/line of the hero H1 starts covered by two solid bars (text colour on top, brand colour under it). The top bar shrinks to the right, then the brand bar follows, uncovering the text. | Page load (hero); scroll for section H2s | `scaleX 1→0`, origin right, 0.5s `power3InOut`; line *n* starts at `n × 0.12s`, brand bar +0.1s | `BlockWipeHeadline` (`trigger="mount" \| "view"`) | Bars start at scale 0, so the text shows at once |
| 2 | **Digit roller (odometer)** | Numbers (prices, "186") are columns of 0–9 that spin into place. The first roll makes a full extra turn. A new value (Quarterly → Yearly toggle) re-rolls. | Scroll into view (or mount); value change | First: 2s `expoInOut`, rightmost digit first, 0.08s apart. Change: 1.5s, 0.05s apart | `DigitRoller` | Jumps to the final digits (duration 0) |
| 3 | **Roll-up label (hover)** | Button/link text slides up out of its box while a copy slides in from below | Hover / keyboard focus; `active` holds it | `y 0→-100%`, 0.5s `expoOut` | `RollLabel` (place inside the button) | Swap is instant |
| 4 | **Slide-up list (logo row)** | Each item rises out of its own clipped slot | Scroll, top 80% (page-load variant on hero) | `y 100%→0`, 0.6s `power2Out`, 0.08s stagger | `SlideUpList` | Items render in place |
| 5 | **Line-mask paragraph** | A paragraph splits into its rendered lines and each line rises out of a mask; re-splits on resize | Scroll, top 85% (or mount) | `y 100%→0`, 0.6s `power2Out`, 0.03s per line | `LineMaskReveal` | Lines render in place |
| 6 | **Fade-up stagger** | Grid/list children fade in while rising 20px | Scroll, top 85% | 0.6s `expoOut`, 0.06s stagger | `FadeUpStagger` | No fade/offset |
| 7 | **Hide-on-scroll header** | Fixed header slides away while scrolling down and pops back with a slight overshoot on scroll up; its padding tightens once off the top | Scroll direction / position | `y` to −100%, 0.4s `backOut`; padding 0.3s (left to you via the `scrolled` flag) | `HideOnScrollHeader` | Shows/hides with no slide |
| 8 | **Fan carousel** | Cards fanned around a centre card. Each step out is 0.89× smaller, tilts more (up to ~7.5°) and tucks behind. Drag, click a side card or use the arrow keys to rotate. Wraps around. | Drag / click / ← → | 0.6s `drift` (site uses GSAP-driven drag with a 0.6s ease) | `FanCarousel` (`peek` sets the spread) | Moves instantly |
| 9 | **Auto-rotating testimonials** | A ring draws around a dot over 6s, then the next quote swaps in: the old one lifts out, the new one rises in | Timer (paused off-screen); click to skip | Ring 6s linear. Out: y −8, 0.25s `expoOut`. In: y 8→0, 0.5s, 0.125s delay | `AutoRotator` | No ring, no auto-advance; swaps fade instantly on click |
| 10 | **FAQ accordion** | The panel opens, "+" turns 135° into an "×", and the answer's lines rise from masks after a short beat | Click | Height 0.6s `punch`; icon 0.5s `punch`; lines 0.6s `expoOut`, 0.06s stagger, 0.18s delay | `AccordionItem` | Opens instantly; lines in place |
| 11 | **Ambient blob drift** | Big blurred colour blobs that slowly wander, scale and change blur | Always (CSS loop) | 9s ease-in-out loop, blur 60–80px, opacity 0.3–0.5 | `.anim-blob` in `ambient.css` | Animation off |
| 12 | **Shimmer** | Skeleton/loading sweep | Always | 1.6s linear | `.anim-shimmer` | Off |
| 13 | **Blur-in grid item** | Item fades in from blur 4px, +20px, scale 0.96 | On mount (CSS); stagger via `--i` | 0.6s `expoOut`, 60ms × `--i` | `.anim-blur-in` | Off (renders final) |
| 14 | **Pop (popover/modal)** | Scale 0.96 → 1, drops 20px, unblurs | On mount | 0.4s `expoOut` | `.anim-pop` | Off |
| 15 | **Pulse badge** | Gentle scale/opacity breathing on a "new" badge | Always | 2s ease-in-out | `.anim-pulse` | Off |

### Added for Dayslip

- **Spinning carousel** (`SpinCarousel`): a 3D ring of cards that turns on its own (one turn per `seconds`, default 30). Pointer over it or focus pauses it; drag spins it and it coasts, then settles on the nearest card (0.6s `drift`); arrow keys step one card. Reduced motion: no auto-spin, steps are instant. Not from annnimate.com; it reuses the library's easing.
- **Photo wheel** (`WheelCarousel`): cards on a wheel seen face-on, staying upright like Ferris-wheel cars. The card passing the top grows (0.72× to 1.12×) and comes to the front. Turns on its own (one turn per `seconds`, default 40); pointer or focus pauses it; drag sideways spins it and it settles with a card at the top (0.7s `drift`); arrow keys step. Reduced motion: no auto-spin, instant steps.

### Seen on the site but not rebuilt

- **Smooth scroll:** the site uses Lenis with `lerp: 0.2`. If you want it, run `npm i lenis` and add `new Lenis({ lerp: 0.2 })` with a `requestAnimationFrame` loop (about 6 lines). It was left out because it hijacks scrolling for the whole app; add it only if a page really needs it.
- **Interactive demo widget** (draggable circular slider with live duration/ease controls): this is a product demo, not a reusable pattern.
- **Gooey/metaball accordion edges** (SVG blur filter on open): left out because it is heavy for small gain. The plain accordion (#10) keeps the timing.
- **Card hover in the showcase:** the thumbnail's backing plate scales slightly. Use `whileHover={{ scale: 1.03 }}` with `ease.expoOut`, 0.5s; there was no need for a component.

## Reduced motion

Every component reads `useReducedMotion()` and jumps to its end state with duration 0. Content is never left hidden. The CSS classes turn off under `@media (prefers-reduced-motion: reduce)`. The site does the same: every timeline finishes at once when reduced motion is on.

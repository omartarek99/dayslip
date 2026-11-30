> **Restyled 2026-11-29: Space Age retro-futurism.** The sections below record the original paper design; what changed:
>
> - Palette (same token names, new values): paper `#E7ECEF` / dark `#0F1A2E`, graphite navy `#142036`, ballpoint orbit teal `#0B6E6D` / `#4FD1C5`, sticky solar gold `#F5B700`, stamp burnt orange `#B53A0C` / `#FF7A45`, rule steel `#B9C4CC`. All text pairs ≥ 4.5:1.
> - Type: Changa (Arabic + Latin, squared) for the app, Michroma for headings, VT323 for the receipt with an Arial bold header; Arabic on the receipt falls back to Noto Kufi Arabic.
> - Shapes: pill buttons and choices, 10 px task capsules, 20 px panels; a burnt-orange / gold / teal stripe across the top.
> - Receipt: till-slip layout (all caps, QTY / TASK / TIME, dashed rules, plain rectangle). A crumpled-paper texture and bar stripes were tried and removed at the user's request; papers are now plain tints (green bar, blue bar, punch card, thermal).

# Dayslip design

Two inks on one sheet of paper. You write in pen; the app prints. "Dump it" is your pen, "We'll plan it" is the printer.

## Tokens

All values live in `src/styles/tokens.css` and are exposed through `tailwind.config.ts`. Components use token names only.

| Token       | Light     | Dark (carbon paper) | Role                                                                            |
| ----------- | --------- | ------------------- | ------------------------------------------------------------------------------- |
| `paper`     | `#F2F3F0` | `#181A22`           | Background. Cool thermal white, not cream                                       |
| `graphite`  | `#1E2024` | `#E6E7E2`           | Text, primary buttons. `graphite-soft` `#5A5E66` / `#A3A7B3` for secondary text |
| `ballpoint` | `#2442C9` | `#93A5FF`           | Only where you write: dump text, add line, caret, focus ring, times you chose   |
| `sticky`    | `#FFD84D` | `#E9C843`           | The day's three most important blocks (graphite text in both themes)            |
| `stamp`     | `#B8322A` | `#FF8577`           | Now line, overloaded days, delete                                               |
| `rule`      | `#C3CEE0` | `#2E3445`           | Hour lines, dividers, hatching. Never text                                      |

Receipt papers (fixed in both themes): Thermal `#FAFAF7`/`#202020`, Pink copy `#F7D9DE`/`#2E3A8C`, Canary copy `#F6E7A1`/`#2B2F6E`, Faded `#EEEBE3`/`#5A4B7E`. Desk behind the receipt: `#1E2024` light, `#0D0E13` dark.

Contrast: graphite on paper 14.7:1, ballpoint 7.0:1, stamp 5.3:1, graphite on sticky 11.8:1; dark ballpoint 7.5:1, dark stamp 7.3:1; faded receipt ink 6.3:1.

## Type

- **App: Readex Pro.** One family drawn for Arabic and Latin together, built on Lexend's reading-ease work.
- **Receipt: Martian Mono** (standard axes). Arabic receipts use **Noto Kufi Arabic** first: real Arabic till slips print proportional Kufi, and monospace spacing breaks Arabic words apart.
- Scale (px, Latin / Arabic line height): xs 13 (18/22), sm 15 (22/26), base 17 (26/30), lg 21 (28/34), xl 28 (34/44). Receipt: 13, 15, 22. Weights 400 and 600 only. Text columns ≤ 64ch.

## Layout

Start-aligned everywhere with logical properties; numbers tabular and end-aligned; only the receipt header is centred. Bottom bar on phones (add line + nav), start-side rail on desktop.

```
Today                                  Brain dump                  Receipt
Sunday, 29 November           ⚙        Brain dump                  ( Today | This week | This month )
4 tasks planned, 1 hour free           Write everything…           ════════ slot ════════
 9:00 ───────────────────────          ┌──────────────────┐          ┌──────────────────┐
      ▒▒ Finish report    45m          │ finish report…   │          │     Dayslip      │
10:00 ───────────────────────          │ call mum         │          │   Day receipt    │
      ╱╱╱ Commute ╱╱╱╱╱╱╱╱╱╱╱          └──────────────────┘          │ 2× Report …  45m │
  now ━━━━━━━━━━━━━━━━━━━━━━━          [ Organize my list ]         │ Tasks done     6 │
      Buy groceries      30m                                       └╲╱╲╱╲╱╲╱╲╱╲╱╲╱╲╱┘
[ Add a task, like "gym 6pm 1h" ]                                  [ Save receipt ] Share Print
```

## Principles

1. **Two inks.** Ballpoint marks what you write and where you're writing; graphite marks what is settled. "Organize my list" is where blue turns to graphite.
2. **Only the receipt is an object.** Planner screens are flat: no cards, textures or shadows. The receipt alone has paper tone, a torn edge, a shadow and motion.
3. **The page is the clock.** Position is time, height is length, hatching is time you can't book, the now line is the only red rule.
4. **Say what moved, with numbers.** The planner never drops or reshuffles silently.

## Motion

One orchestrated moment: the receipt feeds from the slot in 1.2 s with a smooth ease-out (`cubic-bezier(0.25, 1, 0.5, 1)`), run on the compositor. A stepped "thermal printer" ease was tried and removed: the steps read as stutter. Any tap or key skips it; reduced motion turns it off. Everything else answers an action: the pen line through a finished task (160 ms, from the start edge), a dragged block lifting, the steps list opening.

## What changed after review

- Blue primary buttons → graphite; blue kept for writing.
- Floating "+" → an add line that is always open.
- Rounded cards with checkboxes → flat blocks on hour rules; tap to cross out.
- "Top 3" star badge → sticky-note yellow.
- IBM Plex Sans → Readex Pro.
- Zigzag on both receipt ends → straight top (out of the printer), torn bottom only.
- ALL CAPS receipt → sentence case, so Arabic and English look equal.
- Near-black + accent dark mode → carbon paper.
- Cut before shipping: the red notebook margin line (plan stage), and the receipt's paper-fibre texture (build stage). The texture also broke PNG export: html-to-image drops the paper colour when a background SVG contains its own `url()`.

# Dayslip

**Dump it. We'll plan it.** A lazy task manager and day planner. Write down everything on your mind; Dayslip turns it into a realistic plan for today, and at the end of the day prints a receipt of what you got done.

English and Arabic (full right-to-left), installable as a PWA, no account, data stays on the device. Design system: [DESIGN.md](DESIGN.md).

## Run it

Needs Node 18+ (built and tested on Node 24).

```powershell
npm install
npm run dev        # http://localhost:5173 (Arabic entry: /ar/)
npm test           # 89 tests: parser (33 English, 33 Arabic, 2 whole-dump), planner, rollover, dates, receipt
npm run lint
npm run build      # type-check + production build into dist/
npm run preview    # serve dist/ locally
```

## Accounts (Google sign-in + Firestore)

Signing in is optional; without Firebase config the app runs fully local. Firebase project: `dayslip-680cf` (Spark plan, Firestore in europe-west1).

- Copy `.env.example` to `.env.local` and fill in the web app config (Firebase console > Project settings > Your apps). These values are public by design.
- Each person's data is one document, `users/{uid}`, holding the same JSON as "Save a backup". `firestore.rules` lets a signed-in person read and write only their own document. To redeploy rules: `npx firebase-tools deploy --only firestore:rules --project dayslip-680cf`.
- **Users:** on each sign-in, `users/{uid}` also records `profile` (name, email, photo), `createdAt` (first sign-in) and `lastSeenAt`. Only that person can read their document.
- **Receipts board:** saving, sharing or choosing "Add to my board" stores a copy of the receipt in `boards/{uid}/receipts/{kind-date}` (one per receipt kind and day). `/board` shows your own; turning the board public makes `/board/{uid}` readable by anyone with the link. The rules allow only the owner to write.
- **Memories on the showcase:** on the Memories page, "Show on my board" saves that day's photos (as 640 px JPEGs inside one document, about 12 photos fit under Firestore's 1 MB limit) to `boards/{uid}/memories/{date}` with the animation chosen: collage, flip through, spin the reel or photo wheel. The board page shows Receipts and Memories as two sections.
- On first sign-in a device's tasks are merged with the account's; after that, changes sync both ways (last write wins for the whole document).
- When you deploy, add the live domain under Authentication > Settings > Authorized domains, and the same four `VITE_FIREBASE_*` variables in Vercel.

## Deploy to Vercel

`vercel.json` already rewrites `/ar/*` to the Arabic entry page and everything else to `index.html`.

```powershell
npm i -g vercel
vercel             # first run links the project; accept the Vite preset (build: npm run build, output: dist)
vercel --prod
```

Or push to GitHub and import the repository at vercel.com/new with the same settings. Before launch, replace the placeholder domain `dayslip.app` in `src/config.ts`, `index.html`, `ar/index.html`, `public/robots.txt` and `public/sitemap.xml`.

To regenerate the share images after changing the receipt, run the dev server and capture `/receipt?og&lang=en` and `/receipt?og&lang=ar` at 1200 × 630 into `public/og-en.png` and `public/og-ar.png` (any headless Chrome or Edge `--screenshot`).

## Where things are

```
src/
  features/braindump/   parser.ts, rules/{shared,en,ar}.ts, BrainDump, QuickAdd
  features/planner/     schedule.ts (plan, rollOver, topThree)
  features/today/       timeline, drag to reorder, task editor
  features/week/        load per day
  features/receipt/     buildReceipt.ts, Receipt (the paper), export.ts (PNG, share, print)
  features/settings/
  lib/                  dates (date-fns + Intl), storage (the one data layer), i18n
  components/ui/        Button, Icon, Choice, Field, Notice
  store/                Zustand + persist
  locales/              en.json, ar.json
  styles/               tokens.css, print.css
```

- **Adding a language:** add `locales/<lang>.json`, a `rules/<lang>.ts` parser file, and an entry in `LANGS` (`lib/i18n.ts`) and `RULES` (`parser.ts`).
- **Adding a backend:** `lib/storage.ts` is the only place data is read or written. Give `persist()` another `StateStorage` (it may be async) for Supabase or an Express + MongoDB API; components don't change.
- **Pro:** the upgrade entry point is marked `PRO PLACEHOLDER` in `features/settings/SettingsPage.tsx`.

## Ten brain-dump lines and what they become

Read on Monday 30 November 2026 at 10:00, work week Monday to Friday. All ten are in the test suite.

| Line                           | Task          | Day                         | Time  | Length | Other                                   |
| ------------------------------ | ------------- | --------------------------- | ----- | ------ | --------------------------------------- |
| `finish report tmrw 9am 1h !!` | Finish report | Tue 1 Dec                   | 9:00  | 1 h    | urgent                                  |
| `gym 6pm #health`              | Gym           | today                       | 18:00 | 30 min | #health                                 |
| `dentist next monday at 3`     | Dentist       | Mon 7 Dec                   | 15:00 | 30 min | "at 3" reads as 3 pm                    |
| `standup every weekday 9:30am` | Standup       | Tue 1 Dec (9:30 has passed) | 9:30  | 30 min | repeats every work day                  |
| `1h30 deep work tonight`       | Deep work     | today                       | 19:00 | 1 h 30 |                                         |
| `Call Ahmad بكرة 5pm`          | Call Ahmad    | Tue 1 Dec                   | 17:00 | 30 min | mixed languages in one line             |
| `بكرة اتصل بالبنك ٣٠ د`        | اتصل بالبنك   | Tue 1 Dec                   | any   | 30 min | Arabic digits read                      |
| `زيارة جدتي الجمعة الجاية`     | زيارة جدتي    | Fri 4 Dec                   | any   | 30 min |                                         |
| `مشروع التخرج ساعة ونص`        | مشروع التخرج  | today                       | any   | 1 h 30 |                                         |
| `اتصل بأمي بعد الغدا`          | اتصل بأمي     | today                       | 13:30 | 30 min | "after lunch" = end of your lunch block |

Lines the rules can't read stay as you wrote them, as plain tasks for today.

## Five ideas for Pro

1. **Sync across devices** with an account (the storage layer is ready for it).
2. **Calendar import:** meetings from Google or Outlook become fixed blocks automatically.
3. **Receipt book:** every day's receipt archived, monthly stats, and a printable year-end booklet.
4. **Your own paper:** custom header, logo or photo on the receipt, seasonal papers, and receipts for a team or household (who did which chores).
5. **Voice and AI dump:** speak the brain dump, with an AI fallback for lines the rules can't read.

## What was simplified, and why

- **"Time spent" on the receipt is the planned length.** There is no timer: a lazy app shouldn't ask you to start and stop clocks.
- **The planner is greedy.** Most important first, earliest gap that fits, a buffer between tasks. Easy to predict, not optimal packing. After you drag, your order wins.
- **Heuristics:** "at 5" with no am/pm means 5 pm (1 to 6 read as afternoon). "next friday" means the next Friday after today. Ambiguous numeric dates follow the locale (25/12 or 12/25).
- **Repeats:** the next one is created when you finish this one. A missed repeat moves ahead without counting as a rollover.
- **Rollover offers** (do it today / break it down / delete) reset the count once you choose.
- **The week view** uses the current schedule mode's hours for every day.
- **The receipt texture was cut** (see DESIGN.md). Paper tone, torn edge and shadow carry the look.
- **Arabic receipts** use proportional Kufi, not monospace. Digits follow the browser's Intl data for the language.
- **Print** prints black on white whatever the paper style, because printers bring their own paper. The 80 mm roll's page length is computed from the receipt's height.
- **Not verified in this build:** the print dialog output (A4, Letter, 80 mm) and the Web Share sheet on a phone. Both need a real printer or device. PNG export, RTL rendering in the PNG, and the share-card images were checked.

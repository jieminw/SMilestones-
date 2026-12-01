# SMilestones

**Plan the big things together.** SMilestones is a shared savings and planning workspace for Singapore couples. It turns large financial goals (a BTO flat, the wedding, the renovation, a trip) into small, clear steps, so that young people can start saving without feeling overwhelmed.

Done by Wong Jie Min.

<!-- Live demo: add the deployed link here once it is on Vercel. -->

![The SMilestones home page](docs/screenshots/home.jpg)

## Why I built it

Planning a first home and a first wedding means reading a lot of scattered, conflicting information: HDB launch tables, CPF rules, grant schemes, venue price lists, renovation quotes. Most couples do not know where to start, what each thing really costs, or how much they need to put aside each month. That confusion is what stops many young people from starting to save at all.

SMilestones does three things about it:

1. **It breaks each goal into steps.** A BTO flat is not one $500,000 number. It is three payments (option fee, signing, keys), years apart, with CPF and grants applied. The app shows each payment, when it falls due, and the cash to save for it.
2. **It puts the research in one place.** Real BTO prices and eligibility rules, plus a guide and a directory for the wedding and another for the renovation, so a couple does not need twenty browser tabs.
3. **It keeps both partners on the same page.** One shared set of goals, a monthly split both agree to, and approval from the other person before money moves.

## What is inside

| | |
|---|---|
| **BTO Navigator** | Three tabs. **Explore** shows real prices and wait times from HDB's Feb and Jun 2026 launches on a map of Singapore. **Eligibility** is a form where a couple enters their details and the flat they want, and gets the schemes and grants they qualify for. **Finances** shows the three BTO payments with CPF and grants applied. |
| **Wedding** | A couples' guide (a 16-page book) and a directory of 169 hotels, small venues, photographers and gown shops. [Details below.](#wedding) |
| **Renovation** | A renovation guide (a 20-page book) and a directory of 71 design firms and furniture stores. [Details below.](#renovation) |
| **Wallet and goals** | Shared goals with a monthly split both partners agree. Every balance is worked out from a ledger. |
| **Timeline** | Puts what you have agreed to save against what falls due each month, and flags months where you would run short, with two ways to fix each one: save more each month, or move the dates. |
| **Approvals** | Withdrawals and transfers between goals need the other partner to approve. |
| **Fluffy** | A shared pet with levels and a monthly streak that grows as you save. |

## BTO Navigator

**Explore** has two ways in. *I've saved up* shows the latest launches on a map, filtered by the town you want. *I'm just starting* asks where you would like home to be and how much you can add each month, then works out when saving at that pace would get you there.

![Explore: the map of launches](docs/screenshots/explore-ready.jpg)

![Explore: a plan for someone who is just starting](docs/screenshots/explore-start.jpg)

**Eligibility** asks for your ages, wages, citizenship, marriage status, whether you have owned a flat before, and which project and room type you want. It then lists which route you apply under, which grants and loans apply, the downpayment you would pay at signing, any priority schemes, and whether the monthly repayment fits within the 30% cap on your income. Saving the result carries it into Finances.

![Eligibility results](docs/screenshots/eligibility.jpg)

**Finances** breaks the flat into the three payments, with CPF and grants applied, and shows the cash to save before key collection.

![Finances](docs/screenshots/finances.jpg)

The numbers in these screenshots are sample figures typed in for the picture. The app starts empty and uses only what you enter.

## Wedding

The Wedding page is for couples planning for the first time, and is built around two things: a guide to read and a directory to search.

**The couples' guide** is a book that opens on the page. It has 8 chapters: hotel banquets, small venues, photoshoot, wedding gowns, hair and make-up, honeymoon, the basics, and links and fine print. It includes price-per-table comparisons for hotel banquets, the questions worth asking before you book anyone, and an argument for a smaller wedding ("you do not need 30 tables").

![The couples' guide](docs/screenshots/wedding.jpg)

| The cover | A spread inside |
|---|---|
| ![Couples' guide cover](docs/screenshots/wedding-guide.jpg) | ![Couples' guide spread](docs/screenshots/wedding-guide-spread.jpg) |

**The directory** lists 169 places and vendors from Singapore, so couples can find options without searching across many sites:

| Category | Listings |
|---|---|
| Hotels and banquet restaurants | 50 |
| **Small venues** (restaurants, gardens, heritage houses and halls for around 20 to 60 guests) | 40 |
| Photographers | 45 |
| Wedding gown shops | 34 |

Each listing shows its area, a starting price, a rating and vote count where a published source gives one, and a link to the source. Small venues are included on purpose: many couples want a smaller wedding and do not need a 30-table hotel ballroom. You can filter by area and price, and sort by best reviewed.

![Directory of small venues](docs/screenshots/wedding-venues.jpg)

The listings are compiled from published guides and review sites (Vows.sg, SingaporeBrides, MissLobang and others, listed under [Data sources](#data-sources-and-credits)). They are a starting point, not endorsements. Prices are starting figures, not quotes, and ratings change, so always ask a vendor for a written quote.

## Renovation

The Renovation page works the same way, for the next big spend after the keys.

**The renovation guide** is a 20-page book in 7 chapters: what it costs, designers and contractors, HDB rules and permits, furniture, appliances, the works in order, and links and fine print. The first time you open it, it asks a few short questions (your home type, its size, the finish level, your key and move-in dates, and what matters most to you) and tailors the guide to the answers. It covers typical works cost by flat type, the red flags in a quote, which walls HDB lets you change, and what to buy first.

![The renovation guide](docs/screenshots/renovation.jpg)

| The cover | A spread inside |
|---|---|
| ![Renovation guide cover](docs/screenshots/renovation-guide.jpg) | ![Renovation guide spread](docs/screenshots/renovation-costs.jpg) |

**The directory** has 71 listings: 37 interior design firms and contractors, and 34 furniture stores. Firms show a Qanvast rating and review count where one is published, a starting price or average HDB project cost where a source gives one, and links to the firm and its profile.

![Directory of design firms](docs/screenshots/renovation-firms.jpg)

Like the wedding directory, it is built from published lists (Qanvast, Singareviews, Terris and furniture roundups), is not an endorsement, and prices are starting figures. Ask every firm for an itemised quote.

Both guides also link to the savings side of the app: a wedding or renovation goal can be set up with milestones, and what is due feeds into the Timeline.

## Engineering notes

**One engine, two runtimes.** Every write is a command run by a single pure function, `src/domain/engine.ts`. The browser runs it for the demo (state in localStorage). The server runs the same code for cloud mode and commits each command in one transaction with optimistic locking. Nothing is implemented twice.

**Money is integer cents.** Balances, progress, streaks and the timeline are derived from the ledger and never stored, so editing or voiding a contribution fixes everything downstream.

**Affordability is judged per payment, not against a lump sum.** The cost of a flat falls due in three stages, years apart, while savings and CPF keep growing. `src/domain/btoReadiness.ts` checks the savings the couple *will* have at each due date. An earlier version asked whether they could pay the $2,000 option fee today, to the dollar, which made $1,999 fail and $2,000 pass. The fix, and a regression test for it, is in the history.

**Rates are named constants with a source.** CPF contribution rates, wage ceilings, HDB loan terms and grants each carry an as-of date and a link, so they are easy to re-check.

**Security is enforced twice.** The engine refuses what a user may not do, and Postgres row-level security backs it up. A parent can be invited to one goal as a contributor, and the tests prove they cannot read other goals, requests, splits or incomes, or approve anything.

**Bank statements never leave the browser.** Reconciliation parses the CSV locally and stores only a `verified` flag on matched contributions.

![Timeline](docs/screenshots/timeline.jpg)

![Fluffy, the shared pet](docs/screenshots/pet.jpg)

## Tech

Vue 3, TypeScript, Vite 7, Tailwind CSS v4 and Vue Router. Tests use Vitest, with PGlite (Postgres in the process) for the database schema. The cloud mode uses Supabase (Postgres, Auth, row-level security) behind Vercel functions.

**The public site is demo-only.** Accounts are switched off in code (`ACCOUNTS_LAUNCHED` in `src/lib/config.ts`), so the app runs entirely in the browser and stores its data in localStorage. Nothing leaves your device. The account and cloud code is kept and tested, and can be switched on with the keys in `.env.example`.

## Run it

```bash
npm install
npm run dev          # http://localhost:5173, then try the demo (no setup needed)
npm test             # 182 tests: domain, engine, CPF, BTO, eligibility, directories, and the schema on Postgres (PGlite)
npm run typecheck
npm run build
```

Cloud mode needs `ACCOUNTS_LAUNCHED` set to true, the keys in `.env.example`, and the migrations in `supabase/migrations/` applied in order (0001 to 0009). `npm run dev:api` runs the API locally.

## Project layout

```
src/views/       one file per page (BTO Navigator, Wedding, Renovation, Wallet, Timeline, Fluffy, and more)
src/domain/      pure logic: engine, BTO plan, eligibility, CPF, readiness, timeline, covers, reconcile, pet
src/data/        BTO projects, wedding and renovation directories and guides, planning-area map shapes, demo seed
src/components/  UI, grouped by feature (navigator, pot, guide, art)
src/stores/      app state (demo or cloud) and guide state
api/             Vercel functions: command, snapshot, invite, join, pot-invite, profile
supabase/        migrations and row-level security
tests/           one file per area; pg.test.ts runs the real migrations in-process
docs/            the screenshots in this README
```

## Data sources and credits

- **BTO prices and wait times:** HDB sales-launch annexes, [Feb 2026](https://www.hdb.gov.sg/-/media/hdb-pulse/news/2026/hdb-launches-9012-flats-in-february-2026-bto-and-sbf-exercises/Annex-A.pdf) and [Jun 2026](https://www.hdb.gov.sg/-/media/hdb-pulse/news/2026/20260617-HDB-Launches-6952-Flats-Across-7-Projects-in-June-2026-BTO-Sales-Exercise/Annex-A.pdf), transcribed by hand into `src/data`.
- **Wedding directory:** compiled in October 2026 from the Vows.sg banquet price list (Mar 2026), SingaporeBrides' venue, photographer and bridal boutique guides, MissLobang's photographer and venue guides, and roundups from Women's Weekly, Eatbook, CityNomads and OneThreeOneFour. Each listing names its source.
- **Renovation directory and guide:** compiled in October 2026 from Qanvast's interior designer directory (ratings and review counts), Singareviews' "Best interior designers in Singapore" (Oct 2026), Terris' HDB BTO, resale and condo guides (Aug 2026), and Home & Decor, Honeycombers and TheSmartLocal furniture roundups.
- **Project images:** artist's impressions published by HDB, shown on the project cards with an "Artist's impression · HDB" label. They belong to HDB and are used here for illustration.
- **Map:** URA Master Plan 2019 Planning Area Boundary (No Sea), from [data.gov.sg](https://data.gov.sg), under the Singapore Open Data Licence. Simplified and projected for the page.
- **CPF:** contribution and allocation rates from [cpf.gov.sg](https://www.cpf.gov.sg), as of Jan 2026.
- **Other photography:** stock images in `public/images`. Check their licences before publishing the project more widely.

## Assumptions and limits

- Everything is an **estimate**, not financial advice. A HDB Flat Eligibility (HFE) letter is the final word on grants and loans.
- **Eligibility rules** are modelled as of Oct 2026, including the $16,000 household income ceiling that applies from 24 Aug 2026. The Enhanced CPF Housing Grant amounts come from HDB's Aug 2024 table. For couples who are not both citizens, and for the priority schemes, the app marks the result "Likely, confirm" rather than a firm yes.
- The vendor directories are **starting points, not endorsements**. Prices were collected between Dec 2025 and Oct 2026, and ratings and prices change.
- Planning ahead assumes BTO prices rise **3% a year**. That is a placeholder chosen for illustration, not an HDB figure (`ASSUMED_PRICE_GROWTH` in `btoReadiness.ts`).
- For a launch that is open, the affordability check allows **3 months** of saving between applying and choosing a flat (`APPLY_TO_SELECTION_MONTHS`). Also an assumption.
- The CPF projection keeps wages flat and ignores bonuses. Its simplifications are listed at the top of `src/domain/cpf.ts`.
- BTO data stops at the Jun 2026 exercise. The Nov 2026 launch is shown as "next" with no prices, because HDB has not published them.
- The demo couple (on the home page, wallet and timeline) is placeholder data.

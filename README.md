# AIRSPACE Wear

A multi-brand store for sneakers, apparel and World Cup balls, built around 3D: turn every pair on a turntable, place it in your room with AR, watch it on a walking 360° avatar and ask an AI stylist what to wear.

**Live demo:** https://airspace-wear-web.vercel.app

> **Portfolio project. Not affiliated with any brand shown.** Every name, logo and design belongs to its owner and appears only to illustrate the project. Prices, sizes and stock are sample data. Checkout runs in Stripe **test mode**: nothing is sold and no real money is charged.

![Home hero: the Jordan 4 Travis Scott lands with a puff of smoke](docs/gifs/home-hero.gif)

## Features

- **3D product pages:** each sneaker, cleat and ball sits on a turntable with HUD rings. Drag (or use the arrow keys) to turn it; each hotspot turns the platform until that detail faces the camera. Apparel uses a free orbit viewer.
- **AR on phones:** "View in your space" with `model-viewer` (WebXR on Android, Quick Look on iOS) at real size.
- **Hangar 360°:** a Mixamo avatar that poses, turns and walks wearing the pair you pick, over a fixed base outfit (grey tee, black shorts). Drag to turn it, pinch or Ctrl + wheel to zoom, and switch between full body and a sneaker close-up.
- **AI stylist:** a floating robot opens a chat with Claude that recommends only real catalog products, answers in the page language and, when you are signed in, tells you how your orders are going. Without an API key it plays a scripted demo.
- **Shop flow:** a catalog of 81 products (sneakers, cleats, apparel and World Cup balls) with search, filters, sorting and pagination, a cart, Google sign-in (Better Auth), Stripe Checkout in test mode, and orders with a simulated 5-step tracking timeline.
- **Built for everyone:** Spanish and English on every screen, dark and light themes switched with a View Transitions circle, full motion that never hijacks the scroll, `prefers-reduced-motion` support and a lite mode for modest devices.
- **Hardened:** security review against the OWASP Top 10 with regression tests and a header check (`pnpm security:check`), rate limits, strict validation with shared zod contracts.

## Gallery

| | |
| --- | --- |
| ![Air Jordan 1 on the turntable: each hotspot turns the platform to show that detail](docs/gifs/product-turntable.gif) | ![Hangar 360°: the avatar walks, turns with a drag and switches to the Jordan 4 Travis Scott](docs/gifs/hangar-walk.gif) |
| **Product page:** hotspots turn the platform to face each detail | **Hangar 360°:** walk, drag to turn, pick another pair |
| ![The stylist robot walks in, opens the chat and recommends two products](docs/gifs/stylist-robot.gif) | ![The day and night switch grows a circle from the button](docs/gifs/theme-switch.gif) |
| **AI stylist:** the robot's entrance and a reply with product cards | **Themes:** day and night with a View Transitions circle |

<p align="center">
  <img src="docs/gifs/mobile-tour.gif" width="300" alt="Phone tour: home hero, Hangar teaser, a product on the turntable and the Hangar avatar walking">
  <br><b>On a phone:</b> home, a product page and the Hangar 360°
</p>

| | |
| --- | --- |
| ![Air Jordan 1 product page split diagonally between the dark and light themes](docs/images/product-3d-themes.webp) | ![Hangar 360° avatar in the base outfit with the Air Jordan 1](docs/images/hangar-360.webp) |
| **Product page** in dark and light | **Hangar 360°** with the shoe picker |
| ![AI stylist panel with two recommended products](docs/images/ai-stylist.webp) | ![Catalog grid in the light theme with search, category chips and filters](docs/images/catalog-light.webp) |
| **AI stylist:** recommendations built from real catalog data | **Catalog:** 81 products, search, filters and sorting |
| ![Cart with the Stripe test card ready to copy](docs/images/cart-test-card.webp) | ![Order page with the 5-step tracking timeline](docs/images/order-tracking.webp) |
| **Cart:** the test card (tap to copy) before paying | **Orders:** simulated tracking, one step every 5 minutes |
| ![World Cup balls on a draggable conveyor belt](docs/images/balls.webp) | ![Three phone screens: home, product page and Hangar 360°](docs/images/mobile.webp) |
| **Balls:** five World Cup balls on a draggable belt | **Phones:** every screen is designed for mobile too |

## Try the checkout

Sign in with Google, add something to the cart and pay with the Stripe test card:

```
4242 4242 4242 4242   any future date   any CVC
```

The cart shows the card with a copy button. Stripe runs in test mode only (the API refuses live keys), so no real money moves. The order then shows up in **My orders** with its tracking timeline.

## Tech stack

| Area | Tools |
| --- | --- |
| Web (`apps/web`) | Next.js 16 (App Router, Cache Components), React 19, TypeScript, next-intl, React Three Fiber, drei, model-viewer, GSAP, Motion, Lenis, Zustand, CSS Modules |
| API (`apps/api`) | NestJS 12 (ESM), Prisma 7, PostgreSQL 18, Anthropic SDK, Stripe |
| Auth | Better Auth (Google), sessions in Postgres, verified by the API |
| Shared (`packages/contracts`) | zod schemas used by both the web and the API |
| 3D pipelines | gltf-transform, meshoptimizer, sharp, Blender (avatar and own-work garments), Playwright (posters) |
| Tooling | pnpm 11 workspaces, Node 22+, Docker Compose, Vitest, Playwright, ESLint, oxlint |
| Hosting | Vercel (web and API), Neon Postgres, Vercel Blob (avatar) |

## Architecture

```
browser ──▶ apps/web (Next.js) ──server fetch──▶ apps/api (NestJS) ──Prisma──▶ PostgreSQL (Neon)
               │  Better Auth (Google)              │
               │  /api/stylist/chat (SSE) ─────────▶│──▶ Anthropic API (Claude)
               │  checkout server action ──────────▶│──▶ Stripe Checkout (test mode)
                                                    ◀── Stripe webhook (signed)
              packages/contracts: zod schemas shared by both sides
```

- **The browser never calls the API.** Pages read the catalog on the server (cached and prerendered); the stylist panel and checkout go through the web server, which forwards the session token and an internal key.
- **Prices come from the database only.** Checkout sends slug, size and quantity; the API prices every line, creates the order and the Stripe session, and the signed webhook marks it paid. A fallback asks Stripe directly when no webhook is configured (local development).
- **The stylist cannot invent products.** Claude recommends through a tool whose slugs are limited to the catalog; the API builds the cards from real data, streams Server-Sent Events, answers in the visitor's locale and stops at a daily budget.

```
apps/web/              Next.js site (next-intl, R3F); messages/ holds the es and en texts
apps/web/public/       optimized GLB models, posters, fitted avatar apparel, smoke atlas
apps/api/              NestJS API (Prisma schema, migrations and seed in prisma/)
packages/contracts/    zod schemas shared by web and API
scripts/               3D model, avatar, garment, effects, security and README media scripts
assets/                model and avatar manifests (raw downloads are git ignored)
design/prototype/      static design and motion prototype (reference only)
docs/                  development guide, security review, plans, screenshots and GIFs
CREDITS.md             third-party credits
```

## Getting started

**Prerequisites:** Node.js 22 or later, pnpm 11 (`corepack enable` picks the pinned version) and Docker with Compose v2.

```bash
pnpm install
cp .env.example .env      # every variable is optional in development
pnpm db:up                # Postgres on 127.0.0.1:5434
pnpm db:migrate           # apply the Prisma migrations
pnpm db:seed              # load the catalog (repeatable)
pnpm dev                  # web on http://localhost:3000, API on http://127.0.0.1:4000
```

Open http://localhost:3000 (it redirects to `/es`, the default locale; `/en` is English). The optimized 3D models and posters are committed, so the site works right after cloning.

- Without `ANTHROPIC_API_KEY` the stylist plays its scripted demo.
- Google sign-in needs `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`; checkout needs a Stripe **test** key. See [Login with Google](docs/development.md#login-with-google) and [Test payments and orders](docs/development.md#test-payments-and-orders).
- The Hangar 360° avatar is not committed (Mixamo license); see [Hangar 360° avatar](docs/development.md#hangar-360-avatar-scriptsavatar) to build it.

Every variable is documented in [`.env.example`](.env.example).

## Scripts

| Script | What it does |
| --- | --- |
| `pnpm dev` | Builds the contracts, then runs contracts (watch), API and web in parallel. |
| `pnpm build` | Builds every package. The web build needs the API running. |
| `pnpm lint` / `pnpm typecheck` | Lints and type-checks every package. |
| `pnpm test` | Unit tests (Vitest). |
| `pnpm test:e2e` | API integration tests against the `airspace_test` database. |
| `pnpm --filter @airspace/web e2e` | Web end-to-end tests (Playwright, system Chrome). |
| `pnpm db:up` / `pnpm db:down` | Starts or stops the local Postgres. |
| `pnpm db:migrate` / `pnpm db:seed` | Applies migrations and loads the catalog. |
| `pnpm docker:up` / `pnpm docker:down` | Runs the full stack in containers (web on :3001, API on :4001). |
| `pnpm models` | 3D model pipeline: download, optimize and credits (`models:posters`, `models:preview` too). |
| `pnpm avatar:build` / `avatar:fit` / `avatar:upload` | Builds the avatar in Blender, fits catalog garments, publishes to Vercel Blob. |
| `pnpm garments` | Builds the project's own-work garments. |
| `pnpm fx:smoke` | Generates the hero smoke flipbook. |
| `pnpm security:check` | Safe header and endpoint checks against production (or a local build). |
| `pnpm readme:media` | Regenerates the README screenshots and GIFs (see below). |

## Testing

- **Unit (Vitest):** config, filters, DTOs, seed, stylist prompt and budget, tracking, rate limits, SSE with a mocked Anthropic SDK.
- **API integration (Vitest):** catalog, auth, orders (pricing, tampering, webhook signature, idempotency, ownership), stylist and security, against a dedicated `airspace_test` database.
- **Web end-to-end (Playwright):** catalog, product hotspots, Hangar, cart, orders, auth, stylist, themes, motion, SEO and security headers. Sessions are seeded with fake users and every stylist call is intercepted, so tests never touch Google, Stripe's live mode or Anthropic.

## 3D pipelines

- **Models** (`scripts/models`): downloads, normalizes every model to a shared pose and real size (so hotspots are stored in meters), simplifies, converts textures to WebP and compresses with Meshopt. Each model ships as a hero GLB (under 100k triangles, 1.1 MB) and a lite GLB (about 20k triangles, under 450 KB) for lite mode, low-end phones and the avatar.
- **Avatar** (`scripts/avatar`): Mixamo's Y Bot with pose, turn, walk and idle clips, converted in Blender, with feet trimmed so the catalog sneakers fit on the foot bones.
- **Garments** (`scripts/garments`): the project's own apparel (hoodies and a tee) modeled in Blender on the avatar's body, with generated textures and prints, then sent through the model pipeline. Apparel try-on in the Hangar is built and tested but hidden behind flags in `apps/web/lib/avatar/hangar-features.ts`.
- **Posters and smoke:** `pnpm models:posters` renders one transparent WebP per model and theme; `pnpm fx:smoke` draws the hero smoke flipbook.

Details: [docs/development.md](docs/development.md).

## Deployment

Two Vercel projects (Hobby plan) deploy from `main`: the web (`apps/web`) and the API (`apps/api`, one plain function that boots Nest). The database is Neon Postgres from the Vercel Marketplace; the API build runs the Prisma migrations. The avatar lives in a public Vercel Blob store. Everything runs on free plans; the only running cost is the stylist, capped by a daily budget. See [Deploying to Vercel](docs/development.md#deploying-to-vercel).

## Security

The site was reviewed against the OWASP Top 10 and the OWASP API Security Top 10: a Content Security Policy and security headers, CORS limited to the web, per-IP and per-user rate limits, signed Stripe webhooks, owner-only order reads, and a stylist that treats the visitor's text as data. Findings, fixes, residual risks and how to re-run the checks are in [docs/security.md](docs/security.md).

## Regenerating the README media

With `pnpm dev` running (and the local database seeded):

```bash
node scripts/readme/shots.mjs            # screenshots into docs/images/ (or name some: hero hangar orders)
node scripts/readme/gifs.mjs             # GIFs into docs/gifs/ (or name some: home-hero hangar-walk)
```

The scripts drive the system Chrome with Playwright, need `ffmpeg`, mock the stylist's answer and use a made-up local user for the order screens (deleted afterwards).

## Credits and licenses

Every third-party asset (3D models, the Mixamo avatar and animations, fonts, libraries) is credited with its author, source, license and the changes made in [`CREDITS.md`](CREDITS.md) and on the `/credits` page of the site. The fonts (Hubot Sans, Mona Sans and Martian Mono) use the SIL Open Font License, and most 3D models are CC BY 4.0.

**License note:** the Adidas Samba model is **CC BY-NC-SA 4.0** (non-commercial, share-alike). It is fine for this portfolio, but it must be removed or replaced if the project ever becomes commercial.

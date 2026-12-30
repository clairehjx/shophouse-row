# CLAUDE.md — Shophouse Row

Cozy **HD-2D multiplayer** game (pixel art in a real 3D world): each friend runs a shophouse on a
shared street, walks around, decorates (2 floors + pixel editor), and visits friends to leave notes,
**trade** and **gift**. Built for a group of 15 (Claire H. = admin).

## Stack
- **React 18 + Vite + Tailwind** for the panels, **three.js r170** for everything behind them.
- Look and feel follow Bubble Tea Rush: cream paper with stepped corners, Jersey 15 + M PLUS Rounded 1c.
- **PWA** (`vite-plugin-pwa`, installable/offline). Icons via `scripts/gen-icons.mjs`.
- **Backend:** Neon (Postgres) + Vercel serverless functions in `api/`.

## The data-layer seam (most important pattern)
The whole UI imports only **`src/data/api.js`**, which picks a backend:
- `src/data/localStore.js`: local-first (localStorage), used by `npm run dev`.
- `src/data/cloudStore.js`: calls relative `/api/*`, used in **production builds**.
- Switch = `import.meta.env.PROD` (NOT an env var, a past bug). Both stores expose the *same*
  function names; never call a store directly from a screen.

## Layout
```
src/world/    world.js (light, camera, day/dusk/night, taps) · post.js (finishing passes: depth of field,
              bloom, grading) · air.js (light shafts, mist) · street.js · room.js (walking, arranging) ·
              shophouse3d.js · furniture.js · character.js (solid figures from the avatar art) ·
              kit.js (merged boxes, solid(), voxels(), signs)
src/pixel/    furniture-more.js, treasures.js, shelf-shapes.js (data that items.js pulls in), engine.js, avatar.js, items.js, shophouse.js (SHOP_TYPES, STREET_ORDER), icons.js, themes.js,
              roomGeom.js, roomEngine.js (draws the floor)
src/world/models/  furniture-more.js · street-life.js (trade props, cat, birds, lanterns, flower beds, fountain) · items-sheet.js (viewer only)
src/data/     daily.js (rules for coming back) · api.js (seam) · localStore.js · cloudStore.js · hash.js · sessionLogic.js
src/components TopBar, Side (panel frame), Controls (keys + pad), PixelEditor, ShelfGrid, Avatar …
src/screens/  Login, AvatarCreator, Street, Shop (yours and friends'), Setup (Decorate), Inbox, Trades, Bag, News
api/          _db.js · _lib.js (rules + jwt) · login.js · rpc.js
db/schema.sql · scripts/ (db-setup, migrate-from-supabase, set-code, give, play-stats, pull-snapshot …)
tools/        cloud-dev.mjs (built game + real API on a throwaway database) · memory-db.mjs
test/         server.test.js
```

## The 3D world
- `App.jsx` owns one canvas. Screens call `world.show('street' | 'front' | 'room')` and listen on `world.on`.
- 1 unit = 1 tile = 16 old pixels. Saved placements stay in the old pixels (`{itemId,x,y,rot}`), so old rooms load.
- Everything static is merged boxes on the shared `MAT` materials; use `dispose()` from kit.js to free a group.
- Sign text is only sharp at 27px; `words()` takes care of it.
- A panel that is solid from edge to edge makes Chrome stop drawing the canvas behind it. Keep the stepped corners.
- `world.fixedLight = true; world.light(0 | 1 | 2)` shows day, dusk or night (`window.__world` in dev, or with
  localStorage `shophouse-row/debug`).

## Reasons to come back (`src/data/daily.js`)
- **Parcels**: one a day, three wait. **Tasters**: one a day from a friend's shelf, who keeps theirs. **Album**: everything
  ever held (`bag_add()` in SQL fills it). **Visitor book**: one line per friend per day, only the owner sees it.
  **News** writes itself (`happenings`). **Street project**: three gifts a day each; stages are permanent.
- Keep it gentle: no rankings, streaks, countdowns or "0 visitors", and nothing is lost by staying away.
- A day is Singapore's (`street_day()`). Both stores follow the same rules; `album_key()` and `albumKey()` must match (tested).
- Changed `db/schema.sql`? Run `npm run db:setup -- --tables-only` on the live database **before** the code goes out.
- See models up close: `npm run dev`, then `/tools/models.html?mod=/src/world/models/furniture-more.js`.

## Items model (`src/pixel/items.js`)
- Sprites = arrays of strings, each char → `ICON_PALETTE`/`ITEM_PALETTE` colour.
- Inventory entries: `{itemId, qty}`. Item ids:
  - plain catalogue id (`gift`, `candle`, …) — see `DECOR_ITEMS` (placeable decor).
  - **shelf goods** `"<prefix>:<name>"` (e.g. `book:Matilda`, `tea:Taro`) — one shared
    sprite per shop kind via `SHELF`; optional colour `"<prefix>:<name>::<rrggbb>"`.
  - **creations** `"creation:<id>"` — custom pixel art; sprites in a **global registry**
    (`setCreationsRegistry`) so traded/gifted creations render for anyone.
- `resolveItem(id)` → `{id,name,sprite,palette}` for all of the above. `edibleVerb(id)`
  → 'Ate'/'Sipped' for bread/candy/can/tea (eat animation in Bag).
- Placing a decoration **consumes** it from the bag; pick-up / Clear returns it.

## World
15 players, 15 shop types. `STREET_ORDER` is fixed (Claire H. & Chloe
**in the middle**); the Street sorts by it so positions are static in local *and* cloud.
Each shop has a unique creatable shelf (books/vinyls/candies/cars/…). Tea house = bubble tea.

## Deploy & data
- GitHub **clairehjx/shophouse-row** (public) → Vercel project **shophouse-row**
  (auto-deploys on push). Live: **https://shophouse-row.vercel.app**.
- Cloud env (Vercel + `.env.local`): `DATABASE_URL`, `JWT_SECRET`. See `.env.example`.
- New database: `npm run db:setup` (schema + anyone missing; safe to repeat).
- Moving from Supabase: `npm run db:migrate` (`-- --dry-run` first). It only reads Supabase and only fills an empty
  Neon database. Supabase stays as the backup.
- Trades and gifts are SQL functions in `db/schema.sql`, so they happen completely or not at all.
- Codes: **bcrypt**, default = player id. Change: `scripts/set-code.mjs <id> <code>`.
- Admin tasks via scripts with `DATABASE_URL` (no in-game admin UI).
- Presence = 60s `last_seen_at` heartbeat; the street and the badges check again every 30s.
- **Test changes against real data BEFORE deploying** (avoids PWA-cache surprises):
  `node --env-file=.env.local scripts/pull-snapshot.mjs` writes
  `src/data/snapshot.local.json` (git-ignored, real data in localStore shapes); then
  `npm run dev` seeds from it instead of the demo. Storage key is `snap-<pulledAt>`, so a
  re-pull auto-reseeds. Delete the file to return to the synthetic demo seed. Prod is
  unaffected (uses cloudStore; the file is absent there).

## Safety / never commit
- `.env.local` (secrets) and `invites/` (per-friend codes) are git-ignored. Repo is public.
- DevSwitcher is dev-only (`import.meta.env.DEV`) — tree-shaken from production.
- After deploy, hard-refresh (PWA caches the shell).

## Misc
- Invite cards: `scripts/make-invite.py "<Name>" "puppy" "<shopcode>"` → Gemini image
  model **Nano Banana 2** (`gemini-3-pro-image-preview`, falls back), `GEMINI_API_KEY` from env.
  `puppy` = the **website gate** code (website/gate.js, base64). Shop code = the player's id.
- Check: `npm test` (server, on an in-memory Postgres), `npm run build`, `npm run dev:cloud` (code = player id); headless smoke = a tiny Node script that polyfills
  `localStorage` and imports `src/data/api.js` (PROD off → localStore).

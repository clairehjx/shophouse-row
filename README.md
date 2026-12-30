# Shophouse Row

A cozy game where each friend owns a shophouse on a shared street. Pixel art in a small 3D world: walk the street,
decorate your shop, visit friends, trade, give gifts and leave notes. Installable on a phone.

## Run it

```bash
npm install
npm run dev         # in the browser only, with made-up data and a "Play as…" switcher
npm run dev:cloud   # the built game with the real server code, on a throwaway database
npm test            # the server's rules
```

With `dev:cloud`, open http://localhost:4173. Every secret code is the player's id, for example `chloe`.

## What's in it

- **Street**: arrow keys, WASD, the on-screen pad, or tap where you want to go. Walk into a door to go in. Friends who
  are online stand outside their shops. The light follows the time of day where you are.
- **Your shop**: two floors. Drag furniture, turn it, put it back in your bag. Pick the sign, awning, walls, roof and
  window. Put goods on the shelf. Draw your own floor tiles.
- **Coming back**: a parcel a day at your door, a taster from a friend's shelf, an album to fill, a visitor book with stamps,
  news that writes itself, and a street project everyone builds together.
- **Friends' shops**: look at the shelves, and talk at the counter to leave a note, offer a trade or give a gift.

## How it's built

React for the panels, three.js for the world, Vercel functions and Neon Postgres for the shared data.

| Thing | Where |
|---|---|
| 3D world: light, camera, street, rooms, figures | `src/world/` |
| Pixel art, items, shop types | `src/pixel/` |
| Data layer (local or cloud) | `src/data/api.js` |
| Screens | `src/screens/` |
| Server and database | `api/`, `db/schema.sql` |

The screens only talk to `src/data/api.js`. Setup for the shared version is in `CLAUDE.md` and `.env.example`.

# Red Rising Sim

A living simulation of Pierce Brown's *Red Rising* Society, starting at the opening of book one (~737 PCE) and diverging from there. Fourteen Colors, the Sovereign and the great houses, the helium-3 economy and the Sons of Ares, all simulated season by season. Built world-first: watch the world run and trace *why* everything happens. A player game comes later on the same engine.

> Personal, non-commercial fan project. *Red Rising* and its characters, places and terms belong to Pierce Brown. Not for publication.

- [docs/VISION.md](docs/VISION.md): vision and roadmap
- [docs/WORLD_BIBLE.md](docs/WORLD_BIBLE.md): canon lore, Colors, powers, locations, characters, secrets, starting sim data
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): stack, data model, engine, viewer, build plan

**Status:** the Living World is built (Phases 0–2). The world runs by itself, and you can watch it, fly around it, ask why anything happened, and interfere. The game phases haven't started.

## Run it

Needs Node 22 or newer.

```
npm install
npm start        # builds it and opens http://localhost:4173 (Ctrl+C stops it)
npm run dev      # or: the development server, which reloads as you edit
```

The address keeps what you're looking at, so you can bookmark it: `?seed=42&turn=125&stop=loc_lykos&select=fac_augustus`. Interventions aren't kept: a link always shows the seed's untouched history.

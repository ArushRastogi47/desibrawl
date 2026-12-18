# Desi Brawl

**Play it here:** https://arushrastogi47.github.io/desibrawl/

A zero-cost, browser-based 2D pixel-art street fighting game with an Indian
bazaar & rooftop theme. Built with **Vite + React + TypeScript + Phaser 3**.

> Just made this for timepass — nothing serious, just for fun!
> <img width="849" height="620" alt="Screenshot 2026-12-18 at 10 35 15 PM" src="https://github.com/user-attachments/assets/25116879-f2c9-47a6-82d3-632320cf4c92" />

## Features

- **4 Playable Fighters** with distinct pixel silhouettes, stats, and signature specials:
  - **Raju** (*Bazaar Brawler*) — Balanced speed & *Chai-Steam Upper*
  - **Shera** (*Akhada Pehlwan*) — Heavy HP & crushing *Dholak Slam*
  - **Meera** (*Lathi Acrobat*) — Fast movement, long reach & *Lathi Whirl*
  - **Chacha** (*Chai-Stall Trickster*) — Rapid attack startup & *Kettle Cyclone*
- **2 Animated Desi Arenas**:
  - **Chandni Bazaar** — Evening market, steaming chai stall, auto-rickshaw nose, flickering lamps, swaying marigold bunting, and cheering onlookers
  - **Jaipur Rooftop** — Sunset fort skyline, flying kites, chhatri domes, and glowing diyas
- **Best-of-3 Rounds & 60s Timer** with round win pips, **Josh** super meter, **Punch → Punch → Kick** combo chains, **Crouch & Sweep** (`↓+K`), **Double-tap Dash**, **Hitstop** freeze frames, landing dust puffs, and combo callouts
- **Game Modes**: `1P vs CPU` (**Easy**, **Normal**, **Hard**) and `2P Local` shared-keyboard versus
- **Procedural Audio**: Web Audio retro SFX + toggleable Desi chiptune BGM with `localStorage` preferences and `1P Wins` tracking

## Setup

```bash
npm install
npm run dev      # start local development server
npm run build    # type-check and build static production bundle in dist/
npm run preview  # preview production build locally
```

No backend, database, account system, API keys, or paid services are required.

## Deployment (GitHub Pages)

`.github/workflows/deploy.yml` builds `dist/` (`base: './'`) and deploys automatically on every push to `main`:

1. Push to `main` on GitHub (`ArushRastogi47/desibrawl`).
2. In the GitHub repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. The live site will be published at `https://arushrastogi47.github.io/desibrawl/`.

## Controls

### 1P Mode (vs CPU)

| Key | Action |
|-----|--------|
| `A` / `←` and `D` / `→` | Move left / right (double-tap to dash) |
| `W` / `↑` / `Space` | Jump |
| `S` / `↓` | Crouch (ducks high punches) |
| `J` | Punch (chain `J → J → K` on hit) |
| `K` | Kick (`↓ + K` for low Sweep) |
| `L` | Block (hold while standing or crouching) |
| `U` or `J+K` | Special Move (at 100% Josh) |
| `R` | Rematch (after match ends) |
| `Esc` | Pause / Resume |

### 2P Local Mode

- **Player 1**: `W/A/S/D` move/jump/crouch, `J` Punch, `K` Kick, `L` Block, `U` (or `J+K`) Special
- **Player 2**: `Arrow Keys` move/jump/crouch, `N` / `Numpad 1` Punch, `M` / `Numpad 2` Kick, `,` / `Numpad 3` Block, `.` / `Numpad 0` Special

## Architecture

```text
src/
  app/
    App.tsx                – Top-level view state, MatchConfig, win count, small-viewport guard
    App.css                – Root shell layout
  components/
    MainMenu.tsx           – Mode, difficulty, arena & fighter select with live pixel portraits
    GameCanvas.tsx         – Strict-Mode-safe Phaser mount/destroy, ResizeObserver, scroll guard
    GameHUD.tsx            – Top bar (Music, SFX, Pause, Menu), pause modal, controls bar
    GameOver.tsx           – Best-of-3 match summary (rounds, HP, max combo) & rematch controls
  game/
    art/
      PixelArtRenderer.ts  – Pixel-grid compiler with automatic 1px outline & data URL export
      FighterSprites.ts    – Multi-frame outlined & shaded poses + signature special FX
      ArenaRenderer.ts     – Chandni Bazaar & Jaipur Rooftop backdrops and ambient life
    data/
      fighters.ts          – Fighter profiles, palettes, stats & special definitions
      arenas.ts            – Arena metadata
    entities/
      Fighter.ts           – State machine, combo chain cancel, crouch/dash, Josh meter, hurtbox
    scenes/
      FightScene.ts        – Best-of-3 flow, timer, hitstop, particles, HUD & typed event bridge
    systems/
      InputController.ts   – 1P / 2P key polling, double-tap dash & clean shutdown teardown
      CombatSystem.ts      – Hitboxes, crouching duck check, combo tracking & Josh meter gain
      CpuController.ts     – Easy/Normal/Hard AI with combos, sweeps, specials & reactive guard
      SoundSystem.ts       – Procedural Web Audio SFX & Desi chiptune BGM sequencer
    config.ts              – Phaser configuration & typed registry bridge
    types.ts               – Shared TypeScript types
```

## Asset Credits

See [ASSET_CREDITS.md](./ASSET_CREDITS.md).

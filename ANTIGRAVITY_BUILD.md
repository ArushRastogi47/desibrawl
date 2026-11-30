# Desi Brawl --- Antigravity Build Brief

## Project goal

Build **Desi Brawl**, a zero-cost, browser-based 2D pixel-art fighting
game with an Indian/desi street-fighting theme.

The first release is a single-player game: one human-controlled fighter
versus a computer-controlled opponent. There is **no multiplayer, no
backend, no account system, no paid API, and no database** in version 1.

Build a genuinely playable game, not just a landing page or static
mock-up.

## Required technology

-   Vite
-   React
-   TypeScript
-   Phaser 3 for the game engine
-   CSS for menus and HUD styling
-   Browser local storage only if settings or best scores need
    persistence

Use stable, compatible package versions. Do not add unnecessary
frameworks or services.

## Product direction

### Visual style

-   Pixel-art / retro arcade presentation.
-   Desi / Indian street atmosphere: market lane, tea stall, colourful
    shopfronts, hand-painted signs, festival bunting, warm evening
    lighting.
-   Original fictional characters. Do not use real politicians,
    celebrities, copyrighted game characters, or trademarked assets.
-   Strong contrast and readable silhouettes.
-   Use pixelated rendering where appropriate (`pixelArt: true`,
    nearest-neighbour scaling).
-   Prefer locally stored assets. If suitable free assets are used,
    verify their licence and record the source and licence in
    `ASSET_CREDITS.md`.
-   If no suitable assets are available, create simple original
    pixel-art-style placeholder sprites using Phaser Graphics or
    generated local sprite sheets. Do not block development waiting for
    assets.

### Gameplay

Version 1 should include:

1.  Start screen with game title and Play button.
2.  One arena.
3.  Two distinct fighters: player and CPU opponent.
4.  Player movement: left, right, jump.
5.  Player actions: punch, kick, block.
6.  Health bars for both fighters.
7.  60-second round timer.
8.  Basic CPU opponent that approaches, attacks, and occasionally
    blocks.
9.  Hit feedback: brief hit flash, knockback or hit reaction, and sound
    if free licensed sounds are available.
10. Win, loss, or draw result screen.
11. Restart and return-to-menu controls.
12. Keyboard-first controls with a visible controls legend.

### Keyboard mapping

-   `A` / `ArrowLeft`: move left
-   `D` / `ArrowRight`: move right
-   `W` / `ArrowUp` / `Space`: jump
-   `J`: punch
-   `K`: kick
-   `L`: block
-   `R`: restart round when the round is over
-   `Escape`: pause / resume if pause is implemented

Prevent browser scrolling when gameplay keys are pressed while the game
is active.

## Game design and engineering requirements

### Architecture

Keep React responsible for: - Main menu - Game shell and page layout -
Settings / instructions overlays - Game-over overlay if implemented in
React

Keep Phaser responsible for: - Canvas rendering - Game scene and arena -
Fighter movement and animation - Combat simulation - Hitboxes /
hurtboxes - CPU behaviour - Round timer and game state

Use a clean React-to-Phaser lifecycle: - Create the Phaser game once
when the game view mounts. - Destroy the Phaser game instance and its
listeners when the view unmounts. - Avoid creating duplicate canvases
during React development/Strict Mode. - Use a typed event bridge or
scene events for communicating game-over and return-to-menu events to
React.

Suggested structure (adjust if a better clean structure is justified):

``` text
src/
  app/
    App.tsx
  components/
    MainMenu.tsx
    GameHUD.tsx
    GameCanvas.tsx
    GameOver.tsx
  game/
    config.ts
    scenes/
      FightScene.ts
    entities/
      Fighter.ts
    systems/
      CombatSystem.ts
      CpuController.ts
      InputController.ts
    types.ts
  styles/
    global.css
    game.css
  main.tsx
public/
  assets/
    sprites/
    backgrounds/
    audio/
ASSET_CREDITS.md
README.md
```

### Combat rules

-   Use a clear fighter state model, e.g. `idle`, `walk`, `jump`,
    `punch`, `kick`, `block`, `hit`, `ko`.
-   Attacks must have startup, active, and recovery phases or an
    equivalent cooldown model.
-   A single attack must not damage the opponent repeatedly every frame.
    Register at most one hit per attack unless a deliberate multi-hit
    move is added.
-   Use attack hitboxes and fighter hurtboxes rather than relying only
    on visual overlap.
-   A blocked attack should deal reduced damage or zero damage,
    consistently.
-   Fighters should face each other automatically.
-   Clamp fighters to arena boundaries.
-   Avoid attacks connecting from behind unless explicitly designed.
-   Prevent attacking while knocked out; define sensible rules for
    blocking and jumping during attacks.
-   Use delta-time-based movement so gameplay is not tied to frame rate.
-   Use a fixed or carefully controlled simulation timestep if needed
    for stable combat.
-   Pause or cleanly stop the simulation when the game is not active.

### CPU opponent

Implement deterministic, understandable rule-based behaviour; machine
learning is not needed. - Move toward the player when outside attack
range. - Attack when in range and its cooldown allows. - Occasionally
block when the player begins an attack. - Avoid jittering rapidly
between decisions. - Use tunable constants for reaction interval,
aggression, attack range, and block probability. - Make difficulty fair
for a first playable version.

### Responsive behaviour

-   Desktop keyboard play is the priority.
-   Keep the canvas aspect ratio and scale cleanly on different browser
    sizes.
-   Do not stretch sprites non-uniformly.
-   Show a clear message if the viewport is too small.
-   Mobile touch controls are out of scope for version 1.

## Zero-cost constraints

-   Do not use paid APIs, paid asset packs, subscriptions, or services
    requiring a credit card.
-   Do not add a backend, database, authentication, analytics, or
    multiplayer.
-   Do not introduce environment secrets or API keys.
-   Prefer free/open-source tools and locally bundled assets.
-   Check licences before including third-party sprites, fonts, music,
    or sound effects.
-   The app must work locally with `npm install` and `npm run dev`.
-   Keep deployment static-hosting compatible (for example GitHub
    Pages); do not deploy automatically without asking.

## Development workflow --- follow this sequence

Work in small, testable milestones. Do not attempt to implement
everything in one giant change.

### Milestone 1 --- Scaffold and boot

-   Inspect the existing workspace before changing files.
-   If it is empty, create a Vite React + TypeScript app.
-   Install Phaser 3.
-   Add a minimal Phaser scene embedded in React.
-   Confirm the app starts and the canvas appears.
-   Add scripts for `dev`, `build`, and `preview`.

Acceptance: `npm run dev` works and the Phaser canvas renders without
console errors.

### Milestone 2 --- Arena and fighters

-   Draw or load a pixel-art-style Indian street arena.
-   Add two visibly different fighters.
-   Add ground, gravity, boundaries, and facing direction.
-   Add basic idle and movement feedback.

Acceptance: both fighters render, stay within the arena, and face each
other.

### Milestone 3 --- Player controls

-   Implement left/right movement and jump.
-   Implement punch, kick, and block.
-   Show a controls legend.
-   Prevent browser scrolling from gameplay keys.

Acceptance: every listed control works reliably and no duplicate key
listeners are created.

### Milestone 4 --- Combat

-   Add attack phases, hitboxes, hurtboxes, damage, block reduction, hit
    reaction, and knockback.
-   Ensure one attack cannot apply damage repeatedly.
-   Add health bars.

Acceptance: attacks connect only in range and health updates correctly.

### Milestone 5 --- CPU opponent and round flow

-   Implement CPU movement and combat decisions.
-   Add 60-second timer.
-   Add win/loss/draw state, result overlay, and restart.

Acceptance: a complete round can be played from start to finish and
restarted.

### Milestone 6 --- Polish and verification

-   Improve visual feedback, transitions, sound (only properly licensed
    free sounds), and UI.
-   Check resizing and cleanup.
-   Run TypeScript checks and production build.
-   Fix all errors and warnings caused by the implementation.
-   Update README with setup, controls, architecture, and asset credits.

Acceptance: - `npm run build` succeeds. - Game is playable from menu
through a completed round. - No backend or paid dependency is
required. - No obvious console errors. - Phaser instance is correctly
destroyed when leaving the game view.

## Agent working instructions

1.  First inspect the workspace and report what already exists. Do not
    overwrite an existing project blindly.
2.  Before implementation, give a concise plan and identify any
    assumptions.
3.  Implement one milestone at a time. After each milestone, run the
    relevant checks and report files changed and results.
4.  Do not merely provide code snippets: create and edit the actual
    project files in the workspace.
5.  Do not claim something works unless you have run it or clearly label
    it unverified.
6.  Prefer simple, maintainable TypeScript. Avoid `any` unless there is
    a documented reason.
7.  Keep gameplay logic separate from rendering and React UI.
8.  Do not add features outside version 1 without asking.
9.  If an asset is missing, use a temporary original placeholder and
    continue.
10. Start now with **Milestone 1 only**. Once it passes, summarize the
    result and wait for the next instruction before proceeding.

## Initial task

Inspect the current workspace. Then implement Milestone 1: create or
adapt the Vite + React + TypeScript project, install Phaser 3, mount a
minimal Phaser scene safely inside React, and verify that the
development server and production build work. Do not start implementing
combat yet.

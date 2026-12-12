# Ember Deck — a roguelike deckbuilder

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/netsupertwo-hub/ember-deck/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/netsupertwo-hub/ember-deck/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

Entry for make.fun bounty **best-roguelike-deckbuilder-game-20261212-1600**
("Make the best roguelike deckbuilder game", $100). [Bounty page](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)

Climb a 12-floor ash tower as the **Lantern Keeper** (76 HP, balanced) or
the **Ash Witch** (56 HP, starts burning everything). Every floor you
choose a room on a branching map — battle, elite, rest, shop, or event — and
build your deck from card rewards until the Cinder King waits on floor 12.

## How to play

- **Map:** glowing rooms are reachable. Elites drop relics; rest sites heal
  30% or upgrade a card; shops sell cards, relics, potions, and card removal.
- **Combat:** you have 3 ⚡ Energy and draw 5 cards a turn. Click a card
  (or press 1–9); cards that need a target ask you to click an enemy.
  Press **E** or End Turn when done.
- **Intents:** the pill above each enemy is its next move — ⚔ 14 means
  14 damage incoming. Plan block, Weak, and kills around it.
- **Statuses:** Burn ticks at end of turn and decays; Vulnerable takes 50%
  more attack damage; Weak deals 25% less. Strength adds to every hit,
  so multi-hit cards love it.
- **Ember Combo:** playing 3 cards in one turn grants +1 Energy (watch the
  Combo pips), so cheap cards and draw chain into bigger turns — and
  Kindling Rush hits once per card you played.
- **Synergy payoffs:** Fan the Flames doubles an enemy's Burn, Lantern
  Riposte deals damage equal to your Block, Smoldering Heart sets every
  enemy burning each turn.
- **Boss:** the Cinder King ignites at half HP (+3 Strength, sheds Burn,
  summons an Ash Imp) — burst him past the threshold or save block for
  phase two. Three elites guard the climb, each dropping a relic.
- **Builds:** 34 cards across attack/skill/power and three rarities, 10 relics,
  5 potions, 6 events with real tradeoffs. Draft around Burn, Strength +
  multi-hit, block + Riposte, or Combo chains.
- **Meta:** winning unlocks Ascension levels 1–3 (tougher enemies). Runs are
  seeded; death is permanent.

## Run it

Static files, no build step, no network. Either open `game/index.html`
through any static server, or:

```
node serve.ts        # http://localhost:8080
```

Screenshot scenes: `?shot=cover|map|reward|boss&seed=20261212`.

## Structure

- `game/src/config.js` — every card, enemy, relic, potion, event (data only)
- `game/src/run.js` — tower map generation, deck, rewards, economy
- `game/src/combat.js` — turn engine: energy, block, statuses, intents
- `game/src/render.js` — all screens, DOM cards, SVG enemies, particles
- `game/src/audio.js` — synthesized WebAudio SFX and ember ambience
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/main.js` — screen flow, input, meta progression
- `main.ts` — hands `game/` + `screenshots/` to the grader with a dossier

MIT licensed. All names, art, and sounds are original.

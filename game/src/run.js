// Run state: the tower map, the deck you build, gold, relics, potions.
// Combat lives in combat.js; this file owns everything between fights.

import { CARDS, CHARACTERS, ENCOUNTERS, FLOORS, PLAYER, POTIONS, RELICS } from './config.js';
import { makeRng } from './random.js';

let cardUid = 1;
export function makeCard(id) {
  return { uid: cardUid++, id, upgraded: false };
}

export function cardDef(card) {
  const base = CARDS[card.id];
  if (!card.upgraded) return base;
  return { ...base, ...base.up, name: `${base.name}+` };
}

export function newRun(seed, ascension, characterId = 'keeper') {
  const rng = makeRng(seed);
  const character = CHARACTERS[characterId] || CHARACTERS.keeper;
  const maxHp = character.maxHp - (ascension >= 3 ? 8 : 0);
  return {
    seed, ascension, rng,
    characterId, characterName: character.name,
    hp: maxHp, maxHp, gold: PLAYER.startGold,
    deck: character.deck.map(makeCard),
    relics: [], potions: ['fire'],
    floor: 0, nodeId: null,
    map: buildMap(rng),
    stats: {
      battles: 0, elites: 0, cardsPlayed: 0, damageDealt: 0, goldEarned: 0,
      combos: 0, biggestHit: 0, potionsUsed: 0, damageTaken: 0,
    },
    secondHeartUsed: false,
    over: false, won: false,
  };
}

// A branching tower: FLOORS rows, 2-4 rooms per row, edges to the row above.
// Floor 1 is always a battle, floor 6 a rest before the hard half, the last
// floor is the boss. Elites never appear before floor 3.
export function buildMap(rng) {
  const rows = [];
  for (let floor = 1; floor <= FLOORS; floor++) {
    if (floor === FLOORS) {
      rows.push([{ id: `f${floor}-0`, floor, col: 1, type: 'boss', next: [] }]);
      continue;
    }
    const count = floor === 1 ? 3 : rng.int(2, 4);
    const row = [];
    for (let col = 0; col < count; col++) {
      row.push({ id: `f${floor}-${col}`, floor, col, type: roomType(rng, floor), next: [] });
    }
    rows.push(row);
  }
  for (let floor = 0; floor < FLOORS - 1; floor++) {
    const here = rows[floor];
    const above = rows[floor + 1];
    for (const node of here) {
      const targets = above
        .map((n, i) => ({ n, dist: Math.abs(i / Math.max(1, above.length - 1) - node.col / Math.max(1, here.length - 1)) }))
        .sort((a, b) => a.dist - b.dist);
      node.next = [targets[0].n.id];
      if (targets[1] && rng.chance(0.55)) node.next.push(targets[1].n.id);
    }
    // Every room above must be reachable from somewhere below.
    for (const target of above) {
      if (!here.some((node) => node.next.includes(target.id))) {
        const donor = here[rng.int(0, here.length - 1)];
        donor.next.push(target.id);
      }
    }
  }
  return rows;
}

function roomType(rng, floor) {
  if (floor === 1) return 'battle';
  if (floor === 6) return 'rest';
  if (floor === FLOORS - 1) return rng.chance(0.6) ? 'rest' : 'battle';
  const roll = rng.next();
  if (floor >= 3 && roll < 0.16) return 'elite';
  if (roll < 0.30) return 'event';
  if (roll < 0.42) return 'shop';
  if (roll < 0.54) return 'rest';
  return 'battle';
}

export function nodeById(run, id) {
  for (const row of run.map) for (const node of row) if (node.id === id) return node;
  return null;
}

export function reachableNodes(run) {
  if (run.nodeId === null) return run.map[0];
  const current = nodeById(run, run.nodeId);
  return current.next.map((id) => nodeById(run, id)).filter(Boolean);
}

export function encounterFor(run, type) {
  const floor = run.floor;
  if (type === 'boss') return ENCOUNTERS.boss[0];
  if (type === 'elite') return run.rng.pick(ENCOUNTERS.elite);
  const pool = floor <= 3 ? ENCOUNTERS.early : floor <= 7 ? ENCOUNTERS.mid : ENCOUNTERS.late;
  return run.rng.pick(pool);
}

// Card rewards: rarity odds improve after elites and later floors.
export function rollCardRewards(run, count = 3, rareBoost = 0) {
  const byRarity = { common: [], uncommon: [], rare: [] };
  for (const [id, def] of Object.entries(CARDS)) {
    if (byRarity[def.rarity]) byRarity[def.rarity].push(id);
  }
  const rewards = [];
  let guard = 0;
  while (rewards.length < count && guard++ < 60) {
    const roll = run.rng.next();
    const rarity = roll < 0.07 + rareBoost ? 'rare' : roll < 0.42 + rareBoost ? 'uncommon' : 'common';
    const id = run.rng.pick(byRarity[rarity]);
    if (!rewards.includes(id)) rewards.push(id);
  }
  return rewards;
}

export function rollRelic(run) {
  const owned = new Set(run.relics);
  const pool = Object.keys(RELICS).filter((id) => !owned.has(id));
  return pool.length ? run.rng.pick(pool) : null;
}

export function gainRelic(run, id) {
  if (!id || run.relics.includes(id)) return;
  run.relics.push(id);
  if (id === 'ironBoots') { run.maxHp += 12; run.hp = Math.min(run.maxHp, run.hp + 12); }
}

export function rollPotion(run) {
  return run.rng.pick(Object.keys(POTIONS));
}

export function battleGold(run, type) {
  let gold = type === 'elite' ? run.rng.int(38, 55) : type === 'boss' ? 0 : run.rng.int(14, 26);
  if (run.relics.includes('coinPurse')) gold = Math.round(gold * 1.25);
  return gold;
}

export function heal(run, amount) {
  run.hp = Math.min(run.maxHp, run.hp + amount);
}

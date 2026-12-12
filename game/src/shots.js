// Deterministic screenshot scenes (?shot=cover|map|reward|boss&seed=N).
// Each scene builds a real mid-run state through the same code paths a player
// uses, so screenshots are honest renders of the game, never mock-ups.

import { startCombat } from './combat.js';
import { battleGold, gainRelic, makeCard, newRun, rollCardRewards } from './run.js';

export function shotScene(name, seed) {
  const run = newRun(seed, 0);
  // A believable mid-run deck: starters plus a few drafted cards, one upgraded.
  run.deck.push(makeCard('twin'), makeCard('expose'), makeCard('ignite'), makeCard('guardDraw'));
  run.deck[0].upgraded = true;
  run.deck[9].upgraded = true;
  gainRelic(run, 'warmStone');
  gainRelic(run, 'oilFlask');
  run.potions = ['fire', 'block'];
  run.gold = 137;
  run.hp = 54;

  if (name === 'map') {
    run.floor = 5;
    run.nodeId = run.map[4][0].id;
    return { screen: 'map', run };
  }
  if (name === 'reward') {
    run.floor = 4;
    const reward = {
      gold: battleGold(run, 'elite'),
      cards: ['inferno', 'backdraft', 'ironSkin'],
      potion: 'strength',
      relic: 'emberJar',
    };
    return { screen: 'reward', run, reward };
  }
  if (name === 'boss') {
    run.floor = 12;
    run.hp = 41;
    const combat = startCombat(run, ['cinderKing'], 'boss');
    return { screen: 'combat', run, combat, message: 'The Cinder King rises from his throne of coals.' };
  }
  // cover: an elite fight mid-turn, one card already played, Burn ticking.
  run.floor = 7;
  const combat = startCombat(run, ['furnaceOgre', 'ashImp'], 'elite');
  combat.enemies[0].burn = 4;
  combat.enemies[0].vuln = 2;
  combat.enemies[0].hp -= 31;
  combat.enemies[1].hp -= 9;
  return {
    screen: 'combat', run, combat,
    message: 'Elite fight — ⚔ 14 incoming. Play 3 cards for an Ember Combo (+1 Energy)!',
  };
}

export function shotFromQuery() {
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (!shot) return null;
  return { name: shot, seed: Number(params.get('seed') || 20261212) };
}

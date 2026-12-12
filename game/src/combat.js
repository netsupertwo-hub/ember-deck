// Combat engine: turns, energy, block, Burn / Vulnerable / Weak, intents.
// Pure state transitions — render.js draws the result, audio.js hears events.
// Every action returns a list of event objects {type, ...} for animation.

import { ENEMIES, PLAYER } from './config.js';
import { cardDef } from './run.js';

export function startCombat(run, enemyIds, type) {
  const hpScale = run.ascension >= 3 ? 1.2 : run.ascension >= 1 ? 1.1 : 1;
  const enemies = enemyIds.map((id, i) => {
    const def = ENEMIES[id];
    const hp = Math.round(run.rng.int(def.hp[0], def.hp[1]) * hpScale);
    return {
      uid: `${id}-${i}`, id, name: def.name, color: def.color, shape: def.shape,
      hp, maxHp: hp, block: 0, burn: 0, vuln: 0, weak: 0, strength: 0,
      intent: null, elite: !!def.elite, boss: !!def.boss, dead: false,
    };
  });
  const combat = {
    run, type, enemies, turn: 0,
    energy: PLAYER.energy, maxEnergy: PLAYER.energy,
    drawPile: run.rng.shuffle(run.deck.map((c) => ({ ...c }))),
    hand: [], discard: [], exhaustPile: [],
    playerBlock: run.relics.includes('warmStone') ? 6 : 0,
    playerStrength: run.relics.includes('whetOil') ? 1 : 0,
    playerWeak: 0, playerVuln: 0,
    blockPerTurn: 0, burnAura: 0, firstAttackDone: false,
    cardsThisTurn: 0, comboDone: false,
    over: false, won: false, log: [],
  };
  // Ashen Crown: the tower's royalty starts the fight already smoldering.
  if (run.relics.includes('ashenCrown') && (type === 'elite' || type === 'boss')) {
    for (const enemy of enemies) enemy.burn += 4;
  }
  for (const enemy of enemies) rollIntent(run, combat, enemy);
  beginTurn(combat, true);
  return combat;
}

function rollIntent(run, combat, enemy) {
  const def = ENEMIES[enemy.id];
  let move = run.rng.weighted(def.moves);
  // No buffing twice in a row, and a boss opens with an attack.
  if (move.kind === 'buff' && enemy.intent?.kind === 'buff') {
    move = def.moves.find((m) => m.kind === 'attack') || move;
  }
  if (combat.turn === 0 && enemy.boss) {
    move = def.moves.find((m) => m.kind === 'attack') || move;
  }
  enemy.intent = { ...move };
}

export function intentText(enemy, ascension = 0) {
  const move = enemy.intent;
  if (!move) return '';
  if (move.kind === 'attack') {
    const per = Math.max(0, move.damage + enemy.strength + (ascension >= 2 ? 1 : 0));
    const shown = enemy.weak > 0 ? Math.floor(per * 0.75) : per;
    return `⚔ ${shown}${move.hits > 1 ? `×${move.hits}` : ''}`;
  }
  if (move.kind === 'block') return `⬢ Block ${move.amount}`;
  if (move.kind === 'buff') return `▲ +${move.strength} Str`;
  return '☁ Debuff';
}

export function beginTurn(combat, first = false) {
  const run = combat.run;
  combat.turn += 1;
  combat.energy = combat.maxEnergy;
  combat.cardsThisTurn = 0;
  combat.comboDone = false;
  combat.playerBlock = first ? combat.playerBlock : combat.blockPerTurn;
  if (!first && combat.burnAura > 0) {
    for (const enemy of combat.enemies) {
      if (!enemy.dead) enemy.burn += combat.burnAura;
    }
  }
  const drawCount = PLAYER.draw + (first && run.relics.includes('bigLantern') ? 1 : 0);
  drawCards(combat, drawCount);
}

export function drawCards(combat, count) {
  for (let i = 0; i < count; i++) {
    if (combat.hand.length >= 10) return;
    if (combat.drawPile.length === 0) {
      if (combat.discard.length === 0) return;
      combat.drawPile = combat.run.rng.shuffle(combat.discard);
      combat.discard = [];
    }
    combat.hand.push(combat.drawPile.pop());
  }
}

export function canPlay(combat, card) {
  return !combat.over && cardDef(card).cost <= combat.energy;
}

export function needsTarget(card) {
  const def = cardDef(card);
  return !def.all && (def.damage || def.burn || def.vuln || def.weak
    || def.burnDouble || def.blockDamage || def.comboHits);
}

// Play a card at a target enemy (or null for self/area cards).
export function playCard(combat, cardUid, targetUid) {
  const run = combat.run;
  const index = combat.hand.findIndex((c) => c.uid === cardUid);
  if (index === -1 || combat.over) return [];
  const card = combat.hand[index];
  const def = cardDef(card);
  if (def.cost > combat.energy) return [];
  const target = combat.enemies.find((e) => e.uid === targetUid && !e.dead)
    || combat.enemies.find((e) => !e.dead);
  const events = [{ type: 'play', card, def }];
  combat.energy -= def.cost;
  combat.hand.splice(index, 1);
  run.stats.cardsPlayed += 1;

  if (def.selfDamage) hurtPlayer(combat, def.selfDamage, events, true);
  if (def.block) { combat.playerBlock += def.block; events.push({ type: 'block', amount: def.block }); }
  if (def.energy) combat.energy += def.energy;
  if (def.heal) { run.hp = Math.min(run.maxHp, run.hp + def.heal); events.push({ type: 'heal', amount: def.heal }); }
  if (def.strength) combat.playerStrength += def.strength;
  if (def.blockPerTurn) combat.blockPerTurn += def.blockPerTurn;
  if (def.burnAura) combat.burnAura += def.burnAura;

  const targets = def.all ? combat.enemies.filter((e) => !e.dead) : target ? [target] : [];
  // Synergy payoffs resolve before ordinary damage numbers.
  if (def.burnDouble) {
    for (const enemy of targets) {
      if (!enemy.dead && enemy.burn > 0) {
        enemy.burn *= 2;
        events.push({ type: 'status', enemy, text: `Burn doubled → ${enemy.burn}` });
      }
    }
  }
  const baseDamage = def.blockDamage ? combat.playerBlock
    : def.comboHits ? def.damage
    : def.damage;
  if (baseDamage !== undefined && baseDamage !== null && (def.damage || def.blockDamage || def.comboHits)) {
    for (const enemy of targets) {
      const hits = def.comboHits ? combat.cardsThisTurn + 1 : (def.hits || 1);
      for (let h = 0; h < hits && !enemy.dead; h++) {
        let amount = baseDamage + combat.playerStrength;
        if (card.id === 'execution' && enemy.burn > 0) amount *= 2;
        if (combat.playerWeak > 0) amount = Math.floor(amount * 0.75);
        if (enemy.vuln > 0) amount = Math.floor(amount * 1.5);
        damageEnemy(combat, enemy, amount, events);
      }
    }
    if (!combat.firstAttackDone && run.relics.includes('oilFlask')) {
      for (const enemy of targets) if (!enemy.dead) applyBurn(combat, enemy, 3, events);
    }
    combat.firstAttackDone = true;
  }
  for (const enemy of targets) {
    if (enemy.dead) continue;
    if (def.burn) applyBurn(combat, enemy, def.burn, events);
    if (def.vuln) { enemy.vuln += def.vuln; events.push({ type: 'status', enemy, text: `Vulnerable ${enemy.vuln}` }); }
    if (def.weak) { enemy.weak += def.weak; events.push({ type: 'status', enemy, text: `Weak ${enemy.weak}` }); }
  }
  if (def.draw) drawCards(combat, def.draw);

  combat.cardsThisTurn += 1;
  if (combat.cardsThisTurn === 3 && !combat.comboDone) {
    combat.comboDone = true;
    const gained = run.relics.includes('brassBellows') ? 2 : 1;
    combat.energy += gained;
    run.stats.combos += 1;
    events.push({ type: 'combo', text: `Ember Combo! +${gained} Energy` });
  }
  if (def.exhaust || def.kind === 'power') combat.exhaustPile.push(card);
  else combat.discard.push(card);
  checkEnd(combat, events);
  return events;
}

function applyBurn(combat, enemy, stacks, events) {
  enemy.burn += stacks;
  events.push({ type: 'status', enemy, text: `Burn ${enemy.burn}` });
}

export function damageEnemy(combat, enemy, amount, events) {
  const blocked = Math.min(enemy.block, amount);
  enemy.block -= blocked;
  const dealt = amount - blocked;
  enemy.hp -= dealt;
  combat.run.stats.damageDealt += dealt;
  combat.run.stats.biggestHit = Math.max(combat.run.stats.biggestHit, dealt);
  events.push({ type: 'damage', enemy, amount: dealt, blocked });
  if (enemy.boss && !enemy.phase2 && enemy.hp > 0 && enemy.hp <= enemy.maxHp / 2) {
    enemy.phase2 = true;
    enemy.strength += 3;
    enemy.burn = 0;
    // The throne answers: an Ash Imp claws out of the coals beside him.
    const impDef = ENEMIES.ashImp;
    // A half-formed imp: a threat to finish, not a second elite.
    const impHp = combat.run.rng.int(13, 17);
    const imp = {
      uid: `ashImp-summoned-${combat.turn}`, id: 'ashImp', name: impDef.name,
      color: impDef.color, shape: impDef.shape, hp: impHp, maxHp: impHp,
      block: 0, burn: 0, vuln: 0, weak: 0, strength: 0,
      intent: null, elite: false, boss: false, dead: false,
    };
    rollIntent(combat.run, combat, imp);
    combat.enemies.push(imp);
    events.push({ type: 'bossPhase', enemy, text: 'The Cinder King ignites! +3 Strength, Burn shed — and an Ash Imp rises!' });
  }
  if (enemy.hp <= 0 && !enemy.dead) {
    enemy.hp = 0;
    enemy.dead = true;
    events.push({ type: 'enemyDown', enemy });
  }
}

export function hurtPlayer(combat, amount, events, piercing = false) {
  const run = combat.run;
  let dealt = amount;
  if (!piercing) {
    const blocked = Math.min(combat.playerBlock, amount);
    combat.playerBlock -= blocked;
    dealt = amount - blocked;
  }
  run.hp -= dealt;
  if (!piercing) run.stats.damageTaken += dealt;
  events.push({ type: 'playerDamage', amount: dealt });
  if (run.hp <= 0) {
    if (run.relics.includes('secondHeart') && !run.secondHeartUsed) {
      run.secondHeartUsed = true;
      run.hp = 15;
      events.push({ type: 'secondHeart' });
    } else {
      run.hp = 0;
      combat.over = true;
      combat.won = false;
      events.push({ type: 'defeat' });
    }
  }
}

// End the player turn: discard hand, Burn ticks, enemies act on intent,
// statuses decay, then a fresh turn begins.
export function endTurn(combat) {
  if (combat.over) return [];
  const run = combat.run;
  const events = [{ type: 'endTurn' }];
  combat.discard.push(...combat.hand);
  combat.hand = [];

  for (const enemy of combat.enemies) {
    if (enemy.dead) continue;
    enemy.block = 0;
    if (enemy.burn > 0) {
      const tick = enemy.burn + (run.relics.includes('emberJar') ? 1 : 0);
      enemy.hp -= tick;
      events.push({ type: 'burnTick', enemy, amount: tick });
      enemy.burn = Math.max(0, enemy.burn - 1);
      if (enemy.hp <= 0) {
        enemy.hp = 0; enemy.dead = true;
        events.push({ type: 'enemyDown', enemy });
      }
    }
  }
  checkEnd(combat, events);
  if (combat.over) return events;

  for (const enemy of combat.enemies) {
    if (enemy.dead || combat.over) continue;
    const move = enemy.intent;
    events.push({ type: 'enemyAct', enemy, move });
    if (move.kind === 'attack') {
      const hits = move.hits || 1;
      for (let h = 0; h < hits && !combat.over; h++) {
        let amount = move.damage + enemy.strength + (run.ascension >= 2 ? 1 : 0);
        if (enemy.weak > 0) amount = Math.floor(amount * 0.75);
        if (combat.playerVuln > 0) amount = Math.floor(amount * 1.5);
        hurtPlayer(combat, Math.max(0, amount), events);
      }
    } else if (move.kind === 'block') {
      enemy.block += move.amount;
    } else if (move.kind === 'buff') {
      enemy.strength += move.strength;
    } else if (move.kind === 'debuff') {
      if (move.weak) combat.playerWeak += move.weak;
      if (move.vuln) combat.playerVuln += move.vuln;
      events.push({ type: 'playerStatus', text: move.label });
    }
    if (enemy.vuln > 0) enemy.vuln -= 1;
    if (enemy.weak > 0) enemy.weak -= 1;
    rollIntent(run, combat, enemy);
  }
  if (combat.playerWeak > 0) combat.playerWeak -= 1;
  if (combat.playerVuln > 0) combat.playerVuln -= 1;
  checkEnd(combat, events);
  if (!combat.over) beginTurn(combat);
  return events;
}

function checkEnd(combat, events) {
  if (!combat.over && combat.enemies.every((e) => e.dead)) {
    combat.over = true;
    combat.won = true;
    events.push({ type: 'victory' });
  }
}

export function usePotion(combat, potionId, targetUid) {
  const run = combat.run;
  run.stats.potionsUsed += 1;
  const events = [{ type: 'potion', potionId }];
  const target = combat.enemies.find((e) => e.uid === targetUid && !e.dead)
    || combat.enemies.find((e) => !e.dead);
  if (potionId === 'fire' && target) damageEnemy(combat, target, 14, events);
  if (potionId === 'block') combat.playerBlock += 12;
  if (potionId === 'energy') combat.energy += 2;
  if (potionId === 'heal') run.hp = Math.min(run.maxHp, run.hp + 12);
  if (potionId === 'strength') combat.playerStrength += 2;
  checkEnd(combat, events);
  return events;
}

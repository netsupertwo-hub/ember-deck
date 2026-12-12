// Ember Deck entry point: screen flow, input, meta progression.
// Screens: title → map → (combat → reward | rest | shop | event) → map … → end.

import { EVENTS, POTIONS, RELICS } from './config.js';
import { endTurn, needsTarget, playCard, startCombat, usePotion } from './combat.js';
import {
  battleGold, encounterFor, gainRelic, heal, makeCard, newRun,
  rollCardRewards, rollPotion, rollRelic,
} from './run.js';
import {
  burst, floatText, renderCombat, renderDeck, renderEnd, renderEvent,
  renderMap, renderRest, renderReward, renderShop, renderTitle,
} from './render.js';
import { isMuted, setMuted, sfx, startAmbience } from './audio.js';
import { shotFromQuery, shotScene } from './shots.js';

const root = document.getElementById('app');

const meta = loadMeta();
if (!meta.character) meta.character = 'keeper';
let run = null;
let combat = null;
let screen = 'title';
let previousScreen = 'title';
let selectedUid = null;
let message = '';
let reward = null;
let shop = null;
let currentEvent = null;
let eventResult = null;
let deckPickMode = null; // 'upgrade' | 'remove' | null
let busy = false;

function loadMeta() {
  const fallback = { wins: 0, bestFloor: 0, unlockedAscension: 0, ascension: 0, shards: 0 };
  try {
    return { ...fallback, ...JSON.parse(localStorage.getItem('ember-deck-meta') || '{}') };
  } catch { return fallback; }
}

function saveMeta() {
  try { localStorage.setItem('ember-deck-meta', JSON.stringify(meta)); } catch { /* private mode */ }
}

const chrome = {
  get muted() { return isMuted(); },
  onMute() { setMuted(!isMuted()); draw(); },
  onDeck() { if (run) { previousScreen = screen; screen = 'deck'; deckPickMode = null; draw(); } },
  onMap() { if (run && screen !== 'map') { previousScreen = screen; screen = 'mapPeek'; draw(); } },
  onBack() { screen = previousScreen === 'deck' || previousScreen === 'mapPeek' ? 'map' : previousScreen; draw(); },
};

function draw() {
  if (screen === 'title') {
    renderTitle(root, meta, {
      onAscension(level) { meta.ascension = level; saveMeta(); sfx.click(); draw(); },
      onCharacter(id) { meta.character = id; saveMeta(); sfx.card(); draw(); },
      onStart() { startRun(); },
    });
  } else if (screen === 'map' || screen === 'mapPeek') {
    renderMap(root, run, { ...chrome, onNode: enterNode }, screen === 'mapPeek');
  } else if (screen === 'combat') {
    renderCombat(root, run, combat,
      { selectedUid, targetable: !!selectedUid, message },
      { ...chrome, onCard: clickCard, onEnemy: clickEnemy, onEndTurn: clickEndTurn, onPotion: clickPotion });
  } else if (screen === 'reward') {
    renderReward(root, run, reward, {
      ...chrome,
      onPickCard(id) { const c = makeCard(id); if (run.floor >= 6 && run.rng.chance(0.35)) c.upgraded = true; run.deck.push(c); sfx.reward(); toMap(); },
      onSkip() { run.gold += 8; sfx.coin(); toMap(); },
    });
  } else if (screen === 'rest') {
    renderRest(root, run, {
      ...chrome,
      onHeal() { heal(run, Math.round(run.maxHp * 0.3)); sfx.potion(); toMap(); },
      onSmith() { deckPickMode = 'upgrade'; screen = 'deckPick'; draw(); },
    });
  } else if (screen === 'shop') {
    renderShop(root, run, shop, {
      ...chrome,
      onBuyCard(item) {
        if (run.gold < item.price) return;
        run.gold -= item.price; item.sold = true;
        run.deck.push(makeCard(item.id)); sfx.coin(); draw();
      },
      onBuyRelic() {
        if (run.gold < shop.relicPrice) return;
        run.gold -= shop.relicPrice; shop.relicSold = true;
        gainRelic(run, shop.relic); sfx.reward(); draw();
      },
      onBuyPotion() {
        if (run.gold < shop.potionPrice || run.potions.length >= 3) return;
        run.gold -= shop.potionPrice; shop.potionSold = true;
        run.potions.push(shop.potion); sfx.potion(); draw();
      },
      onRemove() {
        if (run.gold < shop.removePrice) return;
        deckPickMode = 'remove'; screen = 'deckPick'; draw();
      },
      onLeave() { toMap(); },
    });
  } else if (screen === 'event') {
    renderEvent(root, run, currentEvent, eventResult, {
      ...chrome,
      onChoice(i) { applyEventChoice(currentEvent.choices[i]); },
      onContinue() { eventResult = null; toMap(); },
    });
  } else if (screen === 'deck' || screen === 'deckPick') {
    const title = deckPickMode === 'upgrade' ? 'Choose a card to upgrade'
      : deckPickMode === 'remove' ? 'Choose a card to remove'
      : `Your Deck (${run.deck.length} cards)`;
    renderDeck(root, run, title, {
      ...chrome,
      onPick(card) {
        if (deckPickMode === 'upgrade') { card.upgraded = true; sfx.reward(); deckPickMode = null; toMap(); }
        else if (deckPickMode === 'remove') {
          run.gold -= shop ? shop.removePrice : 0;
          run.deck = run.deck.filter((c) => c.uid !== card.uid);
          deckPickMode = null;
          if (shop) { screen = 'shop'; draw(); } else toMap();
        }
      },
    }, screen === 'deckPick');
  } else if (screen === 'end') {
    renderEnd(root, run, meta, { onRestart() { screen = 'title'; draw(); } });
  }
}

function startRun() {
  const seed = (Date.now() % 2147483647) || 1;
  run = newRun(seed, meta.ascension, meta.character);
  combat = null;
  message = '';
  startAmbience();
  screen = 'map';
  sfx.reward();
  draw();
}

function toMap() {
  combat = null;
  selectedUid = null;
  message = '';
  if (run.floor >= 12 && run.won) return finishRun(true);
  screen = 'map';
  draw();
}

function enterNode(node) {
  run.floor = node.floor;
  run.nodeId = node.id;
  meta.bestFloor = Math.max(meta.bestFloor, node.floor);
  saveMeta();
  sfx.click();
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    combat = startCombat(run, encounterFor(run, node.type), node.type);
    message = node.type === 'boss' ? 'The Cinder King rises from his throne of coals.'
      : node.type === 'elite' ? 'An elite blocks the way. Relic on victory!'
      : '';
    selectedUid = null;
    screen = 'combat';
  } else if (node.type === 'rest') {
    screen = 'rest';
  } else if (node.type === 'shop') {
    shop = makeShop();
    screen = 'shop';
  } else if (node.type === 'event') {
    currentEvent = run.rng.pick(EVENTS);
    eventResult = null;
    screen = 'event';
  }
  draw();
}

function makeShop() {
  const cards = rollCardRewards(run, 3, 0.05).map((id) => ({
    id, sold: false, price: run.rng.int(42, 78),
  }));
  return {
    cards,
    relic: rollRelic(run), relicPrice: run.rng.int(130, 170), relicSold: false,
    potion: rollPotion(run), potionPrice: run.rng.int(32, 48), potionSold: false,
    removePrice: 75,
  };
}

function applyEventChoice(choice) {
  eventResult = choice.result;
  if (choice.effect === 'gold') run.gold += choice.amount;
  if (choice.effect === 'heal') heal(run, choice.amount);
  if (choice.effect === 'bloodRare') {
    run.hp = Math.max(1, run.hp - choice.amount);
    run.deck.push(makeCard(rollCardRewards(run, 1, 0.9)[0]));
  }
  if (choice.effect === 'gamble') {
    if (run.gold < choice.amount) {
      eventResult = '“No stake, no game.” He pockets the coin.';
    } else if (run.rng.chance(0.5)) {
      run.gold += choice.amount;
      eventResult = `Heads! The black glass coin loves you. +${choice.amount} gold.`;
      sfx.coin();
    } else {
      run.gold -= choice.amount;
      eventResult = `Tails. The ash takes its cut. -${choice.amount} gold.`;
    }
  }
  if (choice.effect === 'upgradeRandom') {
    const plain = run.deck.filter((c) => !c.upgraded);
    if (plain.length) run.rng.pick(plain).upgraded = true;
    else eventResult = 'Every card already gleams. The forge sighs and cools.';
  }
  if (choice.effect === 'maxHp') { run.maxHp += choice.amount; heal(run, choice.amount); }
  if (choice.effect === 'relic') gainRelic(run, rollRelic(run));
  if (choice.effect === 'payGold') {
    if (run.gold >= choice.amount) {
      run.gold -= choice.amount;
      run.deck.push(makeCard(rollCardRewards(run, 1, 0.9)[0]));
    } else {
      eventResult = 'You cannot pay. The toll-keeper waves you past anyway, amused.';
    }
  }
  if (choice.effect === 'removeCard') {
    deckPickMode = 'remove';
    shop = null;
    screen = 'deckPick';
    eventResult = null;
    draw();
    return;
  }
  if (choice.effect === 'fight') {
    eventResult = null;
    combat = startCombat(run, encounterFor(run, 'battle'), 'battle');
    screen = 'combat';
    draw();
    return;
  }
  sfx.reward();
  draw();
}

// ---------- combat interaction ----------
function clickCard(card) {
  if (busy || combat.over) return;
  if (needsTarget(card) && combat.enemies.filter((e) => !e.dead).length > 1) {
    selectedUid = selectedUid === card.uid ? null : card.uid;
    message = selectedUid ? 'Choose a target enemy.' : '';
    sfx.card();
    draw();
    return;
  }
  resolvePlay(card.uid, null);
}

function clickEnemy(enemy) {
  if (busy || !selectedUid) return;
  const uid = selectedUid;
  selectedUid = null;
  resolvePlay(uid, enemy.uid);
}

function resolvePlay(cardUid, targetUid) {
  const events = playCard(combat, cardUid, targetUid);
  if (!events.length) { message = 'Not enough Energy.'; draw(); return; }
  message = '';
  animateEvents(events);
  draw();
  afterCombatAction();
}

function clickEndTurn() {
  if (busy || combat.over) return;
  busy = true;
  selectedUid = null;
  const events = endTurn(combat);
  sfx.turn();
  draw();
  animateEvents(events);
  busy = false;
  afterCombatAction();
}

function clickPotion(index) {
  if (busy || combat.over) return;
  const id = run.potions[index];
  if (!id) return;
  run.potions.splice(index, 1);
  const events = usePotion(combat, id, null);
  sfx.potion();
  message = `${POTIONS[id].name} used.`;
  draw();
  animateEvents(events);
  afterCombatAction();
}

function animateEvents(events) {
  for (const event of events) {
    const enemyEl = event.enemy
      ? document.querySelector(`.enemy[data-uid="${event.enemy.uid}"]`) : null;
    if (event.type === 'damage') {
      const crit = event.amount >= 15;
      floatText(enemyEl, crit ? `-${event.amount}!` : `-${event.amount}`, crit ? 'dmg crit' : 'dmg');
      burst(enemyEl, crit ? '#ff5e3a' : '#f2b134', crit ? 22 : 10);
      sfx.attack();
      if (crit) screenShake();
      if (enemyEl) { enemyEl.classList.add('hit'); setTimeout(() => enemyEl.classList.remove('hit'), 350); }
    }
    if (event.type === 'enemyAct' && event.move.kind === 'attack' && enemyEl) {
      enemyEl.classList.add('lunge');
      setTimeout(() => enemyEl.classList.remove('lunge'), 420);
    }
    if (event.type === 'burnTick') { floatText(enemyEl, `♨ -${event.amount}`, 'burn'); sfx.burn(); }
    if (event.type === 'status') floatText(enemyEl, event.text, 'status');
    if (event.type === 'enemyDown') { burst(enemyEl, event.enemy.color, 26); sfx.enemyDown(); }
    if (event.type === 'playerDamage' && event.amount > 0) {
      floatText(document.querySelector('.player-box'), `-${event.amount}`, 'player-dmg');
      if (event.amount >= 12) screenShake();
      sfx.hurt();
    }
    if (event.type === 'block') sfx.block();
    if (event.type === 'heal') floatText(document.querySelector('.player-box'), `+${event.amount}`, 'heal');
    if (event.type === 'combo') message = '✦ Ember Combo! Playing 3 cards in a turn grants +1 Energy.';
    if (event.type === 'bossPhase') { message = event.text; burst(enemyEl, '#ff5e3a', 30); sfx.burn(); }
    if (event.type === 'secondHeart') message = '♥ The Second Heart beats! You survive at 15 HP.';
  }
}

function screenShake() {
  document.body.classList.remove('screen-shake');
  // Restart the animation even on back-to-back big hits.
  void document.body.offsetWidth;
  document.body.classList.add('screen-shake');
  setTimeout(() => document.body.classList.remove('screen-shake'), 380);
}

function afterCombatAction() {
  if (!combat || !combat.over) return;
  if (!combat.won) { finishRun(false); return; }
  const type = combat.type;
  run.stats.battles += 1;
  if (type === 'elite') run.stats.elites += 1;
  if (type === 'boss') { run.won = true; finishRun(true); return; }
  const gold = battleGold(run, type);
  run.gold += gold;
  run.stats.goldEarned += gold;
  reward = {
    gold,
    cards: rollCardRewards(run, 3, type === 'elite' ? 0.12 : 0),
    potion: run.rng.chance(0.35) && run.potions.length < 3 ? rollPotion(run) : null,
    relic: type === 'elite' ? rollRelic(run) : null,
  };
  if (reward.potion) run.potions.push(reward.potion);
  if (reward.relic) gainRelic(run, reward.relic);
  sfx.victory();
  setTimeout(() => { screen = 'reward'; combat = null; draw(); }, 650);
}

function finishRun(won) {
  run.over = true;
  run.won = won;
  meta.shards += run.floor;
  if (won) {
    meta.wins += 1;
    meta.unlockedAscension = Math.min(3, Math.max(meta.unlockedAscension, run.ascension + 1));
  }
  saveMeta();
  if (won) sfx.victory(); else sfx.defeat();
  setTimeout(() => { screen = 'end'; draw(); }, won ? 400 : 700);
}

// ---------- keyboard ----------
document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (screen === 'combat' && combat && !combat.over) {
    if (key >= '1' && key <= '9') {
      const card = combat.hand[Number(key) - 1];
      if (card) clickCard(card);
    } else if (key === 'e' || key === ' ') {
      event.preventDefault();
      clickEndTurn();
    }
  }
  if (key === 'd' && run) chrome.onDeck();
  if (key === 'm' && run) chrome.onMap();
  if (key === 'escape' && (screen === 'deck' || screen === 'mapPeek')) chrome.onBack();
});

// ---------- boot (or a deterministic screenshot scene) ----------
const shot = shotFromQuery();
if (shot) {
  const scene = shotScene(shot.name, shot.seed);
  run = scene.run;
  combat = scene.combat || null;
  reward = scene.reward || null;
  message = scene.message || '';
  screen = scene.screen;
  draw();
} else {
  draw();
}

// Rendering: DOM cards and CSS-drawn enemies, so every number stays legible
// at screenshot size. Screens: title, map, combat, reward, rest, shop, event,
// deck overlay, victory, defeat. main.js owns state and passes callbacks in.

import { ASCENSIONS, POTIONS, RELICS } from './config.js';
import { intentText } from './combat.js';
import { cardDef, nodeById, reachableNodes } from './run.js';

const $ = (sel, root = document) => root.querySelector(sel);

export function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

const NODE_ICON = { battle: '⚔', elite: '♞', rest: '⌂', shop: '◎', event: '?', boss: '♛' };
const NODE_LABEL = { battle: 'Battle', elite: 'Elite', rest: 'Rest', shop: 'Shop', event: 'Event', boss: 'BOSS' };

// ---------- shared chrome ----------
export function topBar(run, actions) {
  const bar = el('div', 'topbar');
  const left = el('div', 'top-left');
  left.append(
    chip('♥', `${run.hp}/${run.maxHp}`, 'hp-chip'),
    chip('◎', `${run.gold} gold`, 'gold-chip'),
    chip('♜', `Floor ${Math.max(1, run.floor)}/12`, 'floor-chip'),
    chip('▦', `Deck ${run.deck.length}`, 'deck-chip'),
  );
  const relics = el('div', 'relic-row');
  for (const id of run.relics) {
    const r = el('span', 'relic', RELICS[id].icon);
    r.title = `${RELICS[id].name} — ${RELICS[id].text}`;
    relics.append(r);
  }
  if (!run.relics.length) relics.append(el('span', 'relic-empty', 'no relics yet'));
  const right = el('div', 'top-right');
  const deckBtn = button('View Deck (D)', () => actions.onDeck());
  const mapBtn = button('Map (M)', () => actions.onMap());
  const muteBtn = button(actions.muted ? 'Sound: Off' : 'Sound: On', () => actions.onMute());
  right.append(deckBtn, mapBtn, muteBtn);
  bar.append(left, relics, right);
  return bar;
}

function chip(icon, text, cls) {
  const c = el('span', `chip ${cls}`);
  c.append(el('b', '', icon), document.createTextNode(` ${text}`));
  return c;
}

export function button(label, onClick, cls = 'btn') {
  const b = el('button', cls, label);
  b.addEventListener('click', onClick);
  return b;
}

// ---------- cards ----------
export function cardElement(card, opts = {}) {
  const def = cardDef(card);
  const node = el('div', `card kind-${def.kind} rarity-${def.rarity}${opts.playable === false ? ' unplayable' : ''}${opts.selected ? ' selected' : ''}`);
  node.dataset.uid = card.uid;
  const head = el('div', 'card-head');
  head.append(el('span', 'card-cost', String(def.cost)), el('span', 'card-name', def.name));
  const art = el('div', 'card-art', def.icon);
  const kind = el('div', 'card-kind', def.kind.toUpperCase());
  const text = el('div', 'card-text', def.text);
  node.append(head, art, kind, text);
  if (opts.price !== undefined) node.append(el('div', 'card-price', `◎ ${opts.price}`));
  if (opts.onClick) node.addEventListener('click', () => opts.onClick(card));
  return node;
}

// ---------- title ----------
export function renderTitle(root, meta, actions) {
  root.innerHTML = '';
  const screen = el('div', 'screen title-screen');
  screen.append(el('div', 'title-lantern', '✦'));
  screen.append(el('h1', 'game-title', 'EMBER DECK'));
  screen.append(el('p', 'title-sub', 'A roguelike deckbuilder. Climb the ash tower, build your deck, face the Cinder King.'));
  const how = el('div', 'how-to');
  how.innerHTML = '<b>How to play:</b> pick a room on the map → play cards with ⚡ Energy → '
    + 'read enemy intents (⚔ = incoming damage) → win cards, relics and potions → '
    + 'rest, shop, and climb 12 floors to the boss. Keys 1–9 play cards, E ends turn.';
  screen.append(how);
  const ascRow = el('div', 'asc-row');
  ascRow.append(el('span', 'asc-label', 'Ascension:'));
  for (const asc of ASCENSIONS) {
    const unlocked = asc.level <= meta.unlockedAscension;
    const b = button(unlocked ? `${asc.level} · ${asc.name}` : `🔒 ${asc.level}`,
      () => unlocked && actions.onAscension(asc.level),
      `btn asc-btn${meta.ascension === asc.level ? ' chosen' : ''}${unlocked ? '' : ' locked'}`);
    b.title = unlocked ? asc.text : 'Win a run to unlock higher ascensions.';
    ascRow.append(b);
  }
  screen.append(ascRow);
  screen.append(el('p', 'asc-text', ASCENSIONS[meta.ascension].text
    + (meta.wins ? ` · Wins: ${meta.wins} · Best floor: ${meta.bestFloor}` : '')));
  screen.append(button('▶  Start the Climb', actions.onStart, 'btn big-btn'));
  screen.append(el('p', 'title-foot', 'Every run is seeded and different. Death is permanent; ember shards (meta progress) are not.'));
  root.append(screen);
}

// ---------- map ----------
export function renderMap(root, run, actions, peekOnly = false) {
  root.innerHTML = '';
  const screen = el('div', 'screen map-screen');
  screen.append(topBar(run, actions));
  screen.append(el('h2', 'screen-title', peekOnly ? 'The Ash Tower' : `Floor ${run.floor + 1} — choose your room`));
  const reachable = new Set(reachableNodes(run).map((n) => n.id));
  const map = el('div', 'map');
  const rows = [...run.map].reverse();
  for (const row of rows) {
    const rowEl = el('div', 'map-row');
    rowEl.append(el('span', 'map-floor', `F${row[0].floor}`));
    for (const node of row) {
      const isHere = run.nodeId === node.id;
      const canGo = !peekOnly && reachable.has(node.id);
      const done = node.floor <= run.floor && !isHere;
      const btn = el('button',
        `map-node type-${node.type}${canGo ? ' reachable' : ''}${isHere ? ' here' : ''}${done ? ' done' : ''}`);
      btn.append(el('span', 'node-icon', NODE_ICON[node.type]), el('span', 'node-label', NODE_LABEL[node.type]));
      btn.title = `${NODE_LABEL[node.type]} — floor ${node.floor}`;
      if (canGo) btn.addEventListener('click', () => actions.onNode(node));
      rowEl.append(btn);
    }
    map.append(rowEl);
  }
  screen.append(map);
  const legend = el('p', 'map-legend', '⚔ Battle · ♞ Elite (relic) · ⌂ Rest (heal / upgrade) · ◎ Shop · ? Event · ♛ Boss on floor 12. Glowing rooms are reachable.');
  screen.append(legend);
  if (peekOnly) screen.append(button('Back', actions.onBack, 'btn big-btn'));
  root.append(screen);
}

// ---------- combat ----------
export function renderCombat(root, run, combat, ui, actions) {
  root.innerHTML = '';
  const screen = el('div', 'screen combat-screen');
  screen.append(topBar(run, actions));

  const arena = el('div', 'arena');
  const player = el('div', 'player-box');
  const lantern = el('div', 'player-sprite');
  lantern.innerHTML = '<svg viewBox="0 0 100 120" class="lantern-svg"><path d="M50 4 L50 18 M34 18 L66 18 L74 34 L74 92 L62 106 L38 106 L26 92 L26 34 Z" fill="none" stroke="#a97b4f" stroke-width="5"/><path d="M50 38 C62 54 64 68 50 84 C36 68 38 54 50 38Z" fill="#ffb35c"/><path d="M50 56 C57 65 57 74 50 82 C43 74 43 65 50 56Z" fill="#ffe9a8"/></svg>';
  player.append(lantern);
  player.append(el('div', 'player-name', 'Lantern Keeper'));
  const pStats = el('div', 'player-stats');
  pStats.append(chip('♥', `${run.hp}/${run.maxHp}`, 'hp-chip'));
  if (combat.playerBlock > 0) pStats.append(chip('⬢', `${combat.playerBlock} Block`, 'block-chip'));
  if (combat.playerStrength > 0) pStats.append(chip('▲', `${combat.playerStrength} Str`, 'str-chip'));
  if (combat.playerWeak > 0) pStats.append(chip('☁', `Weak ${combat.playerWeak}`, 'debuff-chip'));
  if (combat.playerVuln > 0) pStats.append(chip('◎', `Vuln ${combat.playerVuln}`, 'debuff-chip'));
  player.append(pStats);
  const potions = el('div', 'potion-row');
  run.potions.forEach((id, i) => {
    const p = button(`${POTIONS[id].icon} ${POTIONS[id].name}`, () => actions.onPotion(i), 'btn potion-btn');
    p.title = POTIONS[id].text;
    potions.append(p);
  });
  if (!run.potions.length) potions.append(el('span', 'potion-empty', 'no potions'));
  player.append(potions);
  arena.append(player);

  const enemies = el('div', 'enemies');
  for (const enemy of combat.enemies) {
    enemies.append(enemyElement(enemy, run, ui, actions));
  }
  arena.append(enemies);
  screen.append(arena);

  const mid = el('div', 'combat-mid');
  mid.append(chip('⚡', `${combat.energy}/${combat.maxEnergy} Energy`, 'energy-chip'));
  mid.append(el('span', 'turn-label', `Turn ${combat.turn} · ${combat.type === 'boss' ? 'BOSS' : combat.type === 'elite' ? 'ELITE' : `Floor ${run.floor}`}`));
  mid.append(chip('▦', `Draw ${combat.drawPile.length}`, 'pile-chip'));
  mid.append(chip('♻', `Discard ${combat.discard.length}`, 'pile-chip'));
  if (combat.exhaustPile.length) mid.append(chip('✕', `Exhaust ${combat.exhaustPile.length}`, 'pile-chip'));
  const endBtn = button('End Turn (E) ▶', actions.onEndTurn, 'btn end-turn');
  mid.append(endBtn);
  screen.append(mid);

  if (ui.message) screen.append(el('div', 'combat-message', ui.message));

  const hand = el('div', 'hand');
  combat.hand.forEach((card, i) => {
    const def = cardDef(card);
    const playable = def.cost <= combat.energy && !combat.over;
    const node = cardElement(card, {
      playable,
      selected: ui.selectedUid === card.uid,
      onClick: () => actions.onCard(card),
    });
    node.append(el('span', 'card-key', String(i + 1)));
    const tilt = (i - (combat.hand.length - 1) / 2) * 2.2;
    node.style.transform = `rotate(${tilt}deg) translateY(${Math.abs(tilt) * 2}px)`;
    hand.append(node);
  });
  if (!combat.hand.length) hand.append(el('div', 'hand-empty', 'Hand empty — end your turn.'));
  screen.append(hand);
  root.append(screen);
}

function enemyElement(enemy, run, ui, actions) {
  const box = el('div', `enemy shape-${enemy.shape}${enemy.dead ? ' dead' : ''}${ui.targetable ? ' targetable' : ''}`);
  box.dataset.uid = enemy.uid;
  if (!enemy.dead) {
    const intent = el('div', `intent intent-${enemy.intent.kind}`, intentText(enemy, run.ascension));
    intent.title = enemy.intent.label;
    box.append(intent);
  }
  const sprite = el('div', 'enemy-sprite');
  sprite.style.setProperty('--enemy-color', enemy.color);
  sprite.innerHTML = enemySvg(enemy.shape);
  box.append(sprite);
  box.append(el('div', 'enemy-name', enemy.name));
  const hpWrap = el('div', 'hp-bar');
  const hpFill = el('div', 'hp-fill');
  hpFill.style.width = `${Math.max(0, (enemy.hp / enemy.maxHp) * 100)}%`;
  hpWrap.append(hpFill, el('span', 'hp-text', `${enemy.hp}/${enemy.maxHp}`));
  box.append(hpWrap);
  const statuses = el('div', 'enemy-status');
  if (enemy.block > 0) statuses.append(chip('⬢', String(enemy.block), 'block-chip'));
  if (enemy.burn > 0) statuses.append(chip('♨', `Burn ${enemy.burn}`, 'burn-chip'));
  if (enemy.vuln > 0) statuses.append(chip('◎', `Vuln ${enemy.vuln}`, 'debuff-chip'));
  if (enemy.weak > 0) statuses.append(chip('☁', `Weak ${enemy.weak}`, 'debuff-chip'));
  if (enemy.strength > 0) statuses.append(chip('▲', `${enemy.strength} Str`, 'str-chip'));
  box.append(statuses);
  if (!enemy.dead) box.addEventListener('click', () => actions.onEnemy(enemy));
  return box;
}

// Original CSS/SVG creatures: simple silhouettes, one per enemy shape.
export function enemySvg(shape) {
  const eyes = '<circle cx="42" cy="46" r="4" fill="#ffe9a8"/><circle cx="58" cy="46" r="4" fill="#ffe9a8"/>';
  const bodies = {
    imp: '<path d="M30 14 L42 30 L58 30 L70 14 L66 38 L84 52 L68 58 L74 90 L58 90 L54 68 L46 68 L42 90 L26 90 L32 58 L16 52 L34 38 Z"/>',
    bat: '<path d="M50 30 L92 14 L84 48 L64 42 L60 78 L50 64 L40 78 L36 42 L16 48 L8 14 Z"/>',
    golem: '<path d="M28 88 L24 40 L40 16 L66 16 L80 42 L76 88 L58 88 L56 62 L44 62 L42 88 Z"/>',
    witch: '<path d="M50 6 L74 44 L26 44 Z M34 88 L40 48 L60 48 L68 88 Z"/>',
    knight: '<path d="M32 88 L32 34 L50 14 L68 34 L68 88 L56 88 L56 58 L44 58 L44 88 Z M50 20 L50 44"/>',
    hound: '<path d="M14 66 L34 38 L58 30 L86 44 L78 58 L60 54 L58 88 L46 88 L42 62 L26 88 L16 88 Z"/>',
    ogre: '<path d="M28 20 L38 34 L62 34 L72 20 L74 42 L92 66 L80 74 L78 92 L60 92 L56 70 L44 70 L40 92 L22 92 L20 74 L8 66 L26 42 Z"/><circle cx="50" cy="58" r="11" fill="#ffb35c"/>',
    revenant: '<path d="M50 10 L72 34 L78 90 L62 74 L50 90 L38 74 L22 90 L28 34 Z"/>',
    king: '<path d="M24 36 L30 8 L44 26 L52 4 L60 26 L74 10 L78 36 L72 44 L76 92 L60 92 L56 68 L46 68 L42 92 L26 92 L30 44 Z"/><circle cx="51" cy="58" r="9" fill="#ff8c2e"/>',
  };
  return `<svg viewBox="0 0 100 100" class="enemy-svg"><g fill="var(--enemy-color)">${bodies[shape] || bodies.imp}</g>${eyes}</svg>`;
}

// ---------- reward / rest / shop / event ----------
export function renderReward(root, run, reward, actions) {
  root.innerHTML = '';
  const screen = el('div', 'screen reward-screen');
  screen.append(topBar(run, actions));
  screen.append(el('h2', 'screen-title', 'Victory!'));
  const loot = el('div', 'loot-line');
  loot.append(chip('◎', `+${reward.gold} gold`, 'gold-chip'));
  if (reward.potion) loot.append(chip(POTIONS[reward.potion].icon, POTIONS[reward.potion].name, 'potion-chip'));
  if (reward.relic) loot.append(chip(RELICS[reward.relic].icon, `${RELICS[reward.relic].name} — ${RELICS[reward.relic].text}`, 'relic-chip'));
  screen.append(loot);
  screen.append(el('p', 'screen-sub', 'Choose a card for your deck, or skip:'));
  const choices = el('div', 'choice-row');
  for (const id of reward.cards) {
    choices.append(cardElement({ uid: `reward-${id}`, id, upgraded: false },
      { onClick: () => actions.onPickCard(id) }));
  }
  screen.append(choices);
  screen.append(button('Skip card', actions.onSkip, 'btn big-btn'));
  root.append(screen);
}

export function renderRest(root, run, actions) {
  root.innerHTML = '';
  const screen = el('div', 'screen rest-screen');
  screen.append(topBar(run, actions));
  screen.append(el('h2', 'screen-title', '⌂ Rest Site'));
  screen.append(el('p', 'screen-sub', `The lantern burns low. HP ${run.hp}/${run.maxHp}. Choose one:`));
  const row = el('div', 'choice-row');
  const healAmt = Math.round(run.maxHp * 0.3);
  row.append(bigChoice('✚', 'Rest', `Heal ${healAmt} HP (30% of max).`, actions.onHeal));
  row.append(bigChoice('▲', 'Smith', 'Upgrade a card in your deck (+).', actions.onSmith));
  screen.append(row);
  root.append(screen);
}

function bigChoice(icon, title, text, onClick) {
  const node = el('button', 'big-choice');
  node.append(el('span', 'big-choice-icon', icon), el('span', 'big-choice-title', title), el('span', 'big-choice-text', text));
  node.addEventListener('click', onClick);
  return node;
}

export function renderShop(root, run, shop, actions) {
  root.innerHTML = '';
  const screen = el('div', 'screen shop-screen');
  screen.append(topBar(run, actions));
  screen.append(el('h2', 'screen-title', '◎ Ember Merchant'));
  screen.append(el('p', 'screen-sub', `"Fine cards, warm relics. You have ${run.gold} gold."`));
  const row = el('div', 'choice-row');
  for (const item of shop.cards) {
    if (item.sold) { row.append(el('div', 'sold-slot', 'SOLD')); continue; }
    row.append(cardElement({ uid: `shop-${item.id}`, id: item.id, upgraded: false },
      { price: item.price, playable: run.gold >= item.price, onClick: () => actions.onBuyCard(item) }));
  }
  screen.append(row);
  const extras = el('div', 'shop-extras');
  if (shop.relic && !shop.relicSold) {
    extras.append(button(`${RELICS[shop.relic].icon} ${RELICS[shop.relic].name} — ◎ ${shop.relicPrice} (${RELICS[shop.relic].text})`,
      actions.onBuyRelic, 'btn shop-btn'));
  }
  if (shop.potion && !shop.potionSold) {
    extras.append(button(`${POTIONS[shop.potion].icon} ${POTIONS[shop.potion].name} — ◎ ${shop.potionPrice}`,
      actions.onBuyPotion, 'btn shop-btn'));
  }
  extras.append(button(`✕ Remove a card — ◎ ${shop.removePrice}`, actions.onRemove, 'btn shop-btn'));
  screen.append(extras);
  screen.append(button('Leave shop ▶', actions.onLeave, 'btn big-btn'));
  root.append(screen);
}

export function renderEvent(root, run, event, result, actions) {
  root.innerHTML = '';
  const screen = el('div', 'screen event-screen');
  screen.append(topBar(run, actions));
  screen.append(el('h2', 'screen-title', `? ${event.title}`));
  screen.append(el('p', 'event-body', event.body));
  if (result) {
    screen.append(el('p', 'event-result', result));
    screen.append(button('Continue ▶', actions.onContinue, 'btn big-btn'));
  } else {
    const row = el('div', 'choice-row column');
    event.choices.forEach((choice, i) => {
      row.append(button(choice.label, () => actions.onChoice(i), 'btn event-btn'));
    });
    screen.append(row);
  }
  root.append(screen);
}

// ---------- deck overlay / pick a card ----------
export function renderDeck(root, run, title, actions, pickable = false) {
  root.innerHTML = '';
  const screen = el('div', 'screen deck-screen');
  screen.append(topBar(run, actions));
  screen.append(el('h2', 'screen-title', title));
  const grid = el('div', 'deck-grid');
  const sorted = [...run.deck].sort((a, b) => cardDef(a).name.localeCompare(cardDef(b).name));
  for (const card of sorted) {
    grid.append(cardElement(card, pickable ? { onClick: () => actions.onPick(card) } : {}));
  }
  screen.append(grid);
  if (!pickable) screen.append(button('Back', actions.onBack, 'btn big-btn'));
  root.append(screen);
}

// ---------- end screens ----------
export function renderEnd(root, run, meta, actions) {
  root.innerHTML = '';
  const screen = el('div', `screen end-screen ${run.won ? 'won' : 'lost'}`);
  screen.append(el('div', 'end-icon', run.won ? '♛' : '✕'));
  screen.append(el('h1', 'game-title', run.won ? 'THE KING FALLS' : 'THE LANTERN GOES OUT'));
  screen.append(el('p', 'title-sub', run.won
    ? 'You climbed all 12 floors and shattered the Cinder King. The tower cools. Dawn, at last.'
    : `You fell on floor ${run.floor} of 12. The ash keeps what it catches — but your ember shards remain.`));
  const stats = el('div', 'end-stats');
  const rows = [
    ['Floors climbed', run.floor], ['Battles won', run.stats.battles],
    ['Elites slain', run.stats.elites], ['Cards played', run.stats.cardsPlayed],
    ['Damage dealt', run.stats.damageDealt], ['Deck size', run.deck.length],
    ['Relics held', run.relics.length], ['Ascension', run.ascension],
    ['Total wins', meta.wins], ['Best floor', meta.bestFloor],
  ];
  for (const [label, value] of rows) {
    const r = el('div', 'stat-row');
    r.append(el('span', '', label), el('b', '', String(value)));
    stats.append(r);
  }
  screen.append(stats);
  screen.append(button('↻  Climb Again', actions.onRestart, 'btn big-btn'));
  root.append(screen);
}

// Floating damage numbers and ember particles over a target element.
export function floatText(anchor, text, cls) {
  if (!anchor) return;
  const rect = anchor.getBoundingClientRect();
  const node = el('div', `float-text ${cls}`, text);
  node.style.left = `${rect.left + rect.width / 2 + (Math.random() * 40 - 20)}px`;
  node.style.top = `${rect.top + 10}px`;
  document.body.append(node);
  setTimeout(() => node.remove(), 1100);
}

export function burst(anchor, color = '#f2b134', count = 14) {
  if (!anchor) return;
  const rect = anchor.getBoundingClientRect();
  for (let i = 0; i < count; i++) {
    const p = el('div', 'particle');
    p.style.background = color;
    p.style.left = `${rect.left + rect.width / 2}px`;
    p.style.top = `${rect.top + rect.height / 2}px`;
    p.style.setProperty('--dx', `${Math.random() * 160 - 80}px`);
    p.style.setProperty('--dy', `${Math.random() * -120 - 10}px`);
    document.body.append(p);
    setTimeout(() => p.remove(), 900);
  }
}

export { $ };

// Rendering: DOM cards and CSS-drawn enemies, so every number stays legible
// at screenshot size. Screens: title, map, combat, reward, rest, shop, event,
// deck overlay, victory, defeat. main.js owns state and passes callbacks in.

import { ASCENSIONS, CHARACTERS, POTIONS, RELICS } from './config.js';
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
  const node = el('div', `card kind-${def.kind} rarity-${def.rarity}${card.upgraded ? ' upgraded' : ''}${opts.playable === false ? ' unplayable' : ''}${opts.selected ? ' selected' : ''}`);
  node.dataset.uid = card.uid;
  const head = el('div', 'card-head');
  head.append(el('span', 'card-cost', String(def.cost)), el('span', 'card-name', def.name));
  if (card.upgraded) head.append(el('span', 'card-star', '★'));
  const art = el('div', 'card-art');
  art.append(el('span', 'card-art-scene'), el('span', 'card-art-icon', def.icon));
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
  const charRow = el('div', 'char-row');
  for (const [id, character] of Object.entries(CHARACTERS)) {
    const chosen = (meta.character || 'keeper') === id;
    const card = button('', () => actions.onCharacter && actions.onCharacter(id),
      `char-card${chosen ? ' chosen' : ''}`);
    card.append(
      el('span', 'char-icon', character.icon),
      el('span', 'char-name', character.name),
      el('span', 'char-text', character.text),
    );
    charRow.append(card);
  }
  screen.append(charRow);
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
  arena.append(el('div', 'arena-arch arch-left'), el('div', 'arena-arch arch-right'),
    el('div', 'arena-embers'));
  const player = el('div', 'player-box');
  const lantern = el('div', `player-sprite char-${run.characterId || 'keeper'}`);
  lantern.innerHTML = playerSvg(run.characterId);
  player.append(lantern);
  player.append(el('div', 'player-shadow'));
  player.append(el('div', 'player-name', run.characterName || 'Lantern Keeper'));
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
  const combo = el('span', `combo-pips${combat.comboDone ? ' done' : ''}`,
    `Combo ${'●'.repeat(Math.min(3, combat.cardsThisTurn))}${'○'.repeat(Math.max(0, 3 - combat.cardsThisTurn))}`);
  combo.title = 'Play 3 cards in one turn for +1 Energy (Ember Combo).';
  mid.append(combo);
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
    node.style.animationDelay = `${i * 55}ms`;
    node.classList.add('deal-in');
    hand.append(node);
  });
  if (!combat.hand.length) hand.append(el('div', 'hand-empty', 'Hand empty — end your turn.'));
  screen.append(hand);
  root.append(screen);
}

// The two climbers: a hooded keeper with his lantern on a staff, and the
// ash witch with her crescent hat and a fistful of living embers.
export function playerSvg(characterId) {
  if (characterId === 'witch') {
    return '<svg viewBox="0 0 120 150" class="lantern-svg">'
      + '<path d="M60 6 L96 52 L24 52 Z" fill="#4c2a6b"/>'
      + '<path d="M14 56 Q60 40 106 56 Q60 68 14 56Z" fill="#6b3d8f"/>'
      + '<circle cx="60" cy="66" r="15" fill="#2b1d33"/>'
      + '<circle cx="54" cy="64" r="2.6" fill="#ffb3d9"/><circle cx="66" cy="64" r="2.6" fill="#ffb3d9"/>'
      + '<path d="M38 142 L46 82 Q60 72 74 82 L84 142 Q60 132 38 142Z" fill="#3a2350"/>'
      + '<path d="M46 96 Q60 104 74 96 L78 128 Q60 120 42 128Z" fill="#57306e" opacity=".8"/>'
      + '<path d="M74 92 Q94 84 98 66" fill="none" stroke="#2b1d33" stroke-width="7" stroke-linecap="round"/>'
      + '<circle cx="99" cy="60" r="10" fill="#ff8c2e"/><circle cx="99" cy="60" r="5" fill="#ffe9a8"/>'
      + '<circle cx="88" cy="44" r="3" fill="#ffb35c"/><circle cx="108" cy="48" r="2.4" fill="#ff8c2e"/>'
      + '</svg>';
  }
  return '<svg viewBox="0 0 120 150" class="lantern-svg">'
    + '<path d="M92 18 L92 142" stroke="#a97b4f" stroke-width="5" stroke-linecap="round"/>'
    + '<path d="M60 8 Q88 26 82 58 L38 58 Q32 26 60 8Z" fill="#8a5a34"/>'
    + '<path d="M60 18 Q78 32 74 56 L46 56 Q42 32 60 18Z" fill="#6b4429"/>'
    + '<circle cx="60" cy="50" r="15" fill="#e8b98a"/>'
    + '<circle cx="54" cy="48" r="2.6" fill="#38251a"/><circle cx="66" cy="48" r="2.6" fill="#38251a"/>'
    + '<path d="M52 58 Q60 63 68 58" stroke="#8a5a34" stroke-width="3" fill="none" stroke-linecap="round"/>'
    + '<path d="M30 144 L40 74 Q60 62 80 74 L90 144 Q60 132 30 144Z" fill="#9c683c"/>'
    + '<path d="M44 92 Q60 100 76 92 L80 128 Q60 120 40 128Z" fill="#c98d54" opacity=".9"/>'
    + '<path d="M40 74 Q60 86 80 74 L82 88 Q60 98 38 88Z" fill="#7e2434"/>'
    + '<path d="M78 88 Q88 84 92 76" fill="none" stroke="#4a2f1c" stroke-width="7" stroke-linecap="round"/>'
    + '<path d="M80 24 L104 24 L110 38 L110 72 L100 84 L84 84 L74 72 L74 38 Z" fill="rgba(255,179,92,.18)" stroke="#a97b4f" stroke-width="4"/>'
    + '<path d="M92 40 C101 52 102 63 92 75 C82 63 83 52 92 40Z" fill="#ffb35c"/>'
    + '<path d="M92 54 C97 61 97 68 92 74 C87 68 87 61 92 54Z" fill="#ffe9a8"/>'
    + '</svg>';
}

function enemyElement(enemy, run, ui, actions) {
  const box = el('div', `enemy shape-${enemy.shape}${enemy.elite ? ' is-elite' : ''}${enemy.boss ? ' is-boss' : ''}${enemy.dead ? ' dead' : ''}${ui.targetable ? ' targetable' : ''}`);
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
  box.append(el('div', 'enemy-shadow'));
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

// Original SVG creatures: shaded silhouettes with a lit belly/core, horns,
// claws and glowing eyes — one characterful shape per enemy.
export function enemySvg(shape) {
  const eyes = '<circle cx="42" cy="46" r="4.4" fill="#ffe9a8"/><circle cx="58" cy="46" r="4.4" fill="#ffe9a8"/>'
    + '<circle cx="42" cy="46" r="1.8" fill="#241a22"/><circle cx="58" cy="46" r="1.8" fill="#241a22"/>';
  const shade = '<ellipse cx="50" cy="72" rx="17" ry="13" fill="rgba(255,255,255,.20)"/>';
  const bodies = {
    imp: '<path d="M28 8 L42 28 L58 28 L72 8 L67 36 L88 50 L69 57 L76 92 L59 92 L54 68 L46 68 L41 92 L24 92 L31 57 L12 50 L33 36 Z"/>'
      + '<path d="M36 60 Q50 68 64 60 L60 76 Q50 82 40 76Z" fill="rgba(0,0,0,.22)"/>',
    bat: '<path d="M50 28 L96 8 L88 50 L65 42 L61 80 L50 64 L39 80 L35 42 L12 50 L4 8 Z"/>'
      + '<path d="M42 30 L46 18 L50 28 L54 18 L58 30Z" fill="rgba(0,0,0,.25)"/>',
    golem: '<path d="M26 90 L21 38 L39 12 L67 12 L82 40 L78 90 L59 90 L56 62 L44 62 L41 90 Z"/>'
      + '<path d="M30 44 L70 44 M36 62 L64 62" stroke="rgba(0,0,0,.30)" stroke-width="4"/>'
      + '<circle cx="50" cy="54" r="7" fill="#ffb35c"/>',
    witch: '<path d="M50 2 L78 44 L22 44 Z M32 90 L39 48 L61 48 L70 90 Z"/>'
      + '<path d="M18 48 Q50 36 82 48 Q50 58 18 48Z" fill="rgba(0,0,0,.28)"/>'
      + '<circle cx="76" cy="66" r="7" fill="#ff8c2e"/>',
    knight: '<path d="M30 90 L30 32 L50 10 L70 32 L70 90 L57 90 L57 58 L43 58 L43 90 Z"/>'
      + '<path d="M50 16 L50 46 M36 46 L64 46" stroke="rgba(0,0,0,.35)" stroke-width="4"/>'
      + '<path d="M74 40 L90 84 L78 88 L66 52Z" fill="rgba(255,255,255,.35)"/>',
    hound: '<path d="M10 68 L32 36 L58 28 L90 42 L80 58 L60 53 L59 90 L46 90 L41 62 L25 90 L13 90 Z"/>'
      + '<path d="M74 46 L86 50 L76 56Z" fill="#ffe9a8"/>',
    duelist: '<path d="M38 90 L42 44 Q50 34 58 44 L64 90 L54 90 L50 64 L46 90Z"/>'
      + '<path d="M58 50 L94 22 L97 28 L64 62Z" fill="#ffe9a8"/>'
      + '<path d="M34 30 Q50 16 66 30 L62 40 Q50 32 38 40Z" fill="rgba(0,0,0,.30)"/>',
    ogre: '<path d="M26 14 L38 32 L62 32 L74 14 L75 40 L95 66 L81 75 L79 94 L60 94 L56 70 L44 70 L40 94 L21 94 L19 75 L5 66 L25 40 Z"/>'
      + '<circle cx="50" cy="58" r="12" fill="#ffb35c"/><circle cx="50" cy="58" r="6" fill="#ffe9a8"/>'
      + '<path d="M38 40 Q50 47 62 40" stroke="rgba(0,0,0,.35)" stroke-width="4" fill="none"/>',
    revenant: '<path d="M50 6 L74 32 L80 92 L63 74 L50 92 L37 74 L20 92 L26 32 Z"/>'
      + '<path d="M34 52 Q50 62 66 52" stroke="rgba(0,0,0,.30)" stroke-width="4" fill="none"/>',
    warden: '<path d="M28 92 L28 30 L50 12 L72 30 L72 92 L58 92 L58 60 L42 60 L42 92Z"/>'
      + '<path d="M18 34 L34 30 L34 78 Q26 86 18 78Z" fill="rgba(255,233,168,.55)"/>'
      + '<circle cx="50" cy="48" r="8" fill="#ffe9a8"/>',
    king: '<path d="M22 38 L28 4 L43 24 L51 0 L59 24 L75 6 L79 38 L72 46 L77 94 L60 94 L56 68 L45 68 L41 94 L24 94 L29 46 Z"/>'
      + '<circle cx="51" cy="59" r="10" fill="#ff8c2e"/><circle cx="51" cy="59" r="5" fill="#ffe9a8"/>'
      + '<path d="M30 46 L72 46" stroke="rgba(0,0,0,.35)" stroke-width="4"/>',
  };
  return `<svg viewBox="0 0 100 100" class="enemy-svg"><defs>`
    + `<linearGradient id="shade-${shape}" x1="0" y1="0" x2="0" y2="1">`
    + `<stop offset="0" stop-color="#ffffff" stop-opacity=".38"/>`
    + `<stop offset=".45" stop-color="#ffffff" stop-opacity="0"/>`
    + `<stop offset="1" stop-color="#000000" stop-opacity=".34"/></linearGradient></defs>`
    + `<g fill="var(--enemy-color)">${bodies[shape] || bodies.imp}</g>`
    + `<g fill="url(#shade-${shape})">${bodies[shape] || bodies.imp}</g>${shade}${eyes}</svg>`;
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
    ['Climber', run.characterName || 'Lantern Keeper'],
    ['Floors climbed', run.floor], ['Battles won', run.stats.battles],
    ['Elites slain', run.stats.elites], ['Cards played', run.stats.cardsPlayed],
    ['Ember Combos', run.stats.combos || 0], ['Biggest hit', run.stats.biggestHit || 0],
    ['Damage dealt', run.stats.damageDealt], ['Damage taken', run.stats.damageTaken || 0],
    ['Gold earned', run.stats.goldEarned], ['Potions used', run.stats.potionsUsed || 0],
    ['Deck size', run.deck.length],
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

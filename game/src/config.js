// Ember Deck content tables: every card, enemy, relic and potion in the game.
// A card is data, not code: combat.js reads these fields and applies them.
//   cost     energy to play          kind    attack | skill | power
//   damage   base damage (attacks)   hits    number of strikes
//   block    block gained            draw    cards drawn
//   energy   energy gained           heal    HP restored
//   burn     Burn stacks on target   vuln    Vulnerable turns on target
//   weak     Weak turns on target    strength  Strength gained (permanent)
//   all      hits every enemy        exhaust removed for the rest of combat
//   selfDamage  HP paid to play      rarity  starter | common | uncommon | rare
//   burnDouble  double target Burn   blockDamage  damage equal to your Block
//   comboHits   hits = cards played this turn + 1 (Kindling Rush payoff)
//   burnAura    power: Burn on ALL enemies at each turn start
// Upgraded copies carry a "+" in the name and stronger numbers, made by
// upgradeCard() in run.js from the `up` patch below.

export const CARDS = {
  strike:    { name: 'Ember Strike', cost: 1, kind: 'attack', damage: 6, rarity: 'starter', icon: '◆', text: 'Deal 6 damage.', up: { damage: 9, text: 'Deal 9 damage.' } },
  guard:     { name: 'Ash Guard', cost: 1, kind: 'skill', block: 5, rarity: 'starter', icon: '⬢', text: 'Gain 5 Block.', up: { block: 8, text: 'Gain 8 Block.' } },
  kindle:    { name: 'Kindle', cost: 0, kind: 'skill', draw: 1, burn: 2, rarity: 'starter', icon: '✦', text: 'Apply 2 Burn. Draw 1 card.', up: { burn: 3, text: 'Apply 3 Burn. Draw 1 card.' } },

  twin:      { name: 'Twin Sparks', cost: 1, kind: 'attack', damage: 4, hits: 2, rarity: 'common', icon: '✧', text: 'Deal 4 damage twice.', up: { damage: 5, text: 'Deal 5 damage twice.' } },
  sweep:     { name: 'Cinder Sweep', cost: 1, kind: 'attack', damage: 5, all: true, rarity: 'common', icon: '≋', text: 'Deal 5 damage to ALL enemies.', up: { damage: 7, text: 'Deal 7 damage to ALL enemies.' } },
  brace:     { name: 'Brace', cost: 1, kind: 'skill', block: 8, rarity: 'common', icon: '⬣', text: 'Gain 8 Block.', up: { block: 11, text: 'Gain 11 Block.' } },
  jab:       { name: 'Quick Jab', cost: 0, kind: 'attack', damage: 4, rarity: 'common', icon: '➤', text: 'Deal 4 damage.', up: { damage: 6, text: 'Deal 6 damage.' } },
  expose:    { name: 'Expose', cost: 1, kind: 'skill', vuln: 2, rarity: 'common', icon: '◎', text: 'Apply 2 Vulnerable. (Takes 50% more attack damage.)', up: { vuln: 3, text: 'Apply 3 Vulnerable.' } },
  smother:   { name: 'Smother', cost: 1, kind: 'skill', weak: 2, block: 4, rarity: 'common', icon: '☁', text: 'Apply 2 Weak. Gain 4 Block.', up: { weak: 3, block: 6, text: 'Apply 3 Weak. Gain 6 Block.' } },
  stoke:     { name: 'Stoke the Fire', cost: 1, kind: 'skill', burn: 4, rarity: 'common', icon: '♨', text: 'Apply 4 Burn.', up: { burn: 6, text: 'Apply 6 Burn.' } },
  cleave:    { name: 'Lantern Cleave', cost: 2, kind: 'attack', damage: 13, rarity: 'common', icon: '⚔', text: 'Deal 13 damage.', up: { damage: 17, text: 'Deal 17 damage.' } },
  shelter:   { name: 'Shelter', cost: 2, kind: 'skill', block: 14, rarity: 'common', icon: '⌂', text: 'Gain 14 Block.', up: { block: 18, text: 'Gain 18 Block.' } },
  sift:      { name: 'Sift the Ashes', cost: 1, kind: 'skill', draw: 2, rarity: 'common', icon: '♻', text: 'Draw 2 cards.', up: { draw: 3, text: 'Draw 3 cards.' } },

  backdraft: { name: 'Backdraft', cost: 1, kind: 'attack', damage: 8, draw: 1, rarity: 'uncommon', icon: '↯', text: 'Deal 8 damage. Draw 1 card.', up: { damage: 11, text: 'Deal 11 damage. Draw 1 card.' } },
  wildfire:  { name: 'Wildfire', cost: 2, kind: 'skill', burn: 3, all: true, rarity: 'uncommon', icon: '♜', text: 'Apply 3 Burn to ALL enemies.', up: { burn: 4, text: 'Apply 4 Burn to ALL enemies.' } },
  bloodOil:  { name: 'Blood for Oil', cost: 0, kind: 'skill', selfDamage: 3, energy: 2, exhaust: true, rarity: 'uncommon', icon: '♥', text: 'Lose 3 HP. Gain 2 Energy. Exhaust.', up: { energy: 3, text: 'Lose 3 HP. Gain 3 Energy. Exhaust.' } },
  ironSkin:  { name: 'Iron Skin', cost: 1, kind: 'power', strength: 0, blockPerTurn: 3, rarity: 'uncommon', icon: '⬟', text: 'Power: gain 3 Block at the start of each turn.', up: { blockPerTurn: 4, text: 'Power: gain 4 Block at the start of each turn.' } },
  whetstone: { name: 'Whetstone Heart', cost: 1, kind: 'power', strength: 2, rarity: 'uncommon', icon: '▲', text: 'Power: gain 2 Strength. Attacks deal +2 damage.', up: { strength: 3, text: 'Power: gain 3 Strength.' } },
  flurry:    { name: 'Spark Flurry', cost: 2, kind: 'attack', damage: 3, hits: 4, rarity: 'uncommon', icon: '✺', text: 'Deal 3 damage 4 times.', up: { damage: 4, text: 'Deal 4 damage 4 times.' } },
  secondWind:{ name: 'Second Wind', cost: 1, kind: 'skill', heal: 6, exhaust: true, rarity: 'uncommon', icon: '✚', text: 'Heal 6 HP. Exhaust.', up: { heal: 9, text: 'Heal 9 HP. Exhaust.' } },
  guardDraw: { name: 'Watchful Guard', cost: 1, kind: 'skill', block: 6, draw: 1, rarity: 'uncommon', icon: '◐', text: 'Gain 6 Block. Draw 1 card.', up: { block: 9, text: 'Gain 9 Block. Draw 1 card.' } },
  ignite:    { name: 'Ignite', cost: 1, kind: 'attack', damage: 7, burn: 3, rarity: 'uncommon', icon: '♞', text: 'Deal 7 damage. Apply 3 Burn.', up: { damage: 9, burn: 4, text: 'Deal 9 damage. Apply 4 Burn.' } },
  adrenaline:{ name: 'Adrenaline', cost: 0, kind: 'skill', energy: 1, draw: 2, exhaust: true, rarity: 'uncommon', icon: '⚡', text: 'Gain 1 Energy. Draw 2 cards. Exhaust.', up: { draw: 3, text: 'Gain 1 Energy. Draw 3 cards. Exhaust.' } },

  inferno:   { name: 'Inferno', cost: 3, kind: 'attack', damage: 10, all: true, burn: 4, rarity: 'rare', icon: '☀', text: 'Deal 10 damage and apply 4 Burn to ALL enemies.', up: { damage: 13, burn: 5, text: 'Deal 13 damage and apply 5 Burn to ALL.' } },
  execution: { name: 'Executioner', cost: 2, kind: 'attack', damage: 18, rarity: 'rare', icon: '✝', text: 'Deal 18 damage. Double if the enemy is Burning.', up: { damage: 24, text: 'Deal 24 damage. Double if Burning.' } },
  phoenix:   { name: 'Phoenix Heart', cost: 2, kind: 'power', strength: 2, blockPerTurn: 2, rarity: 'rare', icon: '♛', text: 'Power: gain 2 Strength and 2 Block each turn.', up: { strength: 3, blockPerTurn: 3, text: 'Power: gain 3 Strength and 3 Block each turn.' } },
  barrage:   { name: 'Ember Barrage', cost: 3, kind: 'attack', damage: 5, hits: 5, rarity: 'rare', icon: '✹', text: 'Deal 5 damage 5 times.', up: { damage: 6, text: 'Deal 6 damage 5 times.' } },
  fortress:  { name: 'Living Fortress', cost: 3, kind: 'skill', block: 24, draw: 2, rarity: 'rare', icon: '♜', text: 'Gain 24 Block. Draw 2 cards.', up: { block: 30, text: 'Gain 30 Block. Draw 2 cards.' } },

  // Polish-round synergy cards: each one pays off a deck you already built.
  fanFlames: { name: 'Fan the Flames', cost: 1, kind: 'skill', burnDouble: true, draw: 1, rarity: 'uncommon', icon: '≋', text: 'Double an enemy\'s Burn. Draw 1 card.', up: { cost: 0, text: 'Double an enemy\'s Burn. Draw 1 card.' } },
  riposte:   { name: 'Lantern Riposte', cost: 1, kind: 'attack', blockDamage: true, rarity: 'uncommon', icon: '⬢', text: 'Deal damage equal to your Block.', up: { text: 'Deal damage equal to your Block. Draw 1 card.', draw: 1 } },
  brand:     { name: 'Cinder Brand', cost: 1, kind: 'attack', damage: 5, burn: 2, vuln: 1, rarity: 'common', icon: '✦', text: 'Deal 5 damage. Apply 2 Burn and 1 Vulnerable.', up: { damage: 7, burn: 3, text: 'Deal 7 damage. Apply 3 Burn and 1 Vulnerable.' } },
  ashDance:  { name: 'Ash Dance', cost: 1, kind: 'skill', block: 4, draw: 1, energy: 0, rarity: 'common', icon: '◐', text: 'Gain 4 Block. Draw 1 card. (Cheap Combo fuel.)', up: { block: 6, draw: 2, text: 'Gain 6 Block. Draw 2 cards.' } },
  kindlingRush:{ name: 'Kindling Rush', cost: 2, kind: 'attack', damage: 4, comboHits: true, rarity: 'rare', icon: '✺', text: 'Deal 4 damage once per card played this turn (+1).', up: { damage: 5, text: 'Deal 5 damage once per card played this turn (+1).' } },
  smolderHeart:{ name: 'Smoldering Heart', cost: 2, kind: 'power', burnAura: 2, rarity: 'rare', icon: '♥', text: 'Power: at the start of your turn, apply 2 Burn to ALL enemies.', up: { burnAura: 3, text: 'Power: at the start of your turn, apply 3 Burn to ALL enemies.' } },
};

export const STARTER_DECK = [
  'strike', 'strike', 'strike', 'strike',
  'guard', 'guard', 'guard', 'guard',
  'kindle', 'cleave',
];

// Two climbers, two ways up the tower. The Keeper is sturdy and balanced;
// the Ash Witch is frailer but starts burning everything she touches.
export const CHARACTERS = {
  keeper: {
    name: 'Lantern Keeper', title: 'The Keeper', maxHp: 76, icon: '✦',
    text: '76 HP. Balanced strikes, guards and a heavy cleave.',
    deck: STARTER_DECK,
  },
  witch: {
    name: 'Ash Witch', title: 'The Witch', maxHp: 56, icon: '☾',
    text: '56 HP. Starts with Burn and Brand — fragile, fiery, fast.',
    deck: ['strike', 'strike', 'strike', 'guard', 'guard', 'guard', 'guard',
      'kindle', 'brand', 'stoke'],
  },
};

// Enemy moves are weighted patterns; intent is shown before they act.
// move kinds: attack (damage x hits), block, buff (strength), debuff (weak/vuln on player), summon handled as buff text only.
export const ENEMIES = {
  ashImp:   { name: 'Ash Imp', hp: [24, 30], color: '#e2703a', shape: 'imp', moves: [
    { kind: 'attack', damage: 6, weight: 3, label: 'Scratch' },
    { kind: 'attack', damage: 4, hits: 2, weight: 2, label: 'Double Scratch' },
    { kind: 'block', amount: 6, weight: 1, label: 'Curl Up' } ] },
  sootBat:  { name: 'Soot Bat', hp: [18, 24], color: '#8d7fb8', shape: 'bat', moves: [
    { kind: 'attack', damage: 5, weight: 3, label: 'Dive' },
    { kind: 'debuff', weak: 1, weight: 1, label: 'Screech' } ] },
  coalGolem:{ name: 'Coal Golem', hp: [42, 52], color: '#b08968', shape: 'golem', moves: [
    { kind: 'attack', damage: 10, weight: 2, label: 'Slam' },
    { kind: 'block', amount: 10, weight: 2, label: 'Harden' },
    { kind: 'buff', strength: 2, weight: 1, label: 'Stoke' } ] },
  emberWitch:{ name: 'Ember Witch', hp: [34, 42], color: '#c94f6d', shape: 'witch', moves: [
    { kind: 'attack', damage: 8, weight: 2, label: 'Hex Bolt' },
    { kind: 'debuff', vuln: 2, weight: 2, label: 'Curse' },
    { kind: 'buff', strength: 2, weight: 1, label: 'Dark Ritual' } ] },
  rustKnight:{ name: 'Rust Knight', hp: [48, 58], color: '#9aa5b1', shape: 'knight', moves: [
    { kind: 'attack', damage: 9, weight: 3, label: 'Rusty Slash' },
    { kind: 'block', amount: 12, weight: 2, label: 'Raise Shield' },
    { kind: 'attack', damage: 6, hits: 2, weight: 1, label: 'Twin Cut' } ] },
  smokeHound:{ name: 'Smoke Hound', hp: [28, 36], color: '#6c8a9c', shape: 'hound', moves: [
    { kind: 'attack', damage: 7, weight: 3, label: 'Bite' },
    { kind: 'attack', damage: 5, hits: 3, weight: 1, label: 'Maul' } ] },
  emberDuelist:{ name: 'Ember Duelist', hp: [40, 48], color: '#e8b13c', shape: 'duelist', moves: [
    { kind: 'attack', damage: 8, weight: 2, label: 'Riposte' },
    { kind: 'attack', damage: 5, hits: 2, weight: 2, label: 'Cross Cut' },
    { kind: 'buff', strength: 2, weight: 1, label: 'Salute' } ] },
  // Elites
  furnaceOgre:{ name: 'Furnace Ogre', hp: [76, 86], color: '#d1495b', shape: 'ogre', elite: true, moves: [
    { kind: 'attack', damage: 14, weight: 3, label: 'Furnace Fist' },
    { kind: 'attack', damage: 7, hits: 2, weight: 2, label: 'Double Pound' },
    { kind: 'buff', strength: 3, weight: 1, label: 'Overheat' } ] },
  ashRevenant:{ name: 'Ash Revenant', hp: [66, 76], color: '#7fb8a4', shape: 'revenant', elite: true, moves: [
    { kind: 'attack', damage: 11, weight: 2, label: 'Grave Chill' },
    { kind: 'debuff', weak: 2, vuln: 1, weight: 2, label: 'Wither' },
    { kind: 'block', amount: 14, weight: 1, label: 'Ash Veil' } ] },
  gildedWarden:{ name: 'Gilded Warden', hp: [74, 84], color: '#c9a227', shape: 'warden', elite: true, moves: [
    { kind: 'attack', damage: 11, weight: 2, label: 'Vault Slam' },
    { kind: 'block', amount: 14, weight: 2, label: 'Gilded Aegis' },
    { kind: 'attack', damage: 5, hits: 3, weight: 1, label: 'Coin Storm' } ] },
  // Boss
  cinderKing:{ name: 'The Cinder King', hp: [138, 148], color: '#f2b134', shape: 'king', boss: true, moves: [
    { kind: 'attack', damage: 14, weight: 3, label: 'Crown of Coals' },
    { kind: 'attack', damage: 7, hits: 3, weight: 2, label: 'Ember Rain' },
    { kind: 'buff', strength: 3, weight: 1, label: 'Feed the Throne' },
    { kind: 'block', amount: 18, weight: 1, label: 'Obsidian Guard' } ] },
};

export const ENCOUNTERS = {
  early: [['ashImp'], ['sootBat', 'sootBat'], ['smokeHound'], ['ashImp', 'sootBat']],
  mid: [['coalGolem'], ['emberWitch', 'ashImp'], ['rustKnight'], ['smokeHound', 'smokeHound'], ['emberWitch'], ['emberDuelist']],
  late: [['rustKnight', 'emberWitch'], ['coalGolem', 'smokeHound'], ['rustKnight', 'ashImp', 'sootBat'], ['emberWitch', 'emberWitch'], ['emberDuelist', 'sootBat']],
  elite: [['furnaceOgre'], ['ashRevenant'], ['gildedWarden']],
  boss: [['cinderKing']],
};

export const RELICS = {
  warmStone: { name: 'Warm Stone', icon: '●', text: 'Start each combat with 6 Block.' },
  oilFlask:  { name: 'Oil Flask', icon: '◍', text: 'Your first attack each combat applies 3 Burn.' },
  bigLantern:{ name: 'Big Lantern', icon: '✦', text: 'Draw 1 extra card on turn 1.' },
  ironBoots: { name: 'Iron Boots', icon: '⬢', text: 'Gain 12 Max HP. Heal 12 HP.' },
  coinPurse: { name: 'Coin Purse', icon: '◎', text: 'Gain 25% more gold from battles.' },
  whetOil:   { name: 'Whet Oil', icon: '▲', text: 'Start each combat with 1 Strength.' },
  emberJar:  { name: 'Ember Jar', icon: '♨', text: 'Burn deals +1 damage per stack.' },
  secondHeart:{ name: 'Second Heart', icon: '♥', text: 'The first time you would die, survive at 15 HP.' },
  brassBellows:{ name: 'Brass Bellows', icon: '≋', text: 'Ember Combo grants +2 Energy instead of +1.' },
  ashenCrown: { name: 'Ashen Crown', icon: '♛', text: 'Elites and the boss start combat with 4 Burn.' },
};

export const POTIONS = {
  fire:   { name: 'Fire Potion', icon: '♨', text: 'Deal 14 damage to an enemy.' },
  block:  { name: 'Stone Potion', icon: '⬢', text: 'Gain 12 Block.' },
  energy: { name: 'Energy Potion', icon: '⚡', text: 'Gain 2 Energy.' },
  heal:   { name: 'Healing Potion', icon: '✚', text: 'Heal 12 HP.' },
  strength:{ name: 'Strength Potion', icon: '▲', text: 'Gain 2 Strength this combat.' },
};

export const EVENTS = [
  { title: 'A Cold Hearth', body: 'An old hearth, still warm. Something glints in the ashes.',
    choices: [
      { label: 'Dig in the ashes', effect: 'gold', amount: 45, result: 'You find 45 gold in a soot-black purse.' },
      { label: 'Rest by the warmth', effect: 'heal', amount: 14, result: 'You rest. Heal 14 HP.' },
      { label: 'Take a coal for luck', effect: 'relic', result: 'The coal stays warm in your pocket. Gain a relic.' } ] },
  { title: 'The Toll Bridge', body: 'A bridge of black glass. A toll-keeper with ember eyes waits.',
    choices: [
      { label: 'Pay 40 gold', effect: 'payGold', amount: 40, result: 'He bows and lets you pass, richer by a secret: gain a rare card.' },
      { label: 'Fight your way over', effect: 'fight', result: 'He shrugs and steps aside — into a fighting stance.' },
      { label: 'Turn back', effect: 'nothing', result: 'You take the long way. Nothing happens.' } ] },
  { title: 'Shrine of Sparks', body: 'A shrine where climbers leave a card behind for the next soul.',
    choices: [
      { label: 'Offer a card (remove 1)', effect: 'removeCard', result: 'The shrine accepts. Your deck is leaner.' },
      { label: 'Pray for strength', effect: 'maxHp', amount: 6, result: 'Warmth fills you. +6 Max HP.' } ] },
  { title: 'The Blood Brazier', body: 'A brazier that trades in the only currency that matters up here.',
    choices: [
      { label: 'Offer 10 HP', effect: 'bloodRare', amount: 10, result: 'The flames take their due — and give back a rare card.' },
      { label: 'Offer 60 gold', effect: 'payGold', amount: 60, result: 'Gold melts into a rare card. Fair trade, says the fire.' },
      { label: 'Walk away whole', effect: 'nothing', result: 'Some prices are not worth paying.' } ] },
  { title: 'A Gambler in the Ash', body: '“Double or nothing, climber?” He flips a coin of black glass.',
    choices: [
      { label: 'Bet 50 gold', effect: 'gamble', amount: 50, result: '' },
      { label: 'Ask for a blessing instead', effect: 'heal', amount: 8, result: 'He shrugs and shares his soup. Heal 8 HP.' } ] },
  { title: 'The Sleeping Forge', body: 'A forge, banked but breathing. One card could be reforged — loudly.',
    choices: [
      { label: 'Reforge a random card (+)', effect: 'upgradeRandom', result: 'Sparks fly. A random card in your deck is upgraded.' },
      { label: 'Melt spare parts', effect: 'gold', amount: 35, result: 'You sell the scrap. +35 gold.' } ] },
];

export const ASCENSIONS = [
  { level: 0, name: 'First Climb', text: 'The tower as it is.' },
  { level: 1, name: 'Hotter Coals', text: 'Enemies have +10% HP.' },
  { level: 2, name: 'Thin Air', text: 'Enemies have +10% HP and hit +1 harder.' },
  { level: 3, name: 'The Long Dark', text: 'Enemies +20% HP, hit +1 harder, start with 8 less HP.' },
];

export const FLOORS = 12;
export const PLAYER = { maxHp: 72, energy: 3, draw: 5, startGold: 60 };

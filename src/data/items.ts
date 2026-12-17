/**
 * Equipment and consumables. Stats, prices and properties mirror the
 * reference game's tables tier for tier (see docs/EQUIPMENT.md); names are
 * original. `tier` gates shop availability.
 */
import type { Element, StatusId } from './abilities';
import type { WeaponCat } from './jobs';

export type Slot = 'weapon' | 'shield' | 'head' | 'body' | 'accessory' | 'consumable' | 'quest' | 'chaff';
export type ArmorCat = 'helmet' | 'hat' | 'armor' | 'clothes' | 'robe' | 'shield' | 'accessory' | 'consumable' | 'quest' | 'chaff';

export interface ItemDef {
  id: string; name: string; slot: Slot; cat: WeaponCat | ArmorCat;
  price: number; tier: number; desc?: string;
  wp?: number; wev?: number; range?: number; element?: Element; onHit?: { status: StatusId; pct: number }; twoHanded?: boolean;
  hp?: number; mp?: number; pa?: number; ma?: number; speed?: number; move?: number; jump?: number;
  pev?: number; mev?: number;
  always?: StatusId[]; immune?: StatusId[];
  absorb?: Element[]; nullify?: Element[]; half?: Element[]; weak?: Element[]; strengthen?: Element[];
  female?: boolean;
}

export const WEAPON_RANGE: Partial<Record<WeaponCat, number>> = { bow: 5, crossbow: 4, gun: 8, polearm: 2, harp: 3, book: 3, cloth: 2 };

type W = [id: string, name: string, wp: number, wev: number, price: number, tier: number, extra?: Partial<ItemDef>];
const TWO_HANDED = new Set<WeaponCat>(['katana', 'axe', 'staff', 'crossbow', 'bow', 'polearm', 'pole']);
const weapons = (cat: WeaponCat, list: W[]): ItemDef[] => list.map(([id, name, wp, wev, price, tier, extra]) => ({ id, name, slot: 'weapon', cat, wp, wev, price, tier, range: WEAPON_RANGE[cat] ?? 1, twoHanded: TWO_HANDED.has(cat), ...extra }));
type G = [id: string, name: string, price: number, tier: number, extra: Partial<ItemDef>];
const gear = (slot: Slot, cat: ArmorCat, list: G[]): ItemDef[] => list.map(([id, name, price, tier, extra]) => ({ id, name, slot, cat, price, tier, ...extra }));

export const ITEMS: ItemDef[] = [
  // ---------------- weapons ----------------
  ...weapons('dagger', [
    ['dirk', 'Dirk', 3, 5, 100, 0], ['silverKnife', 'Silversteel Knife', 4, 5, 500, 1], ['gloomKnife', 'Gloom Knife', 4, 5, 800, 1, { onHit: { status: 'blind', pct: 25 } }],
    ['hushKnife', 'Hushing Knife', 4, 5, 1500, 2, { onHit: { status: 'silence', pct: 25 } }], ['platinDagger', 'Platin Dagger', 5, 10, 1800, 2], ['parryingDagger', 'Parrying Dagger', 6, 40, 3000, 3],
    ['starmetalKnife', 'Starmetal Knife', 7, 5, 4000, 4], ['widowKnife', 'Widow\'s Kiss', 7, 5, 5000, 5, { onHit: { status: 'doom', pct: 25 } }], ['zephyrKnife', 'Zephyr Knife', 10, 5, 8000, 6, { element: 'wind' }],
  ]),
  ...weapons('ninjaBlade', [
    ['shadowKnife', 'Shadow Knife', 8, 5, 3000, 2], ['nightEdge', 'Night Edge', 9, 5, 4000, 3], ['shortFang', 'Short Fang', 10, 5, 5000, 4],
    ['duskEdge', 'Dusk Edge', 12, 5, 7000, 5], ['slumberEdge', 'Slumber Edge', 9, 5, 10000, 5, { onHit: { status: 'sleep', pct: 25 } }], ['ghostEdge', 'Ghost Edge', 14, 15, 15000, 6],
  ]),
  ...weapons('sword', [
    ['levySword', 'Levy Sword', 4, 5, 200, 0], ['longSword', 'Long Sword', 5, 10, 500, 0], ['ironSword', 'Iron Sword', 6, 5, 900, 1],
    ['silverSword', 'Silversteel Sword', 7, 8, 1600, 2], ['coralBlade', 'Coral Blade', 8, 5, 3300, 3, { element: 'lightning' }], ['oldBlade', 'Old Blade', 9, 5, 5000, 3, { onHit: { status: 'slow', pct: 25 } }],
    ['dreamBlade', 'Dream Blade', 9, 5, 5000, 4, { onHit: { status: 'sleep', pct: 25 } }], ['diamondSword', 'Diamond Sword', 10, 10, 8000, 4], ['platinSword', 'Platin Sword', 12, 10, 11000, 5],
    ['frostBrand', 'Frost Brand', 13, 10, 14000, 5, { element: 'ice' }], ['runeSword', 'Rune Sword', 14, 15, 20000, 6, { ma: 2 }],
  ]),
  ...weapons('knightSword', [
    ['bulwarkBlade', 'Bulwark Blade', 16, 60, 40000, 6], ['queensGuard', 'Queen\'s Guard', 18, 30, 0, 9, { always: ['protect'] }], ['dawnBlade', 'Dawn Blade', 21, 35, 0, 9, { element: 'holy', always: ['haste'] }],
    ['oathblade', 'Oathblade', 8, 20, 4000, 2],
  ]),
  ...weapons('katana', [
    ['katCrimson', 'Crimson Oath', 7, 15, 1600, 2], ['katIron', 'Iron Vow', 8, 15, 3000, 2], ['katGrave', 'Gravetide', 9, 15, 5000, 3], ['katMercy', 'Mercy Edge', 10, 15, 7000, 3],
    ['katCloud', 'Cloudcleaver', 11, 15, 9000, 4], ['katTwin', 'Twin Ward', 12, 15, 10000, 4], ['katWail', 'Wailing Blade', 14, 15, 15000, 5], ['katLong', 'Long Reach', 15, 15, 22000, 5],
    ['katDawn', 'Dawnbringer', 18, 15, 0, 9], ['katVerdict', 'Final Verdict', 25, 15, 0, 9],
  ]),
  ...weapons('axe', [['hatchet', 'Hatchet', 9, 0, 1500, 1], ['greatAxe', 'Great Axe', 12, 0, 4000, 3], ['reaver', 'Reaver', 16, 0, 12000, 5, { onHit: { status: 'slow', pct: 25 } }]]),
  ...weapons('rod', [
    ['plainRod', 'Plain Rod', 3, 20, 200, 0], ['emberRod', 'Ember Rod', 3, 20, 400, 0, { element: 'fire', strengthen: ['fire'] }], ['frostRod', 'Frost Rod', 3, 20, 400, 0, { element: 'ice', strengthen: ['ice'] }],
    ['sparkRod', 'Spark Rod', 3, 20, 400, 0, { element: 'lightning', strengthen: ['lightning'] }], ['venomRod', 'Venom Rod', 3, 20, 500, 1, { onHit: { status: 'poison', pct: 25 } }],
    ['sageRod', 'Sage\'s Rod', 4, 20, 8000, 4, { ma: 2 }], ['wyrmRod', 'Wyrm Rod', 5, 20, 12000, 5, { ma: 1, strengthen: ['fire', 'ice', 'lightning'] }],
  ]),
  ...weapons('staff', [
    ['oakStaff', 'Oak Staff', 3, 15, 120, 0], ['paleStaff', 'Pale Staff', 3, 15, 800, 1, { mp: 10 }], ['menderStaff', 'Mender\'s Staff', 4, 15, 4000, 2, { strengthen: ['holy'] }],
    ['prismStaff', 'Prism Staff', 5, 15, 7000, 3], ['oracleStaff', 'Oracle Staff', 4, 15, 4000, 3, { ma: 1 }], ['goldStaff', 'Gilt Staff', 6, 15, 7000, 4],
    ['thunderMace', 'Thunderer\'s Mace', 6, 15, 10000, 5, { pa: 2, ma: 1 }], ['sageStaff', 'Elder Staff', 7, 15, 15000, 6, { ma: 2 }],
  ]),
  ...weapons('flail', [['flail', 'Flail', 9, 0, 1200, 1], ['flameLash', 'Flame Lash', 11, 0, 4000, 3, { element: 'fire' }], ['morningstar', 'Morningstar', 16, 0, 9000, 4], ['scorpionFlail', 'Scorpion Flail', 23, 0, 40000, 7]]),
  ...weapons('gun', [['pistol', 'Wheel-lock', 6, 5, 5000, 3], ['silverGun', 'Silversteel Gun', 8, 5, 15000, 4], ['stoneGun', 'Basilisk Gun', 16, 5, 0, 9, { onHit: { status: 'petrify', pct: 100 } }]]),
  ...weapons('crossbow', [
    ['handBow', 'Hand Crossbow', 3, 5, 400, 0], ['gloomBow', 'Gloom Crossbow', 3, 5, 1500, 1, { onHit: { status: 'blind', pct: 25 } }], ['crossbow', 'Crossbow', 4, 5, 2000, 2],
    ['venomBow', 'Venom Crossbow', 4, 5, 4000, 3, { onHit: { status: 'poison', pct: 25 } }], ['huntBow', 'Hunting Crossbow', 6, 5, 8000, 4], ['siegeBow', 'Siege Crossbow', 10, 5, 20000, 6],
  ]),
  ...weapons('bow', [
    ['ashBow', 'Ashwood Bow', 4, 0, 800, 0], ['silverBow', 'Silver Bow', 5, 0, 1500, 1], ['frostBow', 'Frost Bow', 5, 0, 2000, 2, { element: 'ice' }],
    ['stormBow', 'Storm Bow', 6, 0, 3000, 2, { element: 'lightning' }], ['steelBow', 'Silversteel Bow', 7, 0, 5000, 3], ['galeBow', 'Gale Bow', 8, 0, 10000, 4, { element: 'wind' }], ['hawkBow', 'Hawk\'s Eye', 12, 0, 22000, 6],
  ]),
  ...weapons('polearm', [
    ['javelin', 'Javelin', 8, 10, 1000, 1], ['spear', 'Spear', 9, 10, 2000, 2], ['silverSpear', 'Silversteel Spear', 10, 10, 4500, 3], ['partisan', 'Partisan', 11, 10, 7000, 4],
    ['obelisk', 'Obelisk Lance', 12, 10, 10000, 5], ['dawnLance', 'Dawn Lance', 14, 10, 36000, 7, { element: 'holy' }],
  ]),
  ...weapons('pole', [['cypressPole', 'Cypress Pole', 6, 20, 1000, 1], ['bambooPole', 'War Bamboo', 7, 20, 1400, 2], ['muskPole', 'Musk Pole', 8, 20, 2400, 3], ['ironFan', 'Iron Fan', 9, 20, 4000, 4], ['monkeyPole', 'Monkey King\'s Pole', 12, 20, 7500, 5]]),
  ...weapons('harp', [['lyre', 'Lyre', 10, 10, 5000, 3, { onHit: { status: 'sleep', pct: 25 } }], ['bloodHarp', 'Bloodstring Harp', 13, 10, 10000, 5], ['faeHarp', 'Fae Harp', 15, 10, 30000, 7, { onHit: { status: 'confuse', pct: 25 } }]]),
  ...weapons('book', [['warLexicon', 'War Lexicon', 7, 15, 3000, 2], ['beastLexicon', 'Bestiary', 8, 15, 6000, 3], ['papyrusCodex', 'Papyrus Codex', 9, 15, 10000, 4], ['forbiddenTome', 'Forbidden Tome', 11, 15, 16000, 6]]),
  ...weapons('cloth', [['silkScarf', 'Silk Scarf', 8, 50, 5000, 3], ['cashmereScarf', 'Cashmere Scarf', 10, 50, 7000, 4], ['dragonSilk', 'Dragon Silk', 15, 50, 25000, 6]]),

  // ---------------- shields (P-Ev / M-Ev) ----------------
  ...gear('shield', 'shield', [
    ['bucklerS', 'Wooden Buckler', 400, 0, { pev: 10, mev: 3 }], ['roundTarge', 'Round Targe', 700, 0, { pev: 13, mev: 3 }], ['bronzeShield', 'Bronze Shield', 1200, 1, { pev: 16 }],
    ['kiteShield', 'Kite Shield', 1600, 1, { pev: 19 }], ['silverShield', 'Silversteel Shield', 2500, 2, { pev: 22, mev: 5 }], ['giltShield', 'Gilt Shield', 3500, 3, { pev: 25 }],
    ['rimeShield', 'Rime Shield', 6000, 3, { pev: 28, absorb: ['ice'], half: ['fire'], weak: ['lightning'] }], ['emberShield', 'Ember Shield', 6500, 3, { pev: 32, absorb: ['fire'], half: ['ice'], weak: ['water'] }],
    ['wardingShield', 'Warding Shield', 10000, 4, { pev: 10, mev: 50 }], ['diamondShield', 'Diamond Shield', 12000, 5, { pev: 34, mev: 15 }], ['platinShield', 'Platin Shield', 13000, 5, { pev: 37, mev: 10 }],
    ['crystalShield', 'Crystal Shield', 15000, 6, { pev: 40, mev: 15 }],
  ]),
  // ---------------- head ----------------
  ...gear('head', 'helmet', [
    ['leatherHelm', 'Leather Helm', 200, 0, { hp: 10 }], ['bronzeHelm', 'Bronze Helm', 500, 0, { hp: 20 }], ['ironHelm', 'Iron Helm', 1000, 1, { hp: 30 }], ['barbute', 'Barbute', 1500, 2, { hp: 40 }],
    ['silverHelm', 'Silversteel Helm', 2100, 2, { hp: 50 }], ['giltHelm', 'Gilt Helm', 2800, 3, { hp: 60 }], ['crossHelm', 'Crusader Helm', 4000, 4, { hp: 70 }], ['diamondHelm', 'Diamond Helm', 6000, 5, { hp: 80 }],
    ['platinHelm', 'Platin Helm', 8000, 5, { hp: 90 }], ['crystalHelm', 'Crystal Helm', 19000, 6, { hp: 120 }],
  ]),
  ...gear('head', 'hat', [
    ['leatherCap', 'Leather Cap', 150, 0, { hp: 8 }], ['featherCap', 'Plumed Cap', 350, 0, { hp: 16, mp: 5 }], ['redHood', 'Red Hood', 800, 1, { hp: 24, mp: 8 }], ['headband', 'Headband', 1200, 2, { hp: 30, pa: 1 }],
    ['triCorn', 'Tricorn', 1800, 2, { hp: 38, mp: 12, ma: 1 }], ['greenCap', 'Ranger\'s Cap', 3000, 3, { hp: 46, speed: 1 }], ['twistBand', 'Twisted Band', 3800, 3, { hp: 54, pa: 2 }],
    ['miter', 'Miter', 6000, 4, { hp: 62, mp: 20, ma: 1 }], ['blackHood', 'Black Hood', 7000, 5, { hp: 70, immune: ['blind', 'doom', 'frog'] }], ['goldPin', 'Golden Hairpin', 12000, 5, { hp: 80, mp: 50, immune: ['silence'] }],
    ['flashCap', 'Flash Cap', 16000, 6, { hp: 88, mp: 15, speed: 1 }], ['thiefCap', 'Rogue\'s Cap', 35000, 7, { hp: 100, speed: 2, immune: ['charm', 'disable'] }],
  ]),
  // ---------------- body ----------------
  ...gear('body', 'armor', [
    ['leatherMail', 'Leather Mail', 200, 0, { hp: 10 }], ['linenCuirass', 'Linen Cuirass', 600, 0, { hp: 20 }], ['bronzeMail', 'Bronze Mail', 800, 1, { hp: 30 }], ['chainMail', 'Chain Mail', 1300, 1, { hp: 40 }],
    ['silverMail', 'Silversteel Mail', 2000, 2, { hp: 50 }], ['plateMail', 'Plate Mail', 2500, 3, { hp: 60 }], ['giltMail', 'Gilt Mail', 3600, 3, { hp: 70 }], ['diamondMail', 'Diamond Mail', 6800, 4, { hp: 80 }],
    ['platinMail', 'Platin Mail', 8000, 5, { hp: 90 }], ['carabinMail', 'Carabin Mail', 13000, 5, { hp: 100, mp: 15 }], ['crystalMail', 'Crystal Mail', 19000, 6, { hp: 110, mp: 15 }], ['mirrorMail', 'Mirror Mail', 0, 9, { hp: 130, always: ['reflect'] }],
  ]),
  ...gear('body', 'clothes', [
    ['tunic', 'Tunic', 150, 0, { hp: 5 }], ['leatherJerkin', 'Leather Jerkin', 300, 0, { hp: 10 }], ['leatherVest', 'Leather Vest', 500, 1, { hp: 18 }], ['chainVest', 'Chain Vest', 900, 1, { hp: 24 }],
    ['silverVest', 'Silversteel Vest', 1500, 2, { hp: 30 }], ['adamantVest', 'Adamant Vest', 1600, 2, { hp: 36 }], ['wizardGarb', 'Wizard\'s Garb', 1900, 3, { hp: 42, mp: 15, ma: 1 }],
    ['brigandine', 'Brigandine', 2500, 3, { hp: 50 }], ['wrestlerGi', 'Wrestler\'s Gi', 4000, 4, { hp: 60, pa: 1, immune: ['doom'] }], ['strongSleeve', 'Strongarm Sleeve', 7000, 5, { hp: 70, pa: 2 }],
    ['nightGarb', 'Night Garb', 12000, 6, { hp: 100, immune: ['stop'] }], ['rubberSuit', 'Rubber Suit', 20000, 7, { hp: 150, mp: 30, nullify: ['lightning'], immune: ['disable'] }],
  ]),
  ...gear('body', 'robe', [
    ['linenRobe', 'Linen Robe', 1000, 1, { hp: 10, mp: 10 }], ['silkRobe', 'Silk Robe', 2400, 2, { hp: 20, mp: 16 }], ['sorcererRobe', 'Sorcerer\'s Robe', 4000, 3, { hp: 30, mp: 15, ma: 2 }],
    ['chameleonRobe', 'Chameleon Robe', 5000, 4, { hp: 40, mp: 20, absorb: ['holy'], immune: ['doom'] }], ['whiteRobe', 'Pale Robe', 9000, 5, { hp: 50, mp: 30, half: ['fire', 'ice', 'lightning'] }],
    ['blackRobe', 'Raven Robe', 13000, 5, { hp: 60, mp: 50, strengthen: ['fire', 'ice', 'lightning'] }], ['lightRobe', 'Robe of Light', 20000, 6, { hp: 75, mp: 50 }], ['lordRobe', 'Regent\'s Robe', 30000, 7, { hp: 100, mp: 80, pa: 1, ma: 2 }],
  ]),
  // ---------------- accessories ----------------
  ...gear('accessory', 'accessory', [
    ['marchBoots', 'March Boots', 1000, 0, { move: 1 }], ['spikedBoots', 'Spiked Boots', 1200, 1, { jump: 1 }], ['rubberBoots', 'Rubber Boots', 1500, 1, { nullify: ['earth'] }],
    ['featherBoots', 'Feather Boots', 2500, 2, { always: ['float'] }], ['wayfarerBoots', 'Wayfarer Boots', 5000, 3, { move: 1, jump: 1 }], ['swiftBoots', 'Swift Boots', 7000, 4, { speed: 1 }],
    ['redSlippers', 'Red Slippers', 10000, 5, { ma: 1, move: 1 }], ['shortCape', 'Short Cape', 300, 0, { pev: 10, mev: 10 }], ['leatherCape', 'Leather Cape', 800, 1, { pev: 15, mev: 15 }],
    ['wizardCape', 'Wizard\'s Cape', 3000, 2, { pev: 18, mev: 18, ma: 1 }], ['elfCape', 'Elven Cape', 8000, 4, { pev: 25, mev: 25 }], ['featherCape', 'Feather Cape', 20000, 6, { pev: 40, mev: 30 }],
    ['powerBand', 'Power Band', 5000, 3, { pa: 1 }], ['magicBand', 'Arcane Gauntlet', 20000, 6, { ma: 2 }], ['ironBracer', 'Iron Bracer', 50000, 7, { pa: 3 }],
    ['mirrorRing', 'Mirror Ring', 10000, 4, { always: ['reflect'] }], ['wardRing', 'Ward Ring', 5000, 3, { immune: ['doom', 'petrify', 'frog'] }], ['hushRing', 'Clear Ring', 10000, 4, { immune: ['silence', 'berserk', 'frog', 'petrify'] }],
    ['angelRing', 'Angel\'s Ring', 20000, 6, { always: ['reraise'], immune: ['doom', 'blind'] }], ['diamondBangle', 'Diamond Bangle', 5000, 3, { immune: ['slow', 'stop', 'sleep'] }],
    ['jewelChain', 'Jewel Chain', 0, 9, { strengthen: ['fire', 'ice', 'lightning', 'water', 'wind', 'earth', 'holy', 'dark'], mev: 10 }],
  ]),

  // ---------------- consumables ----------------
  ...gear('consumable', 'consumable', [
    ['tonic', 'Tonic', 50, 0, { desc: 'Restore 30 HP.' }], ['strongTonic', 'Strong Tonic', 200, 1, { desc: 'Restore 70 HP.' }], ['grandTonic', 'Grand Tonic', 700, 3, { desc: 'Restore 150 HP.' }],
    ['manaDraught', 'Mana Draught', 200, 0, { desc: 'Restore 20 MP.' }], ['strongDraught', 'Strong Draught', 600, 2, { desc: 'Restore 50 MP.' }], ['panacea', 'Panacea', 0, 9, { desc: 'Restore all HP and MP.' }],
    ['antivenom', 'Antivenom', 50, 0, { desc: 'Cure Poison.' }], ['clearsight', 'Clearsight Drops', 50, 0, { desc: 'Cure Blind.' }], ['voiceLeaf', 'Voice Leaf', 50, 0, { desc: 'Cure Silence.' }],
    ['trueformBalm', 'Trueform Balm', 50, 1, { desc: 'Cure Frog.' }], ['thawSalve', 'Thaw Salve', 100, 1, { desc: 'Cure Petrify.' }], ['cureAll', 'Cure-All', 350, 2, { desc: 'Cure most ailments.' }],
    ['emberFeather', 'Ember Feather', 300, 0, { desc: 'Revive a fallen ally.' }],
    ['shuriken', 'Star', 50, 0, { wp: 4 }], ['fangstar', 'Fangstar', 200, 2, { wp: 7 }], ['moonstar', 'Moonstar', 1000, 4, { wp: 10 }],
    ['firebomb', 'Firebomb', 250, 1, { wp: 8 }], ['frostbomb', 'Frostbomb', 250, 1, { wp: 8 }], ['stormbomb', 'Stormbomb', 250, 1, { wp: 8 }],
  ]),
  // ---------------- quest items: story keepsakes, never sold ----------------
  ...gear('quest', 'quest', [
    ['ducalSilver', 'Ducal Silver', 0, 0, { desc: 'Fresh coin stamped with the Vell boar, taken from a brigand\'s purse. Someone in the Duke\'s house is paying for trouble.' }],
    ['reeveLetter', 'Reeve\'s Letter', 0, 0, { desc: 'The reeve of Marrowford asks the Ashfall Company to clear the bridge. The company\'s first honest contract in months.' }],
    ['charterMarrow', 'Charter Piece: Marrowford', 0, 0, { desc: 'One third of the torn Crown Charter, kept for years in a toll-house shrine. "...shall answer to no lord but the Crown..."' }],
    ['charterIron', 'Charter Piece: Ironvale', 0, 0, { desc: 'The second third of the Crown Charter, sealed in a lead box behind the Ironvale lift wheel.' }],
    ['sealedDispatch', 'Sealed Dispatch', 0, 0, { desc: 'Orders from Vell, stamped with the Duke\'s seal: the Oathguard will march on Marrowford and make it an example.' }],
    ['charterArchive', 'Charter Piece: Archive', 0, 0, { desc: 'The last third of the Crown Charter, held in the Archive of Vell under the Duke\'s own nose.' }],
    ['stewardSeal', 'Steward\'s Seal', 0, 0, { desc: 'The ducal seal Corvin Hale used to rule in a sick man\'s name. Heavy for its size.' }],
  ]),

  // ---------------- chaff: trophies and scrap worth coin and nothing else, sold at any outfitter ----------------
  ...gear('chaff', 'chaff', [
    ['striderPlume', 'Strider Plume', 80, 0, { desc: 'A long tail feather. Milliners pay for the colour.' }],
    ['gremlinEar', 'Gremlin Ear', 40, 0, { desc: 'Pointed, notched and surprisingly clean. The bounty office pays per pair.' }],
    ['cinderAsh', 'Cinder Ash', 120, 0, { desc: 'Warm grey ash that never quite cools. Alchemists like it.' }],
    ['prowlerPelt', 'Prowler Pelt', 150, 0, { desc: 'Black fur, thick and glossy. Furriers argue over it.' }],
    ['bleachedBone', 'Bleached Bone', 100, 0, { desc: 'A knuckle bone that rattles on its own when nobody is looking.' }],
    ['gazerLens', 'Gazer Lens', 200, 0, { desc: 'A clouded crystal lens, still faintly watching.' }],
    ['bloatrootPod', 'Bloatroot Pod', 90, 0, { desc: 'A split seed pod with a sticky sweet smell. Apothecaries pay by weight.' }],
    ['wyrmScale', 'Wyrm Scale', 400, 0, { desc: 'A scale the size of a shield boss. Armourers dream about it.' }],
    ['frayedRope', 'Frayed Rope', 15, 0, { desc: 'Good for nothing but the vendor\'s scale.' }],
    ['dentedBuckle', 'Dented Buckle', 25, 0, { desc: 'Brass, bent, and off a belt that has seen better days.' }],
    ['tarnishedLocket', 'Tarnished Locket', 60, 0, { desc: 'Silver plate over lead. The portrait inside has worn away.' }],
    ['crackedSignet', 'Cracked Signet', 90, 0, { desc: 'A signet ring with a split stone and a crest nobody recognizes.' }],
  ]),
];

export const ITEM = Object.fromEntries(ITEMS.map((i) => [i.id, i])) as Record<string, ItemDef>;
export const ITEM_NAME = (id: string) => ITEM[id]?.name ?? id;

/** One-line stat summary for menus. */
export function itemSummary(i: ItemDef): string {
  const p: string[] = [];
  if (i.wp !== undefined && i.slot === 'weapon') p.push(`WP ${i.wp}`);
  if (i.wev) p.push(`W-Ev ${i.wev}%`);
  if (i.pev) p.push(`P-Ev ${i.pev}%`);
  if (i.mev) p.push(`M-Ev ${i.mev}%`);
  if (i.hp) p.push(`HP+${i.hp}`);
  if (i.mp) p.push(`MP+${i.mp}`);
  for (const k of ['pa', 'ma', 'speed', 'move', 'jump'] as const) if (i[k]) p.push(`${k === 'speed' ? 'Sp' : k === 'move' ? 'Move' : k === 'jump' ? 'Jump' : k.toUpperCase()}+${i[k]}`);
  if (i.element) p.push(i.element);
  if (i.onHit) p.push(`${i.onHit.status} on hit`);
  if (i.always?.length) p.push(`Always ${i.always.join('/')}`);
  if (i.immune?.length) p.push(`Immune ${i.immune.join('/')}`);
  if (i.absorb?.length) p.push(`Absorb ${i.absorb.join('/')}`);
  if (i.nullify?.length) p.push(`Null ${i.nullify.join('/')}`);
  if (i.half?.length) p.push(`Half ${i.half.join('/')}`);
  if (i.weak?.length) p.push(`Weak ${i.weak.join('/')}`);
  if (i.strengthen?.length) p.push(`Boost ${i.strengthen.join('/')}`);
  if (i.twoHanded) p.push('2H');
  if (i.desc) p.push(i.desc);
  return p.join(' · ');
}

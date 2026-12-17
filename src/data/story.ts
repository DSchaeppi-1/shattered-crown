/**
 * The campaign: an original story in the realm of Calder. Battles mirror the
 * reference game's structure (story battles on a world map, random battles on
 * cleared fields, rout / defeat-the-leader / protect-the-guest objectives).
 */
import type { FamilyId } from './monsters';
import type { EnemySpec } from './roster';

export interface Line { who: string; text: string; /** Which side of the scene the speaker stands on; defaults by character. */ side?: 'left' | 'right' }

export interface Location {
  id: string; name: string;
  /** Position on the world map, in percent of its width and height. */
  x: number; y: number;
  kind: 'camp' | 'town' | 'field' | 'stronghold';
  links: string[];
  blurb: string;
  /** Patrol (random battle) squad pool once the location's story battle is won. */
  /** Random battles here: a human squad, or (where `monsters` is set) often a monster pack. */
  patrol?: { label: string; jobs: string[]; monsters?: FamilyId[] };
}

export interface GuestSpec { who: 'oriel' | 'sera'; x: number; y: number; protect?: boolean }

export interface StoryBattle {
  id: string;
  chapter: number;
  location: string;
  title: string;
  map: string;
  objective: 'rout' | 'leader' | 'protect';
  goal: string;
  /** Tiles for the deployed company, in order. */
  start: [number, number][];
  enemies: (EnemySpec & { leader?: boolean })[];
  guests?: GuestSpec[];
  intro: Line[];
  outro: Line[];
  reward: { gil: number; items: string[] };
  /** Story character who joins the company after this victory. */
  joins?: 'oriel' | 'sera';
}

export const CHAPTERS = ['', 'Chapter I — Silver in the Mud', 'Chapter II — The Torn Charter', 'Chapter III — The Steward\'s Hand'];

export const LOCATIONS: Location[] = [
  { id: 'ashfall', name: 'Ashfall Camp', x: 9, y: 58, kind: 'camp', links: ['marrowford'], blurb: 'Winter quarters of the Ashfall Company: four tents, a drill yard and a cook who means well.', patrol: { label: 'Brigand', jobs: ['recruit', 'recruit', 'rogue', 'evoker'], monsters: ['gremlin', 'strider'] } },
  { id: 'marrowford', name: 'Marrowford', x: 34, y: 63, kind: 'town', links: ['ashfall', 'thornwood', 'saltmere'], blurb: 'A free river town of tolls, barges and stubborn people. Its charter says no lord may garrison it.' },
  { id: 'thornwood', name: 'Thornwood', x: 19, y: 42, kind: 'field', links: ['marrowford', 'ironvale'], blurb: 'Old forest on a long slope. Brigands like it for the same reasons deer do.', patrol: { label: 'Brigand', jobs: ['recruit', 'ranger', 'rogue', 'vanguard'], monsters: ['strider', 'gremlin', 'prowler'] } },
  { id: 'saltmere', name: 'Saltmere Flats', x: 51, y: 67, kind: 'field', links: ['marrowford', 'ironvale'], blurb: 'Salt marsh and sinking causeways. Nothing stays dry for long, including secrets.', patrol: { label: 'Marsh Hunter', jobs: ['rogue', 'ranger', 'evoker', 'apothecary'], monsters: ['bloatroot', 'gazer', 'cinder'] } },
  { id: 'ironvale', name: 'Ironvale Mine', x: 44, y: 50, kind: 'field', links: ['thornwood', 'saltmere', 'highmoor', 'vell'], blurb: 'Terraced iron workings, half abandoned since the old Queen\'s surveyors left.', patrol: { label: 'Ducal Soldier', jobs: ['vanguard', 'ranger', 'evoker', 'cleric'], monsters: ['cinder', 'ossuar', 'gremlin'] } },
  { id: 'highmoor', name: 'Highmoor Pass', x: 72, y: 34, kind: 'field', links: ['ironvale', 'greywater'], blurb: 'The snowbound road between the valley and the Duke\'s keep.', patrol: { label: 'Oathguard Deserter', jobs: ['vanguard', 'skylancer', 'cleric', 'ranger'], monsters: ['wyrm', 'prowler', 'gazer'] } },
  { id: 'vell', name: 'Vell', x: 70, y: 62, kind: 'town', links: ['ironvale', 'archive', 'greywater'], blurb: 'The Duke\'s city: fine walls, crowded markets, and a steward who counts everything.', patrol: { label: 'Hired Blade', jobs: ['rogue', 'brawler', 'evoker', 'chronomancer'] } },
  { id: 'archive', name: 'Archive of Vell', x: 88, y: 71, kind: 'stronghold', links: ['vell'], blurb: 'Where the old Queen kept every law she ever signed, and a few she did not.', patrol: { label: 'Archive Warden', jobs: ['seer', 'chronomancer', 'vanguard', 'cleric'], monsters: ['ossuar', 'gazer'] } },
  { id: 'greywater', name: 'Greywater Keep', x: 41, y: 24, kind: 'stronghold', links: ['highmoor', 'vell'], blurb: 'The Duke\'s fortress over a black moat.', patrol: { label: 'Keep Guard', jobs: ['vanguard', 'ranger', 'evoker', 'conjurer'], monsters: ['wyrm', 'gazer', 'bloatroot'] } },
];
export const LOCATION = Object.fromEntries(LOCATIONS.map((l) => [l.id, l])) as Record<string, Location>;

const N = (who: string, text: string): Line => ({ who, text });
const NARR = '';


/**
 * Cold open for a new game: sets the world and the mood, then hands straight to the Ashfall Proving Grounds
 * (the first fight, whose own scene begins with Ilse spotting the riders).
 */
export const OPENING: Line[] = [
  N(NARR, 'Calder. The ninth winter since Queen Maribel died without an heir.'),
  N(NARR, 'Her council rules in name. The dukes rule in fact. The free towns of the Marrow Valley keep their liberties by a royal charter that no one has seen since her funeral.'),
  N(NARR, 'None of this reaches the Ashfall Company, four sellswords at the edge of the valley with a frozen drill yard, a leaking tent and one sack of flour.'),
  N('Teodor', 'I\'m only saying, if the porridge can hold a spoon upright, it has stopped being porridge.'),
  N('Mara', 'It\'s holding the spoon because I put salt pork in it. You\'re welcome.'),
  N('Rowan', 'The Duke\'s payroll is three months late and the Marrow towns hire no one in winter. We drill, we eat, and we wait for work to come to us.'),
  N('Teodor', 'Work always comes to us. That\'s the trouble with it.'),
  N(NARR, 'Out on the white ridge above the camp, something moves.'),
];

export const BATTLES: StoryBattle[] = [
  {
    id: 'prologue', chapter: 1, location: 'ashfall', title: 'Ashfall Proving Grounds', map: 'proving', objective: 'rout',
    goal: 'Rout the brigands!',
    start: [[1, 1], [2, 0], [0, 2], [2, 2], [1, 3]],
    enemies: [], // the prologue squad lives in roster.ts (PROLOGUE_ENEMIES)
    intro: [
      N('Ilse', 'Rowan. Riders on the ridge. Six, no colors. They\'re heading for the supply wagon.'),
      N('Teodor', 'The wagon? That\'s our whole flour ration. And Mara\'s salt pork.'),
      N('Mara', 'Then they can have it over my dead body, and I\'m not planning to be dead this week.'),
      N('Rowan', 'Brigands, this close to camp? Then they\'re hungry or they\'re paid. Either way, they\'re not having our flour. Form up!'),
    ],
    outro: [
      N('Teodor', 'That\'s the last of them running. And they left a purse behind. Generous of them.'),
      N('Mara', 'Rowan. Look at the coins. Fresh silver, stamped with the Vell boar. These are the Duke\'s own marks.'),
      N('Rowan', 'Ducal silver in a brigand\'s purse. Someone is paying for trouble in the valley.'),
      N('Ilse', 'And here\'s a letter that came while you were busy being heroic. Marrowford\'s reeve wants to hire us. Brigands at the bridge, every night this week.'),
      N('Rowan', 'Then we go to Marrowford. Strike camp at dawn.'),
    ],
    reward: { gil: 0, items: ['ducalSilver', 'reeveLetter'] },
  },
  {
    id: 'bridge', chapter: 1, location: 'marrowford', title: 'Marrowford Bridge', map: 'marrowford', objective: 'rout',
    goal: 'Clear the brigands from the bridge.',
    start: [[1, 4], [1, 6], [2, 5], [0, 5], [2, 7]],
    enemies: [
      { name: 'Brigand', gender: 'male', job: 'recruit', level: 3, rel: -2, equip: { rh: 'hatchet' }, x: 7, y: 5, brave: 60 },
      { name: 'Brigand', gender: 'female', job: 'recruit', level: 3, rel: -2, x: 8, y: 6 },
      { name: 'Brigand Archer', gender: 'female', job: 'ranger', level: 3, rel: -2, x: 9, y: 8 },
      { name: 'Hedge Evoker', gender: 'male', job: 'evoker', level: 3, rel: -2, x: 10, y: 5, faith: 55 },
    ],
    intro: [
      N(NARR, 'Marrowford sits on both banks of the Marrow, joined by a stone bridge older than the town.'),
      N('Hollis', 'You\'re the Ashfall lot? Good. I\'m Hollis, reeve here. They come over the bridge after dark, take the toll box, and burn whatever we\'ve fixed since last time.'),
      N('Rowan', 'Brigands don\'t usually come back to the same town every night. They\'re not taking much, are they?'),
      N('Hollis', 'No. They keep asking for the toll-house records. Old papers. Queen\'s papers. As if we\'d have any.'),
      N('Ilse', 'There. They\'re on the far bank, and they\'ve got a bow on the rooftops.'),
      N('Rowan', 'Then we cross under it quickly. Mind the river. Anyone who wades in will be standing there a while.'),
    ],
    outro: [
      N('Hollis', 'That\'s the first quiet night we\'ve had in a month. Marrowford owes you, and we pay our debts. Mostly in fish.'),
      N('Mara', 'Coin will do. And tell us about these "Queen\'s papers".'),
      N('Hollis', 'There\'s an old tale that Queen Maribel hid the Crown Charter before she died. The writ that makes the river towns free. Without it, any duke with a forged decree could claim us.'),
      N('Teodor', 'The one we caught said their chief camps in Thornwood. Gast the Red. Says he answers to someone in Vell.'),
      N('Rowan', 'Then Thornwood is next. Hollis, keep your gates shut. And open a hiring hall; we\'ll need more blades than four.'),
    ],
    reward: { gil: 800, items: ['ironSword', 'strongTonic'] },
  },
  {
    id: 'thornwood', chapter: 1, location: 'thornwood', title: 'Thornwood Trail', map: 'thornwood', objective: 'leader',
    goal: 'Defeat Gast the Red.',
    start: [[0, 11], [1, 11], [2, 11], [0, 10], [1, 10]],
    enemies: [
      { name: 'Gast the Red', gender: 'male', job: 'vanguard', level: 5, rel: 0, x: 10, y: 1, brave: 70, leader: true },
      { name: 'Brigand Archer', gender: 'female', job: 'ranger', level: 4, rel: -2, x: 9, y: 0 },
      { name: 'Brigand Archer', gender: 'male', job: 'ranger', level: 4, rel: -2, x: 11, y: 3 },
      { name: 'Brigand', gender: 'male', job: 'recruit', level: 4, rel: -2, x: 6, y: 5 },
    ],
    intro: [
      N(NARR, 'Thornwood climbs toward the Ironvale hills. Gast the Red has made his camp at the top of it, where arrows fall downhill.'),
      N('Gast', 'Sellswords! I know the Ashfall flag. Turn round. Whatever Marrowford pays you, I\'m paid better.'),
      N('Rowan', 'By the Duke of Vell?'),
      N('Gast', '...By people who don\'t like questions. Archers! Make them climb for it.'),
      N('Ilse', 'He\'s on the ridge, Rowan. Take him and the rest will scatter. Use the trees for cover.'),
    ],
    outro: [
      N('Gast', 'Enough... enough. I yield. It was never worth this.'),
      N('Rowan', 'Then tell me what you were really looking for.'),
      N('Gast', 'A scrap of parchment. One of three. The steward\'s man said the old Queen tore something in pieces and hid them across the valley. I found one in a shrine box at Marrowford\'s toll house, years ago. Never knew what it was. Then silver started arriving.'),
      N('Mara', 'Rowan, look. Royal hand, the crown seal cut in half. "...the free towns of the Marrow shall answer to no lord but the Crown..."'),
      N('Gast', 'The steward wants all three. He\'s hunting someone in Saltmere who knows where the others are. An archivist.'),
      N('Rowan', 'Then we find her first.'),
    ],
    reward: { gil: 1200, items: ['javelin', 'leatherCape', 'charterMarrow'] },
  },
  {
    id: 'saltmere', chapter: 2, location: 'saltmere', title: 'Saltmere Flats', map: 'saltmere', objective: 'protect',
    goal: 'Protect Oriel Fane until her hunters are beaten.',
    start: [[0, 4], [1, 4], [0, 5], [1, 5], [0, 6]],
    enemies: [
      { name: 'Hunter', gender: 'male', job: 'rogue', level: 5, rel: -2, x: 10, y: 2 },
      { name: 'Hunter', gender: 'female', job: 'rogue', level: 5, rel: -2, x: 10, y: 9 },
      { name: 'Hunter Archer', gender: 'male', job: 'ranger', level: 5, rel: -2, x: 11, y: 5 },
      { name: 'Ducal Levy', gender: 'male', job: 'recruit', level: 5, rel: -2, x: 11, y: 7 },
    ],
    guests: [{ who: 'oriel', x: 4, y: 5, protect: true }],
    intro: [
      N(NARR, 'Saltmere. Grey water, grey reeds, and on a dry hummock in the middle, one grey-cloaked woman with a satchel clutched to her chest.'),
      N('Oriel', 'If you\'re the Duke\'s, I should warn you I know exactly how many of you there are, and I don\'t like the number.'),
      N('Rowan', 'We\'re not the Duke\'s. We\'re the ones who took Gast\'s piece of the charter.'),
      N('Oriel', 'Then I like the number a little better. Oriel Fane, last archivist of the Queen\'s Archive. And those are the steward\'s hunters coming through the reeds.'),
      N('Mara', 'Stay on the high ground! We\'ll come to you. The marsh will slow everyone.'),
    ],
    outro: [
      N('Oriel', 'Thank you. That was arithmetic I could not have solved alone.'),
      N('Oriel', 'Queen Maribel knew she was dying, and she knew Duke Ansel wanted the river towns. So she tore the Crown Charter in three, and sent each piece away with someone she trusted.'),
      N('Oriel', 'Gast\'s piece hid in Marrowford. The second went to the Ironvale surveyors. The third stayed in the Archive, under the Duke\'s own nose.'),
      N('Rowan', 'And with all three?'),
      N('Oriel', 'Read aloud at the Spring Moot, the charter stands, and no forged decree can unmake it. Without it, the steward Corvin Hale will have the Duke seal a writ that hands him every town on the river.'),
      N('Teodor', 'Then Ironvale. Will you come?'),
      N('Oriel', 'I\'ve been running for nine years. I would very much like to walk in the other direction for a while.'),
    ],
    reward: { gil: 1400, items: ['linenRobe', 'strongTonic', 'emberFeather'] },
    joins: 'oriel',
  },
  {
    id: 'ironvale', chapter: 2, location: 'ironvale', title: 'Ironvale Mine', map: 'ironvale', objective: 'rout',
    goal: 'Drive the Duke\'s soldiers from the mine.',
    start: [[4, 11], [5, 11], [6, 11], [7, 11], [5, 10]],
    enemies: [
      { name: 'Ducal Sergeant', gender: 'male', job: 'vanguard', level: 7, rel: 0, x: 5, y: 6 },
      { name: 'Ducal Soldier', gender: 'female', job: 'vanguard', level: 6, rel: -1, x: 8, y: 6 },
      { name: 'Ducal Archer', gender: 'male', job: 'ranger', level: 6, rel: -1, x: 2, y: 3 },
      { name: 'Ducal Archer', gender: 'female', job: 'ranger', level: 6, rel: -2, x: 9, y: 3 },
      { name: 'Ducal Evoker', gender: 'male', job: 'evoker', level: 6, rel: -2, x: 6, y: 1, faith: 60 },
      { name: 'Ducal Cleric', gender: 'female', job: 'cleric', level: 6, rel: -2, x: 5, y: 2, faith: 60 },
    ],
    intro: [
      N(NARR, 'The Ironvale workings climb the hillside in broad stone steps. The Duke\'s banner already hangs over the mine mouth.'),
      N('Oriel', 'The surveyors kept their records in a vault behind the old lift. If the steward\'s men have found it, we are too late.'),
      N('Ilse', 'They haven\'t found it. They\'re still digging in the wrong place. Very loudly.'),
      N('Rowan', 'Then let\'s interrupt them. Every terrace they hold is a step they shoot down from. Climb fast.'),
    ],
    outro: [
      N('Teodor', 'Here, behind the lift wheel. A lead box, sealed with wax.'),
      N('Oriel', 'The second piece. "...and no writ, decree or seal shall revoke these liberties save by the whole Moot assembled..."'),
      N('Mara', 'There\'s a dispatch on the sergeant. Orders from Vell: "The Oathguard will march on Marrowford by the Highmoor road. The town is to be made an example." Signed with the Duke\'s seal.'),
      N('Rowan', 'Made an example. They\'re going to burn it.'),
      N('Oriel', 'The Oathguard are the Duke\'s sworn knights. Captain Sera Voss leads them. She is said to be honest. That is what worries me.'),
      N('Rowan', 'Then we hold the pass.'),
    ],
    reward: { gil: 1800, items: ['silverSword', 'powerBand', 'charterIron', 'sealedDispatch'] },
  },
  {
    id: 'highmoor', chapter: 2, location: 'highmoor', title: 'Highmoor Pass', map: 'highmoor', objective: 'leader',
    goal: 'Defeat Captain Sera Voss.',
    start: [[0, 4], [0, 5], [0, 6], [1, 5], [1, 6]],
    enemies: [
      { name: 'Sera Voss', gender: 'female', job: 'oathknight', level: 8, rel: 0, gear: 1, equip: { rh: 'oathblade' }, x: 10, y: 5, brave: 75, faith: 60, leader: true },
      { name: 'Oathguard', gender: 'male', job: 'vanguard', level: 7, rel: -2, x: 9, y: 4 },
      { name: 'Oathguard', gender: 'female', job: 'vanguard', level: 7, rel: -2, x: 9, y: 7 },
      { name: 'Oathguard Lancer', gender: 'male', job: 'skylancer', level: 7, rel: -2, x: 10, y: 1 },
      { name: 'Oathguard Chaplain', gender: 'female', job: 'cleric', level: 7, rel: -2, x: 11, y: 6, faith: 65 },
    ],
    intro: [
      N(NARR, 'Snow on the Highmoor road, and on it, the white cloaks of the Oathguard.'),
      N('Sera', 'Stand aside, sellswords. I have orders to bring Marrowford under the Duke\'s protection.'),
      N('Rowan', 'Protection? Your dispatch says "make an example."'),
      N('Sera', 'My orders say no such thing. I would not carry such orders. Stand aside, or I will move you.'),
      N('Oriel', 'She believes it. Which means someone gave her different orders than the ones they gave the sergeant.'),
      N('Rowan', 'We can\'t talk her down while she has a sword out. Beat her, and then make her listen.'),
    ],
    outro: [
      N('Sera', 'Hold. Hold! Oathguard, lower your arms.'),
      N('Rowan', 'Read this. It was on the Ironvale sergeant.'),
      N('Sera', '...That is the Duke\'s seal. But Duke Ansel has not left his bed in a year. His steward keeps the seal.'),
      N('Sera', 'I swore to protect the people of this duchy. Not to burn them for Corvin Hale. Captain Rowan, the Oathguard will turn home. I will not.'),
      N('Teodor', 'Is that a yes to joining us?'),
      N('Sera', 'It is a yes to hanging the steward by his own ledgers. Close enough.'),
    ],
    reward: { gil: 2200, items: ['wizardCape', 'grandTonic'] },
    joins: 'sera',
  },
  {
    id: 'market', chapter: 3, location: 'vell', title: 'Vell Lower Market', map: 'vell', objective: 'rout',
    goal: 'Beat back the steward\'s hired blades.',
    start: [[4, 10], [5, 10], [6, 10], [7, 10], [5, 8]],
    enemies: [
      { name: 'Hired Blade', gender: 'male', job: 'rogue', level: 8, rel: -2, x: 3, y: 2 },
      { name: 'Hired Blade', gender: 'female', job: 'brawler', level: 8, rel: -2, x: 8, y: 2 },
      { name: 'Hired Lancer', gender: 'male', job: 'skylancer', level: 8, rel: -2, x: 6, y: 1 },
      { name: 'Hired Archer', gender: 'female', job: 'ranger', level: 8, rel: -2, x: 1, y: 0 },
      { name: 'Hired Evoker', gender: 'male', job: 'evoker', level: 8, rel: -2, x: 10, y: 4, faith: 60 },
    ],
    intro: [
      N(NARR, 'Vell, the Duke\'s city. The company slips in through the lower market at the hour when the stalls close.'),
      N('Sera', 'The Archive is beyond the upper ward. If we are quiet, we can reach it by morning.'),
      N('Ilse', 'We are not going to be quiet. Rooftops, Rowan. Someone sold us out.'),
      N('Corvin', 'Ah. The sellsword captain, the runaway archivist, and my own captain of the guard. What a tidy set.'),
      N('Corvin', 'I am Corvin Hale, steward of Vell, and I do so dislike loose ends. Gentlemen, ladies: whoever brings me that satchel may name their price.'),
      N('Rowan', 'He\'s gone. His blades aren\'t. Back to back, everyone.'),
    ],
    outro: [
      N('Mara', 'They\'ll come back with more. We don\'t have long.'),
      N('Sera', 'The steward has run the duchy for a year in a sick man\'s name. If the third piece is still in the Archive, he\'ll have set his wardens on it.'),
      N('Oriel', 'Warden Isolde Mercer. She was my apprentice. She chose a master who paid better.'),
      N('Rowan', 'Then tonight we visit the Archive.'),
    ],
    reward: { gil: 2600, items: ['coralBlade', 'swiftBoots'] },
  },
  {
    id: 'archive', chapter: 3, location: 'archive', title: 'Archive of Vell', map: 'archive', objective: 'leader',
    goal: 'Defeat Warden Isolde Mercer.',
    start: [[4, 11], [5, 11], [6, 11], [7, 11], [5, 10]],
    enemies: [
      { name: 'Isolde Mercer', gender: 'female', job: 'conjurer', level: 9, rel: 0, gear: 2, x: 6, y: 0, faith: 70, leader: true },
      { name: 'Archive Warden', gender: 'male', job: 'vanguard', level: 9, rel: -2, x: 3, y: 5 },
      { name: 'Archive Warden', gender: 'female', job: 'vanguard', level: 9, rel: -2, x: 8, y: 6 },
      { name: 'Archive Seer', gender: 'male', job: 'seer', level: 9, rel: -2, x: 2, y: 1, faith: 65 },
      { name: 'Archive Chronomancer', gender: 'female', job: 'chronomancer', level: 9, rel: -2, x: 9, y: 1, faith: 65 },
      { name: 'Archive Rogue', gender: 'male', job: 'rogue', level: 9, rel: -2, x: 0, y: 6 },
    ],
    intro: [
      N(NARR, 'Shelves taller than men, lit by a single lantern on the reading gallery. Isolde Mercer is waiting there.'),
      N('Isolde', 'Hello, Oriel. You taught me that every record has a price. Corvin simply paid it.'),
      N('Oriel', 'I taught you that every record has a reader. You\'ve forgotten who they are for.'),
      N('Isolde', 'The third piece is behind me. Come and read it, if you can reach it.'),
      N('Sera', 'The stacks are high. Climb them and she has no shelter.'),
    ],
    outro: [
      N('Isolde', 'Take it, then. It\'s only paper.'),
      N('Oriel', 'It was never only paper. That was always the point.'),
      N('Oriel', 'All three. "...given under Our hand, that the river shall be free so long as it runs." Maribel\'s own words.'),
      N('Isolde', 'You\'re too late anyway. Corvin took the Duke to Greywater. He\'ll have him seal the writ at dawn, before the Moot can sit.'),
      N('Rowan', 'A writ sealed by a dying man\'s hand, held by his steward. Then we go to Greywater, and we end this.'),
    ],
    reward: { gil: 3000, items: ['sorcererRobe', 'grandTonic', 'charterArchive'] },
  },
  {
    id: 'greywater', chapter: 3, location: 'greywater', title: 'Greywater Keep', map: 'greywater', objective: 'leader',
    goal: 'Defeat Corvin Hale.',
    start: [[3, 11], [4, 11], [5, 11], [6, 11], [7, 11]],
    enemies: [
      { name: 'Corvin Hale', gender: 'male', job: 'chronomancer', level: 11, rel: 1, gear: 2, x: 5, y: 0, faith: 75, brave: 60, leader: true },
      { name: 'Keep Guard', gender: 'male', job: 'vanguard', level: 10, rel: -1, x: 4, y: 5 },
      { name: 'Keep Guard', gender: 'female', job: 'vanguard', level: 10, rel: -1, x: 7, y: 5 },
      { name: 'Wall Archer', gender: 'male', job: 'ranger', level: 10, rel: -2, x: 1, y: 8 },
      { name: 'Wall Archer', gender: 'female', job: 'ranger', level: 10, rel: -2, x: 10, y: 8 },
      { name: 'Keep Evoker', gender: 'female', job: 'evoker', level: 10, rel: -2, x: 3, y: 2, faith: 65 },
    ],
    intro: [
      N(NARR, 'Greywater Keep at first light. Black water, one drawbridge, and archers already on the wall.'),
      N('Corvin', 'Persistent. I do admire it in an employee. Captain Voss, you were an employee once.'),
      N('Sera', 'I was sworn to the duchy. You are not the duchy.'),
      N('Corvin', 'I am everything the duchy has had for a year. Ansel signs what I place in front of him. Today he signs away the river.'),
      N('Rowan', 'Not today. Through the gate, everyone. Corvin first. The rest will stop when he does.'),
    ],
    outro: [
      N('Corvin', 'You... think a scrap of parchment stops anything? There will be another steward. Another writ.'),
      N('Oriel', 'Perhaps. And there will be another archivist, and another reading. That is how it works.'),
      N(NARR, 'In the keep\'s high room, Duke Ansel, grey and thin, listens as Oriel reads the Crown Charter aloud. When she finishes he asks for the forged writ, and with shaking hands, feeds it to the fire.'),
      N(NARR, 'At the Spring Moot, the charter is read again, to every reeve on the river. Hollis cries, and denies it.'),
      N('Teodor', 'So. What now, captain?'),
      N('Rowan', 'Now? Now the Ashfall Company goes back to work. The roads are still full of trouble, and we\'re still the people you hire for it.'),
      N(NARR, 'The End. (The valley stays open: patrol cleared lands and keep training the company.)'),
    ],
    reward: { gil: 5000, items: ['angelRing', 'stewardSeal'] },
  },
];
export const BATTLE = Object.fromEntries(BATTLES.map((b) => [b.id, b])) as Record<string, StoryBattle>;

/** The next story battle, or null once the campaign is finished. */
export const nextBattle = (done: string[]) => BATTLES.find((b) => !done.includes(b.id)) ?? null;

/** Locations shown on the world map: everywhere a won battle took place, plus the next one, plus towns on the way. */
export function revealed(done: string[]): Set<string> {
  const out = new Set<string>(['ashfall']);
  for (const b of BATTLES) if (done.includes(b.id)) out.add(b.location);
  const next = nextBattle(done);
  if (next) out.add(next.location);
  if (done.includes('bridge')) out.add('marrowford');
  if (done.includes('ironvale')) out.add('vell');
  return out;
}

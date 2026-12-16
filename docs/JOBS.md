# Jobs and abilities: reference mapping

Every job and ability mirrors a classic-tactics counterpart in mechanics
(growth constants, multipliers, Move/Jump/C-Ev, unlock requirements, JP
costs, MP, charge speed, range, area, formula constants). Names, flavor and
art are original. This file is the developer cross-reference; it does not
appear in the game.

## Jobs

| Shattered Crown | Mirrors | Command | Unlock |
|---|---|---|---|
| Recruit | Squire | Fundaments | — |
| Apothecary | Chemist | Remedies | — |
| Vanguard | Knight | Sundering | Recruit 2 |
| Ranger | Archer | Draw | Recruit 2 |
| Brawler | Monk | Fistcraft | Vanguard 3 |
| Cleric | Priest / White Mage | Benedictions | Apothecary 2 |
| Evoker | Wizard / Black Mage | Evocation | Apothecary 2 |
| Rogue | Thief | Pilfer | Ranger 3 |
| Chronomancer | Time Mage | Chronomancy | Evoker 3 |
| Seer | Oracle / Mystic | Omens | Cleric 3 |
| Envoy | Mediator / Orator | Parley | Seer 3 |
| Conjurer | Summoner | Conjure | Chronomancer 3 |
| Wayshaper | Geomancer | Terrain | Brawler 4 |
| Skylancer | Lancer / Dragoon | Leap | Rogue 4 |
| Bladesworn | Samurai | Unsheathe | Vanguard 4, Brawler 5, Skylancer 2 |
| Shadowblade | Ninja | Hurl | Ranger 4, Rogue 5, Wayshaper 2 |
| Numerist | Calculator / Arithmetician | Reckoning | Cleric 5, Evoker 5, Chronomancer 4, Seer 4 |
| Troubadour (male) | Bard | Ballad | Conjurer 5, Envoy 5 |
| Dervish (female) | Dancer | Dance | Wayshaper 5, Skylancer 5 |
| Mirror | Mime | Echo | Recruit 8, Apothecary 8, Wayshaper 5, Skylancer 5, Conjurer 5, Envoy 5 |

All 20 jobs have their kits. Mirror learns nothing: it copies every
ally's action automatically, free of MP and items.

### Story-only job

- **Oathknight** (Sera Voss) mirrors the reference game's holy-knight role: knight-sword user whose five arts deal weapon damage at range 2–4 with a 40% binding status (Stillward Edge = Stop, Verdict Blade = Doom, Sundered Vow = 20% instant KO, Storm Oath = lightning + Silence, Dawnbreak = holy + Confuse). Innate, never unlocked by others.

## Ability name mapping (implemented kits)

- **Fundaments**: Focus = Accumulate, Shoulder Rush = Dash, Stone Toss = Throw Stone, First Aid = Heal, Rally = Tailwind/Yell, Hearten = Cheer Up/Steel; Counter Rush = Counter Tackle, JP Boost = Gained JP Up, Axe Training = Equip Axe, Stride +1 = Move +1.
- **Remedies**: Tonic/Strong/Grand Tonic = Potion/Hi/X-Potion, Mana/Strong Draught = Ether/Hi-Ether, Panacea = Elixir, Antivenom = Antidote, Clearsight Drops = Eye Drop, Voice Leaf = Echo Herbs, Trueform Balm = Maiden's Kiss, Cure-All = Remedy, Ember Feather = Phoenix Down; Auto-Tonic = Auto Potion, Long Throw = Throw Item, Maintenance, Scavenger = Move-Find Item.
- **Sundering**: Hamstring = Speed Break, Crush Arm = Power Break, Crush Mind = Mind Break, Sap Mana = Magic Break; Parry = Weapon Guard, Shield/Armor Training = Equip Shield/Armor.
- **Draw**: Draw +1…+20 = Charge +1…+20; Quickening = Speed Save, Arrow Catch = Arrow Guard, Concentration = Concentrate, Crossbow Training = Equip Crossbow, Leap +1 = Jump +1.
- **Fistcraft**: Cyclone = Spin Fist, Flurry = Repeating Fist, Qi Wave = Wave Fist, Ground Split = Earth Slash, Death Touch = Secret Fist, Cleansing Palm = Stigma Magic, Breath of Life = Chakra, Rouse = Revive; Riposte = Counter, Last Breath = HP Restore, Iron Fists = Martial Arts, Stride Mending = Move-HP Up.
- **Benedictions**: Mend → Sanctified Mend = Cure → Curaja, Rekindle/Full Rekindle = Raise/Arise, Vigor = Regen, Ward = Protect, Aegis = Shell, Purify = Esuna, Radiance = Holy; Second Wind = Regenerator, Spellguard = Magic Defend Up, Stride Focus = Move-MP Up.
- **Evocation**: Cinder/Blaze/Inferno/Conflagration = Fire 1–4, Spark/Thunder/Stormcall/Skyfury = Bolt 1–4, Frost/Rime/Glacier/Hailstorm = Ice 1–4, Venom = Poison, Croak = Toad, Doom Word = Death, Nova = Flare; Spell Echo = MP-restoring reaction, Spellpower = Magic Attack Up.

- **Pilfer**: Pilfer Coin = Steal Gil, Steal Heart, Lift Shield/Weapon = Steal Shield/Weapon, Steal Experience = Steal EXP; Coin Snatch = Gil Snatcher, Quick Hands = Sticky Fingers, Treasure Sense = Secret Hunt (as coin), Poach = Secret Hunt (as poaching), Stride/Leap +2 = Move/Jump +2.
- **Chronomancy**: Accelerate/Mass = Haste/Haste 2, Decelerate/Mass = Slow/Slow 2, Stasis = Stop, Anchor = Don't Move, Levitate = Float, Mirrorward = Reflect, Hasten Turn = Quick, Gravity Well/Crushing Gravity = Demi/Demi 2, Starfall = Meteor; Last Instant = Critical Quick, Mana Shield = MP Switch, Quick Cast = Short Charge, Blink = Teleport, Hover = Float.
- **Omens**: Veil Sight = Blind, Siphon Mind = Spell Absorb, Siphon Life = Life Drain, Kindle Faith = Pray Faith, Seed Doubt = Doubt Faith, Hush = Silence Song, Frenzy = Blind Rage, Fox Whisper = Foxbird, Bewilder = Confusion Song, Unravel = Dispel Magic, Bind = Paralyze, Slumber = Sleep, Stone Gaze = Petrify; Mana Siphon = Absorb Used MP, Bulwark = Defense UP.
- **Parley**: Invite = Invitation, Cajole = Persuade, Flatter = Praise, Intimidate = Threaten, Exhort = Preach, Disenchant = Solution, Condemn = Death Sentence, Bargain = Negotiate, Provoke = Insult, Lullaby = Mimic Darlavon; Firm Grip = Finger Guard, Firearm Training = Equip Gun, Beast Tongue = Monster Talk, Tame = Train, Beastmaster = Monster Skill. See `docs/MONSTERS.md`.
- **Conjure**: Lantern Sprite = Moogle, Frostmaiden = Shiva, Thunderhorn = Ramuh, Cinder Djinn = Ifrit, Earthshaker = Titan, Stone Warden = Golem (as party Protect), Gem Fox = Carbuncle, Dread Wyrm = Bahamut, Pale Huntsman = Odin, Tidecoil = Leviathan, Magma Newt = Salamander, Hush Sylph = Silf, Dawn Fae = Fairy, Grave Lord = Lich, Titan Eye = Cyclops; Thrift = Half of MP.
- **Terrain**: Thornwhip = Hell Ivy, Shearwind = Kamaitachi, Gale = Gusty Wind, Sinkhole = Pitfall, Tremor = Local Quake, Stone Shape = Carve Model, Grit Storm = Sand Storm, Mire = Quicksand, Torrent = Water Ball, Whiteout = Blizzard; Earthen Reply = Counter Flood, Might = Attack UP, Surefoot = Any Ground.
- **Leap**: Reach 2–8 = Horizontal Jump, Height 2–8 = Vertical Jump; Wyrm Spirit = Dragon Spirit, Polearm Training = Equip Spear, Skystep = Ignore Height.
- **Unsheathe**: Crimson Oath, Iron Vow, Gravetide, Mercy Edge, Cloudcleaver, Twin Ward, Wailing Blade, Long Reach, Dawnbringer, Final Verdict = the ten Draw Out blades in order; Catch Blade = Blade Grasp, Two-Handed Grip = Two Hands, Water Stride = Walk on Water.
- **Hurl**: Star/Fangstar/Moonstar = Shuriken tiers, Firebomb/Frostbomb/Stormbomb = elemental balls; Vanish Step = Abandon, Twin Fangs = Two Swords.
- **Reckoning**: Gauge: Charge/Level/Experience/Height = CT/Level/Exp/Height, Factor: Prime/5/4/3; Even Split = Damage Split, EXP Boost = Gained EXP Up, Stride +3 = Move +3.
- **Ballad**: Ballad of Life = Life Song, Ballad of Mana = Angel Song, Swift Refrain = Cheer Song, War Chant = Battle Song, Arcane Air = Magic Song, Wordless Hymn = Nameless Song; Muse's Spark = MA Save, Wingstep = Fly.
- **Dance**: Hex Dance = Witch Hunt, Blade Dance = Wiznaibus, Leaden Steps = Slow Dance, Wilting Reel = Polka, Dulling Waltz = Disillusion, Wordless Dance = Nameless Dance, Final Step = Last Dance; Adrenaline = PA Save.

### Simplified for now (revisit with more maps)

- Long Reach is a range-4 burst instead of a line.
- Water and swamp are one depth: wading in ends the move (Surefoot, Water Stride, Float and flight ignore it). Deeper water and lava are not used yet.
- Crystallized units are restored after battle; there is no permanent loss yet.
- Stone Warden grants Protect instead of absorbing a damage pool; Treasure Sense adds coin instead of finding hidden items.
- Petrified units count as defeated. Charm wears off after a while or when the unit takes damage.

## Formula confidence

Implemented from published references and checked by tests: CT clock and
turn costs, weapon damage by type, magic damage/heal (MA × Q × Faith × Faith),
Faith-based status hit, facing evasion, zodiac multipliers, job-level JP
thresholds, JP per action and spillover, raw-stat model and growth.

**Still to verify against the Battle Mechanics Guide** (written from memory
and marked here so they're easy to correct in `src/engine/effects.ts`):
Dash/Throw Stone damage, Fistcraft damage formulas, Sunder hit rates and
amounts, status durations, Sleep/Frog damage bonus, critical-hit formula,
and some JP costs and spell charge speeds. The newer kits add more items
to check: Steal hit rates (Speed + Y), Leap charge time (50 / Speed), song
and dance amounts, Blade Dance/Hex Dance damage, Terrain status chance
(25%) and Draw Out damage (MA × Q).

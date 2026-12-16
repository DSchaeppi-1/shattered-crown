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

Ability kits implemented so far: Recruit, Apothecary, Vanguard (stat
sunders; gear breaks come with equipment), Ranger, Brawler, Cleric, Evoker.
The other 13 jobs have stats and unlocks, and their kits come next.

## Ability name mapping (implemented kits)

- **Fundaments**: Focus = Accumulate, Shoulder Rush = Dash, Stone Toss = Throw Stone, First Aid = Heal, Rally = Tailwind/Yell, Hearten = Cheer Up/Steel; Counter Rush = Counter Tackle, JP Boost = Gained JP Up, Axe Training = Equip Axe, Stride +1 = Move +1.
- **Remedies**: Tonic/Strong/Grand Tonic = Potion/Hi/X-Potion, Mana/Strong Draught = Ether/Hi-Ether, Panacea = Elixir, Antivenom = Antidote, Clearsight Drops = Eye Drop, Voice Leaf = Echo Herbs, Trueform Balm = Maiden's Kiss, Cure-All = Remedy, Ember Feather = Phoenix Down; Auto-Tonic = Auto Potion, Long Throw = Throw Item, Maintenance, Scavenger = Move-Find Item.
- **Sundering**: Hamstring = Speed Break, Crush Arm = Power Break, Crush Mind = Mind Break, Sap Mana = Magic Break; Parry = Weapon Guard, Shield/Armor Training = Equip Shield/Armor.
- **Draw**: Draw +1…+20 = Charge +1…+20; Quickening = Speed Save, Arrow Catch = Arrow Guard, Concentration = Concentrate, Crossbow Training = Equip Crossbow, Leap +1 = Jump +1.
- **Fistcraft**: Cyclone = Spin Fist, Flurry = Repeating Fist, Qi Wave = Wave Fist, Ground Split = Earth Slash, Death Touch = Secret Fist, Cleansing Palm = Stigma Magic, Breath of Life = Chakra, Rouse = Revive; Riposte = Counter, Last Breath = HP Restore, Iron Fists = Martial Arts, Stride Mending = Move-HP Up.
- **Benedictions**: Mend → Sanctified Mend = Cure → Curaja, Rekindle/Full Rekindle = Raise/Arise, Vigor = Regen, Ward = Protect, Aegis = Shell, Purify = Esuna, Radiance = Holy; Second Wind = Regenerator, Spellguard = Magic Defend Up, Stride Focus = Move-MP Up.
- **Evocation**: Cinder/Blaze/Inferno/Conflagration = Fire 1–4, Spark/Thunder/Stormcall/Skyfury = Bolt 1–4, Frost/Rime/Glacier/Hailstorm = Ice 1–4, Venom = Poison, Croak = Toad, Doom Word = Death, Nova = Flare; Spell Echo = MP-restoring reaction, Spellpower = Magic Attack Up.

## Formula confidence

Implemented from published references and checked by tests: CT clock and
turn costs, weapon damage by type, magic damage/heal (MA × Q × Faith × Faith),
Faith-based status hit, facing evasion, zodiac multipliers, job-level JP
thresholds, JP per action and spillover, raw-stat model and growth.

**Still to verify against the Battle Mechanics Guide** (written from memory
and marked here so they're easy to correct in `src/engine/effects.ts`):
Dash/Throw Stone damage, Fistcraft damage formulas, Sunder hit rates and
amounts, status durations, Sleep/Frog damage bonus, critical-hit formula,
and some JP costs and spell charge speeds.

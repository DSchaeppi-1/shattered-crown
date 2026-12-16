# Monsters and poaching: reference mapping

Monsters mirror the reference game's monster rules with original names, art
and skill names. Data: `src/data/monsters.ts`. Rules: `src/engine/battle.ts`
and `src/engine/character.ts`. Tests: `tests/monsters.test.ts`.

## Rules

- **A species is a job.** Monsters never change jobs, learn abilities or wear
  gear. They fight bare-handed (PA × Brave/100 × PA) and know their skills from
  birth. Raw stats start from the monster ranges (HP 573440+, MP 98304+,
  Speed/PA/MA 81920) and grow with the species' own constants. Gender is
  "monster", so zodiac "best" compatibility is inverted.
- **Beast skill (Monster Skill).** Each species has one extra skill that only
  appears while an adjacent ally has the Envoy support **Beastmaster** (200 JP).
- **Talking to monsters.** Parley abilities miss monsters unless the Envoy has
  **Beast Tongue** (Monster Talk). Invite works on a monster only with **Tame**
  (Train, 450 JP); an invited monster joins the company.
- **Poach** (Rogue support, 200 JP; mirrors Secret Hunt/Poach). A monster
  finished off by a poacher leaves no body or crystal. Its common item (7 in 8)
  or rare item (1 in 8) goes to the **Poachers' Den**, a tab in town shops where
  poached goods are sold. Goods with no list price sell for 30,000.
- **Undead** (the Ossuar family). Heals, recovery items, Chakra and Regen hurt
  them. When their death count runs out they have a 50% chance to rise with full
  HP instead of crystallizing.
- **Eggs.** After a victory, each monster in the company has an 8% chance
  (one egg per battle at most, company under 16) to lay an egg. It hatches as
  its family's tier 1 (85%), tier 2 (12%) or tier 3 (3%).
- **Encounters.** Patrols on fields where monsters roam are a monster pack
  about half the time. The tier follows the party's level: under 10 is tier 1,
  10 to 24 is tier 2, 25 and up is tier 3. About one in seven members of a pack
  is a tier higher.

## Families

| Family | Mirrors | Species (tier 1 / 2 / 3) | Traits |
|---|---|---|---|
| Strider | Chocobo | Plumed / Dusk / Ember Strider | Move 6, Jump 4 |
| Gremlin | Goblin | Gremlin / Grave Gremlin / Gremlin Chief | |
| Cinderling | Bomb | Cinderling / Cindermaw / Pyre Cinder | Float, absorbs fire, weak to water and ice |
| Prowler | Panther | Prowler / Duskpaw / Bloodcat | Move 4, Jump 4 |
| Ossuar | Skeleton | Rattlebones / Bone Reaver / Bonelord | Undead, absorbs dark, weak to holy and fire |
| Gazer | Floating eye | Gazer / Dread Gazer / Plaguewatch | Flies, weak to wind |
| Bloatroot | Malboro | Bloatroot / Gorgeroot / Elder Bloatroot | Weak to fire, halves water |
| Wyrm | Dragon | Ashwyrm / Frostwyrm / Stormwyrm | Each breed absorbs its breath's element |

## Skill mapping

- **Strider**: Beak Strike = Choco Attack, Down Balm = Choco Cure, Clearing Call = Choco Esuna, Quill Volley = Choco Ball, Skyfall = Choco Meteor.
- **Gremlin**: Barrel In = Tackle, Whirl Fist = Turn Punch, Eye Rake = Eye Gouge, Spite Punch = Goblin Punch (damage = HP lost), Gnaw = Mutilate.
- **Cinderling**: Scorch Bite = Bite, Flame Spit = Flame Attack, Cinder Ring = Spark, Burst = Self-Destruct (damage = its current HP; it falls).
- **Prowler**: Rake = Claw, Pounce = Cat Kick, Venom Nail = Poison Nail, Bloodlet = Blood Suck (as a drain).
- **Ossuar**: Bone Cleave = attack, Storm/Tide/Rime/Gale Soul = Thunder/Aqua/Ice/Wind Soul.
- **Gazer**: Wingbeat = Wing Attack, Dread Look = Look of Fright, Binding Look = Look of Devil, Death Omen = Death Sentence, Ruin Ring = Circle.
- **Bloatroot**: Tendril Lash = Tentacle, Sap Coat = Goo, Rot Breath = Bad Breath, Spore Cloud = Morbol Virus.
- **Wyrm**: Wyrm Charge = Dash, Tail Sweep = Tail Swing, Ember/Hoar/Storm Breath = Fire/Ice/Thunder Breath.

## Simplified for now

- Rot Breath gives one random ailment per target, not several at once.
- Breaths hit a small area, not a line.
- Spore Cloud poisons and slows; there is no zombie status yet.
- Monsters cannot be ridden, and they don't upgrade between tiers in the company.

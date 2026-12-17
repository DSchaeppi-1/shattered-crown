# Item art QA

Automatic checks with CLIP ViT-L/14 (`scripts/art/judge.py`). **47 / 209 pass.**

- identity: the intended object ranks in the top 3 of all item nouns
- one: probability of a single object >= 0.7 (against two, three or a set)
- power: tier 0-1 must look plain (ornament <= 1.5); tier 7 must look magical (grandeur >= 2.0); tier 8-9 god-given (grandeur >= 2.5). Tiers 2-6 sit in between and are only measured.

| item | tier | object | rank (top guess) | single | ornament | grandeur | result |
|---|---|---|---|---|---|---|---|
| magicBand | 6 | arcane gauntlet glove | 2 (shield) | 0.97 | +0.0 | +2.5 | pass |
| bambooPole | 2 | bamboo fighting pole | 1 (bamboo fighting pole) | 0.10 | +0.0 | +5.2 | REVIEW: one |
| barbute | 2 | barbute helmet | 70 (dagger) | 0.65 | +0.0 | +3.7 | REVIEW: identity |
| blackHood | 5 | black cloth hood | 55 (dagger) | 0.97 | +0.0 | +7.3 | REVIEW: identity |
| rubberSuit | 7 | black fitted bodysuit | 93 (potion flask with blue liquid) | 0.92 | +0.0 | +4.0 | REVIEW: identity |
| nightGarb | 6 | black ninja garb | 75 (shield) | 0.99 | +0.0 | +2.7 | REVIEW: identity |
| brigandine | 3 | brigandine armor vest | 19 (mirror-polished armor cuirass) | 0.99 | +0.0 | +2.5 | REVIEW: identity |
| bronzeMail | 1 | bronze armor cuirass | 2 (shield) | 0.16 | -1.4 | +2.6 | REVIEW: one |
| featherCap | 0 | cap with a feather plume | 4 (rogue cap) | 0.33 | +0.0 | +4.4 | REVIEW: one, power |
| flashCap | 6 | cap with a lightning feather | 27 (forbidden spell tome book) | 0.97 | +0.0 | +3.8 | REVIEW: identity |
| chainMail | 1 | chain mail shirt | 37 (mirror-polished armor cuirass) | 0.83 | +0.0 | -2.2 | pass |
| chainVest | 1 | chain mail vest | 33 (tarnished silver locket on a chain) | 0.94 | +0.0 | +7.1 | REVIEW: identity, power |
| shortCape | 0 | cloth cape with a clasp | 4 (forbidden spell tome book) | 0.90 | -5.8 | +1.6 | REVIEW: identity |
| leatherCape | 1 | cloth cape with a clasp | 6 (thick spell book) | 0.93 | -3.9 | +0.6 | REVIEW: identity |
| wizardCape | 2 | cloth cape with a clasp | 31 (elixir flask with golden liquid) | 0.93 | -8.4 | -1.7 | REVIEW: identity |
| elfCape | 4 | cloth cape with a clasp | 36 (cap with a feather plume) | 0.97 | -2.2 | +1.5 | REVIEW: identity |
| featherCape | 6 | cloth cape with a clasp | 91 (clouded round crystal lens with an eye pupil) | 0.90 | +0.0 | -0.0 | REVIEW: identity |
| headband | 2 | cloth headband | 62 (dagger) | 0.99 | +0.0 | +0.7 | REVIEW: identity |
| tunic | 0 | cloth tunic | 7 (shield) | 1.00 | +0.0 | +1.2 | REVIEW: identity, power |
| moonstar | 4 | crescent-bladed throwing star | 47 (elixir flask with golden liquid) | 0.25 | +0.0 | +7.0 | REVIEW: identity, one |
| gloomBow | 1 | crossbow | 15 (shield) | 0.62 | +0.0 | +7.3 | REVIEW: identity, power |
| crossbow | 2 | crossbow | 1 (crossbow) | 0.93 | -2.7 | -0.1 | pass |
| venomBow | 3 | crossbow | 2 (small hand crossbow) | 0.93 | +0.0 | +2.7 | pass |
| huntBow | 4 | crossbow | 2 (golden harp) | 0.03 | +0.0 | +3.8 | REVIEW: one |
| siegeBow | 6 | crossbow | 1 (crossbow) | 0.52 | +0.0 | +4.0 | pass |
| dirk | 0 | dagger | 1 (dagger) | 0.97 | +0.0 | -4.1 | pass |
| gloomKnife | 1 | dagger | 1 (dagger) | 0.38 | +0.0 | -1.1 | REVIEW: one |
| silverKnife | 1 | dagger | 1 (dagger) | 0.05 | +0.0 | -4.4 | REVIEW: one |
| hushKnife | 2 | dagger | 2 (great two-handed axe) | 0.64 | +0.0 | -1.8 | pass |
| platinDagger | 2 | dagger | 1 (dagger) | 0.97 | +0.0 | -2.2 | pass |
| parryingDagger | 3 | dagger | 1 (dagger) | 0.16 | +0.0 | -0.9 | REVIEW: one |
| starmetalKnife | 4 | dagger | 2 (shield) | 0.91 | +0.0 | -0.9 | pass |
| widowKnife | 5 | dagger | 1 (dagger) | 0.58 | +0.0 | -0.4 | pass |
| zephyrKnife | 6 | dagger | 1 (dagger) | 0.30 | +0.0 | -4.3 | REVIEW: one |
| adamantVest | 2 | dark metal scale vest | 95 (shield) | 1.00 | +0.0 | +5.2 | REVIEW: identity |
| diamondBangle | 3 | diamond bangle bracelet | 19 (clouded round crystal lens with an eye pupil) | 0.97 | +3.8 | +3.3 | REVIEW: identity |
| panacea | 9 | elixir flask with golden liquid | 6 (potion bottle with blue liquid) | 0.95 | +0.0 | +3.1 | REVIEW: identity |
| flail | 1 | flail | 3 (twisted metal circlet) | 0.83 | +0.0 | +2.0 | REVIEW: power |
| flameLash | 3 | flail | 5 (dagger) | 0.11 | +0.0 | +4.7 | REVIEW: identity, one |
| morningstar | 4 | flail | 8 (iron war fan) | 0.10 | +0.0 | +4.0 | REVIEW: identity, one |
| scorpionFlail | 7 | flail | 21 (shield) | 0.74 | +0.0 | +4.1 | REVIEW: identity |
| silverGun | 4 | flintlock pistol | 1 (flintlock pistol) | 0.00 | +0.0 | +2.9 | REVIEW: one |
| stoneGun | 9 | flintlock pistol | 79 (shield) | 0.95 | +0.0 | +5.2 | REVIEW: identity |
| prowlerPelt | 0 | folded glossy black panther fur pelt | 64 (flail) | 0.26 | +0.0 | +4.2 | REVIEW: identity, one, power |
| forbiddenTome | 6 | forbidden spell tome book | 1 (forbidden spell tome book) | 0.17 | +0.0 | +3.2 | REVIEW: one |
| shuriken | 0 | four-pointed metal throwing star | 2 (serrated metal throwing star) | 0.99 | +0.0 | +6.4 | REVIEW: power |
| goldPin | 5 | golden hairpin | 8 (great helm with a cross visor) | 0.98 | +0.0 | -5.7 | REVIEW: identity |
| faeHarp | 7 | golden harp | 1 (golden harp) | 0.99 | +0.0 | -1.3 | REVIEW: power |
| crossHelm | 4 | great helm with a cross visor | 2 (metal helmet) | 0.99 | +0.0 | -1.7 | pass |
| oathblade | 2 | great knight sword | 3 (dagger) | 0.01 | +0.0 | +5.7 | REVIEW: one |
| bulwarkBlade | 6 | great knight sword | 2 (sword) | 0.98 | +0.0 | +4.7 | pass |
| dawnBlade | 9 | great knight sword | 2 (dagger) | 0.83 | +0.0 | +7.0 | pass |
| queensGuard | 9 | great knight sword | 3 (dagger) | 0.01 | +0.0 | +2.5 | REVIEW: one, power |
| greatAxe | 3 | great two-handed axe | 1 (great two-handed axe) | 0.03 | +0.0 | +3.1 | REVIEW: one |
| voiceLeaf | 0 | green herb leaf | 49 (potion bottle with blue liquid) | 0.01 | +0.0 | +5.7 | REVIEW: identity, one, power |
| greenCap | 3 | green ranger cap | 35 (pointed green goblin ear trophy) | 0.04 | +0.0 | -2.3 | REVIEW: identity, one |
| obelisk | 5 | heavy lance | 4 (dagger) | 0.04 | +0.0 | +4.0 | REVIEW: identity, one |
| ironFan | 4 | iron war fan | 46 (dagger) | 0.11 | +0.0 | +13.0 | REVIEW: identity, one |
| jewelChain | 9 | jeweled necklace | 1 (jeweled necklace) | 0.93 | +0.0 | +4.3 | pass |
| katCrimson | 2 | katana | 3 (dagger) | 0.02 | +0.0 | +4.7 | REVIEW: one |
| katIron | 2 | katana | 6 (sword) | 0.02 | +0.0 | +3.3 | REVIEW: identity, one |
| katGrave | 3 | katana | 10 (dagger) | 0.95 | +0.0 | +5.0 | REVIEW: identity |
| katMercy | 3 | katana | 7 (dagger) | 0.92 | +0.0 | +3.5 | REVIEW: identity |
| katCloud | 4 | katana | 4 (dagger) | 0.02 | +0.0 | +3.5 | REVIEW: identity, one |
| katTwin | 4 | katana | 16 (dagger) | 0.05 | +0.0 | +4.0 | REVIEW: identity, one |
| katLong | 5 | katana | 4 (ninja blade) | 0.89 | +0.0 | +3.1 | REVIEW: identity |
| katWail | 5 | katana | 2 (ninja blade) | 0.04 | +0.0 | +0.8 | REVIEW: one |
| katVerdict | 9 | katana | 4 (dagger) | 0.04 | +0.0 | +4.7 | REVIEW: identity, one |
| reaver | 5 | large battle axe | 3 (great two-handed axe) | 0.97 | +5.4 | +5.1 | pass |
| leatherMail | 0 | leather armor cuirass | 28 (shield) | 0.83 | +0.0 | +4.1 | REVIEW: identity, power |
| leatherCap | 0 | leather cap | 5 (metal helmet) | 0.89 | +0.0 | -2.4 | REVIEW: identity |
| leatherJerkin | 0 | leather jerkin | 30 (dark metal scale vest) | 0.63 | +0.0 | +1.7 | REVIEW: power |
| leatherVest | 1 | leather vest | 12 (mirror-polished armor cuirass) | 0.10 | +0.0 | -3.5 | REVIEW: identity, one |
| powerBand | 3 | leather wristband | 17 (one ring) | 0.86 | +0.5 | +2.6 | REVIEW: identity |
| beastLexicon | 3 | leather-bound bestiary book | 4 (thick spell book) | 0.28 | +0.0 | +4.4 | REVIEW: one |
| striderPlume | 0 | long colourful tail feather | 1 (long colourful tail feather) | 0.08 | +0.0 | +3.4 | REVIEW: one, power |
| muskPole | 3 | long fighting pole | 2 (long fighting staff pole) | 0.10 | +0.0 | +1.5 | REVIEW: one |
| monkeyPole | 5 | long fighting staff pole | 3 (magic rod) | 0.04 | +0.0 | +0.7 | REVIEW: one |
| cypressPole | 1 | long pole | 19 (longbow) | 0.01 | +0.0 | -2.1 | REVIEW: identity, one |
| linenRobe | 1 | long robe | 1 (long robe) | 0.58 | +0.0 | +0.6 | REVIEW: power |
| silkRobe | 2 | long robe | 79 (shield) | 0.42 | +0.0 | +3.6 | REVIEW: identity, one |
| sorcererRobe | 3 | long robe | 52 (dagger) | 0.66 | +0.0 | +5.8 | REVIEW: identity |
| chameleonRobe | 4 | long robe | 76 (shield) | 0.51 | +0.0 | +4.0 | REVIEW: identity |
| blackRobe | 5 | long robe | 12 (dagger) | 0.19 | +0.0 | +3.4 | REVIEW: identity, one |
| whiteRobe | 5 | long robe | 70 (shield) | 0.83 | +0.0 | +5.5 | REVIEW: identity |
| lightRobe | 6 | long robe | 63 (potion bottle with blue liquid) | 0.98 | +0.0 | +1.8 | REVIEW: identity |
| lordRobe | 7 | long robe | 31 (dagger) | 0.07 | +0.0 | +4.2 | REVIEW: identity, one |
| dragonSilk | 6 | long shimmering silk scarf | 21 (dagger) | 0.91 | +0.0 | -0.7 | REVIEW: identity |
| silkScarf | 3 | long silk scarf | 31 (dagger) | 0.97 | +0.0 | -2.7 | REVIEW: identity |
| cashmereScarf | 4 | long wool scarf | 11 (golden hairpin) | 0.88 | +0.0 | +1.6 | REVIEW: identity |
| ashBow | 0 | longbow | 10 (shield) | 0.01 | +0.0 | +4.3 | REVIEW: identity, one, power |
| silverBow | 1 | longbow | 16 (dagger) | 0.01 | +0.0 | +5.8 | REVIEW: identity, one, power |
| frostBow | 2 | longbow | 11 (great two-handed axe) | 0.11 | +0.0 | +4.8 | REVIEW: identity, one |
| stormBow | 2 | longbow | 28 (elixir flask with golden liquid) | 0.83 | +0.0 | +6.5 | REVIEW: identity |
| steelBow | 3 | longbow | 15 (dagger) | 0.52 | +0.0 | +6.2 | REVIEW: identity |
| galeBow | 4 | longbow | 12 (dagger) | 0.64 | +0.0 | +6.8 | REVIEW: identity |
| hawkBow | 6 | longbow | 28 (dagger) | 0.02 | +0.0 | +6.2 | REVIEW: identity, one |
| emberRod | 0 | magic rod | 6 (dagger) | 0.97 | +0.0 | +3.1 | REVIEW: identity, power |
| frostRod | 0 | magic rod | 18 (shield) | 0.84 | +0.0 | -0.5 | REVIEW: identity |
| plainRod | 0 | magic rod | 3 (dagger) | 0.90 | +0.0 | +1.8 | REVIEW: power |
| sparkRod | 0 | magic rod | 3 (potion bottle with blue liquid) | 0.01 | +0.0 | -0.9 | REVIEW: one |
| venomRod | 1 | magic rod | 1 (magic rod) | 0.02 | +0.0 | +1.0 | REVIEW: one, power |
| sageRod | 4 | magic rod | 1 (magic rod) | 0.01 | +0.0 | +2.4 | REVIEW: one |
| wyrmRod | 5 | magic rod | 1 (magic rod) | 0.01 | +0.0 | +0.5 | REVIEW: one |
| wrestlerGi | 4 | martial arts gi jacket | 34 (golden harp) | 0.05 | +0.0 | +5.2 | REVIEW: identity, one |
| bronzeHelm | 0 | metal helmet | 1 (metal helmet) | 0.75 | +0.0 | -0.4 | pass |
| leatherHelm | 0 | metal helmet | 1 (metal helmet) | 0.66 | +0.0 | +0.0 | REVIEW: power |
| ironHelm | 1 | metal helmet | 1 (metal helmet) | 0.94 | +0.0 | -1.9 | pass |
| silverHelm | 2 | metal helmet | 1 (metal helmet) | 0.00 | +0.0 | -0.4 | REVIEW: one |
| giltHelm | 3 | metal helmet | 2 (great helm with a cross visor) | 0.35 | +0.0 | -0.0 | REVIEW: one |
| diamondHelm | 5 | metal helmet | 3 (plate armor) | 0.00 | +0.0 | +0.9 | REVIEW: one |
| platinHelm | 5 | metal helmet | 1 (metal helmet) | 0.01 | +0.0 | +0.5 | REVIEW: one |
| crystalHelm | 6 | metal helmet | 2 (great helm with a cross visor) | 0.61 | +0.0 | +1.0 | pass |
| silverVest | 2 | metal scale vest | 27 (cloth cape with a clasp) | 0.99 | +0.0 | +5.1 | REVIEW: identity |
| mirrorMail | 9 | mirror-polished armor cuirass | 66 (round flask of medicine) | 0.83 | +0.0 | +1.9 | REVIEW: identity, power |
| shadowKnife | 2 | ninja blade | 2 (dagger) | 0.94 | +0.0 | +2.5 | pass |
| nightEdge | 3 | ninja blade | 16 (shield) | 0.48 | +0.0 | +0.8 | REVIEW: identity, one |
| shortFang | 4 | ninja blade | 7 (dagger) | 0.71 | +0.0 | +3.0 | REVIEW: identity |
| duskEdge | 5 | ninja blade | 63 (shield) | 0.99 | +0.0 | +1.8 | REVIEW: identity |
| slumberEdge | 5 | ninja blade | 8 (dagger) | 0.96 | +0.0 | +4.1 | REVIEW: identity |
| ghostEdge | 6 | ninja blade | 11 (dagger) | 0.89 | +0.0 | +1.2 | REVIEW: identity |
| redSlippers | 5 | one leather boot | 81 (dagger) | 0.63 | +0.0 | +7.3 | REVIEW: identity |
| ironBracer | 7 | one metal arm bracer | 15 (dagger) | 0.84 | +0.0 | +8.7 | REVIEW: identity |
| wardRing | 3 | one ring | 1 (one ring) | 0.97 | +0.5 | -1.3 | pass |
| hushRing | 4 | one ring | 8 (shield) | 0.66 | +0.0 | +3.4 | REVIEW: identity |
| mirrorRing | 4 | one ring | 2 (diamond bangle bracelet) | 0.95 | +1.6 | +0.8 | pass |
| bloodHarp | 5 | one ring | 36 (golden harp) | 0.36 | +0.0 | +4.9 | REVIEW: identity, one |
| angelRing | 6 | one ring | 1 (one ring) | 0.81 | +0.0 | -3.6 | pass |
| katDawn | 9 | one ring | 28 (dagger) | 0.02 | +0.0 | +0.6 | REVIEW: identity, one, power |
| marchBoots | 0 | pair of leather boots | 1 (pair of leather boots) | 0.86 | -4.5 | +1.1 | pass |
| rubberBoots | 1 | pair of leather boots | 1 (pair of leather boots) | 0.86 | -5.5 | +0.8 | pass |
| spikedBoots | 1 | pair of leather boots | 1 (pair of leather boots) | 0.81 | -4.1 | +1.2 | pass |
| featherBoots | 2 | pair of leather boots | 1 (pair of leather boots) | 0.89 | -3.4 | -0.1 | pass |
| wayfarerBoots | 3 | pair of leather boots | 1 (pair of leather boots) | 0.96 | +2.6 | +3.2 | pass |
| swiftBoots | 4 | pair of leather boots | 1 (pair of leather boots) | 0.95 | +5.5 | +8.9 | pass |
| papyrusCodex | 4 | papyrus codex book | 4 (thick spell book) | 0.70 | +0.0 | -0.7 | pass |
| silverMail | 2 | plate armor | 6 (shield) | 0.85 | +0.0 | +1.4 | REVIEW: identity |
| giltMail | 3 | plate armor | 29 (dagger) | 0.04 | +0.0 | +1.6 | REVIEW: identity, one |
| plateMail | 3 | plate armor | 9 (thick spell book) | 0.92 | +0.0 | -0.9 | REVIEW: identity |
| diamondMail | 4 | plate armor | 23 (dented brass belt buckle) | 0.86 | +0.0 | +6.2 | REVIEW: identity |
| carabinMail | 5 | plate armor | 70 (bleached skeleton knuckle bone) | 0.80 | +0.0 | -1.4 | REVIEW: identity |
| platinMail | 5 | plate armor | 26 (elixir flask with golden liquid) | 0.99 | +0.0 | +3.3 | REVIEW: identity |
| crystalMail | 6 | plate armor | 8 (shield) | 0.91 | +0.0 | +3.5 | REVIEW: identity |
| gremlinEar | 0 | pointed green goblin ear trophy | 1 (pointed green goblin ear trophy) | 1.00 | +0.0 | -2.3 | pass |
| manaDraught | 0 | potion bottle with blue liquid | 1 (potion bottle with blue liquid) | 0.70 | +0.0 | +2.7 | REVIEW: power |
| tonic | 0 | potion bottle with red liquid | 1 (potion bottle with red liquid) | 0.56 | +0.0 | +0.1 | pass |
| strongTonic | 1 | potion bottle with red liquid | 1 (potion bottle with red liquid) | 0.65 | +0.0 | +0.2 | REVIEW: power |
| strongDraught | 2 | potion flask with blue liquid | 2 (potion bottle with blue liquid) | 0.05 | +0.0 | +2.6 | REVIEW: one |
| grandTonic | 3 | potion flask with red liquid | 4 (elixir flask with golden liquid) | 0.42 | +0.0 | +4.4 | REVIEW: identity, one |
| linenCuirass | 0 | quilted linen armor cuirass | 35 (shield) | 0.93 | +0.0 | +2.8 | REVIEW: identity, power |
| redHood | 1 | red cloth hood | 18 (dagger) | 0.03 | +0.0 | -3.1 | REVIEW: identity, one |
| emberFeather | 0 | red phoenix feather | 21 (potion bottle with red liquid) | 0.99 | +0.0 | +2.4 | REVIEW: identity, power |
| thiefCap | 7 | rogue cap | 10 (shield) | 0.99 | +0.0 | -5.0 | REVIEW: identity, power |
| firebomb | 1 | round black bomb with a lit fuse | 1 (round black bomb with a lit fuse) | 0.95 | +0.0 | +3.0 | REVIEW: power |
| stormbomb | 1 | round bomb crackling with lightning | 98 (elixir flask with golden liquid) | 0.62 | +0.0 | +4.6 | REVIEW: identity, power |
| cureAll | 2 | round flask of medicine | 3 (potion bottle with blue liquid) | 0.99 | +0.0 | +4.3 | pass |
| frostbomb | 1 | round frosted bomb with a fuse | 46 (potion bottle with blue liquid) | 0.03 | +0.0 | +7.5 | REVIEW: identity, one, power |
| fangstar | 2 | serrated metal throwing star | 88 (elixir flask with golden liquid) | 0.17 | +0.0 | +4.3 | REVIEW: identity, one |
| bucklerS | 0 | shield | 1 (shield) | 0.01 | +0.0 | -1.5 | REVIEW: one |
| roundTarge | 0 | shield | 1 (shield) | 0.74 | +0.0 | -0.2 | pass |
| bronzeShield | 1 | shield | 1 (shield) | 0.23 | +0.0 | -1.1 | REVIEW: one |
| kiteShield | 1 | shield | 1 (shield) | 0.66 | +0.0 | -1.7 | pass |
| silverShield | 2 | shield | 1 (shield) | 0.10 | +0.0 | +1.1 | REVIEW: one |
| emberShield | 3 | shield | 1 (shield) | 0.00 | +0.0 | -2.1 | REVIEW: one |
| giltShield | 3 | shield | 1 (shield) | 0.56 | +0.0 | -0.6 | pass |
| rimeShield | 3 | shield | 1 (shield) | 0.69 | +0.0 | -1.9 | pass |
| wardingShield | 4 | shield | 2 (mirror-polished armor cuirass) | 0.00 | +0.0 | -1.4 | REVIEW: one |
| diamondShield | 5 | shield | 1 (shield) | 0.34 | +0.0 | -2.2 | REVIEW: one |
| platinShield | 5 | shield | 1 (shield) | 0.03 | +0.0 | -1.8 | REVIEW: one |
| crystalShield | 6 | shield | 1 (shield) | 0.34 | +0.0 | -0.7 | REVIEW: one |
| strongSleeve | 5 | sleeveless fighter vest | 22 (mirror-polished armor cuirass) | 0.98 | +0.0 | +5.2 | REVIEW: identity |
| clearsight | 0 | small eye-drop vial | 6 (potion bottle with blue liquid) | 0.00 | +0.0 | +3.0 | REVIEW: identity, one, power |
| cinderAsh | 0 | small glowing pile of warm grey ash in a clay dish | 66 (round flask of medicine) | 0.84 | +0.0 | +0.6 | REVIEW: identity, power |
| handBow | 0 | small hand crossbow | 2 (crossbow) | 0.98 | +0.0 | +5.1 | REVIEW: power |
| hatchet | 1 | small hatchet axe | 1 (small hatchet axe) | 0.98 | +0.0 | +1.4 | REVIEW: power |
| trueformBalm | 1 | small jar of balm | 13 (potion bottle with blue liquid) | 0.18 | +0.0 | +3.6 | REVIEW: identity, one, power |
| lyre | 3 | small lyre | 2 (golden harp) | 0.79 | +0.0 | -0.6 | pass |
| thawSalve | 1 | small round tin of salve | 15 (potion bottle with blue liquid) | 0.97 | +0.0 | +0.8 | REVIEW: identity, power |
| antivenom | 0 | small vial of green antidote | 10 (potion bottle with red liquid) | 0.81 | +0.0 | +1.6 | REVIEW: identity, power |
| javelin | 1 | spear | 1 (spear) | 0.99 | +0.0 | -1.3 | pass |
| spear | 2 | spear | 1 (spear) | 0.91 | +0.0 | -0.7 | pass |
| silverSpear | 3 | spear | 2 (dagger) | 0.03 | +0.0 | +0.3 | REVIEW: one |
| partisan | 4 | spear | 1 (spear) | 0.96 | +0.0 | -1.1 | pass |
| dawnLance | 7 | spear | 3 (dagger) | 0.09 | +0.0 | +1.6 | REVIEW: one, power |
| levySword | 0 | sword | 1 (sword) | 0.80 | +0.0 | +3.1 | REVIEW: power |
| longSword | 0 | sword | 3 (dagger) | 0.80 | +0.0 | +1.5 | REVIEW: power |
| ironSword | 1 | sword | 2 (great knight sword) | 0.13 | +0.0 | +2.2 | REVIEW: one, power |
| silverSword | 2 | sword | 2 (great two-handed axe) | 0.91 | +0.0 | +0.1 | pass |
| coralBlade | 3 | sword | 2 (dagger) | 0.00 | +0.0 | +2.0 | REVIEW: one |
| oldBlade | 3 | sword | 2 (dagger) | 0.90 | +0.0 | +2.6 | pass |
| diamondSword | 4 | sword | 2 (dagger) | 0.03 | +0.0 | +3.2 | REVIEW: one |
| dreamBlade | 4 | sword | 2 (dagger) | 0.01 | +0.0 | +1.5 | REVIEW: one |
| frostBrand | 5 | sword | 3 (dagger) | 0.04 | +0.0 | +3.8 | REVIEW: one |
| platinSword | 5 | sword | 1 (sword) | 0.95 | +0.0 | +1.7 | pass |
| runeSword | 6 | sword | 4 (dagger) | 0.14 | +0.0 | -0.1 | REVIEW: identity, one |
| miter | 4 | tall bishop miter hat | 55 (elixir flask with golden liquid) | 1.00 | +0.0 | +7.7 | REVIEW: identity |
| warLexicon | 2 | thick spell book | 1 (thick spell book) | 0.41 | +0.0 | +3.3 | REVIEW: one |
| triCorn | 2 | tricorn hat | 1 (tricorn hat) | 0.88 | +0.0 | +6.1 | pass |
| twistBand | 3 | twisted metal circlet | 35 (dagger) | 0.92 | +0.0 | -0.4 | REVIEW: identity |
| pistol | 3 | wheel-lock pistol | 22 (shield) | 0.97 | +0.0 | +7.2 | REVIEW: identity |
| wizardGarb | 3 | wizard coat | 2 (cloth cape with a clasp) | 0.89 | +0.0 | +1.2 | pass |
| oakStaff | 0 | wooden staff | 1 (wooden staff) | 0.86 | +0.0 | -1.6 | pass |
| paleStaff | 1 | wooden staff | 1 (wooden staff) | 1.00 | +0.0 | +3.7 | REVIEW: power |
| menderStaff | 2 | wooden staff | 21 (dagger) | 0.87 | +0.0 | +1.5 | REVIEW: identity |
| oracleStaff | 3 | wooden staff | 3 (dagger) | 0.44 | +0.0 | +2.7 | REVIEW: one |
| prismStaff | 3 | wooden staff | 1 (wooden staff) | 0.99 | +0.0 | +1.6 | pass |
| goldStaff | 4 | wooden staff | 1 (wooden staff) | 0.16 | +0.0 | +3.5 | REVIEW: one |
| thunderMace | 5 | wooden staff | 10 (dagger) | 0.03 | +0.0 | +2.9 | REVIEW: identity, one |
| sageStaff | 6 | wooden staff | 2 (dagger) | 0.13 | +0.0 | +3.0 | REVIEW: one |

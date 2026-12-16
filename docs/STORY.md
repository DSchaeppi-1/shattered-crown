# Story: Shattered Crown

An original campaign. The structure follows the reference game (chapters of story battles on a world map, random
battles on cleared land, objectives to rout, to defeat a leader or to protect a guest); the world, plot and cast are new.

## Premise

Calder, nine winters after Queen Maribel died without an heir. Her council rules in name and the dukes in fact. The
free towns of the river Marrow keep their liberties by the **Crown Charter**, a royal writ no one has seen since her
funeral. Maribel, knowing Duke Ansel of Vell coveted the river, tore the charter in three and sent the pieces away.
Read whole at the Spring Moot, it stands; without it, a forged ducal writ can hand the river to whoever holds the seal.
That is Corvin Hale, the Duke's steward, ruling in a dying man's name.

## Cast

| Character | Role | Job |
|---|---|---|
| Rowan | Captain of the Ashfall Company, a small band of sellswords | Recruit (any) |
| Ilse | Scout from Marrowford, dry and quick | Ranger |
| Teodor | Rowan's old levy mate, big and gentle | Recruit (any) |
| Mara | Apothecary who keeps the accounts and the company's conscience | Apothecary |
| Oriel Fane | Last archivist of the Queen's Archive; joins after Saltmere | Numerist |
| Sera Voss | Captain of the Duke's Oathguard; joins after Highmoor | Oathknight (story-only) |
| Hollis | Reeve of Marrowford | — |
| Gast the Red | Brigand chief in the steward's pay | Vanguard |
| Isolde Mercer | Warden of the Archive, Oriel's former apprentice | Conjurer |
| Corvin Hale | Steward of Vell | Chronomancer |

## Battles

| # | Chapter | Battle | Map | Objective | Joins |
|---|---|---|---|---|---|
| 1 | I · Silver in the Mud | Ashfall Proving Grounds | proving grounds | Rout | |
| 2 | I | Marrowford Bridge | river, bridge, town | Rout | |
| 3 | I | Thornwood Trail | forest slope to a ridge | Defeat Gast the Red | |
| 4 | II · The Torn Charter | Saltmere Flats | marsh and pools | Protect Oriel | Oriel |
| 5 | II | Ironvale Mine | stone terraces | Rout | |
| 6 | II | Highmoor Pass | snowy pass | Defeat Sera Voss | Sera |
| 7 | III · The Steward's Hand | Vell Lower Market | walled square, stalls | Rout | |
| 8 | III | Archive of Vell | shelf stacks, gallery | Defeat Isolde Mercer | |
| 9 | III | Greywater Keep | moat, gate, keep steps | Defeat Corvin Hale | |

After the last battle the ending plays and the valley stays open for patrols.

## Systems

- **World map** (`src/ui/world.ts`): locations appear as the story reaches them. Travel anywhere revealed; arriving on
  cleared land can trigger an ambush (30%). Towns (Marrowford, Vell) have the Outfitter and a hiring hall.
- **Enemies** scale with the party (`rel`) from a floor level, get gear for their level and a kit of their job's
  abilities sized to their level (`autoKit`). Leaders get better gear.
- **Guests** are AI-controlled allies. A protected guest plays cautiously; if it falls, the battle is lost.
- **Rewards**: coin and items per battle, spoils from fallen foes, and story recruits.

## Balance

AI vs AI over 40 seeds, with the party at the level it should have by then (`tests/balance.test.ts`):
prologue 80%, bridge 90%, Thornwood 60%, Saltmere 53%, Ironvale 57%, Highmoor 55%, market 72%, Archive 70%,
Greywater about 40%. A human player who focuses the leader should do noticeably better.

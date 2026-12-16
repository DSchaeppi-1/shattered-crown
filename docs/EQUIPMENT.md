# Equipment

All gear lives in `src/data/items.ts`. Each item mirrors one item of the reference
game tier for tier: same weapon power (WP), weapon evasion (W-Ev), range,
two-handedness, element, on-hit status, HP/MP bonus, stat bonuses, physical and
magic evasion, element and status immunities, always-on statuses and price.
Only the names (and any art) are original.

## Slots and rules

- Five slots: right hand, left hand, head, body, accessory.
- Each job lists the weapon types it can use, whether it can hold a shield, and
  which head and body types it can wear (`WEAR` in `src/data/jobs.ts`).
- Equip supports (Axe, Crossbow, Gun, Spear, Sword, Shield, Armor) add types.
- Two-handed types (katana, axe, staff, crossbow, bow, polearm, pole) empty the
  left hand. Twin Fangs (dual wield) allows a second one-handed weapon there.
- The Mirror job equips nothing; Brawlers fight bare-handed.
- Changing job or support re-checks every slot and returns invalid gear to the pack.

## In battle

- Damage follows the weapon type formulas in `src/engine/formulas.ts`.
- Element handling: absorb, null, half, weak, and the attacker's strengthen (×1.25).
- Front/side/back evasion uses class, shield and accessory evasion; magic evasion
  applies to status spells.
- Steal and Rend abilities remove gear mid-battle (Maintenance blocks rends);
  stolen gear goes to the pack after victory.
- Throw (Hurl) uses the best item of the chosen type in the pack.
- Blade arts need a katana and have a chance to shatter it.

## Shop

The Outfitter sells items up to a tier that rises every two battles won
(`shopTier` in `src/ui/shop.ts`). Items sell back for half their price.
Items with price 0 or tier 9 are rare finds and are never sold.

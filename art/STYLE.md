# Art direction: Shattered Crown

All art is **original**. The mood boards the project owner supplied (anime character sheets, a painted island
map, an ornate dark-teal and gold menu) are style references only; they are not in the repo and prompts never name or
copy any existing character, outfit, interface or map.

## Look
- Clean-line anime illustration with soft cel shading, large expressive eyes, detailed hair, layered capes and sashes,
  gold filigree trim, tall boots and gloves. Slim, heroic proportions. Light, plain backgrounds for character art.
- Palette: deep teal `#0f3b3f`, dark green `#12302b`, antique gold `#d8b765`, parchment `#efe3c0`, ink `#10131a`.
  Player side leans blue, foes lean red, guests green, leaders purple and gold (matches in-game team colors).
- Menus: ornate dark-teal panels with thin gold double borders, corner flourishes, gem cursor, parchment-gold text.
- World map: painted 3D-looking fantasy valley, saturated colors, tiny buildings, bright rivers, landmark per region.
- Never draw text, logos, signatures, watermarks or UI in character or item art.

## Output conventions
| Kind | Canvas | Background | Final file |
|---|---|---|---|
| portrait (full body key art) | 3:4 | flat light grey `#e6e6e6`, keyed out | `public/art/portraits/<id>.webp` |
| bust (dialogue close-up) | 1:1 | flat light grey, keyed out | `public/art/busts/<id>.webp` |
| class art (job x gender) | 3:4 | flat light grey, keyed out | `public/art/classes/<job>-<gender>.webp` |
| monster | 4:3 | flat light grey, keyed out | `public/art/monsters/<id>.webp` |
| sprite sheet | 3 columns x 4 rows | flat magenta `#ff00ff`, keyed out | `public/art/sprites/<id>.webp` |
| icon sheet | 5x5 grid | flat dark teal | sliced into `public/art/icons/<id>.webp` (64x64) |
| item art | 1:1 | soft vignette on teal | `public/art/items/<id>.webp` (512x512) |
| world map | 16:10 | painted | `public/art/maps/world.webp` |
| battle texture | square, tileable | none | `public/art/maps/tiles-<loc>.webp` |
| backdrop | 16:9 | painted | `public/art/backdrops/<id>.webp` |

## Sprite sheet layout
Chibi (2.5 heads tall) version of the finished class/portrait art. **3 columns** = idle, walk A, walk B.
**4 rows** = facing on screen: 0 toward camera, right; 1 toward camera, left; 2 away, right; 3 away, left.
Every cell is the same size with the figure centered, feet on the bottom edge.

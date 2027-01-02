# From phone photo to shop picture

## How to ask for photos

Three per piece: the whole piece, a close-up of the fabric in daylight, and the label. The label matters more than it seems: it gives brand, size, article number and a white patch for reading true colour.

| Piece | Best way |
| --- | --- |
| Trousers, jeans | Flat on a plain floor or bed, legs slightly apart, waistband closed, shot from straight above |
| Shirts, T-shirts, knitwear | Flat, sleeves slightly out. Knitwear never on a hanger, it stretches |
| Jackets, coats | On a wide hanger against a plain wall, buttoned |
| Dresses | Hanger or flat, whole hem visible |
| Shoes | One shoe from the side, on the floor, camera at shoe height, laces tied or tucked in so they don't cover the side |
| Bags, belts | Standing or laid straight, strap visible |

For all: daylight without direct sun, no flash, a background in a clearly different colour, the whole outline in frame. Creases are fine when the piece will be recreated. The most common failure is cloth on a sofa of the same tone.

Owners can upload on the site or send photos in chat. In chat, work through the steps below and add the item yourself.

## On the site (automatic)

`studio.js` does everything in the browser, so photos go nowhere else:
`loadPhoto` (upright, size capped), `cutout` (U-2-Net small model, guided filter to real edges, stray specks dropped), `dropHanger`, `finish` (rotate, trim, smooth) and `mainColour`. `clean` is the gentle clean-up: lint, patchy light, creases, at strength 0 to 100 (`tidy`: 60 for plain garments, 0 for patterned ones, shoes and bags). `rough` protects knits, denim and tweed, whose texture would otherwise be smoothed away.

Claude then describes the photo (type, colours, season, rotation, hanger) and everything it returns is checked against the site's own lists before use.

## From chat (by hand)

1. View each photo first. Note rotation, and whether the edge is clear all round.
2. `WARDROBE=/abs/wardrobe node scripts/cut.mjs outdir jobs.json` runs the site's own cut-out on files. It writes `-raw.png`, `-fin.png` and `-src.jpg`, and prints the main colour.
3. View every cut-out on a white ground. If part is missing or background is left, trace the outline by hand: `python3 scripts/trace.py traces.json outdir`, check the `-view.jpg`, then pass the mask to `cut.mjs` as `"mask"`. Tell the owner not to redo the automatic cut-out on that piece.
4. Upload the pictures as assets (`origin: "person"` for anything made from their photo) and write the item. Fields are in `site.md`.
5. Fill in only what the photo or label shows. Leave the rest empty and ask.

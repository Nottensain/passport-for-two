# Creased garment to studio picture

Tools in `wardrobe/tools/` (or `assets/site/tools/`). Trousers take six steps; T-shirts take three (see "T-shirts"); shoes take one (see "Shoes").

## What was tried, so you can skip it

1. **Generic pressed drawing.** Clean, rejected: not their trousers.
2. **The real photo, straightened and relit.** True, but creases survive any amount of smoothing and heavy smoothing looks plastic. Still needed as the reference.
3. **Flat drawing from measurements.** Accepted as "great".
4. **The same measurements as a 3D surface, lit in Blender.** Far more real, and what is shown now.

Also abandoned: mirroring the smoother leg (looks artificial), relighting with visible seams (glare), following quilted creases (looks padded).

## Setup

Work outside the repository, since photos must not be committed:

```bash
mkdir -p work/store work/re && cd work && ln -s /abs/wardrobe/tools tools
uv venv --python 3.13 v && uv pip install --python v/bin/python bpy==5.3.1 numpy scipy opencv-python-headless pillow   # 430 MB
```

Every tool runs from `work/` with the pair's short name. Inputs: `store/<name>-up.png` (the photo turned so the waistband is at the top) and `re/<name>-label.png` (the fabric close-up).

## Steps

| | Command | Does | Output |
| --- | --- | --- | --- |
| 1 | `python3 tools/straighten.py <name>` | Brings the legs together along the traced outline, measures width at every height | `-w.npz` |
| 2 | `python3 tools/relight.py <name>` | Evens light, turns creases down | `-real.png`, the reference |
| 3 | `python3 tools/press.py <name>` | Draws the pressed pair from the measurements | `-v2.png` |
| 4 | `python3 tools/height.py <name>` | Builds the surface in cm: folds, pleats, stitching, loops, buckles, button, weave | `-h.npz` |
| 5 | `v/bin/python tools/studio.py <name> 72 1.15` | Photographs it in Blender | `-3d.png` |
| 6 | `python3 tools/develop.py <name>` | Returns colour and exposure to the measured values, smooths the edge, trims | `-v3.png` |

Steps 1 to 4 and 6 can run for all pairs at once. Step 5 uses every core for about 70 s a pair, so run pairs one after another in the background. For drafts use `12 .6` (about 10 s): judge folds and proportion there, but not weave, which looks wormy until full quality.

## Adding a pair

1. `straighten.py`: turn the photo waist up (`store/<name>-up.png`), then trace the outline clockwise into `UP`, in that photo's own pixels (the first five pairs use the older `P` and `K`). If the photo cuts off one hem, add the name to `LEFT` so widths come from the whole leg. After the outline, in the same entry, list the eight corners: waist left, waist right, waist centre, crotch, then hem left outer, left inner, right inner, right outer.
2. `relight.py`: waistband line and seam lines in `D_`, in the straightened picture's pixels.
3. `press.py`, table `C`, in cm from the centre front, with length set to 104 cm:
   - `rgb`: cloth colour, read in the close-up and corrected so the white label is neutral white
   - `cr` rise, `fly` fly length, `crease` 0 to 1, `pleat`/`ptop`/`pend` for pleats
   - `tab` (`round`, `rsoft`, `point`, `soft`) and `end`, where the waistband tab stops
   - `btn` position and colour, or `None`; `loops`; `adj` for side adjusters
   - `pocket` (top offset, end height); `inset` for near-vertical pockets
   - `sc` photo pixels per cm at waist and hem. Photos taken standing at the foot end make hems look too wide, so check that the waist comes out near half the label size and a hem near 17 to 20 cm
   - `hook` for a hidden fastening, `metal` buckle colour, `label` for a brand tab inside the back
   - `sheen`, `rough` and `drape` for dark cloth, which otherwise goes flat; `fleck` for melange (keep it under .2 or it looks like snow); `nap` under 1 for smooth cotton
   - `lin` lining colour; `weave` (`her`, `tick`, `twill` with strength `tw`) or `mac`/`pxcm` to copy texture from the close-up
4. `height.py`: a random seed and fold strength per name. `develop.py`: exposure per name, lower for cloth that comes out too light.

White clothes on a white sheet: colour cannot separate them, so trace the outline closely and add the name to `TRACED`. Use `RIGHT` when the left hem is the one cut off. Keep white at about `rgb` 222 with lower exposure or the lit side burns out, use `weave='linen'` for linen, and set `pdark` near .12 so pleats do not look like slits. Ask for a darker sheet next time.

Weave lines closer than about 3 pixels at 16 px per cm turn into a false grid, so keep the repeat at .19 cm or more.

Left and right are the viewer's. Men's trousers fasten left over right as worn, so the tab points to the viewer's left.

## Check before showing

Put `-real.png` and `-v3.png` side by side, then view the top third at full size:
- width at hip, knee and hem; the amount of taper
- tab shape, button, loop count, pocket angle, pleats, adjusters
- colour: different photos disagree, so trust the label-corrected one and say so
- folds differ from pair to pair; identical folds give the trick away
- no bulge at the knee, no notch at the hip, no stripes or blotches in the cloth

Tell the owner that folds are invented and lengths are nominal, and ask which piece looks least like the real one.

## T-shirts

`python3 tools/tee.py <name>`, then `studio.py` and `develop.py` as above. No straightening is needed: read points off the flat photo and put them in table `C` of `tee.py`.

- Measure from where collar meets shoulder, in cm, right half only; average the two sides, since one sleeve is usually twisted. Without a ruler in the photo, set the scale from a chest width that suits the size, and say that lengths are estimates.
- Points: shoulder, armhole `seam`, the two ends of the `cuff`, `side`, `hem` (height at the side seam, then at the centre). Take about 5% off the width below the armpit, since cloth lies wider than it hangs.
- Details: `neck`, `drop`, `back`, `band`, `roll` (turned-up sleeve), `stitch` lines above the hem, `label` with its text.
- Leave the label unreadable or its tab blank where the photo is unreadable; don't guess a size.
- Black cloth needs more sheen (`sheen` .30, `rough` .62) and folds about twice as deep as pale cloth, or it renders as a flat silhouette.

Options in `C`: `half` widens the canvas for oversized sleeves, `roll=0` with `cuffst` gives a flat stitched cuff, `hem` with two near-equal numbers is straight, `band`/`bband`/`rib` set a wide ribbed collar, `label` takes `dark=1` for light letters on black tape. `side` is (y, half-width), not the other way round; swapped numbers pinch the underarm. A shirt photographed from the hem end looks wider at the bottom than it is, so narrow the hem before using it.

Black cloth photographed by a window comes out navy. Do not add black tops to the hue-correction list in `develop.py`; it made them look navy.

## Fine knitwear

`python3 tools/knit.py <name>`, then `studio.py <name> 64 1.15` (about 100 s) and `develop.py`. It builds ribbed hem and cuffs and the gathers above them. `neckline` is `zip` (stand collar, half zip), `crew` or `roll` (collar shown folded down, as worn, even if the photo shows it pulled up). `plain=1` gives turned and stitched edges for jersey. `chunky` is the spacing in cm of a heavy rib: count ribs on a close-up, because an automatic measure tends to report half the real spacing. Chunky ribs follow the sleeve edge and curve around the collar, which is what makes such a knit recognisable. The owner's sleeves are usually folded in the photo: measure their length along the arm and re-hang them at the sides with `outer` and `inner`.

Very dark colours need dither before they are stored as whole numbers, or they turn blotchy (already in `knit.py`). When the owner names a colour the photo hides, such as a brown that looks black, sample the close-up taken in the best light and trust their word.

## Shoes

`python3 tools/shoe.py vans|puma photo.jpg` takes about 30 s and needs no Blender. Shoes don't crease like cloth, so the sharp side photo is already the best source of suede, mesh and logos. Retouch it; don't rebuild it in 3D.

What the tool does: cuts out the front shoe along a traced outline, removes loose laces, rebuilds what they hid, cleans the sole, takes the floor's colour out, and levels the shoe.

To add a pair, write a new `if n==` block with points read off the full-size photo (draw a grid over brightened crops first):
- `A`, the outline; `bad`, every loose lace; one polygon per material (canvas, eyestay, toe, stripe, sole).
- `under` fills a hidden part with grain from a clean patch of the same material. Check that the patch holds no stitching or white line: one stray edge turns the fill into streaks. Give it the brightness range of the material too.
- `along` carries bands such as a sole stripe across a gap. `stitch` redraws seams that ran under the lace.
- `lacecut` lifts a straight stretch of the real lace, and `lace` lays it from eyelet to edge, so the weave is theirs.
- `whiten` cleans white rubber but keeps its moulded texture. `neutral` sets white balance from a part known to be white.

Check at double size where a lace used to be: line breaks, doubled edges, patches of a different black. Tell the owner which parts were rebuilt and that the sole looks cleaner than it is. A photo with laces tucked in needs far less rebuilding.

## For other garments

Keep the order: measure from their photo, take cloth from a close-up, place details in cm, build a surface (`puff` in `tee.py` inflates any outline into a soft volume, so start jackets, shirts and knitwear from `tee.py`), light it the same way, then return to the measured colour. `studio.py` and the colour part of `develop.py` are not trouser-specific. Use the same lighting for every garment, because consistent light is what makes the page look like one shop.

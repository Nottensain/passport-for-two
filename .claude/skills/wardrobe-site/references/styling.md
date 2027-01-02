# Styling

## First conversation with an owner

Ask in short rounds, then build after each:
1. What a normal week looks like (home, office, clients, evenings, gym) and what they call those days. Offer better words.
2. Shops and sites whose look they like, as screenshots.
3. Where their clothes are, if they live in more than one place.
4. What they want from AI, and what they want to decide alone.
5. Ten to twenty saved looks. They can only be sent as images; a Pinterest account can't be opened. Ask whether they show what they own or what they aspire to.
6. Whether they wear suits whole, split, or both, and which shops most pieces come from.

From the looks, write down recurring shapes, colours, fabrics and pieces. Use them to weigh outfits and name missing types, never to list items.

## Outfits

`buildOutfit` makes 90 tries and keeps the best:
- One bright colour at most, the rest neutral; one pattern at most
- Styles of the chosen mood, the season, and not what was worn today
- Real pieces before samples
- `indoor` moods skip coat, bag and shoes. `formal` ones prefer blazer, proper trousers and smart shoes when owned.
- Gym means what to wear *to* the gym.

"Ask Claude to style me" sends the list of pieces and the owner's own words, and accepts only ids that exist. Every piece can be swapped by tapping.

## Suits

Halves with the same `suit` text belong together. Wear whole often, more so for formal moods. Split only with a clear contrast: two nearly matching navies look like a mistake, and the score marks it down hard.

## Weather

From the owner's AccuWeather connector, for the city they are in. Uses how it will feel over the day, not the temperature now: no suede in rain, boots in snow, a rainproof layer when wet. If it fails, the owner picks the feel by hand and nothing breaks.

## Cities and packing

Each piece has one city, and outfits use only the city the owner is in. Packing starts from what is already there: it builds each planned look from the destination's wardrobe, then suggests only what is missing, with the reason ("Not enough tops in Toronto for Power dressing"). It adds the other half of a suit, and pieces the forecast calls for.

## Missing pieces

Types with a reason and what they would go with, drawn from gaps and inspiration. "Not for me" removes one for good; "Found one" closes it. No brands, links or prices.

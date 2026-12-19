# Group quiz nights (5–10 players)

## Structure (about 60–75 min for 6 players)
1. Lobby: everyone joins and picks a name + emoji avatar. Optional team draft (the TV shuffles players into 2–3 teams with silly names).
2. 5–7 rounds of 5–6 questions, each round a **different format**, with a short scoreboard moment between rounds (only then animate the leaderboard).
3. Final: a wager round (bet up to all your points) or a head-to-head between the top two, then a winner ceremony and forfeit or prize.

## Formats that work on TV + phones
- **Speed multiple-choice**: answers lock on the phone. Points = 500 + up to 500 for speed. Reveal shows who picked what (avatars next to options): the drama comes from the reveal.
- **Closest number** (estimate): phones type a number, and the closest wins. Great for mixed-knowledge groups.
- **Picture round**: zoomed or blurred image unblurs over 20 s. The earlier you answer, the more points.
- **Music intro**: the TV plays a link-free hint, or one player's phone gets "Play this on the speaker" with a YouTube/Spotify button; the others guess.
- **Who in the room?**: questions answered in advance about the players themselves ("Who has been to the most countries?"). Everyone votes on their phone. Personal *and* discovery. Collect the facts in the lobby with 3 quick private questions per player.
- **Fake or fact / two truths and a lie**: one player's phone gets their own statements to read. The others vote.
- **Lightning round**: 60 s, as many as you can, on the phone.
- **Team huddle**: one captain phone answers per team. This forces talking.

## Mechanics
- The host is the authority on time: send `timerLeft` to phones and judge by the host's receive time (ignore phone clocks).
- Answer locking: show "Locked in ✓" on the phone and the count of answers in on the TV ("4/6 answered"). Auto-reveal when everyone has answered or time is up.
- Late or reconnecting players keep their seat by `cid`. Allow joining mid-game with 0 points (or the average score).
- Dedupe names ("Sam" ×2 → "Sam 2"). Cap seats at the expected count + 2.
- Host controls on the TV: pause, skip a question, kick a seat, award a bonus point (for good jokes).
- Catch-up: double points in the last round, and the trailing team picks the next category.
- Free-text answers: accept fuzzy matches (lowercase, strip accents and punctuation, Levenshtein ≤ 2), and let the TV host override "count it" with one tap.
- Show the question on the **TV** and only the answer buttons on the phones (colours/shapes matching the TV), so heads stay up.

## Content
- Mix difficulty in every round: 2 easy, 2 medium, 1 hard.
- Fit it to the group: their country, jobs, shared trips, group chat legends. Ask the organiser for 5 facts per player (and don't spoil it if they play: see SKILL.md).
- Verify every fact. Prefer questions with crisp, checkable answers.
- Keep a spare round in reserve in case the game runs short, and mark cuttable rounds in case it runs long.

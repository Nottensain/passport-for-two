---
name: tv-party-game
description: Design and build "TV + phones" party games for a real night in. The TV (laptop on HDMI or a smart-TV browser) shows the story and questions, and every player's phone is a controller that joins by QR code (answers, buzzers, photos, dares, secret roles). Covers couples' date nights, group quiz nights, friends, family and birthday games, from interviewing the organiser through content, engine, testing and GitHub Pages deploy. Use this skill whenever someone wants a game, quiz, trivia night, scavenger hunt, murder mystery, date-night activity or party activity to play together tonight or tomorrow, especially with a TV or projector and phones, even if they never say "TV" or "skill".
---

# TV + phones party games

These lessons come from building and play-testing "Passport for Two", a couples' travel game (TV narrator, two phones, dares, photos and a mystery postcard). It scored about 8/10 before play-testing. Read this whole file before you plan anything. The point is to get a new game to 9/10 on the first night.

## What makes it a 9/10 (and not a 7)

1. **The night runs smoothly. Clever content comes second.** Most real-world complaints were about *flow*, not questions: a phone that couldn't join, flashing text, missing buttons from a stale cache, "do we wait for this?", screens going to sleep. Design the flow first.
2. **Every screen answers "what do I do now?"** The TV says what is happening. Every phone shows exactly the action for *that* person (answer, wait, read aloud, perform, vote), and the label names who acts: "I did it!", "Sam did it!", "We did it!".
3. **One obvious way forward, always.** A big Next button on the TV and phones, plus keyboard (→/Space next, ← back, F full screen). Restart and Full screen on every screen. "Answer on TV" as a fallback for a phone that won't join.
4. **Discovery, not recap.** Personalise with what the players *know* (places, jobs, in-jokes), but ask things they *don't yet know* about each other. Recap questions ("where did we meet?") are dull.
5. **A thread running through it.** A light story (a mysterious narrator, collectible pieces, a final reveal) turns a list of questions into an adventure. Every round should advance it.
6. **Variety and escalation.** Mix the formats. No format twice in a row. Energy and spice rise toward the end. End on a payoff: a reveal, a final scoreboard moment, a prize or forfeit, a keepsake (photo album).
7. **Scoring keeps it close.** Catch-up mechanics, double-points finals, "chicken out" costs (−1 & a sip). Make sure the leader can still lose.
8. **No surprises for the organiser** if they're playing (see the spoiler rules below).

## Step 1: Interview the organiser (one batched message)

Ask only what changes the design. Offer defaults so they can answer quickly:
- Players: how many, names, relationships, ages, a group in-joke or two. Teams or every person for themselves?
- Length (warn that real groups run ~30–50% slower than planned) and start time.
- Hardware: laptop + HDMI or smart-TV browser? Phone types (Android **and** iPhone? assume both).
- Vibe: funny / competitive / flirty / nerdy, and a spice level 1–5. Drinking yes/no. Anything off limits.
- Props on hand: drinks, snacks, speaker, paper, a blanket and so on.
- Topics they love (food, travel, music, films, their country or city, their jobs).
- **Will the organiser play?** If yes, apply the spoiler rules from the start.
- Kids asleep or neighbours? (affects noise dares and music volume).

## Step 2: Spoiler rules (when the organiser plays)

- Never paste questions, answers or story into chat. Describe changes as categories ("tightened the music round").
- Tell them up front not to expand tool-call blocks or open the Changes panel / repo files.
- Keep content in a separate source file in the scratchpad. Ship it base64-encoded (`content.js`, `window.DATA="..."`) so a glance at the repo spoils nothing.
- **The UI must not spoil it either.** Future rounds and destinations show as "?" until revealed, and the lobby background is neutral. (A route bar listing all six cities on the home screen was a real spoiler.)

## Step 3: Architecture (reuse the proven engine)

Start from the working engine: `git clone https://github.com/Nottensain/passport-for-two`. Reuse `game.js` (host/phone networking, relay, rendering, wake lock, version reload), `index.html` (cache busting), `vendor/` (peerjs, mqtt, qrcode) and the test harness in `scripts/`. Replace the content and the step renderers. Details are in `references/engine.md`. Read it before writing code.

The essentials:
- **A static site on GitHub Pages.** The same URL is the TV host; `?room=X&k=KEY` makes it a phone. No server to run.
- **Two connection routes.** WebRTC (PeerJS) first. After 7 s, fall back to an **encrypted MQTT relay** over public brokers (key only inside the QR link). A Samsung phone could not join over WebRTC alone, so the fallback is mandatory.
- **The host is the single source of truth.** It keeps state in localStorage, so a TV reload resumes mid-game. Phones get a full "view" object for their seat and render it. Phones hold no game logic.
- **Seats by client id.** Each phone stores a random `cid`. Reconnecting (reload, sleep, network switch) gets the same seat and score back. Show online dots on the TV.
- **Render only on change.** Skip the re-render if the HTML is identical. Only play entrance animations when the *step* changes, never on data updates. Re-animating text on every update was called "seizure inducing". Use no looping or flashing animations and no screen shake.
- **Cache busting.** Put `?v=<timestamp>` on every asset, set `window.APP_V`, and poll `version.txt` (no-store) every 60 s to reload on a new version (keep a 10-minute anti-loop guard). Without this, the user never saw the new buttons.
- **Screen Wake Lock** on the TV and phones (request on the first tap and again on `visibilitychange`).

## Step 4: Smooth-flow checklist (check every step type against it)

- [ ] Phone shows the action *for this person*. Waiting players get something to do (react with emoji, guess, vote, heckle).
- [ ] Reading aloud: put the text on the reader's phone too (the TV is far away).
- [ ] Timed challenges: the countdown is on the phones, with a buzz at zero, so players can leave the room.
- [ ] Music: "Play on YouTube / Spotify" link buttons on the phone (search URLs), not "go and find this song".
- [ ] Secret missions and roles must never block the game. Accept → the game continues → a pinned banner on that phone → resolved later (reveal at a natural checkpoint).
- [ ] Photos: shrink on the phone (~1280 px JPEG) before sending, chunk over the relay, show a polaroid on the TV, keep an album for the end.
- [ ] Every blocking step has a TV-side override (Next / Skip / "answer on TV").
- [ ] Lobby checklist: drinks, snacks, speaker connected, phones charged, do-not-disturb.
- [ ] Readable from the sofa: big type (≥ 28 px equivalent at 1080p), high contrast, max ~25 words of body text per TV screen.
- [ ] Layout checked at 1366×768 and 1920×1080 for the TV, and at a 390×844 phone.

## Step 5: Content design

- Plan minutes, not questions: ~45 s per quick question, 2–3 min per dare or creative round, plus reveals and chatter. Cut to fit, then cut 20% more.
- Verify every trivia fact (double-check numbers and "firsts"). Wrong answers kill trust in the quiz.
- Personal touches: place a few "only you would get this" moments (their city, jobs, a shared memory as a *prompt*, not a question).
- Write dares that work in a living room, with an easy and a spicy variant.
- A finale with a reveal and a forfeit or prize that everyone can see coming and wants to win.

**For group quizzes (5–10 players)**, read `references/group-quiz.md` for the formats, buzzer logic, team play and pacing.

## Step 6: Test like real players

Use `scripts/` (see `references/testing.md`): a local PeerJS server, a local MQTT broker (aedes), and a Playwright run with one TV plus N phones (one forced onto `&relay=1`). Play the whole game automatically. Reload one phone and the TV mid-game. Upload a photo. Screenshot every new step type. Fail the run on any page error. Look at the screenshots yourself: clipped titles, overflow and upside-down labels have all been caught this way.

## Step 7: Ship

- Commit with the required attribution lines and push to `main` (GitHub Pages from main/root). If a push is held for review, repeat the identical command once.
- Check the deploy: `gh api repos/<owner>/<repo>/actions/runs --jq '.workflow_runs[0]|[.head_sha[0:7],.status,.conclusion]'`.
- **After every change, send the live link again**, with `?update=N` (increment it) so caches are bypassed. This organiser asked for that explicitly.
- Tell them in plain words what changed (no spoilers) and what wasn't tested on real devices.

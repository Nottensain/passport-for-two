# Engine reference (from passport-for-two)

The source of truth is `game.js` in https://github.com/Nottensain/passport-for-two. It's one file and one block: `{ 'use strict'; ... }`. This page explains how it fits together so you can generalise it (for example from 2 seats to N).

## Files
- `index.html`: `#bg` (two crossfading `.layer`s), `#shade`, `#hud` (top bar), `#stage` (main TV area), `#toast`, `#overlay` (answer-on-TV). The scripts carry `?v=<ts>`, plus an inline `window.APP_V="<ts>"`.
- `version.txt`: the same `<ts>`. Bump both on every deploy: `V=$(date +%s); sed -i -E "s/\?v=[0-9]+/?v=$V/g; s/APP_V=\"[0-9]+\"/APP_V=\"$V\"/" index.html; echo $V > version.txt`
- `vendor/peerjs.min.js`, `vendor/mqtt.min.js` (v5), `vendor/qrcode.js` (qrcode-generator). Vendor them, don't use a CDN: fewer moving parts on game night.
- `content.js`: `window.TRIP_DATA="<base64 JSON>"`, built from a scratchpad source by a small node script.

## Modes
`ROOM = Q.get('room')` → phone mode, otherwise host (TV). The join URL is `location.origin+pathname+'?room='+ROOM+'&k='+K`. Test params `ps`, `pp` and `mq` point at local servers.

## Messages
Phone → host: `{t:'hello', cid, name}`, `{t:'ans', id, val}`, `{t:'act', id?, a}`, `{t:'photo', id, data}`, `{t:'react', e}`.
Host → phone: `{t:'full', ...}` (seat assigned or refused), `{t:'view', v}`.
`id` = the current step index. The host drops stale messages where `d.id !== S.i`.

## Host state (localStorage `p4t-state`, versioned)
`S = {v, i (step index), phase ('ask'|'reveal'|...), p:{1:{name,cid,score},2:{...}}, ans:{[i]:{seat:val}}, res, spin, timerEnd, mis (active secret mission)}`. Photos go in a separate key, because they're large. A bad or old version means fresh state that keeps the room and key, so the QR stays valid.

## Steps
`build()` flattens content into `STEPS` (lobby → intro → per round [travel, arrive, ...steps, checkpoint] → album → final). Each step has `k` (kind) and `c` (round index). `resolve()` decides *who* acts (`both`, `rand`, `lead`, `trail`, `p1`, `p2`), stable per step. `fill()` replaces `{A} {B} {W} {L}` with names.

## Views
`viewFor(seat)` returns a plain object that `renderPanel(v, el, send)` draws on the phone and in the TV overlay:
`{title, text, q, opts[], input:{ph}, photo, btns:[{label,a,ghost}], links:[{label,href}], timerLeft (ms), mission (pinned text), buzz}`.
Keep it declarative: adding a feature means adding a view field plus a renderPanel branch.

## Rendering on the TV
`stage(st)` returns HTML per kind. `renderTV()` skips the work if `key=S.i|phase` and the HTML are unchanged. If the key is the same but the HTML differs, it adds class `still` to `#stage`, which disables all CSS animations (`#stage.still *{animation:none!important}`). Entrance animations only play on a new step.

## Connections
- PeerJS host id `PREFIX+ROOM`, retried on `unavailable-id`. Phones `peer.connect`. If not open within 7 s they switch to the relay (`&relay=1` forces it).
- Relay: `relay(K, topics, onMsg, onUp)` → `{up, pub(topic,obj)}`.
  - Topic base `p4t/`+first 16 bytes of sha256('topic:'+K). AES-GCM key = sha256('key:'+K).
  - Messages `{id,n,i,p}` chunked at 40 000 chars, deduped by id.
  - Brokers: `wss://broker.hivemq.com:8884/mqtt`, `wss://broker.emqx.io:8084/mqtt` (connect to both, publish to every connected one).
  - Phones publish on `up/<cid>` and listen on `down/<cid>` + `down/all`. The host broadcasts `{t:'who'}` when it connects. Phones ping every 10 s, and the host expires relay clients after 35 s.
- Name the prefix after the new game (do not reuse `p4t`/`passport4two-`), so two games never collide.

## Small things that mattered
- Wheel labels flipped when `cos(angle)<0`, so none are upside down.
- Animated SVG plane: SMIL didn't run, so it uses `requestAnimationFrame` + `getPointAtLength`.
- World map: d3-geo equirectangular path precomputed into `vendor/world.js` (handles the antimeridian).
- Images: Wikipedia REST summary API (`/api/rest_v1/page/summary/<title>`) at runtime. Rewrite the thumbnail to 1920 px. Have a colour-gradient fallback. (The build sandbox can't reach Wikipedia, so you can't check images before game night: choose famous article titles.)
- Phone reaction bar (❤️🔥😂😘🥂) → floating emoji on the TV. Cheap and loved.
- WebAudio sfx (ding/buzz/whoosh) start on the first user gesture.
- `#stage{align-items:safe center}` stops tall content clipping at the top.

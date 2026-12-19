# Testing a TV + phones game in the sandbox

1. Local servers (install once in the scratchpad: `cd srv && npm i peer aedes websocket-stream ws`), then copy `scripts/run.js` and `scripts/mq.js` into it.
   Background processes die between turns, so start them in the *same* command as the test, with guards:
   ```bash
   pgrep -f srv/run.js >/dev/null || (cd srv && nohup node run.js >/dev/null 2>&1 &)
   pgrep -f srv/mq.js  >/dev/null || (cd srv && nohup node mq.js  >/dev/null 2>&1 &)
   pgrep -f "http.server 8080" >/dev/null || (cd <site> && nohup python3 -m http.server 8080 >/dev/null 2>&1 &)
   sleep 2; timeout 500 node play.js
   ```
2. The TV url is `http://localhost:8080/?ps=127.0.0.1&pp=9000&mq=ws://127.0.0.1:8888`. Read the join URL from the QR caption.
3. `scripts/play.js` is the template: 1 TV (1920×1080) + N phones (390×844), one with `&relay=1`. It loops over: answer any options at random, fill textareas, upload a photo, click the first non-ghost button, click mission and timer controls once, and screenshot each new step kind (TV + phone). It reloads a phone at iteration 60 and the TV at 80, detects stuck steps, and prints `errors []` at the end.
4. Look at the screenshots with the Read tool. Check for clipping, overflow and contrast, and that the phone always shows an action.
5. Don't `rm -rf` screenshot folders (a safety check may block it). Write to a new folder per run (`shots1`, `shots2`, …).
6. Wikipedia and other image hosts are blocked in the sandbox. Missing images in screenshots are expected.

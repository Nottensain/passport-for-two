{
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const Q = new URLSearchParams(location.search);
const ROOM = Q.get('room');
const PS = Q.get('ps');
const PEER_OPTS = PS ? { host: PS, port: +(Q.get('pp') || 9000), path: '/', secure: false, debug: 1 } : { debug: 1 };
const PREFIX = 'pezsgo27-';
const KEY = 'pzsg-';
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(KEY + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch {} }
};
const MAXP = 6;
const LANGS = ['en', 'hu'];
const LNAME = { en: 'English', hu: 'Magyar', fr: 'Français' };
const BIG = 5; // from five players on, each round asks fewer questions so the evening stays about as long
// Christmas dress and Christmas questions, from December until Epiphany (?xmas=0 or 1 forces it)
const XMAS = false;
const EMOJIS = ['🍾', '🎉', '🪩', '🎆', '🐷', '🍀', '🦩', '👑', '🎩', '🦄', '🌙', '🔥'];
const XEMOJIS = ['🎅', '🎄', '⛄', '🦌', '🎁', '🔔', '⭐', '🧦', '🍪', '🐻‍❄️', '👑', '🦉'];
const SIGNS = XMAS ? XEMOJIS : EMOJIS;
const SHAPES = ['▲', '◆', '●', '■'];

// ---------- content ----------
const DATA = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(window.EG_DATA), c => c.charCodeAt(0))));
const ROUNDS = DATA.rounds;
const X = (en, hu, fr) => ({ en, hu, fr });
const same = s => ({ en: s, hu: s, fr: s });
const fill = (o, m) => { const r = {}; for (const l of LANGS) r[l] = String(o[l] ?? o.en).replace(/\{(\w+)\}/g, (_, k) => { const v = m[k]; return v === undefined ? '' : typeof v === 'object' ? v[l] : v; }); return r; };
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
// pick this game's questions, favouring those this TV has shown least
function drawPlan(star, guest, big) {
  const seen = store.get('seen') || {}, plan = {}, groups = new Set();
  // Christmas ones come first among the equally fresh, but only in season
  const least = ids => shuffle(ids).sort((a, b) => (seen[a.id] || 0) - (seen[b.id] || 0) || (b.x || 0) - (a.x || 0));
  for (const r of ROUNDS) {
    if (r.pick) {
      const want = big && r.small ? r.small : r.pick;
      const got = [], cnt = {}; let hu = 0;
      for (const x of least(r.steps.map((s, i) => ({ i, id: r.id + ':' + i, s, x: s.x })))) {
        if (got.length >= want) break;
        const s = x.s;
        if (s.star && !star) continue;
        // a taste of Christmas, not the whole round
        if (s.x && r.pick > 1 && (cnt.x || 0) >= Math.ceil(want / 2)) continue;
        if (s.g && groups.has(s.g)) continue;
        if (r.mix && (cnt[s.k] || 0) >= Math.min(r.mix[s.k], Math.ceil(want / 2))) continue;
        if (r.huMax && s.src === 'hu' && hu >= r.huMax) continue;
        got.push(x.i); cnt[s.k] = (cnt[s.k] || 0) + 1;
        if (s.x) cnt.x = (cnt.x || 0) + 1;
        if (s.g) groups.add(s.g);
        if (s.src === 'hu') hu++;
      }
      let order = shuffle(got);
      if (r.mix) { const A = order.filter(i => r.steps[i].k !== 'num'), B = order.filter(i => r.steps[i].k === 'num'); order = []; while (A.length || B.length) { if (A.length) order.push(A.shift()); if (B.length) order.push(B.shift()); } }
      plan[r.id] = order.map(i => ({ i, p: Array.isArray(r.steps[i].opts) && r.steps[i].a !== undefined ? shuffle(r.steps[i].opts.map((_, j) => j)) : null }));
    }
    if (r.items) {
      const ids = shuffle(least(r.items.map((o, i) => ({ i, id: r.id + ':it:' + i, x: o.x }))).slice(0, r.per * MAXP).map(x => x.i));
      plan[r.id + ':items'] = Array.from({ length: MAXP }, (_, j) => ids.slice(j * r.per, (j + 1) * r.per));
    }
  }
  plan.rules = shuffle(least(DATA.rules.map((_, i) => ({ i, id: 'rule:' + i })))).slice(0, ROUNDS.filter(r => r.rule).length).map(x => x.i);
  plan.order = Object.fromEntries(['mynum', 'act', 'mytrue', 'dare'].map((k, j) => [k, j]));
  return plan;
}
function build(plan) {
  const out = [{ k: 'lobby', r: -1 }, { k: 'open', r: -1 }];
  let nr = 0;
  ROUNDS.forEach((r, ri) => {
    out.push({ k: 'intro', r: ri });
    const list = r.turns ? Array.from({ length: MAXP }, (_, j) => ({ ...r.steps[0], turn: j, items: r.items ? (plan[r.id + ':items'][j] || []).map(i => r.items[i]) : undefined, ids: r.items ? (plan[r.id + ':items'][j] || []).map(i => r.id + ':it:' + i) : [] }))
      : (plan[r.id] || []).map(x => { const s = { ...r.steps[x.i], ids: [r.id + ':' + x.i] }; if (x.p) { s.a = x.p.indexOf(s.a); s.opts = x.p.map(j => r.steps[x.i].opts[j]); } return s; });
    list.forEach((s, j) => out.push({ ...s, r: ri, j, n: list.length }));
    if (r.stand) out.push({ k: 'stand', r: ri });
    if (r.rule) { const n = plan.rules[nr++]; out.push({ k: 'rule', r: ri, rule: n, ids: ['rule:' + n] }); }
  });
  out.push({ k: 'final', r: ROUNDS.length - 1 });
  return out;
}
// generous: people read in a second language, and a question ends as soon as everyone has answered
const TIMED = { mc: 50, tf: 40, num: 60, mynum: 60, mytrue: 45, likely: 45, star: 50, oracle: 50, sync: 45, quip: 150, wager: 60, twist: 45, act: 60, never: 45, dare: 40, cork: 10, zero: 15 };
const ANSWER = ['never', 'dare', 'cork', 'zero', 'oracle', 'mc', 'tf', 'num', 'mynum', 'mytrue', 'likely', 'star', 'sync', 'quip', 'wager', 'twist'];
const VOTE_SECS = 60;

// ---------- words ----------
const T = {
  next: X('Next', 'Tovább', 'Suivant'), cont: X('Continue', 'Tovább', 'Continuer'), start: X('Everyone is in: start!', 'Mindenki itt van: indulás!', 'Tout le monde est là : c’est parti !'),
  go: X("Let's go!", 'Gyerünk!', 'C’est parti !'), cap: X('You are the captain: you move the game on.', 'Te vagy a kapitány: te lépteted a játékot.', 'Tu es capitaine : c’est toi qui fais avancer le jeu.'),
  eyes: X('Eyes on the TV.', 'Nézd a tévét!', 'Regarde la télé.'), round: X('Round {n} of {m}', '{n}/{m}. kör', 'Manche {n} sur {m}'),
  locked: X('Locked in ✓', 'Rögzítve ✓', 'C’est noté ✓'), answered: X('{n} of {m} answered', '{n}/{m} válasz', '{n} réponses sur {m}'),
  right: X('Correct!', 'Helyes!', 'Correct !'), wrong: X('Not this time', 'Most nem', 'Pas cette fois'), slow: X('Too slow!', 'Lassú voltál!', 'Trop tard !'),
  pts: X('+{n} points', '+{n} pont', '+{n} points'), ptsneg: X('{n} points', '{n} pont', '{n} points'), nopts: X('No points this time', 'Most nincs pont', 'Pas de points cette fois'),
  sip: X('Take a sip! {g}', 'Igyál egy kortyot! {g}', 'Bois une gorgée ! {g}'), itwas: X('Answer: {a}', 'A válasz: {a}', 'Réponse : {a}'),
  t: X('True', 'Igaz', 'Vrai'), f: X('False', 'Hamis', 'Faux'), torf: X('True or false?', 'Igaz vagy hamis?', 'Vrai ou faux ?'),
  ynum: X('Your number', 'A te számod', 'Ton chiffre'), closest: X('Closest guess wins', 'A legközelebbi tipp nyer', 'Le plus proche gagne'), yguess: X('Your guess', 'A tipped', 'Ton estimation'), lock: X('Lock it in', 'Rögzítem', 'Valider'),
  close1: X('Closest!', 'Te voltál a legközelebb!', 'Le plus proche !'), closen: X('Number {n} closest', '{n}. legközelebbi', 'Numéro {n}'), noguess: X('No guess', 'Nem tippeltél', 'Pas de réponse'), numonly: X('Numbers only', 'Csak számot írj!', 'Un nombre, s’il te plaît'),
  change: X('You can still change it.', 'Még módosíthatod.', 'Tu peux encore changer.'),
  about: X("It's about you!", 'Rólad van szó!', 'C’est à propos de toi !'), poker: X('Poker face', 'Pókerarc', 'Garde ton sérieux'), yousaid: X('You said: {a}', 'A te válaszod: {a}', 'Tu as répondu : {a}'),
  spot: X('In the spotlight: {A}', 'Reflektorfényben: {A}', 'Sous les projecteurs : {A}'), says: X('{A} says:', '{A} ezt állítja:', '{A} dit :'),
  fooled: X('You fooled {n}!', 'Ennyi embert vertél át: {n}', 'Personnes piégées : {n}'),
  vote: X('Vote', 'Szavazz', 'Vote'), crowd: X('You voted with the crowd!', 'A többséggel szavaztál!', 'Tu as voté comme la majorité !'), alone: X('Not the popular choice', 'Nem ez volt a népszerű', 'Pas le choix de la majorité'),
  chosen: X('They chose you! Drink with pride {g}', 'Téged választottak! Igyál büszkén! {g}', 'C’est toi l’élu ! Bois avec fierté {g}'),
  partner: X('Your partner: {A}', 'A párod: {A}', 'Ton partenaire : {A}'), match: X('Match!', 'Egyezik!', 'Pareil !'), nomatch: X('No match', 'Nem egyezik', 'Différent'), noTalk: X('No talking!', 'Beszélni tilos!', 'Interdit de parler !'), solo: X('No partner this time', 'Most nincs párod', 'Pas de partenaire cette fois'), picked: X('{A} picked: {a}', '{A} választása: {a}', '{A} a choisi : {a}'),
  write: X('Write something funny', 'Írj valami vicceset', 'Écris quelque chose de drôle'), writeph: X('In your own language…', 'A saját nyelveden…', 'Dans ta langue…'), send: X('Send', 'Küldés', 'Envoyer'), iwrite: X('I am writing in:', 'Ezen a nyelven írok:', 'J’écris en :'),
  sent: X('Sent ✓', 'Elküldve ✓', 'Envoyé ✓'), waitothers: X('Waiting for the others.', 'Várjuk a többieket.', 'On attend les autres.'), trans: X('Translating…', 'Fordítás…', 'Traduction…'),
  best: X('Which is the funniest?', 'Melyik a legviccesebb?', 'Laquelle est la plus drôle ?'), votes: X('Votes for you: {n}', 'Rád szavaztak: {n}', 'Voix pour toi : {n}'), notown: X('(You cannot vote for your own.)', '(A sajátodra nem szavazhatsz.)', '(Pas pour la tienne !)'),
  youact: X('You act!', 'Te mutogatsz!', 'C’est à toi de mimer !'), actnow: X('No talking, no sounds. Start when everyone is ready.', 'Beszélni és hangot adni tilos. Indítsd, ha mindenki kész.', 'Ni mots, ni sons. Lance quand tout le monde est prêt.'), startt: X('Start {n} seconds', 'Indítás: {n} mp', 'Lancer {n} secondes'),
  shout: X('Shout your guesses!', 'Kiabáld be a tipped!', 'Crie tes réponses !'), acts: X('{A} acts', '{A} mutogat', '{A} mime'), whogot: X('Who guessed it?', 'Ki találta ki?', 'Qui a trouvé ?'), pass: X('Pass', 'Passz', 'Passer'), guessed: X('Guessed: {n}', 'Kitalálva: {n}', 'Trouvés : {n}'),
  pickl: X('Which language is hard for you?', 'Melyik nyelv nehéz neked?', 'Quelle langue est difficile pour toi ?'), pickls: X('No cheating with your mother tongue.', 'Anyanyelvvel csalni tilos.', 'On ne triche pas avec sa langue maternelle.'), sayit: X('Say it out loud, twice!', 'Mondd ki hangosan, kétszer!', 'Dis-le à voix haute, deux fois !'), hear: X('Hear it first', 'Hallgasd meg előbb', 'Écouter d’abord'), done: X('Done: let them judge', 'Kész: jöhet a pontozás', 'Fini : au jury'),
  choosing: X('{A} is choosing a language', '{A} nyelvet választ', '{A} choisit une langue'), listen: X('Listen carefully. You will judge.', 'Figyelj jól, te fogsz pontozni!', 'Écoute bien, tu vas juger.'), judge: X('How was {A}?', 'Milyen volt? {A}', 'Alors, {A} ?'),
  s1: X('Oh dear', 'Jaj', 'Aïe'), s2: X('Not bad', 'Nem rossz', 'Pas mal'), s3: X('Perfect!', 'Tökéletes!', 'Parfait !'), stars: X('{n} stars', '{n} csillag', '{n} étoiles'),
  bet: X('How much do you bet?', 'Mennyit teszel fel?', 'Combien tu mises ?'), betcat: X('Topic: {c}', 'Téma: {c}', 'Thème : {c}'), allin: X('Everything: {n}', 'Mindent: {n}', 'Tout : {n}'), points: X('{n} points', '{n} pont', '{n} points'), youbet: X('You bet {n}', 'A téted: {n}', 'Ta mise : {n}'), wonbet: X('You won the bet!', 'Megnyerted a fogadást!', 'Pari gagné !'), lostbet: X('Bet lost', 'Elvesztetted a fogadást', 'Pari perdu'), finish: X('Bottoms up! {g}', 'Fenékig! {g}', 'Finis ton verre ! {g}'),
  lead: X('You are in the lead!', 'Te vezetsz!', 'Tu es en tête !'), place: X('You are number {n}', 'A helyezésed: {n}.', 'Ta place : {n}'), won: X('You won! 🏆', 'Győztél! 🏆', 'Tu as gagné ! 🏆'), bye: X('Cheers to 2027! One last toast together.', 'Egészségünkre, 2027! Egy utolsó közös koccintás.', 'Santé ! Un dernier toast ensemble.'),
  secret1: X('Secret 1 of 2: a number', '1. titok a 2-ből: egy szám', 'Secret 1 sur 2 : un chiffre'), secret2: X('Secret 2 of 2: is this true about you?', '2. titok a 2-ből: igaz ez rád?', 'Secret 2 sur 2 : est-ce vrai pour toi ?'), secretn: X('Be honest. Nobody sees it yet; later they will guess.', 'Légy őszinte! Most még senki sem látja, később tippelni fognak.', 'Sois honnête. Personne ne le voit encore ; ils devineront plus tard.'), swap: X('Give me another one', 'Kérek másikat', 'Une autre question'),
  youin: X("You're in, {A}!", 'Bent vagy, {A}!', 'Tu y es, {A} !'), fillg: X('Fill your glass while the others join.', 'Tölts magadnak, amíg a többiek csatlakoznak.', 'Remplis ton verre en attendant les autres.'), waitcap: X('Waiting for the captain to start.', 'A kapitány indítja a játékot.', 'Le capitaine va lancer la partie.'), writing: X('(answering…)', '(válaszol…)', '(répond…)'),
  welcome: X('Welcome!', 'Isten hozott!', 'Bienvenue !'), stand: X('Look at the TV: who is winning?', 'Nézd a tévét: ki vezet?', 'Regarde la télé : qui gagne ?'), lastsip: X('Last place: take a sip! {g}', 'Utolsó hely: egy korty! {g}', 'Dernière place : une gorgée ! {g}'),
  oguess: X('What will {G} say?', 'Mit fog mondani? ({G})', 'Que va dire {G} ?'), truthk: X('Captain', 'Kapitány', 'Capitaine'), truth: X('What did {G} say? Tap it.', '{G} mit mondott? Nyomd meg!', 'Qu’a dit {G} ? Tape la réponse.'), truthn: X('Ask first, then tap the true answer. Everyone sees it on the TV.', 'Előbb kérdezzétek meg, aztán nyomd meg az igaz választ. A tévén mindenki látja.', 'Posez la question, puis tape la vraie réponse. Tout le monde la verra à la télé.'), truthw: X('Listen to {G}!', 'Most figyeljetek! {G} válaszol.', 'Écoutez {G} !'), ypick: X('Your guess: {a}', 'A tipped: {a}', 'Ton choix : {a}'), again: X('Play the song again', 'Még egyszer a dalt', 'Réécouter la chanson'),
  glassk: X('First things first', 'Először a lényeg'), glass: X("What's in your glass tonight?", 'Mi van ma este a poharadban?'), champ: X('🥂 Champagne', '🥂 Pezsgő'), fizz: X('🫧 Alcohol-free bubbles', '🫧 Alkoholmentes buborék'), glassn: X('Every toast counts the same, whatever is in the glass.', 'Minden koccintás ugyanannyit ér, bármi is van a pohárban.'),
  corkr: X('Get your fingers ready!', 'Melegítsd be az ujjaidat!'), tap: X('TAP! TAP! TAP!', 'ÜTÖGESD!'), popped: X('POP! You won!', 'PUKK! Te nyertél!'), taps: X('{n} taps', '{n} ütögetés'), startgo: X('Start!', 'Indulás!'),
  zeror: X('Watch the TV, then trust your gut.', 'Nézd a tévét, aztán bízz a megérzésedben!'), zstop: X('Press at ZERO', 'Nyomd meg NULLÁNÁL!'), zoff: X('You were off by {n} s', 'Ennyit tévedtél: {n} mp'),
  dpick: X('Pick your dare', 'Válassz feladatot!'), dchick: X("I'd rather sip {g}", 'Inkább iszom {g}'), dgo: X('Show time!', 'Műsoridő!'), ddone: X('Done: let them judge', 'Kész: jöhet a zsűri'), dchoosing: X('{A} is choosing a dare', '{A} feladatot választ'), dchicken: X('You chickened out', 'Megfutamodtál'), dwatch: X('Watch closely. You will judge.', 'Figyelj jól, te leszel a zsűri!'),
  only: X('Only you! Tell us the story.', 'Csak te! Halljuk a sztorit!'), honest: X('Honesty pays', 'Az őszinteség kifizetődik'), saint: X('What an angel 😇', 'Micsoda angyal 😇'), nrule: X('New house rule', 'Új házszabály'), rbreak: X('Break it and you sip.', 'Aki megszegi, iszik.'),
  midt: X('Get up! Glasses ready!', 'Felállni! Poharakat a kézbe!'), midh: X('HAPPY NEW YEAR!', 'BOLDOG ÚJ ÉVET!'), midx: X('Clink with everyone, hug everyone.', 'Koccints mindenkivel, ölelj meg mindenkit!'), resume: X('Back to the game', 'Vissza a játékhoz'),
  nothing: X('nothing', 'semmi', 'rien'),
};
const PL = { // words the phone needs before the TV answers
  who: X("Who's playing?", 'Ki játszik?', 'Qui joue ?'), name: X('Your first name', 'A keresztneved', 'Ton prénom'), av: X('Pick your sign', 'Válassz jelet', 'Choisis ton symbole'), join: X('Join the game', 'Csatlakozom', 'Rejoindre'), conn: X('Connecting to the TV…', 'Csatlakozás a tévéhez…', 'Connexion à la télé…'),
  ok: X('Connected', 'Kapcsolódva', 'Connecté'), okb: X('Connected (backup route)', 'Kapcsolódva (tartalék út)', 'Connecté (secours)'), re: X('Reconnecting…', 'Újracsatlakozás…', 'Reconnexion…'), bk: X('Trying the backup route…', 'Tartalék út…', 'Connexion de secours…'), bad: X('Could not connect. Check Wi-Fi and scan again.', 'Nem sikerült. Nézd meg a Wi-Fit, és szkenneld be újra a kódot!', 'Échec. Vérifie le Wi-Fi et rescanne le code.'),
  full: X('The game is full', 'A játék megtelt', 'La partie est complète'), time: X("Time's up!", 'Lejárt az idő!', 'Temps écoulé !'), rename: X('Change name', 'Név módosítása', 'Changer de nom'),
};

// ---------- sound ----------
let AC;
function audio() { try { AC = AC || new AudioContext(); AC.resume(); } catch {} }
function tone(freqs, dur = .18, type = 'sine', gap = .09, vol = .16) {
  if (!AC) return;
  freqs.forEach((f, i) => {
    const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + i * gap;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(AC.destination); o.start(t); o.stop(t + dur + .05);
  });
}
const sfx = {
  ding: () => tone([660, 880, 1320]), buzz: () => tone([220, 180], .25, 'square', .12, .08), tick: () => tone([1000], .05, 'square', .09, .05),
  join: () => tone([523, 784], .15, 'triangle'), clink: () => tone([2093, 2637, 3136], .5, 'sine', .05, .1),
  intro: () => XMAS ? tone([659, 659, 659, 659, 659, 659, 659, 784, 523, 587, 659], .3, 'triangle', .15) : tone([440, 523, 494, 440, 415, 440], .22, 'triangle', .13), end: () => tone([523, 659, 784, 1047, 1319], .35, 'triangle', .14),
};

function popSound(vol = .5) {
  if (!AC) return;
  const n = AC.sampleRate * .25 | 0, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (n * .12));
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), v = AC.createGain();
  s.buffer = b; f.type = 'lowpass'; f.frequency.value = 900; v.gain.value = vol; s.connect(f).connect(v).connect(AC.destination); s.start();
  tone([300, 140], .12, 'sine', .04, .3);
}
const AULD = { bpm: 104, n: [[-5, 1], [0, 1.5], [0, .5], [0, 1], [4, 1], [2, 1.5], [0, .5], [2, 1], [4, 1], [0, 1.5], [0, .5], [4, 1], [7, 1], [9, 3], [9, 1], [7, 1.5], [4, .5], [4, 1], [0, 1], [2, 1.5], [0, .5], [2, 1], [4, 1], [0, 1.5], [-3, .5], [-3, 1], [-5, 1], [0, 3]] };
// a carol from sheet music: [semitones above middle C, beats]
let tuneO = [];
function stopTune() { tuneO.forEach(o => { try { o.stop(); } catch {} }); tuneO = []; }
function playTune(tn) {
  stopTune();
  if (!AC || AC.state !== 'running') return false;
  let t = AC.currentTime + .25;
  for (const [n, b] of tn.n) {
    const d = b * 60 / tn.bpm, f = 523.25 * 2 ** (n / 12);
    for (const [m, vol] of [[1, .16], [2, .06], [4, .025]]) { // a music box
      const o = AC.createOscillator(), g = AC.createGain(), len = Math.max(.5, d * 1.3);
      o.frequency.value = f * m;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len / Math.sqrt(m));
      o.connect(g).connect(AC.destination); o.start(t); o.stop(t + len + .05); tuneO.push(o);
    }
    t += d;
  }
  return true;
}

// ---------- phone screen (also used for answering on the TV) ----------
function renderPanel(v, el, send) {
  let body = '';
  if (v.kicker) body += `<p class="kicker">${esc(v.kicker)}</p>`;
  if (v.title) body += `<h2>${esc(v.title)}</h2>`;
  if (v.big) body += `<div class="ph-big">${esc(v.big)}</div>`;
  if (v.say && voiceFor(v.say.l)) body += `<button class="ghost hear" data-say>🔊 ${esc(v.say.lab)}</button>`;
  if (v.text) body += `<p class="ph-text">${esc(v.text)}</p>`;
  if (v.q) body += `<p class="ph-q">${esc(v.q)}</p>`;
  if (v.timerLeft > 0) body += `<div class="ph-timer"><i style="--d:${v.timerLeft}ms;--p:${(v.timerLeft / v.timerTotal).toFixed(3)}"></i><span></span></div>`;
  if (v.opts) body += `<div class="ph-opts ${v.opts.length === 2 && !v.stack ? 'two' : ''} ${v.plain ? 'plain' : ''}">${v.opts.map((o, i) => `<button data-o="${i}" class="o${i % 4}${v.sel === i ? ' sel' : ''}"${v.disabled && v.disabled.includes(i) ? ' disabled' : ''}>${v.plain ? '' : `<span class="sh">${SHAPES[i % 4]}</span>`}<span>${esc(o)}</span></button>`).join('')}</div>`;
  if (v.tap) body += `<button class="tapper" data-tap><span>🍾</span><b>${esc(v.tap)}</b><i>0</i></button>`;
  if (v.stop) body += `<button class="stopper" data-stop>STOP</button>`;
  if (v.input) body += `<form class="ph-form"><textarea maxlength="70" rows="3" placeholder="${esc(v.input.ph)}"></textarea><div class="wl"><small>${esc(v.input.lab)}</small>${LANGS.map(l => `<button type="button" data-wl="${l}" class="${l === v.lang ? 'sel' : ''}">${LNAME[l]}</button>`).join('')}</div><button class="go">${esc(v.input.btn)}</button></form>`;
  if (v.num) body += `<form class="ph-form num"><input type="text" inputmode="decimal" autocomplete="off" placeholder="${esc(v.num.ph)}"><button class="go">${esc(v.num.btn)}</button></form>`;
  if (v.list) body += `<ul class="ph-list">${v.list.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
  if (v.btns) body += `<div class="ph-btns">${v.btns.map((b, i) => `<button data-b="${i}" class="${b.ghost ? 'ghost' : ''}">${esc(b.label)}</button>`).join('')}</div>`;
  if (v.note) body += `<p class="ph-note">${esc(v.note)}</p>`;
  const sig = JSON.stringify({ ...v, timerLeft: 0 });
  if (el._sig === sig && el.querySelector('.ph-body')) return;
  el._sig = sig;
  // a finger still busy with the last screen must not decide this one
  const heldTill = v.hold ? Date.now() + 900 : 0;
  el.innerHTML = `<div class="ph-top"><span class="ph-me">${esc(v.emo)} ${esc(v.me)}</span><span>${v.rank ? `${v.rank}. · ` : ''}${v.score}</span><button class="lg" data-lang title="Language / Nyelv / Langue">🌐 ${v.lang.toUpperCase()}</button></div><div class="ph-body">${body}</div>`;
  el.onclick = e => {
    const wl = e.target.closest('[data-wl]');
    if (wl) { el.querySelectorAll('[data-wl]').forEach(x => x.classList.toggle('sel', x === wl)); return; }
    if (e.target.closest('[data-say]')) return sayIt(v.say);
    if (e.target.closest('[data-lang]')) return send({ t: 'lang', l: LANGS[(LANGS.indexOf(v.lang) + 1) % LANGS.length] });
    const o = e.target.closest('[data-o]'), b = e.target.closest('[data-b]');
    if (o && !o.disabled && Date.now() > heldTill) { el.querySelectorAll('[data-o]').forEach(x => x.classList.toggle('sel', x === o)); send({ t: 'ans', id: v.id, sec: v.sec, val: +o.dataset.o }); }
    if (b) { b.disabled = true; setTimeout(() => { b.disabled = false; }, 600); send({ t: 'act', id: v.id, a: v.btns[+b.dataset.b].a }); }
  };
  clearInterval(el._t);
  const tp = el.querySelector('[data-tap]');
  if (tp) {
    let n = 0, sent = 0, late;
    const push = () => { sent = Date.now(); late = 0; send({ t: 'ans', id: v.id, sec: v.sec, val: n }); };
    tp.addEventListener('pointerdown', e => { e.preventDefault(); n++; tp.querySelector('i').textContent = n; tp.style.setProperty('--w', (n % 2 ? 1 : -1) * Math.min(9, 2 + n / 12) + 'deg'); if (n % 10 === 0) { try { navigator.vibrate && navigator.vibrate(15); } catch {} } if (!late) late = setTimeout(push, Math.max(0, 300 - (Date.now() - sent))); });
  }
  const sb = el.querySelector('[data-stop]');
  if (sb) sb.addEventListener('pointerdown', e => { e.preventDefault(); if (sb.disabled) return; sb.disabled = true; send({ t: 'ans', id: v.id, sec: v.sec, val: 0 }); });
  const tm = el.querySelector('.ph-timer');
  if (tm) {
    const end = Date.now() + v.timerLeft, sp = tm.querySelector('span'); let buzzed = false;
    const t = () => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      sp.textContent = left ? left : PL.time[v.lang];
      if (!left) { clearInterval(el._t); if (!buzzed) { buzzed = true; try { navigator.vibrate && navigator.vibrate([200, 80, 200]); } catch {} } }
    };
    t(); el._t = setInterval(t, 250);
    requestAnimationFrame(() => tm.classList.add('run'));
  }
  const f = el.querySelector('.ph-form');
  if (f) f.onsubmit = e => {
    e.preventDefault();
    const inp = f.querySelector('textarea,input');
    let val = inp.value.trim();
    if (!val) return inp.focus();
    if (v.num) {
      const n = parseNum(val);
      if (!isFinite(n)) { inp.value = ''; inp.placeholder = v.num.bad; return; }
      val = n;
    }
    const w = f.querySelector('[data-wl].sel');
    send({ t: 'ans', id: v.id, sec: v.sec, val, wl: w ? w.dataset.wl : undefined });
  };
}
// the phone's own voice reads the tongue twister; without a voice for that language there is no button
const voiceFor = l => { try { return speechSynthesis.getVoices().find(x => x.lang.toLowerCase().startsWith(l)); } catch { return null; } };
voiceFor('hu'); // some browsers only start loading their voices when asked
function sayIt(s) {
  try {
    const u = new SpeechSynthesisUtterance(s.text), vo = voiceFor(s.l);
    u.voice = vo; u.lang = vo.lang; u.rate = .8;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  } catch {}
}
function parseNum(s) {
  s = String(s).toLowerCase().replace(/[\s'’]/g, '');
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, ''); else s = s.replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(s) ? parseFloat(s) : NaN;
}

// ---------- backup route: encrypted relay over public MQTT brokers ----------
const BROKERS = Q.get('mq') ? [Q.get('mq')] : ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
async function relay(K, topics, onMsg, onUp) {
  const enc = new TextEncoder();
  const h = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
  const base = 'pezsgo/' + [...(await h('topic:' + K)).slice(0, 16)].map(b => b.toString(16).padStart(2, '0')).join('');
  const key = await crypto.subtle.importKey('raw', await h('key:' + K), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const seen = new Set(), parts = {}, clients = [];
  const recv = async (topic, buf) => {
    let m; try { m = JSON.parse(buf.toString()); } catch { return; }
    if (!m || !m.id || seen.has(m.id + ':' + m.i)) return;
    seen.add(m.id + ':' + m.i);
    let s = m.p;
    if (m.n > 1) {
      const P = parts[m.id] = parts[m.id] || [];
      P[m.i] = m.p;
      for (let i = 0; i < m.n; i++) if (P[i] === undefined) return;
      s = P.join(''); delete parts[m.id];
    }
    try {
      const [a, b] = s.split('.');
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(a) }, key, unb64(b));
      onMsg(JSON.parse(new TextDecoder().decode(pt)), topic.slice(base.length + 1));
    } catch {}
  };
  for (const url of BROKERS) {
    try {
      const c = mqtt.connect(url, { clientId: 'pzsg_' + rid(), clean: true, reconnectPeriod: 3000, connectTimeout: 8000, keepalive: 30 });
      c.on('connect', () => { c.subscribe(topics.map(t => base + '/' + t), { qos: 0 }); onUp && onUp(); });
      c.on('message', recv);
      c.on('error', () => {});
      clients.push(c);
    } catch {}
  }
  return {
    get up() { return clients.some(c => c.connected); },
    async pub(t, obj) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj))));
      const s = b64(iv) + '.' + b64(ct), id = rid(), CH = 40000, n = Math.ceil(s.length / CH) || 1;
      for (const c of clients) if (c.connected) for (let i = 0; i < n; i++) c.publish(base + '/' + t, JSON.stringify({ id, n, i, p: s.slice(i * CH, (i + 1) * CH) }), { qos: 0 });
    },
  };
}

let wakeLock = null;
async function keepAwake() {
  try {
    if ('wakeLock' in navigator && document.visibilityState === 'visible' && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    }
  } catch {}
}
addEventListener('pointerdown', keepAwake, true);
document.addEventListener('visibilitychange', keepAwake);

// in season the rounds take turns in fir green, burgundy and winter night, all with gold
const XCOL = [['#3a0d14', '#ffd98a', '#e8283c'], ['#0d2a1b', '#ffd166', '#ff5a5f'], ['#0f1b38', '#ffe08a', '#7cc4ff']];
const colOf = (rd, ri) => XMAS ? XCOL[ri % 3] : rd.col;
function theme(el, col) { ['--c1', '--c2', '--c3'].forEach((k, i) => el.style.setProperty(k, col[i])); }
const LOBBY_COL = ['#0c1230', '#ffd166', '#ff5fa2'];

// a tower of New Year's things in gold line and colour, drawn from code
function garland() {
  const Y = '#ffd166', P = '#ff5fa2', T = '#2fd3c0', W = '#fff8ea', G = '#1f6b45';
  const star = (x, y, r, c, k = 0) => `<path class="lt l${k % 4}" transform="translate(${x} ${y}) scale(${r / 10})" d="M0-10Q1.5-1.5 10 0 1.5 1.5 0 10-1.5 1.5-10 0-1.5-1.5 0-10Z" fill="${c}"/>`;
  const glass = (x, y, rot) => `<g transform="translate(${x} ${y}) rotate(${rot})"><path d="M-17-60H17L12-8Q0 8-12-8Z" fill="#ffffff22" stroke="${W}" stroke-width="3"/><path d="M-15-42H15L11-9Q0 5-11-9Z" fill="${Y}"/><path d="M0 0V46M-16 48H16" stroke="${W}" stroke-width="4" stroke-linecap="round"/><circle cx="-4" cy="-20" r="2.6" fill="#fff"/><circle cx="5" cy="-30" r="2" fill="#fff"/><circle cx="1" cy="-37" r="1.7" fill="#fff"/></g>`;
  const burst = (x, y, r, c, c2) => Array.from({ length: 12 }, (_, i) => `<path d="M0 ${-r * .3}V${i % 2 ? -r : -r * .72}" transform="translate(${x} ${y}) rotate(${i * 30})" stroke="${i % 2 ? c : c2}" stroke-width="5" stroke-linecap="round"/>`).join('');
  let s = burst(90, 95, 72, Y, P) + star(28, 190, 13, T, 1) + star(152, 178, 10, W, 2);
  s += `<g transform="translate(90 275)"><circle r="62" fill="#0006" stroke="${Y}" stroke-width="7"/>${Array.from({ length: 12 }, (_, i) => `<path d="M0-50V-42" transform="rotate(${i * 30})" stroke="${W}" stroke-width="4"/>`).join('')}<path d="M0 6V-40" stroke="${W}" stroke-width="6" stroke-linecap="round"/><path d="M0 0V-28" transform="rotate(-9)" stroke="${P}" stroke-width="8" stroke-linecap="round"/><circle r="6" fill="${Y}"/></g>`;
  s += star(30, 372, 12, P, 3) + star(148, 392, 15, Y, 0) + glass(64, 485, 14) + glass(118, 485, -14) + star(91, 405, 12, W, 2);
  s += burst(90, 640, 60, T, Y) + star(24, 580, 9, W, 1) + star(158, 715, 11, P, 2);
  s += `<g transform="translate(90 965) rotate(6)"><path d="M-34 0V-120Q-34-150-14-172V-215H14V-172Q34-150 34-120V0Z" fill="${G}"/><path d="M-15-215H15V-168Q0-160-15-168Z" fill="${Y}"/><path d="M-10-215V-232Q0-242 10-232V-215Z" fill="#d9a86c"/><rect x="-34" y="-105" width="68" height="62" fill="${W}"/><text y="-66" text-anchor="middle" font-family="Yeseva One,Georgia,serif" font-size="25" fill="#0c1230">2027</text></g>` + star(30, 800, 12, Y, 3) + star(155, 830, 9, W, 1);
  return `<svg viewBox="0 0 180 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${s}</svg>`;
}
// quiet snow behind the questions
function snowfall() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas'); c.id = 'snow'; document.body.prepend(c);
  const g = c.getContext('2d'); let F = [], last = 0;
  const size = () => { c.width = innerWidth; c.height = innerHeight; F = Array.from({ length: 70 }, () => ({ x: Math.random() * c.width, y: Math.random() * c.height, r: 1 + Math.random() * 3, v: 12 + Math.random() * 28, p: Math.random() * 6 })); };
  size(); addEventListener('resize', size);
  const f = t => {
    requestAnimationFrame(f);
    if (t - last < 33) return;
    const dt = Math.min(.1, (t - last) / 1000); last = t;
    g.clearRect(0, 0, c.width, c.height); g.fillStyle = 'rgba(255,226,150,.4)'; g.beginPath();
    for (const o of F) { o.y -= o.v * dt * 1.6; o.p += dt; if (o.y < -5) { o.y = c.height + 5; o.x = Math.random() * c.width; } const x = o.x + Math.sin(o.p) * 9; g.moveTo(x + o.r, o.y); g.arc(x, o.y, o.r, 0, 7); }
    g.fill();
  };
  requestAnimationFrame(f);
}

// =====================================================================
// PHONE
// =====================================================================
function phone() {
  document.body.className = 'phone xmas';
  ['#hud', '#board', '#folk'].forEach(s => $(s) && $(s).remove());
  theme(document.body, LOBBY_COL);
  const root = $('#stage');
  const K = Q.get('k');
  let cid = store.get('cid');
  if (!cid) { cid = Math.random().toString(36).slice(2); store.set('cid', cid); }
  let name = store.get('name') || '', emo = store.get('emo') || '';
  if (!SIGNS.includes(emo)) emo = '';
  let lang = store.get('lang');
  if (!LANGS.includes(lang)) { const n = (navigator.language || 'en').slice(0, 2); lang = LANGS.includes(n) ? n : 'en'; }
  let peer, conn, lastId = null, retrying = false, mode = null, R = null, fbT, pingT, gotView = false, st = ['', false];
  const P = k => PL[k][lang];

  const bar = document.createElement('div'); bar.id = 'status'; document.body.append(bar);
  const setStatus = (k, ok) => { st = [k, ok]; bar.textContent = k ? P(k) : ''; bar.className = ok ? 'ok' : ''; };

  function ask() {
    const draft = $('#nm') ? $('#nm').value : name;
    root.innerHTML = `<div class="ph-body join"><div class="langs">${LANGS.map(l => `<button type="button" data-l="${l}" class="${l === lang ? 'sel' : ''}">${LNAME[l]}</button>`).join('')}</div><h2>${esc(P('who'))}</h2>
      <form class="ph-form"><input id="nm" maxlength="14" autocomplete="off" value="${esc(draft)}" placeholder="${esc(P('name'))}">
      <p class="ph-text">${esc(P('av'))}</p><div class="emos">${SIGNS.map(e => `<button type="button" class="${e === emo ? 'sel' : ''}" data-e="${e}">${e}</button>`).join('')}</div>
      <button class="go">${esc(P('join'))}</button></form></div>`;
    root.querySelector('.langs').onclick = e => { const b = e.target.closest('[data-l]'); if (!b) return; lang = b.dataset.l; store.set('lang', lang); document.documentElement.lang = lang; ask(); };
    root.querySelector('.emos').onclick = e => { const b = e.target.closest('[data-e]'); if (!b) return; emo = b.dataset.e; root.querySelectorAll('[data-e]').forEach(x => x.classList.toggle('sel', x === b)); };
    root.querySelector('form').onsubmit = e => {
      e.preventDefault();
      name = $('#nm').value.trim();
      if (!name) { $('#nm').focus(); return; }
      if (!emo) emo = SIGNS[Math.random() * SIGNS.length | 0];
      store.set('name', name); store.set('emo', emo); store.set('lang', lang);
      start();
    };
  }
  const hello = () => ({ t: 'hello', cid, name, emo, lang });
  let lastFk = '';
  function onData(d) {
    if (d.t === 'full') { root.innerHTML = `<div class="ph-body"><h2>${esc(P('full'))}</h2></div>`; return; }
    if (d.t !== 'view') return;
    gotView = true;
    if (mode === 'relay') setStatus('okb', true);
    const v = d.view;
    if (v.lang !== lang) { lang = v.lang; store.set('lang', lang); setStatus(...st); rn.textContent = P('rename'); }
    document.documentElement.lang = lang;
    theme(document.body, v.col);
    if (v.id !== lastId && v.buzz) { try { navigator.vibrate && navigator.vibrate([120, 60, 120]); } catch {} }
    if (v.id !== lastId) scrollTo(0, 0);
    const fld = root.querySelector('.ph-form textarea, .ph-form input');
    const fk = [v.id, v.sec, v.q, !!v.input, !!v.num].join('|'), sameF = fk === lastFk; lastFk = fk;
    const draft = fld && sameF ? fld.value : '', focused = fld && document.activeElement === fld;
    const wl = root.querySelector('[data-wl].sel'), wlv = wl && sameF ? wl.dataset.wl : null;
    lastId = v.id;
    // an answer can get lost on bad Wi-Fi: if the TV still has not seen it, send it again
    if (pend && (v.ack || pend.m.id !== v.id || pend.m.sec !== v.sec)) pend = null;
    if (pend && Date.now() - pend.t > 1500) { pend.t = Date.now(); console.log('resend', JSON.stringify(pend.m)); send(pend.m); }
    renderPanel(v, root, send);
    const nf = root.querySelector('.ph-form textarea, .ph-form input');
    if (nf && nf !== fld && sameF) {
      if (wlv) root.querySelectorAll('[data-wl]').forEach(x => x.classList.toggle('sel', x.dataset.wl === wlv));
      if (draft || focused) { nf.value = draft; if (focused) { nf.focus(); try { nf.setSelectionRange(draft.length, draft.length); } catch {} } }
    }
  }
  let pend = null;
  function send(m) {
    if (m.t === 'ans' && !(pend && pend.m === m)) pend = { m, t: Date.now() };
    if (mode === 'relay' && R) R.pub('up', { cid, d: m });
    else if (conn && conn.open) conn.send(m);
  }
  function retry() {
    if (retrying || mode === 'relay') return;
    retrying = true; mode = null;
    setStatus('re');
    setTimeout(() => { retrying = false; try { peer && peer.destroy(); } catch {} connect(); }, 2000);
    fallbackSoon();
  }
  function connect() {
    if (mode === 'relay' || Q.get('relay')) return;
    if (!window.RTCPeerConnection) return fallbackSoon(0);
    setStatus('conn');
    try { peer = new Peer(PEER_OPTS); } catch { return fallbackSoon(0); }
    peer.on('open', () => {
      conn = peer.connect(PREFIX + ROOM, { reliable: true });
      conn.on('open', () => {
        if (mode === 'relay') { try { peer.destroy(); } catch {} return; }
        mode = 'rtc'; clearTimeout(fbT); fbAt = 0;
        setStatus('ok', true); conn.send(hello());
      });
      conn.on('data', onData); conn.on('close', retry); conn.on('error', retry);
    });
    peer.on('error', retry); peer.on('disconnected', retry);
  }
  // start the backup route once; repeated WebRTC errors must not keep pushing it back
  let fbAt = 0;
  function fallbackSoon(ms = 7000) {
    if (!K || R) return;
    const at = Date.now() + ms;
    if (fbAt && fbAt <= at) return;
    fbAt = at;
    clearTimeout(fbT);
    fbT = setTimeout(async () => {
      fbAt = 0;
      if (mode === 'rtc' || R) return;
      setStatus('bk');
      try {
        R = await relay(K, ['down/' + cid, 'down/all'], d => d.t === 'who' ? R.pub('up', { cid, d: hello() }) : onData(d), () => { if (mode === 'relay') R.pub('up', { cid, d: hello() }); });
        mode = 'relay';
        try { peer && peer.destroy(); } catch {}
        const hi = () => R.up ? R.pub('up', { cid, d: hello() }) : setTimeout(hi, 500);
        hi();
        clearInterval(pingT); pingT = setInterval(() => { if (R.up) R.pub('up', { cid, d: gotView ? { t: 'ping' } : hello() }); }, 10000);
      } catch { setStatus('bad'); }
    }, ms);
  }
  function start() {
    if ($('#rename')) $('#rename').textContent = P('rename');
    root.innerHTML = `<div class="ph-body"><h2>${esc(P('conn'))}</h2></div>`;
    connect();
    fallbackSoon(Q.get('relay') ? 0 : 7000);
  }
  const rb = document.createElement('div');
  rb.id = 'react';
  rb.innerHTML = ['🥂', '😂', '❤️', '👏', '🎆'].map(e => `<button aria-label="${e}">${e}</button>`).join('');
  let lastR = 0;
  rb.onclick = e => {
    const b = e.target.closest('button'); if (!b || Date.now() - lastR < 250) return; lastR = Date.now();
    b.animate([{ transform: 'scale(1.4)' }, { transform: 'scale(1)' }], 250);
    send({ t: 'react', e: b.textContent });
  };
  document.body.append(rb);
  const rn = document.createElement('button');
  rn.id = 'rename'; rn.textContent = P('rename');
  rn.onclick = () => { store.set('name', ''); location.reload(); };
  document.body.append(rn);
  if (name) start(); else ask();
}

// =====================================================================
// LIVE TRANSLATION (built into desktop Chrome/Edge, runs on the laptop itself)
// =====================================================================
const TR = {
  st: 'Translator' in self ? 'need' : 'no', m: {}, pct: 0, busy: false, onchange() {},
  pairs(langs) { const out = []; for (const a of langs) for (const b of langs) if (a !== b) out.push([a, b]); return out; },
  has(langs) { return this.pairs(langs).every(([a, b]) => this.m[a + b]); },
  async init(langs, quiet) {
    if (this.st === 'no' || this.busy) return;
    const todo = this.pairs(langs).filter(([a, b]) => !this.m[a + b]);
    if (!todo.length) { this.st = 'ready'; return; }
    this.busy = true;
    await Promise.all(todo.map(async ([a, b]) => {
      const o = { sourceLanguage: a, targetLanguage: b };
      try {
        const av = await Translator.availability(o);
        if (av === 'unavailable') return;
        if (quiet && av !== 'available') return;
        if (av !== 'available') { this.st = 'load'; this.onchange(); }
        this.m[a + b] = await Translator.create({ ...o, monitor: m => m.addEventListener('downloadprogress', e => { const p = Math.round(e.loaded * 100); if (p !== this.pct) { this.pct = p; this.onchange(); } }) });
      } catch {}
    }));
    this.busy = false;
    this.st = this.has(langs) ? 'ready' : 'need';
    this.onchange();
  },
  async one(text, a, b) {
    if (a === b) return text;
    const run = async (t, x, y) => { const m = this.m[x + y]; if (!m) return null; const r = await Promise.race([m.translate(t), new Promise(res => setTimeout(() => res(null), 9000))]); return r ? String(r).trim() : null; };
    try {
      if (this.m[a + b]) return await run(text, a, b);
      if (a !== 'en' && b !== 'en') { const e = await run(text, a, 'en'); return e && await run(e, 'en', b); }
    } catch {}
    return null;
  },
  async all(text, src) { const r = await Promise.all(LANGS.map(l => this.one(text, src, l))); return { en: r[0], hu: r[1], fr: r[2], src, raw: text }; },
};

// =====================================================================
// TV / HOST
// =====================================================================
function host() {
  document.body.className = 'tv';
  $('#folk').innerHTML = garland();
  document.body.classList.add('xmas'); snowfall();
  const mkRoom = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random() * 24 | 0]).join('');
  const mkKey = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => 'abcdefghijkmnopqrstuvwxyz2345678'[b % 32]).join('');
  let S = store.get('state');
  const blank = () => ({ i: 0, phase: 'ask', p: {}, order: [], ans: {}, res: {}, snap: {}, sec: {}, last: {}, sip: [], stats: {}, tw: [], cap: null, qStart: 0, qEnd: 0 });
  // the two guests come from the link (#star=Name&guest=Name) or the lobby button, and stay on this TV.
  // star: the others answer about them. guest: sits in the room and gives the true answers.
  const H = new URLSearchParams(location.hash.slice(1));
  for (const k of ['star', 'guest']) if (H.get(k) !== null) store.set(k, H.get(k).trim().slice(0, 20));
  const star = () => store.get('star') || '', guest = () => store.get('guest') || '';
  let STEPS;
  const crowd = () => S.order.filter(s => S.p[s]).length >= BIG;
  const newPlan = () => { S.star = star(); S.guest = guest(); S.big6 = crowd(); S.xm = XMAS; S.rev = DATA.rev; S.plan = drawPlan(S.star, S.guest, S.big6); STEPS = build(S.plan); };
  // names, number of players or the season changed since the questions were drawn
  const stale = () => S.star !== star() || S.guest !== guest() || S.big6 !== crowd() || S.xm !== XMAS || S.rev !== DATA.rev;
  const fresh = () => ({ v: DATA.version, room: (S && S.room) || mkRoom(), key: (S && S.key) || mkKey(), ...blank() });
  if (!S || S.v !== DATA.version) { S = fresh(); newPlan(); } else if (S.i === 0 && stale()) newPlan(); else STEPS = build(S.plan);
  const M = { on: false, hit: false, done: false };
  let peer, net = '…', tries = 0, toastT, armT, revealT, R = null, upT = 0;
  const conns = new Map();

  const save = () => store.set('state', S);
  const step = () => STEPS[S.i];
  const round = st => ROUNDS[st.r];
  const seats = () => S.order.filter(s => S.p[s]);
  const nm = s => S.p[s] ? S.p[s].name : '?';
  const em = s => S.p[s] ? S.p[s].emo : '';
  const who = s => `${em(s)} ${nm(s)}`;
  const gl = s => S.p[s] && S.p[s].gl === 'f' ? '🫧' : '🥂';
  const online = s => [...conns.values()].includes(+s);
  const ans = () => (S.ans[S.i] = S.ans[S.i] || {});
  const res = () => (S.res[S.i] = S.res[S.i] || {});
  const usedLangs = () => LANGS.filter(l => l !== 'fr' || seats().some(s => S.p[s].lang === 'fr'));
  const joinUrl = () => location.origin + location.pathname + '?room=' + S.room + '&k=' + S.key + (PS ? `&ps=${PS}&pp=${Q.get('pp') || 9000}` : '') + (Q.get('mq') ? '&mq=' + encodeURIComponent(Q.get('mq')) : '');
  const stat = s => (S.stats[s] = S.stats[s] || { right: 0, close: 0, fooled: 0, funny: 0, act: 0, sync: 0, star: 0 });
  const ranked = () => seats().slice().sort((a, b) => S.p[b].score - S.p[a].score || nm(a).localeCompare(nm(b)));
  const rankOf = s => ranked().findIndex(x => S.p[x].score === S.p[s].score) + 1;
  const F = (o, m) => fill(o, { S: S.star, G: S.guest, ...m });
  const off = rd => (rd.star && !S.star) || (rd.gran && !S.guest) || (rd.xmas && !S.xm);
  const actSecs = () => S.big6 ? 45 : TIMED.act;
  const liveRounds = () => ROUNDS.map((r, i) => i).filter(i => !off(ROUNDS[i]));

  // ---- networking ----
  function openPeer() {
    peer = new Peer(PREFIX + S.room, PEER_OPTS);
    peer.on('open', () => { tries = 0; net = 'online'; renderTV(); });
    peer.on('connection', c => { c.on('data', d => onData(c, d)); c.on('close', () => { conns.delete(c); renderTV(); }); });
    peer.on('disconnected', () => { net = '…'; renderTV(); setTimeout(() => { try { if (!peer.destroyed) peer.reconnect(); } catch {} }, 1500); });
    peer.on('error', e => {
      if (e.type === 'unavailable-id') {
        peer.destroy();
        if (++tries > 4) { S.room = mkRoom(); save(); tries = 0; }
        setTimeout(openPeer, 2500);
      } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) {
        net = 'offline'; renderTV();
        setTimeout(() => { if (peer.disconnected || peer.destroyed) { try { peer.destroy(); } catch {} openPeer(); } }, 4000);
      }
    });
  }
  function onData(c, d) {
    if (!d || typeof d !== 'object') return;
    if (d.t === 'hello') {
      if (typeof d.cid !== 'string') return;
      let seat = seats().find(s => S.p[s].cid === d.cid);
      if (!seat) {
        if (seats().length >= MAXP) { c.send({ t: 'full' }); return; }
        seat = Math.max(0, ...S.order) + 1;
        S.p[seat] = { cid: d.cid, name: '?', emo: '🙂', lang: 'en', score: 0, sips: 0 };
        S.order.push(seat);
        if (!S.cap) S.cap = seat;
        sfx.join();
      }
      for (const [k, v] of conns) if (v === seat && k !== c) conns.delete(k);
      let n = String(d.name || 'Player').slice(0, 14).trim() || 'Player';
      const taken = x => seats().some(s => s !== seat && nm(s).toLowerCase() === x.toLowerCase());
      if (taken(n)) { let k = 2; while (taken(n + ' ' + k)) k++; n += ' ' + k; }
      Object.assign(S.p[seat], { name: n, emo: sign(seat, d.emo), lang: LANGS.includes(d.lang) ? d.lang : S.p[seat].lang });
      conns.set(c, seat);
      if (!S.sec[seat]) S.sec[seat] = { n: { q: freeQ('n') }, t: { q: freeQ('t') } };
      TR.init(usedLangs(), true);
      return update();
    }
    const seat = conns.get(c);
    if (seat && S.p[seat]) handle(seat, d);
  }
  // everyone gets a sign of their own: the first to pick one keeps it
  function sign(seat, e) {
    const used = seats().filter(s => s !== seat).map(em), cur = S.p[seat].emo;
    if ([...EMOJIS, ...XEMOJIS].includes(e) && !used.includes(e)) return e;
    if (cur !== '🙂') return cur;
    return shuffle(SIGNS.filter(x => !used.includes(x)))[0] || cur;
  }
  const POOL = { n: DATA.mynum, t: DATA.mytrue };
  function freeQ(k, not = -1) {
    const used = new Set(Object.values(S.sec).map(x => x[k].q));
    const all = POOL[k].map((_, i) => i).filter(i => i !== not && (XMAS || !POOL[k][i].x));
    const free = all.filter(i => !used.has(i));
    return freshest(free.length ? free : all, i => 'sec' + k + ':' + i, i => XMAS && POOL[k][i].x && Math.random() < .5 ? -.5 : 0);
  }
  // one at random among those this TV has shown least, also across games
  function freshest(list, id, bonus = () => 0) {
    const seen = store.get('seen') || {}, sc = new Map(list.map(i => [i, (seen[id(i)] || 0) + bonus(i)])), min = Math.min(...sc.values());
    const best = list.filter(i => sc.get(i) === min);
    return best[Math.random() * best.length | 0];
  }
  function markSeen(ids) { const seen = store.get('seen') || {}; ids.forEach(id => { seen[id] = (seen[id] || 0) + 1; }); store.set('seen', seen); }
  const ready = s => S.sec[s] && S.sec[s].n.v !== undefined && S.sec[s].t.v !== undefined;
  function broadcast() {
    upT = Date.now();
    for (const [c, seat] of conns) if (c.open && S.p[seat]) { try { c.send({ t: 'view', view: viewFor(seat) }); } catch {} }
  }
  function update() { save(); renderTV(); broadcast(); }

  // ---- game flow ----
  // whose turn is it in the one-turn-each rounds? Different order in each round.
  function turnSeat(st) { const l = seats(); return st.turn < l.length ? l[(st.turn + S.plan.order[st.k]) % l.length] : null; }
  function enter() {
    const st = step(), rd = round(st);
    S.phase = 'ask'; S.qStart = S.qEnd = 0; S.last = {}; S.sip = []; S.big = 0;
    delete S.ans[S.i]; delete S.res[S.i];
    S.snap[S.i] = Object.fromEntries(seats().map(s => [s, [S.p[s].score, S.p[s].sips]]));
    if (rd && off(rd)) { S.phase = 'skip'; return; }
    if (rd && rd.turns) {
      if (st.k !== 'intro' && st.k !== 'rule' && st.k !== 'stand') {
        const w = turnSeat(st);
        const sc = w && S.sec[w];
        if (!w || (st.k === 'mynum' && (!sc || sc.n.v === undefined)) || (st.k === 'mytrue' && (!sc || sc.t.v === undefined))) { S.phase = 'skip'; return; }
        S.res[S.i] = st.k === 'mynum' ? { w, q: sc.n.q, a: sc.n.v } : st.k === 'mytrue' ? { w, q: sc.t.q, a: sc.t.v } : st.k === 'act' ? { w, idx: 0, log: [] } : { w };
        if (st.k === 'act' || st.k === 'dare') S.phase = 'ready';
      }
    }
    if (st.k === 'cork' || st.k === 'zero') S.phase = 'ready';
    if (st.ids && st.ids.length) markSeen(st.ids);
    if (st.k === 'mynum' || st.k === 'mytrue') markSeen([(st.k === 'mynum' ? 'secn:' : 'sect:') + res().q]);
    if (st.k === 'sync') makePairs(st);
    if (st.tune) setTimeout(() => { if (step() === st && S.phase === 'ask') playTune(st.tune); }, 900);
    if (st.k === 'wager') S.phase = 'bet';
    if (S.phase === 'ask' && TIMED[st.k]) startClock(TIMED[st.k]);
    if (st.k === 'stand') { const r = ranked(); if (r.length > 1 && S.p[r[0]].score !== S.p[r[r.length - 1]].score) sip([r[r.length - 1]]); }
    if (st.k === 'intro') sfx.intro();
    if (st.k === 'final') { sfx.end(); setTimeout(() => confetti(400), 400); }
  }
  function go(d) {
    clearTimeout(armT); clearTimeout(revealT); stopTune();
    document.querySelectorAll('.floaty').forEach(e => e.remove());
    parts = []; // confetti stays with its own screen
    for (let guard = 0; guard < 60; guard++) {
      S.i = Math.max(0, Math.min(STEPS.length - 1, S.i + d));
      if (d < 0) { // going back also takes back the points and sips of that step
        const sn = S.snap[S.i];
        if (sn) for (const s of seats()) if (sn[s]) { S.p[s].score = sn[s][0]; S.p[s].sips = sn[s][1]; }
      }
      if (S.i === 0) { S.phase = 'ask'; break; }
      enter();
      if (S.phase !== 'skip') break;
    }
    update();
  }
  function skipRound() {
    const r = step().r;
    let j = S.i + 1;
    while (j < STEPS.length - 1 && STEPS[j].r === r && STEPS[j].k !== 'stand' && STEPS[j].k !== 'rule') j++;
    S.i = j - 1; go(1);
  }
  function startClock(secs) { S.qStart = Date.now(); S.qEnd = S.qStart + secs * 1000; arm(); }
  function arm() {
    clearTimeout(armT);
    if (M.on || !S.qEnd || !['ask', 'vote'].includes(S.phase)) return;
    const i = S.i, ph = S.phase;
    armT = setTimeout(() => { if (S.i === i && S.phase === ph) { finishPhase(); update(); } }, Math.max(0, S.qEnd - Date.now()) + 400);
  }
  // time is up, everybody answered, or someone pressed Next
  function finishPhase() {
    const st = step();
    clearTimeout(armT); clearTimeout(revealT);
    if (st.k === 'act') return finishAct();
    if (st.k === 'quip' && S.phase === 'ask') return startTranslate();
    if (st.k === 'oracle' && S.phase === 'ask') { closeOverlay(); S.qEnd = 0; S.phase = 'truth'; return; }
    reveal();
  }
  function toast(t) { const el = $('#toast'); el.textContent = t; el.className = 'show'; clearTimeout(toastT); toastT = setTimeout(() => el.className = '', 3600); }
  const award = (s, n) => { if (!S.p[s] || !n) return; S.p[s].score += n; S.last[s] = (S.last[s] || 0) + n; };
  function sip(list, big) { S.sip = list.filter(s => S.p[s]); S.big = big ? 1 : 0; S.sip.forEach(s => { S.p[s].sips += 1; }); if (S.sip.length) setTimeout(sfx.clink, 700); }

  function expected() {
    const st = step(), w = res().w;
    if (['mynum', 'mytrue', 'dare'].includes(st.k)) return seats().filter(s => s !== w);
    if (st.k === 'sync') return seats().filter(s => partners(s).length);
    return seats();
  }
  const pool = () => S.phase === 'vote' ? (res().votes = res().votes || {}) : ans();
  function canVote(s) { return (res().list || []).some(x => x !== s); }
  function waiting() { return S.phase === 'vote' ? seats().filter(canVote) : expected(); }
  const allIn = () => { const e = waiting(), a = pool(); return e.length > 0 && e.every(s => a[s] !== undefined); };
  // the guest has spoken: the captain (or a click on the TV) says which answer was the true one
  function truth(v) {
    const st = step();
    if (st.k !== 'oracle' || S.phase !== 'truth' || !st.opts[v]) return;
    res().a = v; S.phase = 'reveal'; S.last = {};
    const a = ans(), all = seats(), ok = all.filter(s => a[s] && a[s].v === v);
    ok.forEach(s => { award(s, 300); stat(s).right++; });
    sip(all.filter(s => !ok.includes(s)));
    if (ok.length) { sfx.ding(); confetti(70); } else sfx.buzz();
    update();
  }
  const playerOpts = st => st.k === 'likely' || st.opts === 'players';

  function reveal() {
    const st = step(), a = ans(), all = seats();
    if (!['ask', 'vote'].includes(S.phase)) return;
    S.phase = 'reveal'; S.last = {}; S.qEnd = 0;
    let good = false;
    const val = s => a[s] && a[s].v;
    if (st.k === 'mc' || st.k === 'tf') {
      all.forEach(s => { if (val(s) === st.a) { award(s, st.k === 'mc' ? 300 : 200); stat(s).right++; good = true; } });
      sip(all.filter(s => val(s) !== st.a));
    } else if (st.k === 'never') {
      const did = all.filter(s => val(s) === 0);
      did.forEach(s => { award(s, did.length === 1 ? 300 : 100); stat(s).wild = (stat(s).wild || 0) + 1; });
      sip([...did, ...all.filter(s => !a[s])]); good = did.length > 0; res().did = did;
    } else if (st.k === 'cork') {
      const g = all.map(s => ({ s, v: val(s) || 0 })).sort((x, y) => y.v - x.v); let rank = 0;
      g.forEach((x, i) => { if (i && x.v < g[i - 1].v) rank = i; x.rank = rank; if (x.v) award(x.s, [500, 300, 100][rank] || 0); });
      res().order = g.map(x => x.s); res().ranks = Object.fromEntries(g.map(x => [x.s, x.rank]));
      const low = g[g.length - 1].v; if (g[0].v > low) sip(g.filter(x => x.v === low).map(x => x.s));
      if (g[0].v) { popSound(); setTimeout(popSound, 260); fireworks(4); stat(g[0].s).tap = Math.max(stat(g[0].s).tap || 0, g[0].v); } good = g[0].v > 0;
    } else if (st.k === 'zero') {
      const g = all.filter(s => a[s]).map(s => ({ s, d: Math.abs(val(s)) })).sort((x, y) => x.d - y.d);
      g.forEach((x, i) => { award(x.s, [500, 300, 100][i] || 0); if (!i) stat(x.s).close++; });
      res().order = g.map(x => x.s); res().ranks = Object.fromEntries(g.map((x, i) => [x.s, i])); good = g.length > 0;
      sip([...all.filter(s => !a[s]), ...(g.length > 1 ? [g[g.length - 1].s] : [])]);
    } else if (st.k === 'num' || st.k === 'mynum') {
      const target = st.k === 'num' ? st.a : res().a;
      const g = expected().filter(s => a[s]).map(s => ({ s, d: Math.abs(val(s) - target) })).sort((x, y) => x.d - y.d);
      let rank = 0;
      g.forEach((x, i) => { if (i && x.d > g[i - 1].d) rank = i; award(x.s, [500, 300, 100][rank] || 0); if (x.d === 0) award(x.s, 200); if (rank === 0) stat(x.s).close++; x.rank = rank; });
      res().order = g.map(x => x.s); res().ranks = Object.fromEntries(g.map(x => [x.s, x.rank]));
      good = g.length > 0;
      const worst = g.length ? g[g.length - 1].d : 0;
      sip([...expected().filter(s => !a[s]), ...(g.length > 1 && worst > g[0].d ? g.filter(x => x.d === worst).map(x => x.s) : [])]);
    } else if (st.k === 'mytrue') {
      const t = res().a ? 0 : 1, w = res().w; let f = 0;
      expected().forEach(s => { if (val(s) === t) { award(s, 200); stat(s).right++; good = true; } else if (a[s]) { f++; award(w, 150); } });
      stat(w).fooled += f; res().f = f;
      sip(expected().filter(s => val(s) !== t));
    } else if (st.k === 'likely' || st.k === 'star' || st.k === 'sync') {
      if (st.k === 'sync') {
        const lose = [];
        (res().pairs || []).forEach(p => { if (p.length < 2) return; const ok = p.every(s => a[s] && val(s) === val(p[0])); if (ok) { p.forEach(s => { award(s, 300); stat(s).sync++; }); good = true; } else lose.push(...p); });
        sip(lose);
      } else {
        const c = {}; all.forEach(s => { if (a[s]) c[val(s)] = (c[val(s)] || 0) + 1; });
        const max = Math.max(0, ...Object.values(c));
        const top = Object.keys(c).filter(k => c[k] === max).map(Number);
        res().top = max >= 2 || all.length < 3 ? top : [];
        all.forEach(s => { if (a[s] && res().top.includes(val(s))) { award(s, st.k === 'star' ? 300 : 200); if (st.k === 'star') stat(s).star++; good = true; } });
        if (st.k === 'likely') sip(top); else sip(all.filter(s => !a[s] || !res().top.includes(val(s))));
      }
    } else if (st.k === 'dare') {
      const v = expected().filter(s => a[s]).map(val).map(x => x + 1), w = res().w;
      const sum = v.reduce((x, y) => x + y, 0), avg = v.length ? sum / v.length : 0;
      award(w, sum * 100); stat(w).dare = (stat(w).dare || 0) + sum; res().avg = avg; good = avg >= 2;
      if (v.length) sip(avg >= 2.5 ? expected() : avg < 2 ? [w] : []);
    } else if (st.k === 'quip') {
      const V = res().votes || {}, c = {};
      Object.values(V).forEach(x => { c[x.v] = (c[x.v] || 0) + 1; });
      const list = res().list || [];
      list.forEach(s => { award(s, (c[s] || 0) * 300); stat(s).funny += c[s] || 0; });
      res().c = c; good = list.length > 0;
      const max = Math.max(0, ...Object.values(c));
      if (max) sip(all.filter(s => !c[s])); else sip(all.filter(s => !list.includes(s)));
    } else if (st.k === 'wager') {
      const B = res().bets || {}, lose = [];
      all.forEach(s => { const b = B[s] || 0; if (val(s) === st.a) { award(s, b); stat(s).right++; good = true; } else { if (b) { S.p[s].score -= b; S.last[s] = -b; } lose.push(s); } });
      sip(lose, 1);
    }
    if (good) { sfx.ding(); confetti(70); } else sfx.buzz();
    closeOverlay();
  }

  // ---- funniest answer: write, translate, vote ----
  function startTranslate() {
    const a = ans(), i = S.i;
    const list = seats().filter(s => a[s]);
    closeOverlay();
    S.qEnd = 0;
    if (!list.length) { S.phase = 'ask'; return reveal(); }
    S.phase = 'trans';
    Promise.all(list.map(s => TR.all(a[s].v, a[s].l))).then(tx => {
      if (S.i !== i || S.phase !== 'trans') return;
      const r = res();
      r.tx = Object.fromEntries(list.map((s, j) => [s, tx[j]]));
      r.list = shuffle(list); r.votes = {};
      S.phase = 'vote';
      if (list.length === 1) reveal(); else startClock(VOTE_SECS);
      update();
    });
  }
  const txt = (t, l) => t[l] || t.raw;
  const needsVoice = r => (r.list || []).some(s => !r.tx[s].en || !r.tx[s].hu);

  // ---- partners: with four players, three questions give every possible pairing ----
  function makePairs(st) {
    const l = seats(); let pairs;
    if (l.length % 2 === 0 && l.length > 2) { // round robin: nobody gets the same partner twice in a row
      const c = [l[0], ...l.slice(1).map((_, i, m) => m[(i + st.j) % m.length])], n = c.length;
      pairs = Array.from({ length: n / 2 }, (_, i) => [c[i], c[n - 1 - i]]);
    } else {
      const sh = shuffle(l); pairs = []; while (sh.length) pairs.push(sh.splice(0, sh.length === 3 ? 3 : 2));
    }
    res().pairs = pairs;
  }
  const pairOf = s => ((S.res[S.i] || {}).pairs || []).find(p => p.includes(s)) || [s];
  const partners = s => pairOf(s).filter(x => x !== s);

  function finishAct() {
    if (S.phase !== 'ask') return;
    clearTimeout(armT);
    const A = res();
    S.phase = 'reveal'; S.last = {}; S.qEnd = 0;
    const got = A.log.filter(x => x.by);
    got.forEach(x => { award(x.by, 200); award(A.w, 100); });
    stat(A.w).act += got.length;
    if (got.length) { sfx.ding(); confetti(80); } else sfx.buzz();
    const hit = new Set(got.map(x => x.by));
    sip(got.length ? seats().filter(s => s !== A.w && !hit.has(s)) : [A.w]);
  }
  function betOpts(s) { const sc = Math.max(0, S.p[s].score); return sc < 400 ? [0, 200, 400] : [0, Math.round(sc * .25 / 10) * 10, Math.round(sc * .5 / 10) * 10, sc]; }

  // ---- input from phones ----
  function handle(seat, d) {
    const st = step();
    if (d.t === 'react') return floatUp(String(d.e).slice(0, 4), seat);
    if (M.on) { if (d.t === 'act' && d.a === 'resume' && seat === S.cap && M.hit) endMid(); else if (d.t === 'lang' && LANGS.includes(d.l)) { S.p[seat].lang = d.l; update(); } return; }
    if (d.t === 'lang') { if (LANGS.includes(d.l)) { S.p[seat].lang = d.l; TR.init(usedLangs(), true); update(); } return; }
    if (d.id !== S.i) return;
    if (d.t === 'act') return act(String(d.a), seat);
    if (d.t !== 'ans') return;
    if (st.k === 'oracle' && S.phase === 'truth') { if (d.sec === 'truth' && seat === S.cap) truth(d.val); return; }
    if (st.k === 'lobby') {
      const sc = S.sec[seat]; if (!sc) return;
      if (d.sec === 'g') { if (![0, 1].includes(d.val)) return; S.p[seat].gl = d.val ? 'f' : 'c'; }
      if (d.sec === 'n') { const v = +d.val; if (!isFinite(v)) return; sc.n.v = v; }
      if (d.sec === 't') { if (![0, 1].includes(d.val)) return; sc.t.v = d.val === 0; }
      return update();
    }
    if (!ANSWER.includes(st.k) || d.sec !== S.phase || !['ask', 'vote'].includes(S.phase)) return;
    if (!waiting().includes(seat)) return;
    if (st.k === 'cork') { const n = Math.min(500, Math.max(0, Math.floor(+d.val) || 0)), p = pool(); p[seat] = { v: Math.max(n, p[seat] ? p[seat].v : 0) }; return paintCork(); }
    if (st.k === 'zero') { if (pool()[seat]) return; d = { ...d, val: (Date.now() - S.qStart - 10000) / 1000 }; }
    let v = d.val, rec;
    if (st.k === 'quip' && S.phase === 'ask') { v = String(v).trim().slice(0, 70); if (!v) return; rec = { v, l: LANGS.includes(d.wl) ? d.wl : S.p[seat].lang }; }
    else {
      v = Number(v); if (!isFinite(v)) return;
      if (st.k !== 'num' && st.k !== 'mynum' && st.k !== 'zero') {
        if (!Number.isInteger(v) || v < 0) return;
        if (st.k === 'quip') { v = res().list[v]; if (!v || v === seat) return; }
        else if (playerOpts(st)) { v = seats()[v]; if (!v) return; }
        else if (v >= (st.k === 'tf' || st.k === 'mytrue' ? 2 : st.k === 'dare' ? 3 : st.opts.length)) return;
      }
      rec = { v };
    }
    pool()[seat] = rec;
    closeOverlay();
    if (allIn()) { const i = S.i, ph = S.phase; clearTimeout(revealT); revealT = setTimeout(() => { if (S.i === i && S.phase === ph && allIn()) { finishPhase(); update(); } }, 1200); }
    update();
  }
  function act(a, seat) {
    const st = step(), A = res();
    const boss = seat === undefined || seat === S.cap;
    // a double tap on Continue must not jump over the next screen
    if (a === 'next') return boss && (seat === undefined || Date.now() - shownAt > 1200) ? tvNext() : undefined;
    if (a === 'tune') { if (st.tune && S.phase === 'ask' && !playTune(st.tune)) toast('Click anywhere on this screen for sound · Kattints a képernyőre a hanghoz'); return; }
    if (st.k === 'lobby' && seat) {
      if (a === 'swapn' && S.sec[seat].n.v === undefined) S.sec[seat].n.q = freeQ('n', S.sec[seat].n.q);
      if (a === 'swapt' && S.sec[seat].t.v === undefined) S.sec[seat].t.q = freeQ('t', S.sec[seat].t.q);
      return update();
    }
    if (st.k === 'wager' && S.phase === 'bet' && /^bet:\d$/.test(a) && seat) {
      const b = betOpts(seat)[+a.slice(4)]; if (b === undefined) return;
      (A.bets = A.bets || {})[seat] = b;
      if (seats().every(s => A.bets[s] !== undefined)) { S.phase = 'ask'; startClock(TIMED.wager); }
      return update();
    }
    if ((st.k === 'cork' || st.k === 'zero') && a === 'start' && boss && S.phase === 'ready') { S.phase = 'ask'; startClock(TIMED[st.k]); return update(); }
    if (st.k === 'dare' && (seat === undefined || seat === A.w)) {
      if (S.phase === 'ready' && /^d:[01]$/.test(a) && st.items[+a[2]]) { A.d = +a[2]; S.phase = 'say'; sfx.intro(); return update(); }
      if (S.phase === 'ready' && a === 'chicken') { A.chick = 1; S.phase = 'reveal'; S.last = {}; sip([A.w]); sfx.buzz(); return update(); }
    }
    if (st.k === 'dare' && (boss || seat === A.w) && S.phase === 'say' && a === 'done') { S.phase = 'ask'; startClock(TIMED.dare); return update(); }
    if (st.k === 'act' && (seat === undefined || seat === A.w || (a === 'start' && boss))) {
      if (a === 'start' && S.phase === 'ready') { S.phase = 'ask'; sfx.intro(); startClock(actSecs()); return update(); }
      if (S.phase !== 'ask') return;
      const m = a.match(/^got:(\d+)$/);
      if (m && seats().includes(+m[1]) && +m[1] !== A.w) { A.log.push({ i: A.idx, by: +m[1] }); sfx.ding(); } else if (a === 'pass') { A.log.push({ i: A.idx, by: 0 }); sfx.tick(); } else return;
      A.idx++;
      if (A.idx >= st.items.length) finishAct();
      update();
    }
  }
  function tvNext() {
    audio();
    if (M.on) { if (M.hit) endMid(); return; }
    const st = step();
    if (st.k === 'lobby') { if (!seats().length) return toast('Scan the code first · Előbb szkenneld be a kódot'); if (stale()) newPlan(); return go(1); }
    if (st.k === 'final' || S.phase === 'trans') return;
    if (st.k === 'oracle' && S.phase === 'truth') return go(1);
    if (st.k === 'wager' && S.phase === 'bet') { const A = res(); A.bets = A.bets || {}; seats().forEach(s => { A.bets[s] ??= 0; }); S.phase = 'ask'; startClock(TIMED.wager); return update(); }
    if (st.k === 'act' && S.phase === 'ready') return act('start');
    if (st.k === 'dare' && S.phase === 'ready') return go(1);
    if (st.k === 'dare' && S.phase === 'say') return act('done');
    if ((st.k === 'cork' || st.k === 'zero') && S.phase === 'ready') return act('start');
    if ((ANSWER.includes(st.k) || st.k === 'act') && ['ask', 'vote'].includes(S.phase)) { finishPhase(); return update(); }
    go(1);
  }

  // ---- numbers ----
  const LOC = { en: 'en-GB', hu: 'hu-HU', fr: 'fr-FR' };
  const fmt = (n, l) => Number(n).toLocaleString(LOC[l], { maximumFractionDigits: 2 });
  const fmt3 = (n, u = '') => ({ en: fmt(n, 'en') + (u && ' ' + u), hu: fmt(n, 'hu') + (u && ' ' + u), fr: fmt(n, 'fr') + (u && ' ' + u) });
  const optObj = (st, v) => playerOpts(st) ? same(who(v)) : st.k === 'tf' || st.k === 'mytrue' ? [T.t, T.f][v] : F(st.opts[v]);

  // ---- phone views ----
  function viewFor(seat) {
    const st = step(), rd = round(st), ph = S.phase, a = pool0()[seat], l = S.p[seat].lang;
    const t = (k, m) => F(T[k], { g: gl(seat), ...m })[l], q = (o, m) => F(o, m)[l];
    const V = { id: S.i, sec: ph, lang: l, col: rd ? colOf(rd, st.r) : LOBBY_COL, me: nm(seat), emo: em(seat), ack: !!a, score: S.p[seat].score, rank: S.i > 1 ? rankOf(seat) : 0 };
    const cap = seat === S.cap;
    const cont = (k = 'cont') => cap ? { btns: [{ label: t(k), a: 'next' }], note: t('cap') } : { note: t('eyes') };
    const timer = S.qEnd ? { timerLeft: Math.max(0, S.qEnd - Date.now()), timerTotal: S.qEnd - S.qStart } : {};
    const gained = () => { const g = S.last[seat]; return (g > 0 ? t('pts', { n: g }) : g < 0 ? t('ptsneg', { n: g }) : t('nopts')) + (S.sip.includes(seat) ? '\n' + t(S.big ? 'finish' : 'sip') : ''); };
    const cnt = () => t('answered', { n: Object.keys(pool0()).length, m: waiting().length });
    const plist = () => seats().map(s => who(s));
    const pick = (o, extra) => ({ ...V, ...extra, ...o, ...(a ? { title: t('locked'), text: cnt() + '\n' + t('change'), sel: extra.selOf ? extra.selOf(a.v) : a.v } : { buzz: 1 }), selOf: undefined, ...timer });
    const numIn = { ph: t('yguess'), btn: t('lock'), bad: t('numonly') };
    const w = res().w;
    if (M.on) return { ...V, sec: 'mid' + (M.hit ? 1 : 0), col: LOBBY_COL, big: M.hit ? '2027' : '🥂🫧🥂', title: t(M.hit ? 'midh' : 'midt'), text: t(M.hit ? 'midx' : 'eyes'), buzz: 1, ...(M.hit && cap ? { btns: [{ label: t('resume'), a: 'resume' }] } : {}) };
    switch (st.k) {
      case 'lobby': {
        const c = S.sec[seat];
        if (!S.p[seat].gl) return { ...V, sec: 'g', kicker: t('glassk'), q: t('glass'), opts: [t('champ'), t('fizz')], plain: 1, stack: 1, note: t('glassn') };
        if (c && c.n.v === undefined) return { ...V, sec: 'n', kicker: t('secret1'), q: q(DATA.mynum[c.n.q]), num: { ...numIn, ph: t('ynum') }, btns: [{ label: t('swap'), a: 'swapn', ghost: 1 }], note: t('secretn') };
        if (c && c.t.v === undefined) return { ...V, sec: 't', kicker: t('secret2'), q: '„' + q(DATA.mytrue[c.t.q]) + '”', opts: [t('t'), t('f')], btns: [{ label: t('swap'), a: 'swapt', ghost: 1 }], note: t('secretn') };
        return { ...V, sec: 'w', title: t('youin', { A: nm(seat) }), text: t('fillg'), list: seats().map(s => `${who(s)} ${ready(s) ? '✓' : t('writing')}`), ...(cap ? { btns: [{ label: t('start'), a: 'next' }], note: t('cap') } : { note: t('waitcap') }) };
      }
      case 'open': return { ...V, title: t('welcome'), text: t('eyes'), ...cont('go') };
      case 'intro': return { ...V, kicker: t('round', { n: liveRounds().indexOf(st.r) + 1, m: liveRounds().length }), title: q(rd.title), text: q(rd.how), ...cont('go') };
      case 'stand': return { ...V, title: rankOf(seat) === 1 ? t('lead') : t('place', { n: rankOf(seat) }), text: S.sip.includes(seat) ? t('lastsip') : t('stand'), ...cont() };
      case 'final': return { ...V, title: rankOf(seat) === 1 ? t('won') : t('place', { n: rankOf(seat) }), text: t('bye') };
      case 'mc': case 'tf': {
        if (ph === 'reveal') { const ok = a && a.v === st.a; return { ...V, title: ok ? t('right') : a ? t('wrong') : t('slow'), text: (ok ? '' : t('itwas', { a: optObj(st, st.a) }) + '\n') + gained() + (st.fact ? '\n\n' + q(st.fact) : ''), ...cont() }; }
        if (st.k === 'tf') return pick({ q: q(st.q), opts: [t('t'), t('f')] }, { kicker: t('torf') });
        return pick({ ...(st.tune ? { btns: [{ label: '🔊 ' + t('again'), a: 'tune', ghost: 1 }] } : {}), q: st.title ? `${q(st.land)}:\n„${st.title}”${/^\(/.test(q(st.lit)) ? '' : `\n= ${q(st.lit)}`}` : q(st.q), opts: st.opts.map(o => q(o)) }, { kicker: st.title ? q(st.q) : q(rd.title) });
      }
      case 'num': case 'mynum': {
        const my = st.k === 'mynum', ques = my ? DATA.mynum[res().q] : st.q;
        if (ph === 'reveal') {
          const r = (res().ranks || {})[seat], an = my ? fmt(res().a, l) : fmt(st.a, l) + (st.unit ? ' ' + st.unit : '');
          if (my && seat === w) return { ...V, title: t('about'), text: t('yousaid', { a: an }), ...cont() };
          return { ...V, title: r === 0 ? t('close1') : r > 0 ? t('closen', { n: r + 1 }) : t('noguess'), text: t('itwas', { a: an }) + '\n' + gained() + (st.fact ? '\n\n' + q(st.fact) : ''), ...cont() };
        }
        if (my && seat === w) return { ...V, kicker: t('about'), title: t('poker'), text: q(ques) + '\n' + t('yousaid', { a: fmt(res().a, l) }), ...timer };
        return { ...V, kicker: my ? t('spot', { A: who(w) }) : t('closest'), ...(a ? { title: `${t('locked')} ${fmt(a.v, l)}`, text: t('change') } : { buzz: 1 }), q: q(ques) + (st.unit ? ` (${st.unit})` : ''), num: numIn, ...timer };
      }
      case 'mytrue': {
        const s = '„' + q(DATA.mytrue[res().q]) + '”', right = res().a ? 0 : 1;
        if (ph === 'reveal') return seat === w ? { ...V, title: t('fooled', { n: res().f || 0 }), text: gained(), ...cont() } : { ...V, title: a && a.v === right ? t('right') : a ? t('wrong') : t('slow'), text: t('itwas', { a: [T.t, T.f][right] }) + '\n' + gained(), ...cont() };
        if (seat === w) return { ...V, kicker: t('about'), title: t('poker'), text: s + '\n' + t('yousaid', { a: [T.t, T.f][right] }), ...timer };
        return pick({ q: s, opts: [t('t'), t('f')] }, { kicker: t('says', { A: who(w) }) });
      }
      case 'oracle': {
        const opts = st.opts.map(o => q(o));
        if (ph === 'truth') return cap ? { ...V, kicker: t('truthk'), title: t('truth', { G: S.guest }), q: q(st.q), opts, note: t('truthn'), hold: 1 } : { ...V, title: t('truthw', { G: S.guest }), text: a ? t('ypick', { a: opts[a.v] }) : t('noguess') };
        if (ph === 'reveal') { const ok = a && a.v === res().a; return { ...V, title: ok ? t('right') : a ? t('wrong') : t('slow'), text: t('itwas', { a: opts[res().a] }) + '\n' + gained(), ...cont() }; }
        return pick({ q: q(st.q), opts }, { kicker: t('oguess', { G: S.guest }) });
      }
      case 'likely': case 'star': {
        const pl = playerOpts(st);
        if (ph === 'reveal') {
          const top = res().top || [];
          if (st.k === 'likely' && S.sip.includes(seat)) return { ...V, title: t('chosen'), text: S.last[seat] ? t('pts', { n: S.last[seat] }) : '', ...cont() };
          return { ...V, title: a && top.includes(a.v) ? t('crowd') : t('alone'), text: gained(), ...cont() };
        }
        return pick({ q: q(st.q), opts: pl ? plist() : st.opts.map(o => q(o)), plain: pl ? 1 : 0 }, { kicker: q(rd.title), ...(pl ? { selOf: v => seats().indexOf(v) } : {}) });
      }
      case 'sync': {
        const p = partners(seat), pn = p.map(who).join(' & ');
        if (!p.length) return { ...V, title: t('solo'), text: t('eyes'), ...(ph === 'reveal' ? cont() : {}) };
        if (ph === 'reveal') return { ...V, title: S.last[seat] ? t('match') : t('nomatch'), text: p.map(x => t('picked', { A: nm(x), a: a0(x) ? optObj(st, a0(x).v) : T.nothing })).join('\n') + '\n' + gained(), ...cont() };
        return pick({ q: q(st.q), opts: st.opts.map(o => q(o)) }, { kicker: t('partner', { A: pn }) + ' · ' + t('noTalk') });
      }
      case 'quip': {
        if (ph === 'trans') return { ...V, title: t('trans'), text: t('eyes') };
        if (ph === 'vote') {
          if (!canVote(seat)) return { ...V, title: t('eyes') };
          const list = res().list;
          return pick({ q: q(st.q), opts: list.map((s, i) => `${'ABCDEF'[i]}. ${txt(res().tx[s], l)}`), plain: 1, disabled: [list.indexOf(seat)], note: t('notown') }, { kicker: t('best'), selOf: v => list.indexOf(v) });
        }
        if (ph === 'reveal') return { ...V, title: t('votes', { n: (res().c || {})[seat] || 0 }), text: gained(), ...cont() };
        if (a) return { ...V, title: t('sent'), text: `„${a.v}”\n${t('waitothers')} ${cnt()}`, ...timer };
        return { ...V, kicker: t('write'), q: q(st.q), input: { ph: t('writeph'), btn: t('send'), lab: t('iwrite') }, ...timer, buzz: 1 };
      }
      case 'rule': return { ...V, kicker: t('nrule'), title: q(DATA.rules[st.rule]), text: t('rbreak'), ...cont() };
      case 'never': {
        if (ph === 'reveal') { const did = a && a.v === 0, solo = (res().did || []).length === 1; return { ...V, title: !a ? t('slow') : did ? t(solo ? 'only' : 'honest') : t('saint'), text: did || !a ? gained() : '', ...cont() }; }
        return pick({ q: q(st.q), opts: st.opts.map(o => q(o)) }, { kicker: q(rd.title) });
      }
      case 'cork': {
        if (ph === 'ready') return { ...V, title: t('corkr'), text: q(st.q), buzz: 1, ...(cap ? { btns: [{ label: t('startgo'), a: 'start' }] } : { note: t('eyes') }) };
        if (ph === 'reveal') { const r = (res().ranks || {})[seat]; return { ...V, title: r === 0 && a ? t('popped') : t('taps', { n: a ? a.v : 0 }), text: gained(), ...cont() }; }
        return { ...V, ack: true, tap: t('tap'), ...timer };
      }
      case 'zero': {
        if (ph === 'ready') return { ...V, title: t('zeror'), text: q(st.q), buzz: 1, ...(cap ? { btns: [{ label: t('startgo'), a: 'start' }] } : { note: t('eyes') }) };
        if (ph === 'reveal') { const r = (res().ranks || {})[seat]; return { ...V, title: r === 0 ? t('close1') : a ? t('wrong') : t('slow'), text: (a ? t('zoff', { n: fmt(Math.abs(a.v), l) }) + '\n' : '') + gained(), ...cont() }; }
        return a ? { ...V, title: t('locked'), text: t('waitothers') } : { ...V, kicker: t('zstop'), stop: 1 };
      }
      case 'dare': {
        const mine = seat === w, d = st.items[res().d];
        if (ph === 'ready') return mine ? { ...V, kicker: q(rd.title), title: t('dpick'), btns: [...st.items.map((x, i) => ({ label: q(x), a: 'd:' + i })), { label: t('dchick'), a: 'chicken', ghost: 1 }], buzz: 1 } : { ...V, title: t('dchoosing', { A: who(w) }), text: t('eyes') };
        if (ph === 'say') return mine ? { ...V, kicker: t('dgo'), big: q(d), btns: [{ label: t('ddone'), a: 'done' }] } : { ...V, title: t('dwatch'), text: q(d) };
        if (ph === 'reveal') return { ...V, title: res().chick ? (mine ? t('dchicken') : t('eyes')) : t('stars', { n: fmt(res().avg || 0, l) }), text: mine || S.sip.includes(seat) ? gained() : '', ...cont() };
        if (mine) return { ...V, title: t('poker'), text: t('waitothers'), ...timer };
        return pick({ opts: ['⭐ ' + t('s1'), '⭐⭐ ' + t('s2'), '⭐⭐⭐ ' + t('s3')], plain: 1 }, { kicker: t('vote'), title: t('judge', { A: nm(w) }) });
      }
      case 'act': {
        const A = res(), mine = seat === w, n = A.log ? A.log.filter(x => x.by).length : 0;
        if (ph === 'ready') return mine ? { ...V, kicker: q(rd.title), title: t('youact'), text: t('actnow'), btns: [{ label: t('startt', { n: actSecs() }), a: 'start' }], buzz: 1 } : { ...V, title: t('acts', { A: who(w) }), text: t('shout') };
        if (ph === 'ask') return mine ? { ...V, big: q(st.items[A.idx]), kicker: t('guessed', { n }), ...timer, note: t('whogot'), btns: [...seats().filter(s => s !== w).map(s => ({ label: '✓ ' + who(s), a: 'got:' + s })), { label: t('pass') + ' ›', a: 'pass', ghost: 1 }] } : { ...V, kicker: t('guessed', { n }), title: t('shout'), text: t('acts', { A: who(w) }), ...timer };
        return { ...V, title: t('guessed', { n }), text: gained(), ...cont() };
      }
      case 'wager': {
        const B = res().bets || {};
        if (ph === 'bet') {
          if (B[seat] !== undefined) return { ...V, title: t('youbet', { n: B[seat] }), text: t('waitothers') };
          return { ...V, kicker: q(rd.title), title: t('bet'), text: t('betcat', { c: st.cat }), btns: betOpts(seat).map((b, i) => ({ label: b && b === S.p[seat].score ? t('allin', { n: b }) : t('points', { n: b }), a: 'bet:' + i, ghost: i ? 0 : 1 })), buzz: 1 };
        }
        if (ph === 'reveal') { const ok = a && a.v === st.a; return { ...V, title: ok ? t('wonbet') : t('lostbet'), text: (ok ? '' : t('itwas', { a: optObj(st, st.a) }) + '\n') + gained(), ...cont() }; }
        return pick({ q: q(st.q), opts: st.opts.map(o => q(o)) }, { kicker: t('youbet', { n: B[seat] || 0 }) });
      }
    }
    return V;
  }
  const pool0 = () => S.phase === 'vote' ? (res().votes || {}) : (S.ans[S.i] || {});
  const a0 = s => (S.ans[S.i] || {})[s];

  // ---- answering on the TV for a phone that will not join ----
  function openOverlay(seat) {
    const ov = $('#overlay');
    ov.hidden = false;
    ov.innerHTML = `<div class="ov-card"><p class="ov-who">${esc(who(seat))} · Everyone else, look away! · A többiek ne nézzenek ide!</p><div class="panel"></div><button class="ghost" id="ovx">Close · Bezár</button></div>`;
    const draw = () => renderPanel(viewFor(seat), ov.querySelector('.panel'), m => { handle(seat, m); if (!ov.hidden) draw(); });
    draw();
    $('#ovx').onclick = closeOverlay;
  }
  function closeOverlay() { const ov = $('#overlay'); if (ov.dataset.keep) return; ov.hidden = true; ov.innerHTML = ''; }
  function dialog(html, on) { const ov = $('#overlay'); ov.hidden = false; ov.dataset.keep = 1; ov.innerHTML = `<div class="ov-card">${html}</div>`; const close = () => { delete ov.dataset.keep; closeOverlay(); }; on(close); }

  // ---- effects ----
  const fx = document.createElement('canvas');
  fx.id = 'fx'; document.body.append(fx);
  let parts = [], fxOn = false;
  function confetti(n) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const W = fx.width = innerWidth, H = fx.height = innerHeight, cols = ['#e8283c', '#ff7fa6', '#ffc93c', '#7ccf5a', '#3b7de0', '#fff'];
    for (let k = 0; k < n; k++) parts.push({ x: W * (.15 + Math.random() * .55), y: H * .6, vx: (Math.random() - .5) * 16, vy: -8 - Math.random() * 14, r: 6 + Math.random() * 8, a: Math.random() * 6, va: (Math.random() - .5) * .3, c: cols[k % cols.length] });
    if (!fxOn) { fxOn = true; requestAnimationFrame(frame); }
  }
  function frame() {
    const g = fx.getContext('2d');
    g.clearRect(0, 0, fx.width, fx.height);
    parts = parts.filter(p => p.y < fx.height + 40);
    for (const p of parts) { p.vy += .35; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.a += p.va; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c; g.beginPath(); g.ellipse(0, 0, p.r / 2, p.r / 4, 0, 0, 7); g.fill(); g.restore(); }
    if (parts.length) requestAnimationFrame(frame); else { fxOn = false; g.clearRect(0, 0, fx.width, fx.height); }
  }
  function floatUp(e, seat) {
    if (document.querySelectorAll('.floaty').length > 14) return;
    const el = document.createElement('div');
    el.className = 'floaty'; el.style.left = (10 + Math.random() * 60) + 'vw';
    el.innerHTML = `<span>${esc(e)}</span><small>${esc(nm(seat))}</small>`;
    document.body.append(el); setTimeout(() => el.remove(), 3600);
  }

  // ---- TV rendering: everything in English and Hungarian ----
  const bi = (o, tag = 'p', cls = '') => o.en === o.hu ? `<${tag} class="bi one ${cls}"><span>${esc(o.en)}</span></${tag}>` : `<${tag} class="bi ${cls}"><span class="en" lang="en">${esc(o.en)}</span><span class="hu" lang="hu">${esc(o.hu)}</span></${tag}>`;
  const tb = (k, m, tag, cls) => bi(F(T[k], m), tag, cls);
  function trBadge() {
    const m = { ready: ['ok', 'Translation ready · Fordítás kész'], load: ['', `Translation loading ${TR.pct}% · Fordító töltése`], need: ['', 'Click to turn on translation · Fordítás bekapcsolása'], no: ['bad', 'No live translation: use Chrome · Nincs fordító'] }[TR.st];
    return `<button class="net ${m[0]}" data-a="tr">${m[1]}</button>`;
  }
  function hud(st) {
    const L = liveRounds();
    return `<div class="brand">Pezsgő!</div><div id="clock"></div><ol class="dots">${L.map(i => `<li class="${i < st.r || st.k === 'final' ? 'done' : i === st.r ? 'now' : ''}"></li>`).join('')}</ol><div class="key"><span class="en">English</span><span class="hu">Magyar</span></div>
      <div class="tools">${net === 'online' ? '' : '<span class="net">Connecting · Csatlakozás</span>'}${st.k !== 'lobby' && st.k !== 'final' && st.k !== 'open' ? '<button class="ghost" data-a="skipround">Skip round · Kör átugrása</button>' : ''}<button class="ghost" data-a="fs">Full screen (F)</button>${st.k === 'lobby' ? '' : '<button class="ghost" data-a="restart">Restart</button>'}</div>`;
  }
  function houseRule() { for (let i = S.i; i > 0; i--) if (STEPS[i].k === 'rule') return `<div class="rulebox">${bi(X('House rule', 'Házszabály'), 'p', 'kicker')}${bi(DATA.rules[STEPS[i].rule], 'div')}</div>`; return ''; }
  let prevPos = {}, prevBoard = '';
  function board(st) {
    const el = $('#board'), show = !['lobby', 'final', 'open'].includes(st.k);
    document.body.classList.toggle('noboard', !show);
    if (!show) { el.innerHTML = ''; prevBoard = ''; return; }
    const html = `<ol>${ranked().map(s => { const g = S.last[s]; return `<li data-s="${s}" class="${online(s) ? '' : 'off'}"><span class="av">${esc(em(s))}</span><span class="nm">${esc(nm(s))}<small>${gl(s)} ${S.p[s].sips}</small></span><b>${fmt(S.p[s].score, 'en')}</b>${g ? `<em class="${g > 0 ? '' : 'down'}">${g > 0 ? '+' : ''}${g}</em>` : ''}</li>`; }).join('')}</ol>${houseRule()}`;
    if (html === prevBoard) return;
    prevBoard = html; el.innerHTML = html;
    const now = {};
    el.querySelectorAll('li').forEach(li => { now[li.dataset.s] = li.getBoundingClientRect().top; });
    el.querySelectorAll('li').forEach(li => { const p = prevPos[li.dataset.s]; if (p !== undefined && Math.abs(p - now[li.dataset.s]) > 2) li.animate([{ transform: `translateY(${p - now[li.dataset.s]}px)` }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
    prevPos = now;
  }
  function chips() {
    if (!['ask', 'vote'].includes(S.phase)) return '';
    const a = pool0();
    return `<div class="status">${waiting().map(s => a[s] !== undefined ? `<span class="chip on">${esc(who(s))} ✓</span>` : `<button class="chip" data-local="${s}" title="Answer on the TV">${esc(who(s))}…</button>`).join('')}</div>`;
  }
  const bar = () => S.qEnd && ['ask', 'vote'].includes(S.phase) ? `<div class="tbar"><i style="--d:${Math.max(0, S.qEnd - Date.now())}ms;--p:${(Math.max(0, S.qEnd - Date.now()) / (S.qEnd - S.qStart)).toFixed(3)}"></i><span id="tleft"></span></div>` : '';
  const sipLine = () => S.phase !== 'reveal' && step().k !== 'stand' ? '' : S.sip.length ? `<div class="sip"><b>${S.sip.map(s => esc(who(s)) + ' ' + gl(s)).join(', ')}</b>${bi(S.big ? X('Bottoms up!', 'Fenékig!') : S.sip.length > 1 ? X('Take a sip!', 'Igyatok egy kortyot!') : X('Take a sip!', 'Igyál egy kortyot!'), 'span')}</div>` : '';
  const fact = st => S.phase === 'reveal' && st.fact ? bi(F(st.fact), 'div', 'fact') : '';
  const tags = list => `<span class="tags">${list.map(s => `<em>${esc(who(s))}</em>`).join('')}</span>`;
  function optsHtml(st, list, right) {
    const a = S.ans[S.i] || {}, rev = S.phase === 'reveal';
    const vals = playerOpts(st) ? seats() : list.map((_, i) => i);
    return `<div class="opts">${list.map((o, i) => { const pk = seats().filter(s => a[s] && a[s].v === vals[i]); const cls = !rev ? '' : right ? (right.includes(vals[i]) ? 'right' : 'dim') : pk.length ? 'picked' : 'dim'; return `<div class="opt o${i % 4} ${cls}"${S.phase === 'truth' ? ` data-truth="${i}"` : ''}><span class="sh">${SHAPES[i % 4]}</span>${bi(o, 'span', 'ot')}${rev ? tags(pk) : ''}</div>`; }).join('')}</div>`;
  }
  const card = (k, inner, st) => `<div class="qcard">${bi(k, 'p', 'kicker')}${inner}${bar()}${chips()}${sipLine()}${fact(st)}</div>`;

  function stage(st) {
    const rd = round(st), ph = S.phase, rev = ph === 'reveal', A = S.res[S.i] || {}, a = S.ans[S.i] || {};
    const K = rd ? { en: F(rd.title).en + (st.n && !rd.turns ? `  ${st.j + 1}/${st.n}` : ''), hu: F(rd.title).hu } : null;
    switch (st.k) {
      case 'lobby': {
        const qr = qrcode(0, 'M'); qr.addData(joinUrl()); qr.make();
        const pl = seats().map(s => `<button class="pchip ${online(s) ? 'on' : ''}" data-cap="${s}" title="Make captain"><span class="av">${esc(em(s))}</span><b>${esc(nm(s))}${s === S.cap ? ' ★' : ''}</b><small>${ready(s) ? 'Ready · Kész' : online(s) ? 'Answering · Válaszol' : 'Phone asleep'} · ${S.p[s].lang.toUpperCase()}</small></button>`).join('');
        return `<div class="lobby"><div><p class="xm">Happy New Year! · <span>Boldog új évet!</span></p><h1 class="mega">Pezsgő!</h1>${bi(X('Evening dress on top, slippers below. Play in English or Hungarian.', 'Felül estélyi, alul papucs. Játssz magyarul vagy angolul!'), 'p', 'lede')}
          <div class="pls">${pl || bi(X('Waiting for phones…', 'Várjuk a telefonokat…'), 'p', 'small')}</div>
          <div class="row"><button data-a="start">Start · Indulás</button><button class="ghost" data-a="star">${star() ? 'Guest star: ' + esc(star()) : 'Add a baby guest star'}</button><button class="ghost" data-a="reset">New game</button></div>
          <div class="row">${trBadge()}</div>
          <p class="small">★ Captain: that phone moves the game on. Click a player to change it. Keys: → next, ← back, F full screen.</p></div>
          <div class="qrbox">${qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true })}${bi(X('Scan with your phone', 'Szkenneld be a telefonoddal'))}<small>${esc(joinUrl())}</small></div></div>`;
      }
      case 'open': return `<div class="intro"><h1 class="mega">Cheers! Egészségünkre!</h1><ol class="rules">
        <li>${bi(X('Read and answer in your own language, on your phone. No hurry: speed gives no points.', 'Olvass és válaszolj a saját nyelveden, a telefonodon. Nem kell sietni: a gyorsaságért nem jár pont.'))}</li>
        <li>${bi(X('The TV shows everything in English and Hungarian.', 'A tévé mindent angolul és magyarul mutat.'))}</li>
        <li>${bi(X('🥂 🫧 When your name lights up, take a small sip of whatever is in YOUR glass. Keep some water on the table.', '🥂 🫧 Ha megjelenik a neved, igyál egy kis kortyot abból, ami a TE poharadban van! Legyen víz is az asztalon.'))}</li>
        <li>${bi(X(`${liveRounds().length} rounds, about ${S.big6 ? 60 : 50} minutes. ${nm(S.cap)} moves the game on. At midnight the game stops for the countdown.`, `${liveRounds().length} kör, kb. ${S.big6 ? 60 : 50} perc. A játékot ${nm(S.cap)} lépteti. Éjfélkor a játék megáll, és együtt számolunk vissza.`))}</li></ol></div>`;
      case 'intro': return `<div class="intro">${bi(F(T.round, { n: liveRounds().indexOf(st.r) + 1, m: liveRounds().length }), 'p', 'kicker')}<h1 class="mega two">${bi(F(rd.title), 'span')}</h1>${bi(F(rd.how), 'div', 'how')}</div>`;
      case 'stand': { const r = ranked(); return `<div class="intro">${bi(X('The score so far', 'Az állás'), 'p', 'kicker')}<h1>${esc(who(r[0]))}</h1>${bi(X('is in the lead', 'vezet'), 'p', 'lede')}<div class="podium">${r.slice(0, 6).map((s, i) => `<div class="pod p${i + 1}"><span class="av">${esc(em(s))}</span><b>${esc(nm(s))}</b><small>${fmt(S.p[s].score, 'en')}</small></div>`).join('')}</div>${sipLine()}</div>`; }
      case 'tf': return card(K, bi(F(st.q), 'h2') + optsHtml(st, [T.t, T.f], [st.a]), st);
      case 'mc': {
        if (st.title) { const lit = F(st.lit), hide = /^\(/.test(lit.hu); return card(K, `${bi(F(st.land), 'p', 'lede')}<h2 class="ftitle">„${esc(st.title)}”</h2>${bi(hide ? same('= ' + lit.en) : { en: '= ' + lit.en, hu: '= ' + lit.hu }, 'p', 'lit')}` + optsHtml(st, st.opts, [st.a]), st); }
        return card(K, bi(F(st.q), 'h2') + (st.tune && !rev ? `<button class="ghost" data-a="tune">🔊 Play again · Még egyszer</button>` : '') + optsHtml(st, st.opts.map(o => F(o)), [st.a]), st);
      }
      case 'num': case 'mynum': {
        const my = st.k === 'mynum', q = my ? DATA.mynum[A.q] : st.q, target = my ? A.a : st.a;
        const body = rev ? `<div class="bigans">${bi(fmt3(target, st.unit), 'span')}</div><ol class="guesses">${(A.order || []).map(s => `<li class="${A.ranks[s] === 0 ? 'top' : ''}"><span>${esc(who(s))}</span><b>${fmt(a[s].v, 'en')}</b>${S.last[s] ? `<em>+${S.last[s]}</em>` : ''}</li>`).join('')}</ol>` : my ? '' : bi(X('Type your guess. The closest wins.', 'Írd be a tipped. A legközelebbi nyer.'), 'p', 'small');
        return card(K, (my ? `<p class="spot">${esc(who(A.w))}</p>` : '') + bi(F(q), 'h2') + body, st);
      }
      case 'mytrue': return card(K, `<p class="spot">${esc(who(A.w))}</p>` + bi(F(DATA.mytrue[A.q]), 'h2', 'quote') + optsHtml(st, [T.t, T.f], [A.a ? 0 : 1]), st);
      case 'oracle': return card(K, bi(F(st.q), 'h2') + (ph === 'truth' ? bi(F(X('Now ask {G}! Then tap the true answer.', 'Most kérdezzétek meg! {G}, mi az igazság?')), 'p', 'lede') : '') + optsHtml(st, st.opts.map(o => F(o)), [A.a]), st);
      case 'likely': return card(K, bi(F(st.q), 'h2') + (rev ? optsHtml(st, seats().map(s => same(who(s))), A.top && A.top.length ? A.top : S.sip) : bi(X('Vote on your phone.', 'Szavazz a telefonodon!'), 'p', 'lede')), st);
      case 'star': return card(K, bi(F(st.q), 'h2') + (playerOpts(st) && !rev ? bi(X('Vote on your phone: what will the others say?', 'Szavazz a telefonodon: mit mondanak majd a többiek?'), 'p', 'lede') : optsHtml(st, playerOpts(st) ? seats().map(s => same(who(s))) : st.opts.map(o => F(o)), A.top || [])), st);
      case 'sync': {
        const prs = `<div class="syncs">${(A.pairs || []).map(p => { const ok = rev && p.length > 1 && p.every(s => a[s] && a[s].v === a[p[0]].v); return `<div class="sy ${ok ? 'ok' : ''}"><b>${p.map(s => esc(who(s))).join(' + ')}</b>${rev ? bi(p.length < 2 ? X('solo', 'egyedül') : ok ? X('Match! +300', 'Egyezik! +300') : X('No match', 'Nem egyezik'), 'span') : ''}</div>`; }).join('')}</div>`;
        return card(K, prs + bi(F(st.q), 'h2') + optsHtml(st, st.opts.map(o => F(o))), st);
      }
      case 'quip': {
        const top = bi(F(st.q), 'h2');
        if (ph === 'ask') return card(K, top + bi(X('Write in your own language. The TV translates.', 'Írj a saját nyelveden! A tévé lefordítja.'), 'p', 'lede'), st);
        if (ph === 'trans') return card(K, top + bi(X('Translating your genius…', 'Fordítjuk a zsenialitásotokat…'), 'p', 'lede'), st);
        const c = A.c || {};
        const cards = `<div class="wall">${(A.list || []).map((s, i) => { const t = A.tx[s]; return `<div class="note ${rev && c[s] && c[s] === Math.max(...Object.values(c)) ? 'win' : ''}"><i>${'ABCDEF'[i]}</i>${t.en && t.hu ? bi(t, 'div') : `<div class="bi one"><span>${esc(t.raw)}</span></div>`}${rev ? `<small>${esc(who(s))} · ${c[s] || 0} ❤️</small>` : ''}</div>`; }).join('')}</div>`;
        return card(K, top + (rev ? '' : needsVoice(A) ? bi(X('🗣️ Read them out loud and translate for each other.', '🗣️ Olvassátok fel, és fordítsatok egymásnak!'), 'p', 'lede') : '') + cards, st);
      }
      case 'rule': return `<div class="intro">${bi(X('New house rule', 'Új házszabály'), 'p', 'kicker')}<h1 class="rule">${bi(DATA.rules[st.rule], 'span')}</h1>${bi(X('It counts until the next rule. Break it and you sip.', 'A következő szabályig érvényes. Aki megszegi, iszik.'), 'p', 'lede')}</div>`;
      case 'never': return card(K, bi(F(st.q), 'h2') + optsHtml(st, st.opts.map(o => F(o))), st);
      case 'cork': {
        const top = Math.max(1, ...seats().map(s => a[s] ? a[s].v : 0));
        const b = s => { const win = rev && A.ranks[s] === 0 && a[s]; return `<div class="bt ${win ? 'win' : ''}" data-s="${s}"${rev ? ` style="--f:${((a[s] ? a[s].v : 0) / top).toFixed(2)}"` : ''}><div class="bsvg"><svg viewBox="-45 -262 90 266" aria-hidden="true"><g class="crk"><path d="M-10-213V-232Q0-242 10-232V-213Z" fill="#d9a86c"/></g><path d="M-34 0V-120Q-34-150-14-172V-215H14V-172Q34-150 34-120V0Z" fill="#1f6b45"/><path class="fz" d="M-34 0V-120Q-34-150-14-172V-215H14V-172Q34-150 34-120V0Z" fill="#ffd166"/><rect x="-34" y="-100" width="68" height="52" fill="#fff8ea"/><text y="-66" text-anchor="middle" font-size="24" font-family="Yeseva One,Georgia,serif" fill="#0c1230">2027</text></svg></div><b>${esc(who(s))}</b><small>${rev ? (a[s] ? a[s].v : 0) : ph === 'ask' ? '0' : ''}</small></div>`; };
        return `<div class="qcard cork">${bi(K, 'p', 'kicker')}${bi(F(st.q), 'h2')}<div class="bts">${seats().map(b).join('')}</div>${bar()}${ph === 'ready' ? bi(X('Phones in hand? The captain presses start.', 'Mindenkinél ott a telefon? A kapitány indít.'), 'p', 'lede') : ''}${sipLine()}</div>`;
      }
      case 'zero': {
        if (rev) return card(K, `<div class="bigans">${bi(X('Zero!', 'Nulla!'), 'span')}</div><ol class="guesses">${(A.order || []).map(s => `<li class="${A.ranks[s] === 0 ? 'top' : ''}"><span>${esc(who(s))}</span><b>${a[s].v > 0 ? '+' : '−'}${Math.abs(a[s].v).toFixed(2)} s</b>${S.last[s] ? `<em>+${S.last[s]}</em>` : ''}</li>`).join('')}</ol>`, st);
        return `<div class="qcard">${bi(K, 'p', 'kicker')}${bi(F(st.q), 'h2')}<div class="zc" id="zc">${ph === 'ready' ? '10' : ''}</div>${ph === 'ready' ? bi(X('The captain presses start.', 'A kapitány indít.'), 'p', 'lede') : chips()}</div>`;
      }
      case 'dare': {
        if (ph === 'ready') return `<div class="intro">${bi(K, 'p', 'kicker')}<h1>${esc(who(A.w))}</h1>${bi(X('is choosing: a dare, or a sip?', 'most dönt: bevállalja, vagy inkább iszik?'), 'p', 'lede')}</div>`;
        if (A.chick) return `<div class="intro">${bi(K, 'p', 'kicker')}<h1>🐔 ${esc(who(A.w))}</h1>${bi(X('chickened out!', 'megfutamodott!'), 'p', 'lede')}${sipLine()}</div>`;
        const v = expected().filter(s => a[s]);
        return card(K, `<p class="spot">${esc(who(A.w))}</p>${bi(F(st.items[A.d]), 'h2')}${ph === 'say' ? bi(X('The stage is yours!', 'Tiéd a színpad!'), 'p', 'lede') : rev ? `<div class="bigans">${'⭐'.repeat(Math.round(A.avg || 0)) || '…'}</div><div class="votes">${v.map(s => `<span>${esc(who(s))} ${'⭐'.repeat(a[s].v + 1)}</span>`).join('')}</div>` : bi(X('Judges, vote now!', 'Zsűri, most szavazzatok!'), 'p', 'lede')}`, st);
      }
      case 'act': {
        const got = (A.log || []).filter(x => x.by).length;
        if (ph === 'ready') return `<div class="intro">${bi(K, 'p', 'kicker')}<h1>${esc(who(A.w))}</h1>${bi(X('Stand up! Press start on your phone when you are ready.', 'Állj fel! Nyomd meg a telefonodon az indítást, ha kész vagy.'), 'p', 'lede')}</div>`;
        if (ph === 'ask') return `<div class="intro act">${bi(K, 'p', 'kicker')}<h1>${esc(who(A.w))}</h1><div class="count"><b>${got}</b>${bi(X('guessed', 'kitalálva'), 'span')}</div>${bi(X('Everyone else: shout! Any language counts.', 'Mindenki más: kiabáljatok! Bármilyen nyelv jó.'), 'p', 'lede')}${bar()}</div>`;
        return `<div class="intro">${bi(K, 'p', 'kicker')}<h1>${esc(who(A.w))}: ${got}</h1><ul class="items">${(A.log || []).map(x => `<li class="${x.by ? 'ok' : 'no'}">${bi(st.items[x.i], 'span')}${x.by ? `<em>${esc(who(x.by))}</em>` : ''}</li>`).join('')}</ul>${sipLine()}</div>`;
      }
      case 'wager': {
        const B = A.bets || {};
        if (ph === 'bet') return `<div class="intro">${bi(K, 'p', 'kicker')}<h1 class="mega two">${bi(X('Place your bets', 'Tegyétek meg a tétet'), 'span')}</h1>${bi(F(T.betcat, { c: st.cat }), 'p', 'lede')}<div class="status">${seats().map(s => `<span class="chip ${B[s] !== undefined ? 'on' : ''}">${esc(who(s))}${B[s] !== undefined ? ' ✓' : '…'}</span>`).join('')}</div></div>`;
        return card(K, bi(F(st.q), 'h2') + optsHtml(st, st.opts.map(o => F(o)), [st.a]), st);
      }
      case 'final': return finale();
    }
    return '';
  }
  function finale() {
    const r = ranked(), w = r.filter(s => S.p[s].score === S.p[r[0]].score);
    const best = f => { let b = null, v = 0; r.forEach(s => { if (f(s) > v) { v = f(s); b = s; } }); return b && [b, v]; };
    const aw = [
      ['🎯', X('Know-it-all', 'Mindentudó'), best(s => stat(s).right)], ['🔮', X('Closest guesser', 'A legjobb tippelő'), best(s => stat(s).close)],
      ['🎬', X('Best actor', 'A legjobb színész'), best(s => stat(s).act)], ['😂', X('Funniest', 'A legviccesebb'), best(s => stat(s).funny)],
      ['🍾', X('Fastest fingers', 'A leggyorsabb ujjak'), best(s => stat(s).tap || 0)], ['🎤', X('Bravest', 'A legbátrabb'), best(s => stat(s).dare || 0)], ['😈', X('Wildest past', 'A legvadabb múlt'), best(s => stat(s).wild || 0)],
      ['🃏', X('Best liar', 'A legjobb hazudozó'), best(s => stat(s).fooled)], ['🥂', X('Thirstiest', 'A legszomjasabb'), best(s => S.p[s].sips)],
    ].filter(x => x[2]);
    return `<div class="final"><div>${bi(w.length > 1 ? X('The winners', 'A győztesek') : X('The winner', 'A győztes'), 'p', 'kicker')}<h1 class="mega">${w.map(s => esc(who(s))).join('<br>')}</h1><ol class="finals">${r.map(s => `<li><i>${esc(em(s))}</i><b>${esc(nm(s))}</b><small>${gl(s)} ${S.p[s].sips}</small><em>${fmt(S.p[s].score, 'en')}</em></li>`).join('')}</ol></div>
      <div class="wrapped">${aw.map(([e, t, x]) => `<div class="aw"><span>${e}</span>${bi(t, 'div')}<b>${esc(who(x[0]))}</b><em>${x[1]}</em></div>`).join('')}${bi(X('One last toast, all together!', 'Egy utolsó koccintás, mind együtt!'), 'p', 'lede')}<div class="row"><button class="ghost" data-a="restart">Play again · Új játék</button></div></div></div>`;
  }
  const NEXT = () => {
    const st = step(), ph = S.phase;
    if (ph === 'trans') return '…';
    if (ph === 'truth') return 'Skip · Passz';
    if (st.k === 'act') return ph === 'ready' ? 'Start · Indítás' : ph === 'ask' ? 'Stop' : 'Next · Tovább';
    if (st.k === 'dare' && ph === 'ready') return 'Skip · Passz';
    if (st.k === 'dare' && ph === 'say') return 'Vote · Szavazás';
    if ((st.k === 'cork' || st.k === 'zero') && ph === 'ready') return 'Start · Indulás';
    if (st.k === 'wager' && ph === 'bet') return 'Go · Mehet';
    if (st.k === 'quip' && ph === 'ask') return 'Everyone wrote · Kész';
    if (ANSWER.includes(st.k) && ['ask', 'vote'].includes(ph)) return 'Reveal · Mutasd';
    return 'Next · Tovább';
  };

  let lastKey = null, lastHtml = null, lastHud = '', tickT, shownAt = 0;
  function renderTV() {
    const st = step(), rd = round(st);
    theme(document.body, rd ? colOf(rd, st.r) : LOBBY_COL);
    const h = hud(st); if (h !== lastHud) { lastHud = h; $('#hud').innerHTML = h; }
    board(st);
    const sg = $('#stage');
    const html = stage(st) + (st.k === 'lobby' || st.k === 'final' ? '' : `<button id="nextBtn" class="ghost">${NEXT()} ›</button>`);
    // the timer bar's remaining time changes on every draw; ignore it when comparing
    const cmp = html.replace(/--d:\d+ms;--p:[\d.]+/g, '');
    const key = S.i + '|' + S.phase;
    if (!(key === lastKey && cmp === lastHtml)) {
      sg.className = `k-${st.k} ph-${S.phase}` + (key === lastKey ? ' still' : '');
      if (key !== lastKey) { sg.scrollTop = 0; shownAt = Date.now(); }
      lastKey = key; lastHtml = cmp;
      sg.innerHTML = html;
      requestAnimationFrame(() => document.querySelectorAll('.tbar').forEach(b => b.classList.add('run')));
      fit();
    }
    clearInterval(tickT);
    paintClock(); paintCork();
    if (st.k === 'zero' && S.phase === 'ask') {
      let last = null;
      const z = () => { const left = Math.ceil((S.qStart + 10000 - Date.now()) / 1000), el = $('#zc'); if (el) el.textContent = left > 6 ? left : '🤫'; if (left !== last && left > 6) sfx.tick(); last = left; };
      z(); tickT = setInterval(z, 60);
    } else if (S.qEnd && ['ask', 'vote'].includes(S.phase)) {
      let lastS = -1;
      const t = () => {
        const left = Math.max(0, Math.ceil((S.qEnd - Date.now()) / 1000));
        const el = $('#tleft'); if (el) el.textContent = left;
        if (left !== lastS) { if (left > 0 && left <= 5) sfx.tick(); lastS = left; }
        if (!left) clearInterval(tickT);
      };
      t(); tickT = setInterval(t, 250);
    }
  }
  function paintCork() {
    if (step().k !== 'cork' || S.phase !== 'ask') return;
    const a = ans();
    for (const s of seats()) { const el = document.querySelector(`.bt[data-s="${s}"]`), v = a[s] ? a[s].v : 0; if (el) { el.style.setProperty('--f', Math.min(1, v / 110).toFixed(2)); el.classList.toggle('sh', v > 0); el.querySelector('small').textContent = v; } }
  }
  function fireworks(n) {
    for (let k = 0; k < n; k++) setTimeout(() => {
      confetti(1); const x = innerWidth * (.15 + Math.random() * .7), y = innerHeight * (.12 + Math.random() * .4), c = ['#ffd166', '#ff5fa2', '#2fd3c0', '#fff', '#c9b6ff'][Math.random() * 5 | 0];
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) for (let i = 0; i < 46; i++) { const t = i / 46 * 6.283, v = 5 + Math.random() * 6; parts.push({ x, y, vx: Math.cos(t) * v, vy: Math.sin(t) * v - 3, r: 5 + Math.random() * 6, a: t, va: .2, c: i % 5 ? c : '#fff' }); }
    }, k * 330);
  }
  // ---- the real midnight: the game stops, the TV counts down, everyone toasts ----
  // ?mid=90 rehearses it: midnight comes 90 seconds after opening the page
  const midAt = Q.get('mid') ? Date.now() + Q.get('mid') * 1000 : (d => new Date(d.getFullYear() + 1, 0, 1).getTime())(new Date());
  const newYear = () => { const d = new Date(); return d.getMonth() === 0 && d.getDate() === 1; };
  function paintClock() {
    const el = $('#clock'); if (!el) return;
    const left = Math.ceil((midAt - Date.now()) / 1000), z = n => String(n).padStart(2, '0');
    const s = left > 0 && left < 6 * 3600 ? `🕛 ${left >= 3600 ? (left / 3600 | 0) + ':' : ''}${z((left % 3600) / 60 | 0)}:${z(left % 60)}` : M.done || newYear() ? '🎆 2027' : '';
    if (el.textContent !== s) el.textContent = s;
  }
  function midTick() {
    paintClock();
    const left = Math.ceil((midAt - Date.now()) / 1000);
    if (!M.on && !M.done && left > 0 && left <= 60) {
      M.on = true; M.t0 = Date.now(); M.hit = false; M.last = null;
      clearTimeout(armT); clearTimeout(revealT); stopTune(); delete $('#overlay').dataset.keep; closeOverlay();
      const el = document.createElement('div'); el.id = 'midnight';
      el.innerHTML = `<div><p class="mt">${bi(X('Fill your glasses! Everybody up!', 'Töltsetek! Mindenki álljon fel!'), 'span')}</p><div class="mn"></div><div class="mb"></div></div>`;
      document.body.append(el); broadcast();
    }
    if (!M.on) return;
    const el = $('#midnight');
    if (!M.hit && left !== M.last) {
      M.last = left;
      if (left > 0) { el.querySelector('.mn').textContent = left; el.classList.toggle('fin', left <= 10); if (left <= 10) tone([left <= 3 ? 1320 : 880], .25, 'triangle', .1, .25); }
      else {
        M.hit = true; el.classList.add('hit');
        el.querySelector('.mt').innerHTML = bi(X('Happy New Year!', 'Boldog új évet!'), 'span'); el.querySelector('.mn').textContent = '2027';
        el.querySelector('.mb').innerHTML = bi(X('Clink with everyone! 🥂🫧 Champagne or alcohol-free, everybody toasts.', 'Koccintsatok mind! 🥂🫧 Pezsgő vagy alkoholmentes, mindenki koccint.'), 'p', 'lede') + '<button id="midx">Back to the game · Vissza a játékhoz</button>';
        $('#midx').onclick = e => { e.stopPropagation(); endMid(); };
        popSound(.8); fireworks(60); playTune(AULD); broadcast();
      }
    }
  }
  function endMid() {
    if (!M.on) return;
    M.on = false; M.done = true; stopTune(); const el = $('#midnight'); if (el) el.remove(); parts = [];
    const st = step();
    if ((st.k === 'cork' || st.k === 'zero') && S.phase === 'ask') { S.phase = 'ready'; S.qStart = S.qEnd = 0; delete S.ans[S.i]; }
    else if (S.qEnd) { const d = Date.now() - Math.max(M.t0, S.qStart); S.qStart += d; S.qEnd += d; }
    if (['ask', 'vote'].includes(S.phase) && ANSWER.includes(st.k) && allIn()) finishPhase(); else arm();
    update();
  }
  setInterval(midTick, 200);
  // two languages take room: shrink a screen that would not fit rather than cut it off
  function fit() {
    const sg = $('#stage'), c = sg.firstElementChild; if (!c) return;
    c.style.fontSize = '';
    for (let z = 1; z > .55 && sg.scrollHeight > sg.clientHeight + 2; z -= .05) c.style.fontSize = z.toFixed(2) + 'em';
  }
  addEventListener('resize', fit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);

  document.body.addEventListener('click', e => {
    if (e.target.closest('#overlay')) return;
    audio();
    if (step().k === 'lobby') TR.init(usedLangs());
    if (e.target.closest('#nextBtn')) return tvNext();
    const tr = e.target.closest('[data-truth]'); if (tr) return truth(+tr.dataset.truth);
    const l = e.target.closest('[data-local]'); if (l) return openOverlay(+l.dataset.local);
    const cp = e.target.closest('[data-cap]'); if (cp) { S.cap = +cp.dataset.cap; return update(); }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const k = b.dataset.a;
    if (k === 'tune') return act('tune');
    if (k === 'tr') return TR.init(usedLangs());
    if (k === 'fs') return fs();
    if (k === 'start') return tvNext();
    if (k === 'skipround') return skipRound();
    if (k === 'restart') return dialog('<h2>Restart? · Újrakezdjük?</h2><p>Back to the lobby with new questions. Players stay, scores go.</p><div class="row"><button id="y">Restart</button><button class="ghost" id="n">Keep playing</button></div>', close => { $('#n').onclick = close; $('#y').onclick = () => { close(); clearTimeout(armT); clearTimeout(revealT); const keep = { p: S.p, order: S.order, cap: S.cap }; Object.assign(S, blank(), keep); newPlan(); for (const s of seats()) { S.p[s].score = 0; S.p[s].sips = 0; S.sec[s] = { n: { q: freeQ('n') }, t: { q: freeQ('t') } }; } prevPos = {}; update(); }; });
    if (k === 'star') return dialog(`<h2>Baby guest star</h2><p>One round is all about the smallest person you know. The name stays on this computer. Leave it empty to skip that round.</p><form><input id="sn" maxlength="20" value="${esc(star())}"><div class="row"><button>Save</button></div></form>`, close => { $('#sn').focus(); $('#overlay form').onsubmit = ev => { ev.preventDefault(); store.set('star', $('#sn').value.trim()); newPlan(); close(); update(); }; });
    if (k === 'reset') return dialog('<h2>New game?</h2><p>Everyone has to scan the code again.</p><div class="row"><button id="y">New game</button><button class="ghost" id="n">Cancel</button></div>', close => { $('#n').onclick = close; $('#y').onclick = () => { close(); for (const c of [...conns.keys()]) { try { c.close(); } catch {} } conns.clear(); S = { ...fresh(), room: mkRoom(), key: mkKey() }; newPlan(); save(); location.reload(); }; });
  });
  function fs() { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch {} }
  addEventListener('keydown', e => {
    const ov = $('#overlay');
    if (M.on && e.key === 'Escape') return endMid();
    if (!ov.hidden) { if (e.key === 'Escape') { delete ov.dataset.keep; closeOverlay(); } return; }
    if (['ArrowRight', ' ', 'Enter', 'PageDown'].includes(e.key)) { e.preventDefault(); if (e.repeat) return; if (step().k === 'lobby') TR.init(usedLangs()); tvNext(); }
    if (!M.on && ['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); go(-1); }
    if (e.key === 'f' || e.key === 'F') fs();
  });

  TR.onchange = renderTV;
  renderTV();
  TR.init(usedLangs(), true);
  if (S.phase === 'trans') { S.phase = 'ask'; setTimeout(() => { startTranslate(); update(); }, 1500); }
  arm();
  // reloaded between the last answer and the reveal
  if (['ask', 'vote'].includes(S.phase) && ANSWER.includes(step().k) && allIn()) setTimeout(() => { if (['ask', 'vote'].includes(S.phase) && allIn()) { finishPhase(); update(); } }, 1500);
  openPeer();
  setInterval(() => { if (Date.now() - upT > 4000) broadcast(); }, 5000);

  const relayConns = new Map();
  relay(S.key, ['up'], env => {
    if (!env || typeof env.cid !== 'string' || !env.d) return;
    let pc = relayConns.get(env.cid);
    if (!pc) { pc = { open: true, relay: true, close() { conns.delete(pc); relayConns.delete(env.cid); }, send: m => R && R.pub('down/' + env.cid, m) }; relayConns.set(env.cid, pc); }
    pc.last = Date.now();
    if (env.d.t !== 'hello' && !conns.has(pc)) { const seat = seats().find(x => S.p[x].cid === env.cid); if (seat) { conns.set(pc, seat); update(); } }
    if (env.d.t === 'ping') return;
    onData(pc, env.d);
  }, () => { renderTV(); setTimeout(() => R && R.pub('down/all', { t: 'who' }), 400); }).then(r => { R = r; }).catch(() => {});
  setInterval(() => {
    let gone = false;
    for (const [cid, pc] of relayConns) if (Date.now() - pc.last > 35000) { conns.delete(pc); relayConns.delete(cid); gone = true; }
    if (gone) renderTV();
  }, 10000);
}

ROOM ? phone() : host();

setInterval(async () => {
  try {
    const v = (await (await fetch('version.txt?t=' + Date.now(), { cache: 'no-store' })).text()).trim();
    if (!v || !window.APP_V || v === window.APP_V) return;
    if (Date.now() - +(sessionStorage.getItem('pzsg-reload') || 0) < 10 * 60000) return;
    sessionStorage.setItem('pzsg-reload', Date.now());
    location.reload();
  } catch {}
}, 60000);
}

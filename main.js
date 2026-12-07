/* =========================================================
   Eros Dika · Matchday
   1. Settings
   2. Language (EN / SQ)
   3. Match timer
   4. Scroll: progress bar, nav, back to top
   5. Toast, copy email, share
   6. Lineup notes
   7. Timeline: open a card
   8. Theme: day match / night match
   9. Keyboard shortcuts
   10. Penalty shootout
   11. Sounds (off by default)
   12. Screenshots: dithered dots + pop-up
   13. Penalty fling (drag and flick the ball)
   14. Rubber band lineup + kinetic wordmark
   15. Animations (GSAP)
   16. Cursor and spotlight (desktop only)
   17. Signature effects: spotlight cards, tilt, magnet, dot grid
   ========================================================= */

/* ---------- 1. Settings ---------- */

// true if the visitor asked their device for less motion
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// true on a computer with a mouse (not a phone or tablet)
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

// The day I started coding (months count from 0, so 9 = October)
const KICKOFF = new Date(2024, 9, 1, 0, 0, 0);

const EMAIL = 'erosdika007@gmail.com';


/* ---------- 2. Language (EN / SQ) ---------- */
// All the words are in texts.js. Elements say which text they want:
//   data-i18n="key"        -> the element's text
//   data-i18n-aria="key"   -> its aria-label (what screen readers say)
//   data-i18n-note="key"   -> a lineup player's note

let lang = localStorage.getItem('lang') === 'sq' ? 'sq' : 'en';
let langVersion = 0;   // goes up on every switch, so old text effects know to stop

// Returns the text for a key in the current language
function t(key) {
  return TEXTS[lang][key] ?? TEXTS.en[key] ?? '';
}

// The hero intro is drawn from texts.js word by word (so the words can fade in).
// *Stars* in the text mark the key words that get the lime colour.
const intro = document.querySelector('.hero__intro');

function renderIntro() {
  const segments = t('hero.intro').split('*').map((text, n) => ({ text, lime: n % 2 === 1 }));
  intro.textContent = '';
  let word = null;   // the word we're adding to
  let count = 0;     // word number, for the stagger delay
  segments.forEach(({ text, lime }) => {
    text.split(/(\s+)/).forEach((piece) => {
      if (piece === '') return;
      if (/^\s+$/.test(piece)) {   // a space ends the word
        word = null;
        intro.append(' ');
        return;
      }
      if (!word) {
        word = document.createElement('span');
        word.className = 'word';
        word.style.setProperty('--i', count++);
        intro.append(word);
      }
      if (lime) {
        const mark = document.createElement('span');
        mark.className = 'hl';
        mark.textContent = piece;
        word.append(mark);
      } else {
        word.append(piece);   // e.g. the full stop after a lime word, in the normal colour
      }
    });
  });
  intro.style.visibility = 'visible';
}

function applyLanguage() {
  langVersion += 1;
  document.documentElement.lang = lang;   // screen readers pronounce the right language
  document.title = t('meta.title');
  document.querySelector('meta[name="description"]').setAttribute('content', t('meta.description'));

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const text = t(el.dataset.i18n);
    if (el.textContent !== text) el.textContent = text;   // only touch the page when the text really changes
    if (el.classList.contains('roll')) el.dataset.text = el.textContent;  // the rollover copy
  });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
    el.setAttribute('aria-label', t(el.dataset.i18nAria));
  });
  document.querySelectorAll('[data-i18n-note]').forEach((el) => {
    el.dataset.note = t(el.dataset.i18nNote);
  });

  // Mark the active language on the switch
  document.querySelectorAll('.lang__opt').forEach((opt) => {
    opt.classList.toggle('is-active', opt.dataset.lang === lang);
  });

  // Things that are drawn by code also need refreshing
  renderIntro();
  updateMatchTime();
  showResult(resultKey);
  splitWordmark();
}

const langToggle = document.getElementById('lang-toggle');
langToggle.addEventListener('click', () => {
  playSound('click');
  lang = lang === 'en' ? 'sq' : 'en';
  localStorage.setItem('lang', lang);
  // Little blur crossfade on the switch itself
  langToggle.classList.add('is-switching');
  setTimeout(() => {
    keepScroll(applyLanguage);
    langToggle.classList.remove('is-switching');
  }, reduceMotion ? 0 : 150);
});


// Runs a change and puts the page back exactly where it was (texts or colours that
// change size must never make the page jump)
function keepScroll(change) {
  const y = window.scrollY;
  change();
  if (window.scrollY !== y) window.scrollTo({ top: y, behavior: 'instant' });
}


/* ---------- 3. Match timer ---------- */

// Returns a new date that is n months after the given date
function addMonths(date, n) {
  return new Date(date.getFullYear(), date.getMonth() + n, date.getDate(),
                  date.getHours(), date.getMinutes(), date.getSeconds());
}

// Returns a new date that is n days after the given date
function addDays(date, n) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n,
                  date.getHours(), date.getMinutes(), date.getSeconds());
}

// Works out the time between start and now as years, months, days, hours...
// We count real calendar months (not "30 days"), so it stays right
// whether a month has 28, 30 or 31 days.
function getMatchTime(start, now) {
  let totalMonths = (now.getFullYear() - start.getFullYear()) * 12
                  + (now.getMonth() - start.getMonth());
  if (addMonths(start, totalMonths) > now) totalMonths -= 1;
  const monthMark = addMonths(start, totalMonths);

  // Counting day by day avoids errors when the clocks change for summer time
  let days = 0;
  while (addDays(monthMark, days + 1) <= now) days += 1;

  let rest = Math.floor((now - addDays(monthMark, days)) / 1000);
  const hours = Math.floor(rest / 3600);
  rest -= hours * 3600;
  const minutes = Math.floor(rest / 60);
  const seconds = rest - minutes * 60;

  return {
    years: Math.floor(totalMonths / 12),
    months: totalMonths % 12,
    days, hours, minutes, seconds
  };
}

// Adds a leading zero: 7 -> "07"
function twoDigits(n) {
  return String(n).padStart(2, '0');
}

// Example output: "2Y 2M 4D 21:47:09" (letters come from texts.js)
function formatMatchTime(time) {
  return `${time.years}${t('time.y')} ${time.months}${t('time.m')} ${time.days}${t('time.d')} `
       + `${twoDigits(time.hours)}:${twoDigits(time.minutes)}:${twoDigits(time.seconds)}`;
}

const matchTimeEl = document.getElementById('match-time');

function updateMatchTime() {
  matchTimeEl.textContent = formatMatchTime(getMatchTime(KICKOFF, new Date()));
}


/* ---------- 4. Scroll: progress bar, nav, back to top ---------- */

const progressBar = document.querySelector('.progress__bar');
const progressBall = document.querySelector('.progress__ball');
const nav = document.querySelector('.nav');
const backTop = document.querySelector('.backtop');
const hero = document.getElementById('top');
let scrollQueued = false;

function onScroll() {
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const progress = maxScroll > 0 ? window.scrollY / maxScroll : 0;
  const width = document.documentElement.clientWidth;

  progressBar.style.transform = `scaleX(${progress})`;
  progressBall.style.transform = `translateX(${progress * (width - 8)}px)`;

  nav.classList.toggle('is-scrolled', window.scrollY > 10);
  backTop.classList.toggle('is-visible', window.scrollY > hero.offsetHeight);
  scrollQueued = false;
}

// requestAnimationFrame = do the work once per screen refresh, not on every scroll event
window.addEventListener('scroll', () => {
  if (!scrollQueued) {
    scrollQueued = true;
    requestAnimationFrame(onScroll);
  }
}, { passive: true });
window.addEventListener('resize', onScroll);


/* ---------- 5. Toast, copy email, share ---------- */

const toast = document.getElementById('toast');
let toastTimer;

// Shows a short message at the bottom (screen readers read it too)
function showToast(text) {
  toast.textContent = text;
  toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 1800);
}

// Restarts the pulse animation on an element
function pulse(el) {
  if (reduceMotion) return;
  el.classList.remove('pulse');
  void el.offsetWidth;   // forces the browser to notice, so the animation can play again
  el.classList.add('pulse');
}

// Copies text. Uses the modern clipboard, with an older fallback.
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const box = document.createElement('textarea');
    box.value = text;
    box.style.position = 'fixed';
    box.style.opacity = '0';
    document.body.appendChild(box);
    box.select();
    const ok = document.execCommand('copy');
    box.remove();
    return ok;
  }
}

const copyBtn = document.getElementById('copy-email');
const copiedLabel = document.querySelector('.copy-btn__done');
let copyTimer;

async function copyEmail() {
  const ok = await copyText(EMAIL);
  if (!ok) return;
  copyBtn.classList.add('is-copied');
  copiedLabel.classList.add('is-visible');
  pulse(copyBtn);
  pulse(copiedLabel);
  showToast(t('toast.email'));
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => {
    copyBtn.classList.remove('is-copied');
    copiedLabel.classList.remove('is-visible');
  }, 1600);
}
copyBtn.addEventListener('click', copyEmail);

const shareBtn = document.getElementById('share');
shareBtn.addEventListener('click', async () => {
  const data = { title: t('meta.title'), url: window.location.href };
  if (navigator.share) {
    try { await navigator.share(data); } catch { /* the visitor closed the share menu */ }
    return;
  }
  if (await copyText(data.url)) {
    pulse(shareBtn);
    showToast(t('footer.linkCopied'));
  }
});


/* ---------- 6. Lineup notes ---------- */
// Hover, focus or tap a player: its note shows next to the pitch
// and the other players dim a little.

const lineup = document.querySelector('.lineup');
const lineupNote = document.getElementById('lineup-note');
const players = document.querySelectorAll('.player');

function showPlayerNote(player) {
  players.forEach((p) => p.classList.toggle('is-active', p === player));
  lineup.classList.add('has-active');
  lineupNote.textContent = player.dataset.note;
}

function clearActivePlayer() {
  players.forEach((p) => p.classList.remove('is-active'));
  lineup.classList.remove('has-active');
}

players.forEach((player) => {
  player.addEventListener('mouseenter', () => showPlayerNote(player));
  player.addEventListener('focus', () => showPlayerNote(player));
  player.addEventListener('click', () => showPlayerNote(player));
  player.addEventListener('mouseleave', clearActivePlayer);
  player.addEventListener('blur', clearActivePlayer);
});


/* ---------- 7. Timeline: open a card ---------- */
// Only one card is open at a time. The others dim (CSS: .has-open).

const timeline = document.querySelector('.timeline');
const toggles = document.querySelectorAll('.event__toggle');

// "Click a card to see more": shown until the first card is opened, then gone for good
const hint = document.querySelector('.timeline__hint');
const HINT_KEY = 'matchday-hint-seen';
if (localStorage.getItem(HINT_KEY)) hint.hidden = true;

function hideHint() {
  if (hint.hidden || hint.classList.contains('is-gone')) return;
  localStorage.setItem(HINT_KEY, 'yes');
  hint.classList.add('is-gone');                       // CSS fades it out in 0.3s
  setTimeout(() => { hint.hidden = true; }, reduceMotion ? 0 : 300);
}

toggles.forEach((toggle) => {
  toggle.addEventListener('click', () => {
    const opening = toggle.getAttribute('aria-expanded') !== 'true';
    // Close every card first...
    toggles.forEach((other) => {
      other.setAttribute('aria-expanded', 'false');
      other.closest('.event').classList.remove('is-open');
    });
    // ...then open this one (unless it was already open)
    if (opening) {
      toggle.setAttribute('aria-expanded', 'true');
      toggle.closest('.event').classList.add('is-open');
      hideHint();
    }
    timeline.classList.toggle('has-open', opening);
  });
});


/* ---------- 8. Theme: day match / night match ---------- */
// The little script at the top of index.html already picked the theme before the page
// was drawn (saved choice, or the device's dark/light setting). Two switches do the
// same job and stay in sync: Floodlights in the hero (on = night) and the nav icon.

const THEME_KEY = 'matchday-theme';
const root = document.documentElement;
const floodSwitch = document.getElementById('floodlights');
const navThemeBtn = document.getElementById('theme-nav');
const themeSwitches = [floodSwitch, navThemeBtn];
const heroPitch = document.querySelector('.hero__pitch');
const themeColorMeta = document.querySelector('meta[name="theme-color"]');
let dotGrid = null;   // the lineup's dot canvas (section 17), redrawn when the theme changes

const isNight = () => root.dataset.theme === 'night';

// Reads a colour from styles.css for the current theme, e.g. cssColor('--bg')
function cssColor(name) {
  return getComputedStyle(root).getPropertyValue(name).trim();
}

// Floodlight beams over the hero pitch (night only). CSS fades them in 0.4s.
function setBeams(on) {
  heroPitch.classList.toggle('beams-on', on);
}

// Puts the theme on the page, without any animation
function applyTheme(theme) {
  root.dataset.theme = theme;
  themeSwitches.forEach((sw) => sw.setAttribute('aria-checked', String(theme === 'night')));
  themeColorMeta.setAttribute('content', cssColor('--bg'));   // the browser bar colour
  redrawDithers();                     // the screenshot dots use the theme's two colours
  if (dotGrid) dotGrid.refresh();
}

// Switches theme. `from` = the button that was used: the new theme grows out of it as a circle.
function toggleTheme(from) {
  const next = isNight() ? 'day' : 'night';
  localStorage.setItem(THEME_KEY, next);
  playSound('click');
  const y = window.scrollY;            // switching must never move the page
  const restoreScroll = () => { if (window.scrollY !== y) window.scrollTo({ top: y, behavior: 'instant' }); };

  // Reduced motion: change at once, no circle
  if (reduceMotion) {
    applyTheme(next);
    setBeams(next === 'night');
    return restoreScroll();
  }

  // Older browsers (no View Transitions): a 0.3s colour crossfade on html and body
  if (!document.startViewTransition) {
    root.classList.add('theme-fade');
    applyTheme(next);
    setBeams(next === 'night');
    setTimeout(() => root.classList.remove('theme-fade'), 300);
    return restoreScroll();
  }

  // The circle: its centre is the middle of the button, and it grows until it reaches
  // the screen corner that is furthest away (Pythagoras: the distance to that corner).
  const box = from.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const cy = box.top + box.height / 2;
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(cy, window.innerHeight - cy));

  // The browser takes a picture of the old page, runs the change, then shows the new page
  // through ::view-transition-new(root), which we cut to a growing circle (clip-path).
  const transition = document.startViewTransition(() => {
    applyTheme(next);
    if (next === 'day') setBeams(false);   // to day: the beams fade out
  });
  transition.ready.then(() => {
    root.animate(
      { clipPath: [`circle(0px at ${x}px ${cy}px)`, `circle(${radius}px at ${x}px ${cy}px)`] },
      { duration: 500, easing: 'cubic-bezier(.22, 1, .36, 1)', pseudoElement: '::view-transition-new(root)' }
    );
  });
  transition.finished.then(() => {
    if (next === 'night') setBeams(true);  // to night: the beams fade in after the circle
    restoreScroll();
  });
}

themeSwitches.forEach((sw) => sw.addEventListener('click', () => toggleTheme(sw)));

// First load: switches and beams match the theme the head script picked
function initTheme() {
  themeSwitches.forEach((sw) => sw.setAttribute('aria-checked', String(isNight())));
  themeColorMeta.setAttribute('content', cssColor('--bg'));
  setBeams(isNight());
}


/* ---------- 9. Keyboard shortcuts ---------- */
// G GitHub · I Instagram · L LinkedIn · E copy email · P penalty game · S sound · T theme · ? this list
// They can be switched off in the ? popup (accessibility rule WCAG 2.1.4).

const dialog = document.getElementById('shortcuts');
const shortcutsSwitch = document.getElementById('shortcuts-toggle');
let shortcutsOn = localStorage.getItem('shortcuts') !== 'off';

const shortcutsLabel = shortcutsSwitch.querySelector('.switch__label');

function setShortcuts(on) {
  shortcutsOn = on;
  shortcutsSwitch.setAttribute('aria-checked', String(on));
  // The label says the real state ("Shortcuts on" / "Shortcuts off")
  shortcutsLabel.dataset.i18n = on ? 'keys.toggle' : 'keys.toggleOff';
  shortcutsLabel.textContent = t(shortcutsLabel.dataset.i18n);
  localStorage.setItem('shortcuts', on ? 'on' : 'off');
}

shortcutsSwitch.addEventListener('click', () => setShortcuts(!shortcutsOn));
document.getElementById('open-shortcuts').addEventListener('click', () => dialog.showModal());
dialog.querySelector('.dialog__close').addEventListener('click', () => dialog.close());
// Clicking the dark area around the popup also closes it (Esc works by itself)
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) dialog.close();
});

const SHORTCUTS = {
  g: () => { window.location.href = 'https://github.com/ErosDika12'; },
  i: () => { window.location.href = 'https://instagram.com/erosdika10'; },
  l: () => { window.location.href = 'https://www.linkedin.com/in/eros-dika/'; },
  e: () => copyEmail(),
  p: () => {
    document.getElementById('extra').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
    document.querySelector('.shot').focus({ preventScroll: true });
  },
  s: () => toggleSound(),
  t: () => toggleTheme(navThemeBtn),   // the circle grows from the nav switch
  '?': () => { if (!dialog.open) dialog.showModal(); }
};

document.addEventListener('keydown', (event) => {
  if (!shortcutsOn || dialog.open || lightbox.open) return;
  if (event.ctrlKey || event.altKey || event.metaKey) return;     // leave browser shortcuts alone
  const target = event.target;
  if (target.closest('input, textarea, select, [contenteditable="true"]')) return;  // typing
  const action = SHORTCUTS[event.key.toLowerCase()];
  if (action) {
    event.preventDefault();
    action();
  }
});


/* ---------- 10. Penalty shootout ---------- */

const keeper = document.getElementById('keeper');
const ball = document.getElementById('ball');
const resultEl = document.getElementById('shot-result');
const scoreYouEl = document.getElementById('score-you');
const scoreKeeperEl = document.getElementById('score-keeper');

const score = { you: 0, keeper: 0 };
const history = [];   // every corner you've shot at, e.g. ['left', 'right', 'left']
let busy = false;     // true while the ball is flying, so double clicks are ignored
let resultKey = 'game.ready';

// Where the keeper ends up for each dive (x/y in SVG units, rotation in degrees)
const KEEPER_POSES = {
  left:   { x: -100, y: 12, rotation: -70 },
  centre: { x: 0,    y: -10, rotation: 0 },
  right:  { x: 100,  y: 12, rotation: 70 }
};

// Where the ball ends up for each corner
const BALL_TARGETS = {
  left:   { x: -95, y: -120, scale: .65 },
  centre: { x: 0,   y: -105, scale: .65 },
  right:  { x: 95,  y: -120, scale: .65 }
};

/* ==================== THE KEEPER'S BRAIN ====================
   Decides where the keeper dives. Must return 'left', 'centre' or 'right'.
   history = list of your earlier shots, oldest first.
   Right now it just picks at random (1 in 3 chance of a save).
   You can make it smarter: e.g. look at history and dive where
   you shoot most often, or guess you won't pick the same corner twice.
   ============================================================ */
function chooseKeeperDive(history) {
  // TODO(human): make the keeper smarter using history (keep the random pick as a fallback)
  const options = ['left', 'centre', 'right'];
  return options[Math.floor(Math.random() * options.length)];
}

// Moves an SVG element. With GSAP it glides; with reduced motion it jumps
// straight to the end (duration 0). 0.3s keeps every click answered well under 0.4s.
function moveTo(element, props, onDone) {
  if (window.gsap) {
    gsap.to(element, {
      ...props,
      duration: reduceMotion ? 0 : 0.3,
      ease: 'power2.out',
      transformOrigin: '50% 100%',
      onComplete: onDone
    });
  } else if (onDone) {
    onDone();   // GSAP didn't load: skip the animation, keep the game working
  }
}

function resetPositions() {
  if (window.gsap) gsap.set([keeper, ball], { x: 0, y: 0, rotation: 0, scale: 1 });
}

// Shows READY / GOAL / SAVED in the current language
function showResult(key) {
  resultKey = key;
  resultEl.textContent = t(key);
  resultEl.classList.toggle('is-goal', key === 'game.goal');
  resultEl.classList.toggle('is-saved', key === 'game.saved');
}

// GOAL: 14 short lines burst out of the ball and fade (0.5s), then are removed.
// Each line is turned to a random angle, then moved "up" along that angle.
function burstSparks() {
  if (reduceMotion || !Element.prototype.animate) return;
  const wrap = ball.closest('.goal-wrap');
  const box = wrap.getBoundingClientRect();
  const spot = ball.getBoundingClientRect();
  const x = spot.left + spot.width / 2 - box.left;
  const y = spot.top + spot.height / 2 - box.top;
  for (let i = 0; i < 14; i += 1) {
    const spark = document.createElement('span');
    spark.className = 'spark';
    spark.setAttribute('aria-hidden', 'true');
    spark.style.left = `${x}px`;
    spark.style.top = `${y}px`;
    wrap.append(spark);
    const angle = Math.random() * 360;
    const distance = 40 + Math.random() * 40;   // 40 to 80px
    spark.animate(
      [
        { transform: `rotate(${angle}deg) translateY(0)`, opacity: 1 },
        { transform: `rotate(${angle}deg) translateY(-${distance}px)`, opacity: 0 }
      ],
      { duration: 500, easing: 'cubic-bezier(.22, 1, .36, 1)' }
    ).onfinish = () => spark.remove();
  }
}

// SAVED: the red card flips in (restarted on every save, like pulse())
function flipIn(el) {
  if (reduceMotion) return;
  el.classList.remove('flip');
  void el.offsetWidth;
  el.classList.add('flip');
}

// corner = 'left', 'centre' or 'right'.
// flung = true when the ball was dragged and flicked: it flies from where it was let go.
function shoot(corner, flung = false) {
  if (busy) return;
  busy = true;
  playSound('whistle');

  const dive = chooseKeeperDive(history);   // keeper decides BEFORE seeing this shot
  history.push(corner);
  const isGoal = dive !== corner;

  if (flung) {
    if (window.gsap) gsap.set(keeper, { x: 0, y: 0, rotation: 0 });
  } else {
    resetPositions();
  }
  moveTo(keeper, KEEPER_POSES[dive]);
  moveTo(ball, BALL_TARGETS[corner], () => {
    if (isGoal) {
      score.you += 1;
      showResult('game.goal');
      pulse(resultEl);
      burstSparks();
      playSound('cheer');
    } else {
      score.keeper += 1;
      showResult('game.saved');
      flipIn(resultEl);
      playSound('thud');
    }
    scoreYouEl.textContent = score.you;
    scoreKeeperEl.textContent = score.keeper;
    busy = false;
  });
}

document.querySelectorAll('.shot').forEach((button) => {
  button.addEventListener('click', () => shoot(button.dataset.corner));
});

document.getElementById('reset').addEventListener('click', () => {
  score.you = 0;
  score.keeper = 0;
  history.length = 0;
  scoreYouEl.textContent = '0';
  scoreKeeperEl.textContent = '0';
  showResult('game.ready');
  resetPositions();
  busy = false;
});


// Runs a job when the browser has nothing more urgent to do (keeps phones responsive)
const whenIdle = (job) => (window.requestIdleCallback ? requestIdleCallback(job, { timeout: 2000 }) : setTimeout(job, 200));


/* ---------- 11. Sounds (OFF by default) ---------- */
// The sounds are made in code with the Web Audio API: no sound files to download.
// Nothing plays until the visitor turns sound on. The audio engine (AudioContext)
// is only created the first time a sound plays, which is always after a click or key press.

const soundSwitch = document.getElementById('sound-toggle');
let soundOn = localStorage.getItem('sound') === 'on';   // off on a first visit
let audio = null;

function setSound(on) {
  soundOn = on;
  soundSwitch.setAttribute('aria-checked', String(on));
  localStorage.setItem('sound', on ? 'on' : 'off');
}

function toggleSound() {
  setSound(!soundOn);
  playSound('click');   // only heard when sound was just turned ON
}
soundSwitch.addEventListener('click', toggleSound);

function getAudio() {
  if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
  if (audio.state === 'suspended') audio.resume();
  return audio;
}

// A volume curve: fades in fast, then fades out until `length` seconds.
// Everything is quiet on purpose (peak values well under 0.2).
function volume(ctx, peak, length, attack = 0.01) {
  const gain = ctx.createGain();
  const now = ctx.currentTime;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peak, now + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
  gain.connect(ctx.destination);
  return gain;
}

// A simple tone (oscillator) that plays for `length` seconds
function tone(ctx, type, frequency, length, output) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = frequency;
  osc.connect(output);
  osc.start();
  osc.stop(ctx.currentTime + length + 0.05);
  return osc;
}

const SOUNDS = {
  // Tiny click for switches
  click(ctx) {
    tone(ctx, 'sine', 1800, 0.05, volume(ctx, 0.03, 0.05, 0.003));
  },
  // Referee whistle: a high tone that wobbles fast (that wobble is the "pea" in the whistle)
  whistle(ctx) {
    const out = volume(ctx, 0.04, 0.4, 0.02);
    const osc = tone(ctx, 'sine', 2900, 0.4, out);
    const wobble = ctx.createOscillator();
    const depth = ctx.createGain();
    wobble.frequency.value = 30;
    depth.gain.value = 140;
    wobble.connect(depth);
    depth.connect(osc.frequency);
    wobble.start();
    wobble.stop(ctx.currentTime + 0.45);
  },
  // Crowd cheer: filtered noise that swells and fades (a crowd is lots of noise at once)
  cheer(ctx) {
    const length = 0.9;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * length), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    filter.Q.value = 0.7;
    noise.connect(filter);
    filter.connect(volume(ctx, 0.06, length, 0.18));
    noise.start();
  },
  // Soft low thud for a save: a deep tone that drops in pitch
  thud(ctx) {
    const osc = tone(ctx, 'sine', 140, 0.25, volume(ctx, 0.16, 0.25, 0.005));
    osc.frequency.exponentialRampToValueAtTime(50, ctx.currentTime + 0.25);
  }
};

function playSound(name) {
  if (!soundOn) return;
  try {
    SOUNDS[name](getAudio());
  } catch {
    // This browser can't play Web Audio: stay quiet, everything else still works
  }
}


/* ---------- 12. Screenshots: dithered dots + pop-up ---------- */

// a) Dithering: the photo is redrawn as LED dots in the theme's two colours
//    (day: dark dots on sand, night: cyan dots on navy).
//    "Ordered dithering" compares each dot's brightness with a number from this
//    4x4 Bayer grid. The grid spreads the lit dots evenly, so a 40% grey area
//    gets about 40% lit dots in a neat pattern.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const ditherCache = new Map();   // "theme:image address" -> finished canvas (worked out once per theme)
const ditherKey = (img) => `${root.dataset.theme}:${img.src}`;

function ditherImage(img) {
  const W = 336, H = 224, CELL = 4;          // 84 x 56 dots, one every 4 canvas pixels
  const cols = W / CELL, rows = H / CELL;

  // Shrink the photo so each canvas pixel is the average colour of one dot
  const small = document.createElement('canvas');
  small.width = cols;
  small.height = rows;
  const sctx = small.getContext('2d', { willReadFrequently: true });
  sctx.drawImage(img, 0, 0, cols, rows);
  const pixels = sctx.getImageData(0, 0, cols, rows).data;

  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  const ctx = out.getContext('2d');
  ctx.fillStyle = cssColor('--surface');   // dots that are off
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = cssColor('--accent');    // dots that are lit
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const i = (y * cols + x) * 4;
      // Brightness 0..1 (green counts most, because our eyes see it best), a bit boosted
      const light = Math.min(1, ((0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2]) / 255) * 1.25);
      const threshold = (BAYER[(y % 4) * 4 + (x % 4)] + 0.5) / 16;
      if (light > threshold) {
        ctx.beginPath();
        ctx.arc(x * CELL + 2, y * CELL + 2, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ditherCache.set(ditherKey(img), out);
  return out;
}

// A copy of a cached canvas (one canvas can only be on the page once)
function copyCanvas(source) {
  const copy = document.createElement('canvas');
  copy.width = source.width;
  copy.height = source.height;
  copy.getContext('2d').drawImage(source, 0, 0);
  return copy;
}

function addDither(button) {
  const img = button.querySelector('img');
  try {
    const cached = ditherCache.get(ditherKey(img));
    const canvas = copyCanvas(cached || ditherImage(img));
    canvas.className = 'thumb__dither';
    canvas.setAttribute('aria-hidden', 'true');
    const old = button.querySelector('.thumb__dither');
    if (old) old.replaceWith(canvas);       // theme changed: swap in the new colours
    else button.insertBefore(canvas, img);
    button.classList.add('is-dithered');   // CSS hides the real image until hover/focus/tap
  } catch {
    // Canvas didn't work: the real image just stays visible
  }
}

// Theme changed: redraw the screenshots that already have dots
function redrawDithers() {
  document.querySelectorAll('.thumb.is-dithered').forEach(addDither);
}

// b) The pop-up (lightbox)
const lightbox = document.getElementById('lightbox');
const lbBackdrop = lightbox.querySelector('.lightbox__backdrop');
const lbImg = lightbox.querySelector('.lightbox__img');
const lbName = lightbox.querySelector('.lightbox__name');
const lbLink = lightbox.querySelector('.lightbox__link');
const lbCaption = lightbox.querySelector('.lightbox__caption');
const lbClose = lightbox.querySelector('.lightbox__close');
let lbButton = null;     // the screenshot button that opened it (focus goes back here)
let lbClosing = false;
let lbScrollY = 0;       // where the page was, so closing puts it back exactly

const animateLightbox = () => window.gsap && !reduceMotion;

// FLIP = First, Last, Invert, Play. We measure the small card (First) and the big
// image in the pop-up (Last), then move/scale the big image so it sits exactly on
// the card (Invert), and animate it back to normal (Play). So it seems to fly out of the card.
function flipFrom(rect) {
  const big = lbImg.getBoundingClientRect();
  return {
    x: rect.left - big.left,
    y: rect.top - big.top,
    scaleX: rect.width / big.width,
    scaleY: rect.height / big.height
  };
}

function openLightbox(button) {
  lbButton = button;
  lbScrollY = window.scrollY;
  if (window.gsap) gsap.set(button, { rotationX: 0, rotationY: 0 });   // measure it flat, not tilted
  const thumbImg = button.querySelector('img');
  lbImg.src = thumbImg.currentSrc || thumbImg.src;   // small image straight away...
  lbImg.alt = thumbImg.alt;
  const big = new Image();                            // ...then swap in the sharp one when it's loaded
  big.onload = () => { if (lbButton === button) lbImg.src = big.src; };
  big.src = button.dataset.full;

  lbName.textContent = button.dataset.name;
  lbLink.href = button.dataset.url;
  lbLink.setAttribute('aria-label', t(button.dataset.visitAria));

  document.documentElement.classList.add('is-locked');   // the page behind can't scroll
  lightbox.showModal();                                  // focus moves in, the rest of the page is blocked
  lbClose.focus();

  if (!animateLightbox()) return;
  gsap.fromTo(lbImg, flipFrom(button.getBoundingClientRect()),
    { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: 0.5, ease: 'power3.out', transformOrigin: '0 0' });
  gsap.fromTo([lbBackdrop, lbCaption, lbClose], { opacity: 0 },
    { opacity: 1, duration: 0.3, ease: 'power2.out' });
}

function closeLightbox() {
  if (lbClosing || !lightbox.open) return;
  lbClosing = true;
  const finish = () => {
    lightbox.close();
    document.documentElement.classList.remove('is-locked');
    window.scrollTo({ top: lbScrollY, behavior: 'instant' });
    if (window.gsap) gsap.set([lbImg, lbBackdrop, lbCaption, lbClose], { clearProps: 'all' });
    lbButton.focus({ preventScroll: true });
    lbClosing = false;
  };
  if (!animateLightbox()) return finish();
  // Fly back into the card (the same FLIP, the other way round)
  gsap.to(lbImg, { ...flipFrom(lbButton.getBoundingClientRect()), duration: 0.4, ease: 'power2.out', transformOrigin: '0 0', onComplete: finish });
  gsap.to([lbBackdrop, lbCaption, lbClose], { opacity: 0, duration: 0.3, ease: 'power2.out' });
}

// Focus trap: Tab and Shift+Tab go round the link and the close button, never out of the pop-up
lightbox.addEventListener('keydown', (event) => {
  if (event.key !== 'Tab') return;
  const stops = [lbLink, lbClose];
  const index = stops.indexOf(document.activeElement);
  const next = event.shiftKey ? index - 1 : index + 1;
  event.preventDefault();
  stops[(next + stops.length) % stops.length].focus();
});

lbClose.addEventListener('click', closeLightbox);
lbBackdrop.addEventListener('click', closeLightbox);
// Esc: the browser wants to close the dialog at once; we stop that and fly back instead
lightbox.addEventListener('cancel', (event) => {
  event.preventDefault();
  closeLightbox();
});

function setUpScreenshots() {
  document.querySelectorAll('.thumb--btn').forEach((button) => {
    const img = button.querySelector('img');
    // The images load lazily, so draw the dots once each image has arrived
    if (img.complete && img.naturalWidth) whenIdle(() => addDither(button));
    else img.addEventListener('load', () => whenIdle(() => addDither(button)), { once: true });

    // On a phone there's no hover: a tap shows the real image (and opens the pop-up)
    button.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'mouse') button.classList.add('is-revealed');
    });
    button.addEventListener('click', () => openLightbox(button));   // also Enter and Space
  });
}


/* ---------- 13. Penalty fling: drag the ball and flick it ---------- */
// Works with mouse and touch (pointer events). The direction of the flick picks
// the corner, then the normal shoot() runs, so the keeper's brain still decides.

const ballHandle = document.getElementById('ball-handle');
const goalSvg = document.querySelector('.goal');
let drag = null;

ballHandle.addEventListener('pointerdown', (event) => {
  if (busy) return;   // the ball is already flying
  event.preventDefault();
  ballHandle.setPointerCapture(event.pointerId);   // keep getting moves even outside the handle
  ballHandle.classList.add('is-dragging');
  if (window.gsap) gsap.set(ball, { x: 0, y: 0, scale: 1 });   // back on the spot if still in the net
  drag = {
    startX: event.clientX,
    startY: event.clientY,
    scale: 400 / goalSvg.clientWidth,   // screen pixels -> SVG units (the goal is 400 units wide)
    dx: 0,
    dy: 0
  };
});

ballHandle.addEventListener('pointermove', (event) => {
  if (!drag) return;
  drag.dx = (event.clientX - drag.startX) * drag.scale;
  drag.dy = (event.clientY - drag.startY) * drag.scale;
  // The ball follows, but stays within 70 units of the spot
  const distance = Math.hypot(drag.dx, drag.dy);
  const limit = distance > 70 ? 70 / distance : 1;
  if (window.gsap) gsap.set(ball, { x: drag.dx * limit, y: drag.dy * limit });
});

function releaseBall() {
  if (!drag) return;
  const { dx, dy } = drag;
  drag = null;
  ballHandle.classList.remove('is-dragging');

  // Strong enough = pulled upwards (towards the goal) and far enough
  const strong = dy < -25 && Math.hypot(dx, dy) > 35;
  if (!strong) {
    // Too weak: the ball springs back like a rubber band
    if (window.gsap) gsap.to(ball, { x: 0, y: 0, duration: reduceMotion ? 0 : 0.6, ease: 'elastic.out(1, 0.45)' });
    return;
  }
  // Sideways compared with upwards: more than about 1/3 to one side picks that corner
  const sideways = dx / -dy;
  const corner = sideways < -0.35 ? 'left' : sideways > 0.35 ? 'right' : 'centre';
  shoot(corner, true);
}

ballHandle.addEventListener('pointerup', releaseBall);
ballHandle.addEventListener('pointercancel', () => {
  if (drag) { drag.dx = 0; drag.dy = 0; }   // cancelled (e.g. a phone call): just snap back
  releaseBall();
});


/* ---------- 14. Rubber band lineup + kinetic wordmark ---------- */

// a) Pull a pitch player a little (max about 40px); let go and it springs back.
//    Mouse only, so on phones a swipe over the pitch still scrolls the page.
function setUpRubberBand() {
  document.querySelectorAll('.players .player').forEach((player) => {
    let start = null;
    player.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'touch') return;
      start = { x: event.clientX, y: event.clientY };
      player.setPointerCapture(event.pointerId);
      gsap.killTweensOf(player);
    });
    player.addEventListener('pointermove', (event) => {
      if (!start) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      const distance = Math.hypot(dx, dy) || 1;
      // tanh() grows fast at first, then flattens out near 1: it feels heavier the further you pull
      const pull = 40 * Math.tanh(distance / 60);
      gsap.set(player, { x: (dx / distance) * pull, y: (dy / distance) * pull });
    });
    const letGo = () => {
      if (!start) return;
      start = null;
      gsap.to(player, { x: 0, y: 0, duration: 0.6, ease: 'elastic.out(1.1, 0.4)', clearProps: 'transform' });
    };
    player.addEventListener('pointerup', letGo);
    player.addEventListener('pointercancel', letGo);
  });
}

// b) Kinetic type: the FULL TIME letters settle into place as you scroll to the
//    bottom, and on desktop the letter under the mouse lifts a little.
const wordmark = document.querySelector('.wordmark');
let kineticReady = false;   // becomes true once GSAP + ScrollTrigger are loaded
let wordmarkTween = null;

function splitWordmark() {
  if (!kineticReady || wordmark.querySelector('.wm-letter')) return;
  const text = wordmark.textContent;
  wordmark.textContent = '';
  [...text].forEach((ch) => {
    if (ch === ' ') {
      wordmark.append(' ');
      return;
    }
    const letter = document.createElement('span');
    letter.className = 'wm-letter';
    letter.textContent = ch;
    wordmark.append(letter);
  });

  const letters = wordmark.querySelectorAll('.wm-letter');
  if (wordmarkTween) wordmarkTween.scrollTrigger.kill();   // language changed: replace the old one
  wordmarkTween = gsap.fromTo(letters,
    { y: (i) => (i % 2 ? 28 : 14) },    // every other letter starts a bit lower
    {
      y: 0, ease: 'none', stagger: 0.06,
      scrollTrigger: { trigger: '.footer', start: 'top bottom', end: 'bottom bottom', scrub: 0.5 }
    });

  if (finePointer) {
    // yPercent (not y), so it adds to the scroll movement instead of fighting it
    letters.forEach((letter) => {
      letter.addEventListener('mouseenter', () => gsap.to(letter, { yPercent: -8, duration: 0.3, ease: 'power2.out' }));
      letter.addEventListener('mouseleave', () => gsap.to(letter, { yPercent: 0, duration: 0.4, ease: 'power2.out' }));
    });
  }
}


/* ---------- Start up ---------- */
// The intro words fade in on the first load only (not again when switching language)
if (!reduceMotion) {
  intro.classList.add('is-animating');
  setTimeout(() => intro.classList.remove('is-animating'), 3000);
}
applyLanguage();
setShortcuts(shortcutsOn);
setSound(soundOn);
initTheme();
setUpScreenshots();
if (finePointer && !reduceMotion) {
  setUpSpotlightCards();
  whenIdle(() => { dotGrid = setUpDotGrid(); });
}
setInterval(updateMatchTime, 1000);
requestAnimationFrame(onScroll);   // next frame: the browser lays out the page first, so this read is free


/* ---------- 15. Animations (GSAP) ---------- */
// Everything below is extra: the page works fine without it.

// Loads a script file and tells us when it's ready
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

// a) Scramble: letters flicker through random characters, then settle,
//    like a scoreboard updating. Runs once per element, under 0.6s.
const SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

function scramble(el) {
  const finalText = el.textContent;
  const version = langVersion;
  const duration = 500;
  const start = performance.now();

  function frame(now) {
    if (version !== langVersion) return;   // language changed: stop, keep the new text
    const progress = Math.min((now - start) / duration, 1);
    const settled = Math.floor(progress * finalText.length);
    let text = '';
    for (let i = 0; i < finalText.length; i += 1) {
      const ch = finalText[i];
      text += (i < settled || ch === ' ') ? ch
            : SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
    }
    el.textContent = text;
    if (progress < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function setUpScramble() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);
      scramble(entry.target);
    });
  }, { rootMargin: '0px 0px -10% 0px' });
  document.querySelectorAll('.scramble').forEach((el) => observer.observe(el));
}

// b) The hero intro appears word by word: see renderIntro() in section 2.
//    It's a CSS animation (.is-animating .word), so it doesn't wait for GSAP.

// c) Pitch lines draw in once when the page opens
function drawPitch() {
  gsap.to('.pitch .pitch-line', {
    strokeDashoffset: 0, duration: 0.6, ease: 'power1.out', stagger: 0.03
  });
  gsap.to(['.pitch-spot', '.pitch-ball'], {
    opacity: 1, duration: 0.4, ease: 'power1.out', delay: 0.6
  });
}

// d) Everything that happens while scrolling. Each runs ONCE (except the
//    rail ball and parallax, which simply follow the scroll). Nothing is pinned.
function setUpScrollEffects() {
  gsap.registerPlugin(ScrollTrigger);
  const once = (trigger, start = 'top 85%') => ({ trigger, start, once: true });

  // Headings slide up from behind an invisible line (the h2 has overflow: hidden)
  gsap.utils.toArray('.section__title .mask').forEach((el) => {
    gsap.from(el, { yPercent: 110, duration: 0.6, ease: 'power3.out', scrollTrigger: once(el) });
  });

  // Section subtitles: blurred and see-through at first, then sharp (once)
  gsap.utils.toArray('.section__sub').forEach((el) => {
    gsap.from(el, { filter: 'blur(6px)', opacity: 0, duration: 0.6, ease: 'power2.out', clearProps: 'filter', scrollTrigger: once(el) });
  });

  // Gentle fade-up for blocks
  gsap.utils.toArray('[data-reveal]').forEach((el) => {
    gsap.from(el, { opacity: 0, y: 16, duration: 0.5, ease: 'power2.out', scrollTrigger: once(el) });
  });

  // Timeline cards slide in from the rail side.
  // clearProps removes GSAP's inline styles afterwards, so the CSS dimming (.has-open) still works.
  gsap.utils.toArray('.event').forEach((el) => {
    gsap.from(el, { opacity: 0, x: -24, duration: 0.5, ease: 'power2.out', clearProps: 'opacity,transform', scrollTrigger: once(el) });
  });

  // Players run onto the pitch one by one
  gsap.from('.players .player', {
    opacity: 0, y: 40, duration: 0.5, ease: 'power2.out', stagger: 0.12, clearProps: 'opacity,transform',
    scrollTrigger: once('.lineup__pitch', 'top 75%')
  });

  // Medals pop in one by one
  gsap.from('.trophy', {
    opacity: 0, scale: 0.9, duration: 0.4, ease: 'back.out(1.6)', stagger: 0.12,
    scrollTrigger: once('.trophies')
  });

  // Python console: each line types in (a clip opens left to right), 6 lines in about 1.3s
  const lines = gsap.utils.toArray('.console__line');
  gsap.set(lines, { clipPath: 'inset(0 100% 0 0)' });
  gsap.to(lines, {
    clipPath: 'inset(0 0% 0 0)', duration: 0.22, ease: 'steps(18)', stagger: 0.22,
    scrollTrigger: once('.console', 'top 80%')
  });

  // The ball rolls down the timeline rail as you scroll
  const rail = document.querySelector('.timeline__rail');
  const railBall = document.querySelector('.timeline__ball');
  gsap.to(railBall, {
    y: () => rail.offsetHeight - railBall.offsetHeight,
    ease: 'none',
    scrollTrigger: {
      trigger: '.timeline', start: 'top 65%', end: 'bottom 65%',
      scrub: 0.4, invalidateOnRefresh: true
    }
  });

  // Light parallax in the hero only, desktop only (max 40px difference)
  if (finePointer) {
    const parallax = (target, y) => gsap.to(target, {
      y, ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true }
    });
    parallax('.pitch', 30);
    parallax('.beams', 15);
    parallax('.led', -10);
  }

  // Kinetic FULL TIME letters in the footer
  kineticReady = true;
  splitWordmark();
}

// Everything that needs GSAP
function startGsapEffects() {
  drawPitch();
  setUpRubberBand();
  if (finePointer) {
    setUpCursorAndSpotlight();
    setUpTilt();
    setUpMagnet();
  }

  // The scroll animations (ScrollTrigger) are only needed once the visitor scrolls,
  // so we download and set them up on the first scroll. That keeps the page's
  // start-up work small on slow phones. If the page opens already scrolled
  // (e.g. a link to #match), they load straight away.
  const loadScrollEffects = () => {
    loadScript('https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/ScrollTrigger.min.js')
      .then(setUpScrollEffects)
      .catch(() => {});   // if it fails, sections simply show without animating
  };
  if (window.scrollY > 0) loadScrollEffects();
  else window.addEventListener('scroll', loadScrollEffects, { passive: true, once: true });
}

// GSAP is loaded only after the page has finished loading, so the text
// appears first (faster on phones). The game also uses GSAP to move the
// keeper, so we load it even with reduced motion (it then moves instantly).
function loadGsap() {
  loadScript('https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js')
    .then(() => { if (!reduceMotion) startGsapEffects(); })
    .catch(() => document.documentElement.classList.remove('motion'));  // no GSAP: show everything
}

if (!reduceMotion) setUpScramble();   // plain JavaScript
if (document.readyState === 'complete') loadGsap();
else window.addEventListener('load', loadGsap);


/* ---------- 16. Cursor and spotlight (desktop with a mouse only) ---------- */

function setUpCursorAndSpotlight() {
  // Cursor ring that follows the mouse with a slight delay.
  // The normal cursor stays visible underneath.
  const cursor = document.querySelector('.cursor');
  document.documentElement.classList.add('has-cursor');
  const cursorX = gsap.quickTo(cursor, 'x', { duration: 0.15, ease: 'power3.out' });
  const cursorY = gsap.quickTo(cursor, 'y', { duration: 0.15, ease: 'power3.out' });

  window.addEventListener('mousemove', (event) => {
    cursorX(event.clientX);
    cursorY(event.clientY);
    cursor.classList.add('is-visible');
  }, { passive: true });
  document.addEventListener('mouseleave', () => cursor.classList.remove('is-visible'));

  // Grow on links and buttons, turn into a football on the penalty corners,
  // and show a word for what a click will do (elements with data-cursor="view" etc.)
  const cursorLabel = cursor.querySelector('.cursor__label');
  document.addEventListener('mouseover', (event) => {
    const target = event.target.closest('a, button');
    const isShot = !!(target && target.classList.contains('shot'));
    const action = event.target.closest('[data-cursor]');
    cursor.classList.toggle('is-ball', isShot);
    cursor.classList.toggle('is-link', !!target && !isShot);
    cursor.classList.toggle('has-label', !!action);
    if (action) cursorLabel.textContent = t('cursor.' + action.dataset.cursor);
  });

  // Spotlight over the hero pitch, like a stadium light sweeping the grass
  const pitchSvg = document.querySelector('.pitch');
  const spotLight = document.getElementById('spot-light-circle');
  const spotMask = document.getElementById('spot-mask-circle');
  const moves = [spotLight, spotMask].flatMap((el) => [
    gsap.quickTo(el, 'x', { duration: 0.3, ease: 'power3.out' }),
    gsap.quickTo(el, 'y', { duration: 0.3, ease: 'power3.out' })
  ]);

  heroPitch.addEventListener('mousemove', (event) => {
    // Turn the mouse position into the SVG's own coordinates
    const point = new DOMPoint(event.clientX, event.clientY)
      .matrixTransform(pitchSvg.getScreenCTM().inverse());
    moves[0](point.x); moves[1](point.y);
    moves[2](point.x); moves[3](point.y);
    heroPitch.classList.add('is-lit');
  });
  heroPitch.addEventListener('mouseleave', () => heroPitch.classList.remove('is-lit'));
}


/* ---------- 17. Signature effects (desktop with a mouse, motion allowed) ---------- */

// a) Spotlight cards: CSS draws a soft light at --mx / --my; here we tell it where the
//    mouse is inside the card (in pixels from the card's top-left corner).
function setUpSpotlightCards() {
  document.querySelectorAll('.card, .event__body, .trophy, .game').forEach((card) => {
    card.addEventListener('pointermove', (event) => {
      const box = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${event.clientX - box.left}px`);
      card.style.setProperty('--my', `${event.clientY - box.top}px`);
    });
  });
}

// quickTo makes a tiny function that glides one property to a new value. When we want
// a different return movement (slower, or springy), we stop those with gsap.to(...overwrite)
// and make fresh ones the next time they're needed. This helper does that.
function makeGlider(targets, props, duration) {
  let gliders = null;
  return {
    move(values) {
      if (!gliders) gliders = props.map((p, i) => gsap.quickTo(targets[i % targets.length], p, { duration, ease: 'power3.out' }));
      values.forEach((v, i) => gliders[i](v));
    },
    release(tweenProps) {
      gliders = null;
      gsap.to(targets, { ...tweenProps, overwrite: true });
    }
  };
}

// b) Tilted screenshots: they lean towards the mouse in 3D, max 6 degrees.
//    The lift on hover (CSS translate + scale) still adds on top of this.
function setUpTilt() {
  document.querySelectorAll('.thumb--btn').forEach((thumb) => {
    gsap.set(thumb, { transformPerspective: 800 });
    const tilt = makeGlider([thumb], ['rotationX', 'rotationY'], 0.3);
    thumb.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'mouse' || lightbox.open) return;
      const box = thumb.getBoundingClientRect();
      const px = (event.clientX - box.left) / box.width - 0.5;   // -0.5 (left edge) to 0.5 (right edge)
      const py = (event.clientY - box.top) / box.height - 0.5;   // -0.5 (top) to 0.5 (bottom)
      tilt.move([-py * 12, px * 12]);                              // 0.5 x 12 = 6 degrees at the edges
    });
    thumb.addEventListener('pointerleave', () => {
      tilt.release({ rotationX: 0, rotationY: 0, duration: 0.4, ease: 'power3.out' });
    });
  });
}

// c) Magnetic CTA: within 80px, the button is pulled 25% of the way towards the mouse
//    (max 8px). Its text moves 50% further, which makes it look deeper.
function setUpMagnet() {
  const cta = document.querySelector('.cta');
  const inner = cta.querySelector('.cta__inner');
  const magnet = makeGlider([cta, cta, inner, inner], ['x', 'y', 'x', 'y'], 0.3);
  let pulled = false;

  window.addEventListener('mousemove', (event) => {
    // The button's box without our own pull, so the target doesn't run away from itself
    const box = cta.getBoundingClientRect();
    const left = box.left - gsap.getProperty(cta, 'x');
    const top = box.top - gsap.getProperty(cta, 'y');
    // Distance from the mouse to the nearest edge of the button (0 when it's over it)
    const gapX = Math.max(left - event.clientX, 0, event.clientX - (left + box.width));
    const gapY = Math.max(top - event.clientY, 0, event.clientY - (top + box.height));

    if (Math.hypot(gapX, gapY) > 80) {
      if (pulled) {
        pulled = false;
        magnet.release({ x: 0, y: 0, duration: 0.6, ease: 'elastic.out(1, 0.5)' });
      }
      return;
    }
    pulled = true;
    let dx = (event.clientX - (left + box.width / 2)) * 0.25;
    let dy = (event.clientY - (top + box.height / 2)) * 0.25;
    const length = Math.hypot(dx, dy);
    if (length > 8) { dx *= 8 / length; dy *= 8 / length; }   // never more than 8px
    magnet.move([dx, dy, dx * 0.5, dy * 0.5]);
  }, { passive: true });
}

// d) Interactive dot grid behind the lineup pitch (a canvas). Dots near the mouse
//    light up (up to the accent colour at 60%) and are pushed away (up to 6px), then
//    ease back 10% of the way each frame. The loop only runs while something moves
//    and the pitch is on screen.
function setUpDotGrid() {
  const pitch = document.querySelector('.lineup__pitch');
  const canvas = document.createElement('canvas');
  canvas.className = 'dotgrid';
  canvas.setAttribute('aria-hidden', 'true');
  pitch.prepend(canvas);
  pitch.classList.add('has-dotgrid');   // CSS drops its own dots
  const ctx = canvas.getContext('2d');

  const GAP = 22, RADIUS = 0.75, REACH = 120, PUSH = 6, EASE = 0.1;
  let dots = [];
  let width = 0, height = 0;
  let colours = {};
  let mouse = null;        // mouse position inside the pitch, or null
  let onScreen = false;
  let running = false;

  function build() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);   // sharp, but never more than 2x
    width = pitch.clientWidth;
    height = pitch.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    dots = [];
    for (let y = GAP / 2; y < height; y += GAP) {
      for (let x = GAP / 2; x < width; x += GAP) dots.push({ x, y, dx: 0, dy: 0, glow: 0 });
    }
    draw();
  }

  // Moves every dot a little towards where it wants to be; returns true while any still moves
  function step() {
    let moving = false;
    dots.forEach((dot) => {
      let toX = 0, toY = 0, toGlow = 0;
      if (mouse) {
        const offX = dot.x - mouse.x;
        const offY = dot.y - mouse.y;
        const distance = Math.hypot(offX, offY);
        if (distance < REACH) {
          const strength = 1 - distance / REACH;   // 1 right under the mouse, 0 at the edge
          const len = distance || 1;
          toX = (offX / len) * PUSH * strength;
          toY = (offY / len) * PUSH * strength;
          toGlow = strength;
        }
      }
      dot.dx += (toX - dot.dx) * EASE;
      dot.dy += (toY - dot.dy) * EASE;
      dot.glow += (toGlow - dot.glow) * EASE;
      if (Math.abs(toX - dot.dx) > 0.02 || Math.abs(toY - dot.dy) > 0.02 || Math.abs(toGlow - dot.glow) > 0.005) moving = true;
    });
    return moving;
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    // All dots in one go, in the quiet colour
    ctx.fillStyle = colours.base;
    ctx.beginPath();
    dots.forEach((dot) => {
      ctx.moveTo(dot.x + dot.dx + RADIUS, dot.y + dot.dy);
      ctx.arc(dot.x + dot.dx, dot.y + dot.dy, RADIUS, 0, Math.PI * 2);
    });
    ctx.fill();
    // Then the lit ones on top, more see-through the further they are from the mouse
    ctx.fillStyle = colours.lit;
    dots.forEach((dot) => {
      if (dot.glow < 0.01) return;
      ctx.globalAlpha = dot.glow * 0.6;
      ctx.beginPath();
      ctx.arc(dot.x + dot.dx, dot.y + dot.dy, RADIUS, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function frame() {
    const moving = step();
    draw();
    if (moving && onScreen) requestAnimationFrame(frame);
    else running = false;
  }
  function start() {
    if (running || !onScreen) return;
    running = true;
    requestAnimationFrame(frame);
  }

  pitch.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    const box = pitch.getBoundingClientRect();
    mouse = { x: event.clientX - box.left, y: event.clientY - box.top };
    start();
  });
  pitch.addEventListener('pointerleave', () => { mouse = null; start(); });
  new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; start(); }).observe(pitch);
  new ResizeObserver(build).observe(pitch);

  // Colours come from styles.css, so they follow the theme
  function refresh() {
    colours = { base: cssColor('--line-soft'), lit: cssColor('--accent') };
    draw();
  }
  refresh();
  build();
  return { refresh };
}

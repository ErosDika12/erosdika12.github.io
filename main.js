/* =========================================================
   Eros Dika · Matchday
   1. Settings
   2. Language (EN / SQ)
   3. Match timer
   4. Scroll: progress bar, nav, back to top
   5. Toast, copy email, share
   6. Lineup notes
   7. Timeline: open a card
   8. Floodlights switch
   9. Keyboard shortcuts
   10. Penalty shootout
   11. Animations (GSAP)
   12. Cursor and spotlight (desktop only)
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
  updateMatchTime();
  showResult(resultKey);
}

const langToggle = document.getElementById('lang-toggle');
langToggle.addEventListener('click', () => {
  lang = lang === 'en' ? 'sq' : 'en';
  localStorage.setItem('lang', lang);
  // Little blur crossfade on the switch itself
  langToggle.classList.add('is-switching');
  setTimeout(() => {
    applyLanguage();
    langToggle.classList.remove('is-switching');
  }, reduceMotion ? 0 : 150);
});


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
    }
    timeline.classList.toggle('has-open', opening);
  });
});


/* ---------- 8. Floodlights switch ---------- */

const floodSwitch = document.getElementById('floodlights');
const heroPitch = document.querySelector('.hero__pitch');

floodSwitch.addEventListener('click', () => {
  const on = floodSwitch.getAttribute('aria-checked') !== 'true';
  floodSwitch.setAttribute('aria-checked', String(on));
  heroPitch.classList.toggle('floodlights-on', on);   // CSS fades the beams in 0.4s
});


/* ---------- 9. Keyboard shortcuts ---------- */
// G GitHub · I Instagram · L LinkedIn · E copy email · P penalty game · ? this list
// They can be switched off in the ? popup (accessibility rule WCAG 2.1.4).

const dialog = document.getElementById('shortcuts');
const shortcutsSwitch = document.getElementById('shortcuts-toggle');
let shortcutsOn = localStorage.getItem('shortcuts') !== 'off';

function setShortcuts(on) {
  shortcutsOn = on;
  shortcutsSwitch.setAttribute('aria-checked', String(on));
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
  '?': () => { if (!dialog.open) dialog.showModal(); }
};

document.addEventListener('keydown', (event) => {
  if (!shortcutsOn || dialog.open) return;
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

function shoot(corner) {
  if (busy) return;
  busy = true;

  const dive = chooseKeeperDive(history);   // keeper decides BEFORE seeing this shot
  history.push(corner);
  const isGoal = dive !== corner;

  resetPositions();
  moveTo(keeper, KEEPER_POSES[dive]);
  moveTo(ball, BALL_TARGETS[corner], () => {
    if (isGoal) {
      score.you += 1;
      showResult('game.goal');
      pulse(resultEl);
    } else {
      score.keeper += 1;
      showResult('game.saved');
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


/* ---------- Start up ---------- */
applyLanguage();
setShortcuts(shortcutsOn);
setInterval(updateMatchTime, 1000);
onScroll();


/* ---------- 11. Animations (GSAP) ---------- */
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

// b) The hero intro appears word by word (only here).
//    Done with a CSS animation (see .word in styles.css) instead of GSAP, so it
//    doesn't have to wait for GSAP to download: the text shows up sooner on phones.
function revealIntro() {
  const intro = document.querySelector('.hero__intro');
  const words = intro.textContent.trim().split(/\s+/);
  intro.textContent = '';
  words.forEach((word, i) => {
    const span = document.createElement('span');
    span.className = 'word';
    span.style.setProperty('--i', i);   // word number: each word starts a little later
    span.textContent = word;
    intro.appendChild(span);
    if (i < words.length - 1) intro.appendChild(document.createTextNode(' '));
  });
  intro.style.visibility = 'visible';
}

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
}

// Everything that needs GSAP
function startGsapEffects() {
  drawPitch();
  if (finePointer) setUpCursorAndSpotlight();
  loadScript('https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/ScrollTrigger.min.js')
    .then(setUpScrollEffects)
    .catch(() => {});   // if it fails, sections simply show without animating
}

// GSAP is loaded only after the page has finished loading, so the text
// appears first (faster on phones). The game also uses GSAP to move the
// keeper, so we load it even with reduced motion (it then moves instantly).
function loadGsap() {
  loadScript('https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js')
    .then(() => { if (!reduceMotion) startGsapEffects(); })
    .catch(() => document.documentElement.classList.remove('motion'));  // no GSAP: show everything
}

if (!reduceMotion) {
  revealIntro();     // CSS only: runs straight away
  setUpScramble();   // plain JavaScript
}
if (document.readyState === 'complete') loadGsap();
else window.addEventListener('load', loadGsap);


/* ---------- 12. Cursor and spotlight (desktop with a mouse only) ---------- */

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

  // Grow on links and buttons, turn into a football on the penalty corners
  document.addEventListener('mouseover', (event) => {
    const target = event.target.closest('a, button');
    cursor.classList.toggle('is-ball', !!(target && target.classList.contains('shot')));
    cursor.classList.toggle('is-link', !!target && !target.classList.contains('shot'));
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

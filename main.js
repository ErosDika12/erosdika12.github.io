/* =========================================================
   Eros Dika · Matchday
   1. Settings
   2. Language (EN / SQ)
   3. Match timer
   4. Scroll: progress bar, nav, back to top
   5. Toast, copy email, share
   6. Lineup: notes, player cards, substitutions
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
   18. Kick the ball (hero)
   19. Dressing room (the locker)
   20. Road to the final
   21. Rewards: confetti, streaks, easter eggs
   22. Section numbers drawn as outlines
   23. Hero intro (once per session)
   24. LED ad boards
   25. Scoreboard titles + button ripples
   26. Command menu (Ctrl K)
   27. The time in Prishtina
   28. GitHub card
   29. Hire bar (phones)
   30. Works offline (service worker)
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
  document.querySelectorAll('meta[name="description"], meta[property="og:description"]').forEach((meta) => {
    meta.setAttribute('content', t('meta.description'));
  });

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const text = t(el.dataset.i18n);
    if (el.textContent !== text) el.textContent = text;   // only touch the page when the text really changes
    if (el.classList.contains('roll')) el.dataset.text = el.textContent;  // the rollover copy
  });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
    el.setAttribute('aria-label', t(el.dataset.i18nAria));
  });
  //   data-i18n-placeholder="key" -> the grey hint inside a text box
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  });
  document.querySelectorAll('[data-i18n-note]').forEach((el) => {
    el.dataset.note = t(el.dataset.i18nNote);
  });
  //   data-i18n-list="key"   -> a <ul> filled with one <li> per part (split at |)
  document.querySelectorAll('[data-i18n-list]').forEach((list) => {
    list.replaceChildren(...t(list.dataset.i18nList).split('|').map((text) => {
      const li = document.createElement('li');
      li.textContent = text;
      return li;
    }));
  });

  // Mark the active language on the switch
  document.querySelectorAll('.lang__opt').forEach((opt) => {
    opt.classList.toggle('is-active', opt.dataset.lang === lang);
  });

  // Things that are drawn by code also need refreshing
  updateMatchTime();
  showResult(resultKey);
  splitWordmark();
  refreshCodeTexts();
}

// Texts that code puts on the page (they change size, so some things are measured again)
function refreshCodeTexts() {
  if (outItem) lockerCaption.textContent = t(outItem.dataset.lineKey);
  if (fullTimeShown) footerLed.textContent = t('led.fulltime');
  measureLedStrips();
  updateLocalTime();
  renderGitHub();
  refreshCheckTexts();
  updatePreview();
  markClampedTitles();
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
  if (performance.now() < ledLockedUntil) return;   // the board is showing GOAL! (section 18)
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
  updateHireBar();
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


/* ---------- 6. Lineup: notes, player cards, substitutions ---------- */
// Hover or focus a player: its note shows next to the pitch and the rest dim a little.
// Click or tap: a mini player card pops up. Drag a bench player onto a starter (or use
// the keyboard: Enter on a bench player, arrows, Enter) to make a substitution.
// The player buttons move between the <li> positions; the positions never move.

const lineup = document.querySelector('.lineup');
const lineupNote = document.getElementById('lineup-note');
const miniCard = document.getElementById('mini-card');
const subboard = document.querySelector('.subboard');
const coach = document.querySelector('.coach');
const starters = () => [...lineup.querySelectorAll('.players .player')];
const isStarter = (player) => !!player.closest('.players');
// The lineup as it was when the page loaded, so "Reset lineup" can put it back
const startingLineup = [...lineup.querySelectorAll('.players li, .bench__list li')]
  .map((slot) => [slot, slot.querySelector('.player')]);

let miniFor = null;     // the player (or coach) whose mini card is open
let picked = null;      // the bench player chosen with the keyboard, waiting for a starter
let subTimer = null;

function showPlayerNote(player) {
  if (picked) return;   // the substitution instructions stay visible
  lineup.querySelectorAll('.player, .coach').forEach((p) => p.classList.toggle('is-active', p === player));
  lineup.classList.add('has-active');
  lineupNote.textContent = player.dataset.note;
}

function clearActivePlayer() {
  if (miniFor || picked) return;   // keep the focus while a card is open or a sub is being picked
  lineup.querySelectorAll('.is-active').forEach((p) => p.classList.remove('is-active'));
  lineup.classList.remove('has-active');
}

// Mouse hover (touch has no hover: there a tap opens the card instead)
lineup.addEventListener('pointerover', (event) => {
  const player = event.target.closest('.player, .coach');
  if (player && event.pointerType === 'mouse') showPlayerNote(player);
});
lineup.addEventListener('pointerout', (event) => {
  const player = event.target.closest('.player, .coach');
  if (player && event.pointerType === 'mouse' && !player.contains(event.relatedTarget)) clearActivePlayer();
});
lineup.addEventListener('focusin', (event) => {
  const player = event.target.closest('.player, .coach');
  if (player) showPlayerNote(player);
});
lineup.addEventListener('focusout', (event) => {
  if (!event.relatedTarget || !event.relatedTarget.closest('.player, .coach')) clearActivePlayer();
});

// a) Mini player card: number, name, position and note, next to the player
function openMiniCard(player) {
  const isCoach = player === coach;
  const slot = player.closest('li');
  const position = isCoach ? 'COACH' : slot.dataset.pos;
  const captain = player.querySelector('.player__armband') ? ` · ${t('player.captain')}` : '';
  miniCard.querySelector('.mini-card__num').textContent = isCoach ? '' : player.dataset.num;
  miniCard.querySelector('.mini-card__name').textContent = isCoach ? 'Eros Dika' : player.querySelector('.player__name').textContent;
  miniCard.querySelector('.mini-card__pos').textContent = t('pos.' + position) + captain;
  miniCard.querySelector('.mini-card__note').textContent = player.dataset.note;
  miniCard.hidden = false;
  miniFor = player;
  showPlayerNote(player);
  playSound('click');

  // Place it beside the player: to the right if it fits, otherwise to the left,
  // and never outside the lineup area
  const area = lineup.getBoundingClientRect();
  const box = player.getBoundingClientRect();
  const width = miniCard.offsetWidth;
  const height = miniCard.offsetHeight;
  const narrow = area.width < 560;
  let left = narrow ? box.left + box.width / 2 - width / 2 : box.right + 8;
  if (!narrow && left + width > area.right) left = box.left - width - 8;
  left = Math.min(Math.max(left, area.left), area.right - width);
  let top = narrow ? box.bottom + 6 : box.top;
  top = Math.min(top, area.bottom - height);
  miniCard.style.transform = `translate(${left - area.left}px, ${top - area.top}px)`;

  // Pops in (250ms): starts a little smaller and see-through
  if (!reduceMotion) {
    miniCard.animate([{ opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1 }],
      { duration: 250, easing: 'cubic-bezier(.22, 1, .36, 1)' });
  }
}

function closeMiniCard() {
  if (!miniFor) return;
  miniCard.hidden = true;
  miniFor = null;
  clearActivePlayer();
}

// Outside click or Esc closes the card
document.addEventListener('pointerdown', (event) => {
  if (miniFor && !event.target.closest('.mini-card, .player, .coach')) closeMiniCard();
});
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (picked) { cancelPick(); return; }
  if (miniFor) {
    const player = miniFor;
    closeMiniCard();
    player.focus();   // back to where the keyboard user was
  }
});
coach.addEventListener('click', () => (miniFor === coach ? closeMiniCard() : openMiniCard(coach)));

// b) Substitution: swap a bench player and a starter, with a 400ms run (FLIP:
//    remember where they were, move them in the page, then animate from old to new spot)
// fromRect = where the bench player was let go (after a drag), if it wasn't in its own spot
function substitute(playerIn, playerOut, fromRect) {
  const slotIn = playerIn.closest('li');
  const slotOut = playerOut.closest('li');
  const before = [fromRect || playerIn.getBoundingClientRect(), playerOut.getBoundingClientRect()];
  slotOut.append(playerIn);
  slotIn.append(playerOut);
  [playerIn, playerOut].forEach((player, i) => {
    const after = player.getBoundingClientRect();
    if (reduceMotion) return;
    player.animate([
      { transform: `translate(${before[i].left - after.left}px, ${before[i].top - after.top}px)` },
      { transform: 'none' }
    ], { duration: 400, easing: 'cubic-bezier(.22, 1, .36, 1)' });
  });

  // The 4th official's board: OUT in red, IN in the highlight colour, for 1.5s
  document.getElementById('sub-out').textContent = playerOut.dataset.num;
  document.getElementById('sub-in').textContent = playerIn.dataset.num;
  const area = lineup.getBoundingClientRect();
  const spot = slotOut.getBoundingClientRect();
  // Above the swap, but always on screen and below the nav (about 80px tall)
  const onScreen = Math.min(Math.max(spot.top - 110, 80), window.innerHeight - 120);
  subboard.style.top = `${onScreen - area.top}px`;
  subboard.classList.add('is-on');
  clearTimeout(subTimer);
  subTimer = setTimeout(() => subboard.classList.remove('is-on'), 1500);
  playSound('whistle');

  closeMiniCard();
  lineup.querySelectorAll('.is-target, .is-picked').forEach((p) => p.classList.remove('is-target', 'is-picked'));
  lineup.classList.remove('is-subbing');
  lineupNote.textContent = t('lineup.subDone').replace('{in}', playerIn.dataset.num).replace('{out}', playerOut.dataset.num);
}

// Drag a bench player (mouse or touch). A short press without moving is a normal tap.
let subDrag = null;

function playerUnder(event) {
  const el = document.elementFromPoint(event.clientX, event.clientY);
  const player = el && el.closest('.players .player');
  return player || null;
}

lineup.addEventListener('pointerdown', (event) => {
  const player = event.target.closest('.bench .player');
  if (!player || event.button > 0) return;
  subDrag = { player, x: event.clientX, y: event.clientY, lastX: event.clientX, lastY: event.clientY, moving: false, target: null, ghost: null };
  player.setPointerCapture(event.pointerId);
});

lineup.addEventListener('pointermove', (event) => {
  if (!subDrag) return;
  subDrag.lastX = event.clientX;
  subDrag.lastY = event.clientY;
  const dx = event.clientX - subDrag.x;
  const dy = event.clientY - subDrag.y;
  if (!subDrag.moving) {
    if (Math.hypot(dx, dy) < 6) return;   // not a drag yet
    subDrag.moving = true;
    // A floating copy follows the finger (the bench row clips anything that leaves it);
    // the real player waits, faded, on the bench
    const box = subDrag.player.getBoundingClientRect();
    const ghost = subDrag.player.cloneNode(true);
    ghost.classList.add('player-ghost', 'is-picked');
    ghost.removeAttribute('data-i18n-note');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.style.left = `${box.left}px`;
    ghost.style.top = `${box.top}px`;
    document.body.append(ghost);
    subDrag.ghost = ghost;
    subDrag.player.classList.add('is-waiting');
    lineup.classList.add('is-subbing');
    closeMiniCard();
    requestAnimationFrame(autoScroll);
  }
  followFinger();
}, { passive: true });

// Moves the dragged player under the finger (also when the page has scrolled) and
// marks the starter underneath it
function followFinger() {
  const dx = subDrag.lastX - subDrag.x;
  const dy = subDrag.lastY - subDrag.y;
  subDrag.ghost.style.transform = `translate(${dx}px, ${dy}px)`;
  const target = playerUnder({ clientX: subDrag.lastX, clientY: subDrag.lastY });
  if (target !== subDrag.target) {
    if (subDrag.target) subDrag.target.classList.remove('is-target');
    if (target) target.classList.add('is-target');
    subDrag.target = target;
  }
}

// On a phone the bench and the pitch don't fit on one screen: near the top or bottom
// edge the page scrolls by itself, faster the closer the finger is to the edge
function autoScroll() {
  if (!subDrag || !subDrag.moving) return;
  const EDGE = 90;
  const y = subDrag.lastY;
  let speed = 0;
  if (y < EDGE) speed = -(EDGE - y) / 6;
  else if (y > window.innerHeight - EDGE) speed = (y - (window.innerHeight - EDGE)) / 6;
  if (speed) {
    window.scrollBy({ top: speed, behavior: 'instant' });   // not the page's smooth scrolling: it would lag behind
    followFinger();
  }
  requestAnimationFrame(autoScroll);
}

function endSubDrag(cancelled) {
  if (!subDrag) return;
  const { player, moving, target, ghost } = subDrag;
  subDrag = null;
  if (!moving) return;   // it was a tap: the click handler opens the card
  const dropped = ghost.getBoundingClientRect();
  ghost.remove();
  player.classList.remove('is-waiting');
  player.dataset.dragged = 'true';   // swallow the click that follows the drag
  if (target && !cancelled) {
    substitute(player, target, dropped);
    return;
  }
  // Dropped somewhere else: it runs back to the bench
  player.classList.remove('is-picked');
  lineup.classList.remove('is-subbing');
  if (target) target.classList.remove('is-target');
  const home = player.getBoundingClientRect();
  if (!reduceMotion) {
    player.animate([{ transform: `translate(${dropped.left - home.left}px, ${dropped.top - home.top}px)` }, { transform: 'none' }],
      { duration: 300, easing: 'cubic-bezier(.22, 1, .36, 1)' });
  }
}
lineup.addEventListener('pointerup', () => endSubDrag(false));
lineup.addEventListener('pointercancel', () => endSubDrag(true));

// Keyboard substitution: Enter on a bench player, arrows to choose a starter, Enter
function startPick(player) {
  closeMiniCard();
  picked = player;
  player.classList.add('is-picked');
  lineup.classList.add('is-subbing');
  lineupNote.textContent = t('lineup.pick');
  moveTarget(0);
}

function moveTarget(index) {
  const list = starters();
  list.forEach((p) => p.classList.remove('is-target'));
  const next = list[(index + list.length) % list.length];
  next.classList.add('is-target');
  next.focus();
}

function cancelPick() {
  const player = picked;
  picked = null;
  lineup.querySelectorAll('.is-target, .is-picked').forEach((p) => p.classList.remove('is-target', 'is-picked'));
  lineup.classList.remove('is-subbing');
  lineupNote.textContent = t('lineup.hint');
  player.focus();
}

lineup.addEventListener('keydown', (event) => {
  if (!picked || !event.key.startsWith('Arrow')) return;
  event.preventDefault();
  const list = starters();
  const current = list.findIndex((p) => p.classList.contains('is-target'));
  const step = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1;
  moveTarget(current + step);
});

// One click handler for every player: tap = card, keyboard Enter on the bench = pick,
// Enter on a starter while picking = substitution
lineup.addEventListener('click', (event) => {
  const player = event.target.closest('.player');
  if (!player) return;
  if (player.dataset.dragged) { delete player.dataset.dragged; return; }
  const byKeyboard = event.detail === 0;
  if (picked) {
    if (isStarter(player)) {
      const playerIn = picked;
      picked = null;
      substitute(playerIn, player);
      playerIn.focus();
    } else {
      cancelPick();
    }
    return;
  }
  if (byKeyboard && !isStarter(player)) {
    startPick(player);
    return;
  }
  if (miniFor === player) closeMiniCard();
  else openMiniCard(player);
});

// Reset: everyone back to where they started (the substitutions are not saved anywhere)
document.getElementById('reset-lineup').addEventListener('click', () => {
  if (picked) cancelPick();
  closeMiniCard();
  const before = new Map(startingLineup.map(([, player]) => [player, player.getBoundingClientRect()]));
  startingLineup.forEach(([slot, player]) => slot.append(player));
  if (!reduceMotion) {
    before.forEach((rect, player) => {
      const after = player.getBoundingClientRect();
      const dx = rect.left - after.left;
      const dy = rect.top - after.top;
      if (Math.abs(dx) + Math.abs(dy) < 1) return;
      player.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
        { duration: 400, easing: 'cubic-bezier(.22, 1, .36, 1)' });
    });
  }
  lineupNote.textContent = t('lineup.hint');
  playSound('click');
});

// Bench arrows (phones): scroll the bench row by two players
const benchList = document.querySelector('.bench__list');
document.querySelectorAll('.bench__arrow').forEach((arrow) => {
  arrow.addEventListener('click', () => {
    benchList.scrollBy({ left: Number(arrow.dataset.dir) * 240, behavior: reduceMotion ? 'auto' : 'smooth' });
  });
});


/* ---------- 8. Theme: day / night ---------- */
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
// G GitHub · L LinkedIn · E copy email · D download CV · P penalty game · S sound · T theme · ? this list · / command menu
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
  l: () => { window.location.href = 'https://www.linkedin.com/in/eros-dika/'; },
  e: () => copyEmail(),
  d: () => document.querySelector('a[download="Eros-Dika-CV.pdf"]').click(),   // same as the Download CV button
  p: () => {
    document.getElementById('extra').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
    document.querySelector('.shot').focus({ preventScroll: true });
  },
  s: () => toggleSound(),
  t: () => toggleTheme(navThemeBtn),   // the circle grows from the nav switch
  '?': () => { if (!dialog.open) dialog.showModal(); },
  '/': () => openCommandMenu()
};

document.addEventListener('keydown', (event) => {
  if (dialog.open || lightbox.open || cmdk.open) return;
  if (event.ctrlKey || event.altKey || event.metaKey) return;     // leave browser shortcuts alone
  const target = event.target;
  if (target.closest('input, textarea, select, [contenteditable="true"]')) return;  // typing
  if (trackEasterEggs(event)) return;   // part of a secret word (section 21), not a shortcut
  if (!shortcutsOn) return;
  const key = event.key.toLowerCase();
  const action = SHORTCUTS[key];
  if (!action) return;
  event.preventDefault();
  if (key === 'l') {
    // Wait a moment: if an "a" follows, it's "lautaro", not LinkedIn
    clearTimeout(pendingL);
    pendingL = setTimeout(() => { pendingL = 0; action(); }, 350);
    return;
  }
  action();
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
  resultEl.classList.toggle('is-goal', key === 'game.goal' || key === 'game.hattrick');
  resultEl.classList.toggle('is-saved', key === 'game.saved' || key === 'game.wall');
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
    countStreak(isGoal);   // hat-trick / the wall / best streak (section 21)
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
  streak.goals = 0;
  streak.saves = 0;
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
  // Kick: a short, soft knock (a low tone that drops fast)
  kick(ctx) {
    const osc = tone(ctx, 'triangle', 220, 0.09, volume(ctx, 0.1, 0.09, 0.002));
    osc.frequency.exponentialRampToValueAtTime(70, ctx.currentTime + 0.09);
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
  ctx.fillStyle = cssColor('--dither-off');   // dots that are off
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = cssColor('--dither-on');    // dots that are lit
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

  // Brand names are the same in both languages; "School website" is translated
  lbName.textContent = button.dataset.nameKey ? t(button.dataset.nameKey) : button.dataset.name;
  // A project with no data-url (site not finished yet) shows no "Visit site" link in the pop-up
  lbLink.hidden = !button.dataset.url;
  if (button.dataset.url) {
    lbLink.href = button.dataset.url;
    lbLink.setAttribute('aria-label', t(button.dataset.visitAria));
  }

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
  const stops = [lbLink, lbClose].filter((el) => !el.hidden);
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
//    One listener for the whole pitch, so it keeps working after substitutions.
let lineupWalkout = null;   // the tunnel walkout timeline (section 15), once it exists

function setUpRubberBand() {
  const pitch = document.querySelector('.players');
  let band = null;   // { player, x, y } while pulling
  pitch.addEventListener('pointerdown', (event) => {
    const player = event.target.closest('.player');
    if (!player || event.pointerType !== 'mouse') return;
    band = { player, x: event.clientX, y: event.clientY };
    player.setPointerCapture(event.pointerId);
    // Still walking out of the tunnel? Finish that first. (Stopping it halfway used to leave
    // the player half see-through for good: that's why the captain could look greyed out.)
    if (lineupWalkout && lineupWalkout.isActive()) lineupWalkout.progress(1);
    gsap.killTweensOf(player);
  });
  pitch.addEventListener('pointermove', (event) => {
    if (!band) return;
    const dx = event.clientX - band.x;
    const dy = event.clientY - band.y;
    const distance = Math.hypot(dx, dy) || 1;
    // tanh() grows fast at first, then flattens out near 1: it feels heavier the further you pull
    const pull = 40 * Math.tanh(distance / 60);
    gsap.set(band.player, { x: (dx / distance) * pull, y: (dy / distance) * pull });
  });
  const letGo = () => {
    if (!band) return;
    gsap.to(band.player, { x: 0, y: 0, duration: 0.6, ease: 'elastic.out(1.1, 0.4)', clearProps: 'transform' });
    band = null;
  };
  pitch.addEventListener('pointerup', letGo);
  pitch.addEventListener('pointercancel', letGo);
}

// b) The FULL TIME wordmark is split into letters, so they can drop in one by one at the
//    final whistle (section 15). Split again when the language changes.
const wordmark = document.querySelector('.wordmark');
const footerLed = document.querySelector('.footer__led');
// With reduced motion there is no whistle animation, so the LED says FULL TIME from the start
let fullTimeShown = reduceMotion;
if (fullTimeShown) footerLed.textContent = t('led.fulltime');

function splitWordmark() {
  if (reduceMotion || wordmark.querySelector('.wm-letter')) return;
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
}


/* ---------- 18. Kick the ball (hero) ---------- */
// The ball on the hero pitch can be kicked: click or tap it (it flies away from where you
// hit it), drag and let go (the speed of your drag is the speed of the kick), or focus it
// and use the arrow keys. It slows down over about 1.5s and bounces off the lines.
// Into a goal = GOAL! on the LED timer. After 4s at rest it goes back to the centre spot.
// The animation loop only runs while the ball moves.

const pitchSvg = document.querySelector('.pitch');
const pitchStage = document.querySelector('.pitch-stage');
const pitchBall = document.getElementById('pitch-ball');
const kickBtn = document.getElementById('kick-ball');
const kickHint = document.querySelector('.kick-hint');
const KICK_KEY = 'matchday-kicked';

// All in the pitch's own units (the SVG viewBox): the field is 1050 x 680, the ball's radius 17
const SPOT = { x: 525, y: 340 };
const R = 17;
const GOAL_TOP = 303.4;
const GOAL_BOTTOM = 376.6;
const FRICTION = 3.6;     // how fast it slows down: from a firm kick to standstill in about 1.5s
const MAX_SPEED = 2600;   // units per second

const kick = { x: SPOT.x, y: SPOT.y, vx: 0, vy: 0, turn: 0, inGoal: false, frame: 0, last: 0, restTimer: 0 };
let pitchScale = 1;       // screen pixels per pitch unit

// Draws the ball where it is, and keeps the invisible button on top of it
function placeBall() {
  pitchBall.setAttribute('transform',
    `translate(${kick.x - SPOT.x} ${kick.y - SPOT.y}) rotate(${kick.turn} ${SPOT.x} ${SPOT.y})`);
  // The viewBox starts at -30, -10
  kickBtn.style.transform = `translate(${(kick.x + 30) * pitchScale}px, ${(kick.y + 10) * pitchScale}px)`;
}
new ResizeObserver(() => {
  pitchScale = pitchSvg.clientWidth / 1110;
  placeBall();
}).observe(pitchSvg);

// One small step of the physics (dt in seconds). Returns true while the ball still moves.
function kickStep(dt) {
  kick.x += kick.vx * dt;
  kick.y += kick.vy * dt;
  kick.turn += (kick.vx * dt) / R * (180 / Math.PI);   // rolling: it turns as far as it travels

  // Over the goal line, between the posts = GOAL. The net stops it.
  const betweenPosts = kick.y > GOAL_TOP && kick.y < GOAL_BOTTOM;
  if (!kick.inGoal && betweenPosts && (kick.x < 0 || kick.x > 1050)) {
    kick.inGoal = true;
    kick.x = kick.x < 0 ? -3 : 1053;
    kick.vx = 0;
    kick.vy = 0;
    scoreGoal(kick.x < 0 ? 'left' : 'right');
    return false;
  }
  // Bounce off the outer lines (losing a bit of speed)
  // (between the posts there is no line to bounce off: the ball rolls on into the goal)
  if (kick.x < R && !betweenPosts) { kick.x = R + (R - kick.x); kick.vx = Math.abs(kick.vx) * 0.7; }
  if (kick.x > 1050 - R && !betweenPosts) { kick.x = 1050 - R - (kick.x - (1050 - R)); kick.vx = -Math.abs(kick.vx) * 0.7; }
  if (kick.y < R) { kick.y = R + (R - kick.y); kick.vy = Math.abs(kick.vy) * 0.7; }
  if (kick.y > 680 - R) { kick.y = 680 - R - (kick.y - (680 - R)); kick.vy = -Math.abs(kick.vy) * 0.7; }

  // Friction: the speed shrinks by the same share every moment, so it glides to a stop
  const slow = Math.exp(-FRICTION * dt);
  kick.vx *= slow;
  kick.vy *= slow;
  if (Math.hypot(kick.vx, kick.vy) < 8) { kick.vx = 0; kick.vy = 0; return false; }
  return true;
}

function kickLoop(now) {
  const dt = Math.min((now - kick.last) / 1000, 0.05);   // after a hiccup, don't jump far
  kick.last = now;
  const moving = kickStep(dt);
  placeBall();
  if (moving) kick.frame = requestAnimationFrame(kickLoop);
  else ballStopped();
}

// Gives the ball a push (units per second) and starts the loop if it isn't running
function kickBall(vx, vy) {
  if (kick.inGoal) return;
  clearTimeout(kick.restTimer);
  const speed = Math.hypot(kick.vx + vx, kick.vy + vy);
  const limit = speed > MAX_SPEED ? MAX_SPEED / speed : 1;
  kick.vx = (kick.vx + vx) * limit;
  kick.vy = (kick.vy + vy) * limit;
  playSound('kick');
  hideKickHint();

  if (reduceMotion) {
    // No animation: work out where it would stop and put it straight there
    let steps = 0;
    while (kickStep(1 / 60) && steps < 600) steps += 1;
    placeBall();
    ballStopped();
    return;
  }
  if (!kick.frame) {
    kick.last = performance.now();
    kick.frame = requestAnimationFrame(kickLoop);
  }
}

// At rest: after 4s it goes back to the centre spot (gliding 0.6s, or jumping with reduced motion)
function ballStopped() {
  kick.frame = 0;
  clearTimeout(kick.restTimer);
  kick.restTimer = setTimeout(() => {
    const from = { x: kick.x, y: kick.y, turn: kick.turn };
    const done = () => {
      Object.assign(kick, { x: SPOT.x, y: SPOT.y, turn: 0, inGoal: false });
      placeBall();
    };
    if (reduceMotion) { done(); return; }
    const start = performance.now();
    const glide = (now) => {
      const p = Math.min((now - start) / 600, 1);
      const ease = 1 - Math.pow(1 - p, 3);   // fast at first, gentle at the end
      kick.x = from.x + (SPOT.x - from.x) * ease;
      kick.y = from.y + (SPOT.y - from.y) * ease;
      kick.turn = from.turn * (1 - ease);
      placeBall();
      if (kick.frame) return;               // kicked again on the way back
      if (p < 1) requestAnimationFrame(glide);
      else done();
    };
    requestAnimationFrame(glide);
  }, 4000);
}

// GOAL! The net ripples, the LED timer flashes and (with sound on) the crowd cheers
function scoreGoal(side) {
  document.querySelectorAll(`.goal-net--${side}`).forEach((net) => {
    net.classList.remove('is-hit');
    void net.getBBox();   // restart the animation
    net.classList.add('is-hit');
    setTimeout(() => net.classList.remove('is-hit'), 1200);
  });
  flashLed('led.goal', 1200);
  playSound('cheer');
}

// The LED timer shows a word for a while, then goes back to counting
let ledLockedUntil = 0;
function flashLed(key, ms) {
  ledLockedUntil = performance.now() + ms;
  matchTimeEl.textContent = t(key);
  matchTimeEl.classList.remove('is-goal');
  void matchTimeEl.offsetWidth;
  matchTimeEl.classList.add('is-goal');
  setTimeout(() => {
    matchTimeEl.classList.remove('is-goal');
    updateMatchTime();
  }, ms);
}

// First-visit hint, remembered on this device
function hideKickHint() {
  if (kickHint.classList.contains('is-gone')) return;
  kickHint.classList.add('is-gone');
  localStorage.setItem(KICK_KEY, '1');
}
if (localStorage.getItem(KICK_KEY)) kickHint.classList.add('is-gone');

// Mouse and touch: remember the last moments of the drag to know how fast it was
let kickDrag = null;
kickBtn.addEventListener('pointerdown', (event) => {
  if (event.button > 0) return;
  kickBtn.setPointerCapture(event.pointerId);
  kickDrag = { points: [{ x: event.clientX, y: event.clientY, time: event.timeStamp }], startX: event.clientX, startY: event.clientY };
});
kickBtn.addEventListener('pointermove', (event) => {
  if (!kickDrag) return;
  kickDrag.points.push({ x: event.clientX, y: event.clientY, time: event.timeStamp });
  if (kickDrag.points.length > 8) kickDrag.points.shift();
});
kickBtn.addEventListener('pointerup', (event) => {
  if (!kickDrag) return;
  const drag = kickDrag;
  kickDrag = null;
  const moved = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY);
  if (moved < 6) {
    // A click or tap: the ball flies away from the side you hit it on
    const box = kickBtn.getBoundingClientRect();
    let dx = box.left + box.width / 2 - event.clientX;
    let dy = box.top + box.height / 2 - event.clientY;
    if (Math.hypot(dx, dy) < 3) { const a = Math.random() * Math.PI * 2; dx = Math.cos(a); dy = Math.sin(a); }
    const len = Math.hypot(dx, dy);
    kickBall((dx / len) * 1300, (dy / len) * 1300);
    return;
  }
  // A drag: speed = distance of the last ~100ms of the drag / its time
  const last = drag.points[drag.points.length - 1];
  const first = drag.points.find((p) => last.time - p.time < 100) || drag.points[0];
  const ms = Math.max(last.time - first.time, 16);
  const toUnits = 1000 / pitchScale / ms;   // pixels per ms -> pitch units per second
  kickBall((last.x - first.x) * toUnits * 1.2, (last.y - first.y) * toUnits * 1.2);
});
kickBtn.addEventListener('pointercancel', () => { kickDrag = null; });

// Keyboard: Enter or Space kicks it somewhere, the arrow keys kick it that way
kickBtn.addEventListener('click', (event) => {
  if (event.detail !== 0) return;   // mouse and touch are handled above
  const a = Math.random() * Math.PI * 2;
  kickBall(Math.cos(a) * 1300, Math.sin(a) * 1300);
});
const ARROW_KICKS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
kickBtn.addEventListener('keydown', (event) => {
  const dir = ARROW_KICKS[event.key];
  if (!dir) return;
  event.preventDefault();   // don't scroll the page
  kickBall(dir[0] * 1000, dir[1] * 1000);
});


/* ---------- 19. About me: the locker ---------- */
// The doors open when the locker scrolls into view (CSS turns them in 1s).
// Click or Enter on a thing inside: it flies to the middle with its caption.
// Click it again, press Esc or click somewhere else: it goes back.

const locker = document.querySelector('.locker');
const lockerCaption = document.getElementById('locker-caption');
let outItem = null;   // the thing that's out of the locker right now

function openLocker() {
  locker.classList.remove('is-closed');
}
if (!reduceMotion) locker.classList.add('is-closed');   // shut until you get here
new IntersectionObserver(([entry]) => {
  locker.classList.toggle('is-visible', entry.isIntersecting);   // idle movement only on screen
  if (entry.intersectionRatio >= 0.35) openLocker();
}, { threshold: [0, 0.35] }).observe(locker);
locker.addEventListener('focusin', openLocker);   // a keyboard user tabbing in opens it too

function takeOut(item) {
  if (outItem) putBack(false);
  outItem = item;
  // The item sits at --x/--y (% of the locker); the middle is at 50% / 40%
  const body = locker.querySelector('.locker__body');
  const dx = (0.5 - parseFloat(item.style.getPropertyValue('--x')) / 100) * body.offsetWidth;
  const dy = (0.4 - parseFloat(item.style.getPropertyValue('--y')) / 100) * body.offsetHeight;
  item.style.transform = `translate(-50%, -50%) translate(${dx}px, ${dy}px) scale(1.6)`;
  item.classList.add('is-out');
  item.setAttribute('aria-expanded', 'true');
  locker.classList.add('has-out');
  lockerCaption.textContent = t(item.dataset.lineKey);
  lockerCaption.hidden = false;
  if (!reduceMotion) {
    lockerCaption.animate([{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }],
      { duration: 250, delay: 350, easing: 'ease-out', fill: 'backwards' });
  }
  playSound('click');
}

function putBack(focus) {
  const item = outItem;
  if (!item) return;
  outItem = null;
  item.style.transform = '';
  item.classList.remove('is-out');
  item.setAttribute('aria-expanded', 'false');
  locker.classList.remove('has-out');
  lockerCaption.hidden = true;
  if (focus) item.focus();
}

locker.querySelectorAll('.locker__item').forEach((item) => {
  item.addEventListener('click', () => (outItem === item ? putBack(false) : takeOut(item)));
});
document.addEventListener('pointerdown', (event) => {
  if (outItem && !event.target.closest('.locker__item, .locker__caption')) putBack(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && outItem) putBack(true);
});


/* ---------- 20. Certificates: the road to the final ---------- */
// The path between the match cards is worked out from where the cards really are
// (so it fits any screen), then drawn as one SVG line. As you scroll, the line draws
// itself and a ball rolls along it; each card it reaches flips over and gets its badge.

const road = document.querySelector('.road');
const roadPath = road.querySelector('.road__path');
const roadBall = road.querySelector('.road__ball');
const matches = [...road.querySelectorAll('.match')];
const roadState = { progress: 1, points: [], lengths: [], total: 0, stops: [], ready: false, sparked: false };

// Points of the path, in pixels inside .road
function buildRoad() {
  const box = road.getBoundingClientRect();
  const oneColumn = getComputedStyle(road.querySelector('.road__list')).gridTemplateColumns.split(' ').length === 1;
  // Each card's anchor: its middle, or near the top on tall (open) cards
  const anchors = matches.map((match) => {
    const r = match.getBoundingClientRect();
    // The empty "next match" is reached at its edge, so the ball stops beside its text, not on it
    const x = match.classList.contains('match--next') ? r.right - box.left : r.left - box.left + r.width / 2;
    return { x, y: r.top - box.top + Math.min(r.height / 2, 96) };
  });
  const points = [];
  const stopIndex = [];
  if (oneColumn) {
    // Phones: straight down the left side, stopping next to each card
    points.push({ x: 16, y: Math.max(anchors[0].y - 60, 0) });
    anchors.forEach((a) => { stopIndex.push(points.length); points.push({ x: 16, y: a.y }); });
  } else {
    // Desktop: in from the left, then from card to card (only straight lines, like a cup bracket)
    points.push({ x: 0, y: anchors[0].y });
    anchors.forEach((a) => {
      const last = points[points.length - 1];
      if (last.x !== a.x && Math.abs(last.y - a.y) > 1) points.push({ x: last.x, y: a.y });   // turn the corner
      stopIndex.push(points.length);
      points.push(a);
    });
  }
  // Length of each part, added up, so we know how far along the path each card is
  const lengths = [0];
  for (let i = 1; i < points.length; i += 1) {
    lengths.push(lengths[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  }
  roadState.points = points;
  roadState.lengths = lengths;
  roadState.total = lengths[lengths.length - 1];
  roadState.stops = stopIndex.map((i) => lengths[i] / roadState.total);
  roadPath.setAttribute('d', 'M' + points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L'));
  roadPath.style.strokeDasharray = roadState.total;
  renderRoad();
}

// Draws the line up to `progress` (0 to 1), puts the ball there and flips the cards it passed
function renderRoad() {
  const { points, lengths, total, progress } = roadState;
  if (!total) return;
  roadPath.style.strokeDashoffset = roadState.ready ? total * (1 - progress) : 0;
  if (!roadState.ready) return;
  const distance = total * progress;
  let i = 1;
  while (i < lengths.length - 1 && lengths[i] < distance) i += 1;
  const part = (distance - lengths[i - 1]) / ((lengths[i] - lengths[i - 1]) || 1);
  const x = points[i - 1].x + (points[i].x - points[i - 1].x) * part;
  const y = points[i - 1].y + (points[i].y - points[i - 1].y) * part;
  const turn = (distance / (Math.PI * 22)) * 360;   // it rolls: one turn per ball outline travelled
  roadBall.style.transform = `translate(${x}px, ${y}px) rotate(${turn}deg)`;
  roadState.stops.forEach((stop, n) => {
    if (progress >= stop - 0.002 && matches[n] && !matches[n].classList.contains('match--next')) winMatch(matches[n]);
  });
}

// The card flips to its front (0.7s), then the badge stamps in with a whistle
function winMatch(match) {
  if (match.classList.contains('is-won')) return;
  match.classList.add('is-won');
  setTimeout(() => {
    match.classList.add('is-stamped');
    playSound('whistle');
    if (match.classList.contains('match--gold') && !roadState.sparked) {
      roadState.sparked = true;
      goldSparks(match.querySelector('.match__medal'));
    }
  }, reduceMotion || !roadState.ready ? 0 : 700);
}

// A short burst of gold sparks around the medal (once)
function goldSparks(medal) {
  if (reduceMotion || !Element.prototype.animate) return;
  const card = medal.closest('.match');
  const c = card.getBoundingClientRect();
  const m = medal.getBoundingClientRect();
  for (let i = 0; i < 16; i += 1) {
    const spark = document.createElement('span');
    spark.className = 'spark';
    spark.setAttribute('aria-hidden', 'true');
    spark.style.left = `${m.left - c.left + m.width / 2}px`;
    spark.style.top = `${m.top - c.top + m.height / 2}px`;
    spark.style.zIndex = '5';
    card.append(spark);
    const angle = Math.random() * 360;
    spark.animate([
      { transform: `rotate(${angle}deg) translateY(0)`, opacity: 1 },
      { transform: `rotate(${angle}deg) translateY(-${40 + Math.random() * 40}px)`, opacity: 0 }
    ], { duration: 600, easing: 'cubic-bezier(.22, 1, .36, 1)' }).onfinish = () => spark.remove();
  }
}

// Click or Enter: the card opens in place to show the details. One at a time; Esc closes.
function toggleMatch(match, open) {
  const button = match.querySelector('.match__toggle');
  const stats = match.querySelector('.match__stats');
  if (open) {
    road.querySelectorAll('.match.is-open').forEach((other) => { if (other !== match) toggleMatch(other, false); });
  }
  match.classList.toggle('is-open', open);
  button.setAttribute('aria-expanded', String(open));
  stats.hidden = !open;
  if (open && !reduceMotion) {
    stats.animate([{ opacity: 0, clipPath: 'inset(0 0 100% 0)' }, { opacity: 1, clipPath: 'inset(0 0 0 0)' }],
      { duration: 350, easing: 'cubic-bezier(.22, 1, .36, 1)' });
  }
}
matches.forEach((match) => {
  const button = match.querySelector('.match__toggle');
  if (!button) return;   // the empty "next match"
  button.addEventListener('focus', () => winMatch(match));   // keyboard users never see a card's back
  button.addEventListener('click', () => {
    winMatch(match);
    toggleMatch(match, !match.classList.contains('is-open'));
    playSound('click');
  });
});
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  const open = road.querySelector('.match.is-open');
  if (open) {
    toggleMatch(open, false);
    open.querySelector('.match__toggle').focus();
  }
});
new ResizeObserver(buildRoad).observe(road);


/* ---------- 21. Rewards: confetti, streaks, easter eggs ---------- */

// Confetti: small squares fall from the top (1.5s each), then are removed.
// colours = names of CSS colours (e.g. '--hl'), so they follow the theme.
const confettiLayer = document.querySelector('.confetti');
function confetti(colours, count = 40, spread = 200) {
  if (reduceMotion || !Element.prototype.animate) return;
  const values = colours.map(cssColor);
  const height = window.innerHeight;
  for (let i = 0; i < count; i += 1) {
    const piece = document.createElement('i');
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = values[i % values.length];
    confettiLayer.append(piece);
    const drift = (Math.random() - 0.5) * 160;
    const spin = (Math.random() - 0.5) * 720;
    piece.animate([
      { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
      { transform: `translate(${drift}px, ${height + 24}px) rotate(${spin}deg)`, opacity: 0.8 }
    ], { duration: 1500, delay: Math.random() * spread, easing: 'cubic-bezier(.3, .2, .6, 1)', fill: 'backwards' })
      .onfinish = () => piece.remove();
  }
}

// Penalty streaks: 3 goals in a row = HAT-TRICK, 3 saves in a row = THE WALL.
// The best run of goals is saved on this device.
const BEST_KEY = 'matchday-best-streak';
const bestStreakEl = document.getElementById('best-streak');
const streak = { goals: 0, saves: 0, best: Number(localStorage.getItem(BEST_KEY)) || 0 };
bestStreakEl.textContent = streak.best;

function countStreak(isGoal) {
  if (isGoal) {
    streak.goals += 1;
    streak.saves = 0;
    if (streak.goals > streak.best) {
      streak.best = streak.goals;
      bestStreakEl.textContent = streak.best;
      localStorage.setItem(BEST_KEY, String(streak.best));
    }
    if (streak.goals % 3 === 0) {
      showResult('game.hattrick');
      confetti(['--hl', '--accent', '--white']);
    }
  } else {
    streak.saves += 1;
    streak.goals = 0;
    if (streak.saves % 3 === 0) {
      showResult('game.wall');
      keeperJump();
    }
  }
}

// THE WALL: the keeper jumps for joy (CSS translate, so it adds to GSAP's dive)
function keeperJump() {
  if (reduceMotion) return;
  keeper.animate([{ translate: '0 0' }, { translate: '0 -22px' }, { translate: '0 0' }],
    { duration: 500, easing: 'ease-out', delay: 150 });
}

// Easter eggs (not in the ? list). Type "forza inter" or "lautaro" anywhere,
// or click the ED badge 5 times fast. Letters that are part of a secret word
// don't trigger the shortcuts (the t in "inter" won't switch the theme).
const EGGS = {
  'forza inter': () => {
    flashLed('led.forza', 3000);
    confetti(['--inter-blue', '--inter-black'], 70, 1500);   // falls for about 3s
  },
  lautaro: () => {
    const ten = lineup.querySelector('.player[data-num="10"]');
    showPlayerNote(ten);
    if (!reduceMotion) {
      ten.querySelector('.player__shirt').animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }],
        { duration: 600, easing: 'cubic-bezier(.22, 1, .36, 1)' });
    }
  }
};
let typed = '';
let pendingL = 0;   // the L shortcut waits a moment: "l" could be the start of "lautaro"

// Returns true when the key belongs to a secret word (so it is not a shortcut)
function trackEasterEggs(event) {
  const key = event.key.toLowerCase();
  if (key.length !== 1) return false;
  if (pendingL && key === 'a') { clearTimeout(pendingL); pendingL = 0; }
  typed = (typed + key).slice(-12);
  const word = Object.keys(EGGS).find((w) => typed.endsWith(w));
  if (word) {
    typed = '';
    EGGS[word]();
    return true;
  }
  // Part of a word: the end of what was typed is the start of a secret word (2+ letters)
  const inWord = Object.keys(EGGS).some((w) => {
    for (let n = Math.min(w.length - 1, typed.length); n >= 2; n -= 1) {
      if (typed.endsWith(w.slice(0, n))) return true;
    }
    return false;
  });
  if (inWord && key === ' ') event.preventDefault();   // the space in "forza inter" must not scroll
  return inWord;
}

// Five quick clicks on the ED badge: a stadium wave runs along the nav (0.3s)
const badge = document.querySelector('.nav__badge');
let badgeClicks = [];
badge.addEventListener('click', () => {
  const now = performance.now();
  badgeClicks = badgeClicks.filter((time) => now - time < 1500);
  badgeClicks.push(now);
  if (badgeClicks.length < 5) return;
  badgeClicks = [];
  if (reduceMotion) return;
  [badge, ...document.querySelectorAll('.nav__links li, .theme-btn, .lang, .sound')].forEach((el, i) => {
    el.animate([{ transform: 'none' }, { transform: 'translateY(-8px)' }, { transform: 'none' }],
      { duration: 300, delay: i * 40, easing: 'ease-in-out' });
  });
});


/* ---------- 22. Section numbers drawn as outlines ---------- */
// The big 01, 02 ... become SVG text, so their outline can draw itself in (section 15).
function setUpSectionNumbers() {
  const sections = document.querySelectorAll('main > section:not([hidden]):not(#top)');
  sections.forEach((section, i) => {
    const num = section.querySelector('.section__num');
    if (!num) return;
    num.innerHTML = `<svg aria-hidden="true"><text x="0" y=".74em">${String(i + 1).padStart(2, '0')}</text></svg>`;
    num.classList.add('has-svg');
  });
}


/* ---------- 23. Hero intro (once per browser session) ---------- */
// The pitch lines draw in (CSS), the ball rolls in from the left to the centre spot,
// the LED timer boots (all 8s for a moment), then the name slides up (CSS). 1.6s.
// Any click, key or scroll jumps straight to the end.
function playHeroIntro() {
  if (!root.classList.contains('intro')) return;
  try { sessionStorage.setItem('matchday-intro', '1'); } catch (e) { /* private mode: it just plays again */ }
  const timers = [];
  let rolling = 0;
  let finished = false;
  const EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'];

  const finish = () => {
    if (finished) return;
    finished = true;
    timers.forEach(clearTimeout);
    cancelAnimationFrame(rolling);
    EVENTS.forEach((type) => window.removeEventListener(type, finish, true));
    root.classList.add('intro-skip');
    Object.assign(kick, { x: SPOT.x, y: SPOT.y, turn: 0 });
    placeBall();
    ledLockedUntil = 0;
    matchTimeEl.style.opacity = '';
    updateMatchTime();
  };
  EVENTS.forEach((type) => window.addEventListener(type, finish, { capture: true, passive: true }));

  // 0.45s: the ball rolls in from the left edge to the centre spot (0.5s, slowing down)
  timers.push(setTimeout(() => {
    pitchBall.style.opacity = '1';
    const start = performance.now();
    const fromX = -30;
    const roll = (now) => {
      const p = Math.min((now - start) / 500, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      kick.x = fromX + (SPOT.x - fromX) * ease;
      kick.turn = ((kick.x - fromX) / R) * (180 / Math.PI);
      placeBall();
      if (p < 1) rolling = requestAnimationFrame(roll);
    };
    rolling = requestAnimationFrame(roll);
  }, 450));

  // 0.8s: the LED board boots: every segment on (8s), flickering, then the real time at 1.2s
  // The boot text is the real time with every digit turned into 8, so it is exactly as wide:
  // a longer text would wrap on phones and push the whole hero down (layout shift).
  // The flicker only changes opacity, never the text, for the same reason.
  updateMatchTime();
  ledLockedUntil = performance.now() + 1250;
  matchTimeEl.textContent = matchTimeEl.textContent.replace(/\d/g, '8');
  matchTimeEl.style.opacity = '0';
  for (let i = 0; i < 6; i += 1) {
    timers.push(setTimeout(() => { matchTimeEl.style.opacity = i % 2 ? '0' : '1'; }, 800 + i * 65));
  }
  timers.push(setTimeout(() => {
    ledLockedUntil = 0;
    matchTimeEl.style.opacity = '';
    updateMatchTime();
  }, 1200));
  timers.push(setTimeout(finish, 1650));   // the name has slid up: done
}


/* ---------- 24. LED ad boards ---------- */
// The strips between sections scroll all the time. Scroll the page and they speed up,
// lean a little (max 8 degrees) and follow your scroll direction. Hover pauses them.
const ledStrips = [...document.querySelectorAll('.ledstrip')].map((strip, i) => ({
  strip,
  track: strip.querySelector('.ledstrip__track'),
  x: 0,
  width: 0,
  dir: i % 2 ? 1 : -1,    // neighbours run opposite ways
  hover: false,
  visible: false
}));
// The strips are measured the first time one comes into view (not during page load,
// where measuring would force the whole first layout inside our startup script)
let ledStripsSeen = false;

function measureLedStrips() {
  if (!ledStripsSeen) return;
  // Read all the widths first, then add the copies. Reading a size right after changing
  // the page makes the browser lay out the whole page again, so reading inside the loop
  // would do that up to 12 times per strip (slow on phones).
  const widths = ledStrips.map((s) => s.track.firstElementChild.offsetWidth);
  ledStrips.forEach((s, i) => {
    s.width = widths[i];
    // Enough copies to cover the screen plus two, so the loop never shows a gap
    const needed = Math.min(12, Math.ceil(window.innerWidth / s.width) + 2);
    while (s.track.children.length < needed) {
      s.track.append(s.track.firstElementChild.cloneNode(true));
    }
  });
}

function setUpLedStrips() {
  if (reduceMotion || !ledStrips.length) return;
  let last = performance.now();
  let lastY = window.scrollY;
  let scrollDir = 1;
  let skew = 0;
  let running = false;

  const frame = (now) => {
    const dt = Math.min(now - last, 50);
    last = now;
    const velocity = (window.scrollY - lastY) / (dt || 16);   // pixels per ms
    lastY = window.scrollY;
    if (Math.abs(velocity) > 0.02) scrollDir = Math.sign(velocity);
    const speed = 0.05 + Math.min(Math.abs(velocity) * 0.6, 0.9);   // pixels per ms
    skew += (Math.max(-8, Math.min(8, -velocity * 4)) - skew) * 0.1;     // eases back to 0
    ledStrips.forEach((s) => {
      if (!s.visible) return;
      if (!s.hover) {
        s.x += s.dir * scrollDir * speed * dt;
        if (s.x <= -s.width) s.x += s.width;
        if (s.x > 0) s.x -= s.width;
      }
      s.track.style.transform = `translate3d(${s.x.toFixed(1)}px, 0, 0) skewX(${skew.toFixed(2)}deg)`;
    });
    if (ledStrips.some((s) => s.visible)) requestAnimationFrame(frame);
    else running = false;
  };
  const start = () => {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  };
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const s = ledStrips.find((item) => item.strip === entry.target);
      s.visible = entry.isIntersecting;
    });
    if (!ledStripsSeen && ledStrips.some((s) => s.visible)) {
      ledStripsSeen = true;
      measureLedStrips();
    }
    start();
  });
  ledStrips.forEach((s) => {
    observer.observe(s.strip);
    s.strip.addEventListener('mouseenter', () => { s.hover = true; });
    s.strip.addEventListener('mouseleave', () => { s.hover = false; });
  });
  window.addEventListener('resize', measureLedStrips);
}


/* ---------- 25. Scoreboard titles + button ripples ---------- */
// Section titles flip in letter by letter, like a split-flap stadium board:
// each letter rolls through 2 or 3 random letters, then lands. Under 0.9s, once.
const FLAP_UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function flapTitle(el) {
  const text = el.textContent;
  const version = langVersion;
  el.textContent = '';
  const letters = [];
  text.split(/(\s+)/).forEach((part) => {
    if (part === '') return;
    if (/^\s+$/.test(part)) { el.append(part); return; }
    const word = document.createElement('span');
    word.className = 'flap-word';
    [...part].forEach((ch) => {
      const letter = document.createElement('span');
      letter.className = 'flap';
      letter.textContent = ch;
      word.append(letter);
      letters.push([letter, ch]);
    });
    el.append(word);
  });
  const gap = Math.min(35, 480 / letters.length);   // the last letter starts by 0.48s
  letters.forEach(([letter, ch], i) => {
    const flips = 2 + (i % 2);
    for (let k = 0; k <= flips; k += 1) {
      setTimeout(() => {
        if (version !== langVersion) return;
        const random = FLAP_UPPER[Math.floor(Math.random() * 26)];
        letter.textContent = k === flips ? ch : (ch === ch.toLowerCase() ? random.toLowerCase() : random);
        letter.animate([{ transform: 'rotateX(-90deg)' }, { transform: 'none' }], { duration: 70, easing: 'ease-out' });
      }, i * gap + k * 75);
    }
  });
  // Afterwards: plain text again (screen readers read words, not letters)
  setTimeout(() => { if (version === langVersion) el.textContent = text; }, letters.length * gap + 4 * 75 + 50);
}

function setUpFlapTitles() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);
      flapTitle(entry.target);
    });
  }, { rootMargin: '0px 0px -10% 0px' });
  document.querySelectorAll('.section__title .mask').forEach((el) => observer.observe(el));
}

// Click on a button with the fill wipe: a small ripple spreads from where you clicked
document.addEventListener('pointerdown', (event) => {
  const button = event.target.closest('.btn-wipe');
  if (!button || reduceMotion) return;
  const box = button.getBoundingClientRect();
  const ripple = document.createElement('span');
  ripple.className = 'ripple';
  ripple.setAttribute('aria-hidden', 'true');
  ripple.style.left = `${event.clientX - box.left}px`;
  ripple.style.top = `${event.clientY - box.top}px`;
  button.append(ripple);
  const size = (Math.max(box.width, box.height) * 2.2) / 16;
  ripple.animate([{ transform: 'scale(0)', opacity: 0.35 }, { transform: `scale(${size})`, opacity: 0 }],
    { duration: 450, easing: 'ease-out' }).onfinish = () => ripple.remove();
});


/* ---------- 26. Command menu (Ctrl+K, Cmd+K or /) ----------
   A search box with every action of the site. Type to filter, arrow keys to move,
   Enter to run, Esc to close. The text box keeps focus the whole time; the highlighted
   row is announced through aria-activedescendant (the "combobox + listbox" pattern). */

const cmdk = document.getElementById('cmdk');
const cmdkInput = document.getElementById('cmdk-input');
const cmdkList = document.getElementById('cmdk-list');
const cmdkEmpty = cmdk.querySelector('.cmdk__empty');
const cmdkEsc = cmdk.querySelector('.cmdk__esc');
const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
let cmdkRows = [];        // the commands shown right now, in order
let cmdkActive = 0;       // index of the highlighted row
let cmdkReturn = null;    // where focus goes back to when the menu closes

// Ctrl K on Windows and Linux, ⌘K on a Mac
document.querySelectorAll('.cmdk-btn__keys, .cmdk-keys').forEach((el) => {
  el.textContent = isMac ? '⌘K' : 'Ctrl K';
});

// Line icons (24x24, drawn with the same stroke as the nav icons)
const CMD_ICONS = {
  go: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',   // a # sign: "go to a section"
  gauge: '<path d="m12 14 4-4M3.34 19a10 10 0 1 1 17.32 0"/>',
  visit: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  contact: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2.2"/><path d="M5.8 16c.6-1.6 1.8-2.4 3.2-2.4s2.6.8 3.2 2.4M15 10h3M15 13.5h3"/>',
  code: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5"/>',
  person: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/>',
  theme: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z"/>',
  lang: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.4 2.3 3.5 5.2 3.5 8.5s-1.1 6.2-3.5 8.5c-2.4-2.3-3.5-5.2-3.5-8.5s1.1-6.2 3.5-8.5z"/>',
  sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  ball: '<circle cx="12" cy="12" r="8.5"/><path d="M12 8l3.8 2.8-1.5 4.5H9.7l-1.5-4.5z"/>',
  keys: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8"/>'
};

// Scrolls to a section and moves keyboard focus to its heading
// Sites Eros built open in a new tab, like their "Visit site" links (noopener: the new tab can't control this one)
function openProjectSite(url) {
  window.open(url, '_blank', 'noopener,noreferrer');
}

function goToSection(id) {
  const section = document.getElementById(id);
  const heading = section.querySelector('h2');
  heading.setAttribute('tabindex', '-1');   // headings can't take focus without this
  heading.focus({ preventScroll: true });
  section.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
}

// label = a key in texts.js, kbd = the shortcut shown on the right (if there is one).
// words = extra search words that aren't in the label ("tema" is Albanian for theme).
// moves: true when the action moves focus itself, so the menu doesn't send it back.
const COMMANDS = [
  { label: 'cmd.projects', icon: 'go', moves: true, run: () => goToSection('match') },
  { label: 'cmd.certificates', icon: 'go', moves: true, run: () => goToSection('road') },
  { label: 'cmd.skills', icon: 'go', moves: true, run: () => goToSection('lineup') },
  { label: 'cmd.services', icon: 'go', moves: true, run: () => goToSection('services') },
  { label: 'cmd.check', icon: 'gauge', moves: true, run: () => { goToSection('check'); checkInput.focus({ preventScroll: true }); } },
  { label: 'cmd.about', icon: 'go', moves: true, run: () => goToSection('dressing') },
  { label: 'cmd.contact', icon: 'go', moves: true, run: () => goToSection('fulltime') },
  { label: 'cmd.visitSchool', icon: 'visit', run: () => openProjectSite('https://mitrushkuteli.com/') },
  { label: 'cmd.visitTaverna', icon: 'visit', run: () => openProjectSite('https://taverna-menata-production.up.railway.app/') },
  { label: 'cmd.copyEmail', icon: 'copy', kbd: 'E', run: () => copyEmail() },
  { label: 'cmd.cv', icon: 'download', kbd: 'D', run: () => SHORTCUTS.d() },
  { label: 'cmd.vcard', icon: 'contact', run: () => document.getElementById('save-contact').click() },
  { label: 'cmd.github', icon: 'code', kbd: 'G', run: () => SHORTCUTS.g() },
  { label: 'cmd.linkedin', icon: 'person', kbd: 'L', run: () => SHORTCUTS.l() },
  { label: 'cmd.theme', icon: 'theme', kbd: 'T', words: 'tema', run: () => SHORTCUTS.t() },
  { label: 'cmd.lang', icon: 'lang', run: () => langToggle.click() },
  { label: 'cmd.sound', icon: 'sound', kbd: 'S', run: () => toggleSound() },
  { label: 'cmd.game', icon: 'ball', kbd: 'P', moves: true, run: () => SHORTCUTS.p() },
  { label: 'cmd.keys', icon: 'keys', kbd: '?', run: () => dialog.showModal() }
];

// Lower case, without accents, so "c" finds "ç" and "e" finds "ë"
function plain(text) {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

// Fuzzy match: every letter you type must appear in the label, in the same order,
// but not next to each other ("gtp" finds "Go to Projects"). Letters that follow
// each other, and letters at the start of a word, score extra. -1 = no match.
function fuzzyScore(query, label) {
  const text = plain(label);
  let score = 0;
  let from = 0;
  let last = -2;
  // The letter search below takes the first match it finds, which can be a poor one
  // (a letter in the middle of a word). Typed text found word for word wins outright.
  if (text.includes(plain(query))) score += 10;
  // A word in the label that starts with what you typed ("the" in "Switch theme") scores extra too.
  if (text.split(/[\s(/]+/).some((word) => word.startsWith(plain(query)))) score += 6;
  for (const letter of plain(query).replace(/\s/g, '')) {
    const at = text.indexOf(letter, from);
    if (at < 0) return -1;
    score += 1;
    if (at === last + 1) score += 2;                       // straight after the last letter
    if (at === 0 || text[at - 1] === ' ') score += 3;      // start of a word
    last = at;
    from = at + 1;
  }
  return score - text.length / 100;                         // shorter labels win a tie
}

// Fills the list for what's typed. Matches the label in both languages,
// so "github" or "projekte" work whatever the page language is.
function renderCommands() {
  const query = cmdkInput.value.trim();
  cmdkRows = COMMANDS
    .map((cmd) => ({
      cmd,
      score: query ? Math.max(fuzzyScore(query, t(cmd.label)), fuzzyScore(query, TEXTS.en[cmd.label]), fuzzyScore(query, TEXTS.sq[cmd.label]),
                              cmd.words ? fuzzyScore(query, cmd.words) : -1) : 0
    }))
    .filter((row) => row.score >= 0)
    .sort((a, b) => b.score - a.score)   // stable sort: with nothing typed, the list keeps its order
    .map((row) => row.cmd);

  cmdkList.replaceChildren(...cmdkRows.map((cmd, i) => {
    const li = document.createElement('li');
    li.id = 'cmdk-option-' + i;
    li.className = 'cmdk__row';
    li.setAttribute('role', 'option');
    li.innerHTML = `<svg class="cmdk__icon" viewBox="0 0 24 24" aria-hidden="true">${CMD_ICONS[cmd.icon]}</svg>`;
    const label = document.createElement('span');
    label.className = 'cmdk__label';
    label.textContent = t(cmd.label);
    li.append(label);
    if (cmd.kbd) {
      const kbd = document.createElement('kbd');
      kbd.textContent = cmd.kbd;
      kbd.setAttribute('aria-hidden', 'true');   // the label says enough; the key is a hint for the eye
      li.append(kbd);
    }
    li.addEventListener('pointermove', () => setActiveCommand(i));
    li.addEventListener('click', () => runCommand(i));
    return li;
  }));
  cmdkEmpty.hidden = cmdkRows.length > 0;
  setActiveCommand(0);
}

function setActiveCommand(index) {
  const rows = cmdkList.children;
  if (!rows.length) {
    cmdkInput.removeAttribute('aria-activedescendant');
    return;
  }
  cmdkActive = (index + rows.length) % rows.length;   // wraps around at both ends
  [...rows].forEach((row, i) => row.setAttribute('aria-selected', String(i === cmdkActive)));
  cmdkInput.setAttribute('aria-activedescendant', rows[cmdkActive].id);
  rows[cmdkActive].scrollIntoView({ block: 'nearest' });
}

function openCommandMenu() {
  if (cmdk.open || lightbox.open) return;
  if (dialog.open) dialog.close();
  cmdkReturn = document.activeElement;
  cmdkInput.value = '';
  renderCommands();
  cmdk.showModal();
  cmdkInput.focus();
  playSound('click');
}

function closeCommandMenu(giveFocusBack = true) {
  cmdk.close();
  if (giveFocusBack && cmdkReturn && cmdkReturn.isConnected) cmdkReturn.focus({ preventScroll: true });
}

function runCommand(index) {
  const cmd = cmdkRows[index];
  if (!cmd) return;
  closeCommandMenu(!cmd.moves);
  cmd.run();
}

document.getElementById('open-cmdk').addEventListener('click', openCommandMenu);
cmdkEsc.addEventListener('click', () => closeCommandMenu());
cmdkInput.addEventListener('input', renderCommands);
cmdkInput.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowDown') { event.preventDefault(); setActiveCommand(cmdkActive + 1); }
  else if (event.key === 'ArrowUp') { event.preventDefault(); setActiveCommand(cmdkActive - 1); }
  else if (event.key === 'Home' && !cmdkInput.value) { event.preventDefault(); setActiveCommand(0); }
  else if (event.key === 'End' && !cmdkInput.value) { event.preventDefault(); setActiveCommand(-1); }
  else if (event.key === 'Enter') { event.preventDefault(); runCommand(cmdkActive); }
});
// Tab stays inside the menu: text box <-> Esc button
cmdk.addEventListener('keydown', (event) => {
  if (event.key !== 'Tab') return;
  event.preventDefault();
  (document.activeElement === cmdkInput ? cmdkEsc : cmdkInput).focus();
});
// Esc: close our way, so focus goes back where it was
cmdk.addEventListener('cancel', (event) => {
  event.preventDefault();
  closeCommandMenu();
});
// A click on the dimmed page around the box closes it
cmdk.addEventListener('click', (event) => {
  if (event.target === cmdk) closeCommandMenu();
});
// Ctrl+K / Cmd+K works everywhere, even with single-key shortcuts switched off
document.addEventListener('keydown', (event) => {
  if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'k') return;
  event.preventDefault();   // the browser would otherwise jump to its own search bar
  if (cmdk.open) closeCommandMenu();
  else openCommandMenu();
});


/* ---------- 27. The time in Prishtina ----------
   Kosovo has no time zone name of its own; "Europe/Belgrade" is the same time all year. */

const localTime = document.getElementById('local-time');
const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Belgrade', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

function updateLocalTime() {
  const [before, after] = t('time.prishtina').split('{time}');
  const time = document.createElement('time');
  time.textContent = clock.format(new Date());
  localTime.replaceChildren(before, time, after);
}

// Updates on the minute: waits until the next minute starts, then every 60 seconds
function startLocalTime() {
  updateLocalTime();
  setTimeout(() => {
    updateLocalTime();
    setInterval(updateLocalTime, 60000);
  }, 60000 - (Date.now() % 60000));
}


/* ---------- 28. GitHub card: my latest public projects ----------
   Asks GitHub's public API only when the card scrolls into view, and keeps the answer
   in sessionStorage for an hour (GitHub allows 60 requests per hour per visitor).
   If anything goes wrong, the card just keeps its "See my code on GitHub" link. */

const ghCard = document.getElementById('gh-card');
const ghLast = ghCard.querySelector('.gh-card__last');
const ghList = ghCard.querySelector('.gh-card__repos');
const GH_URL = 'https://api.github.com/users/ErosDika12/repos?sort=pushed&per_page=6';
const GH_CACHE = 'matchday-github';
const GH_HOUR = 60 * 60 * 1000;
// Repos the card never shows: this site itself (it would always be the newest)
const GH_SKIP = ['erosdika12.github.io', 'humankosict'];   // lower case: names are compared in lower case
let ghRepos = null;   // the 3 projects, once loaded

// "2 days ago" / "2 ditë më parë": picks the biggest unit that fits.
// The phrases are in texts.js ("one|many"), because browsers don't all know Albanian ones.
function timeAgo(date) {
  const seconds = Math.max(0, (Date.now() - date.getTime()) / 1000);
  const units = [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]];
  for (const [unit, size] of units) {
    const count = Math.floor(seconds / size);
    if (count >= 1) {
      const [one, many] = t('ago.' + unit).split('|');
      return (count === 1 ? one : many).replace('{n}', count);
    }
  }
  return t('ago.now');
}

function renderGitHub() {
  if (!ghRepos || !ghRepos.length) return;
  const [before, after] = t('gh.last').split('{time}');
  ghLast.textContent = before + timeAgo(new Date(ghRepos[0].pushed)) + after;
  ghList.replaceChildren(...ghRepos.map((repo) => {
    const li = document.createElement('li');
    li.className = 'gh-card__repo';
    const link = document.createElement('a');
    link.href = repo.url;
    link.className = 'gh-card__name';
    link.textContent = repo.name;
    li.append(link);
    if (repo.language) {
      const language = document.createElement('span');
      language.className = 'gh-card__lang label';
      language.textContent = repo.language;
      li.append(' ', language);
    }
    if (repo.description) {
      const description = document.createElement('p');
      description.className = 'gh-card__desc';
      description.textContent = repo.description;
      li.append(description);
    }
    return li;
  }));
  ghLast.hidden = false;
  ghList.hidden = false;
}

async function loadGitHub() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(GH_CACHE) || 'null');
    if (saved && Date.now() - saved.time < GH_HOUR) {
      ghRepos = saved.repos;
      return renderGitHub();
    }
  } catch { /* storage blocked or broken: just ask GitHub */ }

  if (!navigator.onLine) return;   // offline: don't even ask, the link stays
  try {
    const response = await fetch(GH_URL, { headers: { Accept: 'application/vnd.github+json' } });
    if (!response.ok) return;   // rate limit or GitHub is down: the link stays
    const all = await response.json();
    ghRepos = all
      .filter((repo) => !repo.fork && !GH_SKIP.includes(repo.name.toLowerCase()))
      .slice(0, 3)
      .map((repo) => ({ name: repo.name, url: repo.html_url, description: repo.description, language: repo.language, pushed: repo.pushed_at }));
    try { sessionStorage.setItem(GH_CACHE, JSON.stringify({ time: Date.now(), repos: ghRepos })); } catch { /* fine */ }
    renderGitHub();
  } catch { /* offline or blocked: the link stays, no error text */ }
}

function setUpGitHubCard() {
  if (!('IntersectionObserver' in window)) return loadGitHub();
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    loadGitHub();
  }, { rootMargin: '200px 0px' });
  observer.observe(ghCard);
}


/* ---------- 29. Hire bar (phones only) ----------
   Slides up after the hero. Hides while you scroll down fast, comes back when you
   slow down or scroll up, and stays away in Contact and the penalty game (it would cover them). */

const hireBar = document.querySelector('.hirebar');
const narrowScreen = window.matchMedia('(max-width: 820px)');
const hireBlockers = new Set();   // Contact or the game on screen right now
let hireLastY = window.scrollY;
let hireFastDown = false;

function updateHireBar() {
  const y = window.scrollY;
  const delta = y - hireLastY;
  hireLastY = y;
  if (delta > 40) hireFastDown = true;        // a fast flick down (40px in one frame) hides it
  else if (delta < 15) hireFastDown = false;  // slow reading or any scroll up brings it back

  const show = narrowScreen.matches && y > hero.offsetHeight && !hireFastDown && hireBlockers.size === 0;
  if (show === hireBar.classList.contains('is-visible')) return;
  hireBar.classList.toggle('is-visible', show);
  hireBar.inert = !show;                      // hidden = can't be clicked or tabbed to
  root.classList.toggle('has-hirebar', show); // lifts the back-to-top button and the toast
}

function setUpHireBar() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) hireBlockers.add(entry.target.id);
      else hireBlockers.delete(entry.target.id);
    });
    updateHireBar();
  }, { rootMargin: '0px 0px 160px 0px' });   // starts hiding 160px early, so it's gone before they show
  ['fulltime', 'extra'].forEach((id) => observer.observe(document.getElementById(id)));
  narrowScreen.addEventListener('change', updateHireBar);
}


/* ---------- 30. Works offline (service worker) ----------
   sw.js keeps a copy of the site's files. Registered after the page has loaded, so it
   never competes with the first visit. No install pop-up: the browser offers its own. */

// Printing: text effects still running (flap titles, scrambles) jump to their real text,
// because applyLanguage() moves langVersion on, which tells every effect to stop.
window.addEventListener('beforeprint', applyLanguage);

function setUpOffline() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => { /* not available (file:// or private mode) */ });
  });
}


/* ---------- 31. Website checker (Google PageSpeed Insights) ----------
   Nothing is sent until the button is pressed. PSI_KEY can stay empty: Google allows a few
   tests a day without a key. With a free key the limit is much higher (how: docs/decisions.md). */
const PSI_KEY = '';
const PSI_URL = 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed';
const PSI_TIMEOUT = 90000;   // 90 s; Google usually answers well before this
// Google's audit names, grouped into plain-language problems (texts in texts.js: prob.*).
// An audit that isn't listed here still shows, with Google's own (English) title.
const PROBLEM_GROUPS = {
  images: ['uses-optimized-images', 'modern-image-formats', 'uses-responsive-images', 'offscreen-images', 'image-delivery-insight', 'efficient-animated-content'],
  blocking: ['render-blocking-resources', 'render-blocking-insight'],
  code: ['unused-javascript', 'unused-css-rules', 'unminified-javascript', 'unminified-css', 'legacy-javascript', 'legacy-javascript-insight', 'duplicated-javascript', 'duplicated-javascript-insight'],
  server: ['server-response-time', 'document-latency-insight', 'redirects', 'uses-text-compression'],
  cache: ['uses-long-cache-ttl', 'cache-insight'],
  fonts: ['font-display', 'font-display-insight'],
  shift: ['layout-shifts', 'cls-culprits-insight', 'unsized-images', 'layout-shift-elements'],
  third: ['third-party-summary', 'third-parties-insight'],
  main: ['largest-contentful-paint-element', 'lcp-discovery-insight', 'lcp-phase-insight', 'prioritize-lcp-image'],
  heavy: ['mainthread-work-breakdown', 'bootup-time', 'long-tasks', 'dom-size', 'dom-size-insight'],
  contrast: ['color-contrast'],
  alt: ['image-alt'],
  names: ['button-name', 'link-name', 'label', 'input-button-name', 'select-name'],
  meta: ['meta-description'],
  title: ['document-title'],
  crawl: ['is-crawlable', 'robots-txt', 'crawlable-anchors'],
  linkText: ['link-text'],
  viewport: ['viewport'],
  lang: ['html-has-lang', 'html-lang-valid'],
  headings: ['heading-order'],
  tap: ['target-size'],
  errors: ['errors-in-console'],
  https: ['is-on-https', 'redirects-http'],
  chain: ['network-dependency-tree-insight', 'uses-rel-preconnect', 'critical-request-chains'],
  structure: ['aria-allowed-role', 'list', 'listitem', 'label-content-name-mismatch', 'aria-allowed-attr', 'aria-required-children', 'aria-required-parent', 'definition-list', 'dlitem'],
  devfiles: ['valid-source-maps']
};
// Speed numbers that Google lists as audits; they're results, not problems to fix
const NOT_PROBLEMS = ['interactive', 'max-potential-fid', 'first-meaningful-paint'];
const problemGroupOf = {};   // audit name -> group, built once from the list above
Object.entries(PROBLEM_GROUPS).forEach(([group, ids]) => ids.forEach((id) => { problemGroupOf[id] = group; }));

const checkForm = document.getElementById('check-form');
const checkInput = document.getElementById('check-url');
const checkGo = document.getElementById('check-go');
const checkGoLabel = checkGo.querySelector('.btn-fill__label');
const checkError = document.getElementById('check-error');
const checkPanel = document.getElementById('check-panel');
const checkStages = [...checkPanel.querySelectorAll('[data-stage]')];
const checkTime = document.getElementById('check-time');
const checkFail = document.getElementById('check-fail');
const checkFailText = document.getElementById('check-fail-text');
const checkResults = document.getElementById('check-results');
const checkTitle = document.getElementById('check-results-title');
const checkLive = document.getElementById('check-live');
let checkRun = null;        // the test that is running: { controller, ticker }
let checkUrl = '';          // the last address tested (for "Try again")
let checkData = null;       // the last results (drawn again when the language changes)
let checkFailKey = '';      // the last error text key (same reason)

// What was typed -> a full address, or null if it can't be one.
// "yourbusiness.com", " https://yourbusiness.com/menu " and "www.x.al" all work.
function cleanUrl(raw) {
  let text = raw.trim();
  if (!text || /\s/.test(text)) return null;
  if (!/^https?:\/\//i.test(text)) text = 'https://' + text;
  let url;
  try { url = new URL(text); } catch { return null; }
  // A public address has a dot and an ending like .com or .al ("localhost" or "hello" can't be tested by Google)
  if (!/^([a-z0-9-]+\.)+([a-z]{2,}|xn--[a-z0-9-]+)$/i.test(url.hostname)) return null;
  return url.href;
}

function showFieldError(show) {
  checkError.hidden = !show;
  checkError.textContent = show ? t('check.invalid') : '';
  if (show) checkInput.setAttribute('aria-invalid', 'true');
  else checkInput.removeAttribute('aria-invalid');
}

// Stage states, in order: 'pending', 'active' or 'done'
function setStages(states) {
  checkStages.forEach((li, i) => { li.dataset.state = states[i]; });
}

function setChecking(on) {
  checkGo.setAttribute('aria-busy', on ? 'true' : 'false');
  checkGoLabel.textContent = t(on ? 'check.going' : 'check.go');
  checkPanel.hidden = !on;
  if (!on && checkRun) {
    clearInterval(checkRun.ticker);
    checkRun = null;
  }
}

function showCheckFail(key) {
  checkFailKey = key;
  setChecking(false);
  checkFailText.textContent = t(key);
  checkFail.hidden = false;
  checkLive.textContent = t(key);
  document.getElementById('check-retry').focus();   // the next thing to do
}

async function startCheck(url) {
  if (checkRun) return;   // one test at a time; the panel already says one is running
  checkUrl = url;
  checkResults.hidden = true;
  checkFail.hidden = true;
  if (!navigator.onLine) { showCheckFail('check.err.offline'); return; }

  // Everything below changes on screen at once, well within 400ms of the click
  const site = new URL(url).hostname;
  const controller = new AbortController();
  const started = Date.now();
  checkRun = {
    controller,
    ticker: setInterval(() => {
      checkTime.textContent = t('check.time').replace('{n}', Math.round((Date.now() - started) / 1000));
    }, 1000)
  };
  checkTime.textContent = '';
  // Google loads the site and measures it in one go, so stages 1 and 2 are honestly "working" together
  setStages(['active', 'active', 'pending']);
  setChecking(true);
  checkLive.textContent = t('check.start').replace('{site}', site);
  const timeout = setTimeout(() => controller.abort('timeout'), PSI_TIMEOUT);

  const params = new URLSearchParams({ url, strategy: 'mobile' });
  ['performance', 'accessibility', 'seo', 'best-practices'].forEach((cat) => params.append('category', cat));
  if (PSI_KEY) params.set('key', PSI_KEY);

  try {
    const response = await fetch(`${PSI_URL}?${params}`, { signal: controller.signal });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.lighthouseResult?.runtimeError?.code) {
      const message = `${data.error?.message || ''} ${data.lighthouseResult?.runtimeError?.code || ''}`;
      if (response.status === 429 || /quota|rate/i.test(message)) showCheckFail('check.err.limit');
      else if (/DOCUMENT_REQUEST|DNS|NO_FCP|INVALID_URL|unreachable/i.test(message)) showCheckFail('check.err.notFound');
      else showCheckFail('check.err.other');
      return;
    }
    setStages(['done', 'done', 'active']);
    checkData = data;
    renderCheckResults();
    setStages(['done', 'done', 'done']);
    setChecking(false);
    showCheckResults();
  } catch (error) {
    if (controller.signal.reason === 'cancel') return;          // cancelCheck() already tidied up
    if (controller.signal.reason === 'timeout') showCheckFail('check.err.timeout');
    else showCheckFail(navigator.onLine ? 'check.err.other' : 'check.err.offline');
  } finally {
    clearTimeout(timeout);
  }
}

function cancelCheck() {
  if (!checkRun) return;
  checkRun.controller.abort('cancel');
  setChecking(false);
  checkLive.textContent = t('check.cancelled');
  checkInput.focus();
}

// Removes Google's Markdown: [Learn more](https://...) and `code`
function plainText(text = '') {
  return text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/`/g, '').replace(/\s*Learn more[^.]*\.?/i, '').trim();
}

// One problem as an element that opens in place: <details><summary>title</summary><p>why</p></details>
function problemItem(problem) {
  const li = document.createElement('li');
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  const why = document.createElement('p');
  summary.textContent = problem.title;
  why.textContent = problem.text;
  details.append(summary, why);
  li.append(details);
  return li;
}

// Draws the results from checkData (also called again when the language changes)
function renderCheckResults() {
  if (!checkData) return;
  const lh = checkData.lighthouseResult;
  const site = new URL(lh.finalDisplayedUrl || lh.finalUrl || checkUrl).hostname;
  checkTitle.textContent = t('check.resultsFor').replace('{site}', site);

  checkResults.querySelectorAll('.gauge').forEach((gauge) => {
    const raw = lh.categories[gauge.dataset.cat]?.score;
    const score = raw == null ? null : Math.round(raw * 100);
    gauge.classList.remove('gauge--good', 'gauge--warn', 'gauge--bad');
    if (score !== null) gauge.classList.add(score >= 90 ? 'gauge--good' : score >= 50 ? 'gauge--warn' : 'gauge--bad');
    gauge.querySelector('.gauge__num').textContent = score === null ? '?' : score;
    gauge.dataset.score = score ?? 0;
  });

  // "Loads on a phone in X s": when the biggest thing on the screen has appeared (Largest Contentful Paint)
  const lcp = lh.audits['largest-contentful-paint']?.numericValue;
  const seconds = new Intl.NumberFormat(lang === 'sq' ? 'sq' : 'en', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  document.getElementById('check-load').textContent = lcp ? t('check.load').replace('{s}', seconds.format(lcp / 1000)) : '';

  // Problems: audits from the 4 categories that scored under 90, worst first, one per group
  const weights = {};
  Object.values(lh.categories).forEach((cat) => cat.auditRefs.forEach((ref) => {
    if (ref.group === 'metrics' || NOT_PROBLEMS.includes(ref.id)) return;   // speed numbers aren't problems
    weights[ref.id] = Math.max(weights[ref.id] || 0, ref.weight || 0);
  }));
  const seen = new Set();
  const problems = Object.keys(weights)
    .map((id) => lh.audits[id])
    .filter((audit) => audit && audit.score !== null && audit.score < 0.9
      && ['binary', 'numeric', 'metricSavings'].includes(audit.scoreDisplayMode))
    .sort((a, b) => a.score - b.score || weights[b.id] - weights[a.id])
    .map((audit) => {
      const group = problemGroupOf[audit.id];
      return group
        ? { key: group, title: t('prob.' + group), text: t('prob.' + group + 'Text') }
        : { key: audit.id, title: plainText(audit.title), text: plainText(audit.description) };
    })
    .filter((problem) => !seen.has(problem.key) && seen.add(problem.key));

  const top = document.getElementById('check-top');
  if (problems.length) top.replaceChildren(...problems.slice(0, 3).map(problemItem));
  else {
    const li = document.createElement('li');
    li.className = 'checker__none';
    li.textContent = t('check.none');
    top.replaceChildren(li);
  }
  const allWrap = document.getElementById('check-all-wrap');
  allWrap.hidden = problems.length <= 3;
  allWrap.querySelector('summary').textContent = t('check.all').replace('{n}', problems.length);
  document.getElementById('check-all').replaceChildren(...problems.map(problemItem));

  document.getElementById('check-email').href =
    `mailto:${EMAIL}?subject=${encodeURIComponent(t('check.mailSubject').replace('{site}', site))}`;
}

// Shows the results: gauges fill up, focus moves to the heading, a short pulse and a message
function showCheckResults() {
  const gauges = [...checkResults.querySelectorAll('.gauge')];
  gauges.forEach((gauge) => gauge.style.setProperty('--score', 0));
  checkResults.hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    gauges.forEach((gauge) => gauge.style.setProperty('--score', gauge.dataset.score));
  }));
  checkTitle.focus({ preventScroll: true });
  checkResults.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  checkResults.classList.remove('is-new');
  void checkResults.offsetWidth;            // restart the pulse animation
  checkResults.classList.add('is-new');
  checkLive.textContent = t('check.done');
}

checkForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const url = cleanUrl(checkInput.value);
  if (!url) {
    showFieldError(true);
    checkInput.focus();
    return;
  }
  showFieldError(false);
  startCheck(url);
});
checkInput.addEventListener('input', () => { if (!checkError.hidden) showFieldError(false); });
document.getElementById('check-cancel').addEventListener('click', cancelCheck);
document.getElementById('check-retry').addEventListener('click', () => {
  startCheck(checkUrl);
  if (checkRun) document.getElementById('check-cancel').focus();   // the Try again button just disappeared
});
// Esc anywhere in the checker stops a running test
document.getElementById('check').addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && checkRun) { event.preventDefault(); cancelCheck(); }
});

// Texts drawn by code, in the new language
function refreshCheckTexts() {
  if (checkRun) checkGoLabel.textContent = t('check.going');
  if (!checkError.hidden) checkError.textContent = t('check.invalid');
  if (!checkFail.hidden) checkFailText.textContent = t(checkFailKey);
  if (!checkResults.hidden) renderCheckResults();
}


/* ---------- 32. "See your website" preview ----------
   A small browser window that changes as you type and pick. The name is only ever
   put in the page with textContent, so typing <b>test</b> shows exactly that text. */
const PV_ICONS = {
  coffee: '<path d="M10 2v2M14 2v2M6 2v2M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/>',
  cake: '<path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1M2 21h20M7 8v3M12 8v3M17 8v3M7 4h.01M12 4h.01M17 4h.01"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  utensils: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
  tag: '<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z"/><circle cx="7.5" cy="7.5" r=".5"/>',
  truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2M15 18H9M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
  dumbbell: '<path d="M14.4 14.4 9.6 9.6M18.66 21.51a2 2 0 1 1-2.83-2.83l-1.77 1.77a2 2 0 1 1-2.83-2.83l6.37-6.37a2 2 0 1 1 2.83 2.83l-1.77 1.77a2 2 0 1 1 2.83 2.83zM21.5 21.5l-1.4-1.4M3.9 3.9 2.5 2.5M6.4 12.77a2 2 0 1 1-2.83-2.83l1.77-1.77a2 2 0 1 1-2.83-2.83l2.83-2.83a2 2 0 1 1 2.83 2.83l1.77-1.77a2 2 0 1 1 2.83 2.83z"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>'
};
// The 3 icons for each type, matching the 3 block names in texts.js (pv.<type>.blocks)
const PV_TYPE_ICONS = {
  cafe: ['coffee', 'cake', 'clock'],
  restaurant: ['utensils', 'calendar', 'pin'],
  shop: ['tag', 'truck', 'phone'],
  gym: ['dumbbell', 'users', 'clock'],
  salon: ['scissors', 'calendar', 'clock']
};
const pvForm = document.getElementById('pv-form');
const pvName = document.getElementById('pv-name');
const pvMock = document.getElementById('pv-mock');

function updatePreview(fade = false) {
  const name = pvName.value.trim();
  const type = pvForm.elements['pv-type'].value;
  const colour = pvForm.elements['pv-colour'].value;
  const screen = pvForm.elements['pv-screen'].value;
  const shown = name || t('pv.default');

  pvMock.className = `mock mock--${colour}${screen === 'phone' ? ' mock--phone' : ''}${name ? '' : ' is-empty'}`;
  pvMock.querySelector('.mock__logo').textContent = shown;
  pvMock.querySelector('.mock__title').textContent = shown;
  pvMock.querySelector('.mock__line').textContent = t(`pv.${type}.line`);
  pvMock.querySelector('.mock__btn').textContent = t(`pv.${type}.btn`);
  const blockNames = t(`pv.${type}.blocks`).split('|');
  pvMock.querySelectorAll('.mock__blocks li').forEach((li, i) => {
    li.querySelector('svg').innerHTML = PV_ICONS[PV_TYPE_ICONS[type][i]];   // our own icon code, never typed text
    li.querySelector('span').textContent = blockNames[i];
  });
  document.getElementById('pv-hint').hidden = Boolean(name);
  document.getElementById('pv-count').textContent = t('pv.count').replace('{n}', pvName.value.length);
  document.getElementById('pv-email').href = `mailto:${EMAIL}?subject=${encodeURIComponent(
    t('pv.mailSubject').replace('{name}', shown).replace('{type}', t('pv.t.' + type)))}`;

  // A quick 200ms crossfade when a choice changes (typing updates instantly, without a fade)
  if (fade && !reduceMotion) pvMock.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
}

pvName.addEventListener('input', () => updatePreview(false));
pvForm.addEventListener('change', (event) => { if (event.target !== pvName) updatePreview(true); });
pvForm.addEventListener('submit', (event) => event.preventDefault());   // Enter in the name box does nothing


/* ---------- 33. How I work: the line draws as you scroll ----------
   --p goes from 0 to 1 while the steps pass through the screen; each step lights up
   when the line reaches it. With reduced motion everything is shown at once. */
function setUpSteps() {
  const track = document.getElementById('steps');
  const steps = [...track.querySelectorAll('.step')];
  if (reduceMotion) {
    track.style.setProperty('--p', 1);
    steps.forEach((step) => step.classList.add('is-lit'));
    return;
  }
  let queued = false;
  function update() {
    queued = false;
    const box = track.getBoundingClientRect();
    const vh = window.innerHeight;
    // 0 when the top of the steps reaches 85% down the screen, 1 a bit before their bottom leaves the middle
    const p = Math.min(1, Math.max(0, (vh * 0.85 - box.top) / (box.height + vh * 0.25)));
    track.style.setProperty('--p', p.toFixed(3));
    steps.forEach((step, i) => step.classList.toggle('is-lit', p > 0 && p >= (i / (steps.length - 1)) * 0.98));
  }
  const onStepsScroll = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  // Only listen to scrolling while the steps are near the screen
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) { window.addEventListener('scroll', onStepsScroll, { passive: true }); update(); }
    else window.removeEventListener('scroll', onStepsScroll);
  }, { rootMargin: '200px 0px' }).observe(track);
}


/* ---------- 34. Titles cut at 2 lines keep their full text in a tooltip ---------- */
function markClampedTitles() {
  document.querySelectorAll('.event__title, .service__title, .step__title').forEach((title) => {
    // Cut only if a real line is hidden (more than half a line), not just the tail of a "g"
    if (title.scrollHeight - title.clientHeight > parseFloat(getComputedStyle(title).lineHeight) / 2) title.title = title.textContent.trim();
    else title.removeAttribute('title');
  });
}
let clampTimer;
window.addEventListener('resize', () => { clearTimeout(clampTimer); clampTimer = setTimeout(markClampedTitles, 200); });


/* ---------- 35. Services: "More details" opens a card in place ----------
   Without JavaScript every card shows all its details. Here they start closed,
   and only one card is open at a time (opening one closes the others). */
const serviceToggles = [...document.querySelectorAll('.service__toggle')];

function setServiceOpen(button, open) {
  const details = document.getElementById(button.getAttribute('aria-controls'));
  const label = button.querySelector('.service__toggle-text');
  button.setAttribute('aria-expanded', String(open));
  button.closest('.service').classList.toggle('is-open', open);
  details.inert = !open;                         // closed details can't be reached with Tab
  label.dataset.i18n = open ? 'svc.less' : 'svc.more';   // applyLanguage keeps the right words
  label.textContent = t(label.dataset.i18n);
}

function setUpServices() {
  if (!serviceToggles.length) return;
  serviceToggles.forEach((button) => setServiceOpen(button, false));
  document.querySelector('.services').classList.add('services--ready');
  serviceToggles.forEach((button) => {
    button.addEventListener('click', () => {
      const open = button.getAttribute('aria-expanded') !== 'true';
      serviceToggles.forEach((other) => { if (other !== button) setServiceOpen(other, false); });
      setServiceOpen(button, open);
    });
  });
}

/* ---------- Start up ---------- */
applyLanguage();
setShortcuts(shortcutsOn);
setSound(soundOn);
initTheme();
setUpScreenshots();
setUpSectionNumbers();
playHeroIntro();
setUpLedStrips();
if (!reduceMotion) setUpFlapTitles();
if (finePointer && !reduceMotion) {
  setUpSpotlightCards();
  whenIdle(() => { dotGrid = setUpDotGrid(); });
}
setInterval(updateMatchTime, 1000);
startLocalTime();
setUpGitHubCard();
setUpHireBar();
updatePreview();
setUpSteps();
setUpServices();
markClampedTitles();
setUpOffline();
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

// b) The pitch lines draw in with the hero intro: section 23 (CSS + plain code).

// c) Everything that happens while scrolling. Each runs ONCE (except the
//    rail ball and parallax, which simply follow the scroll). Nothing is pinned.
function setUpScrollEffects() {
  gsap.registerPlugin(ScrollTrigger);
  const once = (trigger, start = 'top 85%') => ({ trigger, start, once: true });

  // (Headings flip in like a split-flap board: section 25, no GSAP needed.)

  // Section subtitles: blurred and see-through at first, then sharp (once)
  gsap.utils.toArray('.section__sub').forEach((el) => {
    gsap.from(el, { filter: 'blur(6px)', opacity: 0, duration: 0.6, ease: 'power2.out', clearProps: 'filter', scrollTrigger: once(el) });
  });

  // Gentle fade-up for blocks
  gsap.utils.toArray('[data-reveal]').forEach((el) => {
    gsap.from(el, { opacity: 0, y: 60, scale: 0.97, duration: 0.6, ease: 'power3.out', scrollTrigger: once(el) });
  });

  // Timeline cards slide in from alternating sides (left, right, left) with a small tilt
  // that settles to 0. clearProps hands the cards back to CSS afterwards (dimming, hover).
  // The start offset is at most the free space beside the card, minus what the tilt adds
  // (a corner moves out by half the card's height × sin 3°, about 2.6% of the height, plus 8px margin):
  // a card waiting off to the side must never stick out of the page (that made it wider than the screen).
  gsap.utils.toArray('.event').forEach((el, i) => {
    const fromRight = i % 2 === 1;
    gsap.from(el, {
      opacity: 0,
      x: () => {
        const box = el.getBoundingClientRect();
        const room = fromRight ? document.documentElement.clientWidth - box.right : box.left;
        const tilt = box.height * 0.027 + 8;
        const shift = Math.max(0, Math.min(80, room - tilt));
        return fromRight ? shift : -shift;
      },
      rotation: fromRight ? 3 : -3, duration: 0.6, ease: 'power3.out',
      clearProps: 'opacity,transform', scrollTrigger: once(el)
    });
  });

  // Tunnel walkout: the starters walk out of the tunnel (bottom left corner of the pitch)
  // one after another (60ms apart) and jog to their spots; then the coach walks to the touchline
  const pitch = document.querySelector('.lineup__pitch');
  const walkout = gsap.timeline({ scrollTrigger: once(pitch, 'top 75%') });
  lineupWalkout = walkout;
  walkout.from('.players .player', {
    x: (i, el) => pitch.getBoundingClientRect().left - el.getBoundingClientRect().left,
    y: (i, el) => pitch.getBoundingClientRect().bottom - el.getBoundingClientRect().top,
    opacity: 0, duration: 0.6, ease: 'power2.inOut', stagger: 0.06, clearProps: 'opacity,transform'
  });
  walkout.from('.coach', { x: -120, opacity: 0, duration: 0.45, ease: 'power2.out', clearProps: 'opacity,transform' }, '-=0.15');

  // Section numbers: count up from 00 while the outline draws itself in
  gsap.utils.toArray('.section__num text').forEach((text) => {
    const target = Number(text.textContent);
    gsap.fromTo(text, { strokeDasharray: 1200, strokeDashoffset: 1200 }, {
      strokeDashoffset: 0, duration: 0.8, ease: 'power2.out', scrollTrigger: once(text.closest('.section__head')),
      onUpdate() { text.textContent = String(Math.round(this.progress() * target)).padStart(2, '0'); }
    });
  });

  // Road to the final: the path draws and the ball rolls along it with the scroll
  roadState.ready = true;
  road.classList.add('is-ready');
  roadState.progress = 0;
  renderRoad();
  gsap.to(roadState, {
    progress: 1, ease: 'none',
    scrollTrigger: { trigger: '.road', start: 'top 75%', end: 'bottom 55%', scrub: 0.5 },
    onUpdate: renderRoad
  });

  // Final whistle: the footer LED says FULL TIME and the wordmark letters drop in with a bounce
  gsap.from('.wordmark .wm-letter', {
    y: -140, opacity: 0, duration: 0.8, ease: 'bounce.out', stagger: 0.06,
    scrollTrigger: once('.footer', 'top 90%'),
    onStart() {
      fullTimeShown = true;
      footerLed.textContent = t('led.fulltime');
      footerLed.closest('.led__digits').classList.add('is-goal');
    }
  });

  // Section to section: a section leaving the top fades to 60% and shrinks a little,
  // so the next one seems to slide over it
  gsap.utils.toArray('main > section:not([hidden])').forEach((section) => {
    gsap.to(section, {
      opacity: 0.6, scale: 0.98, ease: 'none',
      scrollTrigger: { trigger: section, start: 'bottom 40%', end: 'bottom top', scrub: true }
    });
  });

  // Python console: each line types in (a clip opens left to right), 6 lines in about 1.3s
  const lines = gsap.utils.toArray('.console__line');
  gsap.set(lines, { clipPath: 'inset(0 100% 0 0)' });
  gsap.to(lines, {
    clipPath: 'inset(0 0% 0 0)', duration: 0.22, ease: 'steps(18)', stagger: 0.22,
    scrollTrigger: once('.console', 'top 80%')
  });

  // The rail draws itself as you scroll, and the ball rolls down it leaving a short trail
  const rail = document.querySelector('.timeline__rail');
  const railBall = document.querySelector('.timeline__ball');
  const trail = document.createElement('span');
  trail.className = 'timeline__trail';
  railBall.append(trail);
  const railScroll = { trigger: '.timeline', start: 'top 65%', end: 'bottom 65%', scrub: 0.4, invalidateOnRefresh: true };
  gsap.fromTo(rail, { '--draw': 0 }, { '--draw': 1, ease: 'none', scrollTrigger: railScroll });
  gsap.to(railBall, {
    y: () => rail.offsetHeight - railBall.offsetHeight,
    ease: 'none',
    scrollTrigger: {
      ...railScroll,
      // The faster you scroll, the longer the trail (it shrinks back when you stop)
      onUpdate: (self) => gsap.to(trail, { scaleY: Math.min(Math.abs(self.getVelocity()) / 1500, 1), duration: 0.3, overwrite: true })
    }
  });
  // It turns as it rolls (the pattern inside turns, so the trail keeps pointing up)
  gsap.to(railBall.querySelector('svg'), {
    rotation: () => ((rail.offsetHeight - railBall.offsetHeight) / (Math.PI * railBall.offsetWidth)) * 360,
    ease: 'none', scrollTrigger: railScroll
  });

  // Light parallax in the hero only, desktop only (max 40px difference)
  if (finePointer) {
    const parallax = (target, y) => gsap.to(target, {
      y, ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true }
    });
    parallax('.pitch-stage', 30);   // the whole stage, so the kickable ball stays under its button
    parallax('.led', -10);
  }

}

// Everything that needs GSAP
function startGsapEffects() {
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

if (!reduceMotion) setUpScramble();   // plain browser code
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
  document.querySelectorAll('.event__body, .game').forEach((card) => {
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

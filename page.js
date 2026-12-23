/* =========================================================
   Eros Dika · the calm pages (privacy, terms)
   A small version of main.js with no games: only
   1. Language (EN / SQ)
   2. Theme: day / night
   3. Nav shadow when scrolling
   4. Fade-in when a part scrolls into view
   The words live in texts.js, like on the main page.
   ========================================================= */

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;


/* ---------- 1. Language (EN / SQ) ---------- */
// Same rules as main.js: data-i18n = text, data-i18n-aria = aria-label,
// data-i18n-list = a list split at |. <html data-meta="privacy"> says which
// page title and description to use (privacy.metaTitle, privacy.metaDesc).

let lang = localStorage.getItem('lang') === 'sq' ? 'sq' : 'en';

// The text for a key, or undefined if texts.js doesn't have it (then the HTML text stays).
// On this computer a missing key also gives a warning in the console.
const IS_LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
function findText(key) {
  const text = TEXTS[lang]?.[key] ?? TEXTS.en?.[key];
  if (text === undefined && IS_LOCAL) console.warn(`texts.js has no text for "${key}"`);
  return text;
}
function t(key) {
  return findText(key) ?? '';
}

function applyLanguage() {
  root.lang = lang;
  const meta = root.dataset.meta;
  const title = findText(meta + '.metaTitle');
  if (title !== undefined) document.title = title;
  const description = findText(meta + '.metaDesc');
  if (description !== undefined) document.querySelector('meta[name="description"]').setAttribute('content', description);

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const text = findText(el.dataset.i18n);
    if (text !== undefined) el.textContent = text;
    if (el.classList.contains('roll')) el.dataset.text = el.textContent;   // the rollover copy
  });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
    const text = findText(el.dataset.i18nAria);
    if (text !== undefined) el.setAttribute('aria-label', text);
  });
  document.querySelectorAll('[data-i18n-list]').forEach((list) => {
    const text = findText(list.dataset.i18nList);
    if (text === undefined) return;
    list.replaceChildren(...text.split('|').map((part) => {
      const li = document.createElement('li');
      li.textContent = part;
      return li;
    }));
  });
  document.querySelectorAll('.lang__opt').forEach((opt) => {
    opt.classList.toggle('is-active', opt.dataset.lang === lang);
  });
}

document.getElementById('lang-toggle').addEventListener('click', () => {
  lang = lang === 'en' ? 'sq' : 'en';
  localStorage.setItem('lang', lang);
  applyLanguage();
});


/* ---------- 2. Theme: day / night ---------- */
// The script in <head> already picked the theme before the page was drawn.

const themeBtn = document.getElementById('theme-nav');
const themeColorMeta = document.querySelector('meta[name="theme-color"]');

function showTheme() {
  themeBtn.setAttribute('aria-checked', String(root.dataset.theme === 'night'));
  themeColorMeta.setAttribute('content', getComputedStyle(root).getPropertyValue('--bg').trim());
}

themeBtn.addEventListener('click', () => {
  const next = root.dataset.theme === 'night' ? 'day' : 'night';
  localStorage.setItem('matchday-theme', next);   // the same key as the main page
  if (!reduceMotion) {
    root.classList.add('theme-fade');              // a short colour crossfade (styles.css)
    setTimeout(() => root.classList.remove('theme-fade'), 300);
  }
  root.dataset.theme = next;
  showTheme();
});


/* ---------- 3. Nav shadow when scrolling ---------- */
const nav = document.querySelector('.nav');
const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 10);
window.addEventListener('scroll', onScroll, { passive: true });


/* ---------- 4. Fade-in when a part scrolls into view ---------- */
// The same movement as the main page's reveals (fade up 60px, 0.6s, ease out), once each.
// Parts already on screen at the start are left alone, so nothing blinks.

function setUpReveals() {
  if (reduceMotion || !('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);
      entry.target.animate(
        [{ opacity: 0, transform: 'translateY(60px) scale(.97)' }, { opacity: 1, transform: 'none' }],
        { duration: 600, easing: 'cubic-bezier(.22, 1, .36, 1)' }
      );
      entry.target.style.opacity = '';
    });
  }, { rootMargin: '0px 0px -10% 0px' });
  document.querySelectorAll('[data-reveal]').forEach((el) => {
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    el.style.opacity = '0';
    observer.observe(el);
  });
}


/* ---------- Start up ---------- */
applyLanguage();
showTheme();
onScroll();
setUpReveals();

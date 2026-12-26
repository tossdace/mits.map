import './style.css';
import './auth.js';
import { whereIs, ESTIMATED } from './timetable.js';
import christmasSnowflakeUrl from './christmas-snowflake.svg';

/* Theme toggle */
const themeToggle = document.querySelector('#theme-toggle');

function setThemeLabel(theme) {
  if (!themeToggle) return;
  const label = `Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`;
  themeToggle.setAttribute('aria-pressed', String(theme === 'dark'));
  themeToggle.setAttribute('aria-label', label);
  themeToggle.setAttribute('title', label);
}

themeToggle?.addEventListener('click', () => {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = theme;
  localStorage.setItem('theme', theme);
  setThemeLabel(theme);
});

if (themeToggle) {
  setThemeLabel(document.documentElement.dataset.theme);
}

/* Christmas mode */
const christmasModeKey = 'christmasMode';
const christmasRoot = document.documentElement;
const christmasModeEnabled = localStorage.getItem(christmasModeKey) !== 'false';

christmasRoot.style.setProperty('--christmas-snowflake-image', `url("${christmasSnowflakeUrl}")`);

if (christmasModeEnabled) {
  christmasRoot.dataset.christmas = 'true';
}

const homeHero = document.querySelector('#home.hero-bg');
let christmasSantaModule = null;
if (homeHero) {
  christmasSantaModule = import('./christmas-santa.js').catch((error) => {
    console.error('Could not load the Christmas Santa feature.', error);
    return null;
  });
}

if (homeHero) {
  const snowfall = document.createElement('div');
  snowfall.className = 'hero-snowfall';
  snowfall.setAttribute('aria-hidden', 'true');

  const snowflakes = [
    { depth: 'far', left: '5%', size: '5px', opacity: '0.34', blur: '0.7px', duration: '25s', delay: '-8s', drift: '12px', spin: '40deg' },
    { depth: 'far', left: '12%', size: '5px', opacity: '0.35', blur: '0.8px', duration: '27s', delay: '-13s', drift: '-14px', spin: '-50deg' },
    { depth: 'far', left: '18%', size: '6px', opacity: '0.3', blur: '0.9px', duration: '29s', delay: '-19s', drift: '-16px', spin: '-55deg' },
    { depth: 'far', left: '26%', size: '4px', opacity: '0.38', blur: '0.65px', duration: '26s', delay: '-16s', drift: '15px', spin: '58deg' },
    { depth: 'far', left: '32%', size: '4px', opacity: '0.4', blur: '0.6px', duration: '23s', delay: '-11s', drift: '20px', spin: '70deg' },
    { depth: 'far', left: '47%', size: '7px', opacity: '0.32', blur: '0.8px', duration: '31s', delay: '-22s', drift: '-11px', spin: '-45deg' },
    { depth: 'far', left: '55%', size: '5px', opacity: '0.34', blur: '0.75px', duration: '24s', delay: '-10s', drift: '17px', spin: '55deg' },
    { depth: 'far', left: '63%', size: '5px', opacity: '0.36', blur: '0.7px', duration: '26s', delay: '-15s', drift: '15px', spin: '65deg' },
    { depth: 'far', left: '71%', size: '5px', opacity: '0.33', blur: '0.85px', duration: '30s', delay: '-12s', drift: '-12px', spin: '-62deg' },
    { depth: 'far', left: '79%', size: '6px', opacity: '0.31', blur: '0.9px', duration: '28s', delay: '-6s', drift: '-18px', spin: '-60deg' },
    { depth: 'far', left: '94%', size: '4px', opacity: '0.4', blur: '0.6px', duration: '24s', delay: '-17s', drift: '13px', spin: '50deg' },
    { depth: 'mid', left: '11%', size: '12px', opacity: '0.58', blur: '0.25px', duration: '17s', delay: '-12s', drift: '28px', spin: '100deg' },
    { depth: 'mid', left: '4%', size: '11px', opacity: '0.61', blur: '0.25px', duration: '16s', delay: '-7s', drift: '-26px', spin: '-90deg' },
    { depth: 'mid', left: '26%', size: '10px', opacity: '0.64', blur: '0.2px', duration: '15s', delay: '-5s', drift: '-34px', spin: '-85deg' },
    { depth: 'mid', left: '35%', size: '13px', opacity: '0.59', blur: '0.2px', duration: '18s', delay: '-11s', drift: '31px', spin: '105deg' },
    { depth: 'mid', left: '42%', size: '14px', opacity: '0.6', blur: '0.15px', duration: '19s', delay: '-16s', drift: '24px', spin: '120deg' },
    { depth: 'mid', left: '58%', size: '11px', opacity: '0.66', blur: '0.2px', duration: '16s', delay: '-9s', drift: '-27px', spin: '-110deg' },
    { depth: 'mid', left: '73%', size: '13px', opacity: '0.57', blur: '0.3px', duration: '18s', delay: '-14s', drift: '32px', spin: '90deg' },
    { depth: 'mid', left: '81%', size: '12px', opacity: '0.6', blur: '0.25px', duration: '17s', delay: '-8s', drift: '-30px', spin: '-105deg' },
    { depth: 'mid', left: '89%', size: '10px', opacity: '0.63', blur: '0.2px', duration: '15s', delay: '-3s', drift: '-25px', spin: '-95deg' },
    { depth: 'mid', left: '96%', size: '12px', opacity: '0.6', blur: '0.3px', duration: '17s', delay: '-13s', drift: '27px', spin: '115deg' },
    { depth: 'near', left: '16%', size: '24px', opacity: '0.82', blur: '0px', duration: '10s', delay: '-4s', drift: '68px', spin: '145deg' },
    { depth: 'near', left: '3%', size: '21px', opacity: '0.85', blur: '0px', duration: '9s', delay: '-3s', drift: '-61px', spin: '-140deg' },
    { depth: 'near', left: '38%', size: '20px', opacity: '0.9', blur: '0px', duration: '8s', delay: '-7s', drift: '-58px', spin: '-130deg' },
    { depth: 'near', left: '53%', size: '23px', opacity: '0.84', blur: '0px', duration: '10s', delay: '-5s', drift: '55px', spin: '135deg' },
    { depth: 'near', left: '50%', size: '26px', opacity: '0.79', blur: '0.05px', duration: '11s', delay: '-8s', drift: '-52px', spin: '-165deg' },
    { depth: 'near', left: '67%', size: '28px', opacity: '0.76', blur: '0.1px', duration: '11s', delay: '-2s', drift: '48px', spin: '170deg' },
    { depth: 'near', left: '86%', size: '22px', opacity: '0.86', blur: '0px', duration: '9s', delay: '-6s', drift: '-72px', spin: '-155deg' },
    { depth: 'near', left: '97%', size: '20px', opacity: '0.83', blur: '0px', duration: '10s', delay: '-6s', drift: '64px', spin: '150deg' },
  ];

  snowflakes.forEach((flakeConfig) => {
    const flake = document.createElement('span');
    flake.className = `hero-snowflake hero-snowflake--${flakeConfig.depth}`;
    Object.entries(flakeConfig).forEach(([property, value]) => {
      if (property !== 'depth' && property !== 'left') {
        flake.style.setProperty(`--flake-${property}`, value);
      }
    });
    flake.style.left = flakeConfig.left;
    snowfall.append(flake);
  });

  homeHero.append(snowfall);
}

/* Christmas Mode sleigh flying across the home hero */
if (homeHero) {
  const deer = (x) => `<g transform="translate(${x} 0)">
    <path d="M8 34h26l6-12 8 2 1 5-8 2-5 13H12z" fill="#b7793e"/>
    <path d="M14 42 6 56m12-14 2 14m12-14 10 12m-6-13 14 8" stroke="#b7793e" stroke-width="3" stroke-linecap="round"/>
    <path d="M41 22 36 8m3 8-8-3m12 9 4-15m-2 8 8-4" stroke="#fde68a" stroke-width="2" fill="none" stroke-linecap="round"/>
  </g>`;
  const sleigh = document.createElement('div');
  sleigh.className = 'santa-sleigh';
  sleigh.setAttribute('aria-hidden', 'true');
  sleigh.innerHTML = `<svg viewBox="0 0 230 70">
    <path d="M66 38 Q110 52 150 36 T205 34" stroke="#fbbf24" stroke-width="1.5" fill="none"/>
    <circle cx="28" cy="27" r="13" fill="#166534"/>
    <circle cx="51" cy="24" r="11" fill="#dc2626"/>
    <circle cx="52" cy="14" r="7" fill="#fcd9b6"/>
    <path d="M45 16q7 16 14 0-7 4-14 0z" fill="#fff"/>
    <path d="M44 10q6-12 17-2z" fill="#dc2626"/><circle cx="62" cy="8" r="3" fill="#fff"/>
    <path d="M8 28q6 8 20 8h24q8 0 14-10 4 16-6 25H20Q8 46 8 28z" fill="#b91c1c" stroke="#fbbf24" stroke-width="2"/>
    <path d="M10 60h54q10 0 10-10M22 51v9m30-9v9" stroke="#fbbf24" stroke-width="3" fill="none" stroke-linecap="round"/>
    ${deer(95)}${deer(160)}
    <circle cx="209" cy="27" r="3" fill="#ef4444"/>
  </svg>`;
  homeHero.append(sleigh);
}

function renderChristmasShimmers() {
  const isHomePage = Boolean(document.querySelector('#home.hero-bg'));
  const sections = [...document.querySelectorAll(
    '#home.hero-bg, #features, #student-support, #about, main, header.hero-bg, footer:not([aria-hidden="true"])',
  )];
  const blockedSelector = 'h1, h2, h3, h4, p, a, button, input, textarea, select, label, svg, img, article, form, [role="button"], [role="status"], [class*="-card"], [class*="-panel"], [class*="-grid"], .search-box, .location-card, .student-resource, .panel, .card-3d, .faculty-group, .profile-section, .space-results, .space-search-panel, .christmas-greeting';

  sections.forEach((section) => {
    const bounds = section.getBoundingClientRect();
    if (bounds.width < 16 || bounds.height < 24) return;

    section.classList.add('christmas-shimmer-region');
    let layer = section.querySelector('.christmas-shimmer-layer');
    if (!layer) {
      layer = document.createElement('div');
      layer.className = 'christmas-shimmer-layer';
      layer.setAttribute('aria-hidden', 'true');
      section.append(layer);
    }
    layer.replaceChildren();

    const blocked = [...section.querySelectorAll(blockedSelector)]
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          left: rect.left - bounds.left,
          right: rect.right - bounds.left,
          top: rect.top - bounds.top,
          bottom: rect.bottom - bounds.top,
        };
      })
      .filter((rect) => rect.right > rect.left && rect.bottom > rect.top);

    if (section.tagName === 'FOOTER' && document.querySelector('.map-fab')) {
      blocked.push({
        left: bounds.width - 176,
        right: bounds.width,
        top: bounds.height - 84,
        bottom: bounds.height,
      });
    }

    const shimmerPositions = [];
    const count = Math.max(3, Math.min(6, Math.round(bounds.height / 160))) + (isHomePage ? 0 : 3);

    for (let index = 0; index < count; index += 1) {
      let candidate;
      for (let attempt = 0; attempt < 160; attempt += 1) {
        const size = 2.2 + Math.random() * 1.8;
        const x = 6 + Math.random() * Math.max(1, bounds.width - 12);
        const y = 12 + Math.random() * Math.max(1, bounds.height - 24);
        const sweptArea = {
          left: x - size / 2 - 2,
          right: x + size / 2 + 2,
          top: y - size / 2 - 12,
          bottom: y + size / 2 + 2,
        };
        const overlapsContent = blocked.some((rect) => (
          sweptArea.left < rect.right + 10
          && sweptArea.right > rect.left - 10
          && sweptArea.top < rect.bottom + 10
          && sweptArea.bottom > rect.top - 10
        ));
        const overlapsShimmer = shimmerPositions.some((position) => Math.hypot(position.x - x, position.y - y) < 34);

        if (!overlapsContent && !overlapsShimmer) {
          candidate = { x, y, size };
          break;
        }
      }

      if (!candidate) continue;

      const shimmer = document.createElement('span');
      shimmer.className = 'christmas-shimmer';
      shimmer.style.left = `${candidate.x}px`;
      shimmer.style.top = `${candidate.y}px`;
      shimmer.style.setProperty('--shimmer-size', `${candidate.size}px`);
      shimmer.style.setProperty('--shimmer-duration', `${8 + Math.random() * 8}s`);
      shimmer.style.setProperty('--shimmer-delay', `${-Math.random() * 12}s`);
      layer.append(shimmer);
      shimmerPositions.push(candidate);
    }

    if (section.matches('#home.hero-bg')) {
      const lowestShimmer = [...layer.querySelectorAll('.christmas-shimmer')]
        .sort((a, b) => parseFloat(b.style.top) - parseFloat(a.style.top))[0];
      lowestShimmer?.remove();
    }
  });
}

renderChristmasShimmers();
document.fonts.ready.then(renderChristmasShimmers);
let shimmerResizeTimer;
window.addEventListener('resize', () => {
  window.clearTimeout(shimmerResizeTimer);
  shimmerResizeTimer = window.setTimeout(renderChristmasShimmers, 160);
});

const christmasGreeting = document.createElement('div');
christmasGreeting.className = 'christmas-greeting';
christmasGreeting.setAttribute('role', 'status');
christmasGreeting.setAttribute('aria-live', 'polite');
christmasGreeting.setAttribute('aria-atomic', 'true');
christmasGreeting.setAttribute('aria-hidden', 'true');
christmasGreeting.innerHTML = '<span class="christmas-greeting-message">Happy holidays</span>';
if (homeHero) {
  homeHero.append(christmasGreeting);
  renderChristmasShimmers();
}

let christmasGreetingHideTimeout;
let christmasGreetingCleanupTimeout;

function showChristmasGreeting() {
  if (!homeHero) return;

  window.clearTimeout(christmasGreetingHideTimeout);
  window.clearTimeout(christmasGreetingCleanupTimeout);
  christmasGreeting.classList.remove('is-visible');
  christmasGreeting.setAttribute('aria-hidden', 'false');
  void christmasGreeting.offsetWidth;
  christmasGreeting.classList.add('is-visible');

  const enterDuration = 1100;
  christmasGreetingHideTimeout = window.setTimeout(() => {
    christmasGreeting.classList.remove('is-visible');
    const fadeDuration = 1100;
    christmasGreetingCleanupTimeout = window.setTimeout(() => {
      christmasGreeting.setAttribute('aria-hidden', 'true');
    }, fadeDuration);
  }, enterDuration + 1000);
}

if (christmasModeEnabled && homeHero) {
  showChristmasGreeting();
}

const christmasToggle = document.createElement('button');
christmasToggle.type = 'button';
christmasToggle.className = 'christmas-toggle';
christmasToggle.innerHTML = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M12 2v20M4.93 4.93l14.14 14.14M2 12h20M4.93 19.07 19.07 4.93" />
    <path d="m8 4 1 2m6 12 1 2M4 8l2 1m12 6 2 1m-2-12-1 2M9 18l-1 2M4 16l2-1m12-6 2-1" />
  </svg>
  <span class="christmas-toggle-label" aria-hidden="true">Christmas Mode</span>
`;

function updateChristmasToggle(enabled) {
  const label = enabled ? 'Deactivate Christmas Mode' : 'Activate Christmas Mode';
  christmasToggle.setAttribute('aria-pressed', String(enabled));
  christmasToggle.setAttribute('aria-label', label);
}

const christmasNav = document.querySelector('.campus-nav, .cinema-nav');
if (christmasNav) {
  const navActions = christmasNav.querySelector('.nav-actions');
  if (navActions) {
    navActions.append(christmasToggle);
  } else if (christmasNav.classList.contains('cinema-nav')) {
    const cinemaActions = document.createElement('div');
    cinemaActions.className = 'cinema-nav-actions';
    const cinemaLabel = christmasNav.querySelector('.cinema-nav-label');
    if (cinemaLabel) {
      cinemaLabel.replaceWith(cinemaActions);
      cinemaActions.append(cinemaLabel);
    } else {
      christmasNav.append(cinemaActions);
    }
    cinemaActions.append(christmasToggle);
  } else {
    const actions = document.createElement('div');
    actions.className = 'nav-actions flex items-center gap-1.5';
    const existingThemeToggle = christmasNav.querySelector('#theme-toggle');
    if (existingThemeToggle) {
      existingThemeToggle.replaceWith(actions);
      actions.append(existingThemeToggle);
    } else {
      christmasNav.querySelector('.nav-shell')?.append(actions);
    }
    actions.append(christmasToggle);
  }
}

if (homeHero) {
  const meetSantaButton = document.createElement('button');
  meetSantaButton.type = 'button';
  meetSantaButton.className = 'meet-santa-button';
  meetSantaButton.textContent = 'Meet Santa 🎅';
  meetSantaButton.setAttribute('aria-label', 'Meet Santa');
  meetSantaButton.addEventListener('click', async () => {
    if (meetSantaButton.disabled || christmasRoot.dataset.christmas !== 'true') return;
    meetSantaButton.disabled = true;

    // Start greeting playback during the user gesture so Chrome can authorize it.
    const audio = new Audio('/audio/santa-greeting.mp3');
    audio.preload = 'auto';
    audio.muted = true;
    audio.loop = true;
    let primingPromise;
    try {
      primingPromise = audio.play();
    } catch (error) {
      primingPromise = Promise.reject(error);
    }
    primingPromise.catch((error) => {
      console.error('Could not play the Santa greeting audio.', error);
    });

    const jingleAudio = new Audio('/audio/jingle-bells.mp3');
    jingleAudio.preload = 'auto';
    jingleAudio.loop = false;
    // Playback starts from the click. It is unmuted but silent until Santa enters.
    jingleAudio.volume = 0;
    let jinglePrimingPromise;
    try {
      jinglePrimingPromise = jingleAudio.play();
    } catch (error) {
      jinglePrimingPromise = Promise.reject(error);
    }
    jinglePrimingPromise.catch((error) => {
      console.error('Could not play the Santa jingle.', error);
    });

    const santaModule = await christmasSantaModule;
    if (!santaModule || christmasRoot.dataset.christmas !== 'true') {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      jingleAudio.pause();
      jingleAudio.removeAttribute('src');
      jingleAudio.load();
      meetSantaButton.disabled = false;
      return;
    }

    document.dispatchEvent(new CustomEvent('mits:meet-santa-request', {
      detail: { audio, primingPromise, jingleAudio, jinglePrimingPromise },
    }));
  });
  homeHero.append(meetSantaButton);
}

let christmasTransitionTimeout;
christmasToggle.addEventListener('click', () => {
  const enabled = christmasRoot.dataset.christmas !== 'true';
  christmasRoot.classList.add('christmas-theme-transition');
  if (enabled) {
    christmasRoot.dataset.christmas = 'true';
    localStorage.setItem(christmasModeKey, 'true');
    showChristmasGreeting();
  } else {
    delete christmasRoot.dataset.christmas;
    localStorage.setItem(christmasModeKey, 'false');
  }
  document.dispatchEvent(new CustomEvent('mits:christmas-mode-change', { detail: { enabled } }));
  updateChristmasToggle(enabled);
  window.clearTimeout(christmasTransitionTimeout);
  christmasTransitionTimeout = window.setTimeout(() => {
    christmasRoot.classList.remove('christmas-theme-transition');
  }, 450);
});

updateChristmasToggle(christmasModeEnabled);

/* Accent color picker */
const colorThemeToggle = document.querySelector('#color-theme-toggle');
const colorThemeMenu = document.querySelector('#color-theme-menu');
const colorThemeSwatches = document.querySelectorAll('[data-color-theme]');
const validBrandThemes = new Set([
  '#d21d25',
  '#6ad457',
  '#18d0f5',
  '#771cb8',
  '#960262',
  '#96022c',
  '#ff48a5',
]);
const darkTextBrandThemes = new Set(['#6ad457', '#18d0f5', '#ff48a5']);

function setBrandTheme(theme) {
  const root = document.documentElement;
  root.style.setProperty('--brand-accent', theme);
  if (darkTextBrandThemes.has(theme)) {
    root.dataset.accentContrast = 'dark';
  } else {
    delete root.dataset.accentContrast;
  }
  localStorage.setItem('brandColor', theme);
  colorThemeSwatches.forEach((swatch) => {
    swatch.setAttribute('aria-pressed', String(swatch.dataset.colorTheme === theme));
  });
}

if (colorThemeToggle && colorThemeMenu) {
  const savedBrandColor = localStorage.getItem('brandColor');
  const savedBrandTheme = savedBrandColor === 'gradient' ? '#ff48a5' : savedBrandColor;
  setBrandTheme(savedBrandTheme && validBrandThemes.has(savedBrandTheme) ? savedBrandTheme : '#d21d25');

  colorThemeToggle.addEventListener('click', () => {
    const isExpanded = colorThemeToggle.getAttribute('aria-expanded') === 'true';
    colorThemeToggle.setAttribute('aria-expanded', String(!isExpanded));
    colorThemeMenu.hidden = isExpanded;
  });

  colorThemeSwatches.forEach((swatch) => {
    swatch.addEventListener('click', () => {
      const theme = swatch.dataset.colorTheme;
      if (theme && validBrandThemes.has(theme)) {
        setBrandTheme(theme);
        colorThemeMenu.hidden = true;
        colorThemeToggle.setAttribute('aria-expanded', 'false');
      }
    });
  });

  document.addEventListener('click', (event) => {
    if (!colorThemeMenu.contains(event.target) && !colorThemeToggle.contains(event.target)) {
      colorThemeMenu.hidden = true;
      colorThemeToggle.setAttribute('aria-expanded', 'false');
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !colorThemeMenu.hidden) {
      colorThemeMenu.hidden = true;
      colorThemeToggle.setAttribute('aria-expanded', 'false');
      colorThemeToggle.focus();
    }
  });
}

/* Clear data left by the old browser-only sign-in */
Object.keys(localStorage).filter((key) => key.startsWith('profile.')).forEach((key) => localStorage.removeItem(key));

/* Search */
const campusSearch = document.querySelector('#campus-search');
const searchStatus = document.querySelector('#search-status');
const searchableItems = [...document.querySelectorAll('[data-searchable]')];

function runSearch(query) {
  const q = query.trim().toLocaleLowerCase();
  let visibleCount = 0;

  searchableItems.forEach((item) => {
    const matches = !q || item.textContent.toLocaleLowerCase().includes(q);
    item.hidden = !matches;
    visibleCount += Number(matches);
  });

  if (searchStatus) {
    searchStatus.textContent = q
      ? `${visibleCount} matching ${visibleCount === 1 ? 'result' : 'results'}`
      : '';
  }
}

campusSearch?.addEventListener('input', () => runSearch(campusSearch.value));

/* Search on classroom and lab directory pages */
const placeSearch = document.querySelector('#space-search');
const placeItems = [...document.querySelectorAll('[data-place]')];
const placeResultsStatus = document.querySelector('#space-results-status');
const placeEmptyState = document.querySelector('#space-empty');
const placeContent = document.querySelector('#space-content');
const placeLabel = placeContent?.dataset.placeLabel || 'result';

function filterPlaces() {
  const query = placeSearch?.value.trim().toLocaleLowerCase() || '';
  let visibleCount = 0;

  placeItems.forEach((item) => {
    const searchText = `${item.textContent} ${item.dataset.search || ''}`.toLocaleLowerCase();
    const matches = searchText.includes(query);
    item.hidden = !matches;
    visibleCount += Number(matches);
  });

  if (placeResultsStatus) {
    placeResultsStatus.textContent = visibleCount
      ? `Showing ${visibleCount} ${placeLabel}${visibleCount === 1 ? '' : 's'}`
      : `No ${placeLabel}s found`;
  }
  if (placeEmptyState) placeEmptyState.hidden = visibleCount > 0;
}

placeSearch?.addEventListener('input', filterPlaces);

/* Show where each teacher is, refreshed every minute */
const teachers = [...document.querySelectorAll('[data-faculty-member]')].map((member) => {
  const room = document.createElement('p');
  room.className = 'faculty-room';
  member.querySelector('div')?.append(room);

  // Tap a teacher to reveal the map button.
  const heading = member.querySelector('h3');
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'faculty-toggle';
  toggle.textContent = heading.textContent.trim();
  toggle.setAttribute('aria-expanded', 'false');
  heading.replaceChildren(toggle);
  const mapLink = document.createElement('a');
  mapLink.href = '3d-map.html';
  mapLink.className = 'faculty-map';
  mapLink.textContent = 'Go to map';
  mapLink.hidden = true;
  member.querySelector('div').append(mapLink);
  member.addEventListener('click', (event) => {
    if (event.target.closest('a')) return;
    mapLink.hidden = !mapLink.hidden;
    toggle.setAttribute('aria-expanded', String(!mapLink.hidden));
  });
  return [member.querySelector('h3')?.textContent.trim(), room];
});
const showRooms = () => teachers.forEach(([name, room]) => { room.textContent = whereIs(name); });
showRooms();
if (ESTIMATED && teachers.length) {
  const note = Object.assign(document.createElement('p'), { className: 'times-note', textContent: 'Live rooms use estimated period times.' });
  document.querySelector('[data-faculty-member]').closest('.faculty-group').before(note);
}
window.setInterval(showRooms, 60_000);

/* Shareable classroom and lab destinations */
const placeCards = [...document.querySelectorAll('[data-place][data-place-id]')];
const placeQuery = new URLSearchParams(window.location.search);
const directPlaceId = placeQuery.get('place');

function setPlaceShareStatus(card, message) {
  const status = card.querySelector('[data-share-status]');
  if (status) status.textContent = message;
}

async function copyShareLink(card, url) {
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    const input = document.createElement('textarea');
    input.value = url;
    input.setAttribute('readonly', '');
    input.style.position = 'fixed';
    input.style.opacity = '0';
    document.body.append(input);
    input.select();
    document.execCommand('copy');
    input.remove();
  }
  setPlaceShareStatus(card, 'Link copied');
  window.setTimeout(() => setPlaceShareStatus(card, ''), 3000);
}

placeCards.forEach((card) => {
  const shareButton = card.querySelector('[data-share-place]');
  shareButton?.addEventListener('click', async () => {
    const pageUrl = new URL(window.location.pathname, window.location.origin);
    pageUrl.searchParams.set('place', card.dataset.placeId);
    const shareData = {
      title: `${card.dataset.placeName} | MITS Kochi`,
      text: `View ${card.dataset.placeName} on the MITS campus map.`,
      url: pageUrl.toString(),
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
        setPlaceShareStatus(card, 'Shared');
      } catch (error) {
        if (error?.name !== 'AbortError') await copyShareLink(card, pageUrl.toString());
      }
    } else {
      await copyShareLink(card, pageUrl.toString());
    }
  });
});

if (directPlaceId) {
  const matchedCard = placeCards.find((card) => card.dataset.placeId === directPlaceId);
  if (matchedCard) {
    placeCards.forEach((card) => {
      card.hidden = card !== matchedCard;
    });
    if (placeResultsStatus) placeResultsStatus.textContent = `Showing 1 ${placeLabel}`;
    window.setTimeout(() => {
      matchedCard.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        block: 'start',
      });
      matchedCard.classList.add('is-direct-link');
    }, 1100);
  }
}

/* Academic Team directory filters */
const facultySearch = document.querySelector('#faculty-search');
const departmentFilter = document.querySelector('#department-filter');
const facultyGroups = [...document.querySelectorAll('[data-faculty-group]')];
const facultyResultsStatus = document.querySelector('#faculty-results-status');
const facultyEmptyState = document.querySelector('#faculty-empty');

function filterFaculty() {
  const query = facultySearch?.value.trim().toLocaleLowerCase() || '';
  const department = departmentFilter?.value || '';
  let visibleCount = 0;

  facultyGroups.forEach((group) => {
    const departmentMatches = !department || group.dataset.facultyGroup === department;
    const members = [...group.querySelectorAll('[data-faculty-member]')];
    let groupCount = 0;

    members.forEach((member) => {
      const matches = departmentMatches && member.textContent.toLocaleLowerCase().includes(query);
      member.hidden = !matches;
      groupCount += Number(matches);
    });

    group.hidden = groupCount === 0;
    visibleCount += groupCount;
  });

  if (facultyResultsStatus) {
    facultyResultsStatus.textContent = `Showing ${visibleCount} ${visibleCount === 1 ? 'listing' : 'listings'}`;
  }
  if (facultyEmptyState) facultyEmptyState.hidden = visibleCount > 0;
}

facultySearch?.addEventListener('input', filterFaculty);
departmentFilter?.addEventListener('change', filterFaculty);

/* Nav shadow */
const nav = document.querySelector('nav');
function updateNav() {
  if (!nav) return;
  nav.classList.toggle('scrolled', window.scrollY > 24);
}
window.addEventListener('scroll', updateNav, { passive: true });
updateNav();

/* Keep the numbered wayfinding stops in sync with the current section */
const routeLinks = [...document.querySelectorAll('.route-link')];
const routeObserver = new IntersectionObserver(
  (entries) => {
    const current = entries.find((entry) => entry.isIntersecting);
    if (!current) return;

    routeLinks.forEach((link) => {
      if (link.hash === `#${current.target.id}`) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  },
  { rootMargin: '-38% 0px -52% 0px', threshold: 0 }
);
document.querySelectorAll('#home, #explore, #features, #student-support').forEach((section) => routeObserver.observe(section));

/* Scroll reveals */
const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        if (entry.target.matches('.pixel-reveal')) animatePixels(entry.target);
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
);
document.querySelectorAll('.reveal').forEach((el) => revealObserver.observe(el));

/* Pixel assembly for key headings as they enter the viewport */
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Give each place finder a short animated entrance before showing its directory. */
const placeLoader = document.querySelector('#space-loader');

if (placeLoader && placeContent) {
  const showPlaces = () => {
    placeLoader.hidden = true;
    placeContent.hidden = false;
    placeContent.classList.add('is-ready');
    renderChristmasShimmers();
  };

  if (reducedMotion) {
    showPlaces();
  } else {
    window.setTimeout(() => {
      placeLoader.classList.add('is-leaving');
      window.setTimeout(showPlaces, 380);
    }, 1050);
  }
}

function animatePixels(heading) {
  if (reducedMotion) return;

  const bounds = heading.getBoundingClientRect();
  const pixelLayer = document.createElement('span');
  pixelLayer.className = 'pixel-layer';
  pixelLayer.setAttribute('aria-hidden', 'true');

  const count = Math.min(72, Math.max(32, Math.round(bounds.width * bounds.height / 1900)));
  for (let index = 0; index < count; index += 1) {
    const pixel = document.createElement('span');
    const endX = Math.random() * 100;
    const endY = Math.random() * 100;
    pixel.className = 'pixel';
    pixel.style.setProperty('--x', `${endX}%`);
    pixel.style.setProperty('--y', `${endY}%`);
    pixel.style.setProperty('--start-x', `${(Math.random() - 0.5) * 180}px`);
    pixel.style.setProperty('--start-y', `${(Math.random() - 0.5) * 100}px`);
    pixel.style.setProperty('--delay', `${Math.random() * 360}ms`);
    pixelLayer.append(pixel);
  }

  heading.append(pixelLayer);
  window.setTimeout(() => pixelLayer.remove(), 1250);
}

/* Smooth anchors */
document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener('click', (e) => {
    const id = link.getAttribute('href');
    if (!id || id === '#' || id === '#explore') return;
    const target = document.querySelector(id);
    if (target) {
      e.preventDefault();
      const top = target.getBoundingClientRect().top + window.scrollY - 70;
      window.scrollTo({ top, behavior: 'smooth' });
    }
  });
});

/* Made by: load the developers and their pictures live from GitHub */
const makerGrid = document.querySelector('.maker-grid');
if (makerGrid) {
  const github = async (path) => {
    const response = await fetch(`https://api.github.com/${path}`);
    if (!response.ok) throw new Error(`GitHub ${response.status}`);
    return response.json();
  };
  // Names already on the page are used when a GitHub profile has no name.
  const known = new Map([...makerGrid.querySelectorAll('.maker')].map((card) => [
    card.getAttribute('href').split('/').pop().toLowerCase(),
    card.querySelector('strong').textContent,
  ]));
  const makerCard = ({ login, name, avatar_url: avatar }) => {
    const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);
    const card = el('a', { className: 'maker', href: `https://github.com/${encodeURIComponent(login)}`, target: '_blank', rel: 'noopener noreferrer' });
    const photo = el('span', { className: 'maker-photo', textContent: login[0].toUpperCase() });
    photo.append(el('img', { src: avatar, alt: '', onerror() { this.remove(); } }));
    const text = el('span');
    text.append(el('strong', { textContent: name || known.get(login.toLowerCase()) || login }), el('small', { textContent: `@${login}` }));
    card.append(photo, text);
    return card;
  };
  // Commits and lines per person, as on GitHub. GitHub answers 202 while it is still counting, so retry.
  const showLines = async (attempt = 1) => {
    const response = await fetch('https://api.github.com/repos/tossdace/mits.map/stats/contributors');
    if (response.status === 202 && attempt < 4) {
      window.setTimeout(() => showLines(attempt + 1).catch(() => {}), 3000);
      return;
    }
    if (response.status !== 200) return;
    for (const { author, total, weeks } of await response.json()) {
      const card = makerGrid.querySelector(`.maker[href$="/${author?.login}"]`);
      if (!card) continue;
      const sum = (key) => weeks.reduce((count, week) => count + week[key], 0).toLocaleString('en-US');
      const part = (textContent, className = '') => Object.assign(document.createElement('span'), { textContent, className });
      const stats = Object.assign(document.createElement('small'), { className: 'maker-stats' });
      stats.append(part(`${total} ${total === 1 ? 'commit' : 'commits'}`), part(`${sum('a')} ++`, 'maker-added'), part(`${sum('d')} --`, 'maker-removed'));
      card.querySelector('strong').parentElement.append(stats);
    }
  };
  github('repos/tossdace/mits.map/contributors')
    .then((people) => Promise.all(people
      .filter((person) => person.type === 'User')
      .map((person) => github(`users/${person.login}`).catch(() => person))))
    .then((people) => { if (people.length) makerGrid.replaceChildren(...people.map(makerCard)); })
    .then(() => showLines())
    .catch(() => {}); // GitHub unreachable or rate limited: keep the built-in list.
}

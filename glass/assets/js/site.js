import { CONFIG } from './config.js';

const $ = (selector, root = document) => root.querySelector(selector);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const SERVER_ADDRESS = String(CONFIG.serverAddress || 'yarsite.duckdns.org').trim().replace(/^https?:\/\//i, '').replace(/\/$/, '');
const STATUS_ADDRESSES = [SERVER_ADDRESS, ...(CONFIG.statusFallbackAddresses || [])]
  .map((value) => String(value || '').trim().replace(/^https?:\/\//i, '').replace(/\/$/, ''))
  .filter((value, index, list) => value && list.indexOf(value) === index);

// Header and mobile navigation.
const header = $('.site-header');
const updateHeader = () => header?.classList.toggle('scrolled', window.scrollY > 12);
updateHeader();
window.addEventListener('scroll', updateHeader, { passive: true });

const menuToggle = $('#menuToggle');
const navLinks = $('#navLinks');
if (menuToggle && navLinks) {
  menuToggle.addEventListener('click', () => {
    const opened = navLinks.classList.toggle('open');
    menuToggle.setAttribute('aria-expanded', String(opened));
    menuToggle.setAttribute('aria-label', opened ? 'Закрыть меню' : 'Открыть меню');
  });
  navLinks.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
    navLinks.classList.remove('open');
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'Открыть меню');
  }));
  document.addEventListener('click', (event) => {
    if (!navLinks.contains(event.target) && !menuToggle.contains(event.target)) {
      navLinks.classList.remove('open');
      menuToggle.setAttribute('aria-expanded', 'false');
    }
  });
}

// Smooth entrance animations while scrolling.
const revealElements = document.querySelectorAll('.reveal');
let revealObserver = null;
if ('IntersectionObserver' in window && !reducedMotion) {
  revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -36px 0px' });
  revealElements.forEach((element) => revealObserver.observe(element));
} else {
  revealElements.forEach((element) => element.classList.add('visible'));
}
function observeReveal(element) {
  if (revealObserver) revealObserver.observe(element);
  else element.classList.add('visible');
}

// Toast and IP copying.
const toast = $('#toast');
const toastText = $('#toastText');
let toastTimer;
function showToast(message) {
  if (!toast || !toastText) return;
  toastText.textContent = message;
  toast.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('show'), 2400);
}
async function copyServerAddress() {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(SERVER_ADDRESS);
    } else {
      const field = document.createElement('textarea');
      field.value = SERVER_ADDRESS;
      field.setAttribute('readonly', '');
      field.style.position = 'fixed';
      field.style.opacity = '0';
      document.body.appendChild(field);
      field.select();
      const success = document.execCommand('copy');
      field.remove();
      if (!success) throw new Error('Clipboard unavailable');
    }
    showToast('IP скопирован');
  } catch (error) {
    console.error('Clipboard error:', error);
    showToast('Не удалось скопировать IP');
  }
}
document.querySelectorAll('[data-copy-ip]').forEach((button) => {
  button.addEventListener('click', copyServerAddress);
});
const heroAddress = $('#heroAddress');
if (heroAddress) heroAddress.textContent = SERVER_ADDRESS;
const mapLink = $('#mapLink');
if (mapLink) mapLink.href = CONFIG.squaremapUrl || 'http://yarsite.duckdns.org/';
const year = $('#year');
if (year) year.textContent = String(new Date().getFullYear());

// Server status. An API error is never presented as a confirmed offline state.
const statusTitle = $('#statusTitle');
const statusSubtitle = $('#statusSubtitle');
const statusLight = $('#statusLight');
const onlineCount = $('#onlineCount');
const maxPlayers = $('#maxPlayers');
const playerList = $('#playerList');
const refreshButton = $('#refreshStatus');
const themeColorMeta = $('#themeColorMeta');
const navStatusText = $('#navStatusText');
const footerStatusText = $('#footerStatusText');
let checkingStatus = false;
let currentStatus = 'checking';

function updateStatusLabels(state) {
  const labels = {
    online: 'Онлайн',
    offline: 'Офлайн',
    checking: 'Проверяем',
    unknown: 'Недоступен'
  };
  const label = labels[state] || labels.unknown;
  if (navStatusText) navStatusText.textContent = label;
  if (footerStatusText) footerStatusText.textContent = label;
  const nav = $('#navServerState');
  if (nav) nav.dataset.state = state;
  document.body.classList.remove('server-online', 'server-offline', 'server-checking', 'server-unknown');
  document.body.classList.add(`server-${state}`);
  if (themeColorMeta) themeColorMeta.content = '#f5f5f7';
}

function renderPlayers(players, state) {
  if (!playerList) return;
  playerList.replaceChildren();
  const validPlayers = Array.isArray(players) ? players : [];
  const names = validPlayers.map((player) => {
    if (typeof player === 'string') return player;
    return player?.name_clean || player?.name_raw || player?.name || '';
  }).filter(Boolean).slice(0, 18);
  if (names.length) {
    names.forEach((name) => {
      const tag = document.createElement('span');
      tag.className = 'player-tag';
      tag.textContent = name;
      playerList.appendChild(tag);
    });
    return;
  }
  const empty = document.createElement('span');
  empty.className = 'player-empty';
  empty.textContent = state === 'offline' ? 'Сейчас сервер недоступен' : state === 'online' ? 'Пока никто не играет' : 'Имена появятся здесь';
  playerList.appendChild(empty);
}

function setStatus(state, title, subtitle) {
  currentStatus = state;
  updateStatusLabels(state);
  if (statusTitle) statusTitle.textContent = title;
  if (statusSubtitle) statusSubtitle.textContent = subtitle;
  if (statusLight) statusLight.dataset.state = state;
}

async function fetchJSON(url) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: controller.signal
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    window.clearTimeout(timer);
  }
}

async function requestStatus(address) {
  const encoded = encodeURIComponent(address);
  try {
    const data = await fetchJSON(`https://api.mcstatus.io/v2/status/java/${encoded}?query=false`);
    return {
      online: data.online === true,
      players: data.players || {},
      version: data.version?.name_clean || data.version?.name || 'Minecraft Java'
    };
  } catch (primaryError) {
    const data = await fetchJSON(`https://api.mcsrvstat.us/3/${encoded}`);
    return {
      online: data.online === true,
      players: data.players || {},
      version: data.version || 'Minecraft Java'
    };
  }
}
async function updateServerStatus() {
  if (checkingStatus) return;
  checkingStatus = true;
  refreshButton?.classList.add('loading');
  if (currentStatus === 'checking') setStatus('checking', 'Проверяем сервер…', 'Minecraft · 1.20.1');

  let firstSuccessfulReply = null;
  let onlineReply = null;
  for (const address of STATUS_ADDRESSES) {
    try {
      const data = await requestStatus(address);
      if (!firstSuccessfulReply) firstSuccessfulReply = data;
      if (data.online) {
        onlineReply = data;
        break;
      }
    } catch (error) {
      console.warn(`Status check failed for ${address}:`, error);
    }
  }

  const result = onlineReply || firstSuccessfulReply;
  if (result) {
    const isOnline = result.online === true;
    const count = Number(result.players?.online ?? 0);
    const maximum = Number(result.players?.max ?? 0);
    if (onlineCount) onlineCount.textContent = String(Number.isFinite(count) ? count : 0);
    if (maxPlayers) maxPlayers.textContent = Number.isFinite(maximum) && maximum > 0 ? String(maximum) : '—';
    renderPlayers(isOnline ? (result.players?.list || []) : [], isOnline ? 'online' : 'offline');
    if (isOnline) {
      setStatus('online', 'Сервер онлайн', 'GlassMine ждёт тебя');
    } else {
      setStatus('offline', 'Сервер выключен', 'До встречи в игре');
    }
  } else {
    if (onlineCount) onlineCount.textContent = '—';
    if (maxPlayers) maxPlayers.textContent = '—';
    renderPlayers([], 'unknown');
    setStatus('unknown', 'Статус временно недоступен', 'Попробуй обновить немного позже');
  }

  checkingStatus = false;
  refreshButton?.classList.remove('loading');
}
refreshButton?.addEventListener('click', updateServerStatus);
updateServerStatus();
window.setInterval(updateServerStatus, Math.max(45_000, Number(CONFIG.statusRefreshMs) || 60_000));

// Gallery: reads image files and folder names from the public GitHub repository.
function findRepository() {
  const options = CONFIG.gallery || {};
  if (options.owner && options.repo) return options;
  const hostname = window.location.hostname;
  if (!hostname.endsWith('.github.io')) return null;
  const owner = hostname.slice(0, -'.github.io'.length);
  const path = window.location.pathname.split('/').filter(Boolean);
  const repo = path.length ? decodeURIComponent(path[0]) : `${owner}.github.io`;
  return { ...options, owner, repo };
}
function encodeGitPath(path) {
  return path.split('/').map((part) => encodeURIComponent(part)).join('/');
}
function categoryName(path) {
  return path.split('/').filter(Boolean).map((part) => {
    const value = decodeURIComponent(part).replace(/[-_]+/g, ' ');
    return value.charAt(0).toLocaleUpperCase('ru-RU') + value.slice(1);
  }).join(' / ');
}
function setupLightbox() {
  const layer = $('#galleryLightbox');
  const image = $('#lightboxImage');
  const caption = $('#lightboxCaption');
  const closeButton = $('#lightboxClose');
  const close = () => {
    layer?.classList.remove('open');
    layer?.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('lightbox-open');
    image?.removeAttribute('src');
  };
  const open = (item) => {
    if (!layer || !image || !caption) return;
    image.src = item.url;
    image.alt = item.title;
    caption.textContent = item.title;
    layer.classList.add('open');
    layer.setAttribute('aria-hidden', 'false');
    document.body.classList.add('lightbox-open');
  };
  closeButton?.addEventListener('click', close);
  layer?.addEventListener('click', (event) => { if (event.target === layer) close(); });
  window.addEventListener('keydown', (event) => { if (event.key === 'Escape') close(); });
  return open;
}
function createGalleryCard(item, openImage) {
  const button = document.createElement('button');
  button.className = 'gallery-card reveal';
  button.dataset.category = item.category;
  button.type = 'button';
  button.setAttribute('aria-label', `Открыть ${item.title}`);
  const image = document.createElement('img');
  image.src = item.url;
  image.alt = item.title;
  image.loading = 'lazy';
  image.decoding = 'async';
  const shade = document.createElement('span');
  shade.className = 'gallery-card-shade';
  const meta = document.createElement('span');
  meta.className = 'gallery-card-meta';
  const title = document.createElement('strong');
  title.textContent = item.title;
  const category = document.createElement('small');
  category.textContent = item.category;
  meta.append(title, category);
  button.append(image, shade, meta);
  button.addEventListener('click', () => openImage(item));
  return button;
}
async function loadGallery() {
  const grid = $('#galleryGrid');
  const filters = $('#galleryFilters');
  if (!grid || !filters) return;
  const openImage = setupLightbox();
  const repo = findRepository();
  if (!repo?.owner || !repo?.repo) {
    grid.innerHTML = '<div class="gallery-empty">Галерея скоро пополнится.</div>';
    return;
  }
  const branch = repo.branch || 'main';
  const directory = String(repo.directory || 'media').replace(/^\/+|\/+$/g, '');
  try {
    const api = `https://api.github.com/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`;
    const response = await fetch(api, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
    if (!response.ok) throw new Error(`GitHub API ${response.status}`);
    const payload = await response.json();
    const allowed = /\.(png|jpe?g|webp|gif|avif)$/i;
    const files = (payload.tree || []).filter((entry) => entry.type === 'blob' && entry.path.startsWith(`${directory}/`) && allowed.test(entry.path)).map((entry) => {
      const relative = entry.path.slice(directory.length + 1);
      const parts = relative.split('/');
      const filename = parts.pop();
      const categoryPath = parts.join('/');
      const category = categoryPath ? categoryName(categoryPath) : 'Общее';
      const title = filename.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
      const url = `https://raw.githubusercontent.com/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.repo)}/${encodeGitPath(branch)}/${encodeGitPath(entry.path)}`;
      return { title, category, url };
    }).sort((a, b) => a.category.localeCompare(b.category, 'ru') || a.title.localeCompare(b.title, 'ru'));

    if (!files.length) {
      grid.innerHTML = '<div class="gallery-empty">Первые кадры GlassMine скоро появятся здесь.</div>';
      return;
    }
    const categories = ['Все', ...new Set(files.map((item) => item.category))];
    filters.replaceChildren();
    let active = 'Все';
    categories.forEach((category, index) => {
      const filter = document.createElement('button');
      filter.type = 'button';
      filter.className = `gallery-filter${index === 0 ? ' active' : ''}`;
      filter.textContent = category;
      filter.addEventListener('click', () => {
        active = category;
        filters.querySelectorAll('.gallery-filter').forEach((item) => item.classList.toggle('active', item === filter));
        grid.querySelectorAll('.gallery-card').forEach((card) => {
          card.hidden = active !== 'Все' && card.dataset.category !== active;
        });
      });
      filters.appendChild(filter);
    });
    const cards = files.map((item) => createGalleryCard(item, openImage));
    grid.replaceChildren(...cards);
    cards.forEach(observeReveal);
  } catch (error) {
    console.warn('Gallery unavailable:', error);
    grid.innerHTML = '<div class="gallery-empty">Галерея скоро пополнится.</div>';
  }
}
loadGallery();


// A rare, playful mouse easter egg. All effects are visual and reversible:
// buttons remain clickable, and the site's actual markup/styles are never removed.
(function setupMischief() {
  if (reducedMotion) return;
  const layer = $('#mischiefLayer');
  const mouse = $('#mischiefMouse');
  const phrase = $('#mischiefPhrase');
  if (!layer || !mouse || !phrase) return;

  const finePointer = window.matchMedia('(pointer: fine)').matches;
  let active = false;
  let escaping = false;
  let frame = 0;
  let x = -180;
  let y = -120;
  let targetX = -180;
  let targetY = -120;
  let cursorChaseUntil = 0;
  let lastPointer = { x: window.innerWidth * 0.7, y: window.innerHeight * 0.65 };
  let lastSurprise = 0;
  const firedMilestones = new Set();
  const random = (min, max) => min + Math.random() * (max - min);

  function animateMouse() {
    if (!active) { frame = 0; return; }
    x += (targetX - x) * 0.22;
    y += (targetY - y) * 0.22;
    mouse.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
    frame = window.requestAnimationFrame(animateMouse);
  }

  function moveTarget(nextX, nextY) {
    targetX = nextX;
    targetY = nextY;
    if (!frame && active) frame = window.requestAnimationFrame(animateMouse);
  }

  function addCodeBits(startX, startY) {
    const snippets = ['</div>', '</a>', '{ }', 'class="glassmine"', '</button>'];
    const count = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < count; i += 1) {
      const bit = document.createElement('span');
      bit.className = 'mischief-code';
      bit.textContent = snippets[Math.floor(Math.random() * snippets.length)];
      bit.style.left = `${Math.max(4, Math.min(window.innerWidth - 125, startX + random(-18, 30)))}px`;
      bit.style.top = `${Math.max(8, Math.min(window.innerHeight - 28, startY + random(-8, 24)))}px`;
      layer.appendChild(bit);
      window.setTimeout(() => bit.remove(), 1000);
    }
  }

  function stealOneLetter() {
    const candidates = [...document.querySelectorAll('.hero h1, .section-heading h2, .gallery-heading h2, .join-heading h2, .closing-section h2')];
    const host = candidates.find((element) => element.textContent.trim().length > 4);
    if (!host) return;
    const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (/[A-Za-zА-Яа-яЁё]/.test(node.nodeValue || '')) nodes.push(node);
    }
    if (!nodes.length) return;
    const node = nodes[Math.floor(Math.random() * nodes.length)];
    const value = node.nodeValue || '';
    const matches = [...value.matchAll(/[A-Za-zА-Яа-яЁё]/g)];
    if (!matches.length) return;
    const chosen = matches[Math.floor(Math.random() * matches.length)];
    const index = chosen.index;
    const char = value[index];
    const holder = document.createElement('span');
    holder.className = 'mischief-letter taken';
    holder.textContent = char;
    const before = document.createTextNode(value.slice(0, index));
    const after = document.createTextNode(value.slice(index + 1));
    const fragment = document.createDocumentFragment();
    if (before.nodeValue) fragment.appendChild(before);
    fragment.appendChild(holder);
    if (after.nodeValue) fragment.appendChild(after);
    node.parentNode?.replaceChild(fragment, node);

    const rect = holder.getBoundingClientRect();
    const flying = document.createElement('span');
    flying.className = 'mischief-flying-letter';
    flying.textContent = char;
    const targetX = Math.max(-40, Math.min(window.innerWidth, x + 24));
    const targetY = Math.max(-40, Math.min(window.innerHeight, y + 12));
    flying.style.left = `${rect.left}px`;
    flying.style.top = `${rect.top}px`;
    flying.style.fontFamily = getComputedStyle(holder.parentElement || host).fontFamily;
    flying.style.fontSize = getComputedStyle(holder.parentElement || host).fontSize;
    flying.style.setProperty('--letter-dx', `${targetX - rect.left}px`);
    flying.style.setProperty('--letter-dy', `${targetY - rect.top}px`);
    layer.appendChild(flying);
    window.setTimeout(() => {
      holder.replaceWith(document.createTextNode(char));
      flying.remove();
    }, 980);
  }

  function glitchAControl() {
    const candidates = [
      $('.hero-actions [data-copy-ip]'),
      $('.join-step [data-copy-ip]'),
      $('.map-card'),
      $('.closing-section [data-copy-ip]')
    ].filter(Boolean);
    if (!candidates.length) return;
    const item = candidates[Math.floor(Math.random() * candidates.length)];
    item.classList.add('stolen-by-mouse');
    window.setTimeout(() => item.classList.remove('stolen-by-mouse'), 1450);
  }

  function brieflyUnstyleAFragment() {
    const candidates = [...document.querySelectorAll('.feature-card, .gallery-heading, .join-step')];
    if (!candidates.length) return;
    const item = candidates[Math.floor(Math.random() * candidates.length)];
    item.classList.add('raw-html-glitch');
    window.setTimeout(() => item.classList.remove('raw-html-glitch'), 1250);
  }

  function finish() {
    active = false;
    escaping = false;
    mouse.classList.remove('visible', 'running');
    phrase.classList.remove('show');
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
    mouse.style.transform = 'translate3d(-180px, -120px, 0)';
  }

  function runMischief(origin = null) {
    const now = Date.now();
    if (active || document.visibilityState !== 'visible' || now - lastSurprise < 9000) return;
    lastSurprise = now;
    active = true;
    escaping = false;

    const startY = origin?.y ?? Math.min(window.innerHeight - 90, Math.max(100, window.innerHeight * random(.48, .72)));
    const phraseY = Math.min(window.innerHeight - 140, Math.max(84, window.innerHeight * .17));
    const phraseX = Math.max(160, Math.min(window.innerWidth - 160, window.innerWidth * .5));
    x = -110;
    y = startY;
    moveTarget(phraseX - 42, phraseY + 18);
    mouse.classList.add('visible', 'running');
    phrase.classList.remove('show');
    // Restart the short drop animation reliably.
    void phrase.offsetWidth;
    phrase.classList.add('show');
    if (!frame) frame = window.requestAnimationFrame(animateMouse);

    window.setTimeout(() => {
      if (!active) return;
      addCodeBits(x + 25, y + 18);
      if (Math.random() < .62) stealOneLetter();
      if (Math.random() < .48) glitchAControl();
      if (Math.random() < .32) brieflyUnstyleAFragment();
      cursorChaseUntil = Date.now() + 430;
    }, 460);

    window.setTimeout(() => {
      if (!active) return;
      escaping = true;
      moveTarget(window.innerWidth + 125, Math.max(-30, y - random(35, 115)));
      addCodeBits(x + 25, y + 18);
    }, 1120);
    window.setTimeout(finish, 2250);
  }

  window.addEventListener('pointermove', (event) => {
    lastPointer = { x: event.clientX, y: event.clientY };
    if (active && !escaping && Date.now() < cursorChaseUntil) {
      moveTarget(event.clientX - 34, event.clientY - 30);
    }
  }, { passive: true });

  // Surprise appearances can be triggered by scrolling on desktop and mobile.
  let scrollQueued = false;
  window.addEventListener('scroll', () => {
    if (scrollQueued) return;
    scrollQueued = true;
    window.requestAnimationFrame(() => {
      scrollQueued = false;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const progress = window.scrollY / maxScroll;
      [0.29, 0.69].forEach((mark, index) => {
        if (progress >= mark && !firedMilestones.has(index)) {
          firedMilestones.add(index);
          if (Math.random() < .88) runMischief({ x: lastPointer.x, y: lastPointer.y || window.innerHeight * .65 });
        }
      });
    });
  }, { passive: true });

  // A second, less predictable appearance during a longer visit.
  function scheduleUnexpectedRun() {
    window.setTimeout(() => {
      if (!document.hidden && Math.random() < .78) runMischief(lastPointer);
      scheduleUnexpectedRun();
    }, random(34000, 59000));
  }
  scheduleUnexpectedRun();
})();

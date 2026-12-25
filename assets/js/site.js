import { CONFIG } from './config.js';

const $ = (selector, root = document) => root.querySelector(selector);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const toast = $('#toast');
const toastText = $('#toastText');
let toastTimer;

function showToast(message) {
  if (!toast || !toastText) return;
  toastText.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('show'), 2600);
}

function cleanAddress(value) {
  return String(value || '').trim().replace(/^https?:\/\//i, '').replace(/\/$/, '');
}

const SERVER_ADDRESS = cleanAddress(CONFIG.serverAddress);
const STATUS_ADDRESSES = [SERVER_ADDRESS, ...(CONFIG.statusFallbackAddresses || []).map(cleanAddress)]
  .filter((value, index, list) => value && list.indexOf(value) === index);

// Общие ссылки, IP-подсказка и копирование.
function copyText(text) {
  if (!text) return Promise.reject(new Error('Empty copy value'));
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
  return new Promise((resolve, reject) => {
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    helper.select();
    const copied = document.execCommand('copy');
    helper.remove();
    copied ? resolve() : reject(new Error('Clipboard unavailable'));
  });
}

async function copyServerAddress() {
  if (!SERVER_ADDRESS) {
    showToast('Укажи адрес сервера в assets/js/config.js');
    return;
  }
  try {
    await copyText(SERVER_ADDRESS);
    showToast('IP сервера скопирован!');
  } catch (error) {
    console.error('Не удалось скопировать адрес:', error);
    showToast('Не удалось скопировать адрес');
  }
}

document.querySelectorAll('[data-copy-ip]').forEach((button) => {
  button.addEventListener('click', (event) => {
    event.preventDefault();
    copyServerAddress();
  });
});

const stepIp = $('#stepIp');
if (stepIp) stepIp.textContent = SERVER_ADDRESS || 'Укажи адрес в config.js';
$('#year').textContent = String(new Date().getFullYear());

// Мобильная навигация.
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
}

// Появление секций при прокрутке.
const revealObserver = new IntersectionObserver((entries, observer) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.1 });
document.querySelectorAll('.reveal').forEach((element) => revealObserver.observe(element));

// Падающие частицы.
if (!reducedMotion) {
  const particleRoot = $('#particles');
  if (particleRoot) {
    for (let i = 0; i < 25; i += 1) {
      const particle = document.createElement('i');
      particle.className = 'particle';
      particle.style.left = `${Math.random() * 100}%`;
      particle.style.animationDuration = `${13 + Math.random() * 18}s`;
      particle.style.animationDelay = `${-Math.random() * 25}s`;
      particle.style.opacity = String(0.2 + Math.random() * 0.6);
      particle.style.transform = `scale(${0.5 + Math.random() * 1.2})`;
      particleRoot.appendChild(particle);
    }
  }
}

// Эффект 3D-наклона карточек; на сенсорных устройствах отключён.
if (window.matchMedia('(hover: hover) and (pointer: fine)').matches && !reducedMotion) {
  document.querySelectorAll('.feature-card').forEach((card) => {
    card.addEventListener('pointermove', (event) => {
      const rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width;
      const y = (event.clientY - rect.top) / rect.height;
      card.style.transform = `perspective(850px) rotateX(${(0.5 - y) * 9}deg) rotateY(${(x - 0.5) * 9}deg) translateY(-3px)`;
    });
    card.addEventListener('pointerleave', () => { card.style.transform = ''; });
  });
}

/* ------------------------------------------------------------------
   SERVER STATUS — public mcsrvstat.us API.
   ------------------------------------------------------------------ */
const statusOrb = $('#statusOrb');
const statusTitle = $('#statusTitle');
const statusSubtitle = $('#statusSubtitle');
const onlineCount = $('#onlineCount');
const maxPlayers = $('#maxPlayers');
const playerList = $('#playerList');
const statusUpdated = $('#statusUpdated');
const refreshButton = $('#refreshStatus');
const themeColorMeta = $('#themeColorMeta');
let statusRequestRunning = false;
let lastKnownStatus = 'checking';

function setGlobalStateText(state) {
  const copy = {
    online: 'СЕРВЕР РАБОТАЕТ',
    offline: 'СЕРВЕР ВЫКЛЮЧЕН',
    unknown: 'СТАТУС НЕИЗВЕСТЕН',
    checking: 'ПРОВЕРЯЕМ СЕРВЕР…'
  }[state];
  ['#navStatusText', '#heroStatusText', '#footerStatusText'].forEach((selector) => {
    const element = $(selector);
    if (element) element.textContent = copy;
  });
  const nav = $('#navServerState');
  const hero = $('#heroServerState');
  [nav, hero].forEach((element) => {
    if (element) element.dataset.state = state;
  });
  if (themeColorMeta) {
    themeColorMeta.setAttribute('content', state === 'online' ? '#9bea42' : state === 'offline' ? '#f49a3d' : '#101820');
  }
}

function renderPlayers(list, state) {
  if (!playerList) return;
  playerList.replaceChildren();
  const players = Array.isArray(list) ? list : [];
  if (players.length) {
    players.slice(0, 24).forEach((player) => {
      const tag = document.createElement('span');
      tag.className = 'player-tag';
      tag.textContent = typeof player === 'string' ? player : (player?.name || player?.name_clean || player?.name_raw || 'Игрок');
      playerList.appendChild(tag);
    });
    if (players.length > 24) {
      const more = document.createElement('span');
      more.className = 'player-tag';
      more.textContent = `и ещё ${players.length - 24}…`;
      playerList.appendChild(more);
    }
    return;
  }
  const empty = document.createElement('span');
  empty.className = 'player-empty';
  empty.textContent = state === 'offline'
    ? 'Сервер выключен — список игроков сейчас недоступен'
    : state === 'online'
      ? 'Сейчас никто не играет'
      : 'Список игроков появится после успешной проверки';
  playerList.appendChild(empty);
}

function updateMapState(state) {
  const mapStatusText = $('#mapStatusText');
  const overlay = $('#squaremapOverlay');
  const overlayTitle = $('#squaremapOverlayTitle');
  const overlayText = $('#squaremapOverlayText');
  const iframe = $('#squaremapFrame');
  const mapLinks = [$('#mapLink'), $('#mapBannerLink')].filter(Boolean);
  const directUrl = CONFIG.squaremapUrl;
  mapLinks.forEach((link) => { link.href = directUrl || '#'; });

  if (state === 'offline') {
    if (iframe) iframe.removeAttribute('src');
    overlay?.classList.remove('hidden');
    if (overlayTitle) overlayTitle.textContent = 'Сервер выключен';
    if (overlayText) overlayText.textContent = 'Карта Squaremap временно недоступна. Она снова появится, когда GlassMine заработает.';
    if (mapStatusText) mapStatusText.textContent = 'Сервер выключен — карта недоступна';
    return;
  }
  if (state !== 'online') {
    if (iframe) iframe.removeAttribute('src');
    overlay?.classList.remove('hidden');
    if (overlayTitle) overlayTitle.textContent = 'Проверяем доступность карты';
    if (overlayText) overlayText.textContent = 'После подтверждения, что сервер работает, сайт попробует загрузить Squaremap.';
    if (mapStatusText) mapStatusText.textContent = 'Ожидаем статус сервера';
    return;
  }

  const embedUrl = String(CONFIG.squaremapEmbedUrl || '').trim();
  if (!embedUrl) {
    overlay?.classList.remove('hidden');
    if (overlayTitle) overlayTitle.textContent = 'Укажи адрес для мини-карты';
    if (overlayText) overlayText.textContent = 'Добавь Squaremap HTTPS URL в assets/js/config.js.';
    if (mapStatusText) mapStatusText.textContent = 'Нужно настроить адрес встраивания';
    return;
  }
  if (window.location.protocol === 'https:' && embedUrl.startsWith('http:')) {
    if (iframe) iframe.removeAttribute('src');
    overlay?.classList.remove('hidden');
    if (overlayTitle) overlayTitle.textContent = 'Для мини-карты нужен HTTPS';
    if (overlayText) overlayText.textContent = 'GitHub Pages работает по HTTPS и блокирует HTTP-карты внутри страницы. Настрой HTTPS для Squaremap через reverse proxy; пока можно открыть карту отдельной кнопкой.';
    if (mapStatusText) mapStatusText.textContent = 'Нужен HTTPS для встроенной карты';
    return;
  }
  if (iframe && iframe.src !== new URL(embedUrl, window.location.href).href) iframe.src = embedUrl;
  overlay?.classList.add('hidden');
  if (mapStatusText) mapStatusText.textContent = 'Сервер онлайн · загружаем Squaremap';
}

function setStatus(state, title, subtitle) {
  lastKnownStatus = state;
  document.body.classList.remove('server-online', 'server-offline', 'server-checking', 'server-unknown');
  document.body.classList.add(`server-${state}`);
  if (statusOrb) {
    statusOrb.classList.remove('online', 'offline', 'checking');
    statusOrb.classList.add(state === 'unknown' ? 'checking' : state);
  }
  if (statusTitle) statusTitle.textContent = title;
  if (statusSubtitle) statusSubtitle.textContent = subtitle;
  setGlobalStateText(state);
  updateMapState(state);
}

async function fetchStatus(address) {
  // mcstatus.io has documented browser-friendly JSON endpoints and supports CORS.
  // It also accepts host:port for non-standard Minecraft Java ports.
  const encoded = encodeURIComponent(address);
  const primary = `https://api.mcstatus.io/v2/status/java/${encoded}?query=false&timeout=5`;
  try {
    const response = await fetch(primary, { method: 'GET', cache: 'no-store', headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`mcstatus.io HTTP ${response.status}`);
    const data = await response.json();
    return {
      online: data.online === true,
      version: data.version?.name || data.version?.name_clean || 'Java Edition',
      players: {
        online: data.players?.online ?? 0,
        max: data.players?.max ?? 0,
        list: data.players?.list || []
      },
      source: 'mcstatus.io'
    };
  } catch (primaryError) {
    console.warn(`mcstatus.io не ответил для ${address}, пробуем резервный API:`, primaryError);
    // Keep mcsrvstat.us as a fallback in case the first provider is temporarily unavailable.
    const fallback = `https://api.mcsrvstat.us/3/${encoded}`;
    const response = await fetch(fallback, { method: 'GET', cache: 'no-store', headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`Оба API недоступны; mcsrvstat.us HTTP ${response.status}`);
    const data = await response.json();
    return {
      online: data.online === true,
      version: data.version || 'Java Edition',
      players: {
        online: data.players?.online ?? 0,
        max: data.players?.max ?? 0,
        list: data.players?.list || []
      },
      source: 'mcsrvstat.us'
    };
  }
}

async function updateServerStatus() {
  if (statusRequestRunning) return;
  if (!STATUS_ADDRESSES.length) {
    setStatus('unknown', 'Не указан адрес сервера', 'Заполни serverAddress в assets/js/config.js');
    onlineCount.textContent = '—';
    maxPlayers.textContent = '/ —';
    statusUpdated.textContent = 'Настройки не заполнены';
    renderPlayers([], 'unknown');
    return;
  }

  statusRequestRunning = true;
  refreshButton?.classList.add('loading');
  if (lastKnownStatus === 'checking') setStatus('checking', 'Проверяем сервер…', 'Запрашиваем статус по адресу GlassMine');

  let apiWorked = false;
  let responseData = null;
  let checkedAddress = STATUS_ADDRESSES[0];
  let lastError = null;

  try {
    for (const address of STATUS_ADDRESSES) {
      try {
        const data = await fetchStatus(address);
        apiWorked = true;
        checkedAddress = address;
        if (data.online === true) {
          responseData = data;
          break;
        }
        // Если основной DNS-адрес отмечен как офлайн, дополнительно проверим резервный IP.
        responseData = data;
      } catch (error) {
        lastError = error;
        console.warn(`Не удалось проверить ${address}:`, error);
      }
    }

    if (!apiWorked) throw lastError || new Error('Status API unavailable');

    const online = responseData?.online === true;
    const count = Number(responseData?.players?.online ?? 0);
    const max = Number(responseData?.players?.max ?? 0);
    onlineCount.textContent = online ? String(Number.isFinite(count) ? count : 0) : '0';
    maxPlayers.textContent = `/ ${Number.isFinite(max) && max > 0 ? max : '—'}`;
    renderPlayers(online ? responseData?.players?.list : [], online ? 'online' : 'offline');

    if (online) {
      setStatus('online', 'Сервер онлайн', `GlassMine доступен · ${responseData.version || 'Java Edition'}`);
    } else {
      setStatus('offline', 'Сервер выключен', 'Сейчас GlassMine не отвечает. Попробуй зайти позже.');
    }
    statusUpdated.textContent = `Проверено: ${new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })} · ${checkedAddress}`;
  } catch (error) {
    console.error('Ошибка проверки GlassMine:', error);
    setStatus('unknown', 'Не удалось проверить сервер', 'Нет ответа от статусного API. Это не обязательно означает, что сам сервер выключен.');
    onlineCount.textContent = '—';
    maxPlayers.textContent = '/ —';
    statusUpdated.textContent = 'Ошибка проверки';
    renderPlayers([], 'unknown');
  } finally {
    statusRequestRunning = false;
    refreshButton?.classList.remove('loading');
  }
}

refreshButton?.addEventListener('click', updateServerStatus);
updateServerStatus();
window.setInterval(updateServerStatus, Math.max(30_000, Number(CONFIG.statusRefreshMs) || 60_000));

/* ------------------------------------------------------------------
   AUTO GALLERY — scan media/ recursively using the public GitHub API.
   ------------------------------------------------------------------ */
function detectGitHubRepository() {
  const configured = CONFIG.gallery || {};
  if (configured.owner && configured.repo) return { ...configured };
  const host = window.location.hostname;
  if (host.endsWith('.github.io')) {
    const owner = host.split('.')[0];
    const parts = window.location.pathname.split('/').filter(Boolean);
    const repo = parts.length ? decodeURIComponent(parts[0]) : `${owner}.github.io`;
    return { ...configured, owner, repo };
  }
  return null;
}

function prettyCategory(value) {
  return value
    .split('/')
    .filter(Boolean)
    .map((part) => {
      const words = decodeURIComponent(part).replace(/[-_]+/g, ' ');
      const chars = [...words];
      return chars.length ? chars[0].toLocaleUpperCase('ru-RU') + chars.slice(1).join('') : words;
    })
    .join(' / ');
}

function encodedPath(path) {
  return path.split('/').map((part) => encodeURIComponent(part)).join('/');
}

function makeGalleryCard(item, onOpen) {
  const button = document.createElement('button');
  button.className = 'gallery-card';
  button.dataset.category = item.category;
  button.type = 'button';
  button.setAttribute('aria-label', `Открыть ${item.title}`);
  const image = document.createElement('img');
  image.src = item.url;
  image.alt = item.title;
  image.loading = 'lazy';
  image.decoding = 'async';
  image.addEventListener('error', () => {
    button.classList.add('image-error');
    image.removeAttribute('src');
  }, { once: true });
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
  button.addEventListener('click', () => onOpen(item));
  return button;
}

function setupLightbox() {
  const lightbox = $('#galleryLightbox');
  const image = $('#lightboxImage');
  const caption = $('#lightboxCaption');
  const closeButton = $('#lightboxClose');
  function close() {
    lightbox?.classList.remove('open');
    lightbox?.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('lightbox-open');
    if (image) image.removeAttribute('src');
  }
  function open(item) {
    if (!lightbox || !image || !caption) return;
    image.src = item.url;
    image.alt = item.title;
    caption.textContent = `${item.title} · ${item.category}`;
    lightbox.classList.add('open');
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.classList.add('lightbox-open');
  }
  closeButton?.addEventListener('click', close);
  lightbox?.addEventListener('click', (event) => { if (event.target === lightbox) close(); });
  window.addEventListener('keydown', (event) => { if (event.key === 'Escape') close(); });
  return { open, close };
}

async function loadGallery() {
  const grid = $('#galleryGrid');
  const filters = $('#galleryFilters');
  const counter = $('#galleryCounter');
  const note = $('#galleryNote');
  if (!grid || !filters || !counter) return;
  const lightbox = setupLightbox();
  const repo = detectGitHubRepository();
  if (!repo?.owner || !repo?.repo) {
    grid.replaceChildren();
    const message = document.createElement('div');
    message.className = 'gallery-message';
    message.innerHTML = 'Укажи <code>owner</code> и <code>repo</code> в <code>assets/js/config.js</code>, чтобы галерея могла найти папку <code>media</code> в GitHub.';
    grid.appendChild(message);
    counter.textContent = 'Репозиторий не настроен';
    return;
  }

  const branch = repo.branch || 'main';
  const directory = String(repo.directory || 'media').replace(/^\/+|\/+$/g, '');
  try {
    const apiUrl = `https://api.github.com/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`;
    const response = await fetch(apiUrl, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
    if (!response.ok) throw new Error(`GitHub API вернул HTTP ${response.status}`);
    const payload = await response.json();
    if (!Array.isArray(payload.tree)) throw new Error('GitHub API не вернул список файлов');
    if (payload.truncated) console.warn('GitHub tree was truncated; часть изображений может не попасть в галерею.');

    const allowed = /\.(png|jpe?g|webp|gif|avif)$/i;
    const files = payload.tree
      .filter((entry) => entry.type === 'blob' && entry.path.startsWith(`${directory}/`) && allowed.test(entry.path))
      .map((entry) => {
        const relative = entry.path.slice(directory.length + 1);
        const parts = relative.split('/');
        const filename = parts.pop();
        const categoryPath = parts.join('/');
        const category = categoryPath ? prettyCategory(categoryPath) : 'Общее';
        const title = decodeURIComponent(filename.replace(/\.[^.]+$/, '')).replace(/[_-]+/g, ' ');
        const url = `https://raw.githubusercontent.com/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.repo)}/${encodedPath(branch)}/${encodedPath(entry.path)}`;
        return { path: entry.path, url, title, category };
      })
      .sort((a, b) => a.category.localeCompare(b.category, 'ru') || a.title.localeCompare(b.title, 'ru'));

    if (!files.length) {
      grid.replaceChildren();
      const message = document.createElement('div');
      message.className = 'gallery-message';
      message.innerHTML = `В папке <code>${directory}/</code> пока нет изображений. Добавь PNG, JPG, WEBP, GIF или AVIF и отправь изменения в GitHub.`;
      grid.appendChild(message);
      counter.textContent = 'Пока пусто';
      return;
    }

    const categories = [...new Set(files.map((item) => item.category))];
    filters.replaceChildren();
    const categoryOptions = [{ id: 'all', label: 'Все' }, ...categories.map((category) => ({ id: category, label: category }))];
    let activeCategory = 'all';
    categoryOptions.forEach((option) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `gallery-filter${option.id === 'all' ? ' active' : ''}`;
      button.textContent = option.label;
      button.addEventListener('click', () => {
        activeCategory = option.id;
        filters.querySelectorAll('.gallery-filter').forEach((item) => item.classList.toggle('active', item === button));
        grid.querySelectorAll('.gallery-card').forEach((card) => { card.hidden = activeCategory !== 'all' && card.dataset.category !== activeCategory; });
        const visible = files.filter((item) => activeCategory === 'all' || item.category === activeCategory).length;
        counter.textContent = `${visible} ${visible === 1 ? 'изображение' : 'изображений'}`;
      });
      filters.appendChild(button);
    });

    grid.replaceChildren();
    files.forEach((item) => {
      const card = makeGalleryCard(item, lightbox.open);
      grid.appendChild(card);
    });
    counter.textContent = `${files.length} ${files.length === 1 ? 'изображение' : 'изображений'}`;
    if (note) note.textContent = `Найдено категорий: ${categories.length}. Новые файлы в ${directory}/ появятся после обновления страницы.`;
  } catch (error) {
    console.error('Не удалось загрузить галерею:', error);
    grid.replaceChildren();
    const message = document.createElement('div');
    message.className = 'gallery-message';
    message.textContent = 'Не удалось прочитать папку media через GitHub API. Проверь публичность репозитория, owner/repo/branch и подключение к интернету.';
    grid.appendChild(message);
    counter.textContent = 'Ошибка загрузки';
  }
}

loadGallery();

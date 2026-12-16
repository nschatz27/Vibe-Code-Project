const API_BASE = 'https://api.tcgdex.net/v2/en';
const IMAGE_SERVICE_PROBE_URL = 'https://assets.tcgdex.net/en/base/basep/1/low.webp';
const COLLECTION_KEY = 'cardfolio.collection.v1';
const STARTED_KEY = 'cardfolio.binder.started.v1';
const TYPE_KEY = 'cardfolio.binder.type.v1';
const COLOR_KEY = 'cardfolio.binder.color.v1';
const BINDERS_KEY = 'cardfolio.binders.v1';
const ACTIVE_BINDER_KEY = 'cardfolio.activeBinder.v1';
const THEME_KEY = 'cardfolio.theme.v1';
const IMAGE_FALLBACKS = {
  'basep-1': 'https://images.pokemontcg.io/basep/1_hires.png',
  'basep-4': 'https://images.pokemontcg.io/basep/4_hires.png',
  'cel25-5': 'https://images.pokemontcg.io/cel25/5_hires.png'
};
const DEFAULT_TYPE = 9;
const DEFAULT_COLOR = '#ff7077';
const RESULTS_PER_PAGE = 9;
const BINDER_TYPES = {
  1: { columns: 1, rows: 1 },
  4: { columns: 2, rows: 2 },
  9: { columns: 3, rows: 3 },
  12: { columns: 3, rows: 4 }
};

const elements = {
  topbar: document.querySelector('#topbar'),
  nav: document.querySelector('.site-nav'),
  imageServiceStatus: document.querySelector('#image-service-status'),
  binderTools: document.querySelector('#binder-tools'),
  binderSelect: document.querySelector('#binder-select'),
  newBinder: document.querySelector('#new-binder'),
  themeSwitch: document.querySelector('.theme-switch'),
  cancelNewBinder: document.querySelector('#cancel-new-binder'),
  binderLink: document.querySelector('#binder-link'),
  cardsLink: document.querySelector('#cards-link'),
  typeScreen: document.querySelector('#type-screen'),
  typeOptions: document.querySelector('#type-options'),
  workspace: document.querySelector('#workspace'),
  binderPanel: document.querySelector('#binder-panel'),
  binderTitle: document.querySelector('#binder-title'),
  coverLayout: document.querySelector('#cover-layout'),
  coverArt: document.querySelector('#cover-art'),
  colorSwatches: document.querySelectorAll('.color-swatch'),
  spread: document.querySelector('#binder-spread'),
  leftPage: document.querySelector('#left-page'),
  spine: document.querySelector('.binder-spine'),
  rightPage: document.querySelector('#right-page'),
  previousPage: document.querySelector('#previous-page'),
  nextPage: document.querySelector('#next-page'),
  pageIndicator: document.querySelector('#page-indicator'),
  toggleBinder: document.querySelector('#toggle-binder'),
  alphabetizeBinder: document.querySelector('#alphabetize-binder'),
  clearBinder: document.querySelector('#clear-binder'),
  cardsPanel: document.querySelector('#cards-panel'),
  searchInput: document.querySelector('#search-input'),
  cardResults: document.querySelector('#card-results'),
  loadMore: document.querySelector('#load-more'),
  apiError: document.querySelector('#api-error')
};

const binders = loadBinders();
let activeBinderId = loadActiveBinderId(binders);
let activeBinder = binders.find(binder => binder.id === activeBinderId) || null;
let binderType = activeBinder ? activeBinder.type : loadBinderType();
let binderColor = activeBinder ? activeBinder.color : loadBinderColor();
let collection = activeBinder ? activeBinder.collection : [];
let binderOpen = false;
let activeSpread = 0;
let activeMobilePage = 0;
let wasMobileBinder = window.matchMedia('(max-width: 560px)').matches;
let themePreference = loadThemePreference();
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
let searchTerm = '';
let resultCards = [];
let resultPage = 1;
let searchRequest = 0;
let searchTimer;
let imageServiceRequest = 0;

function setImageServiceStatus(state) {
  const statusLabels = {
    checking: { accessible: 'Checking card image service', visible: 'Checking images' },
    available: { accessible: 'Card image service available', visible: 'Card images available' },
    unavailable: { accessible: 'Card image service unavailable', visible: 'Card images unavailable' }
  };
  const label = statusLabels[state];
  elements.imageServiceStatus.dataset.state = state;
  elements.imageServiceStatus.setAttribute('aria-label', label.accessible);
  elements.imageServiceStatus.querySelector('.image-service-label').textContent = label.visible;
}

function checkImageService() {
  const request = ++imageServiceRequest;
  const image = new Image();
  const timeout = window.setTimeout(() => {
    image.onload = null;
    image.onerror = null;
    image.src = '';
    if (request === imageServiceRequest) setImageServiceStatus('unavailable');
  }, 10000);

  image.onload = () => {
    window.clearTimeout(timeout);
    if (request === imageServiceRequest) setImageServiceStatus('available');
  };
  image.onerror = () => {
    window.clearTimeout(timeout);
    if (request === imageServiceRequest) setImageServiceStatus('unavailable');
  };
  image.src = `${IMAGE_SERVICE_PROBE_URL}?status-check=${Date.now()}`;
}

function isMobileBinder() {
  return window.matchMedia('(max-width: 560px)').matches;
}

function loadCollection() {
  try {
    const saved = JSON.parse(localStorage.getItem(COLLECTION_KEY) || '[]');
    return normalizeCollection(saved);
  } catch (error) {
    console.error('Could not read the saved binder.', error);
    return [];
  }
}

function normalizeCollection(saved) {
  if (!Array.isArray(saved)) return [];
  const cards = saved.map(card => card && card.id && card.name ? card : null);
  while (cards.length && !cards[cards.length - 1]) cards.pop();
  return cards;
}

function hasStartedBinder() {
  try {
    return localStorage.getItem(STARTED_KEY) === 'true'
      || localStorage.getItem(COLLECTION_KEY) !== null;
  } catch (error) {
    console.error('Could not check for a saved binder.', error);
    return false;
  }
}

function loadBinders() {
  try {
    const saved = JSON.parse(localStorage.getItem(BINDERS_KEY) || 'null');
    if (Array.isArray(saved)) {
      return saved.filter(binder => binder && typeof binder === 'object').map((binder, index) => {
        const type = Number(binder.type);
        const color = /^#[\da-f]{6}$/i.test(binder.color || '') ? binder.color : DEFAULT_COLOR;
        return {
          id: String(binder.id || `binder-${index + 1}`),
          name: String(binder.name || `Binder ${index + 1}`),
          type: BINDER_TYPES[type] ? type : DEFAULT_TYPE,
          color,
          collection: normalizeCollection(binder.collection)
        };
      });
    }
  } catch (error) {
    console.error('Could not read saved binders.', error);
  }

  if (!hasStartedBinder()) return [];
  const migrated = {
    id: 'binder-1',
    name: 'Binder 1',
    type: loadBinderType(),
    color: loadBinderColor(),
    collection: loadCollection()
  };
  try {
    localStorage.setItem(BINDERS_KEY, JSON.stringify([migrated]));
    localStorage.setItem(ACTIVE_BINDER_KEY, migrated.id);
  } catch (error) {
    console.error('Could not migrate the saved binder.', error);
  }
  return [migrated];
}

function loadActiveBinderId(savedBinders) {
  try {
    const savedId = localStorage.getItem(ACTIVE_BINDER_KEY);
    if (savedBinders.some(binder => binder.id === savedId)) return savedId;
  } catch (error) {
    console.error('Could not read the active binder.', error);
  }
  return savedBinders[0]?.id || null;
}

function loadThemePreference() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return ['auto', 'light', 'dark'].includes(saved) ? saved : 'auto';
  } catch (error) {
    console.error('Could not read the color theme.', error);
    return 'auto';
  }
}

function loadBinderType() {
  try {
    const saved = Number(localStorage.getItem(TYPE_KEY));
    return BINDER_TYPES[saved] ? saved : DEFAULT_TYPE;
  } catch (error) {
    console.error('Could not read the binder type.', error);
    return DEFAULT_TYPE;
  }
}

function loadBinderColor() {
  try {
    const saved = localStorage.getItem(COLOR_KEY);
    return /^#[\da-f]{6}$/i.test(saved || '') ? saved : DEFAULT_COLOR;
  } catch (error) {
    console.error('Could not read the cover color.', error);
    return DEFAULT_COLOR;
  }
}

function contrastFor(color) {
  const rgb = color.slice(1).match(/.{2}/g).map(value => parseInt(value, 16) / 255);
  const luminance = rgb
    .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
    .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
  return luminance > 0.48 ? '#171717' : '#ffffff';
}

function setBinderColor(color) {
  binderColor = color;
  document.documentElement.style.setProperty('--accent', color);
  document.documentElement.style.setProperty('--accent-ink', contrastFor(color));
  document.documentElement.style.setProperty('--binder-color', color);
  elements.colorSwatches.forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.color === color));
  });
  try {
    localStorage.setItem(COLOR_KEY, color);
  } catch (error) {
    console.error('Could not save the cover color.', error);
  }
  saveActiveBinder();
}

function applyTheme() {
  const dark = themePreference === 'dark'
    || (themePreference === 'auto' && systemTheme.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  elements.themeSwitch.querySelectorAll('[data-theme-choice]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.themeChoice === themePreference));
  });
}

function saveThemePreference(preference) {
  if (!['auto', 'light', 'dark'].includes(preference)) return;
  themePreference = preference;
  applyTheme();
  try {
    localStorage.setItem(THEME_KEY, preference);
  } catch (error) {
    console.error('Could not save the color theme.', error);
  }
}

function renderBinderSelect() {
  elements.binderSelect.innerHTML = binders.map(binder =>
    `<option value="${escapeHtml(binder.id)}">${escapeHtml(binder.name)}</option>`
  ).join('');
  elements.binderSelect.value = activeBinderId;
}

function positionTypeChooser() {
  elements.typeScreen.style.setProperty(
    '--topbar-offset',
    `${elements.topbar.getBoundingClientRect().height}px`
  );
}

function activateBinder(id) {
  const selected = binders.find(binder => binder.id === id);
  if (!selected) {
    console.error(`Could not find binder: ${id}`);
    return;
  }
  if (activeBinder) saveActiveBinder();
  activeBinder = selected;
  activeBinderId = selected.id;
  binderType = selected.type;
  binderColor = selected.color;
  collection = selected.collection;
  binderOpen = false;
  activeSpread = 0;
  activeMobilePage = 0;
  elements.typeScreen.hidden = true;
  elements.typeScreen.classList.remove('is-open', 'is-leaving');
  elements.workspace.hidden = false;
  elements.nav.hidden = false;
  elements.binderTools.hidden = false;
  positionTypeChooser();
  elements.cancelNewBinder.hidden = true;
  history.replaceState(null, '', `${location.pathname}${location.search}#binder-panel`);
  setBinderColor(binderColor);
  renderBinderSelect();
  renderBinder();
  updateNavigation();
}

function showTypeChooser() {
  positionTypeChooser();
  elements.typeScreen.hidden = false;
  elements.cancelNewBinder.hidden = !activeBinder;
  elements.typeScreen.classList.remove('is-leaving');
  requestAnimationFrame(() => elements.typeScreen.classList.add('is-open'));
}

function dismissTypeChooser() {
  elements.typeScreen.classList.remove('is-open');
  elements.typeScreen.classList.add('is-leaving');
  window.setTimeout(() => {
    elements.typeScreen.hidden = true;
    elements.typeScreen.classList.remove('is-leaving');
  }, 260);
}

function saveActiveBinder() {
  if (!activeBinder) return;
  activeBinder.type = binderType;
  activeBinder.color = binderColor;
  activeBinder.collection = collection;
  try {
    localStorage.setItem(BINDERS_KEY, JSON.stringify(binders));
    localStorage.setItem(ACTIVE_BINDER_KEY, activeBinder.id);
    localStorage.setItem(COLLECTION_KEY, JSON.stringify(collection));
    localStorage.setItem(STARTED_KEY, 'true');
    localStorage.setItem(TYPE_KEY, String(binderType));
    localStorage.setItem(COLOR_KEY, binderColor);
  } catch (error) {
    console.error('Could not save binders.', error);
  }
}

function saveCollection() {
  saveActiveBinder();
}

function getSpreadSize() {
  return binderType * 2;
}

function spreadForIndex(index) {
  return index < binderType
    ? 0
    : 1 + Math.floor((index - binderType) / getSpreadSize());
}

function spreadCount() {
  let lastIndex = collection.length - 1;
  while (lastIndex >= 0 && !collection[lastIndex]) lastIndex -= 1;
  const savedSpreads = lastIndex < 0 ? 1 : spreadForIndex(lastIndex) + 1;
  return Math.max(savedSpreads, activeSpread + 1);
}

function spreadStart(index) {
  return index === 0 ? 0 : binderType + (index - 1) * getSpreadSize();
}

function showCollectionIndex(index) {
  activeSpread = spreadForIndex(index);
  if (!isMobileBinder()) {
    activeMobilePage = 0;
  } else if (activeSpread === 0) {
    activeMobilePage = 1;
  } else {
    activeMobilePage = index < spreadStart(activeSpread) + binderType ? 0 : 1;
  }
}

function imageUrl(card, quality = 'high') {
  return card.image ? `${card.image}/${quality}.webp` : '';
}

function fallbackImageUrl(card) {
  return IMAGE_FALLBACKS[card.id] || '';
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[character]);
}

function renderLeaf(cards, firstIndex) {
  return Array.from({ length: binderType }, (_, slot) => {
    const card = cards[slot];
    const slotIndex = firstIndex + slot;
    if (!card) {
      return `<button class="binder-pocket empty" type="button" data-action="focus-cards" data-slot-index="${slotIndex}" aria-label="Add a card to pocket ${slot + 1}">
        <span class="slot-number">${slot + 1}</span><span class="pocket-add" aria-hidden="true">+</span>
      </button>`;
    }
    const url = imageUrl(card);
    const fallbackUrl = fallbackImageUrl(card);
    return `<div class="binder-pocket has-card" data-slot-index="${slotIndex}" draggable="true">
      <span class="slot-number">${slot + 1}</span>
      ${url ? `<img class="binder-card-image" src="${escapeHtml(url)}" data-fallback-src="${escapeHtml(fallbackUrl)}" alt="${escapeHtml(card.name)}" loading="lazy" draggable="false">` : ''}
      <span class="artwork-unavailable"${url ? ' hidden' : ''}>Artwork unavailable</span>
      <button class="remove-card" type="button" data-action="remove-card" data-slot-index="${slotIndex}" aria-label="Remove ${escapeHtml(card.name)}">×</button>
    </div>`;
  }).join('');
}

function renderBinder() {
  const totalSpreads = spreadCount();
  activeSpread = Math.min(activeSpread, totalSpreads - 1);
  const start = spreadStart(activeSpread);
  const leftStart = activeSpread === 0 ? 0 : start;
  const rightStart = activeSpread === 0 ? 0 : start + binderType;
  const leftCards = activeSpread === 0
    ? []
    : collection.slice(leftStart, leftStart + binderType);
  const rightCards = collection.slice(rightStart, rightStart + binderType);

  elements.coverLayout.hidden = binderOpen;
  elements.spread.hidden = !binderOpen;
  elements.pageIndicator.hidden = !binderOpen;
  const displayedPage = isMobileBinder()
    ? activeSpread * 2 + activeMobilePage + 1
    : activeSpread + 1;
  elements.pageIndicator.textContent = `Page ${displayedPage}`;
  elements.toggleBinder.textContent = binderOpen ? 'Close Binder' : 'Open Binder';
  elements.toggleBinder.setAttribute('aria-expanded', String(binderOpen));
  elements.previousPage.disabled = !binderOpen
    || (isMobileBinder() ? activeSpread === 0 && activeMobilePage === 0 : activeSpread === 0);
  elements.nextPage.disabled = false;
  elements.alphabetizeBinder.disabled = !collection.some(Boolean);
  elements.clearBinder.hidden = false;
  elements.clearBinder.disabled = !collection.some(Boolean);

  elements.leftPage.dataset.layout = String(binderType);
  elements.rightPage.dataset.layout = String(binderType);
  elements.spread.dataset.mobilePage = activeMobilePage === 0 ? 'left' : 'right';
  elements.binderTitle.textContent = binderOpen
    ? `Page ${displayedPage}`
    : 'Cover';
  elements.leftPage.classList.toggle('cover-page', activeSpread === 0);
  elements.leftPage.innerHTML = activeSpread === 0 ? '' : renderLeaf(leftCards, leftStart);
  elements.rightPage.innerHTML = renderLeaf(rightCards, rightStart);
  renderCards();
  syncCardsHeight();
  updateNavigation();
}

function syncCardsHeight() {
  if (window.innerWidth <= 1000 || elements.workspace.hidden || elements.workspace.dataset.view === 'cards') {
    elements.cardsPanel.style.removeProperty('height');
    return;
  }
  const height = elements.binderPanel.getBoundingClientRect().height;
  if (height > 0) elements.cardsPanel.style.height = `${height}px`;
}

function updateNavigation() {
  const cardsActive = location.hash === '#cards-panel';
  elements.workspace.dataset.view = cardsActive ? 'cards' : 'binder';
  elements.binderLink.classList.toggle('active', !cardsActive);
  elements.cardsLink.classList.toggle('active', cardsActive);
  elements.binderLink.setAttribute('aria-current', String(!cardsActive));
  elements.cardsLink.setAttribute('aria-current', String(cardsActive));
  syncCardsHeight();
}

function renderCards() {
  const addedIds = new Set(collection.filter(Boolean).map(card => card.id));
  elements.cardResults.innerHTML = resultCards.map(card => {
    const alreadyAdded = addedIds.has(card.id);
    const url = imageUrl(card, 'low') || imageUrl(card);
    const fallbackUrl = fallbackImageUrl(card);
    return `<article class="card-result" data-card-id="${escapeHtml(card.id)}" draggable="true">
      <div class="card-art">
        ${url ? `<img src="${escapeHtml(url)}" data-fallback-src="${escapeHtml(fallbackUrl)}" alt="${escapeHtml(card.name)}" loading="lazy" draggable="false">` : ''}
        <span class="artwork-unavailable"${url ? ' hidden' : ''}>Artwork unavailable</span>
        <button class="card-add" type="button" data-action="add-card" data-card-id="${escapeHtml(card.id)}" aria-label="${alreadyAdded ? 'Already in binder' : `Add ${escapeHtml(card.name)} to binder`}" ${alreadyAdded ? 'disabled' : ''}>${alreadyAdded ? '✓' : '+'}</button>
      </div>
      <div class="card-name" title="${escapeHtml(card.name)}">${escapeHtml(card.name)}</div>
    </article>`;
  }).join('');
  elements.loadMore.hidden = resultCards.length < resultPage * RESULTS_PER_PAGE;
}

async function fetchCards(query, page = 1, append = false) {
  const request = ++searchRequest;
  elements.apiError.hidden = true;
  if (!append) {
    elements.cardResults.innerHTML = Array.from({ length: 6 }, () => '<div class="skeleton" aria-hidden="true"></div>').join('');
  }
  const params = new URLSearchParams({
    'pagination:page': String(page),
    'pagination:itemsPerPage': String(RESULTS_PER_PAGE)
  });
  if (query) params.set('name', query);

  try {
    const response = await fetch(`${API_BASE}/cards?${params}`);
    if (!response.ok) throw new Error(`TCGdex returned ${response.status}`);
    const cards = await response.json();
    if (request !== searchRequest) return;
    resultCards = append ? resultCards.concat(cards) : cards;
    resultPage = page;
    renderCards();
    if (!cards.length && !append) {
      elements.cardResults.innerHTML = '<p class="empty-results">No cards found. Try another name.</p>';
      elements.loadMore.hidden = true;
    }
  } catch (error) {
    if (request !== searchRequest) return;
    console.error('Could not load cards from TCGdex.', error);
    elements.cardResults.innerHTML = '';
    elements.apiError.textContent = 'Cards could not be loaded. Check your connection and try again.';
    elements.apiError.hidden = false;
    elements.loadMore.hidden = true;
  }
}

function addCard(cardId, targetIndex = null) {
  const card = resultCards.find(item => item.id === cardId);
  if (!card || collection.some(item => item?.id === cardId)) return;
  let index = targetIndex;
  if (!Number.isInteger(index)) {
    index = collection.findIndex(item => !item);
    if (index < 0) index = collection.length;
  }
  if (collection[index]) return;
  collection[index] = card;
  showCollectionIndex(index);
  saveCollection();
  renderBinder();
}

function moveCard(sourceIndex, targetIndex) {
  if (
    !Number.isInteger(sourceIndex)
    || !Number.isInteger(targetIndex)
    || sourceIndex < 0
    || targetIndex < 0
    || sourceIndex >= collection.length
    || !collection[sourceIndex]
    || sourceIndex === targetIndex
  ) return;
  const targetCard = collection[targetIndex] || null;
  collection[targetIndex] = collection[sourceIndex];
  collection[sourceIndex] = targetCard;
  while (collection.length && !collection[collection.length - 1]) collection.pop();
  showCollectionIndex(targetIndex);
  saveCollection();
  renderBinder();
}

elements.typeOptions.addEventListener('click', event => {
  const choice = event.target.closest('[data-binder-type]');
  const type = Number(choice?.dataset.binderType);
  if (!choice || !BINDER_TYPES[type]) return;
  if (activeBinder) saveActiveBinder();
  const binder = {
    id: `binder-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: `Binder ${binders.length + 1}`,
    type,
    color: DEFAULT_COLOR,
    collection: []
  };
  binders.push(binder);
  activeBinder = binder;
  activeBinderId = binder.id;
  binderType = type;
  binderColor = binder.color;
  collection = binder.collection;
  elements.workspace.hidden = false;
  elements.nav.hidden = false;
  elements.binderTools.hidden = false;
  positionTypeChooser();
  elements.cancelNewBinder.hidden = true;
  activeSpread = 0;
  activeMobilePage = 0;
  binderOpen = false;
  location.hash = '#binder-panel';
  setBinderColor(binderColor);
  renderBinderSelect();
  renderBinder();
  saveCollection();
  fetchCards('pikachu');
  dismissTypeChooser();
});

elements.newBinder.addEventListener('click', showTypeChooser);
elements.cancelNewBinder.addEventListener('click', dismissTypeChooser);
elements.binderSelect.addEventListener('change', () => activateBinder(elements.binderSelect.value));
elements.themeSwitch.addEventListener('click', event => {
  const choice = event.target.closest('[data-theme-choice]');
  if (choice) saveThemePreference(choice.dataset.themeChoice);
});
systemTheme.addEventListener('change', () => {
  if (themePreference === 'auto') applyTheme();
});

elements.colorSwatches.forEach(button => {
  button.style.setProperty('--swatch', button.dataset.color);
  button.addEventListener('click', () => setBinderColor(button.dataset.color));
});

elements.toggleBinder.addEventListener('click', () => {
  binderOpen = !binderOpen;
  activeMobilePage = 0;
  renderBinder();
});

elements.previousPage.addEventListener('click', () => {
  if (!binderOpen) return;
  if (isMobileBinder()) {
    if (activeMobilePage === 1) activeMobilePage = 0;
    else if (activeSpread > 0) {
      activeSpread -= 1;
      activeMobilePage = 1;
    } else binderOpen = false;
  } else if (activeSpread > 0) activeSpread -= 1;
  else binderOpen = false;
  renderBinder();
});

elements.nextPage.addEventListener('click', () => {
  if (!binderOpen) {
    binderOpen = true;
    activeMobilePage = 0;
  } else if (isMobileBinder() && activeMobilePage === 0) {
    activeMobilePage = 1;
  } else if (isMobileBinder()) {
    activeSpread += 1;
    activeMobilePage = 0;
  } else {
    activeSpread += 1;
  }
  renderBinder();
});

elements.binderPanel.addEventListener('click', event => {
  const action = event.target.closest('[data-action]');
  if (!action) return;
  if (action.dataset.action === 'focus-cards') {
    elements.searchInput.focus();
    elements.cardsPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } else if (action.dataset.action === 'remove-card') {
    const index = Number(action.dataset.slotIndex);
    collection[index] = null;
    while (collection.length && !collection[collection.length - 1]) collection.pop();
    saveCollection();
    renderBinder();
  }
});

elements.cardResults.addEventListener('click', event => {
  const button = event.target.closest('[data-action="add-card"]');
  if (button && !button.disabled) addCard(button.dataset.cardId);
});

elements.clearBinder.addEventListener('click', () => {
  if (!collection.some(Boolean) || !window.confirm('Remove all cards from the binder?')) return;
  collection = [];
  activeSpread = 0;
  activeMobilePage = 0;
  saveCollection();
  renderBinder();
});

elements.alphabetizeBinder.addEventListener('click', () => {
  if (!collection.some(Boolean)) return;
  collection = collection.filter(Boolean).sort((first, second) =>
    first.name.localeCompare(second.name, undefined, { sensitivity: 'base' })
  );
  activeSpread = 0;
  activeMobilePage = isMobileBinder() ? 1 : 0;
  saveCollection();
  renderBinder();
});

elements.searchInput.addEventListener('input', () => {
  searchTerm = elements.searchInput.value.trim();
  resultPage = 1;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => fetchCards(searchTerm), 300);
});

elements.loadMore.addEventListener('click', () => fetchCards(searchTerm, resultPage + 1, true));

elements.spread.addEventListener('dragstart', event => {
  const pocket = event.target.closest('.binder-pocket.has-card');
  if (!pocket) return;
  event.dataTransfer.setData('text/plain', JSON.stringify({ source: 'binder', index: Number(pocket.dataset.slotIndex) }));
  event.dataTransfer.effectAllowed = 'move';
});
elements.cardResults.addEventListener('dragstart', event => {
  const card = event.target.closest('.card-result');
  if (!card) return;
  event.dataTransfer.setData('text/plain', JSON.stringify({ source: 'cards', id: card.dataset.cardId }));
  event.dataTransfer.effectAllowed = 'copy';
});
elements.spread.addEventListener('dragover', event => {
  const pocket = event.target.closest('.binder-pocket:not(.blank-page)');
  if (!pocket) return;
  event.preventDefault();
  pocket.classList.add('drag-over');
});
elements.spread.addEventListener('dragleave', event => {
  event.target.closest('.binder-pocket')?.classList.remove('drag-over');
});
elements.spread.addEventListener('drop', event => {
  const pocket = event.target.closest('.binder-pocket:not(.blank-page)');
  if (!pocket) return;
  event.preventDefault();
  pocket.classList.remove('drag-over');
  const targetIndex = Number(pocket.dataset.slotIndex);
  try {
    const payload = JSON.parse(event.dataTransfer.getData('text/plain'));
    if (payload.source === 'binder') moveCard(payload.index, targetIndex);
    else if (payload.source === 'cards') addCard(payload.id, targetIndex);
  } catch (error) {
    console.error('Could not read the dragged card.', error);
  }
});

elements.binderLink.addEventListener('click', () => {
  elements.binderLink.classList.add('active');
  elements.cardsLink.classList.remove('active');
});
elements.cardsLink.addEventListener('click', () => {
  elements.cardsLink.classList.add('active');
  elements.binderLink.classList.remove('active');
});
window.addEventListener('hashchange', updateNavigation);
window.addEventListener('resize', () => {
  syncCardsHeight();
  positionTypeChooser();
  const isMobile = isMobileBinder();
  if (isMobile !== wasMobileBinder) {
    wasMobileBinder = isMobile;
    activeMobilePage = 0;
    if (binderOpen) renderBinder();
  }
});

document.addEventListener('error', event => {
  const image = event.target;
  if (!(image instanceof HTMLImageElement)) return;
  if (image.src.endsWith('/low.webp') && !image.dataset.highAttempted) {
    image.dataset.highAttempted = 'true';
    image.src = image.src.replace('/low.webp', '/high.webp');
  } else if (image.dataset.fallbackSrc && !image.dataset.fallbackAttempted) {
    image.dataset.fallbackAttempted = 'true';
    image.src = image.dataset.fallbackSrc;
  } else {
    image.hidden = true;
    const fallback = image.parentElement?.querySelector('.artwork-unavailable');
    if (fallback) fallback.hidden = false;
  }
}, true);

elements.themeSwitch.querySelectorAll('[data-theme-choice]').forEach(button => {
  button.setAttribute('aria-pressed', String(button.dataset.themeChoice === themePreference));
});
applyTheme();
elements.typeScreen.hidden = Boolean(activeBinder);
elements.typeScreen.classList.toggle('is-open', !activeBinder);
elements.cancelNewBinder.hidden = !activeBinder;
elements.workspace.hidden = !activeBinder;
elements.nav.hidden = !activeBinder;
elements.binderTools.hidden = !activeBinder;
positionTypeChooser();
setBinderColor(binderColor);
if (activeBinder) {
  renderBinderSelect();
  updateNavigation();
}
renderBinder();
if (activeBinder) fetchCards('pikachu');
checkImageService();
window.setInterval(checkImageService, 60000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') checkImageService();
});

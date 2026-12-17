const API_BASE = 'https://api.tcgdex.net/v2/en';
const IMAGE_SERVICE_PROBE_URL = 'https://assets.tcgdex.net/en/base/basep/1/low.webp';
const COLLECTION_KEY = 'cardfolio.collection.v1';
const STARTED_KEY = 'cardfolio.binder.started.v1';
const TYPE_KEY = 'cardfolio.binder.type.v1';
const COLOR_KEY = 'cardfolio.binder.color.v1';
const BINDERS_KEY = 'cardfolio.binders.v1';
const ACTIVE_BINDER_KEY = 'cardfolio.activeBinder.v1';
const THEME_KEY = 'cardfolio.theme.v1';
const UPLOAD_DATABASE = 'cardfolio.uploads.v1';
const UPLOAD_STORE = 'card-images';
const IMAGE_FALLBACKS = {
  'basep-1': 'https://images.pokemontcg.io/basep/1_hires.png',
  'basep-4': 'https://images.pokemontcg.io/basep/4_hires.png',
  'cel25-5': 'https://images.pokemontcg.io/cel25/5_hires.png'
};
const DEFAULT_TYPE = 9;
const DEFAULT_COLOR = '#ff7077';
const RESULTS_PER_PAGE = 18;
const BINDER_SORT_MODES = ['manual', 'alphabetical', 'color', 'type'];
const POKEMON_TYPE_ORDER = ['Fire', 'Fighting', 'Lightning', 'Grass', 'Water', 'Psychic', 'Fairy', 'Dragon', 'Darkness', 'Metal', 'Colorless'];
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
  manageBinders: document.querySelector('#manage-binders'),
  binderManagement: document.querySelector('#binder-management'),
  closeBinderManagement: document.querySelector('#close-binder-management'),
  renameBinderForm: document.querySelector('#rename-binder-form'),
  binderName: document.querySelector('#binder-name'),
  binderNameError: document.querySelector('#binder-name-error'),
  deleteBinder: document.querySelector('#delete-binder'),
  binderDeleteConfirmation: document.querySelector('#binder-delete-confirmation'),
  deleteBinderName: document.querySelector('#delete-binder-name'),
  cancelDeleteBinder: document.querySelector('#cancel-delete-binder'),
  confirmDeleteBinder: document.querySelector('#confirm-delete-binder'),
  themeSwitch: document.querySelector('.theme-switch'),
  cancelNewBinder: document.querySelector('#cancel-new-binder'),
  binderLink: document.querySelector('#binder-link'),
  cardsLink: document.querySelector('#cards-link'),
  typeScreen: document.querySelector('#type-screen'),
  typeOptions: document.querySelector('#type-options'),
  workspace: document.querySelector('#workspace'),
  binderPanel: document.querySelector('#binder-panel'),
  binderTitle: document.querySelector('#binder-title'),
  binderCount: document.querySelector('#binder-count'),
  binderValue: document.querySelector('#binder-value'),
  binderValueLabel: document.querySelector('#binder-value .binder-value-label'),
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
  binderSort: document.querySelector('#binder-sort'),
  binderSortStatus: document.querySelector('#binder-sort-status'),
  uploadCards: document.querySelector('#upload-cards'),
  cardImageInput: document.querySelector('#card-image-input'),
  uploadStatus: document.querySelector('#upload-status'),
  clearBinder: document.querySelector('#clear-binder'),
  cardsPanel: document.querySelector('#cards-panel'),
  searchInput: document.querySelector('#search-input'),
  showUnavailableArtwork: document.querySelector('#show-unavailable-artwork'),
  themeFilter: document.querySelector('#theme-filter'),
  searchSort: document.querySelector('#search-sort'),
  searchSortStatus: document.querySelector('#search-sort-status'),
  cardResults: document.querySelector('#card-results'),
  loadMore: document.querySelector('#load-more'),
  apiError: document.querySelector('#api-error'),
  cardDialog: document.querySelector('#card-dialog'),
  cardDetails: document.querySelector('#card-details'),
  closeCardDetails: document.querySelector('#close-card-details'),
  clearConfirmation: document.querySelector('#clear-confirmation'),
  cancelClear: document.querySelector('#cancel-clear'),
  confirmClear: document.querySelector('#confirm-clear')
};

const binders = loadBinders();
let activeBinderId = loadActiveBinderId(binders);
let activeBinder = binders.find(binder => binder.id === activeBinderId) || null;
let binderType = activeBinder ? activeBinder.type : loadBinderType();
let binderColor = activeBinder ? activeBinder.color : loadBinderColor();
let binderSortMode = activeBinder ? activeBinder.sortMode : 'manual';
let collection = activeBinder ? activeBinder.collection : [];
let binderOpen = false;
let activeSpread = 0;
let activeMobilePage = 0;
let wasMobileBinder = window.matchMedia('(max-width: 560px)').matches;
let themePreference = loadThemePreference();
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
let searchTerm = '';
let resultCards = [];
let rawResultCards = [];
let resultPage = 1;
let searchRequest = 0;
let searchSortRequest = 0;
let binderSortRequest = 0;
let binderValueRequest = 0;
let searchSortMode = 'relevance';
let searchTimer;
let imageServiceRequest = 0;
let cardDetailsRequest = 0;
let typeChooserTimer;
let pendingUploadIndex = null;
const pendingCardAdds = new Set();
const unavailableArtworkIds = new Set();
const cardDetailsCache = new Map();
const cardDetailsLoads = new Map();
const setReleaseDateCache = new Map();
const uploadedImageUrls = new Map();
const uploadedImageLoads = new Map();
let setsRequest = null;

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
          sortMode: BINDER_SORT_MODES.includes(binder.sortMode) ? binder.sortMode : 'manual',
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
    sortMode: 'manual',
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
  elements.binderSelect.value = activeBinderId || '';
}

function nextBinderName() {
  let number = 1;
  while (binders.some(binder => binder.name.toLowerCase() === `binder ${number}`)) number += 1;
  return `Binder ${number}`;
}

function showBinderManagement() {
  if (!activeBinder) return;
  elements.binderName.value = activeBinder.name;
  elements.binderNameError.hidden = true;
  elements.binderDeleteConfirmation.hidden = true;
  elements.binderManagement.showModal();
  elements.binderName.focus();
}

function deleteActiveBinder() {
  if (!activeBinder) return;
  binderSortRequest += 1;
  elements.binderSort.disabled = false;
  const deletedIndex = binders.findIndex(binder => binder.id === activeBinder.id);
  if (deletedIndex < 0) {
    console.error(`Could not find active binder to delete: ${activeBinder.id}`);
    return;
  }
  cleanupUploadedImages(binders[deletedIndex].collection);
  binders.splice(deletedIndex, 1);
  activeBinder = null;
  activeBinderId = null;
  elements.binderValue.hidden = true;
  elements.binderManagement.close();

  if (binders.length) {
    activateBinder(binders[Math.min(deletedIndex, binders.length - 1)].id);
    return;
  }

  collection = [];
  binderType = DEFAULT_TYPE;
  binderColor = DEFAULT_COLOR;
  binderSortMode = 'manual';
  binderOpen = false;
  activeSpread = 0;
  activeMobilePage = 0;
  elements.workspace.hidden = true;
  elements.nav.hidden = true;
  elements.binderTools.hidden = true;
  elements.binderSelect.innerHTML = '';
  history.replaceState(null, '', `${location.pathname}${location.search}`);
  try {
    localStorage.setItem(BINDERS_KEY, JSON.stringify(binders));
    localStorage.removeItem(ACTIVE_BINDER_KEY);
    localStorage.removeItem(COLLECTION_KEY);
  } catch (error) {
    console.error('Could not delete the saved binder.', error);
  }
  setBinderColor(DEFAULT_COLOR);
  showTypeChooser();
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
  binderSortRequest += 1;
  elements.binderSort.disabled = false;
  if (activeBinder) saveActiveBinder();
  activeBinder = selected;
  activeBinderId = selected.id;
  binderType = selected.type;
  binderColor = selected.color;
  binderSortMode = selected.sortMode;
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
  clearTimeout(typeChooserTimer);
  positionTypeChooser();
  elements.typeScreen.hidden = false;
  elements.cancelNewBinder.hidden = !activeBinder;
  elements.typeScreen.classList.remove('is-leaving');
  requestAnimationFrame(() => elements.typeScreen.classList.add('is-open'));
}

function dismissTypeChooser() {
  clearTimeout(typeChooserTimer);
  elements.typeScreen.classList.remove('is-open');
  elements.typeScreen.classList.add('is-leaving');
  typeChooserTimer = window.setTimeout(() => {
    elements.typeScreen.hidden = true;
    elements.typeScreen.classList.remove('is-leaving');
  }, 260);
}

function saveActiveBinder() {
  if (!activeBinder) return;
  activeBinder.type = binderType;
  activeBinder.color = binderColor;
  activeBinder.sortMode = binderSortMode;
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
  if (card.uploadedImageId) return uploadedImageUrls.get(card.uploadedImageId) || '';
  return card.image ? `${card.image}/${quality}.webp` : '';
}

function openUploadDatabase() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('This browser does not support local image storage.'));
      return;
    }
    const request = window.indexedDB.open(UPLOAD_DATABASE, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(UPLOAD_STORE)) {
        database.createObjectStore(UPLOAD_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open local image storage.'));
  });
}

function storeUploadedImage(imageId, file) {
  return openUploadDatabase().then(database => new Promise((resolve, reject) => {
    const transaction = database.transaction(UPLOAD_STORE, 'readwrite');
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error || new Error('Could not save this image.'));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error || new Error('Saving this image was cancelled.'));
    };
    transaction.objectStore(UPLOAD_STORE).put(file, imageId);
  }));
}

function readUploadedImage(imageId) {
  return openUploadDatabase().then(database => new Promise((resolve, reject) => {
    const request = database.transaction(UPLOAD_STORE, 'readonly')
      .objectStore(UPLOAD_STORE)
      .get(imageId);
    request.onsuccess = () => {
      database.close();
      resolve(request.result || null);
    };
    request.onerror = () => {
      database.close();
      reject(request.error || new Error('Could not read this saved image.'));
    };
  }));
}

function deleteStoredUploadedImage(imageId) {
  return openUploadDatabase().then(database => new Promise((resolve, reject) => {
    const transaction = database.transaction(UPLOAD_STORE, 'readwrite');
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error || new Error('Could not remove this saved image.'));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error || new Error('Removing this saved image was cancelled.'));
    };
    transaction.objectStore(UPLOAD_STORE).delete(imageId);
  }));
}

async function getUploadedImageUrl(imageId) {
  if (uploadedImageUrls.has(imageId)) return uploadedImageUrls.get(imageId);
  if (uploadedImageLoads.has(imageId)) return uploadedImageLoads.get(imageId);
  const load = readUploadedImage(imageId).then(blob => {
    if (!blob) throw new Error('The saved image is missing from this browser.');
    const url = URL.createObjectURL(blob);
    uploadedImageUrls.set(imageId, url);
    return url;
  });
  uploadedImageLoads.set(imageId, load);
  try {
    return await load;
  } finally {
    uploadedImageLoads.delete(imageId);
  }
}

async function hydrateUploadedImages(container) {
  const images = Array.from(container.querySelectorAll('img[data-uploaded-image-id]'));
  await Promise.all(images.map(async image => {
    const imageId = image.dataset.uploadedImageId;
    try {
      const url = await getUploadedImageUrl(imageId);
      if (!image.isConnected) return;
      const placeholder = image.parentElement?.querySelector('.artwork-unavailable');
      image.addEventListener('load', () => {
        if (placeholder) placeholder.hidden = true;
      }, { once: true });
      image.src = url;
      if (image.complete && image.naturalWidth > 0 && placeholder) placeholder.hidden = true;
    } catch (error) {
      console.error(`Could not load uploaded card image ${imageId}.`, error);
      image.hidden = true;
      const placeholder = image.parentElement?.querySelector('.artwork-unavailable');
      if (placeholder) placeholder.hidden = false;
    }
  }));
}

async function removeUploadedImage(imageId) {
  const url = uploadedImageUrls.get(imageId);
  if (url) URL.revokeObjectURL(url);
  uploadedImageUrls.delete(imageId);
  uploadedImageLoads.delete(imageId);
  await deleteStoredUploadedImage(imageId);
}

function cleanupUploadedImages(cards) {
  cards.filter(card => card?.uploadedImageId).forEach(card => {
    removeUploadedImage(card.uploadedImageId).catch(error => {
      console.error(`Could not clean up uploaded image ${card.uploadedImageId}.`, error);
    });
  });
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

function artworkPlaceholder(cardName = '', hidden = false) {
  return `<span class="artwork-unavailable"${hidden ? ' hidden' : ''}>
    <span class="placeholder-mark" aria-hidden="true"></span>
    ${cardName ? `<span class="placeholder-card-name">${escapeHtml(cardName)}</span>` : ''}
    <span class="placeholder-title">Artwork unavailable</span>
    <span class="placeholder-subtitle">Card preview</span>
  </span>`;
}

function renderLeaf(cards, firstIndex) {
  return Array.from({ length: binderType }, (_, slot) => {
    const card = cards[slot];
    const slotIndex = firstIndex + slot;
    if (!card) {
      return `<div class="binder-pocket empty" data-slot-index="${slotIndex}">
        <button class="pocket-select" type="button" data-action="focus-cards" data-slot-index="${slotIndex}" aria-label="Find a card for pocket ${slotIndex + 1}">
          <span class="slot-number">${slotIndex + 1}</span><span class="pocket-add" aria-hidden="true">+</span>
        </button>
        <button class="pocket-upload" type="button" data-action="upload-to-slot" data-slot-index="${slotIndex}" aria-label="Upload an image to pocket ${slotIndex + 1}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4m0 0L7 9m5-5 5 5M5 14v5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5"></path></svg>
        </button>
      </div>`;
    }
    const url = imageUrl(card);
    const fallbackUrl = fallbackImageUrl(card);
    const uploadedImage = Boolean(card.uploadedImageId);
    return `<div class="binder-pocket has-card" data-slot-index="${slotIndex}" draggable="true">
      <span class="slot-number">${slotIndex + 1}</span>
      <button class="binder-card-details" type="button" data-action="show-card" data-card-id="${escapeHtml(card.id)}" aria-label="View details for ${escapeHtml(card.name)} in pocket ${slotIndex + 1}">
        ${url || uploadedImage ? `<img class="binder-card-image" ${url ? `src="${escapeHtml(url)}"` : ''} ${uploadedImage ? `data-uploaded-image-id="${escapeHtml(card.uploadedImageId)}"` : `data-fallback-src="${escapeHtml(fallbackUrl)}"`} alt="" loading="lazy" draggable="false">` : ''}
        ${artworkPlaceholder(card.name, Boolean(url))}
      </button>
      <button class="remove-card" type="button" data-action="remove-card" data-slot-index="${slotIndex}" aria-label="Remove ${escapeHtml(card.name)}">×</button>
    </div>`;
  }).join('');
}

function renderBinder(preserveSearchScroll = false) {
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
  const cardCount = collection.filter(Boolean).length;
  elements.binderCount.textContent = `${cardCount} ${cardCount === 1 ? 'card' : 'cards'}`;
  elements.binderCount.setAttribute('aria-label', `${cardCount} ${cardCount === 1 ? 'card' : 'cards'} in binder`);
  elements.toggleBinder.textContent = binderOpen ? 'Close Binder' : 'Open Binder';
  elements.toggleBinder.setAttribute('aria-expanded', String(binderOpen));
  elements.binderSort.value = binderSortMode;
  elements.previousPage.disabled = !binderOpen
    || (isMobileBinder() ? activeSpread === 0 && activeMobilePage === 0 : activeSpread === 0);
  elements.nextPage.disabled = false;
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
  void hydrateUploadedImages(elements.leftPage);
  void hydrateUploadedImages(elements.rightPage);
  renderCards(preserveSearchScroll);
  void refreshBinderValue();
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

function compareCardNames(first, second) {
  return String(first.name || '').localeCompare(String(second.name || ''), undefined, {
    sensitivity: 'base',
    numeric: true
  });
}

function cardTypeRank(card) {
  const category = String(card.category || '').toLowerCase();
  const ranks = { pokemon: 0, trainer: 1, energy: 2 };
  return Object.prototype.hasOwnProperty.call(ranks, category) ? ranks[category] : 3;
}

function cardColorRank(card) {
  const energyName = card.category === 'Energy'
    ? String(card.name || '').match(/^(.+?) Energy$/i)?.[1]
    : '';
  const types = [
    ...(Array.isArray(card.types) ? card.types : []),
    energyName,
    card.energyType,
    card.trainerType
  ].filter(Boolean);
  const ranks = types.map(type => {
    const rank = POKEMON_TYPE_ORDER.indexOf(type);
    return rank < 0 ? POKEMON_TYPE_ORDER.length : rank;
  });
  return ranks.length ? Math.min(...ranks) : POKEMON_TYPE_ORDER.length + 1;
}

function sortBinderCards(cards, mode) {
  const ordered = cards.filter(Boolean);
  if (mode === 'alphabetical') return ordered.sort(compareCardNames);
  if (mode === 'color') {
    return ordered.sort((first, second) =>
      cardColorRank(first) - cardColorRank(second)
      || compareCardNames(first, second)
    );
  }
  if (mode === 'type') {
    return ordered.sort((first, second) =>
      cardTypeRank(first) - cardTypeRank(second)
      || compareCardNames(first, second)
    );
  }
  return cards;
}

function renderCards(preserveScroll = false) {
  const scrollTop = preserveScroll ? elements.cardResults.scrollTop : 0;
  const addedIds = new Set(collection.filter(Boolean).map(card => card.id));
  const visibleCards = elements.showUnavailableArtwork.checked
    ? resultCards
    : resultCards.filter(card => {
      const url = imageUrl(card, 'low') || imageUrl(card);
      return url && !unavailableArtworkIds.has(card.id);
    });
  elements.cardResults.innerHTML = visibleCards.length ? visibleCards.map(card => {
    const alreadyAdded = addedIds.has(card.id);
    const url = imageUrl(card, 'low') || imageUrl(card);
    const fallbackUrl = fallbackImageUrl(card);
    return `<article class="card-result" data-card-id="${escapeHtml(card.id)}" draggable="true">
      <div class="card-art">
        <button class="card-details-button" type="button" data-action="show-card" data-card-id="${escapeHtml(card.id)}" aria-label="View details for ${escapeHtml(card.name)}">
          ${url ? `<img src="${escapeHtml(url)}" data-result-card-image="true" data-card-id="${escapeHtml(card.id)}" data-fallback-src="${escapeHtml(fallbackUrl)}" alt="" loading="lazy" draggable="false">` : ''}
          ${artworkPlaceholder('', Boolean(url))}
        </button>
        <button class="card-add" type="button" data-action="add-card" data-card-id="${escapeHtml(card.id)}" aria-label="${alreadyAdded ? 'Already in binder' : `Add ${escapeHtml(card.name)} to binder`}" ${alreadyAdded ? 'disabled' : ''}>${alreadyAdded ? '✓' : '+'}</button>
      </div>
      <div class="card-name" title="${escapeHtml(card.name)}">${escapeHtml(card.name)}</div>
    </article>`;
  }).join('') : '<p class="artwork-filter-empty">No cards match this artwork filter.</p>';
  if (preserveScroll) elements.cardResults.scrollTop = scrollTop;
  elements.loadMore.hidden = resultCards.length < resultPage * RESULTS_PER_PAGE;
}

async function getCardDetails(cardId) {
  if (cardDetailsCache.has(cardId)) return cardDetailsCache.get(cardId);
  if (cardDetailsLoads.has(cardId)) return cardDetailsLoads.get(cardId);
  const request = fetch(`${API_BASE}/cards/${encodeURIComponent(cardId)}`).then(async response => {
    if (!response.ok) throw new Error(`TCGdex returned ${response.status}`);
    const details = await response.json();
    cardDetailsCache.set(cardId, details);
    return details;
  });
  cardDetailsLoads.set(cardId, request);
  try {
    return await request;
  } finally {
    cardDetailsLoads.delete(cardId);
  }
}

function getTcgDexMarketPrice(card) {
  const pricing = card.pricing?.tcgplayer;
  if (!pricing || pricing.unit !== 'USD') return null;
  const offers = Object.entries(pricing)
    .filter(([, value]) => value && typeof value === 'object'
      && Number.isFinite(value.marketPrice)
      && value.marketPrice >= 0)
    .map(([variant, value]) => ({ variant, amount: value.marketPrice }));
  if (!offers.length) return null;
  return offers.sort((first, second) => first.amount - second.amount)[0];
}

function formatUsd(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD'
  }).format(amount);
}

async function refreshBinderValue() {
  const request = ++binderValueRequest;
  const binderId = activeBinder?.id;
  const cards = collection.filter(Boolean);
  elements.binderValue.hidden = !activeBinder;
  if (!cards.length) {
    elements.binderValue.dataset.state = 'success';
    elements.binderValueLabel.textContent = `TCGdex · ${formatUsd(0)}`;
    elements.binderValue.setAttribute('aria-label', 'Estimated binder value from TCGdex: zero US dollars');
    elements.binderValue.title = 'Estimated using TCGPlayer market prices provided by TCGdex.';
    return;
  }

  elements.binderValue.dataset.state = 'loading';
  elements.binderValueLabel.textContent = 'Calculating value...';
  elements.binderValue.setAttribute('aria-label', 'Calculating estimated binder value');
  try {
    const prices = await Promise.all(cards.map(async card => {
      if (card.uploadedImageId) return null;
      const details = card.pricing ? card : { ...card, ...await getCardDetails(card.id) };
      return getTcgDexMarketPrice(details);
    }));
    if (request !== binderValueRequest || activeBinder?.id !== binderId) return;
    const availablePrices = prices.filter(Boolean);
    if (!availablePrices.length) {
      elements.binderValue.dataset.state = 'unavailable';
      elements.binderValueLabel.textContent = 'Value unavailable';
      elements.binderValue.setAttribute('aria-label', 'No TCGPlayer market prices available for cards in this binder');
      elements.binderValue.title = 'TCGdex does not currently have USD market prices for these cards.';
      return;
    }

    const total = availablePrices.reduce((sum, price) => sum + price.amount, 0);
    const coverage = `${availablePrices.length}/${cards.length} priced`;
    elements.binderValue.dataset.state = availablePrices.length === cards.length ? 'success' : 'partial';
    elements.binderValueLabel.textContent = `TCGdex · ${formatUsd(total)}${availablePrices.length === cards.length ? '' : ` · ${coverage}`}`;
    elements.binderValue.setAttribute('aria-label', `Estimated binder value from TCGdex: ${formatUsd(total)}; ${coverage}`);
    elements.binderValue.title = `Estimated from the lowest available TCGPlayer market finish in TCGdex. ${coverage}; ungraded, condition may vary.`;
  } catch (error) {
    if (request !== binderValueRequest || activeBinder?.id !== binderId) return;
    console.error('Could not calculate the binder value from TCGdex prices.', error);
    elements.binderValue.dataset.state = 'error';
    elements.binderValueLabel.textContent = 'Value unavailable';
    elements.binderValue.setAttribute('aria-label', 'Binder value could not be calculated');
    elements.binderValue.title = 'Card prices could not be loaded. Check your connection and try again.';
  }
}

async function getSetReleaseYear(setId) {
  if (!setId) return 0;
  if (setReleaseDateCache.has(setId)) return setReleaseDateCache.get(setId);
  const request = fetch(`${API_BASE}/sets/${encodeURIComponent(setId)}`).then(async response => {
    if (!response.ok) throw new Error(`TCGdex returned ${response.status}`);
    const set = await response.json();
    const year = Number(set.releaseDate?.slice(0, 4));
    return Number.isInteger(year) ? year : 0;
  });
  setReleaseDateCache.set(setId, request);
  try {
    return await request;
  } catch (error) {
    setReleaseDateCache.delete(setId);
    throw error;
  }
}

async function sortSearchResults() {
  const request = ++searchSortRequest;
  const mode = searchSortMode;
  elements.searchSortStatus.hidden = true;
  elements.searchSortStatus.dataset.state = 'idle';
  if (mode === 'relevance') {
    resultCards = rawResultCards.slice();
    renderCards();
    return;
  }
  if (!rawResultCards.length) return;

  elements.searchSortStatus.hidden = false;
  elements.searchSortStatus.dataset.state = 'pending';
  elements.searchSortStatus.textContent = 'Sorting cards...';
  try {
    const detailedCards = await Promise.all(rawResultCards.map(async card => ({
      ...card,
      ...await getCardDetails(card.id)
    })));
    let years = [];
    if (mode === 'year') {
      years = await Promise.all(detailedCards.map(card =>
        getSetReleaseYear(card.set?.id)
      ));
    }
    if (request !== searchSortRequest) return;

    const indexedCards = detailedCards.map((card, index) => ({ card, index }));
    indexedCards.sort((first, second) => {
      let comparison = 0;
      if (mode === 'type') {
        comparison = cardColorRank(first.card) - cardColorRank(second.card)
          || compareCardNames(first.card, second.card);
      } else if (mode === 'year') {
        comparison = (years[second.index] || 0) - (years[first.index] || 0)
          || compareCardNames(first.card, second.card);
      } else if (mode === 'artist') {
        const firstArtist = String(first.card.illustrator || '').trim();
        const secondArtist = String(second.card.illustrator || '').trim();
        comparison = !firstArtist ? (secondArtist ? 1 : 0)
          : !secondArtist ? -1
            : firstArtist.localeCompare(secondArtist, undefined, { sensitivity: 'base' });
        if (!comparison) comparison = compareCardNames(first.card, second.card);
      }
      return comparison || first.index - second.index;
    });
    resultCards = indexedCards.map(entry => entry.card);
    renderCards();
    elements.searchSortStatus.hidden = true;
    elements.searchSortStatus.dataset.state = 'success';
  } catch (error) {
    if (request !== searchSortRequest) return;
    console.error(`Could not sort search results by ${mode}.`, error);
    elements.searchSortStatus.dataset.state = 'error';
    elements.searchSortStatus.textContent = 'Search results could not be sorted. Check your connection and try again.';
  }
}

function renderCardDetails(card) {
  const image = imageUrl(card) || imageUrl(card, 'low');
  const fallback = fallbackImageUrl(card);
  const types = Array.isArray(card.types) ? card.types : [];
  const marketPrice = card.uploadedImageId ? null : getTcgDexMarketPrice(card);
  const priceVariant = marketPrice
    ? marketPrice.variant.replace(/([A-Z])/g, ' $1').replace(/^./, character => character.toUpperCase())
    : '';
  const stats = [
    ['Category', card.category],
    ['HP', card.hp ? `${card.hp} HP` : ''],
    ['Type', types.join(', ')],
    ['Stage', card.stage],
    ['Set', card.set?.name],
    ['Card number', card.localId],
    ['Rarity', card.rarity],
    ['Illustrator', card.illustrator]
  ].filter(([, value]) => value);
  const abilities = Array.isArray(card.abilities) ? card.abilities : [];
  const attacks = Array.isArray(card.attacks) ? card.attacks : [];
  const moveMarkup = (move, kind) => {
    const cost = Array.isArray(move.cost) ? move.cost.join(' + ') : '';
    const details = [cost, move.damage].filter(Boolean).join(' / ');
    return `<li><div class="move-heading"><strong>${escapeHtml(move.name || kind)}</strong>${details ? `<span>${escapeHtml(details)}</span>` : ''}</div>${move.effect ? `<p>${escapeHtml(move.effect)}</p>` : ''}</li>`;
  };

  elements.cardDetails.innerHTML = `
    <div class="card-detail-layout">
      <div class="card-detail-art">
        ${image ? `<img class="card-detail-image" src="${escapeHtml(image)}" data-fallback-src="${escapeHtml(fallback)}" alt="${escapeHtml(card.name)}">` : ''}
        ${artworkPlaceholder('', Boolean(image))}
      </div>
      <div class="card-detail-copy">
        <p class="card-detail-kicker">${escapeHtml(card.category || 'Pokémon card')}</p>
        <h2 id="card-dialog-title">${escapeHtml(card.name || 'Card details')}</h2>
        ${stats.length ? `<dl class="card-detail-stats">${stats.map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join('')}</dl>` : ''}
        ${!card.uploadedImageId ? `<section class="card-price">
          <h3>Estimated card value</h3>
          <strong>${marketPrice ? formatUsd(marketPrice.amount) : 'Price unavailable'}</strong>
          <p>${marketPrice
            ? `TCGPlayer market via TCGdex · lowest listed ${escapeHtml(priceVariant)} finish. Ungraded; condition may vary.`
            : 'No USD TCGPlayer market price is currently available from TCGdex.'}</p>
        </section>` : ''}
        ${card.description ? `<p class="card-description">${escapeHtml(card.description)}</p>` : ''}
        ${abilities.length ? `<section class="card-moves"><h3>Abilities</h3><ul>${abilities.map(move => moveMarkup(move, 'Ability')).join('')}</ul></section>` : ''}
        ${attacks.length ? `<section class="card-moves"><h3>Attacks</h3><ul>${attacks.map(move => moveMarkup(move, 'Attack')).join('')}</ul></section>` : ''}
        ${card.weaknesses?.length ? `<p class="card-detail-note"><strong>Weaknesses:</strong> ${escapeHtml(card.weaknesses.map(weakness => `${weakness.type || ''} ${weakness.value || ''}`.trim()).join(', '))}</p>` : ''}
        ${card.category === 'Pokemon' && !card.uploadedImageId ? `<section class="card-evolutions" id="card-evolutions" aria-live="polite">
          <h3>Evolution path</h3>
          <p class="evolution-loading">Finding earlier and later forms...</p>
        </section>` : ''}
      </div>
    </div>`;
}

async function fetchCardList(filters) {
  const params = new URLSearchParams(filters);
  const response = await fetch(`${API_BASE}/cards?${params}`);
  if (!response.ok) throw new Error(`TCGdex returned ${response.status}`);
  return response.json();
}

async function getEvolutionOptions(card) {
  const previous = [];
  const seen = new Set([card.name.toLocaleLowerCase()]);
  let current = card;
  for (let depth = 0; depth < 6 && current.evolveFrom; depth += 1) {
    const parentName = current.evolveFrom.trim();
    const normalizedName = parentName.toLocaleLowerCase();
    if (seen.has(normalizedName)) break;
    seen.add(normalizedName);
    const candidates = await fetchCardList({ name: parentName });
    const parentCandidate = candidates.find(candidate =>
      candidate.name.toLocaleLowerCase() === normalizedName
    );
    if (!parentCandidate) {
      previous.unshift({ name: parentName });
      break;
    }
    current = await getCardDetails(parentCandidate.id);
    previous.unshift(current);
  }

  const nextCandidates = await fetchCardList({ evolveFrom: card.name });
  const next = [];
  const seenNext = new Set();
  for (const candidate of nextCandidates) {
    const normalizedName = candidate.name.toLocaleLowerCase();
    if (seenNext.has(normalizedName) || normalizedName === card.name.toLocaleLowerCase()) continue;
    seenNext.add(normalizedName);
    next.push(candidate);
  }
  next.sort(compareCardNames);
  return { previous, next };
}

function evolutionCardMarkup(card) {
  if (!card.id) return `<span class="evolution-name">${escapeHtml(card.name)}</span>`;
  return `<button class="evolution-card" type="button" data-action="show-card" data-card-id="${escapeHtml(card.id)}">${escapeHtml(card.name)}</button>`;
}

async function loadEvolutionOptions(card, request) {
  try {
    const options = await getEvolutionOptions(card);
    if (request !== cardDetailsRequest || !elements.cardDialog.open) return;
    const section = elements.cardDetails.querySelector('#card-evolutions');
    if (!section) return;
    const groups = [
      ['Earlier forms', options.previous],
      ['Later forms', options.next]
    ].filter(([, forms]) => forms.length);
    section.innerHTML = `<h3>Evolution path</h3>${groups.length
      ? groups.map(([label, forms]) => `<div class="evolution-group"><h4>${label}</h4><div class="evolution-list">${forms.map(evolutionCardMarkup).join('')}</div></div>`).join('')
      : '<p class="evolution-empty">No earlier or later forms were found for this card.</p>'}`;
  } catch (error) {
    if (request !== cardDetailsRequest || !elements.cardDialog.open) return;
    console.error(`Could not load evolution options for ${card.name}.`, error);
    const section = elements.cardDetails.querySelector('#card-evolutions');
    if (section) section.innerHTML = '<h3>Evolution path</h3><p class="evolution-error">Evolution options could not be loaded. Check your connection and try again.</p>';
  }
}

function displayCardDetails(card, request) {
  renderCardDetails(card);
  if (card.category === 'Pokemon' && !card.uploadedImageId) {
    void loadEvolutionOptions(card, request);
  }
}

async function showCardDetails(cardId) {
  const request = ++cardDetailsRequest;
  const card = resultCards.find(item => item.id === cardId)
    || collection.find(item => item?.id === cardId)
    || { id: cardId, name: 'Card details' };
  elements.cardDetails.innerHTML = `
    <div class="card-details-loading">
      <h2 id="card-dialog-title">Loading card details...</h2>
      <p>Loading details for ${escapeHtml(card.name)}.</p>
    </div>`;
  if (!elements.cardDialog.open) elements.cardDialog.showModal();

  if (cardDetailsCache.has(cardId)) {
    displayCardDetails(cardDetailsCache.get(cardId), request);
    return;
  }

  if (card.uploadedImageId) {
    try {
      await getUploadedImageUrl(card.uploadedImageId);
    } catch (error) {
      console.error(`Could not load uploaded card image ${card.uploadedImageId}.`, error);
    }
    if (request === cardDetailsRequest && elements.cardDialog.open) {
      displayCardDetails({ ...card, category: card.category || 'Uploaded image' }, request);
    }
    return;
  }

  try {
    const details = await getCardDetails(cardId);
    if (request === cardDetailsRequest && elements.cardDialog.open) displayCardDetails(details, request);
  } catch (error) {
    if (request !== cardDetailsRequest || !elements.cardDialog.open) return;
    console.error(`Could not load details for card ${cardId}.`, error);
    elements.cardDetails.innerHTML = `
      <div class="card-detail-copy card-detail-error">
        <h2 id="card-dialog-title">${escapeHtml(card.name)}</h2>
        <p>Card details couldn't be loaded. Check your connection and try again.</p>
      </div>`;
  }
}

async function fetchCards(query, page = 1, append = false) {
  const request = ++searchRequest;
  searchSortRequest += 1;
  elements.searchSortStatus.hidden = true;
  elements.searchSortStatus.dataset.state = 'idle';
  elements.apiError.hidden = true;
  if (!append) {
    elements.cardResults.innerHTML = Array.from({ length: 6 }, () => '<div class="skeleton" aria-hidden="true"></div>').join('');
  }
  const params = new URLSearchParams({
    'pagination:page': String(page),
    'pagination:itemsPerPage': String(RESULTS_PER_PAGE)
  });
  if (query) params.set('name', query);
  const theme = elements.themeFilter.value;
  if (!query || theme) params.set('category', 'Pokemon');
  if (theme) params.set('types', theme);

  try {
    const response = await fetch(`${API_BASE}/cards?${params}`);
    if (!response.ok) throw new Error(`TCGdex returned ${response.status}`);
    const cards = await response.json();
    if (request !== searchRequest) return;
    rawResultCards = append ? rawResultCards.concat(cards) : cards;
    resultCards = rawResultCards.slice();
    resultPage = page;
    renderCards();
    if (!cards.length && !append) {
      elements.cardResults.innerHTML = '<p class="empty-results">No cards found. Try another name.</p>';
      elements.loadMore.hidden = true;
      return;
    }
    if (searchSortMode !== 'relevance') await sortSearchResults();
  } catch (error) {
    if (request !== searchRequest) return;
    console.error('Could not load cards from TCGdex.', error);
    elements.cardResults.innerHTML = '';
    elements.apiError.textContent = 'Cards could not be loaded. Check your connection and try again.';
    elements.apiError.hidden = false;
    elements.loadMore.hidden = true;
  }
}

async function applyBinderSort(mode) {
  if (!BINDER_SORT_MODES.includes(mode) || !activeBinder) return;
  const request = ++binderSortRequest;
  const binderId = activeBinder.id;
  const previousMode = binderSortMode;
  elements.binderSort.disabled = true;
  elements.binderSortStatus.hidden = true;
  elements.binderSortStatus.dataset.state = 'pending';

  try {
    if (mode === 'color' || mode === 'type') {
      const savedCards = collection.filter(card => card && !card.uploadedImageId);
      const details = await Promise.all(savedCards.map(card => getCardDetails(card.id)));
      if (request !== binderSortRequest || activeBinder?.id !== binderId) return;
      const detailsById = new Map(details.map(card => [card.id, card]));
      collection = collection.map(card =>
        card && detailsById.has(card.id) ? { ...card, ...detailsById.get(card.id) } : card
      );
    }

    if (request !== binderSortRequest || activeBinder?.id !== binderId) return;
    binderSortMode = mode;
    if (mode !== 'manual') {
      collection = sortBinderCards(collection, mode);
      if (collection.length) showCollectionIndex(0);
    }
    saveCollection();
    renderBinder();
    elements.binderSortStatus.dataset.state = 'success';
  } catch (error) {
    if (request !== binderSortRequest || activeBinder?.id !== binderId) return;
    console.error(`Could not organize binder by ${mode}.`, error);
    binderSortMode = previousMode;
    elements.binderSort.value = previousMode;
    elements.binderSortStatus.dataset.state = 'error';
    elements.binderSortStatus.textContent = 'Cards could not be organized. Check your connection and try again.';
    elements.binderSortStatus.hidden = false;
  } finally {
    if (request === binderSortRequest && activeBinder?.id === binderId) {
      elements.binderSort.disabled = false;
    }
  }
}

async function addCard(cardId, targetIndex = null) {
  let card = resultCards.find(item => item.id === cardId);
  const binderId = activeBinder?.id;
  if (!card || !binderId || pendingCardAdds.has(cardId) || collection.some(item => item?.id === cardId)) return;
  pendingCardAdds.add(cardId);
  try {
    if ((binderSortMode === 'color' || binderSortMode === 'type') && !cardDetailsCache.has(cardId)) {
      card = { ...card, ...await getCardDetails(cardId) };
    }
    if (activeBinder?.id !== binderId || collection.some(item => item?.id === cardId)) return;
    let index = targetIndex;
    if (!Number.isInteger(index)) {
      index = binderSortMode === 'manual'
        ? collection.length
        : collection.findIndex(item => !item);
      if (index < 0) index = collection.length;
    }
    if (collection[index]) return;
    collection[index] = card;
    if (binderSortMode !== 'manual') collection = sortBinderCards(collection, binderSortMode);
    index = collection.findIndex(item => item?.id === cardId);
    showCollectionIndex(index);
    saveCollection();
    renderBinder(true);
  } catch (error) {
    console.error(`Could not add card ${cardId} to the binder.`, error);
    elements.binderSortStatus.textContent = 'This card could not be added. Check your connection and try again.';
    elements.binderSortStatus.hidden = false;
  } finally {
    pendingCardAdds.delete(cardId);
  }
}

async function addUploadedCards(files, preferredIndex = null) {
  const uploadedCards = [];
  const errors = [];
  for (const file of files) {
    if (!file.type.startsWith('image/')) {
      errors.push(`${file.name}: choose an image file.`);
      continue;
    }
    const imageId = `uploaded-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    let stored = false;
    try {
      await storeUploadedImage(imageId, file);
      stored = true;
      uploadedImageUrls.set(imageId, URL.createObjectURL(file));
      const name = file.name.replace(/\.[^.]+$/, '').trim() || 'Uploaded card';
      uploadedCards.push({ id: imageId, name, category: 'Uploaded image', uploadedImageId: imageId });
    } catch (error) {
      console.error(`Could not save uploaded image ${file.name}.`, error);
      uploadedImageUrls.delete(imageId);
      if (stored) {
        deleteStoredUploadedImage(imageId).catch(cleanupError => {
          console.error(`Could not clean up failed upload ${file.name}.`, cleanupError);
        });
      }
      errors.push(`${file.name}: couldn't be saved in this browser.`);
    }
  }

  let added = 0;
  for (const card of uploadedCards) {
    let index;
    if (Number.isInteger(preferredIndex)) {
      if (collection[preferredIndex]) {
        errors.push(`${card.name}: the selected pocket is no longer empty.`);
        cleanupUploadedImages([card]);
        continue;
      }
      index = preferredIndex;
    } else {
      index = binderSortMode === 'manual'
        ? collection.length
        : collection.findIndex(item => !item);
      if (index < 0) index = collection.length;
    }
    if (collection[index]) {
      errors.push(`${card.name}: the selected pocket is no longer empty.`);
      cleanupUploadedImages([card]);
      continue;
    }
    collection[index] = card;
    showCollectionIndex(index);
    preferredIndex = null;
    added += 1;
  }

  if (added) {
    if (binderSortMode !== 'manual') collection = sortBinderCards(collection, binderSortMode);
    const lastAdded = uploadedCards[uploadedCards.length - 1];
    const lastAddedIndex = lastAdded
      ? collection.findIndex(card => card?.id === lastAdded.id)
      : -1;
    if (lastAddedIndex >= 0) showCollectionIndex(lastAddedIndex);
    saveCollection();
    renderBinder();
  }
  return { added, errors };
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
  binderSortMode = 'manual';
  showCollectionIndex(targetIndex);
  saveCollection();
  renderBinder();
}

elements.typeOptions.addEventListener('click', event => {
  const choice = event.target.closest('[data-binder-type]');
  const type = Number(choice?.dataset.binderType);
  if (!choice || !BINDER_TYPES[type]) return;
  if (activeBinder) saveActiveBinder();
  binderSortMode = 'manual';
  const binder = {
    id: `binder-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: nextBinderName(),
    type,
    color: DEFAULT_COLOR,
    sortMode: 'manual',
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
  fetchCards('');
  dismissTypeChooser();
});

elements.newBinder.addEventListener('click', showTypeChooser);
elements.manageBinders.addEventListener('click', showBinderManagement);
elements.cancelNewBinder.addEventListener('click', dismissTypeChooser);
elements.binderSelect.addEventListener('change', () => activateBinder(elements.binderSelect.value));
elements.renameBinderForm.addEventListener('submit', event => {
  event.preventDefault();
  if (!activeBinder) return;
  const name = elements.binderName.value.trim();
  if (!name) {
    elements.binderNameError.textContent = 'Enter a name for this binder.';
    elements.binderNameError.hidden = false;
    elements.binderName.focus();
    return;
  }
  const duplicate = binders.some(binder =>
    binder.id !== activeBinder.id && binder.name.toLowerCase() === name.toLowerCase()
  );
  if (duplicate) {
    elements.binderNameError.textContent = 'Another binder already has that name.';
    elements.binderNameError.hidden = false;
    elements.binderName.focus();
    return;
  }
  activeBinder.name = name;
  saveActiveBinder();
  renderBinderSelect();
  elements.binderName.value = name;
  elements.binderNameError.hidden = true;
  elements.binderManagement.close();
});
elements.deleteBinder.addEventListener('click', () => {
  if (!activeBinder) return;
  elements.deleteBinderName.textContent = activeBinder.name;
  elements.binderDeleteConfirmation.hidden = false;
  elements.confirmDeleteBinder.focus();
});
elements.cancelDeleteBinder.addEventListener('click', () => {
  elements.binderDeleteConfirmation.hidden = true;
  elements.deleteBinder.focus();
});
elements.confirmDeleteBinder.addEventListener('click', deleteActiveBinder);
elements.closeBinderManagement.addEventListener('click', () => elements.binderManagement.close());
elements.binderManagement.addEventListener('click', event => {
  if (event.target === elements.binderManagement) elements.binderManagement.close();
});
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
  renderBinder();
});

elements.binderSort.addEventListener('change', () => {
  elements.binderSortStatus.hidden = true;
  void applyBinderSort(elements.binderSort.value);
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
  if (action.dataset.action === 'show-card') {
    showCardDetails(action.dataset.cardId);
  } else if (action.dataset.action === 'upload-to-slot') {
    const index = Number(action.dataset.slotIndex);
    if (!Number.isInteger(index) || index < 0) return;
    pendingUploadIndex = index;
    elements.cardImageInput.multiple = false;
    elements.uploadStatus.hidden = true;
    elements.cardImageInput.click();
  } else if (action.dataset.action === 'focus-cards') {
    elements.searchInput.focus();
    elements.cardsPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } else if (action.dataset.action === 'remove-card') {
    const index = Number(action.dataset.slotIndex);
    cleanupUploadedImages([collection[index]]);
    collection[index] = null;
    while (collection.length && !collection[collection.length - 1]) collection.pop();
    saveCollection();
    renderBinder();
  }
});

elements.cardResults.addEventListener('click', event => {
  const details = event.target.closest('[data-action="show-card"]');
  if (details) {
    showCardDetails(details.dataset.cardId);
    return;
  }
  const button = event.target.closest('[data-action="add-card"]');
  if (button && !button.disabled) addCard(button.dataset.cardId);
});

elements.uploadCards.addEventListener('click', () => {
  pendingUploadIndex = null;
  elements.cardImageInput.multiple = true;
  elements.uploadStatus.hidden = true;
  elements.cardImageInput.click();
});

elements.cardImageInput.addEventListener('change', async () => {
  const files = Array.from(elements.cardImageInput.files || []);
  const targetIndex = pendingUploadIndex;
  pendingUploadIndex = null;
  elements.cardImageInput.value = '';
  elements.cardImageInput.multiple = true;
  if (!files.length) return;

  elements.uploadCards.disabled = true;
  elements.binderPanel.querySelectorAll('.pocket-upload').forEach(button => {
    button.disabled = true;
  });
  elements.uploadStatus.hidden = false;
  elements.uploadStatus.dataset.state = 'pending';
  elements.uploadStatus.textContent = 'Saving images in this browser...';
  try {
    const result = await addUploadedCards(files, targetIndex);
    const addedMessage = result.added
      ? `Added ${result.added} image${result.added === 1 ? '' : 's'} to the binder.`
      : '';
    const errorMessage = result.errors.join(' ');
    elements.uploadStatus.dataset.state = result.errors.length && !result.added ? 'error' : 'success';
    elements.uploadStatus.textContent = [addedMessage, errorMessage].filter(Boolean).join(' ')
      || 'No images were added.';
  } catch (error) {
    console.error('Could not add uploaded images to the binder.', error);
    elements.uploadStatus.dataset.state = 'error';
    elements.uploadStatus.textContent = 'Images could not be added. Try again.';
  } finally {
    elements.uploadCards.disabled = false;
    elements.binderPanel.querySelectorAll('.pocket-upload').forEach(button => {
      button.disabled = false;
    });
  }
});

elements.clearBinder.addEventListener('click', () => {
  if (collection.some(Boolean)) elements.clearConfirmation.showModal();
});

elements.cancelClear.addEventListener('click', () => elements.clearConfirmation.close());
elements.confirmClear.addEventListener('click', () => {
  elements.clearConfirmation.close();
  cleanupUploadedImages(collection);
  collection = [];
  activeSpread = 0;
  activeMobilePage = 0;
  saveCollection();
  renderBinder();
});

elements.closeCardDetails.addEventListener('click', () => elements.cardDialog.close());
elements.cardDialog.addEventListener('close', () => {
  cardDetailsRequest += 1;
});
elements.cardDialog.addEventListener('click', event => {
  const evolution = event.target.closest('[data-action="show-card"]');
  if (evolution) {
    showCardDetails(evolution.dataset.cardId);
    return;
  }
  if (event.target === elements.cardDialog) elements.cardDialog.close();
});
elements.clearConfirmation.addEventListener('click', event => {
  if (event.target === elements.clearConfirmation) elements.clearConfirmation.close();
});

elements.searchInput.addEventListener('input', () => {
  searchTerm = elements.searchInput.value.trim();
  resultPage = 1;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => fetchCards(searchTerm), 300);
});

elements.showUnavailableArtwork.addEventListener('change', renderCards);

elements.themeFilter.addEventListener('change', () => {
  clearTimeout(searchTimer);
  resultPage = 1;
  fetchCards(searchTerm);
});

elements.searchSort.addEventListener('change', () => {
  searchSortMode = elements.searchSort.value;
  void sortSearchResults();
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
    if (image.dataset.resultCardImage === 'true') {
      unavailableArtworkIds.add(image.dataset.cardId);
      if (!elements.showUnavailableArtwork.checked) renderCards();
    }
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
if (activeBinder) fetchCards('');
checkImageService();
window.setInterval(checkImageService, 60000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') checkImageService();
});

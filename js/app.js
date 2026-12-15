const API_BASE = 'https://api.tcgdex.net/v2/en';
const STORAGE_KEY = 'cardfolio.collection.v1';
const STARTED_STORAGE_KEY = 'cardfolio.binder.started.v1';
const BINDER_COLOR_STORAGE_KEY = 'cardfolio.binder.color.v1';
const BINDER_TYPE_STORAGE_KEY = 'cardfolio.binder.type.v1';
const THEME_STORAGE_KEY = 'cardfolio.theme.v1';
const DEFAULT_BINDER_COLOR = '#df202c';
const DEFAULT_BINDER_TYPE = 9;
const BINDER_TYPES = [1, 4, 9, 12];
const RESULTS_PER_PAGE = 18;

const elements = {
  mainNav: document.querySelector('.main-nav'),
  welcomeScreen: document.querySelector('#welcome-screen'),
  binderTypeOptions: document.querySelector('#binder-type-options'),
  binderWorkspace: document.querySelector('#binder-workspace'),
  binderSection: document.querySelector('#binder'),
  binderHeading: document.querySelector('#binder-heading'),
  binderClosedCover: document.querySelector('#binder-closed-cover'),
  binderColor: document.querySelector('#binder-color'),
  binderColorSwatches: document.querySelectorAll('[data-binder-color]'),
  openBinder: document.querySelector('#open-binder'),
  closeBinder: document.querySelector('#close-binder'),
  binderSpread: document.querySelector('#binder-spread'),
  binderLeft: document.querySelector('#binder-left'),
  binderRight: document.querySelector('#binder-right'),
  currentPage: document.querySelector('#current-page'),
  totalPages: document.querySelector('#total-pages'),
  pageCardCount: document.querySelector('#page-card-count'),
  previousPage: document.querySelector('#prev-page'),
  nextPage: document.querySelector('#next-page'),
  clearBinder: document.querySelector('#clear-binder'),
  searchInput: document.querySelector('#search-input'),
  discoverGrid: document.querySelector('#discover-grid'),
  resultsLabel: document.querySelector('#results-label'),
  loadMore: document.querySelector('#load-more'),
  apiError: document.querySelector('#api-error'),
  discoverSection: document.querySelector('#discover'),
  toggleDiscover: document.querySelector('#toggle-discover'),
  dialog: document.querySelector('#card-dialog'),
  dialogContent: document.querySelector('#dialog-content'),
  dialogClose: document.querySelector('#dialog-close'),
  saveStatus: document.querySelector('.save-status'),
  themeChoices: document.querySelectorAll('[data-theme-choice]')
};

let collection = loadCollection();
let binderStarted = hasStartedBinder();
let binderOpen = false;
let binderColor = loadBinderColor();
let binderType = loadBinderType();
let themePreference = loadThemePreference();
let activePage = 0;
let searchTerm = '';
let resultCards = [];
let currentResultPage = 1;
let searchRequest = 0;
let searchTimer;
let pointerDrag = null;
let suppressClickAfterDrag = false;

function loadCollection() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(stored)) return [];
    const savedCards = stored.map(card => card && card.id && card.name ? card : null);
    while (savedCards.length && !savedCards[savedCards.length - 1]) savedCards.pop();
    return savedCards;
  } catch (error) {
    console.error('Could not read the saved binder collection.', error);
    return [];
  }
}

function hasStartedBinder() {
  try {
    return localStorage.getItem(STARTED_STORAGE_KEY) === 'true'
      || localStorage.getItem(STORAGE_KEY) !== null;
  } catch (error) {
    console.error('Could not check for a saved binder.', error);
    return false;
  }
}

function loadBinderColor() {
  try {
    const stored = localStorage.getItem(BINDER_COLOR_STORAGE_KEY);
    return /^#[\da-f]{6}$/i.test(stored || '') ? stored : DEFAULT_BINDER_COLOR;
  } catch (error) {
    console.error('Could not read the binder cover color.', error);
    return DEFAULT_BINDER_COLOR;
  }
}

function loadBinderType() {
  try {
    const stored = Number(localStorage.getItem(BINDER_TYPE_STORAGE_KEY));
    return BINDER_TYPES.includes(stored) ? stored : DEFAULT_BINDER_TYPE;
  } catch (error) {
    console.error('Could not read the binder type.', error);
    return DEFAULT_BINDER_TYPE;
  }
}

function saveBinderType(type) {
  if (!BINDER_TYPES.includes(type)) {
    console.error(`Unsupported binder type: ${type}`);
    return false;
  }

  binderType = type;
  try {
    localStorage.setItem(BINDER_TYPE_STORAGE_KEY, String(type));
  } catch (error) {
    console.error('Could not save the binder type.', error);
  }
  return true;
}

function getContrastColor(hexColor) {
  const channels = hexColor.slice(1).match(/.{2}/g).map(channel => parseInt(channel, 16) / 255);
  const luminance = channels
    .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
    .reduce((total, channel, index) => total + channel * [0.2126, 0.7152, 0.0722][index], 0);
  return luminance > 0.45 ? '#171717' : '#ffffff';
}

function applyBinderColor(color) {
  binderColor = color;
  document.documentElement.style.setProperty('--binder-color', color);
  document.documentElement.style.setProperty('--red', color);
  document.documentElement.style.setProperty('--red-contrast', getContrastColor(color));
  elements.binderColor.value = color;
  elements.binderColorSwatches.forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.binderColor === color));
  });
}

function saveBinderColor() {
  try {
    localStorage.setItem(BINDER_COLOR_STORAGE_KEY, binderColor);
  } catch (error) {
    console.error('Could not save the binder cover color.', error);
  }
}

function loadThemePreference() {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return ['auto', 'light', 'dark'].includes(stored) ? stored : 'auto';
  } catch (error) {
    console.error('Could not read the saved theme setting.', error);
    return 'auto';
  }
}

function applyTheme(preference) {
  themePreference = preference;
  if (preference === 'auto') {
    document.documentElement.removeAttribute('data-theme');
  } else {
    document.documentElement.dataset.theme = preference;
  }

  elements.themeChoices.forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.themeChoice === preference));
  });
  updateThemeColor();
}

function updateThemeColor() {
  const followsDarkMode = themePreference === 'dark'
    || (themePreference === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]').content = followsDarkMode ? '#151515' : '#ffffff';
}

function setThemePreference(preference) {
  applyTheme(preference);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch (error) {
    console.error('Could not save the theme setting.', error);
  }
}

function saveCollection() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(collection));
    elements.saveStatus.textContent = 'Saved';
  } catch (error) {
    console.error('Could not save the binder collection.', error);
    elements.saveStatus.textContent = 'Could not save';
  }
}

function cardImage(card, quality = 'high') {
  return card.image ? `${card.image}/${quality}.webp` : '';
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

function renderBinderSlots(pageCards, firstCollectionIndex) {
  return Array.from({ length: binderType }, (_, index) => {
    const card = pageCards[index];
    const slotNumber = String(index + 1);
    if (!card) {
      return `<button class="binder-pocket empty" type="button" data-action="discover" data-slot-index="${firstCollectionIndex + index}" aria-label="Find a card for pocket ${slotNumber}">
        <span class="slot-number">${slotNumber}</span>
        <span class="empty-slot-content"><span class="empty-plus">+</span><span>Add card</span></span>
      </button>`;
    }
    return `<div class="binder-pocket has-card" data-slot-index="${firstCollectionIndex + index}">
      <span class="slot-number">${slotNumber}</span>
      <button class="binder-card" type="button" data-action="details" data-card-id="${escapeHtml(card.id)}" aria-label="View ${escapeHtml(card.name)}">
        <img src="${escapeHtml(cardImage(card))}" alt="${escapeHtml(card.name)}" loading="lazy" draggable="false">
      </button>
      <button class="remove-card" type="button" data-action="remove" data-card-id="${escapeHtml(card.id)}" aria-label="Remove ${escapeHtml(card.name)}">×</button>
    </div>`;
  }).join('');
}

function getSpreadIndexForCardIndex(cardIndex) {
  return cardIndex < binderType
    ? 0
    : 1 + Math.floor((cardIndex - binderType) / (binderType * 2));
}

function getSpreadCount() {
  let lastCardIndex = collection.length - 1;
  while (lastCardIndex >= 0 && !collection[lastCardIndex]) lastCardIndex -= 1;
  return lastCardIndex < 0 ? 1 : getSpreadIndexForCardIndex(lastCardIndex) + 1;
}

function getSpreadStartIndex(spreadIndex) {
  return spreadIndex === 0 ? 0 : binderType + (spreadIndex - 1) * binderType * 2;
}

function renderBinder() {
  elements.binderSection.classList.toggle('is-closed', !binderOpen);
  elements.binderClosedCover.hidden = binderOpen;
  elements.binderHeading.textContent = binderOpen ? 'Open binder' : 'Closed binder';

  const pageTotal = getSpreadCount();
  activePage = Math.min(activePage, pageTotal - 1);
  const spreadStart = getSpreadStartIndex(activePage);
  const leftPageCards = activePage === 0
    ? []
    : collection.slice(spreadStart, spreadStart + binderType);
  const rightPageStart = activePage === 0 ? 0 : spreadStart + binderType;
  const rightPageCards = collection.slice(rightPageStart, rightPageStart + binderType);
  const spreadCardCount = leftPageCards.filter(Boolean).length + rightPageCards.filter(Boolean).length;

  elements.binderLeft.dataset.pocketCount = String(binderType);
  elements.binderRight.dataset.pocketCount = String(binderType);
  elements.binderLeft.classList.toggle('cover-page', activePage === 0);
  elements.binderLeft.innerHTML = activePage === 0
    ? Array.from({ length: binderType }, () => '<div class="binder-pocket blank-page" aria-hidden="true"></div>').join('')
    : renderBinderSlots(leftPageCards, spreadStart);
  elements.binderRight.innerHTML = renderBinderSlots(rightPageCards, rightPageStart);

  elements.currentPage.textContent = String(activePage + 1).padStart(2, '0');
  elements.totalPages.textContent = String(pageTotal).padStart(2, '0');
  elements.pageCardCount.textContent = `${spreadCardCount} of ${activePage === 0 ? binderType : binderType * 2} cards in this spread`;
  elements.previousPage.disabled = activePage === 0;
  elements.nextPage.disabled = activePage >= pageTotal - 1;
  renderDiscover();
  syncDiscoverHeight();
}

function syncDiscoverHeight() {
  if (window.innerWidth <= 1024 || elements.binderWorkspace.hidden) {
    elements.discoverSection.style.removeProperty('height');
    return;
  }

  const binderHeight = elements.binderSection.getBoundingClientRect().height;
  if (binderHeight > 0) elements.discoverSection.style.height = `${binderHeight}px`;
}

function renderDiscover() {
  const collectedIds = new Set(collection.filter(Boolean).map(card => card.id));
  elements.discoverGrid.innerHTML = resultCards.map(card => {
    const alreadyAdded = collectedIds.has(card.id);
    const image = cardImage(card, 'low') || cardImage(card);
    return `<article class="discover-card" data-card-id="${escapeHtml(card.id)}">
      <div class="discover-card-image">
        <img src="${escapeHtml(image)}" alt="${escapeHtml(card.name)}" loading="lazy" draggable="false">
        <button class="add-card${alreadyAdded ? ' is-added' : ''}" type="button" data-action="add" data-card-id="${escapeHtml(card.id)}" aria-label="${alreadyAdded ? 'Already in binder' : `Add ${escapeHtml(card.name)} to binder`}" ${alreadyAdded ? 'disabled' : ''}>${alreadyAdded ? '✓' : '+'}</button>
      </div>
      <div class="discover-card-name" title="${escapeHtml(card.name)}">${escapeHtml(card.name)}</div>
      <div class="discover-card-set">${escapeHtml(card.set?.name || 'Pokémon TCG')}</div>
      <div class="discover-card-detail">${card.hp ? `<span>${escapeHtml(card.hp)} HP</span>` : ''}${escapeHtml(card.rarity || card.category || '')}</div>
    </article>`;
  }).join('');

  elements.loadMore.hidden = resultCards.length < currentResultPage * RESULTS_PER_PAGE;
  elements.resultsLabel.textContent = searchTerm
    ? `${resultCards.length} card${resultCards.length === 1 ? '' : 's'} for “${searchTerm}”`
    : 'A few cards to start';
}

async function fetchCards(query, page = 1, append = false) {
  const requestId = ++searchRequest;
  elements.apiError.hidden = true;
  if (!append) {
    elements.discoverGrid.innerHTML = Array.from({ length: 6 }, () => '<div class="skeleton" aria-hidden="true"></div>').join('');
  }

  const params = new URLSearchParams();
  params.set('pagination:page', page);
  params.set('pagination:itemsPerPage', RESULTS_PER_PAGE);
  if (query) params.set('name', query);

  try {
    const response = await fetch(`${API_BASE}/cards?${params.toString()}`);
    if (!response.ok) throw new Error(`TCGdex returned ${response.status}`);
    const cards = await response.json();
    if (requestId !== searchRequest) return;
    resultCards = append ? resultCards.concat(cards) : cards;
    currentResultPage = page;
    renderDiscover();
    if (!cards.length && !append) {
      elements.discoverGrid.innerHTML = '<div class="empty-results">No cards found. Try another Pokémon name.</div>';
      elements.loadMore.hidden = true;
    }
  } catch (error) {
    if (requestId !== searchRequest) return;
    console.error('Could not fetch cards from TCGdex.', error);
    elements.discoverGrid.innerHTML = '';
    elements.apiError.textContent = 'We couldn’t load cards right now. Check your connection and try again.';
    elements.apiError.hidden = false;
    elements.loadMore.hidden = true;
  }
}

async function loadCardDetails(cardId) {
  const card = collection.find(item => item?.id === cardId) || resultCards.find(item => item.id === cardId);
  if (!card) return;
  let details = card;
  try {
    const response = await fetch(`${API_BASE}/cards/${encodeURIComponent(cardId)}`);
    if (!response.ok) throw new Error(`TCGdex returned ${response.status}`);
    details = await response.json();
  } catch (error) {
    console.error(`Could not load details for ${cardId}.`, error);
  }

  elements.dialogContent.innerHTML = `<img src="${escapeHtml(cardImage(details))}" alt="${escapeHtml(details.name)}">
    <div class="dialog-info">
      <h3>${escapeHtml(details.name)}</h3>
      <p>${escapeHtml(details.set?.name || 'Pokémon TCG')} · #${escapeHtml(details.localId || '')}</p>
      ${details.hp ? `<p class="dialog-hp">${escapeHtml(details.hp)} HP${details.types?.length ? ` · ${escapeHtml(details.types.join(', '))}` : ''}</p>` : ''}
      ${details.rarity ? `<p>${escapeHtml(details.rarity)}</p>` : ''}
      ${details.description ? `<p>${escapeHtml(details.description)}</p>` : ''}
    </div>`;
  elements.dialog.showModal();
}

function addCard(cardId) {
  const card = resultCards.find(item => item.id === cardId);
  if (!card || collection.some(item => item?.id === cardId)) return;
  let slotIndex = collection.findIndex(item => !item);
  if (slotIndex < 0) slotIndex = collection.length;
  collection[slotIndex] = card;
  activePage = getSpreadIndexForCardIndex(slotIndex);
  saveCollection();
  renderBinder();
}

function trimEmptySlots() {
  while (collection.length && !collection[collection.length - 1]) collection.pop();
}

function moveCard(sourceIndex, targetIndex) {
  if (
    !Number.isInteger(sourceIndex)
    || !Number.isInteger(targetIndex)
    || sourceIndex < 0
    || targetIndex < 0
    || sourceIndex >= collection.length
    || sourceIndex === targetIndex
    || !collection[sourceIndex]
  ) return;

  const targetCard = collection[targetIndex] || null;
  collection[targetIndex] = collection[sourceIndex];
  collection[sourceIndex] = targetCard;
  trimEmptySlots();
  activePage = getSpreadIndexForCardIndex(targetIndex);
  saveCollection();
  renderBinder();
}

function dropCardIntoSlot(cardId, targetIndex) {
  if (!Number.isInteger(targetIndex) || targetIndex < 0) return;
  const existingIndex = collection.findIndex(card => card?.id === cardId);
  if (existingIndex >= 0) {
    moveCard(existingIndex, targetIndex);
    return;
  }
  if (collection[targetIndex]) return;

  const card = resultCards.find(item => item.id === cardId);
  if (!card) return;
  collection[targetIndex] = card;
  activePage = getSpreadIndexForCardIndex(targetIndex);
  saveCollection();
  renderBinder();
}

elements.binderSpread.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const action = button.dataset.action;
  if (action === 'discover') {
    document.querySelector('#discover').scrollIntoView({ behavior: 'smooth' });
    elements.searchInput.focus({ preventScroll: true });
  } else if (action === 'details') {
    loadCardDetails(button.dataset.cardId);
  } else if (action === 'remove') {
    const slotIndex = Number(button.closest('.binder-pocket').dataset.slotIndex);
    collection[slotIndex] = null;
    trimEmptySlots();
    saveCollection();
    renderBinder();
  }
});

elements.discoverGrid.addEventListener('click', event => {
  const addButton = event.target.closest('[data-action="add"]');
  if (addButton) addCard(addButton.dataset.cardId);
});

function getPocketAtPointer(event) {
  return document.elementFromPoint(event.clientX, event.clientY)?.closest('.binder-pocket:not(.blank-page)') || null;
}

function clearDropTargets() {
  elements.binderSpread.querySelectorAll('.drop-target').forEach(pocket => pocket.classList.remove('drop-target'));
}

function beginPointerDrag(event, source, kind, cardId, slotIndex = null) {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  pointerDrag = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    source,
    kind,
    cardId,
    slotIndex,
    lastX: event.clientX,
    lastY: event.clientY,
    started: false
  };
}

function updateDropTargetAtPointer() {
  if (!pointerDrag?.started) return;
  clearDropTargets();
  getPocketAtPointer({ clientX: pointerDrag.lastX, clientY: pointerDrag.lastY })?.classList.add('drop-target');
}

elements.binderSpread.addEventListener('pointerdown', event => {
  const pocket = event.target.closest('.binder-pocket.has-card');
  if (!pocket) return;
  const cardButton = pocket.querySelector('.binder-card');
  beginPointerDrag(event, pocket, 'binder', cardButton.dataset.cardId, Number(pocket.dataset.slotIndex));
});

elements.discoverGrid.addEventListener('pointerdown', event => {
  if (event.target.closest('button')) return;
  const card = event.target.closest('.discover-card');
  if (card) beginPointerDrag(event, card, 'discover', card.dataset.cardId);
});

document.addEventListener('pointermove', event => {
  if (!pointerDrag || event.pointerId !== pointerDrag.pointerId) return;
  pointerDrag.lastX = event.clientX;
  pointerDrag.lastY = event.clientY;
  if (!pointerDrag.started && Math.hypot(event.clientX - pointerDrag.startX, event.clientY - pointerDrag.startY) < 8) return;

  if (!pointerDrag.started) {
    pointerDrag.started = true;
    pointerDrag.source.classList.add('is-dragging');
    document.body.classList.add('is-dragging-card');
  }
  event.preventDefault();
  updateDropTargetAtPointer();
}, { passive: false });

document.addEventListener('pointerup', event => {
  if (!pointerDrag || event.pointerId !== pointerDrag.pointerId) return;
  const drag = pointerDrag;
  pointerDrag = null;
  if (!drag.started) return;

  event.preventDefault();
  const target = getPocketAtPointer(event);
  const targetIndex = target ? Number(target.dataset.slotIndex) : -1;
  drag.source.classList.remove('is-dragging');
  document.body.classList.remove('is-dragging-card');
  clearDropTargets();
  suppressClickAfterDrag = true;
  window.setTimeout(() => { suppressClickAfterDrag = false; }, 0);

  if (targetIndex < 0) return;
  if (drag.kind === 'binder') {
    moveCard(drag.slotIndex, targetIndex);
  } else {
    dropCardIntoSlot(drag.cardId, targetIndex);
  }
});

document.addEventListener('pointercancel', event => {
  if (!pointerDrag || event.pointerId !== pointerDrag.pointerId) return;
  const drag = pointerDrag;
  drag.source.classList.remove('is-dragging');
  pointerDrag = null;
  document.body.classList.remove('is-dragging-card');
  clearDropTargets();
});

document.addEventListener('click', event => {
  if (!suppressClickAfterDrag) return;
  suppressClickAfterDrag = false;
  event.preventDefault();
  event.stopImmediatePropagation();
}, true);

elements.previousPage.addEventListener('click', () => {
  if (activePage > 0) {
    activePage -= 1;
    renderBinder();
  }
});

elements.binderTypeOptions.addEventListener('click', event => {
  const choice = event.target.closest('[data-binder-type]');
  if (!choice) return;
  if (!saveBinderType(Number(choice.dataset.binderType))) return;

  binderStarted = true;
  binderOpen = false;
  activePage = 0;
  elements.welcomeScreen.hidden = true;
  elements.binderWorkspace.hidden = false;
  elements.mainNav.hidden = false;
  saveCollection();
  renderBinder();
  fetchCards('pikachu');
});

elements.openBinder.addEventListener('click', () => {
  binderOpen = true;
  renderBinder();
});

elements.closeBinder.addEventListener('click', () => {
  binderOpen = false;
  renderBinder();
});

elements.binderColor.addEventListener('input', () => {
  applyBinderColor(elements.binderColor.value);
});
elements.binderColor.addEventListener('change', saveBinderColor);
elements.binderColorSwatches.forEach(button => {
  button.addEventListener('click', () => {
    applyBinderColor(button.dataset.binderColor);
    saveBinderColor();
  });
});

elements.toggleDiscover.addEventListener('click', () => {
  const isExpanded = elements.toggleDiscover.getAttribute('aria-expanded') === 'true';
  elements.discoverSection.classList.toggle('is-collapsed', isExpanded);
  elements.binderWorkspace.classList.toggle('search-collapsed', isExpanded);
  elements.toggleDiscover.setAttribute('aria-expanded', String(!isExpanded));
  elements.toggleDiscover.setAttribute('aria-label', `${isExpanded ? 'Expand' : 'Collapse'} card search`);
  elements.toggleDiscover.textContent = isExpanded ? 'Expand' : 'Collapse';
});

window.addEventListener('resize', syncDiscoverHeight);

elements.nextPage.addEventListener('click', () => {
  if (activePage < getSpreadCount() - 1) {
    activePage += 1;
    renderBinder();
  }
});

elements.clearBinder.addEventListener('click', () => {
  if (!collection.length || !window.confirm('Remove all cards from your binder?')) return;
  collection = [];
  activePage = 0;
  saveCollection();
  renderBinder();
});

elements.searchInput.addEventListener('input', () => {
  searchTerm = elements.searchInput.value.trim();
  currentResultPage = 1;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => fetchCards(searchTerm), 320);
});

elements.loadMore.addEventListener('click', () => fetchCards(searchTerm, currentResultPage + 1, true));
elements.dialogClose.addEventListener('click', () => elements.dialog.close());
elements.dialog.addEventListener('click', event => {
  if (event.target === elements.dialog) elements.dialog.close();
});
elements.themeChoices.forEach(button => {
  button.addEventListener('click', () => setThemePreference(button.dataset.themeChoice));
});
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if (themePreference === 'auto') updateThemeColor();
});
document.addEventListener('error', event => {
  const image = event.target;
  if (!(image instanceof HTMLImageElement)) return;
  if (image.src.endsWith('/low.webp') && !image.dataset.highAttempted) {
    image.dataset.highAttempted = 'true';
    image.src = image.src.replace('/low.webp', '/high.webp');
    return;
  }
  image.hidden = true;
  image.parentElement?.classList.add('image-unavailable');
}, true);
document.addEventListener('keydown', event => {
  if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
    event.preventDefault();
    elements.searchInput.focus();
  }
});

applyTheme(themePreference);
applyBinderColor(binderColor);
elements.welcomeScreen.hidden = binderStarted;
elements.binderWorkspace.hidden = !binderStarted;
elements.mainNav.hidden = !binderStarted;
renderBinder();
if (binderStarted) fetchCards('pikachu');

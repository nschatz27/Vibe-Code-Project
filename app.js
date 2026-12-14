const API_BASE = 'https://api.tcgdex.net/v2/en';
const STORAGE_KEY = 'cardfolio.collection.v1';
const THEME_STORAGE_KEY = 'cardfolio.theme.v1';
const PAGE_SIZE = 18;
const LEAF_SIZE = 9;
const RESULTS_PER_PAGE = 18;

const elements = {
  binderSpread: document.querySelector('#binder-spread'),
  binderLeft: document.querySelector('#binder-left'),
  binderRight: document.querySelector('#binder-right'),
  collectionCount: document.querySelector('#collection-count'),
  pageCount: document.querySelector('#page-count'),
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
  dialog: document.querySelector('#card-dialog'),
  dialogContent: document.querySelector('#dialog-content'),
  dialogClose: document.querySelector('#dialog-close'),
  saveStatus: document.querySelector('.save-status'),
  themeChoices: document.querySelectorAll('[data-theme-choice]')
};

let collection = loadCollection();
let themePreference = loadThemePreference();
let activePage = 0;
let searchTerm = '';
let resultCards = [];
let currentResultPage = 1;
let searchRequest = 0;
let searchTimer;

function loadCollection() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(stored) ? stored.filter(card => card && card.id && card.name) : [];
  } catch (error) {
    console.error('Could not read the saved binder collection.', error);
    return [];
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

function renderBinderSlots(pageCards, firstSlotNumber) {
  return Array.from({ length: LEAF_SIZE }, (_, index) => {
    const card = pageCards[index];
    const slotNumber = String(firstSlotNumber + index).padStart(2, '0');
    if (!card) {
      return `<button class="binder-pocket empty" type="button" data-action="discover" aria-label="Find a card for pocket ${slotNumber}">
        <span class="slot-number">${slotNumber}</span>
        <span class="empty-slot-content"><span class="empty-plus">+</span><span>Add card</span></span>
      </button>`;
    }
    return `<div class="binder-pocket has-card">
      <span class="slot-number">${slotNumber}</span>
      <button class="binder-card" type="button" data-action="details" data-card-id="${escapeHtml(card.id)}" aria-label="View ${escapeHtml(card.name)}">
        <img src="${escapeHtml(cardImage(card))}" alt="${escapeHtml(card.name)}" loading="lazy">
      </button>
      <button class="remove-card" type="button" data-action="remove" data-card-id="${escapeHtml(card.id)}" aria-label="Remove ${escapeHtml(card.name)}">×</button>
    </div>`;
  }).join('');
}

function getSpreadCount(cardCount) {
  return cardCount <= LEAF_SIZE
    ? 1
    : 1 + Math.ceil((cardCount - LEAF_SIZE) / PAGE_SIZE);
}

function getSpreadStartIndex(spreadIndex) {
  return spreadIndex === 0 ? 0 : LEAF_SIZE + (spreadIndex - 1) * PAGE_SIZE;
}

function renderBinder() {
  const pageTotal = getSpreadCount(collection.length);
  activePage = Math.min(activePage, pageTotal - 1);
  const spreadStart = getSpreadStartIndex(activePage);
  const leftPageCards = activePage === 0
    ? []
    : collection.slice(spreadStart, spreadStart + LEAF_SIZE);
  const rightPageStart = activePage === 0 ? 0 : spreadStart + LEAF_SIZE;
  const rightPageCards = collection.slice(rightPageStart, rightPageStart + LEAF_SIZE);
  const spreadCardCount = leftPageCards.length + rightPageCards.length;

  elements.binderLeft.innerHTML = activePage === 0
    ? Array.from({ length: LEAF_SIZE }, () => '<div class="binder-pocket blank-page" aria-hidden="true"></div>').join('')
    : renderBinderSlots(leftPageCards, activePage * PAGE_SIZE + 1);
  elements.binderRight.innerHTML = renderBinderSlots(
    rightPageCards,
    activePage === 0 ? LEAF_SIZE + 1 : activePage * PAGE_SIZE + LEAF_SIZE + 1
  );

  elements.collectionCount.textContent = collection.length;
  elements.pageCount.textContent = pageTotal;
  elements.currentPage.textContent = String(activePage + 1).padStart(2, '0');
  elements.totalPages.textContent = String(pageTotal).padStart(2, '0');
  elements.pageCardCount.textContent = `${spreadCardCount} of ${activePage === 0 ? LEAF_SIZE : PAGE_SIZE} cards in this spread`;
  elements.previousPage.disabled = activePage === 0;
  elements.nextPage.disabled = activePage >= pageTotal - 1;
  renderDiscover();
}

function renderDiscover() {
  const collectedIds = new Set(collection.map(card => card.id));
  elements.discoverGrid.innerHTML = resultCards.map(card => {
    const alreadyAdded = collectedIds.has(card.id);
    const image = cardImage(card, 'low') || cardImage(card);
    return `<article class="discover-card">
      <div class="discover-card-image">
        <img src="${escapeHtml(image)}" alt="${escapeHtml(card.name)}" loading="lazy">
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
  const card = collection.find(item => item.id === cardId) || resultCards.find(item => item.id === cardId);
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
  if (!card || collection.some(item => item.id === cardId)) return;
  collection.push(card);
  activePage = collection.length <= LEAF_SIZE
    ? 0
    : 1 + Math.floor((collection.length - LEAF_SIZE - 1) / PAGE_SIZE);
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
    collection = collection.filter(card => card.id !== button.dataset.cardId);
    saveCollection();
    renderBinder();
  }
});

elements.discoverGrid.addEventListener('click', event => {
  const addButton = event.target.closest('[data-action="add"]');
  if (addButton) addCard(addButton.dataset.cardId);
});

elements.previousPage.addEventListener('click', () => {
  if (activePage > 0) {
    activePage -= 1;
    renderBinder();
  }
});

elements.nextPage.addEventListener('click', () => {
  if (activePage < Math.ceil(collection.length / PAGE_SIZE) - 1) {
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
renderBinder();
fetchCards('pikachu');

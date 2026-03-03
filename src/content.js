/**
 * TPT Researcher — Content Script
 * Runs on teacherspayteachers.com pages.
 * Extracts product data and injects the research panel.
 */

// ─── Constants ──────────────────────────────────────────────────
const MIN_PANEL_WIDTH = 300;
const MAX_PANEL_WIDTH = 800;
const DEFAULT_PANEL_WIDTH = 380;

// ─── State ──────────────────────────────────────────────────────
let panelWidth = DEFAULT_PANEL_WIDTH;
let panelVisible = false;
let panelElement = null;

// ─── Page Detection ─────────────────────────────────────────────
const PAGE_TYPES = {
    PRODUCT: /\/Product\//i,
    BROWSE: /\/browse/i,
    SEARCH: /\/Search:/i,
    STORE: /\/Store\//i,
    SELLER: /\/Sellers\//i,
};

/**
 * Detect which type of TPT page we are on.
 * @returns {string} page type key
 */
function detectPageType() {
    const url = window.location.href;
    for (const [type, regex] of Object.entries(PAGE_TYPES)) {
        if (regex.test(url)) return type;
    }
    return 'OTHER';
}

// ─── Data Extractors ────────────────────────────────────────────

/**
 * Extract product data from a single product page.
 * @returns {Object|null}
 */
function extractProductData() {
    try {
        // NOTE: These selectors will need to be verified / updated
        // against the live TPT DOM structure.
        const title = document.querySelector('h1')?.textContent?.trim() || '';
        const price = document.querySelector('[class*="Price"]')?.textContent?.trim() || '';
        const rating = document.querySelector('[class*="rating"]')?.textContent?.trim() || '';
        const seller = document.querySelector('[class*="seller"] a, [class*="author"] a')?.textContent?.trim() || '';
        const description = document.querySelector('[class*="description"], [class*="Description"]')?.textContent?.trim() || '';
        const thumbnail = document.querySelector('[class*="product"] img, [class*="cover"] img')?.src || '';

        // Extract numeric ID from URL
        const urlMatch = window.location.href.match(/Product\/.*?-(\d+)$/);
        const id = urlMatch ? urlMatch[1] : `tpt-${Date.now()}`;

        // Gather tags / subjects / grade levels
        const tags = [...document.querySelectorAll('[class*="tag"], [class*="Tag"], [class*="subject"]')]
            .map((el) => el.textContent.trim())
            .filter(Boolean);

        return {
            id,
            title,
            price,
            rating,
            seller,
            description: description.slice(0, 500),
            thumbnail,
            tags,
            url: window.location.href,
            scrapedAt: new Date().toISOString(),
        };
    } catch (err) {
        console.error('[TPT Researcher] extractProductData failed:', err);
        return null;
    }
}

/**
 * Extract product cards from browse / search listing pages.
 * @returns {Array<Object>}
 */
function extractProductCards() {
    // NOTE: Selector will need verification against live DOM
    const cards = document.querySelectorAll('[class*="ProductCard"], [class*="product-card"], [class*="ProductRow"]');
    const results = [];

    cards.forEach((card) => {
        try {
            const titleEl = card.querySelector('a[class*="title"], a[class*="Title"], h2 a, h3 a');
            const priceEl = card.querySelector('[class*="price"], [class*="Price"]');
            const ratingEl = card.querySelector('[class*="rating"], [class*="Rating"]');
            const imgEl = card.querySelector('img');
            const linkEl = card.querySelector('a[href*="/Product/"]');

            results.push({
                title: titleEl?.textContent?.trim() || '',
                price: priceEl?.textContent?.trim() || '',
                rating: ratingEl?.textContent?.trim() || '',
                thumbnail: imgEl?.src || '',
                url: linkEl?.href || '',
            });
        } catch (err) {
            // skip broken card
        }
    });

    return results;
}

/**
 * Extract seller / store info.
 * @returns {Object|null}
 */
function extractSellerData() {
    try {
        const name = document.querySelector('h1, [class*="StoreName"]')?.textContent?.trim() || '';
        const followers = document.querySelector('[class*="follower"]')?.textContent?.trim() || '';
        const totalProducts = document.querySelector('[class*="product-count"], [class*="ProductCount"]')?.textContent?.trim() || '';

        return { name, followers, totalProducts, url: window.location.href };
    } catch (err) {
        console.error('[TPT Researcher] extractSellerData failed:', err);
        return null;
    }
}

// ─── Side Panel (Right Slide-out, Persistent) ──────────────────

function createPanel() {
    // Remove early shell injected by panel-restore.js
    const existingShell = document.getElementById('tpt-researcher-panel');
    if (existingShell && !panelElement) {
        existingShell.remove();
    }
    if (panelElement) return panelElement;

    const pageType = detectPageType();
    const panel = document.createElement('div');
    panel.id = 'tpt-researcher-panel';
    panel.innerHTML = `
    <div class="tpt-r-resize"></div>
    <div class="tpt-r-header">
      <span class="tpt-r-logo">🔍 TPT Researcher</span>
      <span class="tpt-r-page-type">${pageType}</span>
      <button class="tpt-r-close" id="tpt-r-close">✕</button>
    </div>
    <div class="tpt-r-body">
      <div class="tpt-r-section">
        <h4>Search TPT</h4>
        <div class="tpt-r-search-box">
          <span class="tpt-r-search-icon">🔍</span>
          <input type="search" id="tpt-r-search" class="tpt-r-search-input" placeholder="Search TeachersPayTeachers..." autocomplete="off" />
          <button class="tpt-r-search-btn" id="tpt-r-search-btn">Go</button>
        </div>
      </div>
    </div>
  `;

    document.body.appendChild(panel);
    panelElement = panel;

    // Restore search query from storage
    chrome.storage.local.get('searchQuery', (result) => {
        if (result.searchQuery) {
            const input = document.getElementById('tpt-r-search');
            if (input) input.value = result.searchQuery;
        }
    });

    // ─── Event Listeners ────────────────────────────────────────
    document.getElementById('tpt-r-close').addEventListener('click', togglePanel);

    // Search — trigger TPT's native search or navigate
    const searchInput = document.getElementById('tpt-r-search');
    const searchBtn = document.getElementById('tpt-r-search-btn');

    function doSearch() {
        const query = searchInput.value.trim();
        if (!query) return;

        // Save query to storage so it persists across navigations
        chrome.storage.local.set({ searchQuery: query });

        // Try to use TPT's native search input
        const tptInput = document.querySelector('input.react-autosuggest__input');
        if (tptInput) {
            // Set value via native setter so React picks it up
            const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
            nativeSetter.call(tptInput, query);
            tptInput.dispatchEvent(new Event('input', { bubbles: true }));
            tptInput.dispatchEvent(new Event('change', { bubbles: true }));

            // Click TPT's search button
            setTimeout(() => {
                const searchButton = document.querySelector('button[aria-label="Search"]');
                if (searchButton) {
                    searchButton.click();
                } else {
                    // Fallback: navigate directly
                    window.location.href = `https://www.teacherspayteachers.com/Search:${encodeURIComponent(query)}`;
                }
            }, 100);
        } else {
            // Fallback: navigate directly
            window.location.href = `https://www.teacherspayteachers.com/Search:${encodeURIComponent(query)}`;
        }
    }

    searchBtn.addEventListener('click', doSearch);
    searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') doSearch();
    });



    // Restore saved width
    chrome.storage.local.get('panelWidth', (result) => {
        if (result.panelWidth) {
            panelWidth = result.panelWidth;
            applyPanelWidth(panelWidth);
        }
    });

    // Setup resize drag
    setupResize(panel);

    return panel;
}

// ─── Resize Logic ─────────────────────────────────────────────
function applyPanelWidth(w) {
    if (panelElement) {
        panelElement.style.width = w + 'px';
    }
    document.documentElement.style.setProperty('--tpt-panel-width', w + 'px');
}

function setupResize(panel) {
    const handle = panel.querySelector('.tpt-r-resize');
    if (!handle) return;

    let dragging = false;
    let startX = 0;
    let startWidth = panelWidth;

    handle.addEventListener('mousedown', (e) => {
        e.preventDefault();
        dragging = true;
        startX = e.clientX;
        startWidth = panelWidth;
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';
    });

    document.addEventListener('mousemove', (e) => {
        if (!dragging) return;
        const diff = startX - e.clientX;
        const newWidth = Math.min(MAX_PANEL_WIDTH, Math.max(MIN_PANEL_WIDTH, startWidth + diff));
        panelWidth = newWidth;
        applyPanelWidth(newWidth);
    });

    document.addEventListener('mouseup', () => {
        if (!dragging) return;
        dragging = false;
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        chrome.storage.local.set({ panelWidth });
    });
}

function showPanel() {
    if (!panelElement) createPanel();
    panelVisible = true;
    panelElement.classList.add('tpt-r-visible');
    applyPanelWidth(panelWidth);
    document.documentElement.classList.add('tpt-panel-open');
    chrome.storage.local.set({ panelOpen: true });
}

function hidePanel() {
    panelVisible = false;
    if (panelElement) panelElement.classList.remove('tpt-r-visible');
    document.documentElement.classList.remove('tpt-panel-open');
    document.documentElement.style.removeProperty('--tpt-panel-width');
    chrome.storage.local.set({ panelOpen: false });
}

function togglePanel() {
    if (panelVisible) {
        hidePanel();
    } else {
        showPanel();
    }
}

function refreshCount() {
    chrome.runtime.sendMessage({ action: 'GET_PRODUCTS' }, (res) => {
        const el = document.getElementById('tpt-r-count');
        if (el && res?.products) {
            el.textContent = res.products.length;
        }
    });
}

// ─── File Download Helper ───────────────────────────────────────
function downloadFile(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}

// ─── Message Listener ───────────────────────────────────────────
chrome.runtime.onMessage.addListener((message) => {
    if (message.action === 'TOGGLE_PANEL') {
        togglePanel();
    }
});

// ─── Auto-init: restore panel state from storage ────────────────
chrome.storage.local.get('panelOpen', (result) => {
    if (result.panelOpen) {
        showPanel();
    }
});
console.log(`[TPT Researcher] Loaded on ${detectPageType()} page.`);

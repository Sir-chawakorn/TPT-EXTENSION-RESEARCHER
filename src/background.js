/**
 * TPT Researcher — Background Service Worker
 * Handles message routing, storage, and badge updates.
 */

// ─── Default Settings ───────────────────────────────────────────
const DEFAULT_SETTINGS = {
  enabled: true,
  autoScrape: false,
  trackPricing: true,
  trackRatings: true,
  exportFormat: 'csv', // csv | json
};

// ─── Install / Update ───────────────────────────────────────────
chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    await chrome.storage.local.set({
      settings: DEFAULT_SETTINGS,
      products: [],
      sellers: [],
      collections: [],
    });
    console.log('[TPT Researcher] Installed — defaults saved.');
  }
});

// ─── Message Router ─────────────────────────────────────────────
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const { action, payload } = message;

  switch (action) {
    case 'GET_SETTINGS':
      handleGetSettings(sendResponse);
      break;

    case 'SAVE_SETTINGS':
      handleSaveSettings(payload, sendResponse);
      break;

    case 'SAVE_PRODUCT':
      handleSaveProduct(payload, sendResponse);
      break;

    case 'GET_PRODUCTS':
      handleGetProducts(sendResponse);
      break;

    case 'DELETE_PRODUCT':
      handleDeleteProduct(payload, sendResponse);
      break;

    case 'EXPORT_DATA':
      handleExportData(payload, sendResponse);
      break;

    case 'UPDATE_BADGE':
      updateBadge(payload.count);
      sendResponse({ success: true });
      break;

    default:
      sendResponse({ error: `Unknown action: ${action}` });
  }

  return true; // keep channel open for async
});

// ─── Handlers ───────────────────────────────────────────────────
async function handleGetSettings(sendResponse) {
  const { settings } = await chrome.storage.local.get('settings');
  sendResponse({ settings: settings || DEFAULT_SETTINGS });
}

async function handleSaveSettings(newSettings, sendResponse) {
  await chrome.storage.local.set({ settings: newSettings });
  sendResponse({ success: true });
}

async function handleSaveProduct(product, sendResponse) {
  const { products = [] } = await chrome.storage.local.get('products');
  const exists = products.some((p) => p.id === product.id);

  if (exists) {
    // Update existing
    const updated = products.map((p) => (p.id === product.id ? { ...p, ...product, updatedAt: Date.now() } : p));
    await chrome.storage.local.set({ products: updated });
    sendResponse({ success: true, action: 'updated' });
  } else {
    // Add new
    product.savedAt = Date.now();
    products.push(product);
    await chrome.storage.local.set({ products });
    sendResponse({ success: true, action: 'added' });
  }

  updateBadge(products.length);
}

async function handleGetProducts(sendResponse) {
  const { products = [] } = await chrome.storage.local.get('products');
  sendResponse({ products });
}

async function handleDeleteProduct({ id }, sendResponse) {
  const { products = [] } = await chrome.storage.local.get('products');
  const filtered = products.filter((p) => p.id !== id);
  await chrome.storage.local.set({ products: filtered });
  updateBadge(filtered.length);
  sendResponse({ success: true });
}

async function handleExportData({ format }, sendResponse) {
  const { products = [] } = await chrome.storage.local.get('products');

  if (format === 'json') {
    sendResponse({ data: JSON.stringify(products, null, 2), mime: 'application/json' });
  } else {
    const csv = convertToCSV(products);
    sendResponse({ data: csv, mime: 'text/csv' });
  }
}

// ─── Utilities ──────────────────────────────────────────────────
function updateBadge(count) {
  const text = count > 0 ? String(count) : '';
  chrome.action.setBadgeText({ text });
  chrome.action.setBadgeBackgroundColor({ color: '#10B981' });
}

/**
 * Convert product array to CSV string.
 * @param {Array} products
 * @returns {string}
 */
function convertToCSV(products) {
  if (!products.length) return '';
  const headers = Object.keys(products[0]);
  const rows = products.map((p) =>
    headers.map((h) => `"${String(p[h] ?? '').replace(/"/g, '""')}"`).join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

// ─── Icon Click → Toggle Side Panel ─────────────────────────────
chrome.action.onClicked.addListener(async (tab) => {
  if (tab?.id) {
    chrome.tabs.sendMessage(tab.id, { action: 'TOGGLE_PANEL' });
  }
});

// ─── Keyboard Shortcut ─────────────────────────────────────────
chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'toggle-panel') {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id) {
      chrome.tabs.sendMessage(tab.id, { action: 'TOGGLE_PANEL' });
    }
  }
});

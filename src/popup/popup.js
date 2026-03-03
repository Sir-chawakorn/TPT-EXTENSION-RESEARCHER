/**
 * TPT Researcher — Popup Script
 * Controls the popup UI: tabs, stats, saved products list,
 * settings form, and export actions.
 */

document.addEventListener('DOMContentLoaded', init);

// ─── Init ───────────────────────────────────────────────────────
async function init() {
    setupTabs();
    await loadStats();
    await loadSavedProducts();
    await loadSettings();
    setupActions();
}

// ─── Tabs ───────────────────────────────────────────────────────
function setupTabs() {
    const tabs = document.querySelectorAll('.tab');
    const contents = document.querySelectorAll('.tab-content');

    tabs.forEach((tab) => {
        tab.addEventListener('click', () => {
            tabs.forEach((t) => t.classList.remove('active'));
            contents.forEach((c) => c.classList.remove('active'));

            tab.classList.add('active');
            document.getElementById(`tab-${tab.dataset.tab}`).classList.add('active');
        });
    });
}

// ─── Stats ──────────────────────────────────────────────────────
async function loadStats() {
    chrome.runtime.sendMessage({ action: 'GET_PRODUCTS' }, (res) => {
        const products = res?.products || [];
        document.getElementById('stat-saved').textContent = products.length;

        const sellers = new Set(products.map((p) => p.seller).filter(Boolean));
        document.getElementById('stat-sellers').textContent = sellers.size;
    });
}

// ─── Saved Products ─────────────────────────────────────────────
async function loadSavedProducts() {
    chrome.runtime.sendMessage({ action: 'GET_PRODUCTS' }, (res) => {
        const list = document.getElementById('saved-list');
        const products = res?.products || [];

        if (!products.length) {
            list.innerHTML = '<p class="empty-state">No products saved yet.</p>';
            return;
        }

        list.innerHTML = products
            .map(
                (p) => `
      <div class="saved-item">
        <div class="saved-info">
          <a href="${p.url}" class="saved-title" target="_blank">${p.title || 'Untitled'}</a>
          <span class="saved-meta">${p.price || ''} · ${p.seller || ''}</span>
        </div>
        <button class="btn-icon btn-delete" data-id="${p.id}" title="Remove">🗑</button>
      </div>
    `
            )
            .join('');

        // Delete buttons
        list.querySelectorAll('.btn-delete').forEach((btn) => {
            btn.addEventListener('click', () => {
                const id = btn.dataset.id;
                chrome.runtime.sendMessage({ action: 'DELETE_PRODUCT', payload: { id } }, () => {
                    loadSavedProducts();
                    loadStats();
                });
            });
        });
    });
}

// ─── Settings ───────────────────────────────────────────────────
async function loadSettings() {
    chrome.runtime.sendMessage({ action: 'GET_SETTINGS' }, (res) => {
        const s = res?.settings || {};
        document.getElementById('setting-auto-scrape').checked = !!s.autoScrape;
        document.getElementById('setting-track-pricing').checked = s.trackPricing !== false;
        document.getElementById('setting-track-ratings').checked = s.trackRatings !== false;
        document.getElementById('setting-export-format').value = s.exportFormat || 'csv';
    });
}

function saveSettings() {
    const settings = {
        enabled: true,
        autoScrape: document.getElementById('setting-auto-scrape').checked,
        trackPricing: document.getElementById('setting-track-pricing').checked,
        trackRatings: document.getElementById('setting-track-ratings').checked,
        exportFormat: document.getElementById('setting-export-format').value,
    };

    chrome.runtime.sendMessage({ action: 'SAVE_SETTINGS', payload: settings }, () => {
        const btn = document.getElementById('btn-save-settings');
        btn.textContent = '✅ Saved!';
        setTimeout(() => (btn.textContent = '💾 Save Settings'), 1500);
    });
}

// ─── Actions ────────────────────────────────────────────────────
function setupActions() {
    // Open panel in content script
    document.getElementById('btn-open-panel').addEventListener('click', async () => {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab?.id) {
            chrome.tabs.sendMessage(tab.id, { action: 'TOGGLE_PANEL' });
            window.close();
        }
    });

    // Scrape current page
    document.getElementById('btn-scrape-page').addEventListener('click', async () => {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab?.id) {
            chrome.tabs.sendMessage(tab.id, { action: 'TOGGLE_PANEL' });
            window.close();
        }
    });

    // Export CSV
    document.getElementById('btn-export-csv').addEventListener('click', () => {
        exportData('csv');
    });

    // Export JSON
    document.getElementById('btn-export-json').addEventListener('click', () => {
        exportData('json');
    });

    // Save settings
    document.getElementById('btn-save-settings').addEventListener('click', saveSettings);
}

function exportData(format) {
    chrome.runtime.sendMessage({ action: 'EXPORT_DATA', payload: { format } }, (res) => {
        if (res?.data) {
            const ext = format === 'json' ? 'json' : 'csv';
            const blob = new Blob([res.data], { type: res.mime });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `tpt-research.${ext}`;
            a.click();
            URL.revokeObjectURL(url);
        }
    });
}

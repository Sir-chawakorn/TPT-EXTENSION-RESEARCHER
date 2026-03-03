/**
 * TPT Researcher — Panel Early Restore
 * Runs at document_start to restore panel state ASAP,
 * preventing flash of full-width page between navigations.
 */

// 1) Apply body margin immediately via CSS class + restore width
chrome.storage.local.get(['panelOpen', 'panelWidth'], (result) => {
    if (result.panelOpen) {
        // Set width CSS variable before class so margin uses correct width
        if (result.panelWidth) {
            document.documentElement.style.setProperty('--tpt-panel-width', result.panelWidth + 'px');
        }
        document.documentElement.classList.add('tpt-panel-open');

        // 2) Inject a minimal panel shell so there's no empty gap
        const waitForBody = () => {
            if (!document.body) {
                requestAnimationFrame(waitForBody);
                return;
            }
            if (!document.getElementById('tpt-researcher-panel')) {
                const shell = document.createElement('div');
                shell.id = 'tpt-researcher-panel';
                shell.className = 'tpt-r-visible';
                if (result.panelWidth) {
                    shell.style.width = result.panelWidth + 'px';
                }
                shell.innerHTML = `
          <div class="tpt-r-header">
            <span class="tpt-r-logo">🔍 TPT Researcher</span>
            <span class="tpt-r-page-type">LOADING</span>
            <button class="tpt-r-close" id="tpt-r-close" disabled>✕</button>
          </div>
          <div class="tpt-r-body" style="display:flex;align-items:center;justify-content:center;opacity:0.4;">
            <p style="color:#64748b;font-size:13px;">Loading...</p>
          </div>
        `;
                document.body.appendChild(shell);
            }
        };
        waitForBody();
    }
});

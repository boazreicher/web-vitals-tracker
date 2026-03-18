(() => {
  let host = null;
  let shadow = null;
  let filterPattern = "";
  let pollTimer = null;

  const STYLES = `
    :host { all: initial; }
    * { margin: 0; padding: 0; box-sizing: border-box; }

    .panel {
      position: fixed;
      bottom: 12px;
      right: 12px;
      z-index: 2147483647;
      width: max-content;
      min-width: 460px;
      max-width: 90vw;
      max-height: 50vh;
      display: flex;
      flex-direction: column;
      background: #fafafa;
      border: 1px solid #444;
      border-radius: 8px;
      box-shadow: 0 4px 24px rgba(0,0,0,0.3);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 13px;
      color: #1a1a1a;
      overflow: hidden;
    }

    .hdr {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 6px 12px;
      background: #24292f;
      color: #fff;
      font-weight: 600;
      font-size: 13px;
      cursor: grab;
      user-select: none;
    }

    .hdr button {
      background: none;
      border: none;
      color: #ccc;
      font-size: 16px;
      cursor: pointer;
      padding: 0 2px;
    }
    .hdr button:hover { color: #fff; }

    .filter-bar {
      padding: 6px 10px;
      background: #f0f0f0;
      border-bottom: 1px solid #d0d0d0;
    }

    .filter-bar input {
      width: 100%;
      padding: 4px 6px;
      font-size: 12px;
      font-family: "SF Mono", SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace;
      border: 1px solid #ccc;
      border-radius: 4px;
      outline: none;
    }
    .filter-bar input:focus {
      border-color: #0969da;
      box-shadow: 0 0 0 2px rgba(9,105,218,0.2);
    }

    .body {
      overflow-y: auto;
      flex: 1;
    }

    .empty {
      padding: 20px 12px;
      text-align: center;
      color: #666;
    }

    section h2 {
      font-size: 12px;
      font-weight: 600;
      padding: 4px 12px;
      background: #e8e8e8;
      border-bottom: 1px solid #d0d0d0;
    }

    table { width: 100%; border-collapse: collapse; }

    th, td {
      padding: 4px 8px;
      text-align: right;
      border-bottom: 1px solid #e8e8e8;
      white-space: nowrap;
    }

    th {
      font-weight: 600;
      font-size: 11px;
      color: #555;
      text-transform: uppercase;
      background: #f0f0f0;
      position: sticky;
      top: 0;
    }

    td:first-child, th:first-child {
      text-align: left;
      max-width: 260px;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    tr:hover { background: #f5f5f5; }

    .good { color: #1a7f37; }
    .needs-work { color: #bf8700; }
    .poor { color: #cf222e; }
  `;

  const THRESHOLDS = { TTFB: [800, 1800], FCP: [1800, 3000], LCP: [2500, 4000] };

  function ratingClass(metric, ms) {
    const [good, mid] = THRESHOLDS[metric] || [2500, 4000];
    if (ms <= good) return "good";
    if (ms <= mid) return "needs-work";
    return "poor";
  }

  function msDisplay(ms) {
    return ms >= 1000 ? `${(ms / 1000).toFixed(2)}s` : `${ms}ms`;
  }

  function esc(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function buildSection(metric, urlData) {
    const urls = Object.keys(urlData);
    if (!urls.length) return "";
    urls.sort((a, b) => urlData[b].p75 - urlData[a].p75);
    const rows = urls.map((url) => {
      const s = urlData[url];
      return `<tr>
        <td title="${esc(url)}">${esc(url)}</td><td>${s.count}</td>
        <td class="${ratingClass(metric, s.p50)}">${msDisplay(s.p50)}</td>
        <td class="${ratingClass(metric, s.p75)}">${msDisplay(s.p75)}</td>
        <td class="${ratingClass(metric, s.p99)}">${msDisplay(s.p99)}</td>
        <td>${msDisplay(s.min)}</td><td>${msDisplay(s.max)}</td>
      </tr>`;
    }).join("");
    return `<section><h2>${esc(metric)}</h2><table>
      <thead><tr><th>URL</th><th>Count</th><th>p50</th><th>p75</th><th>p99</th><th>Min</th><th>Max</th></tr></thead>
      <tbody>${rows}</tbody></table></section>`;
  }

  function refresh() {
    if (!shadow) return;
    chrome.runtime.sendMessage({ type: "get-summary" }, (summary) => {
      if (!shadow) return;
      const body = shadow.querySelector(".body");
      if (!body) return;

      const metrics = ["TTFB", "FCP", "LCP"];
      let regex = null;
      if (filterPattern) {
        try { regex = new RegExp(filterPattern, "i"); } catch {}
      }

      const filtered = {};
      for (const m of metrics) {
        filtered[m] = {};
        if (!summary || !summary[m]) continue;
        for (const [url, stats] of Object.entries(summary[m])) {
          if (!regex || regex.test(url)) filtered[m][url] = stats;
        }
      }

      const hasData = metrics.some((m) => Object.keys(filtered[m]).length > 0);
      if (!hasData) {
        body.innerHTML = '<div class="empty">No data yet.</div>';
        return;
      }
      body.innerHTML = metrics.map((m) => buildSection(m, filtered[m])).join("");
    });
  }

  function createOverlay() {
    if (host) return;
    host = document.createElement("lcp-tracker-overlay");
    shadow = host.attachShadow({ mode: "closed" });

    shadow.innerHTML = `
      <style>${STYLES}</style>
      <div class="panel">
        <div class="hdr">
          <span>Web-Vitals Tracker</span>
          <button id="close" title="Unpin">✕</button>
        </div>
        <div class="filter-bar">
          <input id="filter" type="text" placeholder="Filter URLs (regex)" spellcheck="false">
        </div>
        <div class="body"><div class="empty">No data yet.</div></div>
      </div>
    `;

    shadow.getElementById("close").addEventListener("click", () => {
      chrome.runtime.sendMessage({ type: "toggle-pin" });
    });

    const filterInput = shadow.getElementById("filter");
    filterInput.addEventListener("input", () => {
      filterPattern = filterInput.value;
      refresh();
    });

    // Dragging
    const panel = shadow.querySelector(".panel");
    const hdr = shadow.querySelector(".hdr");
    let dragging = false, dx = 0, dy = 0;
    hdr.addEventListener("mousedown", (e) => {
      dragging = true;
      dx = e.clientX - panel.getBoundingClientRect().left;
      dy = e.clientY - panel.getBoundingClientRect().top;
      hdr.style.cursor = "grabbing";
    });
    document.addEventListener("mousemove", (e) => {
      if (!dragging) return;
      panel.style.left = (e.clientX - dx) + "px";
      panel.style.top = (e.clientY - dy) + "px";
      panel.style.right = "auto";
      panel.style.bottom = "auto";
    });
    document.addEventListener("mouseup", () => {
      dragging = false;
      if (hdr) hdr.style.cursor = "grab";
    });

    document.documentElement.appendChild(host);
    refresh();
    pollTimer = setInterval(refresh, 2000);
  }

  function destroyOverlay() {
    if (!host) return;
    clearInterval(pollTimer);
    host.remove();
    host = null;
    shadow = null;
    filterPattern = "";
  }

  // Init: check pin state on page load
  chrome.runtime.sendMessage({ type: "get-pin-state" }, (state) => {
    if (state && state.pinned) createOverlay();
  });

  // Listen for toggle from background
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === "set-overlay") {
      if (msg.pinned) createOverlay();
      else destroyOverlay();
    }
  });
})();

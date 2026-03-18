const emptyEl = document.getElementById("empty");
const sectionsEl = document.getElementById("sections");
const clearBtn = document.getElementById("clear-btn");
const pinBtn = document.getElementById("pin-btn");
const filterInput = document.getElementById("filter-input");

let currentSummary = {};

// Thresholds: [good, needs-work] — above needs-work is poor
const THRESHOLDS = {
  TTFB: [800, 1800],
  FCP: [1800, 3000],
  LCP: [2500, 4000],
};

function ratingClass(metric, ms) {
  const [good, mid] = THRESHOLDS[metric] || [2500, 4000];
  if (ms <= good) return "good";
  if (ms <= mid) return "needs-work";
  return "poor";
}

function msDisplay(ms) {
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)}s`;
  return `${ms}ms`;
}

function escapeHtml(str) {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function renderSection(metric, urlData) {
  const urls = Object.keys(urlData);
  if (urls.length === 0) return "";

  urls.sort((a, b) => urlData[b].p75 - urlData[a].p75);

  const rows = urls
    .map((url) => {
      const s = urlData[url];
      return `<tr>
        <td title="${escapeHtml(url)}">${escapeHtml(url)}</td>
        <td>${s.count}</td>
        <td class="${ratingClass(metric, s.p50)}">${msDisplay(s.p50)}</td>
        <td class="${ratingClass(metric, s.p75)}">${msDisplay(s.p75)}</td>
        <td class="${ratingClass(metric, s.p99)}">${msDisplay(s.p99)}</td>
        <td>${msDisplay(s.min)}</td>
        <td>${msDisplay(s.max)}</td>
      </tr>`;
    })
    .join("");

  return `<section>
    <h2>${escapeHtml(metric)}</h2>
    <table>
      <thead><tr>
        <th class="url-col">URL</th><th>Count</th><th>p50</th><th>p75</th><th>p99</th><th>Min</th><th>Max</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </section>`;
}

function render(summary, filterPattern) {
  let regex = null;
  if (filterPattern) {
    try {
      regex = new RegExp(filterPattern, "i");
    } catch {
      // invalid regex — ignore filter
    }
  }

  const metrics = ["TTFB", "FCP", "LCP"];

  // Build filtered copy
  const filtered = {};
  for (const m of metrics) {
    filtered[m] = {};
    if (!summary[m]) continue;
    for (const [url, stats] of Object.entries(summary[m])) {
      if (!regex || regex.test(url)) {
        filtered[m][url] = stats;
      }
    }
  }

  const hasData = metrics.some((m) => Object.keys(filtered[m]).length > 0);

  if (!hasData) {
    emptyEl.hidden = false;
    sectionsEl.hidden = true;
    return;
  }

  emptyEl.hidden = true;
  sectionsEl.hidden = false;
  sectionsEl.innerHTML = metrics.map((m) => renderSection(m, filtered[m])).join("");
}

chrome.runtime.sendMessage({ type: "get-summary" }, (summary) => {
  currentSummary = summary || {};
  render(currentSummary, filterInput.value);
});

filterInput.addEventListener("input", () => {
  render(currentSummary, filterInput.value);
});

// Pin toggle
chrome.runtime.sendMessage({ type: "get-pin-state" }, (state) => {
  if (state && state.pinned) pinBtn.textContent = "📌 Unpin";
});

pinBtn.addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "toggle-pin" }, (state) => {
    if (state.pinned) {
      window.close();
    } else {
      pinBtn.textContent = "📌 Pin";
    }
  });
});

clearBtn.addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "clear-data" }, () => {
    currentSummary = {};
    render(currentSummary, filterInput.value);
  });
});

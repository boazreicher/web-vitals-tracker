// In-memory store: { metricName: Map<url, number[]> }
const store = {
  TTFB: new Map(),
  FCP: new Map(),
  LCP: new Map(),
};

let pinned = false;

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === "metric-entry") {
    const { metric, url, value } = msg;
    const map = store[metric];
    if (!map) return;
    if (!map.has(url)) map.set(url, []);
    map.get(url).push(value);
    return;
  }

  if (msg.type === "get-summary") {
    const summary = {};
    for (const [metric, map] of Object.entries(store)) {
      summary[metric] = {};
      for (const [url, values] of map) {
        const sorted = [...values].sort((a, b) => a - b);
        summary[metric][url] = {
          count: sorted.length,
          min: sorted[0],
          max: sorted[sorted.length - 1],
          p50: percentile(sorted, 0.5),
          p75: percentile(sorted, 0.75),
          p99: percentile(sorted, 0.99),
        };
      }
    }
    sendResponse(summary);
    return true;
  }

  if (msg.type === "get-pin-state") {
    sendResponse({ pinned });
    return true;
  }

  if (msg.type === "toggle-pin") {
    pinned = !pinned;
    // Broadcast to all tabs
    chrome.tabs.query({}, (tabs) => {
      for (const tab of tabs) {
        chrome.tabs.sendMessage(tab.id, { type: "set-overlay", pinned }).catch(() => {});
      }
    });
    sendResponse({ pinned });
    return true;
  }

  if (msg.type === "clear-data") {
    for (const map of Object.values(store)) map.clear();
    sendResponse({ ok: true });
    return true;
  }
});

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = p * (sorted.length - 1);
  const lower = Math.floor(idx);
  const upper = Math.ceil(idx);
  if (lower === upper) return sorted[lower];
  return Math.round(sorted[lower] + (sorted[upper] - sorted[lower]) * (idx - lower));
}

(() => {
  if (typeof PerformanceObserver === "undefined") return;

  const url = location.href;
  let lastLCP = null;
  let fcpReported = false;

  // --- LCP ---
  const lcpObserver = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      lastLCP = entry.startTime;
    }
  });
  lcpObserver.observe({ type: "largest-contentful-paint", buffered: true });

  const reportLCP = () => {
    if (lastLCP === null) return;
    const value = lastLCP;
    lastLCP = null;
    chrome.runtime.sendMessage({ type: "metric-entry", metric: "LCP", url, value: Math.round(value) });
  };

  addEventListener("keydown", reportLCP, { once: true, capture: true });
  addEventListener("click", reportLCP, { once: true, capture: true });
  addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") reportLCP();
  });

  // --- FCP ---
  const fcpObserver = new PerformanceObserver((list) => {
    if (fcpReported) return;
    for (const entry of list.getEntries()) {
      if (entry.name === "first-contentful-paint") {
        fcpReported = true;
        chrome.runtime.sendMessage({ type: "metric-entry", metric: "FCP", url, value: Math.round(entry.startTime) });
      }
    }
  });
  fcpObserver.observe({ type: "paint", buffered: true });

  // --- TTFB ---
  const reportTTFB = () => {
    const nav = performance.getEntriesByType("navigation")[0];
    if (nav) {
      chrome.runtime.sendMessage({ type: "metric-entry", metric: "TTFB", url, value: Math.round(nav.responseStart) });
    }
  };

  if (document.readyState === "complete") {
    reportTTFB();
  } else {
    addEventListener("load", reportTTFB, { once: true });
  }
})();

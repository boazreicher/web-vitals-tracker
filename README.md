# Web-Vitals Tracker

A Chrome extension that records **TTFB**, **FCP**, and **LCP** web performance metrics for every page you visit, and displays per-URL summary statistics.

## Features

- **Three Core Web Vitals metrics** — Time to First Byte (TTFB), First Contentful Paint (FCP), and Largest Contentful Paint (LCP) are captured automatically on every navigation.
- **Per-URL percentile stats** — View count, p50, p75, p99, min, and max for each URL, sorted by worst p75 first.
- **Color-coded thresholds** — Values are rated green/yellow/red based on [Web Vitals](https://web.dev/vitals/) guidelines:
  | Metric | Good | Needs Work | Poor |
  |--------|------|------------|------|
  | TTFB   | ≤ 800 ms | ≤ 1.8 s | > 1.8 s |
  | FCP    | ≤ 1.8 s  | ≤ 3 s   | > 3 s   |
  | LCP    | ≤ 2.5 s  | ≤ 4 s   | > 4 s   |
- **Regex URL filter** — Filter which URLs are shown using a regular expression.
- **Pinnable overlay** — Pin the stats panel to the page so it stays visible as you navigate, updating live every 2 seconds. The overlay is draggable and uses shadow DOM to avoid style conflicts.
- **Session-only storage** — Data is held in memory and cleared on browser restart. Use the **Clear** button to reset manually.

## Installation

1. Clone or download this repository.
2. Open `chrome://extensions` in Chrome.
3. Enable **Developer mode** (toggle in the top-right corner).
4. Click **Load unpacked** and select the `lcp-tracker` directory.

## Usage

1. Browse the web as usual — metrics are collected automatically.
2. Click the extension icon to open the popup with summary stats.
3. Use the **filter input** to narrow results by URL (supports regex, e.g. `github\.com`).
4. Click **📌 Pin** to attach a live overlay to the page. The overlay persists across navigations and updates in real time.
5. Close the overlay by clicking **✕** or by clicking the extension icon and selecting **Unpin**.

## How It Works

| File | Purpose |
|------|---------|
| `manifest.json` | Manifest V3 extension configuration |
| `content.js` | Content script that observes TTFB, FCP, and LCP via `PerformanceObserver` and Navigation Timing |
| `background.js` | Service worker that stores metric data in memory and computes percentile summaries |
| `popup.html/js/css` | Extension popup UI |
| `overlay.js` | Pinnable on-page overlay panel (shadow DOM) |

## License

MIT

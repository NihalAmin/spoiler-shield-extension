// Matching engine shared by all content scripts. Loaded as a classic script
// before each content/<platform>.js, so it hangs functions off `window`.

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// One compiled regex for the whole list instead of a per-word loop — a
// single O(1) regex test per element regardless of blocklist size.
//
// Left boundary only (\b, no trailing \b): a whole-word match on both sides
// missed real content in testing (blocking "leak" would not catch "leaked"
// or "leaks", which is most of what actually gets typed as a video title).
// Prefix matching from a word start catches those without over-matching —
// "\bleak" still can't match inside "bleak" since there's no boundary
// before the "l" there.
function buildMatcher(words) {
  var clean = words.map(function (w) { return w.trim(); }).filter(Boolean);
  if (clean.length === 0) return null;
  var pattern = clean.map(escapeRegExp).join('|');
  return new RegExp('\\b(' + pattern + ')', 'i');
}

function parsePersonalWords(raw) {
  if (!raw) return [];
  return raw.split(',').map(function (w) { return w.trim(); }).filter(Boolean);
}

// Merges personal (chrome.storage.sync) + communal cache (chrome.storage.local),
// case-insensitive dedupe, returns a compiled matcher (or null if list is empty).
function getActiveMatcher() {
  return new Promise(function (resolve) {
    chrome.storage.sync.get(['personalWordsRaw'], function (syncItems) {
      chrome.storage.local.get(['communalWords'], function (localItems) {
        var personal = parsePersonalWords(syncItems.personalWordsRaw);
        var communal = localItems.communalWords || [];
        var seen = {};
        var merged = [];
        personal.concat(communal).forEach(function (w) {
          var key = w.toLowerCase();
          if (!seen[key]) {
            seen[key] = true;
            merged.push(w);
          }
        });
        resolve(buildMatcher(merged));
      });
    });
  });
}

// The one master switch (popup + options) gates every platform; a platform's
// own toggle only matters when the master switch is on.
function isPlatformEnabled(platform) {
  return new Promise(function (resolve) {
    chrome.storage.sync.get(['masterEnabled', 'platformToggles'], function (items) {
      if (items.masterEnabled === false) { resolve(false); return; }
      var toggles = items.platformToggles || {};
      // default enabled unless explicitly turned off
      resolve(toggles[platform] !== false);
    });
  });
}

// Shared lifecycle for every content script: builds the matcher, watches for
// live setting changes, and hides matches both in what's already on the page
// and in whatever the SPA adds later.
//
// getActiveMatcher()/isPlatformEnabled() are async (chrome.storage callbacks,
// commonly 50-200ms). The old per-file version scanned the existing DOM once,
// gated only on the scan root existing — a plain DOM-readiness poll with no
// relationship to that async read. On a page that finishes loading fast
// (any static results list), the scan reliably fired before the matcher was
// ready, found `matcher === null`, and skipped everything already on the
// page for good — only nodes added afterward via MutationObserver ever got
// re-checked. Rescanning whenever the matcher/toggle finish loading (not just
// once at DOM-ready) closes that gap regardless of which resolves first.
function attachSpoilerFilter(platform, sel) {
  var matcher = null;
  var enabled = true;
  var root = null;

  function textOf(item) {
    var nodes = item.querySelectorAll(sel.textSelector);
    var text = item.matches(sel.textSelector) ? item.textContent : '';
    nodes.forEach(function (n) { text += ' ' + n.textContent; });
    return text;
  }

  function maybeHide(item) {
    if (!enabled || !matcher) return;
    if (matcher.test(textOf(item))) {
      item.remove();
      chrome.runtime.sendMessage({ type: 'itemHidden', platform: platform });
    }
  }

  function processNode(node) {
    if (node.nodeType !== 1) return;
    if (node.matches && node.matches(sel.itemSelector)) maybeHide(node);
    if (node.querySelectorAll) {
      node.querySelectorAll(sel.itemSelector).forEach(maybeHide);
    }
  }

  function rescan() {
    if (root) root.querySelectorAll(sel.itemSelector).forEach(maybeHide);
  }

  function attachObserver() {
    root = document.querySelector(sel.scanRootSelector) || document.body;
    rescan();
    var observer = new MutationObserver(function (mutations) {
      mutations.forEach(function (m) {
        m.addedNodes.forEach(processNode);
      });
    });
    observer.observe(root, { childList: true, subtree: true });
  }

  chrome.storage.onChanged.addListener(function (changes, area) {
    if ((area === 'sync' && (changes.personalWordsRaw || changes.platformToggles || changes.masterEnabled)) ||
        (area === 'local' && changes.communalWords)) {
      getActiveMatcher().then(function (m) { matcher = m; rescan(); });
      isPlatformEnabled(platform).then(function (v) { enabled = v; rescan(); });
    }
  });

  getActiveMatcher().then(function (m) { matcher = m; rescan(); });
  isPlatformEnabled(platform).then(function (v) { enabled = v; });

  // SPA content mounts async; retry until scanRoot exists.
  var tries = 0;
  var interval = setInterval(function () {
    tries++;
    if (document.querySelector(sel.scanRootSelector) || tries > 20) {
      clearInterval(interval);
      attachObserver();
    }
  }, 500);
}

// Matching engine shared by all content scripts. Loaded as a classic script
// before each content/<platform>.js, so it hangs functions off `window`.

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Left boundary only (\b, no trailing \b): a whole-word match on both sides
// missed real content in testing (blocking "leak" would not catch "leaked"
// or "leaks", which is most of what actually gets typed as a video title).
// Prefix matching from a word start catches those without over-matching —
// "\bleak" still can't match inside "bleak" since there's no boundary
// before the "l" there.
//
// \b only means anything next to a word character (letters/digits/_) — a
// word starting with a symbol (e.g. "$CYBERLEEK") can never have a \b
// directly before it, since neither the symbol nor a preceding space is a
// word character, so "\b\$CYBERLEEK" silently matches nothing, ever. Only
// prefix words that actually start with a word character; symbol-led words
// need no boundary at all, since the symbol itself already stops the match
// from hiding inside an unrelated identifier.
function wordPattern(word) {
  var escaped = escapeRegExp(word);
  return /^\w/.test(word) ? '\\b' + escaped : escaped;
}

// One compiled regex for the whole list instead of a per-word loop — a
// single O(1) regex test per element regardless of blocklist size.
function buildMatcher(words) {
  var clean = words.map(function (w) { return w.trim(); }).filter(Boolean);
  if (clean.length === 0) return null;
  var pattern = clean.map(wordPattern).join('|');
  return new RegExp('(' + pattern + ')', 'i');
}

function parsePersonalWords(raw) {
  if (!raw) return [];
  return raw.split(',').map(function (w) { return w.trim(); }).filter(Boolean);
}

// Effective word list, respecting both source toggles and any per-word
// exclusions the user has carved out of the communal list (their way of
// "removing" a word they don't personally own — the shared list itself is
// admin-only, this is a local override). Shared by the matcher (below) and
// the options page's "Active blocklist" view, so both always agree on
// what's actually live.
function getEffectiveWordList() {
  return new Promise(function (resolve) {
    chrome.storage.sync.get(
      ['personalWordsRaw', 'personalEnabled', 'communalEnabled', 'communalExclusions'],
      function (syncItems) {
        chrome.storage.local.get(['communalWords'], function (localItems) {
          var excluded = (syncItems.communalExclusions || []).map(function (w) {
            return w.toLowerCase();
          });
          var seen = {};
          var list = [];
          if (syncItems.personalEnabled !== false) {
            parsePersonalWords(syncItems.personalWordsRaw).forEach(function (w) {
              var key = w.toLowerCase();
              if (!seen[key]) { seen[key] = true; list.push({ word: w, source: 'personal' }); }
            });
          }
          if (syncItems.communalEnabled !== false) {
            (localItems.communalWords || []).forEach(function (w) {
              var key = w.toLowerCase();
              if (!seen[key] && excluded.indexOf(key) === -1) {
                seen[key] = true;
                list.push({ word: w, source: 'communal' });
              }
            });
          }
          resolve(list);
        });
      }
    );
  });
}

// Compiled matcher (or null if the merged list is empty — which also
// naturally covers "both sources turned off", no separate gate needed).
function getActiveMatcher() {
  return getEffectiveWordList().then(function (list) {
    return buildMatcher(list.map(function (entry) { return entry.word; }));
  });
}

function isPlatformEnabled(platform) {
  return new Promise(function (resolve) {
    chrome.storage.sync.get(['platformToggles'], function (items) {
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
    if ((area === 'sync' && (changes.personalWordsRaw || changes.personalEnabled ||
          changes.communalEnabled || changes.communalExclusions || changes.platformToggles)) ||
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

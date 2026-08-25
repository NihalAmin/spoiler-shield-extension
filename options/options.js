var els = {
  communalEnabled: document.getElementById('communalEnabled'),
  personalEnabled: document.getElementById('personalEnabled'),
  personalWords: document.getElementById('personalWords'),
  saveWords: document.getElementById('saveWords'),
  saveWordsStatus: document.getElementById('saveWordsStatus'),
  quickAddWord: document.getElementById('quickAddWord'),
  quickAddBtn: document.getElementById('quickAddBtn'),
  personalChips: document.getElementById('personalChips'),
  personalEmpty: document.getElementById('personalEmpty'),
  communalChips: document.getElementById('communalChips'),
  communalEmpty: document.getElementById('communalEmpty'),
  excludedGroup: document.getElementById('excludedGroup'),
  excludedChips: document.getElementById('excludedChips'),
  toggles: {
    twitter: document.getElementById('toggle-twitter'),
    youtube: document.getElementById('toggle-youtube'),
    instagram: document.getElementById('toggle-instagram')
  },
  toggleRows: {
    twitter: document.getElementById('row-twitter'),
    youtube: document.getElementById('row-youtube'),
    instagram: document.getElementById('row-instagram')
  },
  showBadgeCount: document.getElementById('showBadgeCount'),
  hiddenCount: document.getElementById('hiddenCount'),
  submitWord: document.getElementById('submitWord'),
  submitEmail: document.getElementById('submitEmail'),
  submitWordBtn: document.getElementById('submitWordBtn'),
  submitStatus: document.getElementById('submitStatus')
};

// Platform rows read as "off" only once neither word source is left to
// filter with — same rule the badge uses.
function reflectSourceState() {
  var effectivelyOff = !els.communalEnabled.checked && !els.personalEnabled.checked;
  Object.keys(els.toggleRows).forEach(function (platform) {
    els.toggleRows[platform].classList.toggle('disabled', effectivelyOff);
  });
}

function load() {
  chrome.storage.sync.get(
    ['communalEnabled', 'personalEnabled', 'personalWordsRaw', 'platformToggles', 'showBadgeCount'],
    function (items) {
      els.communalEnabled.checked = items.communalEnabled !== false;
      els.personalEnabled.checked = items.personalEnabled !== false;
      reflectSourceState();
      els.personalWords.value = items.personalWordsRaw || '';
      var toggles = items.platformToggles || {};
      Object.keys(els.toggles).forEach(function (platform) {
        els.toggles[platform].checked = toggles[platform] !== false;
      });
      els.showBadgeCount.checked = items.showBadgeCount !== false;
    }
  );
  chrome.storage.local.get(['hiddenCount'], function (items) {
    els.hiddenCount.textContent = items.hiddenCount || 0;
  });
  renderActiveBlocklist();
}

// ---- Active blocklist: shows exactly what getEffectiveWordList() (shared
// with the content scripts, in blocklist.js) says is live right now.

function makeChip(label, buttonText, buttonLabel, onClick, muted) {
  var chip = document.createElement('span');
  chip.className = 'chip' + (muted ? ' muted' : '');
  var text = document.createElement('span');
  text.textContent = label;
  chip.appendChild(text);
  var btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = buttonText;
  btn.setAttribute('aria-label', buttonLabel);
  btn.addEventListener('click', onClick);
  chip.appendChild(btn);
  return chip;
}

function savePersonalWords(words) {
  var raw = words.join(', ');
  els.personalWords.value = raw;
  chrome.storage.sync.set({ personalWordsRaw: raw });
}

function removePersonalWord(word) {
  var current = (els.personalWords.value || '').split(',').map(function (w) { return w.trim(); }).filter(Boolean);
  var key = word.toLowerCase();
  savePersonalWords(current.filter(function (w) { return w.toLowerCase() !== key; }));
}

function addPersonalWord(word) {
  var current = (els.personalWords.value || '').split(',').map(function (w) { return w.trim(); }).filter(Boolean);
  var key = word.toLowerCase();
  if (current.some(function (w) { return w.toLowerCase() === key; })) return;
  current.push(word);
  savePersonalWords(current);
}

function excludeCommunalWord(word) {
  chrome.storage.sync.get(['communalExclusions'], function (items) {
    var list = items.communalExclusions || [];
    var key = word.toLowerCase();
    if (list.indexOf(key) === -1) list.push(key);
    chrome.storage.sync.set({ communalExclusions: list }, renderActiveBlocklist);
  });
}

function restoreCommunalWord(word) {
  chrome.storage.sync.get(['communalExclusions'], function (items) {
    var key = word.toLowerCase();
    var list = (items.communalExclusions || []).filter(function (w) { return w !== key; });
    chrome.storage.sync.set({ communalExclusions: list }, renderActiveBlocklist);
  });
}

function renderActiveBlocklist() {
  getEffectiveWordList().then(function (list) {
    els.personalChips.innerHTML = '';
    els.communalChips.innerHTML = '';

    var personal = list.filter(function (e) { return e.source === 'personal'; });
    var communal = list.filter(function (e) { return e.source === 'communal'; });

    personal.forEach(function (entry) {
      els.personalChips.appendChild(
        makeChip(entry.word, '×', 'Remove "' + entry.word + '" from your words', function () {
          removePersonalWord(entry.word);
        })
      );
    });
    els.personalEmpty.hidden = personal.length > 0;

    communal.forEach(function (entry) {
      els.communalChips.appendChild(
        makeChip(entry.word, '×', 'Hide "' + entry.word + '" for just you', function () {
          excludeCommunalWord(entry.word);
        })
      );
    });
    els.communalEmpty.hidden = communal.length > 0;
  });

  chrome.storage.sync.get(['communalExclusions'], function (syncItems) {
    var excluded = syncItems.communalExclusions || [];
    els.excludedChips.innerHTML = '';
    if (excluded.length === 0) {
      els.excludedGroup.hidden = true;
      return;
    }
    els.excludedGroup.hidden = false;
    chrome.storage.local.get(['communalWords'], function (localItems) {
      (localItems.communalWords || []).forEach(function (w) {
        if (excluded.indexOf(w.toLowerCase()) === -1) return;
        els.excludedChips.appendChild(
          makeChip(w, '+', 'Add "' + w + '" back for you', function () {
            restoreCommunalWord(w);
          }, true)
        );
      });
    });
  });
}

els.quickAddBtn.addEventListener('click', function () {
  var word = els.quickAddWord.value.trim();
  if (!word) return;
  addPersonalWord(word);
  els.quickAddWord.value = '';
  renderActiveBlocklist();
});

els.quickAddWord.addEventListener('keydown', function (e) {
  if (e.key === 'Enter') els.quickAddBtn.click();
});

els.communalEnabled.addEventListener('change', function () {
  chrome.storage.sync.set({ communalEnabled: els.communalEnabled.checked });
  reflectSourceState();
  renderActiveBlocklist();
});

els.personalEnabled.addEventListener('change', function () {
  chrome.storage.sync.set({ personalEnabled: els.personalEnabled.checked });
  reflectSourceState();
  renderActiveBlocklist();
});

els.saveWords.addEventListener('click', function () {
  chrome.storage.sync.set({ personalWordsRaw: els.personalWords.value }, function () {
    els.saveWordsStatus.textContent = 'Saved';
    setTimeout(function () { els.saveWordsStatus.textContent = ''; }, 1500);
    renderActiveBlocklist();
  });
});

Object.keys(els.toggles).forEach(function (platform) {
  els.toggles[platform].addEventListener('change', function () {
    chrome.storage.sync.get(['platformToggles'], function (items) {
      var toggles = items.platformToggles || {};
      toggles[platform] = els.toggles[platform].checked;
      chrome.storage.sync.set({ platformToggles: toggles });
    });
  });
});

els.showBadgeCount.addEventListener('change', function () {
  chrome.storage.sync.set({ showBadgeCount: els.showBadgeCount.checked });
  if (!els.showBadgeCount.checked) chrome.action.setBadgeText({ text: '' });
});

els.submitWordBtn.addEventListener('click', function () {
  var word = els.submitWord.value.trim();
  if (!word) return;
  els.submitWordBtn.disabled = true;
  els.submitStatus.removeAttribute('data-tone');
  els.submitStatus.textContent = 'Submitting…';
  chrome.runtime.sendMessage(
    { type: 'submitWord', word: word, email: els.submitEmail.value.trim() },
    function (res) {
      els.submitWordBtn.disabled = false;
      if (res && res.ok) {
        els.submitStatus.textContent = 'Submitted, pending approval';
        els.submitWord.value = '';
      } else {
        els.submitStatus.setAttribute('data-tone', 'error');
        els.submitStatus.textContent = 'Failed to submit';
      }
    }
  );
});

// Keep in sync if the popup changes something while options is also open.
chrome.storage.onChanged.addListener(function (changes, area) {
  if (area === 'local' && changes.communalWords) renderActiveBlocklist();
  if (area !== 'sync') return;
  if (changes.communalEnabled) {
    els.communalEnabled.checked = changes.communalEnabled.newValue !== false;
    reflectSourceState();
  }
  if (changes.personalEnabled) {
    els.personalEnabled.checked = changes.personalEnabled.newValue !== false;
    reflectSourceState();
  }
  if (changes.platformToggles) {
    var toggles = changes.platformToggles.newValue || {};
    Object.keys(els.toggles).forEach(function (platform) {
      els.toggles[platform].checked = toggles[platform] !== false;
    });
  }
  if (changes.communalEnabled || changes.personalEnabled || changes.personalWordsRaw || changes.communalExclusions) {
    renderActiveBlocklist();
  }
});

load();

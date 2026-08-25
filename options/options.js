var els = {
  communalEnabled: document.getElementById('communalEnabled'),
  personalEnabled: document.getElementById('personalEnabled'),
  personalWords: document.getElementById('personalWords'),
  saveWords: document.getElementById('saveWords'),
  saveWordsStatus: document.getElementById('saveWordsStatus'),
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
}

els.communalEnabled.addEventListener('change', function () {
  chrome.storage.sync.set({ communalEnabled: els.communalEnabled.checked });
  reflectSourceState();
});

els.personalEnabled.addEventListener('change', function () {
  chrome.storage.sync.set({ personalEnabled: els.personalEnabled.checked });
  reflectSourceState();
});

els.saveWords.addEventListener('click', function () {
  chrome.storage.sync.set({ personalWordsRaw: els.personalWords.value }, function () {
    els.saveWordsStatus.textContent = 'Saved';
    setTimeout(function () { els.saveWordsStatus.textContent = ''; }, 1500);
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
});

load();

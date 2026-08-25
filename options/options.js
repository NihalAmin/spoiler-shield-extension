var els = {
  masterEnabled: document.getElementById('masterEnabled'),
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

function reflectMasterState(masterOn) {
  Object.keys(els.toggleRows).forEach(function (platform) {
    els.toggleRows[platform].classList.toggle('disabled', !masterOn);
  });
}

function load() {
  chrome.storage.sync.get(
    ['masterEnabled', 'personalWordsRaw', 'platformToggles', 'showBadgeCount'],
    function (items) {
      var masterOn = items.masterEnabled !== false;
      els.masterEnabled.checked = masterOn;
      reflectMasterState(masterOn);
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

els.masterEnabled.addEventListener('change', function () {
  var masterOn = els.masterEnabled.checked;
  chrome.storage.sync.set({ masterEnabled: masterOn });
  reflectMasterState(masterOn);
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
  if (changes.masterEnabled) {
    els.masterEnabled.checked = changes.masterEnabled.newValue !== false;
    reflectMasterState(els.masterEnabled.checked);
  }
  if (changes.platformToggles) {
    var toggles = changes.platformToggles.newValue || {};
    Object.keys(els.toggles).forEach(function (platform) {
      els.toggles[platform].checked = toggles[platform] !== false;
    });
  }
});

load();

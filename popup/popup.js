var els = {
  communalEnabled: document.getElementById('communalEnabled'),
  personalEnabled: document.getElementById('personalEnabled'),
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
  hiddenCount: document.getElementById('hiddenCount'),
  openOptions: document.getElementById('openOptions')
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
    ['communalEnabled', 'personalEnabled', 'platformToggles'],
    function (items) {
      els.communalEnabled.checked = items.communalEnabled !== false;
      els.personalEnabled.checked = items.personalEnabled !== false;
      reflectSourceState();
      var toggles = items.platformToggles || {};
      Object.keys(els.toggles).forEach(function (platform) {
        els.toggles[platform].checked = toggles[platform] !== false;
      });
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

Object.keys(els.toggles).forEach(function (platform) {
  els.toggles[platform].addEventListener('change', function () {
    chrome.storage.sync.get(['platformToggles'], function (items) {
      var toggles = items.platformToggles || {};
      toggles[platform] = els.toggles[platform].checked;
      chrome.storage.sync.set({ platformToggles: toggles });
    });
  });
});

els.openOptions.addEventListener('click', function () {
  chrome.runtime.openOptionsPage();
});

load();

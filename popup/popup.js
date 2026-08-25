var els = {
  masterEnabled: document.getElementById('masterEnabled'),
  masterSubtext: document.getElementById('masterSubtext'),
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

function reflectMasterState(masterOn) {
  els.masterSubtext.textContent = masterOn ? 'Hiding matches now' : 'Filter is off';
  Object.keys(els.toggleRows).forEach(function (platform) {
    els.toggleRows[platform].classList.toggle('disabled', !masterOn);
  });
}

function load() {
  chrome.storage.sync.get(['masterEnabled', 'platformToggles'], function (items) {
    var masterOn = items.masterEnabled !== false;
    els.masterEnabled.checked = masterOn;
    reflectMasterState(masterOn);
    var toggles = items.platformToggles || {};
    Object.keys(els.toggles).forEach(function (platform) {
      els.toggles[platform].checked = toggles[platform] !== false;
    });
  });
  chrome.storage.local.get(['hiddenCount'], function (items) {
    els.hiddenCount.textContent = items.hiddenCount || 0;
  });
}

els.masterEnabled.addEventListener('change', function () {
  var masterOn = els.masterEnabled.checked;
  chrome.storage.sync.set({ masterEnabled: masterOn });
  reflectMasterState(masterOn);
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

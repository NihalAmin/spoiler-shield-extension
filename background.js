importScripts('shared/supabase-client.js');

var ALARM_NAME = 'refreshCommunalList';

function refreshCommunalWords() {
  return fetchApprovedWords()
    .then(function (words) {
      chrome.storage.local.set({ communalWords: words });
    })
    .catch(function (err) {
      console.warn('Spoiler Shield: failed to refresh communal list', err);
    });
}

// Single source of truth for the badge, so toggling either word source is
// visible on the icon itself without opening the popup. Reads as fully OFF
// only once neither source is left to filter with — same rule the popup
// and options page use to dim the platform toggles.
function updateBadge() {
  chrome.storage.sync.get(['communalEnabled', 'personalEnabled', 'showBadgeCount'], function (prefs) {
    if (prefs.communalEnabled === false && prefs.personalEnabled === false) {
      chrome.action.setBadgeText({ text: 'OFF' });
      chrome.action.setBadgeBackgroundColor({ color: '#71717a' });
      return;
    }
    if (prefs.showBadgeCount === false) {
      chrome.action.setBadgeText({ text: '' });
      return;
    }
    chrome.storage.local.get(['hiddenCount'], function (items) {
      var count = items.hiddenCount || 0;
      chrome.action.setBadgeText({ text: count > 0 ? String(count) : '' });
      chrome.action.setBadgeBackgroundColor({ color: '#c0392b' });
    });
  });
}

chrome.runtime.onInstalled.addListener(function () {
  refreshCommunalWords();
  chrome.alarms.create(ALARM_NAME, { periodInMinutes: 1440 });
  updateBadge();
});

chrome.runtime.onStartup.addListener(updateBadge);

chrome.storage.onChanged.addListener(function (changes, area) {
  if (area === 'sync' && (changes.communalEnabled || changes.personalEnabled || changes.showBadgeCount)) {
    updateBadge();
  }
});

chrome.alarms.onAlarm.addListener(function (alarm) {
  if (alarm.name === ALARM_NAME) refreshCommunalWords();
});

chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
  if (message.type === 'itemHidden') {
    chrome.storage.local.get(['hiddenCount'], function (items) {
      var count = (items.hiddenCount || 0) + 1;
      chrome.storage.local.set({ hiddenCount: count }, updateBadge);
    });
  } else if (message.type === 'submitWord') {
    submitWord(message.word, message.email)
      .then(function () { sendResponse({ ok: true }); })
      .catch(function (err) { sendResponse({ ok: false, error: String(err) }); });
    return true; // keep sendResponse alive for the async work above
  } else if (message.type === 'refreshCommunalNow') {
    // manual trigger, used during testing instead of waiting for the daily alarm
    refreshCommunalWords().then(function () { sendResponse({ ok: true }); });
    return true;
  }
});

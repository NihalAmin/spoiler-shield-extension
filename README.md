# Spoiler Shield

Chrome extension that hides spoiler/leak content on X/Twitter, YouTube, and
Instagram based on a personal blocklist plus a communal blocklist that
anyone can suggest additions to. Ships configured for GTA 6 leaks by
default — the blocklist itself works for any topic, just edit your words
in the extension's settings.

## Install

1. Download or clone this repo.
2. Go to `chrome://extensions`, enable **Developer mode** (top right).
3. Click **Load unpacked**, select this folder.
4. Click the toolbar icon for the quick on/off + per-platform toggles, or
   **More settings** for the full word list.

## How it works

- Your personal blocklist stays local to your browser (`chrome.storage.sync`).
- The communal blocklist is a shared, admin-moderated list: anyone can
  suggest a word from the settings page, and it only becomes active for
  everyone once approved. Approved words sync to your browser roughly once
  a day.
- The **Active blocklist** section on the settings page shows every word
  currently in effect, from both sources, with a remove button on each.
  Removing a personal word deletes it from your list; removing a communal
  word just excludes it for you (the shared list itself is admin-only) —
  excluded words show separately with an option to add them back.
- Nothing you type into your personal blocklist is ever sent anywhere —
  only an explicit "submit for approval" action sends a word.

## Project structure

```
manifest.json
background.js         service worker: communal-list refresh, badge, word submission
shared/
  blocklist.js          matching engine + per-content-script lifecycle
  selectors.js           per-platform DOM selectors (the file most likely to need updates
                          when X/YouTube/Instagram change their DOM)
  supabase-client.js     talks to the communal-list backend
  ui.css                 shared design tokens/components for popup + options
content/
  twitter.js, youtube.js, instagram.js   one line each, wire selectors into blocklist.js
popup/                  toolbar icon popup: master toggle + per-platform toggles
options/                full settings page: word list, notifications, submit-a-word
```

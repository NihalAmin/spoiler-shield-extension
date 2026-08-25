// Raw fetch() wrapper around the Supabase REST API — two calls, not worth
// pulling in the ~100KB supabase-js SDK for the extension side.
// Loaded into background.js via importScripts().

var SUPABASE_URL = 'https://xnvvtpatvftegzkcrnkd.supabase.co';
var SUPABASE_ANON_KEY = 'sb_publishable_SQPZT5ZqgMaPRlwqKbCDzQ_lXZzJKo1';

function fetchApprovedWords() {
  var url = SUPABASE_URL + '/rest/v1/words?status=eq.approved&select=word';
  return fetch(url, {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: 'Bearer ' + SUPABASE_ANON_KEY
    }
  })
    .then(function (res) {
      if (!res.ok) throw new Error('fetchApprovedWords failed: ' + res.status);
      return res.json();
    })
    .then(function (rows) { return rows.map(function (r) { return r.word; }); });
}

function submitWord(word, email) {
  var url = SUPABASE_URL + '/rest/v1/words';
  return fetch(url, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: 'Bearer ' + SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal'
    },
    body: JSON.stringify({ word: word, status: 'pending', submitted_email: email || null })
  }).then(function (res) {
    if (!res.ok) throw new Error('submitWord failed: ' + res.status);
  });
}

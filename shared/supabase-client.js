// Talks to the communal-list backend through a thin proxy (the admin app's
// API routes) instead of Supabase directly — keeps the Supabase project
// URL/key out of this extension's public source, and lets the proxy
// rate-limit submissions (Supabase's RLS alone doesn't rate-limit).
var API_BASE = 'https://admin-omega-eight-92.vercel.app';

function fetchApprovedWords() {
  return fetch(API_BASE + '/api/words/approved')
    .then(function (res) {
      if (!res.ok) throw new Error('fetchApprovedWords failed: ' + res.status);
      return res.json();
    })
    .then(function (body) { return body.words; });
}

function submitWord(word, email) {
  return fetch(API_BASE + '/api/words/submit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ word: word, email: email || null })
  }).then(function (res) {
    if (!res.ok) throw new Error('submitWord failed: ' + res.status);
  });
}

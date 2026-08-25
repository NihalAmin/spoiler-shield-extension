// Per-platform DOM selectors. This is the ONE file expected to need upkeep —
// X/YouTube/Instagram ship DOM changes periodically and will break these.
// If hiding stops working on a platform, fix it here first.
var PLATFORM_SELECTORS = {
  twitter: {
    itemSelector: 'article[data-testid="tweet"]',
    textSelector: '[data-testid="tweetText"], [data-testid="socialContext"]',
    scanRootSelector: 'main'
  },
  youtube: {
    // YouTube renders Shorts shelves with a separate, non-ytd- element set
    // (ytm-shorts-lockup-view-model) instead of the classic ytd- renderers.
    // Both are covered here since search results skew heavily toward Shorts.
    itemSelector:
      'ytd-rich-item-renderer, ytd-video-renderer, ytd-comment-thread-renderer, ' +
      'ytd-compact-video-renderer, ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2',
    textSelector: '#video-title, #content-text, yt-formatted-string, h3',
    scanRootSelector: 'ytd-app'
  },
  instagram: {
    itemSelector: 'article',
    textSelector: 'span, a[href*="/explore/tags/"]',
    scanRootSelector: 'main'
  }
};

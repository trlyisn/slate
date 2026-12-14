import type { ProviderWebViewPolicy } from '@/services/providers/types';

const GENERIC_AD_SELECTORS = [
  "iframe[src*='ads']",
  "iframe[src*='exoclick']",
  "iframe[src*='exosrv']",
  "iframe[src*='realsrv']",
  "iframe[src*='trafficjunky']",
  "iframe[src*='juicyads']",
  "iframe[src*='doubleclick']",
  "iframe[src*='googlesyndication']",
  '.adsbygoogle',
  '.ad-overlay',
  '.ads-overlay',
  '.video-ad',
  '.vast-blocker',
  '.exo-ipp',
  '.popunder',
  '.ad-banner',
  "[id*='exoclick']",
  "[id^='div-gpt-ad']",
  "[class*='ad-banner']",
  '[data-ad-slot]',
];

const AD_SCRIPT_HOST_PATTERNS = [
  'exoclick',
  'exosrv',
  'exdynsrv',
  'realsrv',
  'magsrv',
  'pemsrv',
  'tsyndicate',
  'trafficjunky',
  'trafficstars',
  'juicyads',
  'popads',
  'popcash',
  'propellerads',
  'hilltopads',
  'adsterra',
  'clickadu',
  'adxpansion',
  'ero-advertising',
  'doubleclick',
  'googlesyndication',
  'googletagmanager',
  'google-analytics',
  'crakrevenue',
  'adsco.re',
  'onclickalgo',
  'onclkds',
];

export function buildHardeningScript(policy: ProviderWebViewPolicy): string {
  const selectors = Array.from(
    new Set([...GENERIC_AD_SELECTORS, ...(policy.customCssHideSelectors ?? [])]),
  );
  const config = {
    allowedHosts: policy.allowedHosts.map((h) => h.toLowerCase()),
    allowedSuffixes: policy.allowedHostSuffixes.map((s) => {
      const lower = s.toLowerCase();
      return lower.startsWith('.') ? lower : `.${lower}`;
    }),
    hideSelectors: selectors,
    adScriptPatterns: AD_SCRIPT_HOST_PATTERNS,
  };

  return `(function() {
  if (window.__SLATE_HARDENED__) return true;
  window.__SLATE_HARDENED__ = true;

  var CFG = ${JSON.stringify(config)};

  function reportBlocked(reason, detail) {
    try {
      if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === 'function') {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'blocked',
          reason: String(reason || 'unknown'),
          detail: detail ? String(detail).slice(0, 160) : ''
        }));
      }
    } catch (_) {}
  }

  function isHostAllowed(host) {
    if (!host) return false;
    var h = String(host).toLowerCase().replace(/\\.+$/, '');
    for (var i = 0; i < CFG.allowedHosts.length; i++) {
      if (h === CFG.allowedHosts[i]) return true;
    }
    for (var j = 0; j < CFG.allowedSuffixes.length; j++) {
      var suf = CFG.allowedSuffixes[j];
      if (h.length > suf.length && h.slice(-suf.length) === suf) return true;
    }
    return false;
  }

  function isAllowedUrl(raw) {
    if (!raw) return true;
    var s = String(raw).trim();
    if (!s || s.charAt(0) === '#' || s.charAt(0) === '/') return true;
    var lower = s.toLowerCase();
    if (lower === 'about:blank' || lower.indexOf('blob:') === 0) return true;
    if (
      lower.indexOf('javascript:') === 0 ||
      lower.indexOf('data:') === 0 ||
      lower.indexOf('intent:') === 0 ||
      lower.indexOf('mailto:') === 0 ||
      lower.indexOf('tel:') === 0 ||
      lower.indexOf('itms-apps:') === 0
    ) {
      return false;
    }
    try {
      var u = new URL(s, window.location.href);
      if (u.protocol !== 'https:') return false;
      return isHostAllowed(u.hostname);
    } catch (_) {
      return false;
    }
  }

  function isAdScriptSrc(src) {
    if (!src) return false;
    var lower = String(src).toLowerCase();
    for (var i = 0; i < CFG.adScriptPatterns.length; i++) {
      if (lower.indexOf(CFG.adScriptPatterns[i]) !== -1) return true;
    }
    return false;
  }

  // 1. Lock window.open
  try {
    Object.defineProperty(window, 'open', {
      configurable: false,
      writable: false,
      value: function(url) {
        reportBlocked('popup', url || 'window.open');
        return null;
      }
    });
  } catch (_) {
    window.open = function(url) {
      reportBlocked('popup', url || 'window.open');
      return null;
    };
  }

  // 2. Neutralize programmatic anchor clicks to disallowed origins / popups
  try {
    var origAnchorClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function() {
      var target = (this.getAttribute('target') || '').toLowerCase();
      var href = this.getAttribute('href') || '';
      if (target === '_blank' || (href && !isAllowedUrl(href))) {
        reportBlocked('anchor-click', href || target);
        return;
      }
      return origAnchorClick.apply(this, arguments);
    };
  } catch (_) {}

  // 3. Detect invisible click-hijack overlays
  function isTransparentOverlay(el) {
    if (!el || el.nodeType !== 1) return false;
    var tag = el.tagName;
    if (tag === 'VIDEO' || tag === 'BUTTON' || tag === 'INPUT' || tag === 'SELECT' || tag === 'HTML' || tag === 'BODY') {
      return false;
    }
    if (el.querySelector && el.querySelector('video')) return false;
    var style;
    try {
      style = window.getComputedStyle(el);
    } catch (_) {
      return false;
    }
    if (!style) return false;
    if (style.position !== 'fixed' && style.position !== 'absolute') return false;
    var z = parseInt(style.zIndex, 10);
    if (isNaN(z) || z < 10) return false;
    var rect = el.getBoundingClientRect();
    var vw = window.innerWidth || 1;
    var vh = window.innerHeight || 1;
    var coversViewport = rect.width * rect.height > vw * vh * 0.5;
    if (!coversViewport) return false;
    var opacity = parseFloat(style.opacity);
    var bg = (style.backgroundColor || '').replace(/\\s+/g, '').toLowerCase();
    var transparentBg = bg === 'transparent' || bg === 'rgba(0,0,0,0)' || bg === '';
    if ((!isNaN(opacity) && opacity < 0.08) || transparentBg) {
      if (tag === 'A' || el.onclick || style.cursor === 'pointer' || z >= 999) {
        return true;
      }
    }
    return false;
  }

  function handleClickCapture(ev) {
    var target = ev.target;
    if (!target) return;

    var cur = target;
    while (cur && cur !== document.documentElement) {
      if (cur.tagName === 'A') {
        var href = cur.getAttribute('href') || '';
        var tgt = (cur.getAttribute('target') || '').toLowerCase();
        if (tgt === '_blank') {
          cur.removeAttribute('target');
          if (!href || !isAllowedUrl(href)) {
            ev.preventDefault();
            ev.stopImmediatePropagation();
            reportBlocked('target-blank', href);
            return false;
          }
        }
        if (href && !isAllowedUrl(href)) {
          ev.preventDefault();
          ev.stopImmediatePropagation();
          reportBlocked('redirect-link', href);
          return false;
        }
      }
      if (isTransparentOverlay(cur)) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        cur.style.pointerEvents = 'none';
        cur.style.display = 'none';
        reportBlocked('overlay', cur.id || cur.className || cur.tagName);
        return false;
      }
      cur = cur.parentElement;
    }
  }

  document.addEventListener('click', handleClickCapture, true);
  document.addEventListener('auxclick', handleClickCapture, true);

  // 4. Inject OLED base styling & cosmetic ad-hide CSS
  function injectStyles() {
    if (!document.head && !document.documentElement) return;
    if (document.getElementById('__slate_hardening_style__')) return;
    var style = document.createElement('style');
    style.id = '__slate_hardening_style__';
    var hideRule = CFG.hideSelectors.length
      ? CFG.hideSelectors.join(', ') + ' { display: none !important; visibility: hidden !important; pointer-events: none !important; opacity: 0 !important; height: 0 !important; width: 0 !important; }'
      : '';
    style.textContent =
      'html, body { background: #000 !important; margin: 0 !important; padding: 0 !important; overflow: hidden !important; width: 100% !important; height: 100% !important; }' +
      hideRule;
    (document.head || document.documentElement).appendChild(style);
  }

  function sanitizeNode(node) {
    if (!node || node.nodeType !== 1) return;
    var tag = node.tagName;
    if (tag === 'A' && node.getAttribute('target') === '_blank') {
      node.removeAttribute('target');
    }
    if (tag === 'IFRAME') {
      var src = node.getAttribute('src') || '';
      if (src && !isAllowedUrl(src)) {
        node.remove();
        reportBlocked('iframe', src);
        return;
      }
    }
    if (tag === 'SCRIPT') {
      var sSrc = node.getAttribute('src') || '';
      if (isAdScriptSrc(sSrc)) {
        node.remove();
        reportBlocked('script', sSrc);
        return;
      }
    }
    if (isTransparentOverlay(node)) {
      node.style.pointerEvents = 'none';
      node.style.display = 'none';
      reportBlocked('overlay', node.id || node.className || node.tagName);
    }
  }

  injectStyles();

  // 5. Observe dynamic DOM mutations
  try {
    var observer = new MutationObserver(function(mutations) {
      injectStyles();
      for (var i = 0; i < mutations.length; i++) {
        var added = mutations[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          var n = added[j];
          sanitizeNode(n);
          if (n && n.querySelectorAll) {
            var bad = n.querySelectorAll('iframe, script, a[target="_blank"]');
            for (var k = 0; k < bad.length; k++) {
              sanitizeNode(bad[k]);
            }
          }
        }
      }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  } catch (_) {}

  document.addEventListener('DOMContentLoaded', function() {
    injectStyles();
    var nodes = document.querySelectorAll('iframe, script, a[target="_blank"], div, a');
    for (var i = 0; i < nodes.length; i++) {
      sanitizeNode(nodes[i]);
    }
  }, { once: true });

  return true;
})();true;`;
}

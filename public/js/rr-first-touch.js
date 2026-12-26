/**
 * First-touch attribution for start.redefiningretirement.io Beehiiv forms.
 *
 * Reads the rr_ft cookie set on .redefiningretirement.io (by the GTM tag on
 * the main site, or by this script as a fallback), then writes source,
 * medium, campaign, and the referring post onto the Beehiiv iframe URL.
 * The visible page URL is left unchanged so GA4 stays clean.
 */
(function () {
  if (window.__rrFirstTouchBound) return;
  window.__rrFirstTouchBound = true;

  var COOKIE = 'rr_ft';
  var DAYS = 90;
  var ROOT = 'redefiningretirement.io';

  function isLocalHost(hostname) {
    return hostname === 'localhost' || hostname === '127.0.0.1';
  }

  function isOurHost(hostname) {
    hostname = String(hostname || '').toLowerCase();
    return hostname === ROOT || hostname.slice(-(ROOT.length + 1)) === '.' + ROOT;
  }

  function clip(value, max) {
    value = String(value || '').trim();
    if (!value) return '';
    return value.length > max ? value.slice(0, max) : value;
  }

  function readCookie() {
    var parts = ('; ' + document.cookie).split('; ' + COOKIE + '=');
    if (parts.length < 2) return null;
    try {
      var parsed = JSON.parse(decodeURIComponent(parts.pop().split(';').shift()));
      if (!parsed || typeof parsed !== 'object') return null;
      return parsed;
    } catch (e) {
      return null;
    }
  }

  function writeCookie(data) {
    var expires = new Date(Date.now() + DAYS * 86400000).toUTCString();
    var cookie = COOKIE + '=' + encodeURIComponent(JSON.stringify(data)) +
      '; expires=' + expires + '; path=/; SameSite=Lax';
    if (location.protocol === 'https:') cookie += '; Secure';
    if (!isLocalHost(location.hostname) && isOurHost(location.hostname)) {
      cookie += '; domain=.' + ROOT;
    }
    document.cookie = cookie;
  }

  function queryParam(name) {
    try {
      return clip(new URL(location.href).searchParams.get(name), 180);
    } catch (e) {
      return '';
    }
  }

  function classifyReferrer(referrer) {
    if (!referrer) return null;
    var url;
    try { url = new URL(referrer); } catch (e) { return null; }
    if (isOurHost(url.hostname) || url.hostname === location.hostname) return null;

    var host = url.hostname.toLowerCase();
    var bare = host.replace(/^www\./, '');

    if (/(^|\.)google\./.test(host) || bare === 'google.com') {
      return { source: 'google', medium: 'organic' };
    }
    if (bare === 'bing.com') return { source: 'bing', medium: 'organic' };
    if (bare === 'duckduckgo.com') return { source: 'duckduckgo', medium: 'organic' };
    if (/(^|\.)yahoo\./.test(host)) return { source: 'yahoo', medium: 'organic' };
    if (bare === 'ecosia.org') return { source: 'ecosia', medium: 'organic' };

    if (/(^|\.)facebook\.com$/.test(host) || bare === 'fb.com' || bare === 'fb.me') {
      return { source: 'facebook', medium: 'social' };
    }
    if (/(^|\.)instagram\.com$/.test(host)) return { source: 'instagram', medium: 'social' };
    if (/(^|\.)linkedin\.com$/.test(host) || bare === 'lnkd.in') {
      return { source: 'linkedin', medium: 'social' };
    }
    if (bare === 't.co' || bare === 'twitter.com' || bare === 'x.com') {
      return { source: 'twitter', medium: 'social' };
    }
    if (/(^|\.)pinterest\./.test(host)) return { source: 'pinterest', medium: 'social' };
    if (bare === 'youtube.com' || bare === 'youtu.be' || bare === 'm.youtube.com') {
      return { source: 'youtube', medium: 'social' };
    }
    if (/(^|\.)tiktok\.com$/.test(host)) return { source: 'tiktok', medium: 'social' };
    if (/(^|\.)reddit\.com$/.test(host)) return { source: 'reddit', medium: 'social' };

    return { source: clip(host, 180), medium: 'referral' };
  }

  function postPathFromUrl(href) {
    if (!href) return '';
    try {
      var url = new URL(href);
      if (!isOurHost(url.hostname)) return '';
      if (url.pathname.indexOf('/p/') !== 0) return '';
      return clip(url.pathname.replace(/\/+$/, '') || url.pathname, 180);
    } catch (e) {
      return '';
    }
  }

  function firstTouchFromPage() {
    var source = queryParam('utm_source');
    var medium = queryParam('utm_medium');
    var campaign = queryParam('utm_campaign');
    if (source || medium || campaign) {
      return {
        source: source || 'direct',
        medium: medium || '(none)',
        campaign: campaign
      };
    }
    var classified = classifyReferrer(document.referrer);
    if (classified) {
      return { source: classified.source, medium: classified.medium, campaign: '' };
    }
    return { source: 'direct', medium: '(none)', campaign: '' };
  }

  function referredFromOurOtherHost() {
    if (!document.referrer) return false;
    try {
      var host = new URL(document.referrer).hostname;
      return isOurHost(host) && host !== location.hostname;
    } catch (e) {
      return false;
    }
  }

  function persistCookie() {
    var existing = readCookie() || {};
    var next = {
      source: clip(existing.source, 180),
      medium: clip(existing.medium, 180),
      campaign: clip(existing.campaign, 180),
      post: clip(existing.post, 180),
      ts: existing.ts || 0
    };

    // A hop from redefiningretirement.io to start is not a new first touch.
    // Leave source empty so a later GTM write can still record the original visit.
    if (!next.source && !referredFromOurOtherHost()) {
      var fresh = firstTouchFromPage();
      next.source = fresh.source;
      next.medium = fresh.medium;
      next.campaign = fresh.campaign;
      next.ts = Date.now();
    }

    var pathNow = postPathFromUrl(location.href);
    var pathRef = postPathFromUrl(document.referrer);
    if (pathNow) next.post = pathNow;
    else if (pathRef) next.post = pathRef;

    writeCookie(next);
    return next;
  }

  function resolveAttribution() {
    var stored = persistCookie();
    var referring = '';
    if (stored.post) referring = 'https://' + ROOT + stored.post;
    return {
      source: stored.source || 'direct',
      medium: stored.medium || '(none)',
      campaign: stored.campaign || '',
      referrerUrl: referring
    };
  }

  var attr = resolveAttribution();

  function isBeehiivFormSrc(src) {
    if (!src || typeof src !== 'string') return false;
    return src.indexOf('subscribe-forms.beehiiv.com') !== -1 && src.indexOf('/forms/') !== -1;
  }

  function applyToUrl(src) {
    try {
      var url = new URL(src, location.href);
      url.searchParams.set('utm_source', attr.source);
      url.searchParams.set('utm_medium', attr.medium);
      if (attr.campaign) url.searchParams.set('utm_campaign', attr.campaign);
      else url.searchParams.delete('utm_campaign');
      var referring = attr.referrerUrl || location.href;
      // Match Beehiiv's v3 loader, which encodeURIComponent()s the referrer
      // before URLSearchParams encodes it again.
      url.searchParams.set('referrer', encodeURIComponent(referring));
      return url.toString();
    } catch (e) {
      return src;
    }
  }

  function patchIframe(iframe) {
    if (!iframe || !iframe.src || !isBeehiivFormSrc(iframe.src)) return;
    var next = applyToUrl(iframe.src);
    if (next !== iframe.src) iframe.src = next;
  }

  var iframeProto = HTMLIFrameElement.prototype;
  var srcDesc = Object.getOwnPropertyDescriptor(iframeProto, 'src');
  if (srcDesc && srcDesc.set && srcDesc.get) {
    Object.defineProperty(iframeProto, 'src', {
      configurable: true,
      enumerable: srcDesc.enumerable,
      get: function () { return srcDesc.get.call(this); },
      set: function (value) {
        if (isBeehiivFormSrc(value)) value = applyToUrl(value);
        srcDesc.set.call(this, value);
      }
    });
  }

  var originalSetAttribute = iframeProto.setAttribute;
  iframeProto.setAttribute = function (name, value) {
    if (String(name).toLowerCase() === 'src' && isBeehiivFormSrc(value)) {
      value = applyToUrl(value);
    }
    return originalSetAttribute.call(this, name, value);
  };

  function scan() {
    var iframes = document.querySelectorAll('iframe');
    for (var i = 0; i < iframes.length; i++) patchIframe(iframes[i]);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scan);
  } else {
    scan();
  }

  if (window.MutationObserver) {
    var observer = new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        var nodes = mutations[i].addedNodes;
        for (var j = 0; j < nodes.length; j++) {
          var node = nodes[j];
          if (node.tagName === 'IFRAME') patchIframe(node);
          else if (node.querySelectorAll) {
            var nested = node.querySelectorAll('iframe');
            for (var k = 0; k < nested.length; k++) patchIframe(nested[k]);
          }
        }
      }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }
})();

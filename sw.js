// ROT service worker: lets the installed app start offline.
// Pages are network-first (a new deploy shows up as soon as you are online);
// static files are served from cache and refreshed in the background.
const CACHE = 'rot-v5';
const CORE = [
  './',
  'index.html',
  'vendor/three.min.js',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'apple-touch-icon.png',
  'live/live.css?v=3',
  'live/core.js?v=3',
  'live/autopilot.js?v=3',
  'live/mutate.js?v=3',
  'live/scenes.js?v=3',
  'live/seq.js?v=3',
  'live/midi.js?v=3',
  'live/clip.js?v=3',
  'live/quick.js?v=3',
  'live/ui.js?v=3',
  'live/presets.js?v=3',
  'live/export.js?v=3',
  'live/modes.js?v=3',
  'live/motion.js?v=3'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('rot-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const CACHEABLE_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  if (!same && !CACHEABLE_HOSTS.includes(url.hostname)) return;

  // Pages: network first, cached copy when offline.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(res => {
          // only the app page itself becomes the offline shell: any other address opened as a page
          // (a JSON or image file) must not replace it
          const p = url.pathname, html = (res.headers.get('content-type') || '').includes('text/html');
          if (res.ok && same && html && (p === '/' || p === '/index.html')) { const copy = res.clone(); caches.open(CACHE).then(c => c.put('index.html', copy)); }
          return res;
        })
        .catch(() => caches.match('index.html').then(r => r || caches.match('./')))
    );
    return;
  }

  // Everything else: cache first, refresh in the background.
  e.respondWith(
    caches.open(CACHE).then(c => c.match(req).then(hit => {
      const fresh = fetch(req).then(res => {
        // opaque answers hide their status: only the Google Fonts stylesheet (a trusted host) is kept that way
        if (res.ok || (res.type === 'opaque' && url.hostname === 'fonts.googleapis.com')) c.put(req, res.clone());
        return res;
      }).catch(() => hit);
      return hit || fresh;
    }))
  );
});

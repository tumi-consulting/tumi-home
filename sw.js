/* 투미홈피 서비스워커 — PWA 설치 조건 충족용 최소 패스스루
   캐시를 두지 않고 같은 출처의 GET 요청을 항상 네트워크에서 바로 가져와
   글·소식·구역 정보 업데이트가 즉시 반영됩니다. */
self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;
  var url;
  try {
    url = new URL(event.request.url);
  } catch (e) {
    return;
  }
  if (url.origin !== self.location.origin) return;
  event.respondWith(fetch(event.request));
});

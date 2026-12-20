// Keep authenticated responses out of Cache Storage. Only navigation has a fallback.
self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate') return
  event.respondWith(fetch(event.request).catch(() => new Response(
    '<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>IL-SUNG TECH</title><h1>IL-SUNG TECH</h1><p>Cần kết nối mạng để xem dữ liệu nhà máy.</p><a href="./">Thử lại</a></html>',
    {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}
  )))
})

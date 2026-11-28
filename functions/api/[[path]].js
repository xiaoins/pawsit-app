// Cloudflare Pages Function: same-origin /api proxy to the PawSit backend.
// Keeping the browser on HTTPS and the backend on HTTP avoids mixed-content and CORS.
const ORIGIN = 'https://edinburgh-imported-encyclopedia-criticism.trycloudflare.com'

export async function onRequest(context) {
  const { request } = context
  const url = new URL(request.url)
  try {
    const target = ORIGIN + url.pathname + url.search
    const headers = new Headers(request.headers)
    headers.delete('host')
    headers.delete('content-length')
    const method = request.method
    const init = { method, headers, redirect: 'manual', cache: 'no-store' }
    if (method !== 'GET' && method !== 'HEAD') {
      init.body = await request.arrayBuffer()
    }
    const upstream = await fetch(target, init)
    const outHeaders = new Headers(upstream.headers)
    outHeaders.delete('content-encoding')
    outHeaders.delete('content-length')
    outHeaders.delete('transfer-encoding')
    outHeaders.set('cache-control', 'no-store')
    return new Response(upstream.body, { status: upstream.status, headers: outHeaders })
  } catch (e) {
    return new Response(
      JSON.stringify({ code: 502, message: 'API proxy unavailable: ' + String(e) }),
      { status: 502, headers: { 'content-type': 'application/json; charset=utf-8' } },
    )
  }
}

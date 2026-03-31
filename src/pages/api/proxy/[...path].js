/**
 * JSON/REST proxy — all non-upload API calls go through here.
 *
 * Hardening applied:
 *  • Request body size capped at 2 MB (configurable via PROXY_MAX_BODY_BYTES)
 *  • Origin check on state-changing methods to prevent cross-origin abuse
 *  • Backend error messages are sanitised before forwarding to the client
 *  • No URL or header logging (avoids leaking auth tokens from query strings)
 */

const TIMEOUT_MS   = 90_000;
const MAX_BODY_BYTES = parseInt(process.env.PROXY_MAX_BODY_BYTES || '2097152', 10); // 2 MB

export const config = {
  api: {
    bodyParser: false,
    responseLimit: '10mb',
  },
};

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', chunk => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error('Request body too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

/** Strip internal paths / stack traces from upstream error bodies. */
function sanitiseErrorBody(buf) {
  try {
    const text = buf.toString('utf8');
    const obj  = JSON.parse(text);
    if (obj && typeof obj === 'object') {
      const detail = obj.detail;
      if (typeof detail === 'string') {
        return Buffer.from(JSON.stringify({ detail }));
      }
      if (Array.isArray(detail)) {
        const msgs = detail.map(e => {
          const loc = Array.isArray(e.loc) ? e.loc.slice(1).join(' → ') : '';
          return loc ? `${loc}: ${e.msg}` : e.msg;
        });
        return Buffer.from(JSON.stringify({ detail: msgs.join('; ') }));
      }
    }
    return Buffer.from(JSON.stringify({ detail: 'An unexpected error occurred.' }));
  } catch {
    return Buffer.from(JSON.stringify({ detail: 'An unexpected error occurred.' }));
  }
}

/** Allowed origins for state-changing requests. Falls back to localhost in dev. */
function getAllowedOrigins() {
  const raw = process.env.ALLOWED_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000';
  return raw.split(',').map(o => o.trim()).filter(Boolean);
}

export default async function handler(req, res) {
  const BASE_URL = process.env.BACKEND_URL || 'http://127.0.0.1:8000';

  /* ── 1. Origin check for mutations ───────────────────────────────── */
  // This proxy runs server-side on the same host as the frontend.
  // Browser requests to /api/* are same-origin by definition.
  // We only block requests where BOTH origin AND referer are set AND
  // neither matches an allowed origin (catches direct cross-origin abuse).
  const STATE_CHANGING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
  if (STATE_CHANGING.has(req.method)) {
    const origin  = req.headers.origin  || '';
    const referer = req.headers.referer || '';
    if (origin || referer) {
      const host    = req.headers.host || '';
      const allowed = getAllowedOrigins();
      const sameHost = origin.includes(host) || referer.includes(host);
      const originOk = !origin  || sameHost || allowed.some(a => origin.startsWith(a));
      const referOk  = !referer || sameHost || allowed.some(a => referer.startsWith(a));
      if (!originOk && !referOk) {
        return res.status(403).json({ detail: 'Forbidden: cross-origin request rejected.' });
      }
    }
  }

  /* ── 2. Build target URL ──────────────────────────────────────────── */
  const segments  = req.query.path;
  const rest      = Array.isArray(segments) ? segments.join('/') : (segments ?? '');
  const cleanRest = rest.replace(/\/$/, '');
  const qs        = new URLSearchParams(
    Object.entries(req.query).filter(([k]) => k !== 'path')
  ).toString();
  const target = `${BASE_URL}/${cleanRest}${qs ? `?${qs}` : ''}`;

  /* ── 3. Forward headers ───────────────────────────────────────────── */
  const SKIP_REQ = new Set([
    'host', 'connection', 'transfer-encoding',
    'x-forwarded-for', 'x-forwarded-host', 'x-forwarded-proto',
    'if-none-match', 'if-modified-since', 'if-match',
    'if-unmodified-since', 'if-range', 'content-length',
    'origin', 'referer',   // don't forward — backend has its own CORS
  ]);
  const fwdHeaders = {};
  for (const [k, v] of Object.entries(req.headers)) {
    if (!SKIP_REQ.has(k.toLowerCase())) fwdHeaders[k] = v;
  }

  /* ── 4. Read raw body ─────────────────────────────────────────────── */
  let body = undefined;
  if (!['GET', 'HEAD', 'DELETE'].includes(req.method)) {
    try {
      const buf = await readRawBody(req);
      if (buf.length > 0) {
        body = buf;
        fwdHeaders['content-length'] = String(buf.length);
      }
    } catch (err) {
      if (err.message === 'Request body too large') {
        return res.status(413).json({ detail: 'Request body too large.' });
      }
      body = undefined;
    }
  }

  if (req.method === 'DELETE') {
    delete fwdHeaders['content-type'];
    body = undefined;
  }

  /* ── 5. Hit the upstream (with one retry) ─────────────────────────── */
  let upstream;
  const maxRetries = 2;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      upstream = await fetch(target, {
        method:   req.method,
        headers:  fwdHeaders,
        body,
        signal:   AbortSignal.timeout(TIMEOUT_MS),
        redirect: 'manual',
      });

      // Handle 307/308 redirects manually so body is preserved
      if (upstream.status === 307 || upstream.status === 308) {
        const location = upstream.headers.get('location');
        if (location) {
          upstream = await fetch(location, {
            method:   req.method,
            headers:  fwdHeaders,
            body,
            signal:   AbortSignal.timeout(TIMEOUT_MS),
            redirect: 'manual',
          });
        }
      }
      break;
    } catch (err) {
      const isTimeout = err.name === 'TimeoutError' || err.name === 'AbortError';
      if (attempt === maxRetries || isTimeout) {
        return res.status(504).json({
          detail: isTimeout
            ? 'Server is waking up. Please wait and retry.'
            : 'Cannot reach the backend server.',
        });
      }
      await new Promise(r => setTimeout(r, 1000));
    }
  }

  /* ── 6. Forward response ──────────────────────────────────────────── */
  const SKIP_RES = new Set([
    'transfer-encoding', 'content-encoding', 'content-length',
    'connection', 'keep-alive', 'etag', 'last-modified',
    'cache-control', 'expires', 'pragma',
    // Strip backend CORS headers — Next.js handles CORS for this proxy
    'access-control-allow-origin', 'access-control-allow-credentials',
    'access-control-allow-methods', 'access-control-allow-headers',
  ]);
  for (const [k, v] of upstream.headers.entries()) {
    if (!SKIP_RES.has(k.toLowerCase())) res.setHeader(k, v);
  }
  res.setHeader('Cache-Control', 'no-store');

  const buf = Buffer.from(await upstream.arrayBuffer());

  // Sanitise error bodies so internal details don't leak to the browser
  const isError = upstream.status >= 400;
  const contentType = upstream.headers.get('content-type') || '';
  if (isError && contentType.includes('application/json')) {
    const sanitised = sanitiseErrorBody(buf);
    res.setHeader('Content-Type', 'application/json');
    res.status(upstream.status);
    res.end(sanitised);
    return;
  }

  res.status(upstream.status);
  res.end(buf);
}

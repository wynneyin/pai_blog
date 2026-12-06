const crypto = require('crypto');
const { clientIp } = require('./client-ip');

const RATE_WINDOW_MS = 60 * 1000;
const MAX_BUCKETS = 20000;
const sharedBuckets = new Map();

function sha256Digest(value) {
  return crypto.createHash('sha256').update(String(value), 'utf8').digest();
}

function verifyAdminToken(presentedToken) {
  const configured = (process.env.BLOG_ADMIN_TOKEN || '').trim();
  if (!configured) {
    return {
      ok: false,
      status: 503,
      message: '后台管理令牌未配置'
    };
  }
  if (typeof presentedToken !== 'string' || !presentedToken.trim()) {
    return {
      ok: false,
      status: 401,
      message: 'Invalid admin token'
    };
  }
  const expected = sha256Digest(configured);
  const actual = sha256Digest(presentedToken.trim());
  const matched =
    expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  if (!matched) {
    return {
      ok: false,
      status: 401,
      message: 'Invalid admin token'
    };
  }
  return { ok: true, status: 200, message: null };
}

function adminAuthMiddleware(req, res, next) {
  const check = verifyAdminToken(req.get('x-admin-token'));
  if (!check.ok) {
    return res
      .status(check.status)
      .json({ success: false, data: null, message: check.message });
  }
  return next();
}

function sweepBuckets(now, windowMs) {
  if (sharedBuckets.size < MAX_BUCKETS) return;
  for (const [key, bucket] of sharedBuckets) {
    if (now - bucket.start >= windowMs) sharedBuckets.delete(key);
  }
  for (const key of sharedBuckets.keys()) {
    if (sharedBuckets.size < MAX_BUCKETS) break;
    sharedBuckets.delete(key);
  }
}

function createIpRateLimiter(scope, max, windowMs = RATE_WINDOW_MS) {
  return (req, res, next) => {
    const now = Date.now();
    const key = `${scope}|${clientIp(req)}`;
    let bucket = sharedBuckets.get(key);
    if (!bucket || now - bucket.start >= windowMs) {
      bucket = { start: now, count: 0 };
      sharedBuckets.set(key, bucket);
      sweepBuckets(now, windowMs);
    }
    bucket.count += 1;
    if (bucket.count > max) {
      const retryAfter = Math.max(1, Math.ceil((bucket.start + windowMs - now) / 1000));
      res.set('Retry-After', String(retryAfter));
      res.set('Cache-Control', 'no-store');
      return res
        .status(429)
        .json({ success: false, data: null, message: '请求过于频繁，请稍后再试' });
    }
    return next();
  };
}

function securityHeadersMiddleware(_req, res, next) {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('X-Frame-Options', 'DENY');
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
}

// Protect fenced <pre>...</pre> blocks (whose contents marked has already HTML-escaped)
// while stripping executable tags, inline event handlers, and dangerous URL schemes.
function sanitizeRenderedHtml(html) {
  if (typeof html !== 'string' || !html) return '';

  const codeBlocks = [];
  let safe = html.replace(/<pre\b[\s\S]*?<\/pre>/gi, (match) => {
    const token = `\u0000CODEBLOCK_${codeBlocks.length}\u0000`;
    codeBlocks.push(match);
    return token;
  });

  // Remove dangerous paired tags with contents
  safe = safe.replace(
    /<(script|iframe|object|embed|form|style|svg|math|applet|base|meta|link)\b[\s\S]*?<\/\1>/gi,
    ''
  );
  // Remove self-closing or unclosed dangerous tags
  safe = safe.replace(
    /<\/?(script|iframe|object|embed|form|style|svg|math|applet|base|meta|link)\b[^>]*>/gi,
    ''
  );

  // Strip inline event attributes (onclick=..., onerror=..., onload=...)
  safe = safe.replace(
    /\s+on[a-z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
    ''
  );

  // Neutralize javascript:, vbscript:, and non-image data: URIs in href/src/xlink:href/action
  safe = safe.replace(
    /(\b(?:href|src|xlink:href|action|formaction)\s*=\s*)(["'])\s*(?:javascript:|vbscript:|data:(?!image\/(?:png|jpeg|gif|webp);base64,))[\s\S]*?\2/gi,
    '$1$2#$2'
  );
  safe = safe.replace(
    /(\b(?:href|src|xlink:href|action|formaction)\s*=\s*)(?:javascript:|vbscript:|data:)[^\s>]*/gi,
    '$1"#"'
  );

  return safe.replace(/\u0000CODEBLOCK_(\d+)\u0000/g, (_, idx) => codeBlocks[Number(idx)] || '');
}

module.exports = {
  verifyAdminToken,
  adminAuthMiddleware,
  createIpRateLimiter,
  securityHeadersMiddleware,
  sanitizeRenderedHtml
};

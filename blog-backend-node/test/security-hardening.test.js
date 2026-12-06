const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const express = require('express');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'blog-sec-'));
fs.writeFileSync(
  path.join(tempDir, 'shop-catalog.json'),
  JSON.stringify({
    products: [
      {
        id: 'relay-50',
        categoryId: 'relay',
        name: '中转额度 50',
        price: 50,
        stock: 20,
        relayPlanId: 'p50'
      }
    ],
    notices: []
  })
);
fs.writeFileSync(
  path.join(tempDir, 'relay.json'),
  JSON.stringify({
    models: [{ name: 'gpt-4o-mini', input: 1.0, output: 2.0 }],
    plans: [{ id: 'p50', name: '标准充值', price: 50, credit: 55 }]
  })
);

process.env.SHOP_CATALOG_PATH = path.join(tempDir, 'shop-catalog.json');
process.env.SHOP_DATA_PATH = path.join(tempDir, 'shop-orders.json');
process.env.RELAY_CATALOG_PATH = path.join(tempDir, 'relay.json');
process.env.RELAY_DATA_PATH = path.join(tempDir, 'relay-store.json');
delete process.env.SHOP_ALLOW_SELF_PAY;
delete process.env.RELAY_ALLOW_SELF_TOPUP;
delete process.env.BLOG_ADMIN_TOKEN;

const { renderMarkdown } = require('../src/markdown');
const { relayRouter, relayAdminRouter, relayProxyRouter } = require('../src/relay');
const { shopRouter, adminRouter: shopAdminRouter } = require('../src/shop');

let server;
let baseUrl;
let slowUpstream;

test.before(async () => {
  const app = express();
  app.use('/v1', express.json({ verify: (req, _res, buf) => { req.rawBody = buf; } }));
  app.use(express.json());
  app.use('/api/relay', relayRouter);
  app.use('/api/admin/relay', relayAdminRouter);
  app.use('/api/shop', shopRouter);
  app.use('/api/admin/shop', shopAdminRouter);
  app.use('/v1', relayProxyRouter);

  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  slowUpstream = http.createServer((_req, res) => {
    setTimeout(() => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(
        JSON.stringify({
          id: 'chatcmpl-slow',
          object: 'chat.completion',
          choices: [{ message: { content: 'ok' } }],
          usage: { prompt_tokens: 10, completion_tokens: 10 }
        })
      );
    }, 180);
  });
  await new Promise((resolve) => {
    slowUpstream.listen(0, '127.0.0.1', resolve);
  });
  process.env.RELAY_UPSTREAM_URL = `http://127.0.0.1:${slowUpstream.address().port}/v1`;
});

test.after(() => {
  server?.close();
  slowUpstream?.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

async function call(method, route, body, headers = {}) {
  const response = await fetch(`${baseUrl}${route}`, {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: response.status, body: await response.json() };
}

test('admin endpoints fail closed when BLOG_ADMIN_TOKEN is unset and enforce constant-time auth when set', async () => {
  delete process.env.BLOG_ADMIN_TOKEN;
  const openShop = await call('GET', '/api/admin/shop/orders');
  assert.equal(openShop.status, 503);

  const openRelay = await call('GET', '/api/admin/relay/users');
  assert.equal(openRelay.status, 503);

  process.env.BLOG_ADMIN_TOKEN = 'super-secret-admin-token-2026';

  const badRelay = await call('GET', '/api/admin/relay/users', undefined, {
    'x-admin-token': 'wrong-token'
  });
  assert.equal(badRelay.status, 401);

  const okRelay = await call('GET', '/api/admin/relay/users', undefined, {
    'x-admin-token': 'super-secret-admin-token-2026'
  });
  assert.equal(okRelay.status, 200);
});

test('self-pay and self-topup default to disabled (403) unless explicitly enabled', async () => {
  delete process.env.SHOP_ALLOW_SELF_PAY;
  delete process.env.RELAY_ALLOW_SELF_TOPUP;

  const reg = await call('POST', '/api/relay/auth/register', {
    email: 'defaultdeny@example.com',
    password: 'Strong-Password-123'
  });
  assert.equal(reg.status, 200);
  const userToken = reg.body.data.token;

  const topup = await call(
    'POST',
    '/api/relay/topups',
    { planId: 'p50' },
    { authorization: `Bearer ${userToken}` }
  );
  assert.equal(topup.status, 200);

  const selfTopup = await call(
    'POST',
    `/api/relay/topups/${topup.body.data.orderNo}/pay`,
    { method: 'alipay' },
    { authorization: `Bearer ${userToken}` }
  );
  assert.equal(selfTopup.status, 403);

  const shopOrder = await call('POST', '/api/shop/orders', {
    productId: 'relay-50',
    quantity: 1,
    contact: 'defaultdeny@example.com'
  });
  assert.equal(shopOrder.status, 200);

  const selfShopPay = await call(
    'POST',
    `/api/shop/orders/${shopOrder.body.data.orderNo}/pay`,
    { method: 'alipay' },
    { 'x-order-token': shopOrder.body.data.lookupToken }
  );
  assert.equal(selfShopPay.status, 403);
});

test('markdown renderer strips script tags, inline event handlers, and javascript: URLs', () => {
  const dirty = [
    '# Safe Heading',
    '<script>window.__pwned = true;</script>',
    '<img src="https://example.com/a.png" onerror="alert(1)" onload="evil()" />',
    '[click me](javascript:alert(document.cookie))',
    '<iframe src="https://evil.example"></iframe>',
    '```js\nconst x = "<script>kept inside code block</script>";\n```'
  ].join('\n\n');

  const html = renderMarkdown(dirty);
  assert.equal(/<script\b/i.test(html), false);
  assert.equal(/<iframe\b/i.test(html), false);
  assert.equal(/\bonerror\s*=/i.test(html), false);
  assert.equal(/\bonload\s*=/i.test(html), false);
  assert.equal(/javascript:/i.test(html), false);
  assert.ok(html.includes('Safe Heading'));
  assert.ok(html.includes('&lt;script&gt;kept inside code block&lt;/script&gt;'));
});

test('disabled relay accounts are blocked from login, session access, and API key calls', async () => {
  const reg = await call('POST', '/api/relay/auth/register', {
    email: 'banned@example.com',
    password: 'Strong-Password-123'
  });
  assert.equal(reg.status, 200);
  const token = reg.body.data.token;

  const keyRes = await call(
    'POST',
    '/api/relay/keys',
    { name: 'k1' },
    { authorization: `Bearer ${token}` }
  );
  assert.equal(keyRes.status, 200);
  const apiKey = keyRes.body.data.key;

  // Flip disabled=true in store
  const store = JSON.parse(fs.readFileSync(process.env.RELAY_DATA_PATH, 'utf8'));
  const target = store.users.find((u) => u.email === 'banned@example.com');
  target.disabled = true;
  target.balanceCents = 5000;
  fs.writeFileSync(process.env.RELAY_DATA_PATH, JSON.stringify(store, null, 2));

  const me = await call('GET', '/api/relay/me', undefined, {
    authorization: `Bearer ${token}`
  });
  assert.equal(me.status, 403);

  const reLogin = await call('POST', '/api/relay/auth/login', {
    email: 'banned@example.com',
    password: 'Strong-Password-123'
  });
  assert.equal(reLogin.status, 403);

  const models = await call('GET', '/v1/models', undefined, {
    authorization: `Bearer ${apiKey}`
  });
  assert.equal(models.status, 401);
});

test('relay proxy caps concurrent in-flight chat completions per user to prevent 1-cent burst overspend', async () => {
  process.env.BLOG_ADMIN_TOKEN = 'super-secret-admin-token-2026';
  const reg = await call('POST', '/api/relay/auth/register', {
    email: 'burst@example.com',
    password: 'Strong-Password-123'
  });
  const token = reg.body.data.token;

  // Give user 1 cent via store or admin topup
  const topup = await call(
    'POST',
    '/api/relay/topups',
    { planId: 'p50' },
    { authorization: `Bearer ${token}` }
  );
  await call(
    'POST',
    `/api/admin/relay/topups/${topup.body.data.orderNo}/status`,
    { status: 'paid' },
    { 'x-admin-token': 'super-secret-admin-token-2026' }
  );

  const keyRes = await call(
    'POST',
    '/api/relay/keys',
    { name: 'burst-key' },
    { authorization: `Bearer ${token}` }
  );
  const apiKey = keyRes.body.data.key;

  // Fire 8 concurrent requests (cap is 5)
  const batch = await Promise.all(
    Array.from({ length: 8 }, () =>
      call(
        'POST',
        '/v1/chat/completions',
        { model: 'gpt-4o-mini', messages: [{ role: 'user', content: 'hi' }] },
        { authorization: `Bearer ${apiKey}` }
      )
    )
  );

  const okCount = batch.filter((r) => r.status === 200).length;
  const throttled = batch.filter((r) => r.status === 429);
  assert.equal(okCount, 5);
  assert.equal(throttled.length, 3);
  assert.equal(throttled[0].body.error.code, 'rate_limit_exceeded');

  // After in-flight requests settle, subsequent request succeeds again
  const nextReq = await call(
    'POST',
    '/v1/chat/completions',
    { model: 'gpt-4o-mini', messages: [{ role: 'user', content: 'after' }] },
    { authorization: `Bearer ${apiKey}` }
  );
  assert.equal(nextReq.status, 200);
});

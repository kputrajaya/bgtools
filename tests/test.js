'use strict';

// Contract tests for the shared BGG proxy used by every /api endpoint.
// Uses a stubbed global fetch; no network and no API key.
//
// Run: node --test tests/

const { test } = require('node:test');
const assert = require('node:assert/strict');

const { BGG_HOST, constructBggHandler } = require('../api/_shared/bgg.js');

const COLLECTION_XML = `<?xml version="1.0" encoding="utf-8"?>
<items totalitems="1">
  <item objectid="13" subtype="boardgame" collid="1">
    <name sortindex="1">Catan</name>
    <status own="1" />
    <stats><rating value="7.5" /><usersrated value="1234" /></stats>
  </item>
</items>`;

const PENDING_XML = `<?xml version="1.0" encoding="utf-8"?>
<items><message>Your request for this collection has been accepted and is being processed. Try again later.</message></items>`;

function fakeRequest(method = 'GET', query = { username: 'kputrajaya' }) {
  return { method, query };
}

function fakeResponse() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

function xmlResponse(xml, status = 200) {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: { get: () => null },
    text: async () => xml,
  };
}

function withKey(t) {
  const previous = process.env.BGG_API_KEY;
  process.env.BGG_API_KEY = 'test-key';
  t.after(() => {
    if (previous === undefined) delete process.env.BGG_API_KEY;
    else process.env.BGG_API_KEY = previous;
  });
}

function withFetch(t, stub) {
  const previous = global.fetch;
  global.fetch = stub;
  t.after(() => {
    global.fetch = previous;
  });
}

const buildPath = (query) => `/xmlapi2/collection?username=${encodeURIComponent(query.username)}`;

test('rejects non-GET requests before touching BGG', async (t) => {
  withKey(t);
  withFetch(t, () => assert.fail('fetch must not run'));
  const res = fakeResponse();
  await constructBggHandler(fakeRequest('POST'), res, buildPath);
  assert.equal(res.statusCode, 405);
  assert.deepEqual(res.body, { error: 'Method not allowed' });
});

test('invalid query parameters become 400 with the builder message', async (t) => {
  withKey(t);
  withFetch(t, () => assert.fail('fetch must not run'));
  const res = fakeResponse();
  await constructBggHandler(fakeRequest('GET', {}), res, () => {
    throw new Error('username is required');
  });
  assert.equal(res.statusCode, 400);
  assert.deepEqual(res.body, { error: 'username is required' });
});

test('missing API key is a configuration error', async (t) => {
  const previous = process.env.BGG_API_KEY;
  delete process.env.BGG_API_KEY;
  t.after(() => {
    if (previous !== undefined) process.env.BGG_API_KEY = previous;
  });
  withFetch(t, () => assert.fail('fetch must not run'));
  const res = fakeResponse();
  await constructBggHandler(fakeRequest(), res, buildPath);
  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, { error: 'BGG API key is not configured' });
});

test('forwards the request to BGG with the API key and returns parsed XML', async (t) => {
  withKey(t);
  const seen = [];
  withFetch(t, async (url, options) => {
    seen.push({ url, options });
    return xmlResponse(COLLECTION_XML);
  });
  const res = fakeResponse();
  await constructBggHandler(fakeRequest(), res, buildPath);
  assert.equal(res.statusCode, 200);
  assert.equal(seen[0].url, `${BGG_HOST}/xmlapi2/collection?username=kputrajaya`);
  assert.equal(seen[0].options.headers.Authorization, 'Bearer test-key');
  assert.ok(seen[0].options.signal instanceof AbortSignal);
  assert.equal(res.body.items.item['@_objectid'], '13');
  assert.equal(res.body.items.item.name['#text'], 'Catan');
});

test('upstream errors surface as 502', async (t) => {
  withKey(t);
  withFetch(t, async () => xmlResponse('oops', 500));
  const res = fakeResponse();
  await constructBggHandler(fakeRequest(), res, buildPath);
  assert.equal(res.statusCode, 502);
  assert.deepEqual(res.body, { error: 'BoardGameGeek request failed' });
});

test('invalid XML surfaces as 502', async (t) => {
  withKey(t);
  withFetch(t, async () => xmlResponse('<items><unclosed></items>'));
  const res = fakeResponse();
  await constructBggHandler(fakeRequest(), res, buildPath);
  assert.equal(res.statusCode, 502);
  assert.deepEqual(res.body, { error: 'BGG returned invalid XML' });
});

test('a 202 acknowledgement retries and then succeeds', async (t) => {
  withKey(t);
  let calls = 0;
  withFetch(t, async () => {
    calls += 1;
    if (calls === 1) return { ...xmlResponse('', 202), headers: { get: () => '0' } };
    return xmlResponse(COLLECTION_XML);
  });
  const res = fakeResponse();
  await constructBggHandler(fakeRequest(), res, buildPath);
  assert.equal(calls, 2);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.items.item.name['#text'], 'Catan');
});

test('a pending message body retries and then succeeds', async (t) => {
  withKey(t);
  let calls = 0;
  withFetch(t, async () => {
    calls += 1;
    return calls === 1 ? xmlResponse(PENDING_XML) : xmlResponse(COLLECTION_XML);
  });
  const res = fakeResponse();
  await constructBggHandler(fakeRequest(), res, buildPath);
  assert.equal(calls, 2);
  assert.equal(res.statusCode, 200);
});

test('non-pending upstream messages do not retry', async (t) => {
  withKey(t);
  let calls = 0;
  withFetch(t, async () => {
    calls += 1;
    return xmlResponse('<items><message>Invalid username</message></items>');
  });
  const res = fakeResponse();
  await constructBggHandler(fakeRequest(), res, buildPath);
  assert.equal(calls, 1);
  assert.equal(res.statusCode, 502);
  assert.deepEqual(res.body, { error: 'BoardGameGeek: Invalid username' });
});

test('retries are bounded and end in 503', async (t) => {
  withKey(t);
  let calls = 0;
  withFetch(t, async () => {
    calls += 1;
    return { ...xmlResponse('', 202), headers: { get: () => '0' } };
  });
  const res = fakeResponse();
  await constructBggHandler(fakeRequest(), res, buildPath);
  assert.equal(calls, 5);
  assert.equal(res.statusCode, 503);
  assert.deepEqual(res.body, { error: 'BGG is still processing the request; try again later' });
});

test('network failures end in 502 after the retry budget', async (t) => {
  withKey(t);
  withFetch(t, async () => {
    throw new Error('ECONNRESET');
  });
  const res = fakeResponse();
  await constructBggHandler(fakeRequest(), res, buildPath);
  assert.equal(res.statusCode, 502);
  assert.deepEqual(res.body, { error: 'Unable to reach BoardGameGeek' });
});

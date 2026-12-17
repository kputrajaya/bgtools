const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const assert = require('node:assert/strict');
const { APP_ROOT: ROOT, loadAppFromUrl, dispatch, waitForOptimization, submitCodes, confirmReset } = require('./helpers');
const MIME = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent(req.url.split('?')[0]);
      const file = path.join(ROOT, urlPath === '/' ? 'index.html' : urlPath);
      fs.readFile(file, (error, data) => {
        if (error) {
          res.writeHead(404);
          res.end('not found');
          return;
        }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

(async () => {
  const server = await startServer();
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}/`;
  const dom = await loadAppFromUrl(base);
  const { document } = dom.window;
  assert.equal(document.getElementById('settings-dialog').hidden, false, 'setup modal opens without m/p');
  document.getElementById('settings-close').click();

  const exp = document.getElementById('expansions');
  exp.value = 'both';
  dispatch(dom, exp, 'change');

  const clickMain = (id) => document.querySelector(`#categories [data-card-id="${id}"]`).click();
  const clickItem = (id) => document.querySelector(`#cursed-categories [data-card-id="${id}"]`).click();
  const clickDiscard = (id) => document.querySelector(`#discard-categories [data-card-id="${id}"]`).click();

  // Build a rich state: Suits + Items, two action cards, player count 2, discarded cards.
  clickMain('CH06'); // Genie -> exposes player count
  clickMain('CH11'); // Dark Queen -> discard scorer
  clickMain('FR49'); // Book of Changes
  clickMain('FR19'); // Lightning
  clickMain('CH22'); // Shapeshifter (Suits expansion)
  ['FR02', 'FR04', 'FR05', 'FR07'].forEach(clickMain); // fill to 9-card limit
  await waitForOptimization(dom);
  clickItem('CH39'); // Treasure Chest
  clickItem('CH24'); // Spyglass
  clickDiscard('FR01');
  clickDiscard('CH17');

  const players = document.querySelector('[data-player-count]');
  players.value = '3';
  dispatch(dom, players, 'change');
  await waitForOptimization(dom);

  const autoShape = document.querySelector('[data-copy-card="CH22"]').value;
  const autoBookCard = document.querySelector('[data-book-card]').value;
  const autoBookSuit = document.querySelector('[data-book-suit]').value;

  const scoreBefore = document.getElementById('score').textContent;
  const countBefore = document.getElementById('count').textContent;
  const url = dom.window.location.href;

  assert.match(url, /[?&]m=a(&|$)/, 'mode encoded as a');
  assert.match(url, /[?&]p=3(&|$)/, 'players encoded as p=3');
  assert.match(url, /[?&]c=64,67,51,19,53,2,4,5,7(&|$)/, 'cards encoded as physical numbers in c');
  assert.match(url, /[?&]i=93,91(&|$)/, 'items encoded as physical numbers in i');
  assert.match(url, /[?&]d=1,6(&|$)/, 'discards encoded as physical numbers in d');
  assert.doesNotMatch(url, /[?&]a=/, 'separate actions param is gone');

  // Reload from the generated URL and verify auto state is restored.
  const dom2 = await loadAppFromUrl(url);
  await waitForOptimization(dom2);
  const d2 = dom2.window.document;
  assert.equal(d2.getElementById('score').textContent, scoreBefore, 'score restored');
  assert.equal(d2.getElementById('count').textContent, countBefore, 'hand count restored');
  assert.equal(d2.getElementById('expansions').value, 'both', 'expansions restored');
  assert.equal(dom2.window.playerCount, 3, 'player count restored');
  assert.equal(d2.querySelector('[data-player-count]').value, '3', 'inline player count restored');

  const selectedCards = [...d2.querySelectorAll('#categories .pill.is-selected')].map((b) => b.dataset.cardId);
  assert.deepEqual(selectedCards.sort(), ['CH06', 'CH11', 'CH22', 'FR02', 'FR04', 'FR05', 'FR07', 'FR19', 'FR49']);

  const selectedItems = [...d2.querySelectorAll('#cursed-categories .pill.is-selected')].map((b) => b.dataset.cardId);
  assert.deepEqual(selectedItems.sort(), ['CH24', 'CH39']);

  const discarded = [...d2.querySelectorAll('#discard-categories .pill.is-discarded')].map((b) => b.dataset.cardId);
  assert.deepEqual(discarded.sort(), ['CH17', 'FR01']);

  assert.equal(d2.querySelector('[data-copy-card="CH22"]').value, autoShape, 'Shapeshifter action restored');
  assert.equal(d2.querySelector('[data-book-card]').value, autoBookCard, 'Book target restored');
  assert.equal(d2.querySelector('[data-book-suit]').value, autoBookSuit, 'Book suit restored');

  // Short URL without optional defaults.
  const minimal = await loadAppFromUrl(`${base}?c=1,13,16`);
  assert.equal(minimal.window.document.getElementById('score').textContent, '126');
  assert.equal(minimal.window.document.getElementById('expansions').value, 'core');

  // Same digit resolves to mode-appropriate active card version.
  const coreSix = await loadAppFromUrl(`${base}?c=6`);
  assert.ok(coreSix.window.document.querySelector('#categories [data-card-id="FR06"].is-selected'), 'core #6 is FR06');
  const suitsSix = await loadAppFromUrl(`${base}?m=s&c=6`);
  assert.ok(suitsSix.window.document.querySelector('#categories [data-card-id="CH17"].is-selected'), 'Suits #6 is CH17');
  assert.equal(suitsSix.window.location.search, '?m=s&p=2&c=6', 'URL keeps physical digit with explicit p');

  // Add keeps current mode, ignores out-of-mode cards, and URL always carries m/p.
  const codesDom = await loadAppFromUrl(base);
  const codesDoc = codesDom.window.document;
  codesDoc.getElementById('settings-close').click();
  const codesMode = codesDoc.getElementById('expansions');
  await submitCodes(codesDom, '1, 95');
  assert.equal(codesMode.value, 'core', 'Add does not auto-upgrade mode');
  assert.equal(codesDom.window.location.search, '?m=b&p=2&c=1', 'base mode, player count, and base card encoded');

  codesMode.value = 'suits';
  dispatch(codesDom, codesMode, 'change');
  await confirmReset(codesDom);
  await submitCodes(codesDom, '3, 6, 57');
  const codesParams = new URLSearchParams(codesDom.window.location.search);
  assert.equal(codesParams.get('m'), 's', 'Suits mode preserved');
  assert.equal(codesParams.get('p'), '2', 'default player count encoded');
  assert.deepEqual(
    codesParams.get('c').split(',').map(Number).sort((a, b) => a - b),
    [6, 57],
    'only selectable codes in URL as physical numbers'
  );
  assert.equal(codesParams.get('i'), null, 'no items encoded in Suits mode');
  assert.equal(codesParams.get('c').split(',').includes('3'), false, 'replaced Land Bell Tower stays out of URL');

  // Beam lookahead sees Island clearing Great Flood penalty before final Island step.
  const greatFloodDom = await loadAppFromUrl(`${base}?m=a&c=8,9,16,17,51,53,54,55,62&i=85`);
  await waitForOptimization(greatFloodDom, 60000);
  assert.equal(greatFloodDom.window.document.getElementById('score').textContent, '227', 'beam finds 227 with Island lookahead');

  // Optimizer finds Candle + Wildfire synergy through neutral enabler actions.
  const candleDom = await loadAppFromUrl(`${base}?c=51,9,55,54,53,17,16`);
  await waitForOptimization(candleDom, 60000);
  assert.equal(candleDom.window.document.getElementById('score').textContent, '199', 'beam finds 199-point Candle hand');

  // Portal item loads before regular cards so 9-card Portal hand restores intact.
  const portalUrl = `${base}?m=a&c=1,2,4,5,7,8,9,10,11&i=85`;
  const portalDom = await loadAppFromUrl(portalUrl);
  const portalDoc = portalDom.window.document;
  assert.equal(portalDoc.getElementById('count').textContent, '9 / 9', 'Portal limit applied before c load');
  assert.equal(portalDoc.querySelectorAll('#categories .pill.is-selected').length, 9, 'all nine regular cards restored');
  assert.ok(portalDoc.querySelector('#cursed-categories [data-card-id="CH46"].is-selected'), 'Portal restored');
  assert.equal(portalDoc.getElementById('settings-dialog').hidden, false, 'setup modal opens when p missing');
  portalDoc.getElementById('settings-close').click();
  assert.equal(
    portalDom.window.location.search,
    '?m=a&p=2&c=1,2,4,5,7,8,9,10,11&i=85',
    'Portal URL round-trips with explicit p'
  );

  // Discard param ignored without Suits mode, so it cannot leak into hidden state.
  const noSuitsDom = await loadAppFromUrl(`${base}?m=i&d=1`);
  const noSuitsDoc = noSuitsDom.window.document;
  noSuitsDoc.getElementById('settings-close').click();
  assert.equal(noSuitsDom.window.location.search, '?m=i&p=2', 'discard param dropped in Items mode');
  await submitCodes(noSuitsDom, '67');
  assert.equal(noSuitsDoc.getElementById('expansions').value, 'items', 'suit card ignored in Items mode');
  assert.equal(noSuitsDoc.querySelectorAll('#discard-categories .pill.is-discarded').length, 0, 'no hidden discard loaded');
  assert.equal(noSuitsDom.window.location.search, '?m=i&p=2', 'URL has no hidden discard param');

  console.log('URL state round-trip test passed:', url);
  dom.window.close();
  dom2.window.close();
  minimal.window.close();
  coreSix.window.close();
  suitsSix.window.close();
  codesDom.window.close();
  noSuitsDom.window.close();
  portalDom.window.close();
  candleDom.window.close();
  greatFloodDom.window.close();
  server.close();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});

const assert = require('node:assert/strict');
const { loadAppFromFile } = require('./helpers');

(async () => {
  const dom = await loadAppFromFile();

  const { document, Event, MouseEvent } = dom.window;
  const score = () => document.getElementById('score').textContent;
  const count = () => document.getElementById('count').textContent;
  const click = (id) => document.querySelector(`[data-card-id="${id}"]`).click();
  const pick = (...ids) => ids.forEach(click);

  assert.equal(document.querySelectorAll('.pill').length, 55, '55 base cards shown');
  assert.equal(score(), '0');
  assert.equal(count(), '0 / 7');

  pick('FR01', 'FR13', 'FR16');
  assert.equal(score(), '126', 'Mountain + Smoke + Wildfire scores 126');
  assert.equal(count(), '3 / 7');
  assert.equal(document.querySelector('[data-card-id="FR01"]').classList.contains('is-selected'), true);

  click('FR13');
  assert.equal(score(), '49', 'removing Smoke leaves Mountain + Wildfire');
  assert.equal(count(), '2 / 7');

  document.getElementById('reset').click();
  assert.equal(score(), '0');
  assert.equal(count(), '0 / 7');

  // Seven clicks fill the hand; other cards are disabled.
  pick('FR21', 'FR31', 'FR32', 'FR22', 'FR25', 'FR36', 'FR53');
  assert.equal(count(), '7 / 7', 'seven cards selected');
  assert.equal(document.querySelector('[data-card-id="FR38"]').getAttribute('aria-disabled'), 'true', 'other cards disabled at 7');

  // Doppelgänger copies a card already in hand.
  const doppelSelect = document.querySelector('[data-doppel-card="FR53"]');
  assert.ok(doppelSelect, 'Doppelgänger has a hand-copy selector');
  doppelSelect.value = 'FR21';
  doppelSelect.dispatchEvent(new Event('change', { bubbles: true }));
  assert.equal(score(), '258', 'Doppelgänger copying Knights adds a fourth Army');

  // Island clears Great Flood's penalty, unblanking Knights.
  document.getElementById('reset').click();
  pick('FR08', 'FR09', 'FR21', 'FR19');
  assert.equal(score(), '57', 'Great Flood blanks Knights before Island action');
  const islandSelect = document.querySelector('[data-island-card="FR09"]');
  assert.ok(islandSelect, 'Island has a penalty-target selector');
  islandSelect.value = 'FR08';
  islandSelect.dispatchEvent(new Event('change', { bubbles: true }));
  assert.equal(score(), '69', 'Island clearing Great Flood unblanks Knights');

  // Book of Changes retargets a card's suit.
  document.getElementById('reset').click();
  pick('FR49', 'FR11', 'FR10', 'FR19');
  assert.equal(score(), '66', 'base score before Book of Changes');
  const bookCard = document.querySelector('[data-book-card]');
  bookCard.value = 'FR19';
  bookCard.dispatchEvent(new Event('change', { bubbles: true }));
  const bookSuit = document.querySelector('[data-book-suit]');
  bookSuit.value = 'flood';
  bookSuit.dispatchEvent(new Event('change', { bubbles: true }));
  assert.equal(score(), '91', 'Book of Changes turning Lightning into a Flood scores 91');

  // Shapeshifter counts as a wizard for Candle and Bell Tower.
  document.getElementById('reset').click();
  pick('FR17', 'FR49', 'FR03', 'FR51');
  assert.equal(score(), '13', 'base score before Shapeshifter copy');
  const copySelect = document.querySelector('[data-copy-card="FR51"]');
  copySelect.value = 'FR26';
  copySelect.dispatchEvent(new Event('change', { bubbles: true }));
  assert.equal(score(), '128', 'Shapeshifter copying a wizard scores 128');

  // Necromancer grants an eighth slot once a qualifying card is present.
  document.getElementById('reset').click();
  pick('FR28', 'FR21', 'FR31', 'FR32', 'FR22', 'FR25', 'FR36');
  assert.equal(count(), '7 / 8', 'Necromancer raises the limit to 8');
  assert.equal(document.querySelector('[data-card-id="FR39"]').getAttribute('aria-disabled'), 'false', 'qualifying beast can be added');
  click('FR39');
  assert.equal(count(), '8 / 8');

  // Right-click opens card details; outside pointerdown closes it.
  const detailPill = document.querySelector('[data-card-id="FR01"]');
  detailPill.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 20, clientY: 30 }));
  assert.equal(document.getElementById('card-detail').hidden, false, 'card detail opens');
  assert.equal(document.getElementById('card-detail-title').textContent, 'Mountain');
  assert.equal(document.getElementById('card-detail-meta').textContent, 'Land · 9');
  assert.match(document.getElementById('card-detail-body').textContent, /Smoke/);
  document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 0, clientY: 0 }));
  assert.equal(document.getElementById('card-detail').hidden, true, 'card detail closes on outside pointerdown');

  console.log('All UI assertions passed.');
  dom.window.close();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});

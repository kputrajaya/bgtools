const assert = require('node:assert/strict');
const { loadAppFromFile, waitForOptimization, openCodesDialog, submitCodes, cancelCodes, openResetDialog, confirmReset } = require('./helpers');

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
  assert.equal(document.getElementById('settings-dialog').hidden, false, 'setup modal opens without m/p');
  assert.equal(document.getElementById('player-setting').hidden, false, 'player setting always visible');
  assert.deepEqual(
    [...document.getElementById('expansions').options].map((option) => option.textContent),
    ['Base game', 'Extra suits', 'Cursed items', 'All expansions'],
    'mode option labels'
  );
  assert.ok(document.getElementById('expansions').closest('#settings-dialog'), 'mode selector lives in settings');
  assert.equal(document.getElementById('settings').nextElementSibling.id, 'codes', 'Add button follows Settings');
  assert.equal(document.getElementById('codes').nextElementSibling.id, 'reset', 'Reset follows Add button');
  document.getElementById('settings-close').click();
  assert.equal(document.getElementById('settings-dialog').hidden, true, 'Done closes setup modal');
  document.getElementById('settings').click();
  assert.equal(document.getElementById('settings-dialog').hidden, false, 'Settings reopens modal');
  document.getElementById('settings-close').click();
  assert.equal(document.getElementById('settings-dialog').hidden, true, 'Done closes settings modal');

  pick('FR01', 'FR13', 'FR16');
  assert.equal(score(), '126', 'Mountain + Smoke + Wildfire scores 126');
  assert.equal(count(), '3 / 7');
  assert.equal(document.querySelector('[data-card-id="FR01"]').classList.contains('is-selected'), true);

  click('FR13');
  assert.equal(score(), '49', 'removing Smoke leaves Mountain + Wildfire');
  assert.equal(count(), '2 / 7');

  const resetRoot = await openResetDialog(dom);
  assert.equal(resetRoot.getElementById('title').textContent, 'Reset', 'Reset modal title');
  assert.equal(
    resetRoot.getElementById('description').textContent,
    'Clear selections and start a new game?',
    'Reset opens a confirmation modal'
  );
  assert.equal(resetRoot.getElementById('input'), null, 'Reset modal has no input');
  assert.equal(resetRoot.activeElement, resetRoot.getElementById('cancel'), 'Cancel focused by default');
  resetRoot.getElementById('cancel').click();
  await Promise.resolve();
  assert.equal(resetRoot.getElementById('backdrop').hidden, true, 'Cancel closes Reset modal');
  assert.equal(score(), '49', 'cancelled reset keeps state');
  await confirmReset(dom);
  assert.equal(score(), '0');
  assert.equal(count(), '0 / 7');

  // Inputs stay read-only until hand is full; then auto-optimize.
  await confirmReset(dom);
  pick('FR21', 'FR31', 'FR32', 'FR22', 'FR25', 'FR53');
  let doppelSelect = document.querySelector('[data-doppel-card="FR53"]');
  assert.equal(doppelSelect, null, 'action controls hidden before hand is full');
  pick('FR36');
  assert.equal(score(), '…', 'score shows ellipsis while optimizing');
  await waitForOptimization(dom);
  assert.equal(count(), '7 / 7', 'seven cards selected');
  assert.equal(document.querySelector('[data-card-id="FR38"]').getAttribute('aria-disabled'), 'true', 'other cards disabled at 7');
  doppelSelect = document.querySelector('[data-doppel-card="FR53"]');
  assert.equal(doppelSelect.disabled, false, 'inputs enabled at full hand');
  assert.notEqual(doppelSelect.value, '', 'auto-optimizer selected a copy target');
  assert.equal(document.getElementById('toast').hidden, false, 'optimization toast appears');
  assert.equal(document.getElementById('toast').classList.contains('is-visible'), true, 'toast fades in');
  assert.equal(document.getElementById('toast-title').textContent, 'Options optimized.');
  assert.equal(document.getElementById('toast-note').hidden, true, 'exact optimization has no heuristic note');

  // Manual override is respected while hand stays unchanged.
  doppelSelect.value = 'FR21';
  doppelSelect.dispatchEvent(new Event('change', { bubbles: true }));
  assert.equal(score(), '258', 'Doppelgänger copying Knights adds a fourth Army');

  // Island clears Great Flood's penalty, unblanking Knights.
  await confirmReset(dom);
  pick('FR08', 'FR09', 'FR21', 'FR19');
  assert.equal(score(), '57', 'Great Flood blanks Knights before Island action');
  let islandSelect = document.querySelector('[data-island-card="FR09"]');
  assert.equal(islandSelect, null, 'Island action control hidden before full hand');
  pick('FR43', 'FR38', 'FR42');
  await waitForOptimization(dom);
  assert.equal(count(), '7 / 7');
  islandSelect = document.querySelector('[data-island-card="FR09"]');
  assert.equal(islandSelect.disabled, false, 'Island input enabled at full hand');
  assert.equal(islandSelect.value, 'FR08', 'auto picks Great Flood as Island target');
  assert.equal(score(), '83', 'Island auto-clearing Great Flood unblanks Knights');
  islandSelect.value = 'FR19';
  islandSelect.dispatchEvent(new Event('change', { bubbles: true }));
  assert.equal(score(), '71', 'manual Island override respected');
  click('FR42');
  assert.equal(document.querySelector('[data-island-card="FR09"]'), null, 'action control hides again below full hand');

  // Book of Changes retargets a card's suit.
  await confirmReset(dom);
  pick('FR49', 'FR11', 'FR10', 'FR19');
  assert.equal(score(), '66', 'base score before Book of Changes');
  let bookCard = document.querySelector('[data-book-card]');
  assert.equal(bookCard, null, 'Book action control hidden before full hand');
  pick('FR43', 'FR46', 'FR44');
  await waitForOptimization(dom);
  assert.equal(count(), '7 / 7');
  bookCard = document.querySelector('[data-book-card]');
  assert.equal(bookCard.disabled, false, 'Book inputs enabled at full hand');
  assert.notEqual(bookCard.value, '', 'Book auto-selected a target');
  const bookPillBefore = document.querySelector('#categories [data-card-id="FR49"]');
  bookCard.focus();
  bookCard.value = 'FR19';
  bookCard.dispatchEvent(new Event('change', { bubbles: true }));
  assert.equal(document.activeElement, document.querySelector('[data-book-card]'), 'Book target keeps focus after rerender');
  assert.equal(
    document.querySelector('#categories [data-card-id="FR49"]'),
    bookPillBefore,
    'manual action change preserves pill DOM'
  );
  const bookSuit = document.querySelector('[data-book-suit]');
  assert.equal(
    [...bookSuit.options].some((option) => option.value === 'flame'),
    false,
    'Book suit options exclude target printed suit'
  );
  assert.notEqual(bookSuit.value, 'flame', 'suit cannot equal target printed suit');
  bookSuit.value = 'flood';
  bookSuit.dispatchEvent(new Event('change', { bubbles: true }));
  assert.equal(score(), '105', 'Book of Changes turning Lightning into a Flood scores 105 with fillers');

  // Shapeshifter counts as a wizard for Candle and Bell Tower.
  await confirmReset(dom);
  pick('FR17', 'FR49', 'FR03', 'FR51');
  assert.equal(score(), '13', 'base score before Shapeshifter copy');
  let copySelect = document.querySelector('[data-copy-card="FR51"]');
  assert.equal(copySelect, null, 'Shapeshifter action control hidden before full hand');
  pick('FR43', 'FR46', 'FR44');
  await waitForOptimization(dom);
  assert.equal(count(), '7 / 7');
  copySelect = document.querySelector('[data-copy-card="FR51"]');
  assert.equal(copySelect.disabled, false, 'Shapeshifter input enabled at full hand');
  // Clear auto Book inputs so manual Shapeshifter choice is isolated.
  const autoBookCard = document.querySelector('[data-book-card]');
  autoBookCard.value = '';
  autoBookCard.dispatchEvent(new Event('change', { bubbles: true }));
  copySelect = document.querySelector('[data-copy-card="FR51"]');
  copySelect.value = 'FR26';
  copySelect.dispatchEvent(new Event('change', { bubbles: true }));
  assert.equal(score(), '142', 'Shapeshifter copying a wizard scores 142 with fillers');

  // Necromancer grants an eighth slot once a qualifying card is present.
  await confirmReset(dom);
  pick('FR28', 'FR21', 'FR31', 'FR32', 'FR22', 'FR25', 'FR36');
  assert.equal(count(), '7 / 8', 'Necromancer raises the limit to 8');
  assert.equal(document.querySelector('[data-card-id="FR39"]').getAttribute('aria-disabled'), 'false', 'qualifying beast can be added');
  click('FR39');
  assert.equal(count(), '8 / 8');

  // Hovering a pill for 500ms opens card details; leaving closes it.
  const detailPill = document.querySelector('[data-card-id="FR01"]');
  assert.equal(detailPill.getAttribute('title'), null, 'right-click title hint removed');
  detailPill.dispatchEvent(new MouseEvent('pointerover', { bubbles: true, relatedTarget: document.body }));
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.equal(document.getElementById('card-detail').hidden, true, 'card detail waits for hover delay');
  await new Promise((resolve) => setTimeout(resolve, 250));
  assert.equal(document.getElementById('card-detail').hidden, false, 'card detail opens after hover');
  assert.match(document.getElementById('card-detail-title').textContent, /Mountain/);
  assert.equal(document.querySelector('#card-detail-title .detail-points').textContent, '9');
  assert.match(document.getElementById('card-detail-body').textContent, /Smoke/);
  detailPill.dispatchEvent(new MouseEvent('pointerout', { bubbles: true, relatedTarget: document.body }));
  assert.equal(document.getElementById('card-detail').hidden, true, 'card detail closes on pointer leave');

  // Pointerdown also closes hover details.
  detailPill.dispatchEvent(new MouseEvent('pointerover', { bubbles: true, relatedTarget: document.body }));
  await new Promise((resolve) => setTimeout(resolve, 550));
  assert.equal(document.getElementById('card-detail').hidden, false, 'card detail reopens after hover');
  document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 0, clientY: 0 }));
  assert.equal(document.getElementById('card-detail').hidden, true, 'card detail closes on pointerdown');

  // Add dialog loads a hand from bottom card numbers separated by symbols.
  await confirmReset(dom);
  const dialogRoot = await openCodesDialog(dom);
  assert.equal(dialogRoot.getElementById('title').textContent, 'Add Cards');
  assert.equal(dialogRoot.getElementById('description').textContent, 'Input card numbers, split by spaces or symbols:');
  assert.equal(dialogRoot.getElementById('input').type, 'text');
  assert.equal(dialogRoot.getElementById('input').inputMode, 'numeric');
  assert.equal(document.getElementById('codes').getAttribute('aria-label'), 'Add');
  dialogRoot.getElementById('input').value = '1, 13 / 16';
  dialogRoot.getElementById('form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  await Promise.resolve();
  assert.equal(score(), '126', 'Codes loads Mountain + Smoke + Wildfire');
  assert.equal(count(), '3 / 7', 'Codes selects three base cards');
  assert.deepEqual(
    [...document.querySelectorAll('#categories .pill.is-selected')].map((pill) => pill.dataset.cardId).sort(),
    ['FR01', 'FR13', 'FR16']
  );

  const selectedMountain = document.querySelector('#categories [data-card-id="FR01"]');
  assert.notEqual(selectedMountain.querySelector('.pill-points').textContent, '9', 'selected chip shows live points');
  selectedMountain.dispatchEvent(new MouseEvent('pointerover', { bubbles: true, relatedTarget: document.body }));
  await new Promise((resolve) => setTimeout(resolve, 550));
  assert.equal(document.querySelector('#card-detail-title .detail-points').textContent, '9', 'tooltip shows base strength');
  selectedMountain.dispatchEvent(new MouseEvent('pointerout', { bubbles: true, relatedTarget: document.body }));

  await submitCodes(dom, '1 2 2 4');
  assert.equal(count(), '5 / 7', 'Codes adds to the current hand');
  assert.deepEqual(
    [...document.querySelectorAll('#categories .pill.is-selected')].map((pill) => pill.dataset.cardId).sort(),
    ['FR01', 'FR02', 'FR04', 'FR13', 'FR16'],
    'Codes keeps existing cards, ignores duplicates, and adds new ones'
  );

  await confirmReset(dom);
  await submitCodes(dom, '1 2 3 4 5 6 7 8 9');
  assert.equal(count(), '7 / 7', 'Codes stops at the hand limit');
  assert.deepEqual(
    [...document.querySelectorAll('#categories .pill.is-selected')].map((pill) => pill.dataset.cardId).sort(),
    ['FR01', 'FR02', 'FR03', 'FR04', 'FR05', 'FR06', 'FR07'],
    'Codes picks only the first seven cards'
  );

  await cancelCodes(dom);
  assert.equal(count(), '7 / 7', 'cancelling prompt keeps current state');
  await submitCodes(dom, 'nothing valid');
  assert.equal(count(), '7 / 7', 'invalid codes keep current state');

  // Island target list is limited to currently effective Flood/Flame/Phoenix cards.
  await confirmReset(dom);
  pick('FR09', 'FR49', 'FR01', 'FR19', 'FR43', 'FR46', 'FR44');
  const islandOptionsSelect = document.querySelector('[data-island-card="FR09"]');
  const islandValues = [...islandOptionsSelect.options].map((option) => option.value);
  assert.equal(islandValues.includes('FR19'), true, 'Lightning is valid Island target');
  assert.equal(islandValues.includes('FR49'), false, 'Book is not offered as Island target');
  assert.equal(islandValues.includes('FR01'), false, 'unmodified Mountain is not offered as Island target');
  await waitForOptimization(dom);

  console.log('All UI assertions passed.');
  dom.window.close();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});

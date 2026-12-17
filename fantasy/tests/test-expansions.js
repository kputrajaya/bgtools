const assert = require('node:assert/strict');
const { loadAppFromFile, waitForOptimization, submitCodes, confirmReset } = require('./helpers');

(async () => {
  const dom = await loadAppFromFile();
  const { document, Event } = dom.window;
  const score = () => document.getElementById('score').textContent;
  const count = () => document.getElementById('count').textContent;
  const setExpansion = (value) => {
    const select = document.getElementById('expansions');
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const clickMain = (id) => document.querySelector(`#categories [data-card-id="${id}"]`).click();
  const clickCursed = (id) => document.querySelector(`#cursed-categories [data-card-id="${id}"]`).click();
  const clickDiscard = (id) => document.querySelector(`#discard-categories [data-card-id="${id}"]`).click();
  const resetKeepingMode = async () => {
    await confirmReset(dom);
  };

  assert.equal(document.querySelectorAll('#categories .pill').length, 55, 'core set has 55 cards');
  assert.equal(document.getElementById('cursed-panel').hidden, true, 'cursed items hidden by default');
  assert.equal(document.getElementById('discard-panel').hidden, true, 'discard hidden by default');
  assert.equal(
    document.getElementById('discard-panel').nextElementSibling,
    document.getElementById('cursed-panel'),
    'discard panel sits above cursed items'
  );

  setExpansion('both');
  assert.equal(document.querySelectorAll('#categories .pill').length, 70, 'both expansions show 70 regular cards');
  assert.equal(document.querySelectorAll('#cursed-categories .pill').length, 24, '24 cursed items shown separately');
  assert.ok(document.querySelector('#categories [data-card-id="CH16"]'), 'replacement Bell Tower appears');
  assert.equal(document.querySelector('#categories [data-card-id="FR03"]'), null, 'old Bell Tower is replaced');
  assert.ok(document.querySelector('#cursed-categories [data-card-id="CH24"]'), 'cursed item appears in its own panel');
  assert.equal(document.querySelector('#categories [data-card-id="CH24"]'), null, 'cursed item not in main cards');
  assert.equal(document.getElementById('cursed-panel').hidden, false, 'cursed panel appears with items expansion');
  assert.equal(document.getElementById('discard-panel').hidden, true, 'discard stays hidden until a reader is selected');
  assert.equal(count(), '0 / 8', 'suits expansion adds an eighth hand slot');

  // Genie needs the player count.
  assert.equal(document.getElementById('player-setting').hidden, false, 'player setting always visible');
  clickMain('CH06');
  assert.equal(score(), '-40', 'Genie scores -40 with default two players');
  assert.equal(document.getElementById('player-setting').hidden, false, 'Genie keeps player setting visible');
  document.getElementById('settings').click();
  const players = document.querySelector('[data-player-count]');
  assert.ok(players, 'Settings has player-count select');
  assert.equal(players.disabled, false, 'player-count select usable before full hand');
  assert.deepEqual([...players.options].map((option) => option.textContent), ['2', '3', '4', '5', '6']);
  players.focus();
  players.value = '4';
  players.dispatchEvent(new Event('change', { bubbles: true }));
  assert.equal(
    document.activeElement,
    document.querySelector('[data-player-count]'),
    'player-count select keeps focus after rerender'
  );
  assert.equal(score(), '-20', 'Genie scores -20 with four players');
  document.getElementById('settings-close').click();
  ['FR01', 'FR02', 'FR04', 'FR05', 'FR07', 'FR10', 'FR11', 'FR12'].forEach(clickMain);
  assert.equal(count(), '9 / 9', 'Genie hand is full');
  assert.equal(document.getElementById('toast').hidden, false, 'player count toast appears after completion');
  assert.equal(document.getElementById('toast-title').textContent, 'Options optimized');
  assert.equal(document.getElementById('toast-note').textContent, 'Ensure player count is correctly set.');

  // Angel protects a card from blanking.
  await resetKeepingMode();
  assert.equal(document.getElementById('player-setting').hidden, false, 'player setting stays visible after reset');
  clickMain('CH08');
  clickMain('FR16');
  clickMain('FR21');
  assert.equal(score(), '56', 'Wildfire blanks Knights before Angel action');
  let angel = document.querySelector('[data-angel-card="CH08"]');
  assert.equal(angel, null, 'Angel action control hidden before full hand');
  ['FR43', 'FR46', 'FR44', 'FR42', 'FR19'].forEach(clickMain);
  await waitForOptimization(dom);
  assert.equal(count(), '8 / 8');
  angel = document.querySelector('[data-angel-card="CH08"]');
  assert.equal(angel.disabled, false, 'Angel input enabled at full hand');
  assert.equal(angel.value, 'FR21', 'auto picks Knights to protect');
  assert.equal(score(), '94', 'Angel protecting Knights restores its points');
  angel.value = '';
  angel.dispatchEvent(new Event('change', { bubbles: true }));
  assert.equal(score(), '82', 'clearing Angel override removes protection');

  // Dark Queen reads the discard area.
  await resetKeepingMode();
  assert.equal(document.getElementById('discard-panel').hidden, true, 'discard stays hidden without a reader');
  clickMain('CH11');
  assert.equal(document.getElementById('discard-panel').hidden, false, 'discard appears with Dark Queen selected');
  assert.equal(score(), '10', 'Dark Queen starts at base strength');
  clickDiscard('FR01');
  clickDiscard('CH17');
  clickDiscard('FR16');
  clickDiscard('FR11');
  assert.equal(score(), '30', 'Dark Queen adds five per discarded land/flood/flame/weather');
  clickMain('FR01');
  assert.equal(
    document.querySelectorAll('#discard-categories .pill.is-discarded').length,
    3,
    'moving a discarded card to hand removes it from discard'
  );
  assert.equal(score(), '34', 'Dark Queen + Mountain after handoff');

  // Full hand with a discard reader and empty discard prompts the player.
  await resetKeepingMode();
  clickMain('CH11');
  ['CH22', 'FR01', 'FR02', 'FR04', 'FR05', 'FR07', 'FR43'].forEach(clickMain);
  assert.equal(count(), '8 / 8');
  await waitForOptimization(dom);
  assert.equal(document.getElementById('toast').hidden, false, 'discard warning toast appears');
  assert.equal(document.getElementById('toast-title').textContent, 'Options optimized');
  assert.equal(document.getElementById('toast-note').hidden, false, 'discard warning note appears');
  assert.match(document.getElementById('toast-note').textContent, /Discard area is still empty\./);

  // Ghoul reads wizard/leader/army/beast/undead discards.
  await resetKeepingMode();
  clickMain('CH12');
  clickDiscard('FR21');
  clickDiscard('FR31');
  assert.equal(score(), '16', 'Ghoul adds four per relevant discarded card');

  // Specter reads wizard/artifact/outsider discards.
  await resetKeepingMode();
  clickMain('CH13');
  clickDiscard('FR26');
  clickDiscard('FR46');
  clickDiscard('CH06');
  assert.equal(score(), '30', 'Specter adds six per relevant discarded card');

  // Death Knight reads weapon/army discards.
  await resetKeepingMode();
  clickMain('CH15');
  clickDiscard('FR21');
  clickDiscard('FR44');
  assert.equal(score(), '28', 'Death Knight adds seven per relevant discarded card');

  // Spyglass reads player count.
  await resetKeepingMode();
  assert.equal(document.getElementById('player-setting').hidden, false, 'player setting stays visible before Spyglass');
  clickCursed('CH24');
  assert.equal(document.getElementById('player-setting').hidden, false, 'Spyglass keeps player setting visible');
  let spyPlayers = document.querySelector('[data-player-count]');
  assert.ok(spyPlayers, 'Spyglass exposes player-count select');
  spyPlayers.value = '4';
  spyPlayers.dispatchEvent(new Event('change', { bubbles: true }));
  assert.equal(score(), '-1', 'Spyglass scores -1 with four players');
  spyPlayers = document.querySelector('[data-player-count]');
  spyPlayers.value = '2';
  spyPlayers.dispatchEvent(new Event('change', { bubbles: true }));
  assert.equal(score(), '-10', 'Spyglass scores -10 with two players');

  // Codes auto-enables the expansions needed by the entered numbers.
  setExpansion('core');
  await resetKeepingMode();
  await submitCodes(dom, '64, 91');
  assert.equal(document.getElementById('expansions').value, 'both', 'Codes switches to needed expansion modes');
  assert.ok(document.querySelector('#categories [data-card-id="CH06"].is-selected'), 'Genie selected after mode switch');
  assert.ok(document.querySelector('#cursed-categories [data-card-id="CH24"].is-selected'), 'Spyglass selected after mode switch');
  assert.equal(document.querySelectorAll('[data-player-count]').length, 1, 'single player-count setting shared');

  // Input mixing Suits and Cursed Items switches to All.
  await resetKeepingMode();
  await submitCodes(dom, '23,55,42,52,49,58,8,95');
  assert.equal(document.getElementById('expansions').value, 'both', 'mixed input switches to All');
  assert.ok(document.querySelector('#cursed-categories [data-card-id="CH47"].is-selected'), 'Wishing Ring selected');
  assert.equal(count(), '7 / 8', 'seven regular cards selected alongside item');

  // Type mode upgrade migrates same physical card to the active replacement version.
  setExpansion('core');
  await resetKeepingMode();
  clickMain('FR06');
  await submitCodes(dom, '58');
  assert.equal(document.getElementById('expansions').value, 'suits', 'Type upgrades to Suits');
  assert.deepEqual(
    [...document.querySelectorAll('#categories .pill.is-selected')].map((pill) => pill.dataset.cardId).sort(),
    ['CH02', 'CH17'],
    'selected Fountain of Life migrates to active Suits version'
  );

  // Type adding a discarded card moves it out of discard like a chip click.
  setExpansion('both');
  await resetKeepingMode();
  clickMain('CH11');
  clickDiscard('FR01');
  await submitCodes(dom, '1');
  assert.ok(document.querySelector('#categories [data-card-id="FR01"].is-selected'), 'discarded card added to hand');
  assert.equal(document.querySelectorAll('#discard-categories .pill.is-discarded').length, 0, 'discarded copy removed');
  assert.equal(document.getElementById('discard-count').textContent, '0', 'discard count cleared');

  // Removing Portal trims the last-added regular card to restore the hand limit.
  await resetKeepingMode();
  ['FR01', 'FR02', 'FR04', 'FR05', 'FR07', 'FR09', 'FR10', 'FR11'].forEach(clickMain);
  clickCursed('CH46');
  clickMain('FR12');
  assert.equal(count(), '9 / 9', 'Portal allows ninth hand card');
  clickCursed('CH46');
  assert.equal(count(), '8 / 8', 'hand trims back to Suits limit after Portal removal');
  assert.equal(
    document.querySelector('#categories [data-card-id="FR12"]').classList.contains('is-selected'),
    false,
    'last-added regular card removed'
  );

  // Physical 1-95 order: 31 Jester, 42 Phoenix, 57 Building Bell Tower, 91 Spyglass.
  setExpansion('core');
  await resetKeepingMode();
  await submitCodes(dom, '31 42');
  assert.deepEqual(
    [...document.querySelectorAll('#categories .pill.is-selected')].map((pill) => pill.dataset.cardId).sort(),
    ['FR54', 'FR55'],
    'physical 31 and 42 map to Jester and Phoenix'
  );

  // Codes caps hand at 8 in Suits mode and 9 when an extra-card source is included.
  setExpansion('suits');
  await resetKeepingMode();
  await submitCodes(dom, '1 2 4 5 7 8 9 10 11');
  assert.equal(count(), '8 / 8', 'Codes stops at Suits hand limit');
  assert.equal(document.querySelector('#categories [data-card-id="FR11"].is-selected'), null, 'ninth card ignored');

  await resetKeepingMode();
  await submitCodes(dom, '64 1 2 4 5 7 8 9 10 11');
  assert.equal(count(), '9 / 9', 'Codes allows ninth card with extra-card source');
  assert.equal(document.querySelector('#categories [data-card-id="FR11"].is-selected'), null, 'tenth card ignored');

  await resetKeepingMode();
  await submitCodes(dom, '1 2 4 5 7 8 9 10 64 11');
  assert.equal(count(), '9 / 9', 'late extra-card source is still selectable');
  assert.ok(document.querySelector('#categories [data-card-id="CH06"].is-selected'), 'late Genie treated as enabled chip');
  assert.equal(document.querySelector('#categories [data-card-id="FR11"].is-selected'), null, 'card after raised cap ignored');

  // Extra hand cards are ignored after cap, but later cursed items still load.
  setExpansion('both');
  await resetKeepingMode();
  await submitCodes(dom, '1 2 4 5 7 8 9 10 11 12 73 88 91');
  assert.equal(count(), '8 / 8', 'only first eight regular hand cards selected');
  assert.equal(document.querySelector('#categories [data-card-id="FR11"].is-selected'), null, 'ninth regular ignored');
  assert.equal(document.querySelector('#categories [data-card-id="FR12"].is-selected'), null, 'tenth regular ignored');
  assert.deepEqual(
    [...document.querySelectorAll('#cursed-categories .pill.is-selected')].map((pill) => pill.dataset.cardId).sort(),
    ['CH24', 'CH25', 'CH26'],
    'cursed items after capped hand cards still load'
  );

  // Replaced/disabled versions are ignored in Extra Suits mode.
  setExpansion('suits');
  await resetKeepingMode();
  await submitCodes(dom, '3, 6, 57');
  assert.deepEqual(
    [...document.querySelectorAll('#categories .pill.is-selected')].map((pill) => pill.dataset.cardId).sort(),
    ['CH16', 'CH17'],
    'Land Bell Tower ignored; Building Bell Tower and Fountain replacement selected'
  );

  // Items mode stays Items for item codes; suit codes upgrade to All.
  setExpansion('items');
  await resetKeepingMode();
  await submitCodes(dom, '91');
  assert.equal(document.getElementById('expansions').value, 'items', 'item-only input keeps Items mode');
  assert.deepEqual(
    [...document.querySelectorAll('#cursed-categories .pill.is-selected')].map((pill) => pill.dataset.cardId),
    ['CH24'],
    'available item code selected in items mode'
  );

  // Extra-card sources stack, but hand is hard-capped at 9 with Extra Suits.
  setExpansion('both');
  await resetKeepingMode();
  await resetKeepingMode();
  ['CH20', 'CH06', 'CH09'].forEach(clickMain);
  assert.equal(count(), '3 / 9', 'extra-card sources stack up to hard cap 9');
  const normalIds = [...document.querySelectorAll('#categories .pill')]
    .map((button) => button.dataset.cardId)
    .filter((id) => !['CH20', 'CH06', 'CH09'].includes(id));
  for (const id of normalIds.slice(0, 6)) {
    clickMain(id);
  }
  assert.equal(count(), '9 / 9', 'nine-card hand allowed');
  assert.equal(
    document.querySelector(`#categories [data-card-id="${normalIds[6]}"]`).getAttribute('aria-disabled'),
    'true',
    'tenth card disabled by hard cap'
  );
  clickCursed('CH46');
  assert.equal(count(), '9 / 9', 'Portal cannot raise hard cap above 9');

  // Without Extra Suits, final hand capped at 8 even with Necromancer + Portal.
  setExpansion('items');
  await resetKeepingMode();
  clickMain('FR28');
  clickCursed('CH46');
  assert.equal(count(), '1 / 8', 'items-only final hand capped at 8');

  // Discard area is hard-capped at 30.
  setExpansion('suits');
  await resetKeepingMode();
  clickMain('CH11');
  const discardIds = [...document.querySelectorAll('#discard-categories .pill')]
    .map((b) => b.dataset.cardId)
    .filter((id) => id !== 'CH11');
  for (const id of discardIds.slice(0, 30)) {
    clickDiscard(id);
  }
  assert.equal(document.getElementById('discard-count').textContent, '30');
  assert.equal(
    document.querySelector(`#discard-categories [data-card-id="${discardIds[30]}"]`).getAttribute('aria-disabled'),
    'true',
    '31st discard disabled'
  );
  clickDiscard(discardIds[0]);
  assert.equal(
    document.querySelector(`#discard-categories [data-card-id="${discardIds[30]}"]`).getAttribute('aria-disabled'),
    'false',
    'discard slot re-enabled after removing one'
  );

  // >5,000-combo fallback: chunked beam search completes.
  setExpansion('both');
  await resetKeepingMode();
  ['CH22', 'CH23', 'FR53', 'FR49', 'FR09', 'CH08', 'CH06', 'CH11', 'FR01'].forEach(clickMain);
  assert.equal(count(), '9 / 9');
  assert.equal(document.body.classList.contains('is-optimizing'), true, 'beam fallback runs async');
  await waitForOptimization(dom, 30000);
  assert.equal(document.body.classList.contains('is-optimizing'), false, 'beam fallback completes');
  assert.ok(Number.isFinite(Number(score())), 'large search produces finite score');
  assert.equal(document.querySelectorAll('#categories select:disabled').length, 0, 'inputs unlocked after beam fallback');
  assert.equal(document.getElementById('toast').hidden, false, 'beam optimization toast appears');
  assert.equal(document.getElementById('toast-title').textContent, 'Options optimized');
  assert.equal(document.getElementById('toast-note').hidden, false, 'beam optimization shows notes');
  assert.equal(
    document.getElementById('toast-note').textContent,
    'Too many combos — true max not guaranteed.\nDiscard area is still empty.\nEnsure player count is correctly set.',
    'toast notes follow beam, discard, player count order'
  );
  clickMain('CH06');
  assert.equal(document.getElementById('toast').hidden, true, 'state change hides stale toast');
  assert.equal(document.getElementById('toast').classList.contains('is-visible'), false, 'stale toast fade class removed');

  await resetKeepingMode();
  setExpansion('core');
  assert.equal(document.getElementById('cursed-panel').hidden, true, 'cursed panel hides again');
  assert.equal(document.getElementById('discard-panel').hidden, true, 'discard hides again');
  assert.equal(document.querySelectorAll('#categories .pill').length, 55, 'core set restored');
  assert.equal(count(), '0 / 7', 'hand limit returns to seven');
  assert.equal(score(), '0');

  // Changing mode preserves valid cards, migrates replacements, trims invalid ones.
  await resetKeepingMode();
  clickMain('FR01');
  clickMain('FR06');
  clickMain('FR03');
  setExpansion('suits');
  assert.equal(count(), '2 / 8', 'mode change trims Land Bell Tower and keeps valid cards');
  assert.deepEqual(
    [...document.querySelectorAll('#categories .pill.is-selected')].map((pill) => pill.dataset.cardId).sort(),
    ['CH17', 'FR01'],
    'Fountain migrates to active Suits version'
  );
  clickMain('CH02');
  clickMain('CH16');
  setExpansion('core');
  assert.deepEqual(
    [...document.querySelectorAll('#categories .pill.is-selected')].map((pill) => pill.dataset.cardId).sort(),
    ['FR01', 'FR06'],
    'returning to Base migrates Fountain back and trims Suit-only cards'
  );
  setExpansion('items');
  await resetKeepingMode();
  clickMain('FR01');
  clickCursed('CH30');
  setExpansion('suits');
  assert.equal(document.querySelectorAll('#cursed-categories .pill.is-selected').length, 0, 'items trimmed without Items mode');
  assert.deepEqual(
    [...document.querySelectorAll('#categories .pill.is-selected')].map((pill) => pill.dataset.cardId),
    ['FR01'],
    'valid regular card survives item mode change'
  );
  setExpansion('suits');
  await resetKeepingMode();
  clickMain('CH11');
  clickDiscard('FR01');
  setExpansion('items');
  assert.equal(document.querySelectorAll('#categories .pill.is-selected').length, 0, 'Suit-only reader trimmed');
  assert.equal(document.querySelectorAll('#discard-categories .pill.is-discarded').length, 0, 'discard cleared without Suits');
  assert.equal(document.getElementById('discard-panel').hidden, true, 'discard panel hidden without Suits');

  // Reset clears selected cards/items/discard while preserving mode and player count.
  setExpansion('both');
  await resetKeepingMode();
  setExpansion('both');
  clickMain('CH06');
  const resetPlayers = document.querySelector('[data-player-count]');
  resetPlayers.value = '4';
  resetPlayers.dispatchEvent(new Event('change', { bubbles: true }));
  clickMain('CH11');
  clickDiscard('FR01');
  clickCursed('CH24');
  await confirmReset(dom);
  assert.equal(document.getElementById('expansions').value, 'both', 'Reset preserves mode');
  assert.equal(dom.window.playerCount, 4, 'Reset preserves player count');
  assert.equal(document.querySelectorAll('#categories .pill').length, 70, 'Reset keeps Both catalog');
  assert.equal(document.getElementById('cursed-panel').hidden, false, 'Reset keeps items panel in Both');
  assert.equal(document.getElementById('discard-panel').hidden, true, 'Reset hides discard panel without reader');
  assert.equal(document.querySelectorAll('#categories .pill.is-selected').length, 0, 'Reset clears hand');
  assert.equal(document.querySelectorAll('#cursed-categories .pill.is-selected').length, 0, 'Reset clears items');
  assert.equal(document.querySelectorAll('#discard-categories .pill.is-discarded').length, 0, 'Reset clears discard');
  assert.equal(document.getElementById('cursed-count').textContent, '0', 'Reset resets item count');
  assert.equal(count(), '0 / 8', 'Reset clears hand count in current mode');
  assert.equal(score(), '0', 'Reset clears score');

  console.log('Expansion assertions passed.');
  dom.window.close();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});

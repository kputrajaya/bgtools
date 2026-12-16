const assert = require('node:assert/strict');
const { loadAppFromFile, waitForOptimization } = require('./helpers');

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
  assert.equal(document.getElementById('player-count'), null, 'header player selector removed');
  assert.equal(document.querySelector('[data-player-count]'), null, 'player count chip hidden until needed');
  clickMain('CH06');
  assert.equal(score(), '-40', 'Genie scores -40 with default two players');
  const players = document.querySelector('[data-player-count]');
  assert.ok(players, 'Genie shows an inline player-count chip');
  assert.equal(players.disabled, false, 'player-count chip usable before full hand');
  assert.deepEqual([...players.options].map((option) => option.textContent), ['2', '3', '4', '5', '6']);
  players.value = '4';
  players.dispatchEvent(new Event('change', { bubbles: true }));
  assert.equal(score(), '-20', 'Genie scores -20 with four players');

  // Angel protects a card from blanking.
  document.getElementById('reset').click();
  assert.equal(document.querySelector('[data-player-count]'), null, 'player count chip hides with Genie');
  clickMain('CH08');
  clickMain('FR16');
  clickMain('FR21');
  assert.equal(score(), '56', 'Wildfire blanks Knights before Angel action');
  let angel = document.querySelector('[data-angel-card="CH08"]');
  assert.ok(angel, 'Angel has a protect selector');
  assert.equal(angel.disabled, true, 'Angel input locked before full hand');
  ['FR43', 'FR46', 'FR44', 'FR42', 'FR19'].forEach(clickMain);
  assert.equal(count(), '8 / 8');
  angel = document.querySelector('[data-angel-card="CH08"]');
  assert.equal(angel.disabled, false, 'Angel input enabled at full hand');
  assert.equal(angel.value, 'FR21', 'auto picks Knights to protect');
  assert.equal(score(), '94', 'Angel protecting Knights restores its points');
  angel.value = '';
  angel.dispatchEvent(new Event('change', { bubbles: true }));
  assert.equal(score(), '82', 'clearing Angel override removes protection');

  // Dark Queen reads the discard area.
  document.getElementById('reset').click();
  assert.equal(document.getElementById('discard-panel').hidden, true, 'discard stays hidden without a reader');
  clickMain('CH11');
  assert.equal(document.getElementById('discard-panel').hidden, false, 'discard appears with Dark Queen selected');
  assert.equal(document.querySelectorAll('.inline-hint').length, 0, 'no Read discards chip is rendered');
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
  document.getElementById('reset').click();
  clickMain('CH11');
  ['CH22', 'FR01', 'FR02', 'FR04', 'FR05', 'FR07', 'FR43'].forEach(clickMain);
  assert.equal(count(), '8 / 8');
  await waitForOptimization(dom);
  assert.equal(document.getElementById('toast').hidden, false, 'discard warning toast appears');
  assert.equal(document.getElementById('toast-title').textContent, 'Options optimized');
  assert.equal(document.getElementById('toast-note').hidden, false, 'discard warning note appears');
  assert.match(document.getElementById('toast-note').textContent, /Discard area is still empty\./);

  // Ghoul reads wizard/leader/army/beast/undead discards.
  document.getElementById('reset').click();
  clickMain('CH12');
  clickDiscard('FR21');
  clickDiscard('FR31');
  assert.equal(score(), '16', 'Ghoul adds four per relevant discarded card');

  // Specter reads wizard/artifact/outsider discards.
  document.getElementById('reset').click();
  clickMain('CH13');
  clickDiscard('FR26');
  clickDiscard('FR46');
  clickDiscard('CH06');
  assert.equal(score(), '30', 'Specter adds six per relevant discarded card');

  // Death Knight reads weapon/army discards.
  document.getElementById('reset').click();
  clickMain('CH15');
  clickDiscard('FR21');
  clickDiscard('FR44');
  assert.equal(score(), '28', 'Death Knight adds seven per relevant discarded card');

  // Spyglass reads player count.
  document.getElementById('reset').click();
  assert.equal(document.querySelector('[data-player-count]'), null, 'player count chip hidden before Spyglass');
  clickCursed('CH24');
  let spyPlayers = document.querySelector('[data-player-count]');
  assert.ok(spyPlayers, 'Spyglass shows an inline player-count chip');
  spyPlayers.value = '4';
  spyPlayers.dispatchEvent(new Event('change', { bubbles: true }));
  assert.equal(score(), '-1', 'Spyglass scores -1 with four players');
  spyPlayers = document.querySelector('[data-player-count]');
  spyPlayers.value = '2';
  spyPlayers.dispatchEvent(new Event('change', { bubbles: true }));
  assert.equal(score(), '-10', 'Spyglass scores -10 with two players');

  // Codes respect the current mode and ignore unselectable cards entirely.
  setExpansion('core');
  document.getElementById('reset').click();
  dom.window.prompt = () => '64, 91';
  document.getElementById('codes').click();
  assert.equal(document.getElementById('expansions').value, 'core', 'Codes does not switch expansion mode');
  assert.equal(document.querySelectorAll('#categories .pill.is-selected').length, 0, 'unselectable suit code ignored');
  assert.equal(document.querySelectorAll('#cursed-categories .pill.is-selected').length, 0, 'unselectable item code ignored');

  dom.window.prompt = () => '6, 64, 91';
  document.getElementById('codes').click();
  assert.deepEqual(
    [...document.querySelectorAll('#categories .pill.is-selected')].map((pill) => pill.dataset.cardId),
    ['FR06'],
    'only selectable base code is loaded in core mode'
  );

  // Physical 1-95 order: 31 Jester, 42 Phoenix, 57 Building Bell Tower, 91 Spyglass.
  document.getElementById('reset').click();
  dom.window.prompt = () => '31 42';
  document.getElementById('codes').click();
  assert.deepEqual(
    [...document.querySelectorAll('#categories .pill.is-selected')].map((pill) => pill.dataset.cardId).sort(),
    ['FR54', 'FR55'],
    'physical 31 and 42 map to Jester and Phoenix'
  );

  setExpansion('both');
  document.getElementById('reset').click();
  dom.window.prompt = () => '64, 91';
  document.getElementById('codes').click();
  assert.ok(document.querySelector('#categories [data-card-id="CH06"].is-selected'), 'Codes selects available hand card');
  assert.ok(document.querySelector('#cursed-categories [data-card-id="CH24"].is-selected'), 'Codes selects available item');
  assert.equal(document.querySelectorAll('[data-player-count]').length, 2, 'both player-count cards get chips');

  // Codes caps hand at 8 in Suits mode and 9 when an extra-card source is included.
  setExpansion('suits');
  document.getElementById('reset').click();
  dom.window.prompt = () => '1 2 4 5 7 8 9 10 11';
  document.getElementById('codes').click();
  assert.equal(count(), '8 / 8', 'Codes stops at Suits hand limit');
  assert.equal(document.querySelector('#categories [data-card-id="FR11"].is-selected'), null, 'ninth card ignored');

  document.getElementById('reset').click();
  dom.window.prompt = () => '64 1 2 4 5 7 8 9 10 11';
  document.getElementById('codes').click();
  assert.equal(count(), '9 / 9', 'Codes allows ninth card with extra-card source');
  assert.equal(document.querySelector('#categories [data-card-id="FR11"].is-selected'), null, 'tenth card ignored');

  document.getElementById('reset').click();
  dom.window.prompt = () => '1 2 4 5 7 8 9 10 64 11';
  document.getElementById('codes').click();
  assert.equal(count(), '9 / 9', 'late extra-card source is still selectable');
  assert.ok(document.querySelector('#categories [data-card-id="CH06"].is-selected'), 'late Genie treated as enabled chip');
  assert.equal(document.querySelector('#categories [data-card-id="FR11"].is-selected'), null, 'card after raised cap ignored');

  // Extra hand cards are ignored after cap, but later cursed items still load.
  setExpansion('both');
  document.getElementById('reset').click();
  dom.window.prompt = () => '1 2 4 5 7 8 9 10 11 12 73 88 91';
  document.getElementById('codes').click();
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
  document.getElementById('reset').click();
  dom.window.prompt = () => '3, 6, 57, 91';
  document.getElementById('codes').click();
  assert.deepEqual(
    [...document.querySelectorAll('#categories .pill.is-selected')].map((pill) => pill.dataset.cardId).sort(),
    ['CH16', 'CH17'],
    'Land Bell Tower and item code ignored; Building Bell Tower and Fountain replacement selected'
  );

  setExpansion('items');
  document.getElementById('reset').click();
  dom.window.prompt = () => '64 91';
  document.getElementById('codes').click();
  assert.equal(document.querySelectorAll('#categories .pill.is-selected').length, 0, 'suit-only code ignored in items mode');
  assert.deepEqual(
    [...document.querySelectorAll('#cursed-categories .pill.is-selected')].map((pill) => pill.dataset.cardId),
    ['CH24'],
    'available item code selected in items mode'
  );

  // Extra-card sources stack, but hand is hard-capped at 9 with Extra Suits.
  setExpansion('both');
  document.getElementById('reset').click();
  document.getElementById('reset').click();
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
  document.getElementById('reset').click();
  clickMain('FR28');
  clickCursed('CH46');
  assert.equal(count(), '1 / 8', 'items-only final hand capped at 8');

  // Discard area is hard-capped at 30.
  setExpansion('suits');
  document.getElementById('reset').click();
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
  document.getElementById('reset').click();
  ['CH22', 'CH23', 'FR53', 'FR49', 'FR09', 'CH08', 'FR01', 'FR02'].forEach(clickMain);
  assert.equal(count(), '8 / 8');
  assert.equal(document.body.classList.contains('is-optimizing'), true, 'beam fallback runs async');
  await waitForOptimization(dom, 30000);
  assert.equal(document.body.classList.contains('is-optimizing'), false, 'beam fallback completes');
  assert.ok(Number.isFinite(Number(score())), 'large search produces finite score');
  assert.equal(document.querySelectorAll('#categories select:disabled').length, 0, 'inputs unlocked after beam fallback');
  assert.equal(document.getElementById('toast').hidden, false, 'beam optimization toast appears');
  assert.equal(document.getElementById('toast-title').textContent, 'Options optimized');
  assert.equal(document.getElementById('toast-note').hidden, false, 'beam optimization shows heuristic note');
  assert.equal(document.getElementById('toast-note').textContent, 'Too many combos to find true max.');
  clickMain('FR01');
  assert.equal(document.getElementById('toast').hidden, true, 'state change hides stale toast');
  assert.equal(document.getElementById('toast').classList.contains('is-visible'), false, 'stale toast fade class removed');

  setExpansion('core');
  assert.equal(document.getElementById('cursed-panel').hidden, true, 'cursed panel hides again');
  assert.equal(document.getElementById('discard-panel').hidden, true, 'discard hides again');
  assert.equal(document.querySelectorAll('#categories .pill').length, 55, 'core set restored');
  assert.equal(count(), '0 / 7', 'hand limit returns to seven');
  assert.equal(score(), '0');

  console.log('Expansion assertions passed.');
  dom.window.close();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});

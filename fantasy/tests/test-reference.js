const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const { APP_ROOT, loadAppFromFile, dispatch, waitForOptimization, confirmReset } = require('./helpers');

const ENGINE_FILES = ['deck.js', 'discard.js', 'hand.js'];
const engineDir = path.join(APP_ROOT, 'engine');

function loadOracle() {
  const context = {
    console,
    jQuery: { i18n: { prop: (key) => key } },
    cursedHoardSuits: false,
    playerCount: 4,
  };
  vm.createContext(context);
  for (const file of ENGINE_FILES) {
    vm.runInContext(fs.readFileSync(`${engineDir}/${file}`, 'utf8'), context, { filename: file });
  }
  context.CardInHand = vm.runInContext('CardInHand', context);
  return context;
}

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function randomChoice(items) {
  return items[Math.floor(Math.random() * items.length)];
}

(async () => {
  const dom = await loadAppFromFile();
  const { document } = dom.window;
  document.getElementById('settings-close').click();
  const oracle = loadOracle();
  const expansionSelect = document.getElementById('expansions');
  const modes = ['core', 'items', 'suits', 'both'];

  async function configureActionSelectors() {
    for (let guard = 0; guard < 20; guard += 1) {
      let changed = false;
      for (const selector of ['[data-copy-card]', '[data-doppel-card]', '[data-island-card]', '[data-angel-card]']) {
        const select = document.querySelector(selector);
        if (!select || select.disabled) continue;
        const options = [...select.options].map((option) => option.value);
        select.value = randomChoice(options);
        dispatch(dom, select, 'change');
        changed = true;
        break;
      }
      if (changed) continue;

      const bookCard = document.querySelector('[data-book-card]');
      if (bookCard && !bookCard.disabled) {
        const cardOptions = [...bookCard.options].map((option) => option.value);
        bookCard.value = randomChoice(cardOptions);
        dispatch(dom, bookCard, 'change');
        const bookSuit = document.querySelector('[data-book-suit]');
        const suitOptions = [...bookSuit.options].map((option) => option.value);
        bookSuit.value = randomChoice(suitOptions);
        dispatch(dom, bookSuit, 'change');
        changed = true;
        break;
      }

      if (!changed) break;
    }

    const players = document.querySelector('[data-player-count]');
    if (players) {
      players.value = String(randomChoice([2, 3, 4, 5, 6]));
      dispatch(dom, players, 'change');
      await waitForOptimization(dom);
    }
  }

  function readActionData(selectedIds) {
    const data = {};

    for (const id of selectedIds) {
      const copy = document.querySelector(`[data-copy-card="${id}"]`);
      if (copy && !copy.disabled) {
        if (copy.value) data[id] = [copy.value];
        continue;
      }
      const doppel = document.querySelector(`[data-doppel-card="${id}"]`);
      if (doppel && !doppel.disabled) {
        if (doppel.value) data[id] = [doppel.value];
        continue;
      }
      const island = document.querySelector(`[data-island-card="${id}"]`);
      if (island && !island.disabled) {
        if (island.value) data[id] = [island.value];
        continue;
      }
      const angel = document.querySelector(`[data-angel-card="${id}"]`);
      if (angel && !angel.disabled) {
        if (angel.value) data[id] = [angel.value];
        continue;
      }
    }

    const bookCard = document.querySelector('[data-book-card]');
    if (bookCard && !bookCard.disabled) {
      const bookSuit = document.querySelector('[data-book-suit]');
      if (bookCard.value && bookSuit.value) {
        data.FR49 = [bookCard.value, bookSuit.value];
      }
    }

    return data;
  }

  function scoreWithOracle({ mode, selectedIds, selectedItemIds, discardIds, actionData, playerCount }) {
    oracle.deck.disableCursedHoardSuits();
    oracle.deck.disableCursedHoardItems();
    const withSuits = mode === 'suits' || mode === 'both';
    const withItems = mode === 'items' || mode === 'both';
    if (withSuits) oracle.deck.enableCursedHoardSuits();
    if (withItems) oracle.deck.enableCursedHoardItems();
    oracle.cursedHoardSuits = withSuits;
    oracle.playerCount = playerCount;

    oracle.hand.clear();
    oracle.discard.clear();

    for (const id of selectedIds) {
      oracle.hand.addCard(oracle.deck.getCardById(id));
    }
    for (const id of selectedItemIds) {
      oracle.hand.addCard(oracle.deck.getCardById(id));
    }
    for (const [id, data] of Object.entries(actionData)) {
      const card = oracle.hand.getCardById(id);
      oracle.hand.cardsInHand[id] = new oracle.CardInHand(card.card, data);
    }
    for (const id of discardIds) {
      oracle.discard.addCard(oracle.deck.getCardById(id));
    }

    return {
      score: oracle.hand.score(oracle.discard),
      count: `${oracle.hand.size()} / ${oracle.hand.limit()}`,
    };
  }

  let tested = 0;

  const trials = Number(process.env.TRIALS || 100);
  for (let trial = 0; trial < trials; trial += 1) {
    const mode = randomChoice(modes);
    expansionSelect.value = mode;
    dispatch(dom, expansionSelect, 'change');
    await confirmReset(dom);

    const withItems = mode === 'items' || mode === 'both';
    const withSuits = mode === 'suits' || mode === 'both';
    const baseLimit = withSuits ? 8 : 7;

    if (withItems) {
      const itemIds = shuffle([...document.querySelectorAll('#cursed-categories .pill')].map((b) => b.dataset.cardId));
      const itemTarget = Math.floor(Math.random() * 7);
      let added = 0;
      for (const id of itemIds) {
        if (added >= itemTarget) break;
        const button = document.querySelector(`#cursed-categories [data-card-id="${id}"]`);
        if (button && button.getAttribute('aria-disabled') !== 'true') {
          button.click();
          added += 1;
        }
      }
    }

    const regularIds = shuffle([...document.querySelectorAll('#categories .pill')].map((b) => b.dataset.cardId));
    const handTarget = 1 + Math.floor(Math.random() * baseLimit);
    let selectedCount = 0;
    for (const id of regularIds) {
      if (selectedCount >= handTarget) break;
      const button = document.querySelector(`#categories [data-card-id="${id}"]`);
      if (button && button.getAttribute('aria-disabled') !== 'true') {
        button.click();
        selectedCount += 1;
      }
    }

    if (withSuits) {
      const discardIds = shuffle([...document.querySelectorAll('#discard-categories .pill')].map((b) => b.dataset.cardId));
      const discardTarget = Math.floor(Math.random() * 6);
      let added = 0;
      for (const id of discardIds) {
        if (added >= discardTarget) break;
        const button = document.querySelector(`#discard-categories [data-card-id="${id}"]`);
        if (button && button.getAttribute('aria-disabled') !== 'true') {
          button.click();
          added += 1;
        }
      }
    }

    await waitForOptimization(dom);
    await configureActionSelectors();
    await waitForOptimization(dom);

    const selectedIds = [...document.querySelectorAll('#categories .pill.is-selected')].map((b) => b.dataset.cardId);
    const selectedItemIds = [...document.querySelectorAll('#cursed-categories .pill.is-selected')].map((b) => b.dataset.cardId);
    const discardIds = [...document.querySelectorAll('#discard-categories .pill.is-discarded')].map((b) => b.dataset.cardId);
    const actionData = readActionData(selectedIds);
    const playerCountValue = dom.window.playerCount;

    const expected = scoreWithOracle({
      mode,
      selectedIds,
      selectedItemIds,
      discardIds,
      actionData,
      playerCount: playerCountValue,
    });

    const actualScore = Number(document.getElementById('score').textContent);
    const actualCount = document.getElementById('count').textContent;

    assert.equal(actualScore, expected.score, `score mismatch on trial ${trial} mode=${mode}`);
    assert.equal(actualCount, expected.count, `count mismatch on trial ${trial} mode=${mode}`);
    tested += 1;
  }

  console.log(`Reference differential test passed: ${tested} random scenarios.`);
  dom.window.close();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});

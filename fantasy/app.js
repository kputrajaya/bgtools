/*
 * Minimal UI for the Fantasy Realms scoring engine.
 * Core set by default; Cursed Hoard expansions can be enabled from the header.
 */

var cursedHoardSuits = false;
var playerCount = 2;

(function () {
  'use strict';

  // Vendor engine stays untouched; hide cards at the app layer.
  const DISABLED_CARD_IDS = new Set(['FR55P']);
  const BOOK_OF_CHANGES = 'FR49';
  const BOOK_TARGET_EXCLUDED = new Set([BOOK_OF_CHANGES, 'FR55']);
  const ANGEL = 'CH08';
  const DEFAULT_PLAYER_COUNT = 2;
  const MAX_DISCARD_SIZE = 20;
  const AUTO_OPTIMIZE_LIMIT = 10000;
  const AUTO_PROGRESS_AFTER = 1000;
  const AUTO_CHUNK_SIZE = 100;
  const INPUT_ACTION_IDS = new Set(['FR51', 'FR52', 'CH22', 'CH23', 'FR53', 'FR09', 'FR49', 'CH08']);
  const PLAYER_COUNTS = [2, 3, 4, 5, 6];
  const collator = new Intl.Collator('en', { sensitivity: 'base' });

  const SUIT_LABEL = {
    artifact: 'Artifact',
    army: 'Army',
    beast: 'Beast',
    building: 'Building',
    'cursed-item': 'Cursed Item',
    flame: 'Flame',
    flood: 'Flood',
    land: 'Land',
    leader: 'Leader',
    outsider: 'Outsider',
    undead: 'Undead',
    weather: 'Weather',
    weapon: 'Weapon',
    wild: 'Wild',
    wizard: 'Wizard',
  };

  // Dark pill palette tuned for white text and suit separation.
  const SUIT_DARK = {
    artifact: '#b24a20', // burnt orange
    army: '#3c3438', // charcoal
    beast: '#2f6b3a', // forest green
    building: '#5e2e5c', // dark plum
    'cursed-item': '#6e1635', // dark burgundy
    flame: '#8f2028', // deep cardinal red
    flood: '#274a86', // deep blue
    land: '#6a6224', // dark olive
    leader: '#5b359e', // royal violet
    outsider: '#9d620b', // dark amber / ochre
    undead: '#1e5f59', // dark teal
    weather: '#3f6c97', // steel blue
    weapon: '#4c5c68', // slate gray
    wild: '#6b4f45', // warm taupe / umber
    wizard: '#a23a78', // berry magenta
  };

  let regularCards = [];
  let sortedRegularCards = [];
  let itemCards = [];
  let byId = new Map();
  let regularSuits = [];
  let regularCardsBySuit = new Map();

  const els = {
    cardDetail: document.getElementById('card-detail'),
    cardDetailTitle: document.getElementById('card-detail-title'),
    cardDetailMeta: document.getElementById('card-detail-meta'),
    cardDetailBody: document.getElementById('card-detail-body'),
    categories: document.getElementById('categories'),
    cursedPanel: document.getElementById('cursed-panel'),
    cursedCategories: document.getElementById('cursed-categories'),
    cursedCount: document.getElementById('cursed-count'),
    discardPanel: document.getElementById('discard-panel'),
    discardCategories: document.getElementById('discard-categories'),
    discardCount: document.getElementById('discard-count'),
    expansions: document.getElementById('expansions'),
    score: document.getElementById('score'),
    count: document.getElementById('count'),
    reset: document.getElementById('reset'),
  };

  let lastAutoSignature = null;
  let activeOptimization = null;
  let optimizing = false;
  let bookDraft = { cardId: '', suit: '' };

  const HTML_ESCAPES = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);
  }

  function suitLabel(suit) {
    return SUIT_LABEL[suit] || suit;
  }

  function suitDark(suit) {
    return SUIT_DARK[suit] || '#512c72';
  }

  function compareNames(a, b) {
    return collator.compare(a.name, b.name);
  }

  function compareSuitLabels(a, b) {
    return collator.compare(suitLabel(a), suitLabel(b));
  }

  function compareCardsBySuit(a, b) {
    const suitOrder = compareSuitLabels(a.suit, b.suit);
    return suitOrder || compareNames(a, b);
  }

  function normalizeCardId(id) {
    const value = String(id || '').trim();
    return /^[0-9]+$/.test(value) ? `FR${value.padStart(2, '0')}` : value;
  }

  function selectedCards() {
    return hand.cards();
  }

  function allSelectedCards() {
    return hand.cards().concat(hand.faceDownCursedItems());
  }

  function refreshDeckData() {
    regularCards = Object.values(deck.cards)
      .filter((card) => !DISABLED_CARD_IDS.has(card.id))
      .sort((a, b) => compareNames(a, b));

    sortedRegularCards = [...regularCards].sort(compareCardsBySuit);

    itemCards = Object.values(deck.cursedItems).sort((a, b) => compareNames(a, b));

    byId = new Map(
      regularCards.concat(itemCards).map((card) => [card.id, card])
    );

    regularSuits = [...new Set(regularCards.map((card) => card.suit))].sort((a, b) =>
      compareSuitLabels(a, b)
    );

    regularCardsBySuit = new Map(
      regularSuits.map((suit) => [
        suit,
        regularCards.filter((card) => card.suit === suit).sort((a, b) => compareNames(a, b)),
      ])
    );
  }

  function getBookState(card) {
    if (Array.isArray(card.actionData) && card.actionData.length === 2) {
      return { cardId: card.actionData[0], suit: card.actionData[1] };
    }

    return { ...bookDraft };
  }

  function applyAction(cardId, actionData) {
    const card = hand.getCardById(cardId);
    if (!card) {
      return;
    }
    hand.cardsInHand[cardId] = new CardInHand(card.card, actionData);
  }

  function inputActionOptions(card, handCards) {
    if (['FR51', 'FR52', 'CH22', 'CH23'].includes(card.id)) {
      const relatedSuits = card.card.relatedSuits;
      return [
        undefined,
        ...sortedRegularCards
          .filter((candidate) => relatedSuits.includes(candidate.suit))
          .map((candidate) => [candidate.id]),
      ];
    }

    if (card.id === BOOK_OF_CHANGES) {
      const options = [undefined];
      for (const target of handCards) {
        if (BOOK_TARGET_EXCLUDED.has(target.id)) {
          continue;
        }
        for (const suit of regularSuits) {
          options.push([target.id, suit]);
        }
      }
      return options;
    }

    if (card.id === 'FR53' || card.id === 'FR09' || card.id === ANGEL) {
      return [
        undefined,
        ...handCards
          .filter((candidate) => candidate.id !== card.id)
          .map((candidate) => [candidate.id]),
      ];
    }

    return [undefined];
  }

  function clearInputActions() {
    for (const card of hand.cards()) {
      if (INPUT_ACTION_IDS.has(card.id) && Array.isArray(card.actionData)) {
        applyAction(card.id, undefined);
      }
    }
    resetBookDraft();
  }

  function autoStateSignature() {
    const handIds = hand.cards().map((card) => card.id).join(',');
    const itemIds = hand.faceDownCursedItems().map((card) => card.id).join(',');
    const discardIds = discard.cards().map((card) => card.id).join(',');
    return `${els.expansions.value}|${window.playerCount}|${handIds}|${itemIds}|${discardIds}`;
  }

  function setScoreDisplay(score) {
    els.score.textContent = String(score);
    els.score.classList.toggle('is-negative', score < 0);
  }

  function cancelOptimization() {
    if (activeOptimization) {
      clearTimeout(activeOptimization.timer);
      activeOptimization = null;
    }
    optimizing = false;
  }

  function prepareOptimization() {
    resetBookDraft();
    const handCards = hand.cards();
    const entries = handCards
      .filter((card) => INPUT_ACTION_IDS.has(card.id))
      .map((card) => ({ id: card.id, options: inputActionOptions(card, handCards) }));

    for (const entry of entries) {
      applyAction(entry.id, undefined);
    }

    const totalCombos = entries.reduce((total, entry) => total * entry.options.length, 1);
    return { entries: entries.length ? entries : [], totalCombos: entries.length ? totalCombos : 0 };
  }

  function evaluateCombo(entries, combo) {
    for (let i = 0; i < entries.length; i += 1) {
      applyAction(entries[i].id, combo[i]);
    }
    return hand.score(discard);
  }

  function applyBestCombo(entries, combo) {
    for (let i = 0; i < entries.length; i += 1) {
      applyAction(entries[i].id, combo[i]);
    }
  }

  function runSyncExhaustiveOptimization({ entries, totalCombos }) {
    let bestCombo = null;
    let bestScore = -Infinity;
    const combo = new Array(entries.length);

    const search = (index) => {
      if (index === entries.length) {
        const score = evaluateCombo(entries, combo);
        if (score > bestScore) {
          bestScore = score;
          bestCombo = combo.slice();
        }
        return;
      }
      for (const option of entries[index].options) {
        combo[index] = option;
        search(index + 1);
      }
    };

    search(0);
    applyBestCombo(entries, bestCombo);
  }

  function startAsyncOptimization({ entries, totalCombos }, signature) {
    const counters = new Array(entries.length).fill(0);
    const combo = entries.map((entry) => entry.options[0]);
    let evaluated = 0;
    let bestScore = -Infinity;
    let bestCombo = combo.slice();
    let bestChanged = false;

    const advance = () => {
      for (let i = entries.length - 1; i >= 0; i -= 1) {
        counters[i] += 1;
        if (counters[i] < entries[i].options.length) {
          for (let j = i; j < entries.length; j += 1) {
            combo[j] = entries[j].options[counters[j]];
          }
          return true;
        }
        counters[i] = 0;
        combo[i] = entries[i].options[0];
      }
      return false;
    };

    const finish = () => {
      activeOptimization = null;
      optimizing = false;
      applyBestCombo(entries, bestCombo);
      render();
    };

    const processChunk = () => {
      if (!activeOptimization || activeOptimization.signature !== signature) {
        return;
      }

      let more = true;
      for (let count = 0; count < AUTO_CHUNK_SIZE && more; count += 1) {
        const score = evaluateCombo(entries, combo);
        evaluated += 1;
        if (score > bestScore) {
          bestScore = score;
          bestCombo = combo.slice();
          bestChanged = true;
        }
        more = advance();
      }

      if (!more || evaluated >= totalCombos) {
        finish();
        return;
      }

      if (evaluated % AUTO_PROGRESS_AFTER === 0 && bestChanged) {
        bestChanged = false;
        applyBestCombo(entries, bestCombo);
        render();
      }

      activeOptimization.timer = setTimeout(processChunk, 0);
    };

    activeOptimization = { signature, timer: null };
    optimizing = true;
    activeOptimization.timer = setTimeout(processChunk, 0);
  }

  function findCoordinateSeed(entries) {
    let combo = entries.map(() => undefined);
    let currentScore = evaluateCombo(entries, combo);

    for (let pass = 0; pass < 4; pass += 1) {
      let improved = false;
      for (let i = 0; i < entries.length; i += 1) {
        let localBest = combo[i];
        let localScore = currentScore;
        for (const option of entries[i].options) {
          const trial = combo.slice();
          trial[i] = option;
          const score = evaluateCombo(entries, trial);
          if (score > localScore) {
            localScore = score;
            localBest = option;
          }
        }
        if (localBest !== combo[i]) {
          combo[i] = localBest;
          currentScore = localScore;
          improved = true;
        }
      }
      if (!improved) break;
    }

    return { combo, score: currentScore };
  }

  function allocatePrunedCounts(lengths, budget) {
    const counts = lengths.map(() => 1);
    let product = 1;
    let changed = true;

    while (changed) {
      changed = false;
      for (let i = 0; i < lengths.length; i += 1) {
        if (counts[i] >= lengths[i]) {
          continue;
        }
        const nextProduct = (product / counts[i]) * (counts[i] + 1);
        if (nextProduct <= budget) {
          product = nextProduct;
          counts[i] += 1;
          changed = true;
        }
      }
    }

    return { counts, product };
  }

  function buildBudgetedPlan(entries) {
    const seed = findCoordinateSeed(entries);
    const ranked = entries.map((entry, index) => {
      const scoredOptions = entry.options.map((option) => {
        const trial = seed.combo.slice();
        trial[index] = option;
        return { option, score: evaluateCombo(entries, trial) };
      });
      scoredOptions.sort((a, b) => b.score - a.score);
      return {
        seedOption: seed.combo[index],
        options: scoredOptions.map((item) => item.option),
      };
    });

    const { counts, product } = allocatePrunedCounts(
      ranked.map((entry) => entry.options.length),
      AUTO_OPTIMIZE_LIMIT
    );

    const prunedEntries = entries.map((entry, index) => {
      const info = ranked[index];
      const count = counts[index];
      const options = info.options.slice(0, count);
      if (count > 1 && !options.includes(info.seedOption)) {
        options[count - 1] = info.seedOption;
      }
      return { id: entry.id, options };
    });

    return { entries: prunedEntries, totalCombos: product };
  }

  function optimizeInputActions(signature) {
    const plan = prepareOptimization();
    if (!plan.totalCombos) {
      return;
    }

    const searchPlan =
      plan.totalCombos <= AUTO_OPTIMIZE_LIMIT ? plan : buildBudgetedPlan(plan.entries);

    if (searchPlan.totalCombos > AUTO_PROGRESS_AFTER) {
      startAsyncOptimization(searchPlan, signature);
    } else {
      runSyncExhaustiveOptimization(searchPlan);
    }
  }

  function optionsMarkup(sortedChoices, currentId) {
    const grouped = new Map();

    sortedChoices.forEach((card) => {
      if (!grouped.has(card.suit)) {
        grouped.set(card.suit, []);
      }
      grouped.get(card.suit).push(card);
    });

    return [...grouped.entries()]
      .map(([suit, choices]) => {
        const options = choices
          .map(
            (card) =>
              `<option value="${card.id}"${card.id === currentId ? ' selected' : ''}>${escapeHtml(card.name)}</option>`
          )
          .join('');

        return `<optgroup label="${escapeHtml(suitLabel(suit))}">${options}</optgroup>`;
      })
      .join('');
  }

  function choicesFromIds(ids) {
    return sortedRegularCards.filter((card) => ids.has(card.id));
  }

  function inlineAction(label, selectMarkup) {
    return `<label class="inline-action"><span class="action-label">${label}</span>${selectMarkup}</label>`;
  }

  function inlineHint(text) {
    return `<span class="inline-hint">${escapeHtml(text)}</span>`;
  }

  function targetActionMarkup(card, choices, label, dataAttribute, placeholder, locked) {
    const currentId = Array.isArray(card.actionData) ? card.actionData[0] : '';

    return inlineAction(
      label,
      `<select ${dataAttribute}="${card.id}"${locked ? ' disabled' : ''}>
        <option value="">${placeholder}</option>
        ${optionsMarkup(choices, currentId)}
      </select>`
    );
  }

  function copyActionMarkup(card, baseCard, locked) {
    const choices = sortedRegularCards.filter((candidate) => baseCard.relatedSuits.includes(candidate.suit));
    return targetActionMarkup(card, choices, 'Copy', 'data-copy-card', 'Choose card…', locked);
  }

  function doppelgangerActionMarkup(card, selected, locked) {
    const ids = new Set(selected.filter((candidate) => candidate.id !== card.id).map((candidate) => candidate.id));
    const choices = choicesFromIds(ids);
    return targetActionMarkup(card, choices, 'Copy', 'data-doppel-card', 'Choose card…', locked);
  }

  function islandActionMarkup(card, selected, locked) {
    const ids = new Set(
      selected
        .filter(
          (candidate) =>
            candidate.id !== card.id &&
            (candidate.suit === 'flood' || candidate.suit === 'flame' || candidate.id === 'FR55')
        )
        .map((candidate) => candidate.id)
    );
    const choices = choicesFromIds(ids);
    return targetActionMarkup(card, choices, 'Clear', 'data-island-card', 'No penalty', locked);
  }

  function bookActionMarkup(card, selected, locked) {
    const state = getBookState(card);
    const ids = new Set(
      selected
        .filter((candidate) => !BOOK_TARGET_EXCLUDED.has(candidate.id))
        .map((candidate) => candidate.id)
    );
    const choices = choicesFromIds(ids);

    const targetSelect = `<select id="book-card-select" data-book-card${locked ? ' disabled' : ''}>
      <option value="">Card…</option>
      ${optionsMarkup(choices, state.cardId)}
    </select>`;

    const suitSelect = `<select id="book-suit-select" data-book-suit${locked ? ' disabled' : ''}>
      <option value="">Suit…</option>
      ${regularSuits
        .map(
          (suit) =>
            `<option value="${suit}"${suit === state.suit ? ' selected' : ''}>${escapeHtml(suitLabel(suit))}</option>`
        )
        .join('')}
    </select>`;

    return `
      <span class="inline-action book-action">
        <label class="action-label" for="book-card-select">Change</label>
        ${targetSelect}
        <label class="action-label" for="book-suit-select">to</label>
        ${suitSelect}
      </span>
    `;
  }

  function angelActionMarkup(card, selected, locked) {
    const ids = new Set(selected.filter((candidate) => candidate.id !== card.id).map((candidate) => candidate.id));
    const choices = choicesFromIds(ids);
    return targetActionMarkup(card, choices, 'Protect', 'data-angel-card', 'Choose card…', locked);
  }

  function playerCountMarkup() {
    return inlineAction(
      'Players',
      `<select data-player-count>
        ${PLAYER_COUNTS.map(
          (count) =>
            `<option value="${count}"${count === Number(window.playerCount) ? ' selected' : ''}>${count}</option>`
        ).join('')}
      </select>`
    );
  }

  function actionMarkup(card, baseCard, selected, locked) {
    if (card.id === 'FR51' || card.id === 'FR52' || card.id === 'CH22' || card.id === 'CH23') {
      return copyActionMarkup(card, baseCard, locked);
    }
    if (card.id === 'FR53') {
      return doppelgangerActionMarkup(card, selected, locked);
    }
    if (card.id === 'FR09') {
      return islandActionMarkup(card, selected, locked);
    }
    if (card.id === BOOK_OF_CHANGES) {
      return bookActionMarkup(card, selected, locked);
    }
    if (card.id === ANGEL) {
      return angelActionMarkup(card, selected, locked);
    }
    if (card.referencesPlayerCount) {
      return playerCountMarkup();
    }
    if (card.referencesDiscardArea) {
      return inlineHint('Reads discards');
    }

    return '';
  }

  function pillMarkup(card, options) {
    const {
      isSelected = false,
      canAdd,
      extraClass = '',
      pressed = isSelected,
      actionLabel = isSelected ? 'Remove' : 'Add',
    } = options;

    const selectedClass = isSelected ? ' is-selected' : '';

    return `
      <button
        type="button"
        class="pill${selectedClass}${extraClass ? ` ${extraClass}` : ''}"
        data-card-id="${card.id}"
        style="--suit-dark:${suitDark(card.suit)}"
        aria-pressed="${pressed}"
        aria-disabled="${canAdd ? 'false' : 'true'}"
        aria-label="${escapeHtml(actionLabel)} ${escapeHtml(card.name)}"
        title="Right-click to view info"
      >
        <span class="pill-name">${escapeHtml(card.name)}</span>
      </button>
    `;
  }

  function handCardMarkup(card, selectedMap, handCards, locked) {
    const selectedCard = selectedMap.get(card.id);
    const isSelected = Boolean(selectedCard);
    const canAdd = isSelected || hand._canAdd(card);

    const button = pillMarkup(card, { isSelected, canAdd });
    const action = isSelected ? actionMarkup(selectedCard, card, handCards, locked) : '';

    return button + action;
  }

  function categoryMarkup(suit, pills, idPrefix) {
    const headingId = `${idPrefix}-${suit}`;

    return `
      <section class="category" aria-labelledby="${headingId}">
        <div class="pills" role="group" aria-labelledby="${headingId}">
          <h3 class="category-label" id="${headingId}" style="--suit-dark:${suitDark(suit)}">
            <span class="suit-dot" style="--suit:${suitDark(suit)}" aria-hidden="true"></span>
            <span>${escapeHtml(suitLabel(suit))}</span>
          </h3>
          ${pills}
        </div>
      </section>
    `;
  }

  function renderCatalog(selected, handCards, locked) {
    const selectedMap = new Map(selected.map((card) => [card.id, card]));

    els.categories.innerHTML = regularSuits
      .map((suit) => {
        const pills = regularCardsBySuit
          .get(suit)
          .map((card) => handCardMarkup(card, selectedMap, handCards, locked))
          .join('');

        return categoryMarkup(suit, pills, 'catalog');
      })
      .join('');
  }

  function renderCursedItems(selected, handCards, locked) {
    const enabled = els.expansions.value === 'items' || els.expansions.value === 'both';

    els.cursedPanel.hidden = !enabled;

    if (!enabled) {
      els.cursedCategories.innerHTML = '';
      return;
    }

    const selectedMap = new Map(selected.map((card) => [card.id, card]));
    const selectedItems = hand.faceDownCursedItems();

    els.cursedCount.textContent = String(selectedItems.length);

    const pills = itemCards
      .map((card) => handCardMarkup(card, selectedMap, handCards, locked))
      .join('');

    els.cursedCategories.innerHTML = `<div class="pills" role="group" aria-label="Cursed items">${pills}</div>`;
  }

  function renderDiscard() {
    const enabled = els.expansions.value === 'suits' || els.expansions.value === 'both';

    els.discardPanel.hidden = !enabled;

    if (!enabled) {
      els.discardCategories.innerHTML = '';
      return;
    }

    els.discardCount.textContent = String(discard.size());

    const hasRoom = discard.size() < MAX_DISCARD_SIZE;

    els.discardCategories.innerHTML = regularSuits
      .map((suit) => {
        const pills = regularCardsBySuit
          .get(suit)
          .map((card) => {
            const isDiscarded = discard.containsId(card.id);
            const canAdd = isDiscarded || (hasRoom && discard._canAdd(card));

            return pillMarkup(card, {
              isSelected: false,
              pressed: isDiscarded,
              canAdd,
              extraClass: isDiscarded ? 'is-discarded' : '',
              actionLabel: isDiscarded ? 'Remove from discard' : 'Add to discard',
            });
          })
          .join('');

        return categoryMarkup(suit, pills, 'discard');
      })
      .join('');
  }

  function updateHeader(score) {
    setScoreDisplay(score);
    els.count.textContent = `${hand.size()} / ${hand.limit()}`;
  }

  function normalizeBookDraft(selected) {
    if (!selected.some((card) => card.id === BOOK_OF_CHANGES)) {
      bookDraft = { cardId: '', suit: '' };
      return;
    }

    const selectedIds = new Set(selected.map((card) => card.id));
    if (bookDraft.cardId && (!selectedIds.has(bookDraft.cardId) || BOOK_TARGET_EXCLUDED.has(bookDraft.cardId))) {
      bookDraft.cardId = '';
    }
    if (bookDraft.suit && !regularSuits.includes(bookDraft.suit)) {
      bookDraft.suit = '';
    }
  }

  function applyLoadedAction(cardId, data) {
    const card = hand.getCardById(cardId);
    if (!card || !data || !data.length) {
      return;
    }

    let actionData;

    if (cardId === BOOK_OF_CHANGES) {
      if (data.length < 2) return;
      const targetId = normalizeCardId(data[0]);
      const suit = String(data[1]).toLowerCase();
      if (
        hand.cardsInHand[targetId] === undefined ||
        BOOK_TARGET_EXCLUDED.has(targetId) ||
        !regularSuits.includes(suit)
      ) {
        return;
      }
      actionData = [targetId, suit];
    } else if (['FR51', 'FR52', 'CH22', 'CH23'].includes(cardId)) {
      const target = byId.get(normalizeCardId(data[0]));
      if (
        !target ||
        target.cursedItem ||
        !card.card.relatedSuits.includes(target.suit)
      ) {
        return;
      }
      actionData = [target.id];
    } else if (cardId === 'FR53' || cardId === 'FR09' || cardId === ANGEL) {
      const targetId = normalizeCardId(data[0]);
      if (targetId === cardId || hand.cardsInHand[targetId] === undefined) {
        return;
      }
      actionData = [targetId];
    } else {
      return;
    }

    applyAction(cardId, actionData);
  }

  function loadDiscardFromString(value) {
    for (const rawId of value.split(',')) {
      if (discard.size() >= MAX_DISCARD_SIZE) {
        break;
      }
      const card = byId.get(normalizeCardId(rawId));
      if (card && !card.cursedItem) {
        discard.addCard(card);
      }
    }
  }

  function applyExpansionMode(value) {
    const withItems = value === 'items' || value === 'both';
    const withSuits = value === 'suits' || value === 'both';

    if (withSuits) {
      deck.enableCursedHoardSuits();
    } else {
      deck.disableCursedHoardSuits();
    }

    if (withItems) {
      deck.enableCursedHoardItems();
    } else {
      deck.disableCursedHoardItems();
    }

    window.cursedHoardSuits = withSuits;
    refreshDeckData();
  }

  function expansionModeFromParam(value) {
    if (value === 'i') return 'items';
    if (value === 's') return 'suits';
    if (value === 'b') return 'both';
    return 'core';
  }

  function loadStateFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const mode = params.has('m') ? expansionModeFromParam(params.get('m')) : 'core';

    els.expansions.value = mode;
    applyExpansionMode(mode);

    const playerCountValue = Number(params.get('p'));
    window.playerCount =
      Number.isInteger(playerCountValue) && playerCountValue >= 2 && playerCountValue <= 6
        ? playerCountValue
        : DEFAULT_PLAYER_COUNT;

    clearAllState();

    if (params.has('c') || params.has('i')) {
      const pendingActions = [];
      const cardsParam = params.get('c') || '';
      if (cardsParam) {
        for (const rawEntry of cardsParam.split(',')) {
          if (!rawEntry) continue;
          const parts = rawEntry.split(':');
          const cardId = normalizeCardId(parts[0]);
          const card = byId.get(cardId);
          if (card && !card.cursedItem) {
            hand.addCard(card);
          }
          if (parts.length > 1) {
            pendingActions.push({ cardId, data: parts.slice(1) });
          }
        }
      }

      const itemsParam = params.get('i') || '';
      if (itemsParam) {
        for (const rawId of itemsParam.split(',')) {
          const card = byId.get(normalizeCardId(rawId));
          if (card && card.cursedItem) {
            hand.addCard(card);
          }
        }
      }

      for (const action of pendingActions) {
        if (hand.getCardById(action.cardId)) {
          applyLoadedAction(action.cardId, action.data);
        }
      }
    }

    const discardParam = params.get('d') || '';
    if (discardParam) {
      loadDiscardFromString(discardParam);
    }

    if (
      hand.size() >= hand.limit() &&
      hand
        .cards()
        .some((card) => INPUT_ACTION_IDS.has(card.id) && Array.isArray(card.actionData))
    ) {
      lastAutoSignature = autoStateSignature();
    }
  }

  function updateUrl() {
    const params = [];
    const mode = els.expansions.value;
    const handCards = selectedCards();
    const itemIds = hand.faceDownCursedItems().map((card) => card.id);
    const discardIds = discard.cards().map((card) => card.id);

    if (mode !== 'core') {
      const modeCode = mode === 'items' ? 'i' : mode === 'suits' ? 's' : 'b';
      params.push(`m=${modeCode}`);
      if (Number(window.playerCount) !== DEFAULT_PLAYER_COUNT) {
        params.push(`p=${Number(window.playerCount)}`);
      }
    }

    if (handCards.length) {
      const entries = handCards.map((card) => {
        const args =
          Array.isArray(card.actionData) && card.actionData.length
            ? `:${card.actionData.join(':')}`
            : '';
        return `${card.id}${args}`;
      });
      params.push(`c=${entries.join(',')}`);
    }

    if (itemIds.length) {
      params.push(`i=${itemIds.join(',')}`);
    }

    if (discardIds.length) {
      params.push(`d=${discardIds.join(',')}`);
    }

    const url = new URL(window.location.href);
    url.search = params.length ? `?${params.join('&')}` : '';
    try {
      window.history.replaceState(null, '', url.href);
    } catch (error) {
      // Some embedded/file contexts block history updates; scoring still works.
    }
  }

  let selectMeasureEl = null;

  function fitInlineSelects() {
    const selects = document.querySelectorAll('.inline-action select');
    if (!selects.length) {
      return;
    }

    if (!selectMeasureEl) {
      selectMeasureEl = document.createElement('span');
      selectMeasureEl.setAttribute('aria-hidden', 'true');
      selectMeasureEl.style.cssText =
        'position:absolute;left:-9999px;top:0;visibility:hidden;white-space:pre;pointer-events:none;';
      document.body.appendChild(selectMeasureEl);
    }

    for (const select of selects) {
      const option = select.selectedOptions && select.selectedOptions[0];
      if (!option) continue;

      const style = window.getComputedStyle(select);
      selectMeasureEl.style.fontFamily = style.fontFamily;
      selectMeasureEl.style.fontSize = style.fontSize;
      selectMeasureEl.style.fontWeight = style.fontWeight;
      selectMeasureEl.style.letterSpacing = style.letterSpacing;
      selectMeasureEl.textContent = option.textContent;

      const textWidth = selectMeasureEl.getBoundingClientRect().width;
      if (!textWidth) continue;

      const paddingLeft = parseFloat(style.paddingLeft) || 0;
      const paddingRight = parseFloat(style.paddingRight) || 0;
      const borderLeft = parseFloat(style.borderLeftWidth) || 0;
      const borderRight = parseFloat(style.borderRightWidth) || 0;
      select.style.width = `${Math.ceil(textWidth + paddingLeft + paddingRight + borderLeft + borderRight)}px`;
    }
  }

  function hideCardDetail() {
    els.cardDetail.hidden = true;
  }

  function showCardDetail(cardId, pill) {
    const card = byId.get(cardId);
    if (!card) {
      return;
    }

    const detail = window.CARD_DETAILS && window.CARD_DETAILS[cardId];
    els.cardDetailTitle.textContent = card.name;
    els.cardDetailMeta.textContent = `${suitLabel(card.suit)} · ${card.strength}`;
    els.cardDetailBody.textContent = '';

    const addLine = (text, className) => {
      if (!text) return;
      const line = document.createElement('p');
      if (className) line.className = className;
      line.textContent = text;
      els.cardDetailBody.appendChild(line);
    };

    addLine(detail && detail.bonus);
    addLine(detail && detail.penalty);
    addLine(detail && detail.action, 'detail-action');

    if (!els.cardDetailBody.children.length) {
      addLine('No additional scoring text.');
    }

    els.cardDetail.hidden = false;
    els.cardDetail.style.left = '0px';
    els.cardDetail.style.top = '0px';

    const popupRect = els.cardDetail.getBoundingClientRect();
    const pillRect = pill.getBoundingClientRect();
    const margin = 8;
    const gap = 4;

    let left = pillRect.left + pillRect.width / 2 - popupRect.width / 2;
    left = Math.max(margin, Math.min(left, window.innerWidth - popupRect.width - margin));

    let top = pillRect.bottom + gap;
    if (top + popupRect.height > window.innerHeight - margin) {
      top = pillRect.top - popupRect.height - gap;
    }
    top = Math.max(margin, Math.min(top, window.innerHeight - popupRect.height - margin));

    els.cardDetail.style.left = `${left}px`;
    els.cardDetail.style.top = `${top}px`;
  }

  function render() {
    const isFull = hand.size() >= hand.limit();

    if (isFull) {
      const signature = autoStateSignature();
      if (signature !== lastAutoSignature) {
        cancelOptimization();
        lastAutoSignature = signature;
        optimizeInputActions(signature);
      }
    } else {
      cancelOptimization();
      clearInputActions();
      lastAutoSignature = null;
    }

    const inputsLocked = !isFull || optimizing;
    const score = hand.score(discard);
    const selected = allSelectedCards();
    const handCards = selectedCards();

    normalizeBookDraft(handCards);
    updateHeader(score);
    renderCatalog(selected, handCards, inputsLocked);
    renderCursedItems(selected, handCards, inputsLocked);
    renderDiscard();
    fitInlineSelects();
    document.body.classList.toggle('is-optimizing', optimizing);
    updateUrl();
  }

  function resetBookDraft() {
    bookDraft = { cardId: '', suit: '' };
  }

  function clearAllState() {
    hand.clear();
    discard.clear();
    resetBookDraft();
  }

  function addOrRemoveCard(cardId) {
    const existing = hand.getCardById(cardId);

    if (existing) {
      hand.deleteCardById(cardId);
      if (cardId === BOOK_OF_CHANGES) {
        resetBookDraft();
      }
    } else {
      const card = byId.get(cardId);
      if (card && hand.addCard(card)) {
        if (discard.containsId(cardId)) {
          discard.deleteCardById(cardId);
        }
      }
    }

    render();
  }

  function setExpansions(value) {
    applyExpansionMode(value);
    clearAllState();
    render();
  }

  els.categories.addEventListener('click', (event) => {
    const button = event.target.closest('.pill');
    if (!button || button.getAttribute('aria-disabled') === 'true') {
      return;
    }

    addOrRemoveCard(button.dataset.cardId);
  });

  els.cursedCategories.addEventListener('click', (event) => {
    const button = event.target.closest('.pill');
    if (!button || button.getAttribute('aria-disabled') === 'true') {
      return;
    }

    addOrRemoveCard(button.dataset.cardId);
  });

  els.discardCategories.addEventListener('click', (event) => {
    const button = event.target.closest('.pill');
    if (!button || button.getAttribute('aria-disabled') === 'true') {
      return;
    }

    const id = button.dataset.cardId;

    if (discard.containsId(id)) {
      discard.deleteCardById(id);
    } else if (discard.size() < MAX_DISCARD_SIZE) {
      const card = byId.get(id);
      if (card) {
        discard.addCard(card);
      }
    }

    render();
  });

  function handleChange(select) {
    if (select.disabled) {
      return;
    }

    const singleTargetAction = ['copyCard', 'doppelCard', 'islandCard', 'angelCard'].find(
      (key) => key in select.dataset
    );

    if (singleTargetAction) {
      applyAction(select.dataset[singleTargetAction], select.value ? [select.value] : undefined);
      render();
      return;
    }

    if ('playerCount' in select.dataset) {
      window.playerCount = Number(select.value);
      render();
      return;
    }

    if ('bookCard' in select.dataset || 'bookSuit' in select.dataset) {
      const book = hand.getCardById(BOOK_OF_CHANGES);
      if (!book) {
        return;
      }

      const next = getBookState(book);
      if ('bookCard' in select.dataset) {
        next.cardId = select.value;
      } else {
        next.suit = select.value;
      }

      bookDraft = next;
      applyAction(
        BOOK_OF_CHANGES,
        next.cardId && next.suit ? [next.cardId, next.suit] : undefined
      );
      render();
    }
  }

  function onCategoriesChange(event) {
    const select = event.target.closest('select');
    if (select) {
      handleChange(select);
    }
  }

  els.categories.addEventListener('change', onCategoriesChange);
  els.cursedCategories.addEventListener('change', onCategoriesChange);

  els.expansions.addEventListener('change', () => {
    setExpansions(els.expansions.value);
  });

  els.reset.addEventListener('click', () => {
    clearAllState();
    render();
  });

  const detailContainers = [els.categories, els.cursedCategories, els.discardCategories];
  let pressState = null;
  let suppressClick = false;

  function findDetailPill(target) {
    if (!target || typeof target.closest !== 'function') {
      return null;
    }
    const pill = target.closest('.pill');
    if (!pill || !detailContainers.some((container) => container.contains(pill))) {
      return null;
    }
    return pill;
  }

  function clearPressTimer() {
    if (pressState) {
      clearTimeout(pressState.timer);
      pressState = null;
    }
  }

  document.addEventListener(
    'pointerdown',
    (event) => {
      hideCardDetail();
      suppressClick = false;

      if (event.button !== 0) {
        return;
      }

      const pill = findDetailPill(event.target);
      if (!pill) {
        return;
      }

      const startX = event.clientX;
      const startY = event.clientY;
      const timer = setTimeout(() => {
        if (!pressState) {
          return;
        }
        suppressClick = true;
        showCardDetail(pill.dataset.cardId, pill);
      }, 500);

      pressState = { pill, startX, startY, timer };
    },
    true
  );

  document.addEventListener(
    'pointermove',
    (event) => {
      if (!pressState) {
        return;
      }
      if (Math.hypot(event.clientX - pressState.startX, event.clientY - pressState.startY) > 10) {
        clearPressTimer();
      }
    },
    true
  );

  document.addEventListener('pointerup', clearPressTimer, true);
  document.addEventListener('pointercancel', clearPressTimer, true);

  document.addEventListener(
    'click',
    (event) => {
      if (!suppressClick) {
        return;
      }
      suppressClick = false;
      if (findDetailPill(event.target)) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
    true
  );

  document.addEventListener('contextmenu', (event) => {
    const pill = findDetailPill(event.target);
    if (!pill) {
      return;
    }
    event.preventDefault();
    clearPressTimer();
    suppressClick = false;
    showCardDetail(pill.dataset.cardId, pill);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      clearPressTimer();
      hideCardDetail();
    }
  });

  document.addEventListener(
    'scroll',
    () => {
      clearPressTimer();
      hideCardDetail();
    },
    true
  );

  window.addEventListener('resize', hideCardDetail);

  loadStateFromUrl();
  render();
})();

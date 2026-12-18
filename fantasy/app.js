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
  const MAX_DISCARD_SIZE = 30;
  const AUTO_OPTIMIZE_LIMIT = 50000;
  const AUTO_CHUNK_BUDGET_MS = 8;
  const BEAM_WIDTH = 100;
  const DETAIL_DELAY = 500;
  const TOAST_DURATION = 5000;
  const TOAST_FADE_MS = 200;
  const INPUT_ACTION_IDS = new Set(['FR51', 'FR52', 'CH22', 'CH23', 'FR53', 'FR09', 'FR49', 'CH08']);
  const PHYSICAL_CARD_IDS = [
    'FR01', 'FR02', 'FR03', 'FR04', 'FR05',
    'FR06', 'FR07', 'FR08', 'FR09', 'FR10',
    'FR11', 'FR12', 'FR13', 'FR14', 'FR15',
    'FR16', 'FR17', 'FR18', 'FR19', 'FR20',
    'FR21', 'FR22', 'FR23', 'FR24', 'FR25',
    'FR26', 'FR27', 'FR28', 'FR29', 'FR30',
    'FR54', 'FR31', 'FR32', 'FR33', 'FR34',
    'FR35', 'FR36', 'FR37', 'FR38', 'FR39',
    'FR40', 'FR55', 'FR41', 'FR42', 'FR43',
    'FR44', 'FR45', 'FR46', 'FR47', 'FR48',
    'FR49', 'FR50', 'FR51', 'FR52', 'FR53',
    'CH05', 'CH16', 'CH02', 'CH04', 'CH03',
    'CH01', 'CH08', 'CH10', 'CH06', 'CH07',
    'CH09', 'CH11', 'CH15', 'CH12', 'CH14',
    'CH13', 'CH30', 'CH26', 'CH27', 'CH44',
    'CH28', 'CH33', 'CH40', 'CH43', 'CH42',
    'CH35', 'CH45', 'CH34', 'CH29', 'CH46',
    'CH38', 'CH41', 'CH25', 'CH32', 'CH31',
    'CH24', 'CH37', 'CH39', 'CH36', 'CH47',
  ];
  const ACTIVE_REPLACEMENTS = {
    FR06: 'CH17',
    FR08: 'CH18',
    FR25: 'CH19',
    FR28: 'CH20',
    FR48: 'CH21',
    FR51: 'CH22',
    FR52: 'CH23',
  };
  const BEAM_TIE_ORDER = new Map([
    ['FR53', 0],
    ['FR52', 1],
    ['CH23', 2],
    ['FR51', 3],
    ['CH22', 4],
    ['FR49', 5],
    ['CH08', 6],
    ['FR09', 7],
  ]);
  const collator = new Intl.Collator('en', { sensitivity: 'base' });

  const modalStack = [];

  function getFocusableElements(root) {
    const selector = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
    return [...root.querySelectorAll(selector)].filter((element) => !element.disabled && !element.hidden);
  }

  function trapModalTab(event, root) {
    if (event.key !== 'Tab') {
      return;
    }
    const focusables = getFocusableElements(root);
    if (!focusables.length) {
      event.preventDefault();
      return;
    }
    const active = root.activeElement || document.activeElement;
    const index = focusables.indexOf(active);
    if (event.shiftKey) {
      if (index <= 0) {
        event.preventDefault();
        focusables[focusables.length - 1].focus();
      }
    } else if (index === -1 || index === focusables.length - 1) {
      event.preventDefault();
      focusables[0].focus();
    }
  }

  function syncModalInert() {
    const hasOpenModal = modalStack.length > 0;
    document.body.classList.toggle('modal-open', hasOpenModal);
    for (const child of document.body.children) {
      if (child.tagName === 'SCRIPT') {
        continue;
      }
      child.inert = hasOpenModal && !modalStack.includes(child);
    }
  }

  function activateModal(element) {
    if (!modalStack.includes(element)) {
      modalStack.push(element);
    }
    syncModalInert();
  }

  function deactivateModal(element) {
    const index = modalStack.indexOf(element);
    if (index >= 0) {
      modalStack.splice(index, 1);
    }
    syncModalInert();
  }

  const DIALOG_STYLES = `
          :host {
            font-family: var(--sans, system-ui, sans-serif);
            color: var(--ink, #211d18);
          }
          .backdrop {
            position: fixed;
            inset: 0;
            z-index: 300;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: var(--page-pad-x, 1rem);
            background: rgb(33 29 24 / 35%);
          }
          .backdrop[hidden] {
            display: none;
          }
          .panel {
            width: 100%;
            max-width: 480px;
            padding: 1rem;
            border: var(--modal-border, 1px solid var(--line, #c9bda8));
            border-radius: var(--radius, 0.85rem);
            background: var(--panel, #fffdf8);
            box-shadow: var(--modal-shadow, 0 10px 30px rgb(48 38 22 / 20%));
          }
          h2 {
            margin: 0 0 0.45rem;
            font-size: 0.88rem;
            font-weight: 650;
            line-height: 1.3;
          }
          .dialog-description {
            margin: 0 0 0.65rem;
            font-size: 0.78rem;
            font-weight: 400;
            line-height: 1.5;
          }
          .actions {
            display: flex;
            justify-content: flex-end;
            gap: 0.45rem;
            margin-top: 0.9rem;
          }
          button {
            height: 2.1rem;
            padding: 0 0.8rem;
            border: 1px solid var(--line, #c9bda8);
            border-radius: 999px;
            color: var(--ink, #211d18);
            background: var(--panel, #fffdf8);
            font: inherit;
            font-size: 0.78rem;
            font-weight: 650;
            cursor: pointer;
            transition: background 120ms ease, border-color 120ms ease, transform 120ms ease;
          }
          button:hover {
            border-color: var(--accent, #a62f2f);
            background: #fff;
            transform: translateY(-1px);
          }
          button:active {
            transform: translateY(0);
          }
          button[type="submit"] {
            border-color: var(--accent, #a62f2f);
            color: #fff;
            background: var(--accent, #a62f2f);
          }
          button[type="submit"]:hover {
            border-color: var(--accent-dark, #7d2020);
            background: var(--accent-dark, #7d2020);
          }
          button:focus-visible {
            outline: none;
            border-color: var(--accent, #a62f2f);
          }
          button[type="submit"]:focus-visible {
            border-color: var(--accent-dark, #7d2020);
          }
  `;

  class CardsInputDialog extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this.shadowRoot.innerHTML = `
        <style>${DIALOG_STYLES}
          input {
            box-sizing: border-box;
            width: 100%;
            padding: 0.65rem 0.7rem;
            border: 1px solid var(--line, #c9bda8);
            border-radius: 0.65rem;
            color: var(--ink, #211d18);
            background: #fff;
            font: inherit;
            font-size: 1.05rem;
            font-variant-numeric: tabular-nums;
          }
          input:focus {
            outline: none;
            border-color: var(--accent, #a62f2f);
          }
        </style>
        <div class="backdrop" id="backdrop" hidden>
          <form class="panel" id="form" role="dialog" aria-modal="true" aria-labelledby="title" aria-describedby="description" autocomplete="off">
            <h2 id="title">Add Cards</h2>
            <p class="dialog-description" id="description">Input card numbers, split by spaces or symbols:</p>
            <input id="input" name="hand-codes" type="text" inputmode="numeric" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" aria-label="Hand codes" aria-describedby="description" />
            <div class="actions">
              <button type="button" id="cancel">Cancel</button>
              <button type="submit" id="submit">Add</button>
            </div>
          </form>
        </div>
      `;
      this.resolve = null;
      this.previousFocus = null;
      this.backdrop = this.shadowRoot.getElementById('backdrop');
      this.form = this.shadowRoot.getElementById('form');
      this.input = this.shadowRoot.getElementById('input');
      this.title = this.shadowRoot.getElementById('title');
      this.shadowRoot.getElementById('cancel').addEventListener('click', () => this.close(null));
      this.form.addEventListener('submit', (event) => {
        event.preventDefault();
        this.close(this.input.value);
      });
      this.backdrop.addEventListener('pointerdown', (event) => {
        if (event.target === this.backdrop) {
          this.close(null);
        }
      });
      this.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          this.close(null);
        } else if (event.key === 'Tab') {
          trapModalTab(event, this.shadowRoot);
        }
      });
    }

    open() {
      return new Promise((resolve) => {
        this.resolve = resolve;
        this.previousFocus = document.activeElement;
        activateModal(this);
        this.input.value = '';
        this.backdrop.hidden = false;
        this.input.focus();
      });
    }

    close(value) {
      if (!this.resolve) {
        return;
      }
      const resolve = this.resolve;
      this.resolve = null;
      this.backdrop.hidden = true;
      deactivateModal(this);
      if (
        this.previousFocus &&
        typeof this.previousFocus.focus === 'function' &&
        document.contains(this.previousFocus)
      ) {
        this.previousFocus.focus({ preventScroll: true });
      }
      this.previousFocus = null;
      resolve(value);
    }
  }

  class ResetConfirmDialog extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this.shadowRoot.innerHTML = `
        <style>${DIALOG_STYLES}</style>
        <div class="backdrop" id="backdrop" hidden>
          <form class="panel" id="form" role="dialog" aria-modal="true" aria-labelledby="title" aria-describedby="description">
            <h2 id="title">Clear</h2>
            <p class="dialog-description" id="description">Clear selections and start a new game?</p>
            <div class="actions">
              <button type="button" id="cancel">Cancel</button>
              <button type="submit" id="submit">Clear</button>
            </div>
          </form>
        </div>
      `;
      this.resolve = null;
      this.previousFocus = null;
      this.backdrop = this.shadowRoot.getElementById('backdrop');
      this.form = this.shadowRoot.getElementById('form');
      this.cancel = this.shadowRoot.getElementById('cancel');
      this.cancel.addEventListener('click', () => this.close(false));
      this.form.addEventListener('submit', (event) => {
        event.preventDefault();
        this.close(true);
      });
      this.backdrop.addEventListener('pointerdown', (event) => {
        if (event.target === this.backdrop) {
          this.close(false);
        }
      });
      this.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          this.close(false);
        } else if (event.key === 'Tab') {
          trapModalTab(event, this.shadowRoot);
        }
      });
    }

    open() {
      return new Promise((resolve) => {
        this.resolve = resolve;
        this.previousFocus = document.activeElement;
        activateModal(this);
        this.backdrop.hidden = false;
        this.cancel.focus();
      });
    }

    close(confirmed) {
      if (!this.resolve) {
        return;
      }
      const resolve = this.resolve;
      this.resolve = null;
      this.backdrop.hidden = true;
      deactivateModal(this);
      if (
        this.previousFocus &&
        typeof this.previousFocus.focus === 'function' &&
        document.contains(this.previousFocus)
      ) {
        this.previousFocus.focus({ preventScroll: true });
      }
      this.previousFocus = null;
      resolve(confirmed);
    }
  }

  if (typeof customElements !== 'undefined' && !customElements.get('cards-input-dialog')) {
    customElements.define('cards-input-dialog', CardsInputDialog);
  }
  if (typeof customElements !== 'undefined' && !customElements.get('reset-confirm-dialog')) {
    customElements.define('reset-confirm-dialog', ResetConfirmDialog);
  }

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
    cardDetailBody: document.getElementById('card-detail-body'),
    categories: document.getElementById('categories'),
    cursedPanel: document.getElementById('cursed-panel'),
    cursedCategories: document.getElementById('cursed-categories'),
    cursedCount: document.getElementById('cursed-count'),
    discardPanel: document.getElementById('discard-panel'),
    discardCategories: document.getElementById('discard-categories'),
    discardCount: document.getElementById('discard-count'),
    expansions: document.getElementById('expansions'),
    settings: document.getElementById('settings'),
    settingsDialog: document.getElementById('settings-dialog'),
    settingsClose: document.getElementById('settings-close'),
    playerCount: document.getElementById('player-count'),
    score: document.getElementById('score'),
    count: document.getElementById('count'),
    codes: document.getElementById('codes'),
    cardsDialog: document.getElementById('cards-input-dialog'),
    resetDialog: document.getElementById('reset-confirm-dialog'),
    reset: document.getElementById('reset'),
    topbar: document.querySelector('.topbar'),
    page: document.querySelector('.page'),
    toast: document.getElementById('toast'),
    toastTitle: document.getElementById('toast-title'),
    toastNote: document.getElementById('toast-note'),
  };

  let lastAutoSignature = null;
  let needsInitialSettings = false;
  let activeOptimization = null;
  let optimizing = false;
  let toastTimer = null;
  let toastHideTimer = null;
  let detailHoverPill = null;
  let lastRenderStructure = null;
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

  const CARD_NUMBER_BY_ID = new Map(PHYSICAL_CARD_IDS.map((id, index) => [id, index + 1]));
  for (const [baseId, replacementId] of Object.entries(ACTIVE_REPLACEMENTS)) {
    if (CARD_NUMBER_BY_ID.has(baseId)) {
      CARD_NUMBER_BY_ID.set(replacementId, CARD_NUMBER_BY_ID.get(baseId));
    }
  }

  function cardIdFromNumberToken(raw) {
    const value = String(raw || '').trim();
    if (!/^[0-9]+$/.test(value)) {
      return null;
    }
    const number = Number(value);
    if (number < 1 || number > PHYSICAL_CARD_IDS.length) {
      return null;
    }
    return resolveActiveCardId(PHYSICAL_CARD_IDS[number - 1]);
  }

  function cardNumberForId(id) {
    return CARD_NUMBER_BY_ID.get(id);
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

  function activeIdForExistingCard(id) {
    if (byId.has(id)) {
      return id;
    }
    const replacementId = ACTIVE_REPLACEMENTS[id];
    if (replacementId && byId.has(replacementId)) {
      return replacementId;
    }
    for (const [baseId, replacement] of Object.entries(ACTIVE_REPLACEMENTS)) {
      if (replacement === id && byId.has(baseId)) {
        return baseId;
      }
    }
    return null;
  }

  function syncStateToActiveDeck() {
    const nextCards = {};
    for (const card of hand.cards()) {
      const activeId = activeIdForExistingCard(card.id);
      if (!activeId) {
        continue;
      }
      const active = byId.get(activeId);
      if (activeId === card.id) {
        nextCards[card.id] = card;
      } else {
        nextCards[active.id] = new CardInHand(active, card.actionData);
      }
    }
    hand.cardsInHand = nextCards;
    clearInputActions();

    const nextItems = {};
    for (const item of hand.faceDownCursedItems()) {
      const active = byId.get(item.id);
      if (active && active.cursedItem) {
        nextItems[item.id] = item;
      }
    }
    hand.cursedItems = nextItems;

    if (!window.cursedHoardSuits) {
      discard.clear();
    } else {
      const previousDiscard = discard.cards();
      discard.clear();
      for (const card of previousDiscard) {
        const activeId = activeIdForExistingCard(card.id);
        const active = activeId ? byId.get(activeId) : null;
        if (active && !active.cursedItem) {
          discard.addCard(active);
        }
      }
    }

    trimOverfullHand();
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

  function analyzeHandRequirements(handCards) {
    const handNames = new Set();
    const referencedNames = new Set();
    const requiredSuits = new Set();
    const allNames = regularCards.map((card) => card.name);

    for (const card of handCards) {
      handNames.add(card.name);
      const definition = card.card || {};
      for (const name of definition.relatedCards || []) {
        referencedNames.add(name);
      }
      if (!['FR51', 'FR52', 'CH22', 'CH23'].includes(card.id)) {
        const suits = definition.relatedSuits || [];
        if (suits.length < regularSuits.length) {
          for (const suit of suits) {
            requiredSuits.add(suit);
          }
        }
      }

      const sources = ['bonusScore', 'penaltyScore', 'blanks', 'blankedIf', 'clearsPenalty']
        .map((key) => (typeof definition[key] === 'function' ? definition[key].toString() : ''))
        .filter(Boolean);
      if (sources.length) {
        for (const name of allNames) {
          if (referencedNames.has(name)) {
            continue;
          }
          if (sources.some((source) => source.includes(`'${name}'`) || source.includes(`"${name}"`))) {
            referencedNames.add(name);
          }
        }
      }
    }

    return { handNames, referencedNames, requiredSuits };
  }

  function inputActionOptions(card, handCards, requirements) {
    if (['FR51', 'FR52', 'CH22', 'CH23'].includes(card.id)) {
      const relatedSuits = card.card.relatedSuits;
      const allowed = sortedRegularCards.filter((candidate) => relatedSuits.includes(candidate.suit));
      const keptIds = [];
      const genericCounts = new Set();

      for (const candidate of allowed) {
        if (requirements.referencedNames.has(candidate.name)) {
          keptIds.push(candidate.id);
          continue;
        }
        if (requirements.handNames.has(candidate.name)) {
          continue;
        }
        if (!genericCounts.has(candidate.suit)) {
          keptIds.push(candidate.id);
          genericCounts.add(candidate.suit);
        }
      }

      return [undefined, ...keptIds.map((id) => [id])];
    }

    if (card.id === BOOK_OF_CHANGES) {
      const options = [undefined];
      for (const target of handCards) {
        if (BOOK_TARGET_EXCLUDED.has(target.id)) {
          continue;
        }
        for (const suit of regularSuits) {
          if (suit === target.card.suit) {
            continue;
          }
          options.push([target.id, suit]);
        }
      }
      return options;
    }

// Island options are computed per combo in finalize/enumeration.
    if (card.id === 'FR53' || card.id === ANGEL) {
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

  const scheduleYield = (() => {
    if (typeof MessageChannel === 'undefined') {
      return (callback) => {
        const id = setTimeout(callback, 0);
        return {
          cancel() {
            clearTimeout(id);
          },
        };
      };
    }

    const channel = new MessageChannel();
    const queue = [];
    channel.port1.onmessage = () => {
      const job = queue.shift();
      if (job && !job.cancelled) {
        job.callback();
      }
    };

    return (callback) => {
      const job = { cancelled: false, callback };
      queue.push(job);
      channel.port2.postMessage(null);
      return {
        cancel() {
          job.cancelled = true;
        },
      };
    };
  })();

  function nowMs() {
    return window.performance && typeof window.performance.now === 'function'
      ? window.performance.now()
      : Date.now();
  }

  function syncTopbarHeight() {
    if (els.topbar) {
      const height = els.topbar.getBoundingClientRect().height;
      document.documentElement.style.setProperty('--topbar-height', `${height}px`);
    }
  }

  function hideToast(animate = false) {
    clearTimeout(toastTimer);
    toastTimer = null;
    clearTimeout(toastHideTimer);
    toastHideTimer = null;
    els.toast.classList.remove('is-visible');

    if (animate) {
      toastHideTimer = setTimeout(() => {
        toastHideTimer = null;
        els.toast.hidden = true;
      }, TOAST_FADE_MS);
    } else {
      els.toast.hidden = true;
    }
  }

  function cancelOptimization() {
    if (activeOptimization) {
      if (activeOptimization.timer) {
        activeOptimization.timer.cancel();
      }
      activeOptimization = null;
    }
    optimizing = false;
    hideToast();
  }

  // Stage 1: prune equivalent action options before counting paths.
  function pruneOptimizationOptions() {
    resetBookDraft();
    const handCards = hand.cards();
    const requirements = analyzeHandRequirements(handCards);
    const entries = handCards
      .filter((card) => INPUT_ACTION_IDS.has(card.id))
      .map((card) => ({ id: card.id, options: inputActionOptions(card, handCards, requirements) }));

    const islandIndex = entries.findIndex((entry) => entry.id === 'FR09');
    if (islandIndex >= 0) {
      entries.push(...entries.splice(islandIndex, 1));
    }

    return {
      entries,
      handCards,
      requirements,
      totalCombos: 0,
    };
  }

  function productOptionCounts(entries, excludedIds) {
    let total = 1;
    for (const entry of entries) {
      if (!excludedIds.has(entry.id)) {
        total *= entry.options.length;
      }
    }
    return total;
  }

  // Stage 2: count exact pruned paths, including dependent Island options.
  function finalizeOptimizationPaths(plan) {
    const { entries, handCards } = plan;
    if (!entries.length) {
      plan.totalCombos = 0;
      return plan;
    }

    const islandEntry = entries.find((entry) => entry.id === 'FR09');
    if (!islandEntry) {
      plan.totalCombos = productOptionCounts(entries, new Set());
      return plan;
    }

    const nonIsland = entries.filter((entry) => entry.id !== 'FR09');
    const nonIslandTotal = productOptionCounts(nonIsland, new Set());
    const bookEntry = nonIsland.find((entry) => entry.id === BOOK_OF_CHANGES);
    const bookOptions = bookEntry ? bookEntry.options : [undefined];
    const bookTotal = bookOptions.length;
    const entryById = new Map(nonIsland.map((entry) => [entry.id, entry]));
    let islandTargetPaths = 0;

    for (const candidate of handCards) {
      if (candidate.id === 'FR09' || candidate.id === BOOK_OF_CHANGES) {
        continue;
      }
      if (candidate.id === 'FR55') {
        islandTargetPaths += nonIslandTotal;
        continue;
      }

      const rawSuit = candidate.card ? candidate.card.suit : candidate.suit;
      let bookTargetCount = 0;
      let bookValidCount = 0;
      for (const option of bookOptions) {
        if (!Array.isArray(option) || option[0] !== candidate.id) {
          continue;
        }
        bookTargetCount += 1;
        if (option[1] === 'flood' || option[1] === 'flame') {
          bookValidCount += 1;
        }
      }
      const bookNotTargetCount = bookTotal - bookTargetCount;

      if (['FR51', 'FR52', 'CH22', 'CH23'].includes(candidate.id)) {
        const copyEntry = entryById.get(candidate.id);
        if (!copyEntry) {
          continue;
        }
        const copyOptions = copyEntry.options;
        const copyFloodOrFlame = copyOptions.filter((option) => {
          if (!Array.isArray(option) || !option[0]) {
            return false;
          }
          const target = byId.get(option[0]);
          return target && (target.suit === 'flood' || target.suit === 'flame');
        }).length;
        const targetCombos = bookValidCount * copyOptions.length + bookNotTargetCount * copyFloodOrFlame;
        const otherCount = productOptionCounts(nonIsland, new Set([BOOK_OF_CHANGES, candidate.id]));
        islandTargetPaths += targetCombos * otherCount;
        continue;
      }

      if (candidate.id === 'FR53') {
        const doppelEntry = entryById.get('FR53');
        if (!doppelEntry) {
          continue;
        }
        const doppelOptions = doppelEntry.options;
        const doppelFloodOrFlame = doppelOptions.filter((option) => {
          if (!Array.isArray(option) || !option[0]) {
            return false;
          }
          const target = byId.get(option[0]);
          return target && (target.suit === 'flood' || target.suit === 'flame');
        }).length;
        const targetCombos = bookValidCount * doppelOptions.length + bookNotTargetCount * doppelFloodOrFlame;
        const otherCount = productOptionCounts(nonIsland, new Set([BOOK_OF_CHANGES, 'FR53']));
        islandTargetPaths += targetCombos * otherCount;
        continue;
      }

      const rawValid = rawSuit === 'flood' || rawSuit === 'flame';
      const validBookChoices = bookValidCount + (rawValid ? bookNotTargetCount : 0);
      const otherCount = productOptionCounts(nonIsland, new Set([BOOK_OF_CHANGES]));
      islandTargetPaths += validBookChoices * otherCount;
    }

    plan.totalCombos = nonIslandTotal + islandTargetPaths;
    return plan;
  }

  function chooseOptimizationStrategy(plan) {
    return plan.totalCombos > AUTO_OPTIMIZE_LIMIT ? 'beam' : 'exact';
  }

  function executeOptimization(plan, strategy, signature) {
    if (strategy === 'beam') {
      startBeamOptimization(plan, signature);
    } else {
      startAsyncOptimization(plan, signature);
    }
  }

  function effectiveSuitWithActions(candidate, actionById, handCards) {
    let suit = candidate.card ? candidate.card.suit : candidate.suit;

    if (['FR51', 'FR52', 'CH22', 'CH23'].includes(candidate.id)) {
      const action = actionById.get(candidate.id);
      if (Array.isArray(action) && action[0]) {
        const target = byId.get(action[0]);
        if (target) {
          suit = target.suit;
        }
      }
    } else if (candidate.id === 'FR53') {
      const action = actionById.get('FR53');
      if (Array.isArray(action) && action[0]) {
        const target = handCards.find((other) => other.id === action[0]);
        if (target) {
          suit = target.card ? target.card.suit : target.suit;
        }
      }
    }

    const bookAction = actionById.get(BOOK_OF_CHANGES);
    if (
      Array.isArray(bookAction) &&
      bookAction[0] === candidate.id &&
      bookAction[1]
    ) {
      suit = bookAction[1];
    }

    return suit;
  }

  function islandOptionsForCombo(entries, combo, handCards) {
    const actionById = new Map();
    for (let i = 0; i < entries.length; i += 1) {
      if (entries[i].id !== 'FR09') {
        actionById.set(entries[i].id, combo[i]);
      }
    }

    const targets = handCards.filter((candidate) => {
      if (candidate.id === 'FR09' || candidate.id === BOOK_OF_CHANGES) {
        return false;
      }
      if (candidate.id === 'FR55') {
        return true;
      }
      const suit = effectiveSuitWithActions(candidate, actionById, handCards);
      return suit === 'flood' || suit === 'flame';
    });

    return [undefined, ...targets.map((candidate) => [candidate.id])];
  }

  function optionsForEntry(entries, index, combo, handCards) {
    if (entries[index].id === 'FR09') {
      return islandOptionsForCombo(entries, combo, handCards);
    }
    return entries[index].options;
  }

  function* enumerateCombos(entries, handCards) {
    const combo = new Array(entries.length);

    function* search(index) {
      if (index === entries.length) {
        yield combo.slice();
        return;
      }
      const options = optionsForEntry(entries, index, combo, handCards);
      for (const option of options) {
        combo[index] = option;
        yield* search(index + 1);
      }
    }

    yield* search(0);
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

  function startAsyncOptimization({ entries, handCards }, signature) {
    const iterator = enumerateCombos(entries, handCards);
    let bestScore = -Infinity;
    let bestCombo = null;

    const finish = () => {
      activeOptimization = null;
      optimizing = false;
      applyBestCombo(entries, bestCombo);
      render();
      showOptimizationToast('exact');
    };

    const processChunk = () => {
      if (!activeOptimization || activeOptimization.signature !== signature) {
        return;
      }

      const start = nowMs();
      while (nowMs() - start < AUTO_CHUNK_BUDGET_MS) {
        const next = iterator.next();
        if (next.done) {
          finish();
          return;
        }
        const score = evaluateCombo(entries, next.value);
        if (score > bestScore) {
          bestScore = score;
          bestCombo = next.value;
        }
      }

      activeOptimization.timer = scheduleYield(processChunk);
    };

    activeOptimization = { signature, timer: null };
    optimizing = true;
    activeOptimization.timer = scheduleYield(processChunk);
  }

  function optionEnablerCount(entryId, option, requirements) {
    if (!option) {
      return 0;
    }
    if (entryId === BOOK_OF_CHANGES) {
      const target = byId.get(option[0]);
      if (!target) {
        return 0;
      }
      return ['FR51', 'FR52', 'CH22', 'CH23', 'FR53'].includes(target.id) ||
        requirements.referencedNames.has(target.name) ||
        requirements.requiredSuits.has(option[1])
        ? 1
        : 0;
    }
    if (entryId === 'FR09') {
      return 0;
    }
    const target = byId.get(option[0]);
    if (!target) {
      return 0;
    }
    if (entryId === 'FR53') {
      return requirements.referencedNames.has(target.name) ? 1 : 0;
    }
    return requirements.requiredSuits.has(target.suit) ||
      requirements.referencedNames.has(target.name)
      ? 1
      : 0;
  }

  function comboEnablerCount(entries, combo, requirements) {
    let total = 0;
    for (let i = 0; i < entries.length; i += 1) {
      total += optionEnablerCount(entries[i].id, combo[i], requirements);
    }
    return total;
  }

  function beamOptionSignature(entryId, option, requirements) {
    if (!option) {
      return `${entryId}:none`;
    }
    if (entryId === BOOK_OF_CHANGES) {
      return `B:${option[0]}:${option[1]}`;
    }
    if (entryId === 'FR09' || entryId === 'FR53') {
      return `${entryId}:${option[0]}`;
    }
    const target = byId.get(option[0]);
    if (!target) {
      return `${entryId}:?`;
    }
    return `${entryId}:${target.suit}:${requirements.referencedNames.has(target.name) ? target.name : 'generic'}`;
  }

  function beamSignature(entries, combo, requirements) {
    return combo
      .map((option, index) => beamOptionSignature(entries[index].id, option, requirements))
      .join('|');
  }

  function startBeamOptimization(plan, signature) {
    const { handCards, requirements } = plan;
    const entries = plan.entries
      .filter((entry) => entry.id !== 'FR09')
      .sort(
        (a, b) =>
          b.options.length - a.options.length ||
          (BEAM_TIE_ORDER.get(a.id) ?? 99) - (BEAM_TIE_ORDER.get(b.id) ?? 99)
      );
    const islandEntry = plan.entries.find((entry) => entry.id === 'FR09');
    if (islandEntry) {
      entries.push(islandEntry);
    }
    if (!entries.length) {
      return;
    }

    const totalEntries = entries.length;
    const islandIndex = entries.findIndex((entry) => entry.id === 'FR09');

    const createBeamRunner = (useIslandLookahead) => {
      let beam = [[]];
      let index = 0;
      let prefixIndex = 0;
      let optionIndex = 0;
      let prefixOptions = null;
      let candidates = [];

      const finishEntry = () => {
        const ranked = candidates
          .map((candidate) => ({
            combo: candidate.combo,
            score: candidate.score,
            enablers: comboEnablerCount(entries, candidate.combo, requirements),
            signature: beamSignature(entries, candidate.combo, requirements),
          }))
          .sort((a, b) => b.score - a.score || b.enablers - a.enablers);

        const chosen = [];
        const chosenSet = new Set();
        const seenSignatures = new Set();
        for (const candidate of ranked) {
          if (seenSignatures.has(candidate.signature)) {
            continue;
          }
          seenSignatures.add(candidate.signature);
          chosen.push(candidate);
          chosenSet.add(candidate);
          if (chosen.length >= BEAM_WIDTH) {
            break;
          }
        }
        if (chosen.length < BEAM_WIDTH) {
          for (const candidate of ranked) {
            if (chosenSet.has(candidate)) {
              continue;
            }
            chosen.push(candidate);
            chosenSet.add(candidate);
            if (chosen.length >= BEAM_WIDTH) {
              break;
            }
          }
        }

        beam = chosen.map((candidate) => candidate.combo.slice(0, index + 1));
        candidates = [];
        index += 1;
        prefixIndex = 0;
        optionIndex = 0;
        prefixOptions = null;
        return index >= totalEntries;
      };

      const process = (deadline) => {
        while (nowMs() < deadline) {
          if (prefixIndex >= beam.length) {
            if (finishEntry()) {
              return true;
            }
            continue;
          }

          const prefix = beam[prefixIndex];
          if (!prefixOptions) {
            const comboForOptions = new Array(totalEntries).fill(undefined);
            for (let i = 0; i < prefix.length; i += 1) {
              comboForOptions[i] = prefix[i];
            }
            prefixOptions = optionsForEntry(entries, index, comboForOptions, handCards);
          }

          const option = prefixOptions[optionIndex];
          const partial = prefix.concat([option]);
          const combo = new Array(totalEntries).fill(undefined);
          for (let i = 0; i < partial.length; i += 1) {
            combo[i] = partial[i];
          }

          let score;
          if (useIslandLookahead && islandIndex >= 0 && index < islandIndex) {
            score = -Infinity;
            const islandOptions = islandOptionsForCombo(entries, combo, handCards);
            for (const islandOption of islandOptions) {
              combo[islandIndex] = islandOption;
              score = Math.max(score, evaluateCombo(entries, combo));
            }
            combo[islandIndex] = undefined;
          } else {
            score = evaluateCombo(entries, combo);
          }

          candidates.push({ combo, score });
          optionIndex += 1;
          if (optionIndex >= prefixOptions.length) {
            optionIndex = 0;
            prefixIndex += 1;
            prefixOptions = null;
          }
        }

        if (prefixIndex >= beam.length && finishEntry()) {
          return true;
        }
        return index >= totalEntries;
      };

      const finalize = () => {
        let bestCombo = beam[0];
        let bestScore = evaluateCombo(entries, bestCombo);
        for (let i = 1; i < beam.length; i += 1) {
          const score = evaluateCombo(entries, beam[i]);
          if (score > bestScore) {
            bestScore = score;
            bestCombo = beam[i];
          }
        }
        return { combo: bestCombo, score: bestScore };
      };

      return { process, finalize };
    };

    const runners = [createBeamRunner(true), createBeamRunner(false)];
    let runnerIndex = 0;
    let bestScore = -Infinity;
    let bestCombo = null;

    const finishAll = () => {
      activeOptimization = null;
      optimizing = false;
      applyBestCombo(entries, bestCombo);
      render();
      showOptimizationToast('beam');
    };

    const processChunk = () => {
      if (!activeOptimization || activeOptimization.signature !== signature) {
        return;
      }

      const deadline = nowMs() + AUTO_CHUNK_BUDGET_MS;
      while (runnerIndex < runners.length) {
        const runner = runners[runnerIndex];
        const done = runner.process(deadline);
        if (!done) {
          break;
        }
        const result = runner.finalize();
        if (result.score > bestScore) {
          bestScore = result.score;
          bestCombo = result.combo;
        }
        runnerIndex += 1;
        if (nowMs() >= deadline) {
          break;
        }
      }

      if (runnerIndex >= runners.length) {
        finishAll();
        return;
      }
      activeOptimization.timer = scheduleYield(processChunk);
    };

    activeOptimization = { signature, timer: null };
    optimizing = true;
    activeOptimization.timer = scheduleYield(processChunk);
  }

  function optimizeInputActions(signature) {
    const plan = pruneOptimizationOptions();
    if (!plan.entries.length) {
      return needsDiscardSelection() ? 'warning' : null;
    }

    finalizeOptimizationPaths(plan);
    const strategy = chooseOptimizationStrategy(plan);
    executeOptimization(plan, strategy, signature);
    return null;
  }

  function showOptimizationToast(mode) {
    const notes = [];

    if (mode === 'beam') {
      notes.push('Too many combos, max not guaranteed.');
    }
    if (needsDiscardSelection()) {
      notes.push('Discard area still empty.');
    }
    els.toastTitle.textContent = 'Options optimized.';
    els.toastNote.textContent = notes.join('\n');
    els.toastNote.hidden = !notes.length;
    clearTimeout(toastTimer);
    clearTimeout(toastHideTimer);
    toastTimer = null;
    toastHideTimer = null;
    els.toast.hidden = false;
    els.toast.classList.remove('is-visible');
    void els.toast.offsetWidth;
    els.toast.classList.add('is-visible');
    toastTimer = setTimeout(() => {
      toastTimer = null;
      hideToast(true);
    }, TOAST_DURATION);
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

  function inlineAction(label, selectMarkup, cardId) {
    const actionFor = cardId ? ` data-action-for="${cardId}"` : '';
    return `<span class="inline-action"${actionFor}><span class="action-label">${label}</span>${selectMarkup}</span>`;
  }

  function targetActionMarkup(card, choices, label, dataAttribute, placeholder, locked) {
    const currentId = Array.isArray(card.actionData) ? card.actionData[0] : '';

    return inlineAction(
      label,
      `<select ${dataAttribute}="${card.id}"${locked ? ' disabled' : ''}>
        <option value="">${placeholder}</option>
        ${optionsMarkup(choices, currentId)}
      </select>`,
      card.id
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

  function effectiveCardSuit(candidate, selected) {
    let suit = candidate.card ? candidate.card.suit : candidate.suit;

    if (['FR51', 'FR52', 'CH22', 'CH23'].includes(candidate.id)) {
      const action = candidate.actionData;
      if (Array.isArray(action) && action[0]) {
        const target = byId.get(action[0]);
        if (target) {
          suit = target.suit;
        }
      }
    } else if (candidate.id === 'FR53') {
      const action = candidate.actionData;
      if (Array.isArray(action) && action[0]) {
        const target = selected.find((other) => other.id === action[0]);
        if (target) {
          suit = target.card ? target.card.suit : target.suit;
        }
      }
    }

    const book = selected.find((other) => other.id === BOOK_OF_CHANGES);
    if (
      book &&
      Array.isArray(book.actionData) &&
      book.actionData.length >= 2 &&
      book.actionData[0] === candidate.id &&
      book.actionData[1]
    ) {
      suit = book.actionData[1];
    }

    return suit;
  }

  function islandActionMarkup(card, selected, locked) {
    const ids = new Set(
      selected
        .filter(
          (candidate) =>
            candidate.id !== card.id &&
            (candidate.id === 'FR55' ||
              effectiveCardSuit(candidate, selected) === 'flood' ||
              effectiveCardSuit(candidate, selected) === 'flame')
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
    const target = state.cardId ? selected.find((candidate) => candidate.id === state.cardId) : null;
    const excludedSuit = target ? (target.card ? target.card.suit : target.suit) : null;

    const targetSelect = `<select id="book-card-select" data-book-card${locked ? ' disabled' : ''}>
      <option value="">Card…</option>
      ${optionsMarkup(choices, state.cardId)}
    </select>`;

    const suitSelect = `<select id="book-suit-select" data-book-suit${locked ? ' disabled' : ''}>
      <option value="">Suit…</option>
      ${regularSuits
        .filter((suit) => suit !== excludedSuit)
        .map(
          (suit) =>
            `<option value="${suit}"${suit === state.suit ? ' selected' : ''}>${escapeHtml(suitLabel(suit))}</option>`
        )
        .join('')}
    </select>`;

    return `
      <span class="inline-action book-action" data-action-for="${card.id}">
        <span class="action-label">Change</span>
        ${targetSelect}
        <span class="action-label">to</span>
        ${suitSelect}
      </span>
    `;
  }

  function angelActionMarkup(card, selected, locked) {
    const ids = new Set(selected.filter((candidate) => candidate.id !== card.id).map((candidate) => candidate.id));
    const choices = choicesFromIds(ids);
    return targetActionMarkup(card, choices, 'Protect', 'data-angel-card', 'Choose card…', locked);
  }

  function actionMarkup(card, baseCard, selected, locked, showActions) {
    if (!showActions) {
      return '';
    }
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
    return '';
  }

  function pillMarkup(card, options) {
    const {
      isSelected = false,
      canAdd,
      extraClass = '',
      pressed = isSelected,
      actionLabel = isSelected ? 'Remove' : 'Add',
      points,
    } = options;

    const selectedClass = isSelected ? ' is-selected' : '';
    const showPoints = points === '…' || (typeof points === 'number' && Number.isFinite(points));
    const pointsText = showPoints
      ? `<span class="pill-points">${points === '…' ? '…' : points}</span>`
      : '';
    const pointsLabel = showPoints && points !== '…' ? `, ${points} points` : '';

    return `
      <button
        type="button"
        class="pill${selectedClass}${extraClass ? ` ${extraClass}` : ''}"
        data-card-id="${card.id}"
        style="--suit-dark:${suitDark(card.suit)}"
        aria-pressed="${pressed}"
        aria-disabled="${canAdd ? 'false' : 'true'}"
        aria-label="${escapeHtml(actionLabel)} ${escapeHtml(card.name)}${escapeHtml(pointsLabel)}"
        ${canAdd ? '' : 'tabindex="-1"'}
      >
        <span class="pill-name">${escapeHtml(card.name)}${pointsText}</span>
      </button>
    `;
  }

  function handCardMarkup(card, selectedMap, handCards, locked, showActions, loading) {
    const selectedCard = selectedMap.get(card.id);
    const isSelected = Boolean(selectedCard);
    const canAdd = isSelected || hand._canAdd(card);

    const button = pillMarkup(card, {
      isSelected,
      canAdd,
      points: isSelected ? (loading ? '…' : selectedCard.points()) : undefined,
    });
    const action = isSelected ? actionMarkup(selectedCard, card, handCards, locked, showActions) : '';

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

  function renderCatalog(selected, handCards, locked, showActions, loading) {
    const selectedMap = new Map(selected.map((card) => [card.id, card]));

    els.categories.innerHTML = regularSuits
      .map((suit) => {
        const pills = regularCardsBySuit
          .get(suit)
          .map((card) => handCardMarkup(card, selectedMap, handCards, locked, showActions, loading))
          .join('');

        return categoryMarkup(suit, pills, 'catalog');
      })
      .join('');
  }

  function renderCursedItems(selected, handCards, locked, showActions, loading) {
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
      .map((card) => handCardMarkup(card, selectedMap, handCards, locked, showActions, loading))
      .join('');

    els.cursedCategories.innerHTML = `<div class="pills" role="group" aria-label="Cursed items">${pills}</div>`;
  }

  function hasDiscardReader() {
    return selectedCards().some((card) => card.referencesDiscardArea);
  }

  function needsDiscardSelection() {
    return discard.size() === 0 && hasDiscardReader();
  }

  function renderDiscard() {
    const withSuits = els.expansions.value === 'suits' || els.expansions.value === 'both';
    const enabled = withSuits && hasDiscardReader();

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

  function updateHeader(score, loading = false) {
    if (loading) {
      els.score.textContent = '…';
      els.score.classList.remove('is-negative');
    } else {
      setScoreDisplay(score);
    }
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
    if (bookDraft.cardId && bookDraft.suit) {
      const target = selected.find((card) => card.id === bookDraft.cardId);
      if (target && target.card && bookDraft.suit === target.card.suit) {
        bookDraft.suit = '';
      }
    }
  }

  function trimOverfullHand() {
    while (hand.size() > hand.limit()) {
      const cards = hand.cards();
      const last = cards[cards.length - 1];
      if (!last) {
        break;
      }
      hand.deleteCardById(last.id);
      if (last.id === BOOK_OF_CHANGES) {
        resetBookDraft();
      }
    }
  }

  function loadDiscardFromString(value) {
    for (const rawId of value.split(',')) {
      if (discard.size() >= MAX_DISCARD_SIZE) {
        break;
      }
      const cardId = cardIdFromNumberToken(rawId);
      const card = cardId ? byId.get(cardId) : null;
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
    const code = String(value == null ? '' : value).trim().toLowerCase();
    if (code === 'b' || code === 'c' || code === 'core') return 'core';
    if (code === 's' || code === 'suits') return 'suits';
    if (code === 'i' || code === 'items') return 'items';
    if (code === 'a' || code === 'both' || code === 'all') return 'both';
    return null;
  }

  function expansionParamForMode(mode) {
    if (mode === 'items') return 'i';
    if (mode === 'suits') return 's';
    if (mode === 'both') return 'a';
    return 'b';
  }

  function parseCardCodes(value) {
    return String(value)
      .replace(/\D/g, ' ')
      .split(' ')
      .filter(Boolean)
      .map(Number)
      .filter((number) => number >= 1 && number <= PHYSICAL_CARD_IDS.length);
  }

  function resolveActiveCardId(id) {
    if (byId.has(id)) {
      return id;
    }
    const replacement = ACTIVE_REPLACEMENTS[id];
    return replacement && byId.has(replacement) ? replacement : null;
  }

  function loadCodes(value) {
    const numbers = parseCardCodes(value);
    if (!numbers.length) {
      return;
    }

    const ids = numbers
      .map((number) => resolveActiveCardId(PHYSICAL_CARD_IDS[number - 1]))
      .filter(Boolean);
    if (!ids.length) {
      return;
    }

    for (const id of ids) {
      addCardSelection(id);
    }
    render();
  }

  function loadStateFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const rawMode = params.get('m');
    const rawPlayerCount = params.get('p');
    const modeText = rawMode == null ? '' : rawMode.trim();
    const playerCountText = rawPlayerCount == null ? '' : rawPlayerCount.trim();
    const parsedMode = expansionModeFromParam(rawMode);
    const mode = parsedMode || 'core';
    const playerCountValue = Number(playerCountText);
    const hasValidPlayerCount =
      playerCountText !== '' &&
      Number.isInteger(playerCountValue) &&
      playerCountValue >= 2 &&
      playerCountValue <= 6;

    needsInitialSettings = modeText === '' || playerCountText === '';

    els.expansions.value = mode;
    applyExpansionMode(mode);

    window.playerCount = hasValidPlayerCount ? playerCountValue : DEFAULT_PLAYER_COUNT;
    if (els.playerCount) {
      els.playerCount.value = String(window.playerCount);
    }

    clearAllState();

    if (params.has('c') || params.has('i')) {
      // Load items first: Portal raises the hand limit for regular cards in c.
      const itemsParam = params.get('i') || '';
      if (itemsParam) {
        for (const rawId of itemsParam.split(',')) {
          const cardId = cardIdFromNumberToken(rawId);
          const card = cardId ? byId.get(cardId) : null;
          if (card && card.cursedItem) {
            hand.addCard(card);
          }
        }
      }

      const cardsParam = params.get('c') || '';
      if (cardsParam) {
        for (const rawEntry of cardsParam.split(',')) {
          if (!rawEntry) continue;
          const cardId = cardIdFromNumberToken(rawEntry);
          const card = cardId ? byId.get(cardId) : null;
          if (card && !card.cursedItem) {
            hand.addCard(card);
          }
        }
      }
    }

    const discardParam = params.get('d') || '';
    if (discardParam && (mode === 'suits' || mode === 'both')) {
      loadDiscardFromString(discardParam);
    }
  }

  function updateUrl() {
    const params = [];
    const mode = els.expansions.value;
    const handCards = selectedCards();
    const itemIds = hand.faceDownCursedItems().map((card) => card.id);
    const discardIds = discard.cards().map((card) => card.id);

    params.push(`m=${expansionParamForMode(mode)}`);
    params.push(`p=${Number(window.playerCount)}`);

    if (handCards.length) {
      const codes = handCards.map((card) => cardNumberForId(card.id)).filter(Boolean);
      if (codes.length) {
        params.push(`c=${codes.join(',')}`);
      }
    }

    if (itemIds.length) {
      const codes = itemIds.map((id) => cardNumberForId(id)).filter(Boolean);
      if (codes.length) {
        params.push(`i=${codes.join(',')}`);
      }
    }

    if ((mode === 'suits' || mode === 'both') && discardIds.length) {
      const codes = discardIds.map((id) => cardNumberForId(id)).filter(Boolean);
      if (codes.length) {
        params.push(`d=${codes.join(',')}`);
      }
    }

    const nextSearch = params.length ? `?${params.join('&')}` : '';
    if (window.location.search === nextSearch) {
      return;
    }
    const url = new URL(window.location.href);
    url.search = nextSearch;
    try {
      window.history.replaceState(null, '', url.href);
    } catch (error) {
      // Some embedded/file contexts block history updates; scoring still works.
    }
  }

  let selectMeasureEl = null;

  function captureFocusState() {
    const active = document.activeElement;
    if (!active || !active.closest) {
      return null;
    }
    const container = active.closest('#categories, #cursed-categories, #discard-categories');
    if (!container) {
      return null;
    }

    let selector = null;
    if (active.classList.contains('pill') && active.dataset.cardId) {
      selector = `[data-card-id="${active.dataset.cardId}"]`;
    } else if (active.tagName === 'SELECT') {
      for (const key of ['copyCard', 'doppelCard', 'islandCard', 'angelCard', 'bookCard', 'bookSuit', 'playerCountCard']) {
        if (key in active.dataset) {
          const attr = key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
          const value = active.dataset[key];
          selector = value ? `select[data-${attr}="${value}"]` : `select[data-${attr}]`;
          break;
        }
      }
    }

    if (!selector) {
      return null;
    }
    return { containerId: container.id, selector };
  }

  function restoreFocusState(state) {
    if (!state) {
      return;
    }
    const container = document.getElementById(state.containerId);
    const target = container && container.querySelector(state.selector);
    if (target && !target.disabled) {
      try {
        target.focus({ preventScroll: true });
      } catch (error) {
        target.focus();
      }
    }
  }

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

    const widths = [];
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
      widths.push([select, Math.ceil(textWidth + paddingLeft + paddingRight + borderLeft + borderRight)]);
    }

    for (const [select, width] of widths) {
      select.style.width = `${width}px`;
    }
  }

  function hideCardDetail() {
    if (!detailHoverPill && els.cardDetail.hidden) {
      return;
    }
    detailHoverPill = null;
    els.cardDetail.hidden = true;
  }

  function showCardDetail(cardId, pill) {
    const card = byId.get(cardId);
    if (!card) {
      return;
    }

    const detail = window.CARD_DETAILS && window.CARD_DETAILS[cardId];
    const shownPoints = card.strength;

    els.cardDetailTitle.textContent = '';
    const nameText = document.createElement('span');
    nameText.textContent = card.name;
    const pointsBadge = document.createElement('span');
    pointsBadge.className = 'detail-points';
    pointsBadge.textContent = String(shownPoints);
    pointsBadge.style.setProperty('--suit-dark', suitDark(card.suit));
    els.cardDetailTitle.append(nameText, pointsBadge);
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
    const pageStyle = els.page ? window.getComputedStyle(els.page) : null;
    const margin = pageStyle ? parseFloat(pageStyle.paddingLeft) || 8 : 8;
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

  function renderStructureKey() {
    return [
      els.expansions.value,
      hand.cards().map((card) => card.id).join(','),
      hand.faceDownCursedItems().map((card) => card.id).join(','),
      discard.cards().map((card) => card.id).join(','),
    ].join('|');
  }

  function refreshSelectedPoints(selected, loading = false) {
    for (const card of selected) {
      const container = card.cursedItem ? els.cursedCategories : els.categories;
      const pill = container.querySelector(`[data-card-id="${card.id}"]`);
      if (!pill) {
        continue;
      }
      const points = loading ? '…' : card.points();
      const badge = pill.querySelector('.pill-points');
      if (badge) {
        badge.textContent = String(points);
      }
      pill.setAttribute(
        'aria-label',
        loading ? `Remove ${card.name}` : `Remove ${card.name}, ${points} points`
      );
    }
  }

  function refreshActionControls(selected, handCards, locked, showActions) {
    for (const card of selected) {
      const baseCard = byId.get(card.id);
      if (!baseCard) {
        continue;
      }
      const container = card.cursedItem ? els.cursedCategories : els.categories;
      const oldAction = container.querySelector(`[data-action-for="${card.id}"]`);
      const markup = actionMarkup(card, baseCard, handCards, locked, showActions);

      if (markup) {
        const template = document.createElement('div');
        template.innerHTML = markup.trim();
        const newAction = template.firstElementChild;
        if (oldAction) {
          oldAction.replaceWith(newAction);
        } else {
          const pill = container.querySelector(`[data-card-id="${card.id}"]`);
          if (pill) {
            pill.insertAdjacentElement('afterend', newAction);
          }
        }
      } else if (oldAction) {
        oldAction.remove();
      }
    }
  }

  function updateSettings() {
    els.playerCount.value = String(window.playerCount);
  }

  function render() {
    trimOverfullHand();
    const focusState = captureFocusState();
    const isFull = hand.size() >= hand.limit();

    let toastMode = null;
    if (isFull) {
      const signature = autoStateSignature();
      if (signature !== lastAutoSignature) {
        cancelOptimization();
        lastAutoSignature = signature;
        toastMode = optimizeInputActions(signature);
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
    updateSettings();
    updateHeader(score, optimizing);

    const structureKey = renderStructureKey();
    if (structureKey !== lastRenderStructure) {
      lastRenderStructure = structureKey;
      renderCatalog(selected, handCards, inputsLocked, isFull, optimizing);
      renderCursedItems(selected, handCards, inputsLocked, isFull, optimizing);
      renderDiscard();
    } else {
      refreshSelectedPoints(selected, optimizing);
      refreshActionControls(selected, handCards, inputsLocked, isFull);
    }

    fitInlineSelects();
    restoreFocusState(focusState);
    document.body.classList.toggle('is-optimizing', optimizing);
    updateUrl();
    if (toastMode) {
      showOptimizationToast(toastMode);
    }
  }

  function resetBookDraft() {
    bookDraft = { cardId: '', suit: '' };
  }

  function clearAllState() {
    hand.clear();
    discard.clear();
    resetBookDraft();
    lastRenderStructure = null;
  }

  function addCardSelection(cardId) {
    if (hand.getCardById(cardId)) {
      return false;
    }

    const card = byId.get(cardId);
    if (!card || !hand.addCard(card)) {
      return false;
    }

    if (discard.containsId(cardId)) {
      discard.deleteCardById(cardId);
    }
    trimOverfullHand();
    return true;
  }

  function toggleCardSelection(cardId) {
    const existing = hand.getCardById(cardId);

    if (existing) {
      hand.deleteCardById(cardId);
      if (cardId === BOOK_OF_CHANGES) {
        resetBookDraft();
      }
      trimOverfullHand();
      return;
    }

    addCardSelection(cardId);
  }

  function addOrRemoveCard(cardId) {
    toggleCardSelection(cardId);
    render();
  }

  function setExpansions(value) {
    els.expansions.value = value;
    applyExpansionMode(value);
    syncStateToActiveDeck();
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

    if ('playerCount' in select.dataset) {
      const count = Number(select.value);
      if (Number.isInteger(count) && count >= 2 && count <= 6) {
        window.playerCount = count;
        render();
      }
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

      const target = next.cardId ? hand.getCardById(next.cardId) : null;
      if (target && next.suit === target.card.suit) {
        next.suit = '';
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

  els.playerCount.addEventListener('change', () => {
    const count = Number(els.playerCount.value);
    if (Number.isInteger(count) && count >= 2 && count <= 6) {
      window.playerCount = count;
      render();
    }
  });

  let settingsPreviousFocus = null;

  const openSettings = () => {
    if (!els.settingsDialog.hidden) {
      return;
    }
    hideCardDetail();
    settingsPreviousFocus = document.activeElement;
    activateModal(els.settingsDialog);
    els.settingsDialog.hidden = false;
    els.settingsClose.focus({ preventScroll: true });
  };
  const closeSettings = () => {
    if (els.settingsDialog.hidden) {
      return;
    }
    els.settingsDialog.hidden = true;
    deactivateModal(els.settingsDialog);
    if (
      settingsPreviousFocus &&
      typeof settingsPreviousFocus.focus === 'function' &&
      document.contains(settingsPreviousFocus)
    ) {
      settingsPreviousFocus.focus({ preventScroll: true });
    }
    settingsPreviousFocus = null;
  };
  els.settings.addEventListener('click', openSettings);
  els.settingsClose.addEventListener('click', closeSettings);
  els.settingsDialog.addEventListener('pointerdown', (event) => {
    if (event.target === els.settingsDialog) {
      closeSettings();
    }
  });
  els.settingsDialog.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') {
      trapModalTab(event, els.settingsDialog);
    }
  });

  els.codes.addEventListener('click', async () => {
    if (!els.cardsDialog || typeof els.cardsDialog.open !== 'function') {
      return;
    }
    const input = await els.cardsDialog.open();
    if (input === null) {
      return;
    }
    loadCodes(input);
  });

  els.reset.addEventListener('click', async () => {
    if (!els.resetDialog || typeof els.resetDialog.open !== 'function') {
      return;
    }
    const confirmed = await els.resetDialog.open();
    if (!confirmed) {
      return;
    }
    clearAllState();
    render();
  });

  const detailContainers = [els.categories, els.cursedCategories, els.discardCategories];
  let pressState = null;
  let hoverState = null;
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

  function clearHoverTimer() {
    if (hoverState) {
      clearTimeout(hoverState.timer);
      hoverState = null;
    }
  }

  function startHoverDetail(pill) {
    if ((hoverState && hoverState.pill === pill) || detailHoverPill === pill) {
      return;
    }

    clearHoverTimer();
    if (detailHoverPill && detailHoverPill !== pill) {
      hideCardDetail();
    }

    const timer = setTimeout(() => {
      if (!hoverState || hoverState.pill !== pill) {
        return;
      }
      hoverState = null;
      if (!document.contains(pill) || !byId.has(pill.dataset.cardId)) {
        return;
      }
      detailHoverPill = pill;
      showCardDetail(pill.dataset.cardId, pill);
    }, DETAIL_DELAY);

    hoverState = { pill, timer };
  }

  document.addEventListener(
    'pointerover',
    (event) => {
      const pill = findDetailPill(event.target);
      if (!pill) {
        return;
      }
      if (event.relatedTarget && pill.contains(event.relatedTarget)) {
        return;
      }
      startHoverDetail(pill);
    },
    true
  );

  document.addEventListener(
    'pointerout',
    (event) => {
      const pill = findDetailPill(event.target);
      if (!pill) {
        return;
      }
      if (event.relatedTarget && pill.contains(event.relatedTarget)) {
        return;
      }
      if (hoverState && hoverState.pill === pill) {
        clearHoverTimer();
      }
      if (detailHoverPill === pill) {
        hideCardDetail();
      }
    },
    true
  );

  document.addEventListener(
    'pointerdown',
    (event) => {
      clearHoverTimer();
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
      }, DETAIL_DELAY);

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
  document.addEventListener(
    'pointercancel',
    () => {
      clearPressTimer();
      clearHoverTimer();
    },
    true
  );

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
    if (findDetailPill(event.target)) {
      event.preventDefault();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      clearPressTimer();
      clearHoverTimer();
      hideCardDetail();
      if (!els.settingsDialog.hidden) {
        closeSettings();
      }
    }
  });

  document.addEventListener(
    'scroll',
    () => {
      if (!pressState && !hoverState && !detailHoverPill && els.cardDetail.hidden) {
        return;
      }
      clearPressTimer();
      clearHoverTimer();
      hideCardDetail();
    },
    { capture: true, passive: true }
  );

  window.addEventListener('resize', () => {
    clearPressTimer();
    clearHoverTimer();
    hideCardDetail();
    syncTopbarHeight();
  });

  if (els.topbar && 'ResizeObserver' in window) {
    new ResizeObserver(syncTopbarHeight).observe(els.topbar);
  }

  syncTopbarHeight();
  loadStateFromUrl();
  render();
  if (needsInitialSettings) {
    openSettings();
  }
})();

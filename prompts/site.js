(() => {
  const GAMES = [
    { name: 'Herd Mentality', slug: 'herd_mentality', file: 'herd_mentality.txt' },
    { name: 'Ito', slug: 'ito', file: 'ito.txt' },
    { name: 'Just One', slug: 'just_one', file: 'just_one.txt' },
    { name: 'So Clover', slug: 'so_clover', file: 'so_clover.txt' },
  ];

  function shuffle(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  function init() {
    const state = new Map();

    async function loadGame(game) {
      if (state.has(game.name)) return state.get(game.name);

      const response = await fetch(`data/${game.file}`);
      if (!response.ok) throw new Error(`Could not load ${game.file}: ${response.status}`);

      const prompts = (await response.text())
        .split(/\r?\n/)
        .map((prompt) => prompt.trim())
        .filter(Boolean);
      if (!prompts.length) throw new Error(`No prompts found in ${game.file}`);

      const deck = { prompts: shuffle(prompts), index: 0 };
      state.set(game.name, deck);
      return deck;
    }

    function getNextPrompt(game) {
      const deck = state.get(game.name);
      const prompt = deck.prompts[deck.index];
      deck.index += 1;
      if (deck.index >= deck.prompts.length) deck.index = 0;
      return prompt;
    }

    const container = document.getElementById('gameBtns');
    const modal = new bootstrap.Modal(document.getElementById('promptModal'));
    const promptText = document.getElementById('promptText');
    const promptNextBtn = document.getElementById('promptNextBtn');
    const promptExitBtn = document.getElementById('promptExitBtn');
    const root = document.documentElement;
    let currentGame = null;
    let revealed = false;

    function revealPage() {
      if (revealed) return;
      revealed = true;
      root.classList.remove('loading');
    }

    function updateUrl(slug) {
      const url = new URL(window.location.href);
      if (slug) url.searchParams.set('g', slug);
      else url.searchParams.delete('g');
      history.replaceState(null, '', url);
    }

    async function openGame(game, btn) {
      currentGame = game;
      if (btn) btn.disabled = true;
      try {
        await loadGame(game);
        if (currentGame !== game) return;
        promptText.textContent = getNextPrompt(game);
        updateUrl(game.slug);
        modal.show();
      } catch (error) {
        console.error('Failed to load prompts:', error);
        if (currentGame === game) {
          revealPage();
          alert(`Failed to load prompts for ${game.name}.`);
        }
      } finally {
        if (btn) btn.disabled = false;
      }
    }

    const buttons = new Map();

    for (const game of GAMES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-primary btn-lg p-3 fs-4';
      btn.textContent = game.name;
      btn.addEventListener('click', () => openGame(game, btn));
      container.appendChild(btn);
      buttons.set(game.slug, btn);
    }

    promptNextBtn.addEventListener('click', () => {
      if (currentGame) promptText.textContent = getNextPrompt(currentGame);
    });

    promptExitBtn.addEventListener('click', () => {
      window.location.href = '/prompts/';
    });

    const modalEl = document.getElementById('promptModal');
    modalEl.addEventListener('shown.bs.modal', revealPage);
    modalEl.addEventListener('hidden.bs.modal', () => {
      currentGame = null;
      updateUrl(null);
      revealPage();
    });

    const requested = new URLSearchParams(window.location.search).get('g');
    const initialGame = GAMES.find((game) => game.slug === requested);
    if (initialGame) {
      openGame(initialGame, buttons.get(initialGame.slug));
    } else {
      revealPage();
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();

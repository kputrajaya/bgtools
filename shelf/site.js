const DEFAULT_USER = 'kputrajaya';

document.addEventListener('alpine:init', () => {
  let masonryWrapper;
  let layoutFrame = null;
  const ensureArray = (value) => (value ? (Array.isArray(value) ? value : [value]) : []);
  const fetchBgg = async (endpoint, params) => {
    const query = new URLSearchParams(params);
    const response = await fetch(`/api/${endpoint}?${query}`);

    if (!response.ok) {
      const error = await response.json().catch(() => null);
      throw new Error(error?.error || `BGG request failed (${response.status})`);
    }

    return response.json();
  };
  const formatRatingCount = (count) => {
    return count.length > 3 ? Math.floor(Math.floor(count) / 1000) + 'k' : count;
  };
  const calculateBestPlayerCount = (item) => {
    const playerPoll = ensureArray(item.poll).find((poll) => poll['@_name'] === 'suggested_numplayers');
    return ensureArray(playerPoll?.results)
      .filter((result) => {
        const votes = ensureArray(result.result).reduce((acc, vote) => {
          acc[vote['@_value']] = Math.floor(vote['@_numvotes']);
          return acc;
        }, {});
        const totalVotes = (votes.Best || 0) + (votes.Recommended || 0) + (votes['Not Recommended'] || 0);
        return votes.Best >= totalVotes / 2;
      })
      .map((result) => Math.floor(result['@_numplayers']));
  };
  const getGames = async (username) => {
    const collectionObj = await fetchBgg('games', { u: username });
    return ensureArray(collectionObj?.items?.item)
      .map((item) => ({
        id: item['@_objectid'],
        image: item.image ? item.image.replace(/cf\.geekdo-images\.com/, 'ik.imagekit.io/kvn/bgg') + '?tr=w-800' : null,
        name: String(item.name['#text']),
        year: item.yearpublished,
        players: {
          min: Math.floor(item.stats['@_minplayers']),
          max: Math.floor(item.stats['@_maxplayers']),
        },
        playTime: {
          min: Math.floor(item.stats['@_minplaytime']),
          max: Math.floor(item.stats['@_maxplaytime']),
        },
        rating: Math.floor(item.stats.rating['@_value']) || null,
        ratingBgg: Math.round(parseFloat(item.stats.rating.average['@_value']) * 10) / 10,
        ratingBggCount: formatRatingCount(item.stats.rating.usersrated['@_value']),
        rank: item.stats.rating.ranks
          ? Math.floor((item.stats.rating.ranks.rank[0] || item.stats.rating.ranks.rank)['@_value']) || null
          : null,
        comment: item.comment,
        enriched: {},
      }))
      .sort((a, b) => (b.rating || 0) - (a.rating || 0) || (a.rank || 999999) - (b.rank || 999999));
  };
  const getExpansions = async (username) => {
    const collectionObj = await fetchBgg('expansions', { u: username });
    return ensureArray(collectionObj?.items?.item)
      .filter((item) => item.status['@_own'] == '1') // Filtering "own" on the API somehow results in stale data
      .map((item) => ({
        id: item['@_objectid'],
        image: item.thumbnail,
        name: String(item.name['#text']),
        year: item.yearpublished,
      }))
      .sort((a, b) => a.id - b.id);
  };
  const getThings = async (thingIds) => {
    const CHUNK_SIZE = 20;

    const chunks = [];
    for (let i = 0; i < thingIds.length; i += CHUNK_SIZE) {
      chunks.push(thingIds.slice(i, i + CHUNK_SIZE));
    }

    const results = await Promise.all(
      chunks.map(async (chunk) => {
        const chunkThingIds = chunk.join(',');
        const thingObj = await fetchBgg('details', { ids: chunkThingIds });
        const chunkResult = ensureArray(thingObj?.items?.item).map((item) => ({
          id: item['@_id'],
          parentIds: ensureArray(item.link)
            .filter((link) => link['@_type'] === 'boardgameexpansion')
            .map((link) => link['@_id']),
          reimplementsIds: ensureArray(item.link)
            .filter((link) => link['@_type'] === 'boardgameimplementation' && link['@_inbound'] === 'true')
            .map((link) => link['@_id']),
          weight: parseFloat(item.statistics.ratings.averageweight['@_value']) || null,
          playersBest: calculateBestPlayerCount(item),
        }));
        return chunkResult;
      })
    );
    return results.flat();
  };
  const relayout = () => {
    if (layoutFrame !== null) return;

    layoutFrame = requestAnimationFrame(() => {
      layoutFrame = null;
      if (!masonryWrapper) {
        masonryWrapper = new Masonry('#wrapper', {
          itemSelector: '.col-12',
          percentPosition: true,
          transitionDuration: 0,
        });
        return;
      }

      masonryWrapper.reloadItems();
      masonryWrapper.layout();
    });
  };

  document.querySelector('#wrapper').addEventListener(
    'load',
    (event) => {
      if (event.target instanceof HTMLImageElement) relayout();
    },
    true
  );

  Alpine.data('bgs', function () {
    return {
      // Constants
      ITEMS_LIMIT: 1000,
      FILTER_PLAYER_MAX: 10,

      // Data
      username: '',
      items: null,
      error: '',
      filter: { player: null, playTime: null, weight: null },
      loading: false,

      // Computed
      itemsLength() {
        return this.items?.length || 0;
      },
      itemsSliced() {
        if (!this.items) return [];

        let items = this.items;
        if (this.filter.player !== null) {
          items = items.filter(
            (item) => item.players.max >= this.filter.player && item.players.min <= this.filter.player
          );
        }
        if (this.filter.playTime !== null) {
          items = items.filter(
            (item) => item.playTime.max >= this.filter.playTime && item.playTime.max < this.filter.playTime + 60
          );
        }
        if (this.filter.weight !== null) {
          items = items.filter(
            (item) => item.enriched.weight >= this.filter.weight && item.enriched.weight < this.filter.weight + 1
          );
        }
        return items.slice(0, this.ITEMS_LIMIT);
      },
      filterPlayerOptions() {
        if (!this.items) return [];

        const counter = {};
        this.items.forEach((item) => {
          for (let i = item.players.min; i <= Math.min(item.players.max, this.FILTER_PLAYER_MAX); i++) {
            counter[i] = (counter[i] || 0) + 1;
          }
        });
        return Object.entries(counter)
          .sort(([a], [b]) => a - b)
          .map(([player, count]) => ({
            value: player,
            text: `${player < this.FILTER_PLAYER_MAX ? player : this.FILTER_PLAYER_MAX + '+'}
              (${this.formatNumber(count)})`,
          }));
      },
      filterPlayTimeOptions() {
        if (!this.items) return [];

        const durations = [180, 120, 60, 5];
        const counter = Object.fromEntries(durations.map((duration) => [duration, 0]));
        this.items.forEach((item) => {
          durations.some((duration) => {
            if (duration <= item.playTime.max) {
              counter[duration] += 1;
              return true;
            }
            return false;
          });
        });
        return Object.entries(counter).map(([minutes, count]) => ({
          value: minutes,
          text: `${minutes}m+ (${this.formatNumber(count)})`,
        }));
      },
      filterWeightOptions() {
        if (!this.items) return [];

        const counter = {};
        this.items.forEach((item) => {
          const group = Math.floor(item.enriched.weight);
          if (group) {
            counter[group] = (counter[group] || 0) + 1;
          }
        });
        return Object.entries(counter)
          .sort(([a], [b]) => a - b)
          .map(([group, count]) => ({
            value: group,
            text: `${group}+ (${this.formatNumber(count)})`,
          }));
      },

      // Method
      formatNumber(num) {
        return (num || '').toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      },
      formatCounts(nums) {
        if (!nums) return '';

        const groups = [];
        let currentStart = null;
        let lastNum = null;
        for (let i = 0; i <= nums.length; i++) {
          if (lastNum && nums[i] === lastNum + 1) {
            lastNum = nums[i];
            continue;
          }
          if (currentStart) {
            groups.push(currentStart === lastNum ? lastNum : `${currentStart}−${lastNum}`);
          }
          currentStart = lastNum = nums[i];
        }
        return groups.join(', ');
      },
      async load() {
        this.loading = true;
        this.error = '';
        try {
          const [games, expansions] = await Promise.all([getGames(this.username), getExpansions(this.username)]);
          this.items = games;
          await this.$nextTick();
          relayout();
          this.loading = false;

          await this.enrich(expansions);
          await this.$nextTick();
          relayout();
        } catch (error) {
          this.error = error.message || 'Could not load the collection.';
        } finally {
          this.loading = false;
        }
      },
      async enrich(expansions) {
        const gameLookup = Object.fromEntries(this.items.map((item) => [item.id, item]));

        const expansionIds = new Set(expansions.map((expansion) => expansion.id));
        const expansionMap = Object.fromEntries(expansions.map((expansion) => [expansion.id, expansion]));

        const things = await getThings([...expansionIds, ...Object.keys(gameLookup)]);

        const expansionsByParentId = {};
        things.forEach((thing) => {
          if (!expansionIds.has(thing.id)) return;
          ensureArray(thing.parentIds).forEach((parentId) => {
            if (!expansionsByParentId[parentId]) expansionsByParentId[parentId] = [];
            expansionsByParentId[parentId].push(expansionMap[thing.id]);
          });
        });

        const itemMap = {};
        const reimplementedToRemove = new Set();

        things.forEach((thing) => {
          if (!gameLookup[thing.id]) return;
          const entry = itemMap[thing.id] || (itemMap[thing.id] = {});
          entry.weight = thing.weight;
          entry.playersBest = thing.playersBest;
          entry.expansions = [...(expansionsByParentId[thing.id] || [])];

          ensureArray(thing.reimplementsIds).forEach((originalId) => {
            const originalGame = gameLookup[originalId];
            if (!originalGame) return;

            entry.expansions.push({
              id: originalGame.id,
              image: originalGame.image,
              name: originalGame.name,
              year: originalGame.year,
            });
            reimplementedToRemove.add(originalId);

            const originalExpansions = expansionsByParentId[originalId];
            if (originalExpansions) entry.expansions.push(...originalExpansions);
          });
        });

        this.items = this.items
          .map((item) => ({ ...item, enriched: itemMap[item.id] || {} }))
          .filter((item) => !reimplementedToRemove.has(item.id));
      },

      // Initialization
      init() {
        const params = new URLSearchParams(window.location.search);
        this.username = params.get('u') || DEFAULT_USER;
        if (this.username) {
          this.load();
        }
        this.$watch('filter', () => this.$nextTick(relayout));
      },
    };
  });
});

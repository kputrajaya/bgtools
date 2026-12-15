// Human-readable card text from the reference English messages.
window.CARD_DETAILS = Object.freeze({
  "CH01": {
    "name": "Dungeon",
    "bonus": "+10 each for the first Undead, Beast, and Artifact.\n+5 for each additional card in any of these suits and Necromancer, Warlock Lord, Demon."
  },
  "CH02": {
    "name": "Castle",
    "bonus": "+10 for the first Leader, Army, Land, and other Building.\n+5 for each additional Building."
  },
  "CH03": {
    "name": "Crypt",
    "bonus": "The sum of the base strength of all Undead.",
    "penalty": "BLANKs all Leaders."
  },
  "CH04": {
    "name": "Chapel",
    "bonus": "+40 if you have exactly two cards from among these suits: Leader, Wizard, Outsider, and Undead."
  },
  "CH05": {
    "name": "Garden",
    "bonus": "+11 for each Leader and Beast.",
    "penalty": "BLANKED by any Undead, Necromancer, or Demon."
  },
  "CH06": {
    "name": "Genie",
    "bonus": "+10 per other player.\nAt the end of the game, look through the draw deck and put one card in your hand.\n(Resolves after Leprechaun.)"
  },
  "CH07": {
    "name": "Judge",
    "bonus": "+10 for each card that contains a Penalty that is not CLEARED."
  },
  "CH08": {
    "name": "Angel",
    "bonus": "Prevent one other card from being BLANKED. This card can never be BLANKED.",
    "action": "Pick a target card from your hand."
  },
  "CH09": {
    "name": "Leprechaun",
    "bonus": "Draw the top card from the deck at the end of the game and add it to your hand.\n(Resolves before Genie.)"
  },
  "CH10": {
    "name": "Demon",
    "penalty": "For every non-Outsider card: If that card is the only card you have in that suit, then that card is BLANKED.\nThis takes place before any other BLANKING."
  },
  "CH11": {
    "name": "Dark Queen",
    "bonus": "+5 for each Land, Flood, Flame, Weather, and Unicorn in the discard area."
  },
  "CH12": {
    "name": "Ghoul",
    "bonus": "+4 for each Wizard, Leader, Army, Beast, and Undead in the discard area."
  },
  "CH13": {
    "name": "Specter",
    "bonus": "+6 for each Wizard, Artifact, and Outsider in the discard area."
  },
  "CH14": {
    "name": "Lich",
    "bonus": "+10 for Necromancer and each other Undead.\nUndead may not be BLANKED."
  },
  "CH15": {
    "name": "Death Knight",
    "bonus": "+7 for each Weapon and Army in the discard area."
  },
  "CH16": {
    "name": "Bell Tower",
    "bonus": "+15 with any one Wizard or Undead."
  },
  "CH17": {
    "name": "Fountain of Life",
    "bonus": "Add the base strength of any one Building, Weapon, Flood, Flame, Land or Weather in your hand."
  },
  "CH18": {
    "name": "Great Flood",
    "penalty": "BLANKS all Armies, all Buildings, all Lands except Mountain, and all Flames except Lightning."
  },
  "CH19": {
    "name": "Rangers",
    "bonus": "+10 for each Land and Building.\nCLEARS the word Army from all Penalties."
  },
  "CH20": {
    "name": "Necromancer",
    "bonus": "At the end of the game, you may take one Army, Leader, Wizard, Beast, or Undead from the discard pile and add it to your hand.\nUndead may not be BLANKED."
  },
  "CH21": {
    "name": "World Tree",
    "bonus": "+70 if every non-BLANKED card is a different suit."
  },
  "CH22": {
    "name": "Shapeshifter",
    "bonus": "Shapeshifter may duplicate the name and suit of any one Artifact, Leader, Wizard, Weapon, Beast, or Undead in the game.\nDoes not take the bonus, penalty, or base strength of the card duplicated.",
    "action": "Pick a target card to duplicate."
  },
  "CH23": {
    "name": "Mirage",
    "bonus": "Mirage may duplicate the name and suit of any one Army, Building, Land, Weather, Flood or Flame in the game.\nDoes not take the bonus, penalty, or base strength of the card duplicated.",
    "action": "Pick a target card to duplicate."
  },
  "CH24": {
    "name": "Spyglass",
    "bonus": "Look at another player’s hand.",
    "penalty": "(*This item’s base value is -10 in 2-player game)"
  },
  "CH25": {
    "name": "Sarcophagus",
    "bonus": "Take the top card from the deck and place it directly in the discard area, then end your turn.\n(The makeup of your hand will not change this turn.)"
  },
  "CH26": {
    "name": "Blindfold",
    "bonus": "Reverse normal turn order: discard a card first, then draw a card from the deck."
  },
  "CH27": {
    "name": "Book of Prophecy",
    "bonus": "Look at the bottom seven cards of the deck, then replace them there."
  },
  "CH28": {
    "name": "Crystal Ball",
    "bonus": "Name a suit. All other players must reveal all cards they possess of that suit."
  },
  "CH29": {
    "name": "Market Wagon",
    "bonus": "Reveal a card from your hand. Any other player may reveal up to 3 cards to offer in exchange.\nYou may choose to trade your card for one of them; if no offer is acceptable, keep your card or discard it and draw from the deck."
  },
  "CH30": {
    "name": "Backpack",
    "bonus": "Draw three Cursed Items and set them aside face up.\nThe next three times you would draw a new Cursed Item from the deck, you must take one of these cards instead."
  },
  "CH31": {
    "name": "Shovel",
    "bonus": "Put a card from the discard area on the bottom of the deck."
  },
  "CH32": {
    "name": "Sealed Vault",
    "bonus": "Cover two cards in the discard area with this card. They still count towards the end of the game and give bonuses to Undead, but no one but you may take them, and they are immune to Shovel and Gold Mirror."
  },
  "CH33": {
    "name": "Crystal Lens",
    "bonus": "You may peek at the top card of the deck before deciding whether to draw from the deck or discard area."
  },
  "CH34": {
    "name": "Larcenous Gloves",
    "bonus": "Steal a face-up Cursed Item from another player. You must use it immediately.\nThe player you stole from must immediately draw a replacement from the Cursed Item deck."
  },
  "CH35": {
    "name": "Junkyard Map",
    "bonus": "Take one of the top three discarded Cursed Item cards and play it immediately."
  },
  "CH36": {
    "name": "Winged Boots",
    "bonus": "Put the top card of the deck directly into the discard area."
  },
  "CH37": {
    "name": "Staff of Transmutation",
    "bonus": "Return 3-8 cards from your hand to the bottom of the deck and replace them from the top of the deck."
  },
  "CH38": {
    "name": "Rake",
    "bonus": "Draw two cards from the discard area, then discard two cards."
  },
  "CH39": {
    "name": "Treasure Chest",
    "bonus": "Worth +25 points at the end of the game if you have at least three other Cursed Items facedown."
  },
  "CH40": {
    "name": "Fishhook",
    "bonus": "Draw two cards from the deck, then discard any two cards."
  },
  "CH41": {
    "name": "Repair Kit",
    "bonus": "Copy the ability of any Cursed Item you have already played other than Backpack, Sarcophagus, Blindfold, and Treasure Chest.\nDiscard and redraw if you have no facedown Cursed Items."
  },
  "CH42": {
    "name": "Hourglass",
    "bonus": "Take an extra turn. Do not replace this card with a new Cursed Item until after your second turn."
  },
  "CH43": {
    "name": "Gold Mirror",
    "bonus": "Put three cards from the discard area on the bottom of the deck.\nReplace them with the top three cards of the deck."
  },
  "CH44": {
    "name": "Cauldron",
    "bonus": "Instead of drawing a card from the deck, draw three cards, then place two of them on the top or bottom of the deck (or one each) before you discard normally."
  },
  "CH45": {
    "name": "Lantern",
    "bonus": "Name a suit. Draw from the deck until you draw a card from that suit, or until you have drawn ten cards. (Wild cards do not count.)\nIf you draw a card from the named suit, keep it and discard a different card from your hand.\nShow the other cards you drew and reshuffle them into the deck."
  },
  "CH46": {
    "name": "Portal",
    "bonus": "Skip your discard phase this turn.\n(You will have one extra card in your hand from now on.)"
  },
  "CH47": {
    "name": "Wishing Ring",
    "bonus": "Look through the deck and place any card you wish on top.\n(You may do this immediately before you draw.)\nReshuffle the deck at the end of your turn."
  },
  "FR01": {
    "name": "Mountain",
    "bonus": "+50 with both Smoke and Wildfire.\nCLEARS the Penalty on all Floods."
  },
  "FR02": {
    "name": "Cavern",
    "bonus": "+25 with Dwarvish Infantry or Dragon.\nCLEARS the Penalty on all Weather."
  },
  "FR03": {
    "name": "Bell Tower",
    "bonus": "+15 with any one Wizard."
  },
  "FR04": {
    "name": "Forest",
    "bonus": "+12 for each Beast and Elven Archers."
  },
  "FR05": {
    "name": "Earth Elemental",
    "bonus": "+15 for each other Land."
  },
  "FR06": {
    "name": "Fountain of Life",
    "bonus": "Add the base strength of any one Weapon, Flood, Flame, Land or Weather in your hand."
  },
  "FR07": {
    "name": "Swamp",
    "penalty": "-3 for each Army and Flame."
  },
  "FR08": {
    "name": "Great Flood",
    "penalty": "BLANKS all Armies, all Lands except Mountain, and all Flames except Lightning."
  },
  "FR09": {
    "name": "Island",
    "bonus": "CLEARS the Penalty on any one Flood or Flame.",
    "action": "Pick a Flood or Flame from your hand to clear."
  },
  "FR10": {
    "name": "Water Elemental",
    "bonus": "+15 for each other Flood."
  },
  "FR11": {
    "name": "Rainstorm",
    "bonus": "+10 for each Flood.",
    "penalty": "BLANKS all Flames except Lightning."
  },
  "FR12": {
    "name": "Blizzard",
    "penalty": "BLANKS all Floods.\n-5 for each Army, Leader, Beast, and Flame."
  },
  "FR13": {
    "name": "Smoke",
    "penalty": "This card is BLANKED unless with at least one Flame."
  },
  "FR14": {
    "name": "Whirlwind",
    "bonus": "+40 with Rainstorm and either Blizzard or Great Flood."
  },
  "FR15": {
    "name": "Air Elemental",
    "bonus": "+15 for each other Weather."
  },
  "FR16": {
    "name": "Wildfire",
    "penalty": "BLANKS all cards except Flames, Wizards, Weather, Weapons, Artifacts, Mountain, Great Flood, Island, Unicorn and Dragon."
  },
  "FR17": {
    "name": "Candle",
    "bonus": "+100 with Book of Changes, Bell Tower, and any one Wizard."
  },
  "FR18": {
    "name": "Forge",
    "bonus": "+9 for each Weapon and Artifact."
  },
  "FR19": {
    "name": "Lightning",
    "bonus": "+30 with Rainstorm."
  },
  "FR20": {
    "name": "Fire Elemental",
    "bonus": "+15 for each other Flame."
  },
  "FR21": {
    "name": "Knights",
    "penalty": "-8 unless with at least one Leader."
  },
  "FR22": {
    "name": "Elven Archers",
    "bonus": "+5 if no Weather."
  },
  "FR23": {
    "name": "Light Cavalry",
    "penalty": "-2 for each Land."
  },
  "FR24": {
    "name": "Dwarvish Infantry",
    "penalty": "-2 for each other Army."
  },
  "FR25": {
    "name": "Rangers",
    "bonus": "+10 for each Land.\nCLEARS the word Army from all Penalties."
  },
  "FR26": {
    "name": "Collector",
    "bonus": "+10 if three different cards in same suit, +40 if four different cards in same suit, +100 if five different cards in same suit."
  },
  "FR27": {
    "name": "Beastmaster",
    "bonus": "+9 for each Beast.\nCLEARS the Penalty on all Beasts."
  },
  "FR28": {
    "name": "Necromancer",
    "bonus": "At the end of the game, you may take one Army, Leader, Wizard, or Beast from the discard pile and add it to your hand."
  },
  "FR29": {
    "name": "Warlock Lord",
    "penalty": "-10 for each Leader and other Wizard."
  },
  "FR30": {
    "name": "Enchantress",
    "bonus": "+5 for each Land, Weather, Flood, and Flame."
  },
  "FR31": {
    "name": "King",
    "bonus": "+5 for each Army.\nOR +20 for each Army if with Queen."
  },
  "FR32": {
    "name": "Queen",
    "bonus": "+5 for each Army.\nOR +20 for each Army if with King."
  },
  "FR33": {
    "name": "Princess",
    "bonus": "+8 for each Army, Wizard, and other Leader."
  },
  "FR34": {
    "name": "Warlord",
    "bonus": "The sum of the base strength of all Armies."
  },
  "FR35": {
    "name": "Empress",
    "bonus": "+10 for each Army.",
    "penalty": "-5 for each other Leader."
  },
  "FR36": {
    "name": "Unicorn",
    "bonus": "+30 with Princess.\nOR +15 with Empress, Queen, or Enchantress."
  },
  "FR37": {
    "name": "Basilisk",
    "penalty": "BLANKS all Armies, Leaders, and other Beasts."
  },
  "FR38": {
    "name": "Warhorse",
    "bonus": "+14 with any Leader or Wizard."
  },
  "FR39": {
    "name": "Dragon",
    "penalty": "-40 unless with at least one Wizard."
  },
  "FR40": {
    "name": "Hydra",
    "bonus": "+28 with Swamp."
  },
  "FR41": {
    "name": "Warship",
    "bonus": "CLEARS the word Army from all Penalties of all Floods.",
    "penalty": "BLANKED unless with at least one Flood."
  },
  "FR42": {
    "name": "Magic Wand",
    "bonus": "+25 with any one Wizard."
  },
  "FR43": {
    "name": "Sword of Keth",
    "bonus": "+10 with any one Leader.\nOR +40 with both Leader and Shield of Keth."
  },
  "FR44": {
    "name": "Elven Longbow",
    "bonus": "+30 with Elven Archers, Warlord or Beastmaster."
  },
  "FR45": {
    "name": "War Dirigible",
    "penalty": "BLANKED unless with at least one Army.\nBLANKED with any Weather."
  },
  "FR46": {
    "name": "Shield of Keth",
    "bonus": "+15 with any one Leader.\nOR +40 with both Leader and Sword of Keth."
  },
  "FR47": {
    "name": "Gem of Order",
    "bonus": "+10 for 3-card run, +30 for 4-card run, +60 for 5-card run, +100 for 6-card run, +150 for 7-card run.\n(This refers to the base strength numbers.)"
  },
  "FR48": {
    "name": "World Tree",
    "bonus": "+50 if every non-BLANKED card is a different suit."
  },
  "FR49": {
    "name": "Book of Changes",
    "bonus": "You may change the suit of one other card. Its name, bonuses and penalties remain the same.",
    "action": "Pick a suit and a target card from your hand."
  },
  "FR50": {
    "name": "Protection Rune",
    "bonus": "CLEARS the Penalty on all cards."
  },
  "FR51": {
    "name": "Shapeshifter",
    "bonus": "Shapeshifter may duplicate the name and suit of any one Artifact, Leader, Wizard, Weapon or Beast in the game.\nDoes not take the bonus, penalty, or base strength of the card duplicated.",
    "action": "Pick a target card to duplicate."
  },
  "FR52": {
    "name": "Mirage",
    "bonus": "Mirage may duplicate the name and suit of any one Army, Land, Weather, Flood or Flame in the game.\nDoes not take the bonus, penalty, or base strength of the card duplicated.",
    "action": "Pick a target card to duplicate."
  },
  "FR53": {
    "name": "Doppelgänger",
    "bonus": "Doppelgänger may duplicate the name, base strength, suit, and penalty BUT NOT BONUS of any one other card in your hand.",
    "action": "Pick a card from your hand to duplicate."
  },
  "FR54": {
    "name": "Jester",
    "bonus": "+3 for each other card with an odd base value.\nOR +50 if entire hand has odd base values."
  },
  "FR55": {
    "name": "Phoenix",
    "bonus": "Also counts as a Flame and Weather card.\nPhoenix is immune to the Book of Changes and may not BLANK or be BLANKED by any other card.",
    "penalty": "BLANKED with any Flood."
  }
});

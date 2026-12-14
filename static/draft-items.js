// What the shop sells and the battle spells (the owner, 14 Dec 2026: "different type of boots, attack item, magic item, defense items, mana item, with combination of each other ... battle spells").
// One list for the page and the server: src/draft_shop.rs reads it out of this file, so what stands between the marks is plain JSON, and an item's number is its place in the list: new ones go at the end.
// stats: atk basic damage %, mag second attack and super %, spd attack speed %, def against basic attacks, mdef against skills (100 of it halves the damage), hp health, move speed %, mana, regen mana back in 5 seconds,
// cd waits shorter %, steal % of a basic hit's damage back as health. An item is an upgrade of smaller ones (`from`): its price takes off what they cost, for those already in the bag. What `does` says is done by the server, but for what only
// this player's own game can do (static/draft-shop.js). best: what suits each character, in the order to buy it: the shop's first page, and what the AI players buy.
export const DATA = /*{*/ {
  "items": [
    {"id": "sword", "name": "Short Sword", "tier": 1, "kind": "attack", "cost": 300, "from": [], "stats": {"atk": 10}, "does": ""},
    {"id": "dagger", "name": "Swift Dagger", "tier": 1, "kind": "attack", "cost": 250, "from": [], "stats": {"spd": 8}, "does": ""},
    {"id": "shard", "name": "Magic Shard", "tier": 1, "kind": "magic", "cost": 300, "from": [], "stats": {"mag": 10}, "does": ""},
    {"id": "vest", "name": "Leather Vest", "tier": 1, "kind": "defense", "cost": 250, "from": [], "stats": {"def": 10}, "does": ""},
    {"id": "cloak", "name": "Magic Cloak", "tier": 1, "kind": "defense", "cost": 250, "from": [], "stats": {"mdef": 10}, "does": ""},
    {"id": "ruby", "name": "Ruby Heart", "tier": 1, "kind": "defense", "cost": 300, "from": [], "stats": {"hp": 7}, "does": ""},
    {"id": "gem", "name": "Blue Gem", "tier": 1, "kind": "mana", "cost": 200, "from": [], "stats": {"mana": 25}, "does": ""},
    {"id": "leaf", "name": "Mana Leaf", "tier": 1, "kind": "mana", "cost": 200, "from": [], "stats": {"regen": 1.5}, "does": ""},
    {"id": "boots", "name": "Boots", "tier": 1, "kind": "boots", "cost": 250, "from": [], "stats": {"move": 6}, "does": ""},
    {"id": "knight", "name": "Knight Sword", "tier": 2, "kind": "attack", "cost": 700, "from": ["sword", "vest"], "stats": {"atk": 15, "def": 12}, "does": ""},
    {"id": "bow", "name": "Hunter Bow", "tier": 2, "kind": "attack", "cost": 700, "from": ["dagger", "sword"], "stats": {"spd": 13, "atk": 10}, "does": ""},
    {"id": "fang", "name": "Vampire Fang", "tier": 2, "kind": "attack", "cost": 700, "from": ["sword"], "stats": {"atk": 12, "steal": 7}, "does": ""},
    {"id": "staff", "name": "Wizard Staff", "tier": 2, "kind": "magic", "cost": 700, "from": ["shard", "gem"], "stats": {"mag": 17, "mana": 25}, "does": ""},
    {"id": "tome", "name": "Mana Tome", "tier": 2, "kind": "mana", "cost": 700, "from": ["gem", "leaf"], "stats": {"mana": 30, "regen": 2, "cd": 5}, "does": ""},
    {"id": "plate", "name": "Iron Plate", "tier": 2, "kind": "defense", "cost": 700, "from": ["vest", "ruby"], "stats": {"hp": 8, "def": 14}, "does": ""},
    {"id": "robe", "name": "Spirit Robe", "tier": 2, "kind": "defense", "cost": 700, "from": ["cloak", "ruby"], "stats": {"hp": 8, "mdef": 14}, "does": ""},
    {"id": "belt", "name": "Giant Belt", "tier": 2, "kind": "defense", "cost": 700, "from": ["ruby", "ruby"], "stats": {"hp": 16}, "does": ""},
    {"id": "warrior", "name": "Warrior Boots", "tier": 3, "kind": "boots", "cost": 700, "from": ["boots", "vest"], "stats": {"move": 10, "def": 16}, "does": ""},
    {"id": "tough", "name": "Tough Boots", "tier": 3, "kind": "boots", "cost": 700, "from": ["boots", "cloak"], "stats": {"move": 10, "mdef": 16}, "does": "Slows and stuns on you last 25% shorter"},
    {"id": "swift", "name": "Swift Boots", "tier": 3, "kind": "boots", "cost": 700, "from": ["boots", "dagger"], "stats": {"move": 10, "spd": 13}, "does": ""},
    {"id": "arcane", "name": "Arcane Boots", "tier": 3, "kind": "boots", "cost": 750, "from": ["boots", "shard"], "stats": {"move": 10, "mag": 13}, "does": ""},
    {"id": "demon", "name": "Demon Boots", "tier": 3, "kind": "boots", "cost": 700, "from": ["boots", "leaf"], "stats": {"move": 10, "regen": 3}, "does": "Beating a creep gives back 8% mana"},
    {"id": "rapid", "name": "Rapid Boots", "tier": 3, "kind": "boots", "cost": 700, "from": ["boots"], "stats": {"move": 17}, "does": ""},
    {"id": "ruin", "name": "Blade of Ruin", "tier": 3, "kind": "attack", "cost": 2100, "from": ["bow", "sword", "sword"], "stats": {"atk": 52, "spd": 14}, "does": "15% more damage to anybody below half health"},
    {"id": "storm", "name": "Storm Bow", "tier": 3, "kind": "attack", "cost": 1800, "from": ["bow", "dagger"], "stats": {"spd": 38, "atk": 14, "move": 5}, "does": "Every 4th basic hit strikes twice"},
    {"id": "crimson", "name": "Crimson Scythe", "tier": 3, "kind": "attack", "cost": 1850, "from": ["fang", "knight"], "stats": {"atk": 30, "steal": 15, "def": 12}, "does": ""},
    {"id": "breaker", "name": "Armor Breaker", "tier": 3, "kind": "attack", "cost": 1750, "from": ["knight", "sword"], "stats": {"atk": 40, "def": 14}, "does": "Basic hits ignore 35% of Defense"},
    {"id": "sage", "name": "Sage Blade", "tier": 3, "kind": "attack", "cost": 1800, "from": ["sword", "tome"], "stats": {"atk": 22, "mana": 35, "regen": 2, "cd": 10}, "does": "After a skill hits, your next basic hit is 60% harder"},
    {"id": "orb", "name": "Archmage Orb", "tier": 3, "kind": "magic", "cost": 2200, "from": ["staff", "staff"], "stats": {"mag": 55, "mana": 50}, "does": "10% more of all your magic power"},
    {"id": "thunder", "name": "Thunder Rod", "tier": 3, "kind": "magic", "cost": 1850, "from": ["staff", "gem"], "stats": {"mag": 32, "mana": 50, "cd": 6}, "does": "Every 6 seconds a skill strikes with lightning, 8 more damage"},
    {"id": "frost", "name": "Frost Wand", "tier": 3, "kind": "magic", "cost": 1750, "from": ["staff", "ruby"], "stats": {"mag": 34, "hp": 10, "mana": 25}, "does": "Skills slow whoever they hit by 20% for 1.5 seconds"},
    {"id": "pierce", "name": "Spell Piercer", "tier": 3, "kind": "magic", "cost": 1800, "from": ["staff", "shard"], "stats": {"mag": 42, "mana": 25, "cd": 4}, "does": "Skills ignore 35% of Magic Defense"},
    {"id": "thorn", "name": "Thorn Armor", "tier": 3, "kind": "defense", "cost": 1800, "from": ["plate", "vest"], "stats": {"hp": 9, "def": 50}, "does": "Gives back 20% of every basic hit"},
    {"id": "guard", "name": "Guardian Shield", "tier": 3, "kind": "defense", "cost": 1850, "from": ["robe", "cloak"], "stats": {"hp": 11, "mdef": 48}, "does": "After a skill hits you, 20% less from skills for 3 seconds"},
    {"id": "giant", "name": "Giant Heart", "tier": 3, "kind": "defense", "cost": 1900, "from": ["belt", "ruby"], "stats": {"hp": 34, "mdef": 8, "def": 8}, "does": "5 seconds without being hit: 2% health back every second"},
    {"id": "phoenix", "name": "Phoenix Plate", "tier": 3, "kind": "defense", "cost": 2100, "from": ["plate", "robe"], "stats": {"hp": 16, "mdef": 24, "def": 24}, "does": "Below 30% health: a shield of 25 for 4 seconds, every 60 seconds"},
    {"id": "winter", "name": "Winter Plate", "tier": 3, "kind": "mana", "cost": 1800, "from": ["plate", "tome"], "stats": {"hp": 8, "mana": 30, "regen": 2, "cd": 6, "def": 26}, "does": "Enemies within 5 metres attack 20% slower"},
    {"id": "spring", "name": "Endless Spring", "tier": 3, "kind": "mana", "cost": 1800, "from": ["tome", "staff"], "stats": {"mag": 17, "mana": 55, "regen": 4, "cd": 8}, "does": "Every 10 seconds 12% mana back"}
  ],
  "spells": [
    {"id": "flicker", "name": "Flicker", "wait": 120, "secs": 1, "power": 4.5, "does": "Jump 4.5 metres in a flash, with better defense for a second"},
    {"id": "inspire", "name": "Inspire", "wait": 75, "secs": 5, "power": 70, "does": "5 seconds: basic attacks 70% faster, ignore 40% of Defense and heal you with every hit"},
    {"id": "sprint", "name": "Sprint", "wait": 100, "secs": 6, "power": 50, "does": "6 seconds: run 50% faster, and nothing slows you"},
    {"id": "aegis", "name": "Aegis", "wait": 75, "secs": 5, "power": 25, "does": "5 seconds: a shield that takes 25 health of damage for you, more with each level"},
    {"id": "purify", "name": "Purify", "wait": 90, "secs": 1.5, "power": 30, "does": "Ends every slow, stun and pull on you. 1.5 seconds: nothing holds you, and you run 30% faster"},
    {"id": "vengeance", "name": "Vengeance", "wait": 75, "secs": 3, "power": 35, "does": "3 seconds: 35% less damage, and 35% of every hit goes back to whoever struck you"}
  ],
  "best": {"kaede": ["swift", "storm", "breaker", "ruin", "crimson", "giant"], "russguy": ["warrior", "crimson", "breaker", "thorn", "ruin", "guard"], "taurion": ["warrior", "thorn", "crimson", "guard", "giant", "ruin"], "felis": ["arcane", "pierce", "orb", "thunder", "frost", "phoenix"], "reaper": ["rapid", "crimson", "ruin", "breaker", "phoenix", "storm"], "yuna": ["demon", "spring", "guard", "winter", "phoenix", "giant"], "ray": ["arcane", "spring", "orb", "pierce", "thunder", "giant"], "emissary": ["arcane", "spring", "orb", "pierce", "thunder", "giant"]}
} /*}*/;
export const ITEMS = DATA.items, SPELLS = DATA.spells, BEST = DATA.best, SLOTS = 6, BACK = 60;      // (places in the bag; what selling gives back, %)

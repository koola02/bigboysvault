// Region 2, Emberfall Highlands (the Forgefire: resolve): 6 main storylines, 10 side ones, and the highlands' history.
const E = (o) => Object.assign({ map: 'emberfall' }, o);
const end = (k) => `end:${k}`;

export default {
  fragments: {
    r2_echo_war: { kind: 'echo', era: 'concord', region: 1, title: 'Echo Stone: The Last War', at: E({ zone: 'magma_pass' }),
      text: ['A voice hoarse from shouting: "Valley against mountain, mountain against coast. Three summers of it. The Forgefire remembered every blow."', '"So we swore: once a year we fight in a ring instead, and whoever wins, nobody marches. The smiths built the first ring that winter."'] },
    r2_echo_champion: { kind: 'echo', era: 'concord', region: 1, title: 'Echo Stone: The Cold Champion', at: E({ zone: 'solstice' }),
      text: ['A proud voice, laughing: "Six Games running, the champion came down from the cold country with her Pokémon in fur."', '"The North won more Concords than anyone. Odd, how nobody speaks of it now."'] },
    r2_echo_forge: { kind: 'echo', era: 'kindling', region: 1, title: 'Echo Stone: The Sleeper In The Mountain', at: E({ zone: 'ash_steppe' }),
      text: ['A deep voice, like a bellows: "It lay down here and did not get up. The mountain grew over it like a blanket."', '"Every fire in the highlands is its breath. Do not try to put it out. Do not try to carry it away."'] },
    r2_rocket_crate: { kind: 'writing', era: 'present', region: 1, title: 'A Team Rocket Crate', at: E({ zone: 'ember_sanctum' }),
      text: ['An empty crate stamped with a red R. The shipping label reads: "Flame sample, failed. Next: Azureport docks, the sea\'s fire. Then north of the pass."'] },
    r2_statue: { kind: 'writing', era: 'held_minute', region: 1, title: 'The Champion Statue', at: E({ near: 'bld:Cinder Ring', off: [5, 2] }),
      text: ['An old statue of a champion beside the Cinder Ring. The name on its base has been scratched out on purpose. Only a little snowflake carved under it is left.'] },
    r2_mirror_memory: { kind: 'writing', era: 'held_minute', region: 1, title: 'What The Mirror Kept', at: { map: 'obsidian', zone: 'mirror_halls' },
      text: ['Deep in the glass, a picture that is not your reflection: six Wardens standing in a ring under a midnight sky. Three of them have turned their backs on the other three.'] },
    r2_note_war: { kind: 'note', era: 'concord', region: 1, title: "Hale's Story: How The Concord Began",
      text: ['Old Smith Hale: "The Concord was born in this mountain, after a war nobody won. The first Cinder Ring was forged from the war\'s own swords."'] },
    r2_coin_unbound: { kind: 'note', era: 'unbound', region: 1, title: 'A Coin With No Face',
      text: ['The oldest coin from the Wishing Spring: no face, no words, only a ring of six dots around a curled shape.'] },
    r2_coin_concord: { kind: 'note', era: 'concord', region: 1, title: 'A Concord Coin',
      text: ['A Concord coin from the Wishing Spring: six banners on one side, "Nobody Marches" on the other.'] },
    r2_coin_minute: { kind: 'note', era: 'held_minute', region: 1, title: 'A Coin Stamped 11:59',
      text: ['A newer coin from the Wishing Spring, stamped with a clock face at a minute to midnight and the words "Three Fires Only".'] },
    r2_note_rocket_north: { kind: 'note', era: 'present', region: 1, title: 'Rocket Heads For The Coast',
      text: ['Keeper Ashby: "Team Rocket couldn\'t bottle our flame either. The crate says Azureport next, then north. They\'re working their way round every fire there is."'] },
    r2_note_mirror: { kind: 'note', era: 'held_minute', region: 1, title: 'Six Wardens, Back To Back',
      text: ['Glass-Seer Wynn: "Three Wardens turned their backs on three. The mirrors were there the night the Concord broke. They remember it as a picture."'] },
    r2_note_champion: { kind: 'note', era: 'held_minute', region: 1, title: 'The Champion From The North',
      text: ['Ring Sweeper Tam: "The champion on the statue came from the cold country. When the Concord broke, someone scratched her name off, as if the North had never played."'] },
  },

  people: {
    hale: { name: 'Old Smith Hale', look: 'hiker', at: [E({ near: 'bld:Cinderpeak Forge', off: [2, 1] })], idle: ['Strike while it glows. That\'s all smithing is.'] },
    ashby: { name: 'Keeper Ashby', look: 'elder', at: [E({ zone: 'magma_pass', off: [0, 6] })], idle: ['The sanctum\'s flame is burning steady again.'] },
    mira: { name: 'Coin Diver Mira', look: 'trainerf', at: [E({ zone: 'ember_springs' })], idle: ['Every coin down there is somebody\'s wish.'] },
    wynn: { name: 'Glass-Seer Wynn', look: 'villager2', at: [{ map: 'obsidian', near: 'npc:glasssage', off: [3, 3] }], idle: ['The glass remembers what people forget.'] },
    oskar: { name: 'Caravan Leader Oskar', look: 'hiker', at: [E({ zone: 'ash_steppe' }), E({ near: 'bld:Mountain Inn', off: [3, 2] }), E({ zone: 'ember_springs', off: [4, 4] })], idle: ['The ash moves, so we move.', 'Cinderpeak treats us kindly.', 'The springs suit us.'] },
    tam: { name: 'Ring Sweeper Tam', look: 'villager1', at: [E({ near: 'bld:Cinder Ring', off: [-3, 2] })], idle: ['A clean ring is a fair ring.'] },
    jory: { name: 'Apprentice Jory', look: 'trainerm', at: [E({ near: 'bld:Cinderpeak Forge', off: [-3, 1] })], idle: ['One day I\'ll forge a sword of my own.'] },
    rin: { name: 'Bathhouse Keeper Rin', look: 'villager2', at: [E({ near: 'bld:Bathhouse', off: [2, 1] })], idle: ['Warm water, warm hearts.'] },
    bo: { name: 'Herder Bo', look: 'hiker', at: [E({ zone: 'ash_steppe', off: [10, 6] })], idle: ['Numel are slow, but they always get there.'] },
    pyre: { name: 'Quizmaster Pyre', look: 'elder', at: [E({ near: 'bld:Mountain Inn', off: [-3, 2] })], idle: ['A trainer who knows types wins half the battle before it starts.'] },
    sasha: { name: 'Ember Girl Sasha', look: 'trainerf', at: [E({ zone: 'ember_springs', off: [-6, -4] })], idle: ['Torkoal loves the steam.'] },
    vix: { name: 'Collector Vix', look: 'gruntf', at: [{ map: 'obsidian', zone: 'obsidian' }], idle: ['Shiny things. Dark things. Shiny dark things best.'] },
    dax: { name: 'Bridge Worker Dax', look: 'hiker', at: [E({ zone: 'magma_pass', off: [8, -8] })], idle: ['Black magma rock never burns. Best bridges in the land.'] },
    corwin: { name: 'Bridge Thug Corwin', look: 'grunt', at: [E({ zone: 'magma_pass', off: [14, -6] })], idle: ['Yeah, yeah. No more tolls.'] },
    lee: { name: 'Sparrer Lee', look: 'trainerm', at: [E({ zone: 'cinderpeak', off: [6, 4] })], idle: ['Again! Again!'] },
    ana: { name: 'Forester Ana', look: 'villager2', at: [E({ zone: 'charred_woods' })], idle: ['The woods will grow back. They always do.'] },
    tobin: { name: 'Lost Hiker Tobin', look: 'hiker', at: [E({ zone: 'solstice', off: [-6, 6] }), E({ near: 'bld:Mountain Inn', off: [0, 3] })], idle: ['Which way is down?', 'Never again without a map!'] },
    ranger_ida: { name: 'Pass Ranger Ida', look: 'trainerf', at: [E({ near: 'npc:passguide', off: [2, 1] })], idle: ['The pass is safe if you keep to the path.'] },
  },

  trainers: [
    { id: 'r2_corwin', name: 'Bridge Thug Corwin', mon: 'graveler', level: 27, team: [['numel', 24], ['slugma', 24]], before: 'This bridge has a toll now. Pay up, or battle!', after: 'Fine, fine! The bridge is free.' },
    { id: 'r2_lee', name: 'Sparrer Lee', mon: 'machoke', level: 28, team: [['makuhita', 25], ['meditite', 25]], before: 'You look strong! Spar with me!', after: 'What a match! You hit like a landslide.' },
  ],

  lines: [
    // ------------------------------------------------------------------ main
    { id: 'r2_forge_remembers', region: 1, kind: 'main', title: 'What The Forgefire Remembers',
      steps: [
        { who: 'hale', say: ['See the marks on my anvil? Sword cuts. This anvil was made from a war\'s leftovers, they say. The mountain remembers that war.', 'There\'s an Echo Stone in Magma Pass that saw it. Read it and you\'ll know why the Concord began.'], note: 'Old Smith Hale says his anvil was made from an old war\'s swords. An Echo Stone in Magma Pass saw that war.' },
        { read: 'r2_echo_war', say: ['Three summers of war, then a ring instead. Hale will want to hear it.'], note: 'I am looking for an Echo Stone in Magma Pass.' },
        { who: 'hale', need: { mark: 'forge' }, wait: ['That\'s the start of it. The rest the Warden keeps. Earn the Forge Mark from Hearthwarden Idris and come back.'],
          say: ['The Forge Mark! Then the Forgefire knows you, and I can tell you the end.', 'The first Cinder Ring was forged from the war\'s own swords. Every Concord after was fought on them. That\'s what the Forgefire remembers: a war that chose to stop.'],
          note: 'The Echo Stone told of a war that became the first Concord. Hale will tell me the rest once I carry the Forge Mark.' },
      ],
      outcomes: { done: { title: 'A War That Chose To Stop', note: 'The first Cinder Ring was forged from a war\'s swords. The Concord began here, in the mountain.', reward: { txp: 300, tools: ['power_band@rare'], fragments: ['r2_note_war'] } } } },
    { id: 'r2_sanctum_flame', region: 1, kind: 'main', title: 'The Sanctum Flame',
      steps: [
        { who: 'ashby', need: { beaten: 'rocket_sanctum_3' }, wait: ['Team Rocket holds the sanctum below the pass. Until someone drives them out, I can\'t go near the flame.'],
          say: ['You drove them out? Bless you. But they left a crate behind in the sanctum. I\'d rather not touch it. Would you look?'], note: 'Keeper Ashby says Team Rocket left a crate in the Ember Sanctum, below Magma Pass.' },
        { read: 'r2_rocket_crate', say: ['"Next: Azureport docks, the sea\'s fire. Then north of the pass." Ashby should know.'], note: 'I am looking for Team Rocket\'s crate in the Ember Sanctum.' },
        { who: 'ashby', say: ['The coast next, then the North. They\'re going round every fire there is, and they still don\'t understand what they\'re touching.', 'Should we warn the Wardens, or keep quiet and let the flame stay a secret?'],
          note: 'Rocket\'s crate says the coast is next, then the North. Ashby asked me whether to warn the Wardens.',
          choices: [
            { label: 'Warn The Wardens', say: ['Then I\'ll send word to Azureport tonight. Coralie should be ready for them.'], go: end('warned') },
            { label: 'Keep It Secret', say: ['Then the fewer who know, the fewer who can be made to tell. Good.'], go: end('secret') },
          ] },
      ],
      outcomes: {
        warned: { title: 'Word Sent To The Coast', note: 'Ashby sent word to Azureport that Team Rocket is coming for the Tidefire.', reward: { txp: 250, coins: 2000, fragments: ['r2_note_rocket_north'] } },
        secret: { title: 'The Flame Kept Secret', note: 'Ashby and I kept the sanctum\'s secret. Team Rocket is heading for the coast, then the North.', reward: { txp: 250, items: { 'fire-stone': 1 }, fragments: ['r2_note_rocket_north'] } },
      } },
    { id: 'r2_wishing_coins', region: 1, kind: 'main', title: 'Coins Of The Wishing Spring',
      steps: [
        { who: 'mira', say: ['I dive for the oldest coins in the Wishing Spring. Some are older than any town. But the spring only gives up an old coin for a new one.', 'Toss in a thousand coins of your own and I\'ll bring up what the spring gives back.'], note: 'Coin Diver Mira at Ember Springs says the Wishing Spring trades an old coin for a new one: a thousand coins.' },
        { who: 'mira', need: { coins: 1000, take: true }, wait: ['A thousand coins, and the spring will answer.'],
          say: ['There it goes... and look, three come floating up at once! The spring likes you.', 'A coin with no face, a Concord coin, and one stamped with a clock at a minute to midnight. "Three Fires Only." What a strange thing to stamp on money.'], note: 'Mira is waiting for me to toss in a thousand coins.' },
      ],
      outcomes: { done: { title: 'Three Coins', note: 'The Wishing Spring gave back three coins from three ages: one with no face, one from the Concord, one from the night of the held minute.', reward: { txp: 200, fragments: ['r2_coin_unbound', 'r2_coin_concord', 'r2_coin_minute'] } } } },
    { id: 'r2_mirror', region: 1, kind: 'main', title: 'The Reflection That Knows You',
      steps: [
        { who: 'wynn', need: { flag: 'mirror_halls' }, wait: ['The Mirror Halls are asleep. Wake their mirrors in the order of the day, then come back to me.'],
          say: ['You woke the mirrors. Now they\'ll show you what they kept. Go into the halls and look deep in the glass.'], note: 'Glass-Seer Wynn in Obsidian Cavern says the woken Mirror Halls keep a picture deep in the glass.' },
        { read: 'r2_mirror_memory', say: ['Six Wardens, three with their backs turned. Wynn will know what it means.'], note: 'I am looking for what the mirrors kept, inside the Mirror Halls.' },
        { who: 'wynn', say: ['Three turned their backs on three. The mirrors were there the night the Concord broke.', 'Some say we should break the mirrors and let the past rest. Others say keep them, so it\'s never forgotten. What do you say?'],
          note: 'The mirrors kept a picture of the night the Concord broke. Wynn asked whether to break them or keep them.',
          choices: [
            { label: 'Keep The Mirrors', say: ['Then they\'ll keep remembering for us. Good. Somebody has to.'], go: end('kept') },
            { label: 'Let The Past Rest', say: ['...Perhaps. I\'ll cover them, at least. Not break. Just rest.'], go: end('rest') },
          ] },
      ],
      outcomes: {
        kept: { title: 'The Mirrors Remember', note: 'Wynn keeps the Mirror Halls open. They remember the night the Concord broke.', reward: { txp: 250, tools: ['focus_lens@rare'], fragments: ['r2_note_mirror'] } },
        rest: { title: 'Covered Glass', note: 'Wynn covered the mirrors. The picture is still there, resting.', reward: { txp: 250, tools: ['calm_charm@rare'], fragments: ['r2_note_mirror'] } },
      } },
    { id: 'r2_caravan', region: 1, kind: 'main', title: 'The Ash Steppe Caravan',
      steps: [
        { who: 'oskar', say: ['The ground\'s grumbling. An eruption\'s coming and my caravan has to move. We need someone who can read the ash.', 'Bring a Fire-type Pokémon with you. They feel the heat under the ground better than any map.'], note: 'Caravan Leader Oskar on the Ash Steppe needs a guide before the eruption. A Fire-type Pokémon can feel the safe way.' },
        { who: 'oskar', need: { party: 'type:fire' }, wait: ['Bring a Fire-type along. It will feel the safe ground for us.'],
          say: ['Look at it: it\'s pointing away from the vents already. Where should we go? Up to Cinderpeak, or round to the springs?'], note: 'Oskar is waiting for me with a Fire-type Pokémon on my team.',
          choices: [
            { label: 'Guide Them To Cinderpeak', say: ['Cinderpeak it is. Walls and a Poké Center. Thank you, friend.'], go: end('town'), moves: { oskar: 1 } },
            { label: 'Show Them The Springs', say: ['The springs! Warm water and no walls. My people will like that.'], go: end('springs'), moves: { oskar: 2 } },
          ] },
      ],
      outcomes: {
        town: { title: 'Safe In Cinderpeak', note: 'I guided Oskar\'s caravan to Cinderpeak Town before the eruption.', reward: { txp: 220, coins: 1500 } },
        springs: { title: 'Camped By The Springs', note: 'I guided Oskar\'s caravan round to Ember Springs. They\'re camped by the warm water.', reward: { txp: 220, items: { revive: 2 } } },
      } },
    { id: 'r2_champion', region: 1, kind: 'main', title: 'The Scratched-Out Champion',
      steps: [
        { who: 'tam', say: ['See that statue by the Ring? Someone scratched the champion\'s name off, long ago. Nobody will tell me who it was.', 'Old fans say an Echo Stone up at the Solstice crater remembers the champions. Read the statue, then find the stone?'], note: 'Ring Sweeper Tam wants to know whose name was scratched off the champion statue by the Cinder Ring.' },
        { who: 'tam', need: { fragments: ['r2_statue', 'r2_echo_champion'] }, wait: ['Read the statue by the Ring, and find the Echo Stone at the Solstice crater.'],
          say: ['A snowflake on the statue, and a champion from the cold country... The North! She was from the North.', 'And when the Concord broke, they scratched her off. Should we carve her back? Nobody knows her name, but we could carve "The Champion Of The North".'],
          note: 'The scratched-out champion came from the North. Tam asked whether to carve her back onto the statue.',
          choices: [
            { label: 'Carve Her Back', say: ['"The Champion Of The North." There. Let them argue about it.'], go: end('carved') },
            { label: 'Leave It Blank', say: ['Blank, then. Maybe her own people should be the ones to carve it.'], go: end('blank') },
          ] },
      ],
      outcomes: {
        carved: { title: 'The Champion Of The North', note: 'Tam and I carved "The Champion Of The North" back onto the statue by the Cinder Ring.', reward: { txp: 260, coins: 1200, fragments: ['r2_note_champion'] } },
        blank: { title: 'A Name For Her People', note: 'We left the statue blank, for the North to carve its own champion back.', reward: { txp: 260, items: { 'ultra-ball': 3 }, fragments: ['r2_note_champion'] } },
      } },

    // ------------------------------------------------------------------ side
    { id: 'r2_hammer', region: 1, kind: 'side', title: "The Apprentice's Hammer",
      steps: [
        { who: 'jory', say: ['I dropped my hammer down a Geodude den! If you caught a Geodude, maybe its friends would roll it back out.'], note: 'Apprentice Jory lost a hammer down a Geodude den.' },
        { who: 'jory', need: { caught: ['geodude', 'graveler', 'golem'] }, wait: ['A Geodude, or a Graveler, or a Golem. Please!'], say: ['It rolled right out! Here, I made a spare. Take it.'], note: 'Jory is waiting for me to catch a Geodude, Graveler or Golem.' },
      ],
      outcomes: { done: { title: 'Hammer Found', note: 'Jory got the hammer back.', reward: { txp: 80, items: { 'rock-hammer': 2 } } } } },
    { id: 'r2_cold_spring', region: 1, kind: 'side', title: 'The Cold Bath',
      steps: [
        { who: 'rin', say: ['The bathhouse spring has gone cold! A Fire-type Pokémon could warm it up again. Would yours help?'], note: 'Bathhouse Keeper Rin\'s spring went cold. A Fire-type Pokémon could warm it.' },
        { who: 'rin', need: { party: 'type:fire' }, wait: ['A Fire-type Pokémon, please. Just a little warmth.'], say: ['Steam! Lovely steam! Thank you. Have these, on the house.'], note: 'Rin is waiting for a Fire-type Pokémon on my team.' },
      ],
      outcomes: { done: { title: 'Warm Again', note: 'The bathhouse spring is warm again.', reward: { txp: 70, items: { 'full-heal': 2 } } } } },
    { id: 'r2_numel', region: 1, kind: 'side', title: "The Herder's Count",
      steps: [
        { who: 'bo', say: ['One of my Numel wandered off in the ash. If you caught a Numel, it would come looking for the herd.'], note: 'Herder Bo lost a Numel on the Ash Steppe.' },
        { who: 'bo', need: { caught: ['numel', 'camerupt'] }, wait: ['A Numel, or a Camerupt. They call to each other.'], say: ['There she is! Waddling home. Thank you, trainer.'], note: 'Bo is waiting for me to catch a Numel or Camerupt.' },
      ],
      outcomes: { done: { title: 'Herd Complete', note: 'Bo\'s Numel came home.', reward: { txp: 70, coins: 800 } } } },
    { id: 'r2_quiz', region: 1, kind: 'side', title: "The Quizmaster's Question",
      steps: [
        { who: 'pyre', say: ['A question, trainer! A Fire-type is burning everything in sight. Which type do you send out?'], note: 'Quizmaster Pyre by the Mountain Inn asked me a question about types.',
          choices: [
            { label: 'Water', say: ['Correct! Water puts out fire. Here, a prize for a sharp mind.'], go: end('right') },
            { label: 'Grass', say: ['Ha! Grass burns, my friend. Think again and ask me later.'], go: 0 },
            { label: 'Bug', say: ['Bugs burn too! Try again another time.'], go: 0 },
          ] },
      ],
      outcomes: { right: { title: 'Sharp Mind', note: 'I answered Pyre\'s question right: Water beats Fire.', reward: { txp: 60, items: { 'water-stone': 1 } } } } },
    { id: 'r2_torkoal', region: 1, kind: 'side', title: "Sasha's Torkoal",
      steps: [
        { who: 'sasha', say: ['My Torkoal is lonely. It wants a friend who likes steam as much as it does. Ever caught a Torkoal?'], note: 'Ember Girl Sasha at the springs wants a friend for her Torkoal.' },
        { who: 'sasha', need: { caught: ['torkoal'] }, wait: ['A Torkoal! They love steam.'], say: ['They\'re puffing at each other! That means friends. Thank you!'], note: 'Sasha is waiting for me to catch a Torkoal.' },
      ],
      outcomes: { done: { title: 'Steam Friends', note: 'Sasha\'s Torkoal has a friend.', reward: { txp: 70, items: { 'fire-stone': 1 } } } } },
    { id: 'r2_collector', region: 1, kind: 'side', title: "The Collector's Gem",
      steps: [
        { who: 'vix', say: ['I collect shiny dark things. A Sableye\'s eyes are the shiniest darkest thing there is. Catch one for me to look at?'], note: 'Collector Vix in Obsidian Cavern wants to see a Sableye.' },
        { who: 'vix', need: { caught: ['sableye'] }, wait: ['A Sableye! Those gem eyes!'], say: ['Oooh. Gorgeous. Here, have some of my dark balls. Fair trade for a look.'], note: 'Vix is waiting for me to catch a Sableye.' },
      ],
      outcomes: { done: { title: 'Gem Eyes', note: 'Vix got a good look at my Sableye.', reward: { txp: 80, items: { 'dusk-ball': 3 } } } } },
    { id: 'r2_toll', region: 1, kind: 'side', title: 'The Bridge Toll',
      steps: [
        { who: 'dax', say: ['Some thug has put a toll on my magma bridge! Bridges are free. Always have been.'], note: 'Bridge Worker Dax says a thug is charging a toll on a magma bridge in the pass.' },
        { who: 'corwin', fight: 'r2_corwin', wait: ['This bridge has a toll now. Pay up, or battle!'], say: ['Fine, fine! The bridge is free.'], note: 'Bridge Thug Corwin is charging the toll. I have to beat him.' },
        { who: 'dax', say: ['Free again! Thank you. Here\'s what I\'d have paid in tolls this year.'], note: 'The bridge is free again. Dax should know.' },
      ],
      outcomes: { done: { title: 'A Free Bridge', note: 'The magma bridge is free again.', reward: { txp: 90, coins: 1000 } } } },
    { id: 'r2_spar', region: 1, kind: 'side', title: 'A Good Spar',
      steps: [
        { who: 'lee', fight: 'r2_lee', wait: ['You look strong! Spar with me!'], say: ['What a match! Take this, a fighter should have one.'], note: 'Sparrer Lee in Cinderpeak wants to spar.' },
      ],
      outcomes: { done: { title: 'Sparring Partners', note: 'Lee and I had a good spar.', reward: { txp: 90, items: { 'jolly-mint': 1 } } } } },
    { id: 'r2_replant', region: 1, kind: 'side', title: 'Replanting The Woods',
      steps: [
        { who: 'ana', say: ['The Charred Woods can grow back, if a Grass-type Pokémon walks through them with me. They wake the seeds.'], note: 'Forester Ana wants to walk the Charred Woods with a Grass-type Pokémon.' },
        { who: 'ana', need: { party: 'type:grass' }, wait: ['Bring a Grass-type Pokémon along, please.'], say: ['Look, green shoots already! Thank you. Take this, it\'s good for seeds.'], note: 'Ana is waiting for a Grass-type Pokémon on my team.' },
      ],
      outcomes: { done: { title: 'Green Shoots', note: 'The Charred Woods are starting to grow back.', reward: { txp: 70, items: { 'leaf-stone': 1 } } } } },
    { id: 'r2_lost_hiker', region: 1, kind: 'side', title: 'The Lost Hiker',
      steps: [
        { who: 'tobin', say: ['I\'m lost! Completely lost! Please tell the pass ranger I\'m up here by the crater.'], note: 'Lost Hiker Tobin is stuck by the Solstice crater. The pass ranger should know.' },
        { who: 'ranger_ida', say: ['Up by the crater? Again? I\'ll fetch him. Thank you for telling me.'], note: 'I should tell Pass Ranger Ida where Tobin is.', moves: { tobin: 1 } },
      ],
      outcomes: { done: { title: 'Found', note: 'Tobin is safe at the Mountain Inn.', reward: { txp: 70, items: { 'super-potion': 3 } } } } },
  ],
};

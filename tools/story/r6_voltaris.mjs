// Region 6, Voltaris City (the Sparkfire: change): 6 main storylines, 10 side ones, and the city's history. The Team
// Rocket thread that began in the valley ends here.
const V = (o) => Object.assign({ map: 'voltaris' }, o);
const end = (k) => `end:${k}`;

export default {
  fragments: {
    r6_echo_sparkfire: { kind: 'echo', era: 'kindling', region: 5, title: 'Echo Stone: The Restless One', at: V({ zone: 'gigawatt_plant' }),
      text: ["A crackling voice that never sits still: \"The Sparkfire would not lie down. It ran, and where it ran the ground hummed. Build on it, and you will never sleep again.\""] },
    r6_cornerstone: { kind: 'writing', era: 'concord', region: 5, title: 'The Tower Cornerstone', at: V({ near: 'bld:Voltaris Tower', off: [3, 4] }),
      text: ["Cut into the cornerstone, half hidden by a planter: \"Raised on the Sparkfire, by the Concord's leave. Stone from the Summit Hall, on loan. To be returned when the six meet again.\""] },
    r6_genesis_log: { kind: 'writing', era: 'present', region: 5, title: 'Project Genesis, Last Entry', at: { map: 'genesis_lab', zone: 'genesis_vault' },
      text: ["A log on a cracked terminal: \"Day 412. We tried to make a Pokémon born of a Hearth, without a Hearth. It woke. It looked at us as if we had forgotten someone. Then it left through the wall.\""] },
    r6_rocket_orders: { kind: 'writing', era: 'present', region: 5, title: "The Boss's Orders", at: V({ zone: 'reactor_core' }),
      text: ["A folded page: \"Root, Forge, Tide: watched. Rime: buyers in place. Gloam: the ledger is useless to us. Spark: under our feet. When all six answer at once, the minute ends, and whoever stands at the Sparkfire decides what comes after. — G.\""] },
    r6_platform_echo: { kind: 'echo', era: 'held_minute', region: 5, title: 'Echo Stone: The Last Train', at: { map: 'underline', zone: 'platform_zero' },
      text: ["A conductor's voice over a hiss of steam: \"Last train north, eleven fifty-nine. The Wardens of the south are aboard. Doors closing.\"", "Then nothing. The train never left. The doors never closed."] },
    r6_reactor_echo: { kind: 'echo', era: 'unbound', region: 5, title: 'Echo Stone: What Hums Below', at: V({ zone: 'gigawatt_plant', off: [-10, 8] }),
      text: ["A low, wordless hum, then something like words: \"We were here first. The city is loud. We do not mind loud. We mind being forgotten.\""] },
    r6_container_tag: { kind: 'writing', era: 'present', region: 5, title: 'A Shipping Tag', at: V({ zone: 'ironport' }),
      text: ["A tag on a container that rattles: \"Live cargo. North-bound. Do not open. Do not feed. Signed for: T.R.\" Someone has crossed it out and written: \"Opened. Fed. Sorry not sorry.\""] },
    r6_note_city: { kind: 'note', era: 'kindling', region: 5, title: 'A City On The Sparkfire',
      text: ["Voltaris was raised on the Sparkfire itself. The Spark Warden says that is why the city never sleeps, and never stops changing."] },
    r6_note_genesis: { kind: 'note', era: 'present', region: 5, title: 'What Genesis Made',
      text: ["Project Genesis tried to make a Hearth-born Pokémon without a Hearth. It woke, looked at them as if they had forgotten someone, and left."] },
    r6_note_rocket: { kind: 'note', era: 'present', region: 5, title: 'Why Rocket Wanted The Hearths',
      text: ["Rocket's boss believed that when all six Hearths answer at once the held minute ends, and whoever stands at the Sparkfire decides what comes after."] },
    r6_note_train: { kind: 'note', era: 'held_minute', region: 5, title: 'The Train That Never Left',
      text: ["The southern Wardens boarded the last train north at 11:59 to meet the North. The train never left. Platform Zero is still waiting."] },
    r6_note_reactor: { kind: 'note', era: 'unbound', region: 5, title: 'The Hum Below',
      text: ["Something old hums under the Gigawatt Plant. It does not mind the noise. It minds being forgotten."] },
    r6_note_tower: { kind: 'note', era: 'concord', region: 5, title: "The Tower's Debt",
      text: ["Voltaris Tower stands on stone borrowed from the Summit Hall, to be returned when the six Wardens meet again."] },
  },

  people: {
    volta: { name: 'Plant Engineer Volta', look: 'engineer', at: [V({ near: 'bld:Turbine Hall', off: [2, 3] })], idle: ['The turbines never stop. Neither do I.'] },
    genesis: { name: 'Dr. Ada Lumen', look: 'scientist', at: [V({ near: 'bld:Genetics Lab', off: [3, 2] })], idle: ['Science is asking the right question. We asked the wrong one.'] },
    jenny6: { name: 'Officer Kade', look: 'jenny', at: [V({ near: 'bld:Voltaris Mall', off: [-3, 2] })], idle: ['Rocket’s been quiet. Too quiet.'] },
    conductor: { name: 'Old Conductor Rhys', look: 'elder', at: [V({ near: 'npc:commuter', off: [3, 1] })], idle: ['Mind the gap. Always mind the gap.'] },
    hum: { name: 'Night Shift Juno', look: 'officeworker', at: [V({ zone: 'gigawatt_plant', off: [6, 6] })], idle: ['You hear it too? The hum?'] },
    tower: { name: 'Tower Manager Graves', look: 'officeworker', at: [V({ near: 'bld:Voltaris Tower', off: [-3, 3] })], idle: ['The tower has never missed a payment. Not one.'] },
    courier: { name: 'Courier Zip', look: 'jogger', at: [V({ near: 'bld:Pokémart', off: [3, 2] })], idle: ['Late! Late! Always late!'] },
    regular: { name: 'Café Regular Moss', look: 'shopper1', at: [V({ near: 'bld:Volt Café', off: [2, 2] })], idle: ['Same seat, same cup, every day.'] },
    busker: { name: 'Busker Lyle', look: 'trainerm', at: [{ map: 'underline', zone: 'underline' }], idle: ['A coin for a song?'] },
    artist: { name: 'Scrap Artist Rook', look: 'woodsman', at: [V({ zone: 'rustbelt' })], idle: ['Nothing is junk. It just hasn’t been art yet.'] },
    porygon: { name: 'Lab Tech Bit', look: 'scientist', at: [V({ near: 'bld:Robotics Lab', off: [2, 2] })], idle: ['It was here a minute ago.'] },
    jogger: { name: 'Jog Club Captain Sol', look: 'jogger', at: [V({ zone: 'circuit_park' })], idle: ['One more lap!'] },
    gardener: { name: 'Rooftop Gardener Fern', look: 'shopper1', at: [V({ zone: 'skyline' })], idle: ['Green things grow anywhere. Even up here.'] },
    gadget: { name: 'Gadget Tester Nix', look: 'engineer', at: [V({ near: 'bld:Gadget Hub', off: [2, 2] })], idle: ['Beta test, beta test! Who wants to try?'] },
    docker6: { name: 'Dock Hand Maeve', look: 'fisher', at: [V({ near: 'npc:docker', off: [3, 1] })], idle: ['That container’s been rattling for days.'] },
    traffic: { name: 'Traffic Officer Penn', look: 'jenny', at: [V({ zone: 'voltaris', off: [8, 4] })], idle: ['Walk, don’t run!'] },
  },

  trainers: [
    { id: 'r6_nix', name: 'Gadget Tester Nix', mon: 'magneton', level: 50, team: [['porygon2', 48], ['electabuzz', 49]], before: 'The new Battle Visor needs a real test. You’re it!', after: 'Data logged! The visor says you’re very good.' },
    { id: 'r6_kade', name: 'Officer Kade', mon: 'arcanine', level: 51, team: [['manectric', 49], ['ampharos', 50]], before: 'Before I hand you Rocket’s last files, show me you can hold them.', after: 'You can. Here. End it.' },
  ],

  lines: [
    // ------------------------------------------------------------------ main
    { id: 'r6_city_hearth', region: 5, kind: 'main', title: 'A City Built On A Hearth',
      steps: [
        { who: 'volta', say: ["Our turbines turn faster than physics says they should. The old-timers say the city sits on something. There's a stone out in the plant that might say what."], note: 'Plant Engineer Volta says the turbines turn faster than they should. A stone in the Gigawatt Plant may say why.' },
        { read: 'r6_echo_sparkfire', say: ['The city sits on the Sparkfire itself. Volta needs to hear this.'], note: 'I am looking for the Echo Stone in the Gigawatt Plant.' },
        { who: 'volta', need: { mark: 'spark' }, wait: ["The Sparkfire? Under us? Warden Vesna would know. Earn the Spark Mark and she'll tell you, then come and tell me."],
          say: ["Vesna said it? The Sparkfire runs under every street. That's why we never sleep, why the city never stops changing.", "The plant could draw on it, carefully, or leave it be. You've seen more Hearths than anyone here. Which?"],
          note: 'The city stands on the Sparkfire. Volta wants me to earn the Spark Mark and hear it from Warden Vesna.',
          choices: [
            { label: 'Draw On It, Carefully', say: ['Carefully. A little power, a lot of respect.'], go: end('draw') },
            { label: 'Leave It Be', say: ['Then we run on coal and sun, and the Sparkfire runs on its own.'], go: end('leave') },
          ] },
      ],
      outcomes: {
        draw: { title: 'Power With Respect', note: 'The Gigawatt Plant draws a little from the Sparkfire, carefully.', reward: { txp: 520, tools: ['emblem_electric@rare'], coins: 8000, fragments: ['r6_note_city'] } },
        leave: { title: 'The Sparkfire Runs Free', note: 'The plant leaves the Sparkfire alone.', reward: { txp: 520, tools: ['swift_anklet@very_rare'], fragments: ['r6_note_city'] } },
      } },
    { id: 'r6_genesis', region: 5, kind: 'main', title: 'Project Genesis',
      steps: [
        { who: 'genesis', say: ["I ran Project Genesis. We tried to make a Hearth-born Pokémon in a lab. The vault under the campus was sealed after Day 412. I can't go back in. Would you read the last log?"], note: 'Dr. Ada Lumen ran Project Genesis. She wants the last log in the sealed Genesis Vault read.' },
        { read: 'r6_genesis_log', say: ['"As if we had forgotten someone." It left through the wall.'], note: 'I am looking for the last Project Genesis log in the Genesis Vault.' },
        { who: 'genesis', say: ["It looked at us as if we'd forgotten someone. We had: the Hearths. You can't make one. You can only remember one.", "Shall I publish the whole project, mistakes and all? Or bury it, so nobody tries again?"],
          note: 'Genesis made something that left, looking as if they had forgotten someone. Ada asked whether to publish or bury the project.',
          choices: [
            { label: 'Publish Everything', say: ['Mistakes and all. Let them learn from it.'], go: end('publish') },
            { label: 'Bury It', say: ['Buried. Some questions should stay unasked.'], go: end('bury') },
          ] },
      ],
      outcomes: {
        publish: { title: 'Mistakes And All', note: 'Ada published Project Genesis, mistakes and all.', reward: { txp: 500, items: { 'ability-capsule': 2 }, fragments: ['r6_note_genesis'] } },
        bury: { title: 'A Buried Question', note: 'Ada buried Project Genesis so no one tries again.', reward: { txp: 500, items: { 'everstone': 1, 'modest-mint': 1 }, fragments: ['r6_note_genesis'] } },
      } },
    { id: 'r6_heist', region: 5, kind: 'main', title: "Rocket's Last Heist",
      steps: [
        { who: 'jenny6', need: { beaten: 'rocket_core_3' }, wait: ["Team Rocket has dug into the Reactor Core. We can't touch them while they hold it. If someone drives them out, I can finally close this case."],
          say: ["You drove them out of the Reactor Core! Their boss left something behind in there. Find it before they come back."], note: 'Officer Kade can’t close the Rocket case while they hold the Reactor Core.' },
        { read: 'r6_rocket_orders', say: ['"When all six answer at once, the minute ends." That’s what Rocket wanted. Kade has to see this.'], note: 'I am searching the Reactor Core for what Rocket’s boss left behind.' },
        { who: 'jenny6', fight: 'r6_kade', wait: ['Before I hand you Rocket’s last files, show me you can hold them.'], say: ["You can. Read them, then."], note: 'Rocket’s boss wanted to stand at the Sparkfire when the minute ends. Kade wants to test me before handing over the files.' },
        { who: 'jenny6', say: ["Every Rocket cell, from the valley to here, is in those files. It ends today.", "I can arrest the lot, or offer the ones who never hurt a Pokémon a way out. Your call. You've followed them further than I have."],
          note: 'Kade has Rocket’s last files and asked whether to arrest them all or let the ones who never hurt a Pokémon walk free.',
          choices: [
            { label: 'Arrest Them All', say: ['All of them. Rocket is finished.'], go: end('arrest') },
            { label: 'Offer A Way Out', say: ['A way out for those who earned it. Rocket is finished either way.'], go: end('mercy') },
          ] },
      ],
      outcomes: {
        arrest: { title: 'Rocket Is Finished', note: 'Every Rocket cell is under arrest. The Rocket thread is closed.', reward: { txp: 700, title: 'Rocket Breaker', items: { 'ultra-ball': 10 }, fragments: ['r6_note_rocket'] } },
        mercy: { title: 'A Way Out', note: 'Rocket is finished. Those who never hurt a Pokémon were given a way out.', reward: { txp: 700, title: 'Rocket Breaker', items: { 'luxury-ball': 6, 'heal-ball': 6 }, fragments: ['r6_note_rocket'] } },
      } },
    { id: 'r6_last_train', region: 5, kind: 'main', title: 'The Last Train',
      steps: [
        { who: 'conductor', say: ["I drove the Underline for fifty years. There's a platform down there with no number. Zero, we called it. The clock above it never moves. Some nights, you can hear the last announcement."], note: 'Old Conductor Rhys says Platform Zero in the Underline replays its last announcement on some nights.' },
        { read: 'r6_platform_echo', need: { night: true }, say: ['The southern Wardens, aboard the last train north. It never left.'], note: 'I should listen at Platform Zero in the Underline at night.' },
        { who: 'conductor', say: ["The Wardens of the south were going north. To meet the North, to make it right. And the minute held, and the doors never closed.", "Fifty years I drove those rails and never knew. Thank you. I'll go down and sit with it a while."], note: 'Platform Zero’s last train was taking the southern Wardens north when the minute held. Rhys should know.' },
      ],
      outcomes: { done: { title: 'The Doors Never Closed', note: 'The southern Wardens never refused the North. Their train simply never left.', reward: { txp: 520, title: 'Last Passenger', tools: ['focus_lens@very_rare'], fragments: ['r6_note_train'] } } } },
    { id: 'r6_reactor', region: 5, kind: 'main', title: 'What Lives In The Reactor',
      steps: [
        { who: 'hum', say: ["Night shift at the plant, there's a hum under the floor that's not the turbines. Everyone hears it. Nobody talks about it. There's a stone near it. Listen at night?"], note: 'Night Shift Juno hears a hum under the Gigawatt Plant at night. A stone stands near it.' },
        { read: 'r6_reactor_echo', need: { night: true }, say: ['"We mind being forgotten." Juno should hear this.'], note: 'I should listen to the stone in the Gigawatt Plant at night.' },
        { who: 'hum', say: ["It doesn't mind the noise. It minds being forgotten. Then... I'll say goodnight to it. Every shift. Is that silly?"], note: 'The hum under the plant minds being forgotten. Juno should know.' },
      ],
      outcomes: { done: { title: 'Goodnight, Every Shift', note: 'Juno says goodnight to the hum under the plant every shift, so it isn’t forgotten.', reward: { txp: 500, items: { 'thunder-stone': 2 }, fragments: ['r6_note_reactor'] } } } },
    { id: 'r6_tower', region: 5, kind: 'main', title: "The Tower's Debt",
      steps: [
        { who: 'tower', say: ["Our accountants found an old debt on the tower's books. No lender named, just \"the six\". Nobody can explain it. The cornerstone might. Look for it by the entrance?"], note: 'Tower Manager Graves found an old debt "to the six" on Voltaris Tower’s books. The cornerstone may explain it.' },
        { read: 'r6_cornerstone', say: ['Stone from the Summit Hall, on loan. To be returned when the six meet again.'], note: 'I am looking for the cornerstone of Voltaris Tower.' },
        { who: 'tower', need: { fragment: 'r4_summit_marker' }, wait: ["The Summit Hall? Where is that? If you find where it stood, come back and tell me. I'd like to know where my tower came from."],
          say: ["Hoshiyuki. The tower is standing on the North's hall. And the six never met again.", "We can't move a tower. But we can pay. Shall I send the North what we owe, or set the debt aside until the six do meet?"],
          note: 'The tower stands on stone borrowed from the Summit Hall. Graves wants to know where the Summit Hall stood.',
          choices: [
            { label: 'Pay The North', say: ['Paid, with a century’s interest. Snowcrest will get a library out of it.'], go: end('paid') },
            { label: 'Wait For The Six', say: ['Then it waits. A debt to the six, for when the six meet again.'], go: end('waiting') },
          ] },
      ],
      outcomes: {
        paid: { title: 'Debt Paid', note: 'Voltaris Tower paid its debt to the North, with a century’s interest.', reward: { txp: 600, title: 'Friend Of The Six', tools: ['vital_core@ultra_rare'], fragments: ['r6_note_tower'] } },
        waiting: { title: 'A Debt Kept Open', note: 'The tower’s debt waits for the day the six Wardens meet again.', reward: { txp: 600, title: 'Friend Of The Six', tools: ['guard_plate@ultra_rare'], fragments: ['r6_note_tower'] } },
      } },

    // ------------------------------------------------------------------ side
    { id: 'r6_delivery', region: 5, kind: 'side', title: 'The Delivery Rush',
      steps: [
        { who: 'courier', say: ["Ten parcels, one hour! I'd be faster with an Electric type pulling the cart. Lend me one on your team?"], note: 'Courier Zip needs an Electric-type Pokémon on my team to speed up deliveries.' },
        { who: 'courier', need: { party: 'type:electric' }, wait: ['An Electric-type Pokémon on your team, quick!'], say: ['All ten, eight minutes flat! Here, a tip for the fastest partner in Voltaris.'], note: 'Zip is waiting for an Electric-type Pokémon on my team.' },
      ],
      outcomes: { done: { title: 'Eight Minutes Flat', note: 'Zip made every delivery in eight minutes.', reward: { txp: 130, coins: 3000 } } } },
    { id: 'r6_cafe', region: 5, kind: 'side', title: 'The Café Regulars',
      steps: [
        { who: 'regular', say: ["Every regular here has a Pokémon that sits by the window. Mine's a Meowth. The window looks lonely today. A Normal type would cheer it up."], note: 'Café Regular Moss wants a Normal-type Pokémon to sit in the Volt Café window.' },
        { who: 'regular', need: { party: 'type:normal' }, wait: ['A Normal-type Pokémon on your team, for the window.'], say: ['There, the window’s full again. Coffee’s on me, forever.'], note: 'Moss is waiting for a Normal-type Pokémon on my team.' },
      ],
      outcomes: { done: { title: 'Coffee Forever', note: 'The Volt Café window has its Pokémon again.', reward: { txp: 110, items: { 'hyper-potion': 3 } } } } },
    { id: 'r6_buskers', region: 5, kind: 'side', title: 'Subway Buskers',
      steps: [
        { who: 'busker', say: ["My act needs a singer. A Jigglypuff would bring the house down. Catch one for the act?"], note: 'Busker Lyle in the Underline wants a Jigglypuff for his act.' },
        { who: 'busker', need: { caught: ['jigglypuff', 'wigglytuff', 'igglybuff'] }, wait: ['A Jigglypuff, or a Wigglytuff!'], say: ['What a voice! Half the takings are yours.'], note: 'Lyle is waiting for me to catch a Jigglypuff, Wigglytuff or Igglybuff.' },
      ],
      outcomes: { done: { title: 'A Full House', note: 'Lyle’s act brings the house down.', reward: { txp: 110, coins: 2500 } } } },
    { id: 'r6_scrap_art', region: 5, kind: 'side', title: 'The Scrapyard Artist',
      steps: [
        { who: 'artist', say: ["My next sculpture is a Magnemite made of Magnemite parts. Well, not parts. Bring me a Magnemite to model it on?"], note: 'Scrap Artist Rook in the Rustbelt Yard wants a Magnemite to model a sculpture on.' },
        { who: 'artist', need: { caught: ['magnemite', 'magneton', 'magnezone'] }, wait: ['A Magnemite, or a Magneton!'], say: ['Perfect model! The sculpture’s yours to name. Here, a token.'], note: 'Rook is waiting for me to catch a Magnemite, Magneton or Magnezone.' },
      ],
      outcomes: { done: { title: 'Art From Scrap', note: 'Rook’s Magnemite sculpture stands in the scrapyard.', reward: { txp: 120, items: { 'thunder-stone': 1 } } } } },
    { id: 'r6_porygon', region: 5, kind: 'side', title: 'The Lost Porygon',
      steps: [
        { who: 'porygon', say: ["Our lab Porygon slipped into the city's network! I think it's fine, but I'd feel better seeing one safe. Catch a Porygon for me?"], note: 'Lab Tech Bit lost the lab’s Porygon into the network and wants to see one safe.' },
        { who: 'porygon', need: { caught: ['porygon', 'porygon2', 'porygon-z'] }, wait: ['A Porygon, please. Any Porygon.'], say: ['Safe and sound! Ours will come home when it’s bored. Thank you.'], note: 'Bit is waiting for me to catch a Porygon.' },
      ],
      outcomes: { done: { title: 'Safe And Sound', note: 'A Porygon is safe, and the lab’s will come home when it’s bored.', reward: { txp: 130, items: { 'quick-ball': 5 } } } } },
    { id: 'r6_jog', region: 5, kind: 'side', title: 'The Jogging Club',
      steps: [
        { who: 'jogger', say: ["The club needs a pace-setter. A Fighting type with stamina! Bring one on your team for a lap?"], note: 'Jog Club Captain Sol in Circuit Park wants a Fighting-type Pokémon to set the pace.' },
        { who: 'jogger', need: { party: 'type:fighting' }, wait: ['A Fighting-type Pokémon on your team, please!'], say: ['New club record! Here, for the pace.'], note: 'Sol is waiting for a Fighting-type Pokémon on my team.' },
      ],
      outcomes: { done: { title: 'Club Record', note: 'The jogging club set a new record.', reward: { txp: 110, items: { 'jolly-mint': 1 } } } } },
    { id: 'r6_rooftop', region: 5, kind: 'side', title: 'The Rooftop Garden',
      steps: [
        { who: 'gardener', say: ["My rooftop garden needs pollinating. A Grass type would help the flowers along. Bring one on your team?"], note: 'Rooftop Gardener Fern on the Skyline Rooftops needs a Grass-type Pokémon for her garden.' },
        { who: 'gardener', need: { party: 'type:grass' }, wait: ['A Grass-type Pokémon on your team, please.'], say: ['Look at it bloom! Take a cutting, and these.'], note: 'Fern is waiting for a Grass-type Pokémon on my team.' },
      ],
      outcomes: { done: { title: 'In Bloom', note: 'Fern’s rooftop garden is in bloom.', reward: { txp: 110, items: { 'leaf-stone': 1, 'sun-stone': 1 } } } } },
    { id: 'r6_beta', region: 5, kind: 'side', title: 'The Gadget Beta Test',
      steps: [
        { who: 'gadget', fight: 'r6_nix', wait: ['The new Battle Visor needs a real test. You’re it!'], say: ['Data logged! Here, a test unit for you. Don’t tell my boss.'], note: 'Gadget Tester Nix at the Gadget Hub wants a battle to test the new Battle Visor.' },
      ],
      outcomes: { done: { title: 'Beta Tested', note: 'Nix’s Battle Visor passed its test, thanks to me.', reward: { txp: 150, tools: ['keen_scope@very_rare'] } } } },
    { id: 'r6_container', region: 5, kind: 'side', title: 'The Rattling Container',
      steps: [
        { who: 'docker6', say: ["One container at Ironport has rattled for days. The tag's half torn. Read it before I call anyone?"], note: 'Dock Hand Maeve wants the tag on a rattling container at Ironport read.' },
        { read: 'r6_container_tag', say: ['Rocket cargo, opened and fed by somebody kind. Maeve should know.'], note: 'I am looking for the rattling container’s tag at Ironport.' },
        { who: 'docker6', say: ["Rocket cargo! And someone already let them out and fed them. Whoever you are, thank you. I'll have the empty box hauled off."], note: 'The container was Rocket cargo, already opened by someone kind. Maeve should know.' },
      ],
      outcomes: { done: { title: 'Already Freed', note: 'The rattling container was Rocket cargo, already opened and fed by someone kind.', reward: { txp: 120, items: { 'net-ball': 5 } } } } },
    { id: 'r6_traffic', region: 5, kind: 'side', title: 'The Traffic Officer',
      steps: [
        { who: 'traffic', say: ["A Voltorb keeps rolling into the crossing! It thinks the lights are friends. Catch one so I can show it the pavement?"], note: 'Traffic Officer Penn wants a Voltorb caught, so it stops rolling into the crossing.' },
        { who: 'traffic', need: { caught: ['voltorb', 'electrode'] }, wait: ['A Voltorb, or an Electrode, please!'], say: ['The crossing’s safe again. Here, for keeping the peace.'], note: 'Penn is waiting for me to catch a Voltorb or Electrode.' },
      ],
      outcomes: { done: { title: 'Safe Crossing', note: 'The Voltorb learned about the pavement.', reward: { txp: 110, items: { 'super-potion': 4 } } } } },
  ],
};

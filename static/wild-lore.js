// Wild Adventures: what people know (release 19g; the owner, 23 Nov 2026: "all npcs must respond accordingly and must be
// intelligent on the current state of things and should have knowledge about the lore. be creative about this, i dont
// want to simply copy the pokemon game lores").
//
// Two things here. Remarks: what a person notices about this trainer right now (tired Pokémon, a mass outbreak nearby,
// the Mark of their region's gym or the lack of one, today's cup, the Grand Tournament, the time of day, the Buddy),
// said before their own line. And the lore: the world's own story, told by the elders and keepers of each region when
// asked ("Ask About Something"). Everything is read from the save the server sent; nothing here changes the game.
(function (root) {
  // ---------------------------------------------------------------- the lore (our own)
  const TOPICS = {
    hearths: { name: 'The Three Hearths', lines: [
      'Before there were towns or roads, the Unbound walked this land. Where three of them lay down to rest, the ground kept their warmth, and it never cooled.',
      'Those are the Hearths. The Rootfire sleeps under Verdant Valley, and it’s why everything here grows. The Forgefire burns inside the Emberfall mountains, and it’s why nothing there gives up. The Tidefire sings under the Azure Coast, and it’s why the sea is never the same twice.',
      'Every Pokémon born near a Hearth carries a little of its nature. Watch a valley Pokémon and you’ll see patience. A highland one won’t quit. A coastal one changes with the weather.'] },
    wardens: { name: 'The Hearthwardens', lines: [
      'The Hearthwardens keep the Hearths. Long ago they guarded them with their lives. Now they guard them with a test.',
      'Each keeps a Warden Hall, what people call a gym: Maren at Rootwood in Pinewood’s Victory Row, Idris at Cinderforge in Cinderpeak Town, Coralie at Tidecall in Azureport City.',
      'Beat a Warden and you carry their Mark: the Root, the Forge or the Tide. A Mark isn’t a trophy. It means that Hearth knows your name.'] },
    concord: { name: 'The Concord', lines: [
      'Once a year, long ago, the champions of the three Hearths met to battle and to swear peace. They called it the Concord Games, and while they lasted no region ever went to war with another.',
      'The battle arenas stand on the old Concord grounds. The Daily Cups are the small games; the Grand Tournament is the true Concord, for trainers who carry all three Marks.',
      'They say when one trainer has lit all three Hearths, something old will stir. The wardens call it the Swell. Nobody alive has seen it.'] },
    unbound: { name: 'The Unbound', lines: [
      'The Unbound are the Pokémon that are echoes of the world’s first shapes: the ones people call Celestial and Divine. There is only ever one of each, and they belong to no Hearth.',
      'That’s why they never leave Eggs. An Egg is a promise left at a home, and the Unbound have no home but the whole world.',
      'If you ever meet one, don’t chase it. Let it decide whether to stay.'] },
    eggs: { name: 'Hearth Eggs', lines: [
      'Two Pokémon who trust a home will sometimes leave an Egg there. Nobody’s ever seen one laid. It’s simply there one morning, still warm.',
      'An Egg takes after both parents but never copies them. Every Pokémon carries its own braid of patterns, and an Egg twists one strand from each parent and adds a thread of its own. That’s why no two are ever alike.',
      'Pokémon that have Mega Evolved can’t leave one while they’re in that borrowed shape. An Egg only comes from a Pokémon resting in its own.'] },
    held_minute: { name: 'The Clock In The Grove', lines: [
      'Deep in Mosswood there’s an old clock among the trees, stopped at a minute to midnight. The day it stopped, a Pokémon that walks through time passed by.',
      'Some say the grove is holding that minute for it, waiting for it to come back. On quiet nights the leaves there rustle with no wind at all.'] },
    starfall: { name: 'Starfall Hill', lines: [
      'The path up Starfall Hill only shows itself under the stars. In daylight it’s just a hillside.',
      'On clear nights, thunder rolls over the top without a cloud in the sky. Something up there likes the dark.'] },
    song: { name: 'The Lighthouse Song', lines: [
      'The Moonlit Lighthouse went dark years ago. Fishers say it only shines for its old song, the one carved by its door.',
      'The Tidefire is a song too, if you listen. Maybe the lighthouse is just remembering how it goes.'] },
    blacktide: { name: 'The Blacktide Crew', lines: [
      'The Blacktide Crew are pirates who came with the last big storm. They’ve dug in at a cove on the coast, guarding some chart of theirs.',
      'Whatever’s marked on that chart, they think it’s worth a fight. Don’t go alone.'] },
    rocket: { name: 'Team Rocket', lines: [
      'Team Rocket came from far away, looking for power to bottle and sell. In the valley they took over the old mill; in the highlands they went after the Ember Sanctum’s flame.',
      'They don’t understand the Hearths. You can’t carry a Hearth off in a jar.'] },
    tools: { name: 'Poké Tools', lines: [
      'Poké Tools are worn, not used: a band, a lens, a charm. Three at most on one Pokémon, and never two of the same kind.',
      'The shops sell the common ones. The rare ones you earn: from a Warden, from the arenas’ Arena Points, or by bringing three alike to a shop to make one better.'] },
    breaking: { name: 'Things In The Way', lines: [
      'Brambles, cracked boulders, ice, old crates. A Pokémon that knows the right move can clear them: Grass or Fire for brambles, Fighting or Rock for boulders, Fire for ice, almost anything strong for a crate.',
      'Or buy the tool at the Pokémart. And look inside what you break. People hide all sorts of things.'] },
    dna: { name: 'No Two Alike', lines: [
      'No two Pokémon are the same, not even two of one kind. Each carries its own pattern from the moment it’s born: its size, its spirit, how strong its ability runs.',
      'Two Pikachu can look alike and battle nothing alike. Get to know yours.'] },
    // Release 23a (the owner: "continue with Regions 4–6 ... lore"): the Far Hearths and the north's own stories.
    farhearths: { name: 'The Far Hearths', lines: [
      'The old Concord only knew three Hearths. Past the Frostbite Pass the elders found three more, colder and stranger. We call them the Far Hearths.',
      'The Rimefire sleeps under the Frostveil snow, and it’s why nothing up north hurries and nothing breaks. The Gloamfire burns low and blue under Duskmire Marsh and remembers everything the world forgets. The Sparkfire hums under Voltaris City, and it’s why the city never stops building.',
      'Their Wardens keep halls of their own: Sigrun at Rimehold Gym on Snowcrest’s Hearth Row, Morrow at Gloamhall Gym in Murkhollow, Vesna at Sparkworks Gym downtown in Voltaris.'] },
    frostfang: { name: 'The Frostfang Poachers', lines: [
      'The Frostfang Poachers trap rare Pokémon in the taiga and sell them down south. They’ve made a camp in the far north-west corner of Shiverwood.',
      'Their boss thinks something bigger sleeps under the camp’s snow. The rangers can’t get near it. Maybe a trainer can.'] },
    aurora: { name: 'The Aurora Shrine', lines: [
      'Far out on the Everfrost Glacier, in its north-east corner, there’s a shrine older than Hoshiyuki. Nobody built it, the shrine maidens say. The aurora did.',
      'Once in a lifetime the aurora brings a guest to it. They say you can walk right up, if you dare to cross the ice.'] },
    moonfrost: { name: 'Moonfrost Hollow', lines: [
      'There’s a hollow in the trees at the steppe’s far south-east corner. By day it’s only snow. On frozen nights the ice there glows like the moon.',
      'An old watcher keeps the way in. He only lets people through after dark.'] },
    mirewraiths: { name: 'The Mirewraith Gang', lines: [
      'Ghosts have been seen round old Hollowgrave Manor, in the far north-west of Witherwood. White sheets, moaning, the lot.',
      'The candle maker swears they’re smugglers in costumes. Real ghosts don’t need sheets.'] },
    lanterns: { name: 'The Lanterns By The Pond', lines: [
      'Past the Sunken Hamlet, at the end of the boardwalk east, there’s a still pond with a little isle and four old lanterns on the shore.',
      'Fog hides the isle until the lanterns are lit as the night goes by, from dusk to dawn. The post by the water tells the colours.'] },
    bell: { name: 'The Drowned Bell', lines: [
      'Lantern Fen once had a chapel with a great bell. The marsh rose and swallowed both.',
      'On some nights you can still hear it ring under the water. The old bell ringer waits by the fen’s far south-east corner. It only rings after dark, he says.'] },
    rocketcity: { name: 'Team Rocket In The City', lines: [
      'Team Rocket followed the power north. They’ve dug in round the reactor at the east end of the Gigawatt Plant.',
      'They think something is alive in the reactor. For once, they might be right.'] },
    genesis: { name: 'Project Genesis', lines: [
      'The Genetics Lab at Voltaris Labs closed years ago. The staff left in a hurry, and the vault inside was never opened again.',
      'They say its terminals still work. Wake them in the right order and the vault opens. The staff left a note about it somewhere inside.'] },
    platformzero: { name: 'Platform Zero', lines: [
      'The Underline Subway has a platform that isn’t on any map. The old crews called it Platform Zero.',
      'Its clock stopped at midnight fifty years ago, the night the last train never came. It’s up the short tunnel north off the main line.'] },
  };
  const REGION_TOPICS = [
    ['hearths', 'wardens', 'eggs', 'held_minute', 'starfall', 'rocket', 'tools', 'dna'],
    ['hearths', 'wardens', 'concord', 'unbound', 'rocket', 'breaking', 'tools'],
    ['hearths', 'wardens', 'concord', 'song', 'blacktide', 'unbound', 'eggs'],
    ['hearths', 'farhearths', 'concord', 'frostfang', 'aurora', 'moonfrost', 'tools', 'dna'],
    ['farhearths', 'wardens', 'mirewraiths', 'lanterns', 'bell', 'unbound', 'eggs'],
    ['farhearths', 'concord', 'rocketcity', 'genesis', 'platformzero', 'tools', 'breaking'],
  ];
  const GYM = [
    { name: 'Rootwood Gym', where: 'Victory Row, south of Pinewood Village', warden: 'Hearthwarden Maren', mark: 'root', markName: 'Root Mark', hearth: 'Rootfire', level: 20, asks: 'whose Pokémon grow with them' },
    { name: 'Cinderforge Gym', where: 'Cinderpeak Town', warden: 'Hearthwarden Idris', mark: 'forge', markName: 'Forge Mark', hearth: 'Forgefire', level: 32, asks: 'who never give up' },
    { name: 'Tidecall Gym', where: 'Azureport City', warden: 'Hearthwarden Coralie', mark: 'tide', markName: 'Tide Mark', hearth: 'Tidefire', level: 45, asks: 'who change with the tide' },
    { name: 'Rimehold Gym', where: 'Hearth Row, just east of Snowcrest Town', warden: 'Hearthwarden Sigrun', mark: 'rime', markName: 'Rime Mark', hearth: 'Rimefire', level: 55, asks: 'who can outlast a storm' },
    { name: 'Gloamhall Gym', where: 'Murkhollow Town', warden: 'Hearthwarden Morrow', mark: 'gloam', markName: 'Gloam Mark', hearth: 'Gloamfire', level: 68, asks: 'who show him something worth remembering' },
    { name: 'Sparkworks Gym', where: 'downtown Voltaris', warden: 'Hearthwarden Vesna', mark: 'spark', markName: 'Spark Mark', hearth: 'Sparkfire', level: 80, asks: 'who can surprise her' },
  ];
  // Release 23a: Regions 4 to 6 (their maps, and the halls and stations inside them).
  function regionOf(map) {
    if (/^(emberfall|obsidian)$|_ember$/.test(map)) return 1;
    if (/^azure$|_azure$/.test(map)) return 2;
    if (/^(frostveil|rimefang)$|^cable_|_frost$/.test(map)) return 3;
    if (/^(duskmire|mirebarrow)$|_mire$/.test(map)) return 4;
    if (/^(voltaris|underline|genesis_lab)$|_volt$/.test(map)) return 5;
    return 0;
  }
  // ---------------------------------------------------------------- what a person notices
  function remarks(S, ctx) {
    const out = [];
    const r = regionOf(ctx.map), g = GYM[r];
    const marks = new Set((S.marks || []).filter((m) => m.got).map((m) => m.key));
    const party = S.party || [];
    if (party.length && party.every((p) => p.hp === 0)) out.push([10, 'Your Pokémon have all fainted! Get them to a Poké Center, quick.']);
    else if (party.some((p) => p.hp > 0 && p.hp < p.max * 0.3)) out.push([8, 'Your Pokémon look worn out. A Poké Center will fix them right up.']);
    const ob = S.outbreak;
    if (ob && ob.name && ob.area_name) out.push([6, `Did you hear? Lots of ${ob.name} are out in ${ob.area_name} right now!`]);
    const G = S.grand || {};
    if (G.won >= 4) out.push([9, 'The Grand Champion, right here! People will talk about this all week.']);
    else if (['root', 'forge', 'tide'].every((k) => marks.has(k)) && !G.entered) out.push([7, 'The Root, Forge and Tide Marks! The Concord Herald in the arenas has been asking about trainers like you.']);
    const cupWon = ((S.arena || {}).arenas || []).find((a) => a.cup && a.cup.won >= 3);
    if (cupWon) out.push([7, `You won today’s Daily Cup at the ${cupWon.name}? Everyone’s talking about it!`]);
    if (marks.has(g.mark)) out.push([4, `That’s the ${g.markName} on your bag! The ${g.hearth} must like you.`]);
    else if ((S.level || 1) >= g.level) out.push([5, `Have you been to ${g.name}, in ${g.where}? ${g.warden} only gives the ${g.markName} to trainers ${g.asks}.`]);
    const NIGHT = ['Out this late? The valley’s night Pokémon are out. Keep your eyes open.', 'The mountains glow at night. That’s the Forgefire, they say, breathing.', 'Listen: the sea sounds different at night. That’s the Tidefire singing.',
      'Look up: the aurora’s out. Up here they say that’s the Rimefire dreaming.', 'Hear that? The fen’s old bell rings at night. Stay on the boardwalks.', 'The city never sleeps, and neither does the Sparkfire under it.'];
    if (ctx.night) out.push([3, NIGHT[r]]);
    if (ctx.buddy) out.push([2, `Your ${ctx.buddy} seems happy following you around.`]);
    if (ctx.tools) out.push([2, 'Poké Tools on your team! You’re taking this seriously.']);
    return out.sort((a, b) => b[0] - a[0]).map((x) => x[1]);
  }
  // What a person says: maybe a remark about the trainer, then their own line; and the lore they can tell.
  function speak(npc, S, ctx, own) {
    const rs = remarks(S, ctx);
    npc._said = (npc._said || 0) + 1;
    const pickR = rs.length && (rs[0].startsWith('Your Pokémon') || npc._said % 2 === 1) ? rs[(npc._said >> 1) % Math.min(rs.length, 3)] : null;
    const lines = pickR && pickR !== own ? [pickR, own] : [own];
    const keeper = npc.look === 'elder' || npc.lore;
    return { lines: lines.filter(Boolean), topics: keeper ? REGION_TOPICS[regionOf(ctx.map)].map((k) => TOPICS[k]) : [] };
  }
  root.WALore = { speak, remarks, TOPICS, regionOf };
})(typeof window !== 'undefined' ? window : globalThis);

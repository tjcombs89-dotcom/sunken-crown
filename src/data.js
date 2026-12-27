// Content and balance. Nearly all tuning happens in this file.
// Colours of each act. stone/alt: paving. inlay: metal bands. aether: the light in the machines. clad: the metal Plato gives that ring's walls.
export const ACTS = [
  { name: 'Act I', title: 'The Outer City', stone: 0xd2c9b8, alt: 0x1a5068, wall: 0xdad2c2, inlay: 0xb98a3c, aether: 0x19c8ee, clad: 0xc08a30, sun: 0xffe6c0, sunI: 3.5, hemi: [0x9cc6e4, 0xb0a084], hemiI: .5, leaf: 0x7a8a3a, bloom: 0xc9607a, roof: 0xb0583a, grade: [1.02, .995, .95], homes: [0xcfc3ac, 0xb9ab94, 0xa89a86, 0xd8cdb8, 0x9c8f7e] },
  { name: 'Act II', title: 'The Great Ring', stone: 0xdccdb6, alt: 0x5a241c, wall: 0xe6d6bc, inlay: 0xc07a30, aether: 0xffa02c, clad: 0x9fa6ae, sun: 0xffdcae, sunI: 3.6, hemi: [0xf0d4b0, 0xa8785a], hemiI: .5, leaf: 0x86923a, bloom: 0xe8a020, roof: 0x9a4228, grade: [1.04, .99, .94], homes: [0xe2d6c0, 0xd0c2a8, 0xe9e0d0, 0xc4b498] },
  { name: 'Act III', title: 'The Inner Ring', stone: 0xe4e0d8, alt: 0x124a88, wall: 0xf0ece4, inlay: 0xd8a640, aether: 0x4fe0d8, clad: 0xc8451a, sun: 0xfff2dc, sunI: 3.7, hemi: [0xa8d4f4, 0xb8b090], hemiI: .52, leaf: 0x6a9a3a, bloom: 0xe05a96, roof: 0x2f5f9a, grade: [1.0, 1.0, 1.0], homes: [0xf2eee4, 0xe9e4d8, 0xf6f3ec, 0xdcd8d0] },
  { name: 'The End', title: 'The Temple', stone: 0xd4d8e0, alt: 0x2a2f78, wall: 0xe4e8f0, inlay: 0xe0b048, aether: 0xb48aff, clad: 0xc8451a, sun: 0xffd8c0, sunI: 3.2, hemi: [0xb0b0f0, 0xa88890], hemiI: .5, leaf: 0x5a9250, bloom: 0xa070e0, roof: 0x33509a, grade: [1.03, .97, 1.0], homes: [0xf2eee4, 0xe9e4d8, 0xdcd8d0] },
];
// One entry per run. time: seconds until the Lord comes. decay: how far the paving has gone. talk: messages heard during the run.
const RUNS = [
  { act: 0, name: 'The Salt Stairs', d: 'The outermost quays, where the ground shakes most and nobody is sent to mend it.', lord: 'thrall', lordName: 'The Bailiff', lordHp: 4200, hard: 1, time: 300, decay: .8, mix: ['thrall', 'thrall', 'puffer', 'crab', 'thrall'], champs: ['thrall', 'crab'],
    talk: [['Kallias, over the city horns', '“Be calm. The shaking is only my Engine settling in.”'], ['A docker shouts from a roof', '“Keep going! They told us nobody would come!”']], end: 'The dockers pull down the toll chain behind you. For the first time in years, nobody pays to cross.' },
  { act: 0, name: 'The Fish Market', d: 'Half the stalls are homes now. The lamps went out when their light was piped to the inner rings.', lord: 'jelly', lordName: 'The Lamplighter', lordHp: 6000, hard: 1.08, time: 330, decay: .72, mix: ['thrall', 'thrall', 'jelly', 'puffer', 'crab'], champs: ['crab', 'jelly'],
    talk: [['Kallias, over the city horns', '“The light you lend today comes back tomorrow a thousandfold.”'], ['Theano, by signal mirror', '“My sums hold. If the Engine starts, the island goes under. Hurry.”']], end: 'The lamps come back on across the market. They are dim, but people stand under them and cheer.' },
  { act: 0, name: 'The Harbour Gate', d: 'The first bridge inward, and the engine that decides who may use it.', lord: 'crab', lordName: 'Karkinos, the Toll Engine', lordHp: 9000, hard: 1.16, time: 360, decay: .6, gate: 1, mix: ['thrall', 'crab', 'puffer', 'thrall', 'jelly', 'crab'], champs: ['crab', 'talos'],
    talk: [['Kallias, over the city horns', '“The gate is shut for your safety.”'], ['The crowd at the gate', 'They have stopped asking to be let in. They have started to push.']], end: 'The bridge is open, and thousands cross it for higher ground. Theano says there may still be time.' },
  { act: 1, name: 'The Racecourse', d: 'The races still run every day. When the stands shake, the crowd cheers louder to cover it.', lord: 'siren', lordName: 'The Voice of the Games', lordHp: 11000, hard: 1.25, time: 360, decay: .4, mix: ['thrall', 'thrall', 'siren', 'puffer', 'crab', 'talos'], champs: ['siren', 'crab'],
    talk: [['Kallias, from the owner\'s box', '“A tremor? Add a lap. Give them something to watch.”'], ['The crowd', 'A row of seats falls into the canal. The race goes on.']], end: 'Theano reads her sums aloud from the judges\' box. This time the crowd goes quiet and listens.' },
  { act: 1, name: 'The Debt Foundries', d: 'People who owe Kallias money cast the last parts of his Engine here.', lord: 'puffer', lordName: 'The Crucible', lordHp: 13500, hard: 1.33, time: 390, decay: .55, mix: ['thrall', 'puffer', 'thrall', 'talos', 'crab', 'siren'], champs: ['talos', 'puffer'],
    talk: [['Kallias, over the foundry bells', '“When it runs, every debt here is forgiven. You have my word.”'], ['A smith, not looking up', '“He means it, you know. That is the worst part.”']], end: 'The furnaces are cold and the debt rolls are burning. The Engine already has every part it needs.' },
  { act: 1, name: 'The Orichalcum Gate', d: 'The second bridge. Beyond it the lawns are still green.', lord: 'talos', lordName: 'Talos, the Overseer', lordHp: 17000, hard: 1.42, time: 420, decay: .35, gate: 1, mix: ['thrall', 'talos', 'crab', 'thrall', 'siren', 'puffer'], champs: ['talos', 'siren'],
    talk: [['Theano, by signal mirror', '“The outer quays are under. Everyone got out. Because of you, everyone got out.”'], ['Kallias, over the city horns', '“Whoever you are, I am trying to save them too.”']], end: 'Talos falls across the bridge and holds it open. Behind you, the outer city is ankle deep.' },
  { act: 2, name: 'The Guards\' Garden', d: 'The king\'s most trusted guards live here, among fountains nobody has told about the drought.', lord: 'thrall', lordName: 'The Polemarch', lordHp: 20000, hard: 1.5, time: 420, decay: .06, mix: ['thrall', 'thrall', 'siren', 'crab', 'jelly', 'talos'], champs: ['thrall', 'talos'],
    talk: [['A guest on a terrace', '“Is that noise going to last through dinner?”'], ['Kallias, over the city horns', '“One more day. I only need one more day.”']], end: 'The guards who are left take off their helmets and ask you what they should do.' },
  { act: 2, name: 'The House of the Ten Kings', d: 'Ten golden kings, and a hall of buyers waiting for their share of a god.', lord: 'siren', lordName: 'The Oracle of the Portion', lordHp: 24000, hard: 1.58, time: 450, decay: .1, mix: ['thrall', 'siren', 'puffer', 'talos', 'jelly', 'thrall'], champs: ['siren', 'talos'],
    talk: [['The Oracle', '“Poseidon is almost gone from the ground. Can you not feel how light it is?”'], ['Theano, by signal mirror', '“It is his power that holds the island still. Kallias is draining the floor we stand on.”']], end: 'The buyers run for their boats. Every one of them had already paid.' },
  { act: 2, name: 'The Bridge of Kings', d: 'The king gave Kallias the temple in return for a longer life. He has had eleven extra years.', lord: 'king', lordName: 'Thalassor, the Last King', lordHp: 28000, hard: 1.66, time: 480, decay: .15, gate: 1, mix: ['thrall', 'talos', 'siren', 'puffer', 'crab', 'jelly'], champs: ['talos', 'siren'],
    talk: [['Theano, by signal mirror', '“If you stop him tonight, the island holds. I am almost sure of it.”'], ['Thalassor', '“My fathers carried the god lightly. I only ever carried the crown.”']], end: 'The king hands you the temple key. He felt the god leave years ago, he says, and told no one.' },
  { act: 3, name: 'The Temple of Poseidon', d: 'The Engine is running. Kallias believes he is an hour from saving everyone.', lord: 'kallias', lordName: 'Kallias, in the Portion Engine', lordHp: 15000, hard: 1.5, time: 150, decay: .1, mix: ['thrall', 'talos', 'siren', 'puffer'], champs: ['talos'],
    talk: [['Kallias', '“You came all this way to stop the cure?”'], ['The ground', 'It does not stop shaking now.']], end: 'Kallias shuts the Engine down with his own hands and reads Theano\'s sums to the last line. Then he sits on the temple floor. The last of the god left the ground an hour ago.' },
];
export const HALLS = RUNS.map(r => ({ ...ACTS[r.act], title: undefined, ...r }));
export const HUB = { ...ACTS[2], name: 'The Fountain Court', decay: .12 };
// What the hub says, by how many runs are won
export const STORY = ['Theano the astronomer has done the sums. When Kallias starts his Portion Engine, Atlantis goes under. Someone has to reach him first.',
  'The Salt Stairs are free. It is one street in a very large city, but it is a start.', 'The market lamps are lit. People have begun to say your name.', 'The first bridge is open. On the Great Ring they still think the shaking is part of the show.',
  'The crowd listened. Now the men who own the crowd are listening too.', 'The foundries are cold. The fountain here ran thin this morning.', 'The outer city is under water, and its people are safe on the Great Ring. It can still be stopped.',
  'The guards have opened the gardens to anyone who needs high ground.', 'The buyers have fled. Only the king stands between you and the temple.', 'You have the key. The fountain is dry. Go.',
  'In a single day and night of earthquakes and floods, Atlantis went under. Here at the fountain it is still the morning before.'];
export const LAST_WORDS = ['In a single day and night of earthquakes and floods, Atlantis goes under. The boats you freed row for open water. No one writes down whether they reach it.', 'And Zeus, seeing what had become of them, gathered all the gods into his holiest house, at the middle of the world, and when he had gathered them he said'];

const won = n => m => m.done.includes(n);
export const HEROES = {
  hoplite: { name: 'Kleon', job: 'Hoplite', d: 'Sweeps a trident that throws lightning into the crowd. Every third blow spins full circle.', kind: 'sweep', el: 'zap', hp: 120, dmg: 15, rate: 1.25, range: 3.9, arc: 1.9, speed: 5, def: 2, look: { skin: 0xc08a64, cloth: 0xf0e8d8, metal: 0xe0a83c, crest: 0xd8301f, cape: 0xc8281c, weapon: 'trident', edge: 0x30d8ff, q: 14, core: 0x30d8ff } },
  harpooner: { name: 'Ianthe', job: 'Boltcaster', d: 'Fires frost-tipped bolts that run through the ranks and freeze them.', kind: 'harpoon', el: 'chill', hp: 90, dmg: 17, rate: 1.55, range: 15, speed: 5.5, def: 0, pierce: 2, need: 'Free the Salt Stairs', open: won(0), look: { skin: 0xb07850, cloth: 0xf4efe2, metal: 0xc8ccd0, hair: 0x3a2018, cape: 0x1f7a8c, weapon: 'harpoon', edge: 0x30d8ff, q: 14, core: 0x30d8ff } },
  tidecaller: { name: 'Mestra', job: 'Aethermancer', d: 'Throws captive stars that burst into flame on the first thing they touch.', kind: 'orb', el: 'burn', hp: 80, dmg: 21, rate: 1.05, range: 13, speed: 5.1, def: 0, burst: 2.3, need: 'Defeat Karkinos', open: won(2), look: { skin: 0x8a5a40, cloth: 0xf0e8d8, metal: 0xe0a83c, hair: 0x201820, cape: 0x3a3fae, weapon: 'staff', edge: 0xff8a28, q: 14, core: 0xff8a28, halo: 1 } },
  discobolos: { name: 'Lykos', job: 'Discus champion', d: 'Hurls a heavy bronze disc that rolls slowly through a whole crowd.', kind: 'harpoon', disc: 1, hp: 105, dmg: 19, rate: 1.1, range: 13, speed: 5.7, def: 1, pierce: 9, need: 'Win over the Racecourse', open: won(3), look: { skin: 0x9a6a48, cloth: 0xd8b048, metal: 0xc87a34, hair: 0x6a4a28, cape: 0xe0a020, weapon: 'discus', edge: 0xffb040, q: 14, core: 0xffb040 } },
  founder: { name: 'Theron', job: 'Foundryman', d: 'Slow, heavy maul blows that crack the ground and set it alight.', kind: 'maul', el: 'burn', hp: 150, dmg: 34, rate: .82, range: 2.5, speed: 4.6, def: 4, need: 'Close the Debt Foundries', open: won(4), look: { skin: 0xa87858, cloth: 0x4a3426, metal: 0x8a8f96, hair: 0x2a2420, cape: 0x6a3020, weapon: 'maul', edge: 0xff8a30, q: 14, core: 0xff8a30, scale: 1.06 } },
  engineer: { name: 'Phaidra', job: 'Siege engineer', d: 'Fires volleys of poisoned bolts, lobs gas and fire grenades, and sets up a ballista. Fire makes the gas explode.', kind: 'engineer', el: 'venom', hp: 85, dmg: 5.9, rate: 1.15, range: 13, speed: 5.3, def: 0, pierce: 1, look: { skin: 0xb07c56, cloth: 0x54603a, metal: 0x9a7a4c, trim: 0xd89a40, hair: 0x5a2a18, weapon: 'crossbow', edge: 0x8ae020, q: 14, core: 0xff8a28, pack: 1 } },
  guard: { name: 'Nerea', job: 'Palace guard', d: 'Twin blades, very fast and very close.', kind: 'sweep', hp: 95, dmg: 9.5, rate: 2.7, range: 3, arc: 2.3, speed: 6, def: 1, need: 'Win the Guards\' Garden', open: won(6), look: { skin: 0xc89a78, cloth: 0xf4f0ff, metal: 0xd8dce4, crest: 0x2458b0, cape: 0x2458b0, weapon: 'blades', edge: 0x60ffd8, q: 14, core: 0x60ffd8 } },
};
// Traits and gear add to the same stat table. Percent stats are fractions.
export const STATS = {
  dmg: ['damage', 1], rate: ['attack speed', 1], area: ['area', 1], crit: ['critical chance', 1], critMul: ['critical damage', 1], multi: ['multistrike', 1], force: ['knockback', 1],
  spell: ['ability damage', 1], cool: ['ability haste', 1], hp: ['health', 0], regen: ['health per second', 0], def: ['defence', 0], speed: ['move speed', 1], reach: ['pickup radius', 1], xp: ['experience', 1], pierce: ['pierce', 0], leech: ['health per 20 kills', 0],
  toxin: ['poison damage', 1], gren: ['grenade damage', 1], siege: ['ballista damage and working time', 1], venom: ['chance for your weapon to poison', 1],
  burn: ['chance for your weapon to burn', 1], chill: ['chance for your weapon to chill', 1], zap: ['chance for your weapon to arc lightning', 1],
};
export const statLine = ([k, v]) => `${v > 0 ? '+' : ''}${STATS[k][1] ? Math.round(v * 100) + '%' : +v.toFixed(1)} ${STATS[k][0]}`;
export const TRAITS = [
  { id: 'might', name: 'Earthshaker\'s might', s: { dmg: .15 } }, { id: 'frenzy', name: 'Quickened gears', s: { rate: .12 } }, { id: 'swell', name: 'Wide aperture', s: { area: .14 } },
  { id: 'eye', name: 'Archer\'s lens', s: { crit: .07, critMul: .1 } }, { id: 'cruel', name: 'Orichalcum edge', s: { critMul: .35 } }, { id: 'echo', name: 'Twin circuit', s: { multi: .18 } }, { id: 'under', name: 'Ram piston', s: { force: .4, dmg: .05 } },
  { id: 'rite', name: 'Aether resonance', s: { spell: .2 } }, { id: 'haste', name: 'Overclocked core', s: { cool: .12 } }, { id: 'whale', name: 'Bull\'s heart', s: { hp: 25 } }, { id: 'salt', name: 'Nectar drip', s: { regen: .8, hp: 5 } },
  { id: 'shell', name: 'Bronze plating', s: { def: 2 } }, { id: 'fin', name: 'Winged sandals', s: { speed: .08 } }, { id: 'pull', name: 'Lodestone heart', s: { reach: .4, xp: .05 } }, { id: 'lore', name: 'Library of Atlantis', s: { xp: .14 } },
  { id: 'ember', name: 'Ember oil', s: { burn: .2, dmg: .04 } }, { id: 'rimeedge', name: 'Winter-tempered edge', s: { chill: .2, dmg: .04 } }, { id: 'live', name: 'Live wire', s: { zap: .15, dmg: .04 } },
  { id: 'asp', name: 'Asp oil', s: { venom: .25, dmg: .04 } }, { id: 'fester', name: 'Festering draught', s: { toxin: .3 } },
  { id: 'charge', name: 'Bigger charges', s: { gren: .3, area: .05 }, only: 'engineer' }, { id: 'crew', name: 'Siege crew', s: { siege: .35 }, only: 'engineer' },
  { id: 'barb', name: 'Piercing prism', s: { pierce: 1, dmg: .05 }, only: 'harpooner engineer' },
];
export const TRAIT_MAX = 6, ABILITY_MAX = 5, ABILITY_SLOTS = 5;
export const ABILITIES = [
  { id: 'eel', name: 'Arc coil', d: 'Lightning leaps from machine to machine and shocks them.', up: 'Two more leaps, more damage.', cd: 2.4, dmg: 16 },
  { id: 'maelstrom', name: 'Tidal engine', d: 'A ring of sea water bursts from you and throws foes back.', up: 'Wider and heavier.', cd: 4.2, dmg: 26 },
  { id: 'urchin', name: 'Armillary guard', d: 'Ringed spheres orbit you, grinding what they touch.', up: 'One more sphere.', cd: 0, dmg: 11 },
  { id: 'anchor', name: 'Obelisk drop', d: 'Marble obelisks fall out of the sky onto the crowd.', up: 'One more obelisk, more damage.', cd: 3, dmg: 42 },
  { id: 'hands', name: 'Crystal garden', d: 'Ice crystals grow through the floor, chilling and cutting.', up: 'Larger, longer, sharper.', cd: 5, dmg: 9 },
  { id: 'teeth', name: 'Discus array', d: 'Golden discs fly out in every direction.', up: 'Three more discs.', cd: 2.8, dmg: 14 },
  { id: 'flame', name: 'Foundry breath', d: 'A roaring cone of fire that sets machines alight.', up: 'Longer reach, hotter fire.', cd: 3.2, dmg: 9 },
  { id: 'meteor', name: 'Falling embers', d: 'Fireballs drop on the crowd and leave the ground burning.', up: 'One more fireball, more damage.', cd: 3.8, dmg: 30 },
  { id: 'storm', name: 'Judgement of Zeus', d: 'Lightning strikes from the sky. Shocked machines take more damage.', up: 'One more strike, more damage.', cd: 2.9, dmg: 36 },
  { id: 'rime', name: 'Breath of Boreas', d: 'A wave of frost rolls out and freezes machines where they stand.', up: 'Wider, colder, longer.', cd: 5.5, dmg: 20 },
  { id: 'venom', name: 'Hemlock mist', d: 'A poison cloud creeps after the crowd. Poison builds up inside it, spreads on death, and fire sets it off.', up: 'Larger, longer, stronger.', cd: 5, dmg: 7 },
  { id: 'shark', name: 'Bronze dolphin', d: 'A clockwork dolphin swims the air and hunts for you.', up: 'Faster, larger, stronger.', cd: 0, dmg: 24 },
];
export const SLOTS = ['weapon', 'helm', 'chest', 'boots', 'ring', 'charm'], RANKS = 5;
export const gearStats = (g, rank = 1) => Object.fromEntries(Object.entries(g.s).map(([k, v]) => [k, v < 0 ? v : v * (1 + .2 * (rank - 1))]));
export const GEAR = [
  { id: 'gaff', slot: 'weapon', name: 'Harbour Gaff', s: { dmg: .18, force: .3 } }, { id: 'whip', slot: 'weapon', name: 'Charioteer\'s Edge', s: { rate: .26, dmg: -.05 } }, { id: 'sledge', slot: 'weapon', name: 'Foundry Sledge', s: { dmg: .42, rate: -.12 } }, { id: 'portion', slot: 'weapon', name: 'Blade of the Portion', s: { crit: .12, critMul: .25 } },
  { id: 'twin', slot: 'weapon', name: 'Twin-cast Bronze', s: { multi: .34 } }, { id: 'rod', slot: 'weapon', name: 'Theano\'s Sighting Rod', s: { area: .24, spell: .1 } }, { id: 'thirst', slot: 'weapon', name: 'Thirsting Spear', s: { leech: 4, dmg: .12 } }, { id: 'proto', slot: 'weapon', name: 'Kallias\'s Prototype', s: { spell: .42, hp: -15 } },
  { id: 'asptooth', slot: 'weapon', name: 'Asp-tooth Edge', s: { venom: .35, toxin: .15, dmg: .06 } }, { id: 'medea', slot: 'charm', name: 'Medea\'s Vial', s: { toxin: .4, burn: .1 } },
  { id: 'cap', slot: 'helm', name: 'Toll-keeper\'s Cap', s: { xp: .15, reach: .3 } }, { id: 'mantle', slot: 'chest', name: 'Gardener\'s Mantle', s: { regen: 2, hp: 20 } }, { id: 'runner', slot: 'boots', name: 'Dockrunner\'s Sandals', s: { speed: .12 } }, { id: 'spurs', slot: 'boots', name: 'Racecourse Spurs', s: { speed: .06, rate: .1 } }, { id: 'greaves', slot: 'boots', name: 'Palace Greaves', s: { def: 3, hp: 15 } }, { id: 'waders', slot: 'boots', name: 'Tidewalker Boots', s: { area: .1, cool: .1 } },
  { id: 'diver', slot: 'helm', name: 'Lens of Archimeda', s: { crit: .1, area: .1 } }, { id: 'antlers', slot: 'helm', name: 'Aether Laurel', s: { spell: .25, hp: -10 } }, { id: 'visor', slot: 'helm', name: 'Polemarch\'s Visor', s: { def: 3, dmg: .1 } },
  { id: 'nacre', slot: 'chest', name: 'Nacre Cuirass', s: { hp: 45, def: 1 } }, { id: 'shroud', slot: 'chest', name: 'Cloak of the West Wind', s: { speed: .1, regen: 1.2 } }, { id: 'slag', slot: 'chest', name: 'Forge-master\'s Plate', s: { def: 6, speed: -.06 } },
  { id: 'eelring', slot: 'ring', name: 'Flywheel Band', s: { rate: .22 } }, { id: 'kingring', slot: 'ring', name: 'Signet of Atlas', s: { dmg: .28 } }, { id: 'moon', slot: 'ring', name: 'Gemini Ring', s: { multi: .3 } },
  { id: 'lantern', slot: 'charm', name: 'Lodestar Compass', s: { reach: .6, xp: .12 } }, { id: 'heart', slot: 'charm', name: 'Ambrosia Engine', s: { leech: 5, hp: 20 } }, { id: 'conch', slot: 'charm', name: 'Triton\'s Resonator', s: { cool: .25, spell: .1 } },
];
export const UPGRADES = [
  { id: 'hp', name: 'Gymnasium training', s: { hp: 12 }, max: 6, cost: 40 }, { id: 'dmg', name: 'Bronze arm', s: { dmg: .07 }, max: 6, cost: 50 }, { id: 'def', name: 'Tempered armour', s: { def: 1 }, max: 5, cost: 60 }, { id: 'rate', name: 'Drill yard', s: { rate: .04 }, max: 5, cost: 55 },
  { id: 'spell', name: 'Aether tuning', s: { spell: .07 }, max: 5, cost: 50 }, { id: 'crit', name: 'Archery range', s: { crit: .02 }, max: 5, cost: 55 }, { id: 'speed', name: 'Running track', s: { speed: .03 }, max: 4, cost: 55 }, { id: 'regen', name: 'Spring water', s: { regen: .35 }, max: 4, cost: 60 },
  { id: 'xp', name: 'Academy schooling', s: { xp: .06 }, max: 4, cost: 60 }, { id: 'reroll', name: 'Oracle\'s dice', t: '+1 reroll per run', max: 4, cost: 45 }, { id: 'breath', name: 'Phoenix circuit', t: 'Rise once per run at half health', max: 1, cost: 300 },
];
export const upCost = (u, lv) => Math.round(u.cost * (1 + lv * .9));

// reach: melee distance beyond touching. xp: gem value.
export const FOES = {
  thrall: { name: 'Bronze hoplite', hp: 15, dmg: 8, speed: 3, r: .5, xp: 1, atk: 'melee', h: 2 },
  crab: { name: 'Harbour crab', hp: 48, dmg: 10, speed: 2.2, r: .85, xp: 3, atk: 'charge', cd: 4, h: 1.5 },
  puffer: { name: 'Volatile core', hp: 14, dmg: 15, speed: 3.7, r: .5, xp: 2, atk: 'burst', fly: 1, h: 1.6 },
  jelly: { name: 'Lantern drone', hp: 26, dmg: 9, speed: 1.9, r: .65, xp: 3, atk: 'radial', cd: 5, keep: 7, fly: 1, h: 2.8 },
  siren: { name: 'Oracle automaton', hp: 30, dmg: 10, speed: 2.6, r: .5, xp: 3, atk: 'volley', cd: 3.6, keep: 8.5, h: 2.1 },
  talos: { name: 'Colossus', hp: 150, dmg: 18, speed: 1.9, r: 1, xp: 8, atk: 'slam', cd: 2.8, heavy: 1, h: 3.2 },
  kallias: { name: 'Kallias', hp: 1, dmg: 20, speed: 2.8, r: 1.4, xp: 0, atk: 'lord', cd: 1.2, heavy: 1, h: 5 },
  king: { name: 'King', hp: 1, dmg: 22, speed: 3, r: 1.4, xp: 0, atk: 'lord', cd: 1.3, heavy: 1, h: 4.8 },
};
export const xpNeed = l => Math.round(5 + l * 3.2 + l ** 1.75 * .75);

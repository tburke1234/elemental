// Every number a designer would tune lives here.
// The fight rules are the ones from Robot Fight (brawl). The powers are the ones from Elemental Arena:
// same names, timing, recharge and share of a health bar. There a fighter has 200 health, here 2,000, so damage is x10.
export const sec = s => Math.round(s * 60);           // the fight runs at 60 steps a second
export const ESCAPE_STEPS = [1, 5];                   // a dash breaks out of a combo after hit 2, or after hit 6 (the second one in the air)
// edge: how far the stage reaches to each side. pit: how far down is out. fall: share of a full health bar that a fall costs (1 = lose the round).
export const RULES = { roundTime: 99, winsNeeded: 2, walk: 3.4, edge: 6.2, pit: -7.5, fall: .25, escapeCd: sec(7) };
// A jump, a second jump in the air, and a short dash (Elemental Arena: 0.2 s, ready again after 1.1 s, once per time in the air).
export const JUMP = { first: .128, second: .124, drift: .06, turn: .0055 };
export const DASH = { cd: sec(1.1), time: 13, speed: .23 };
/** The platform, front to back, and where the far side of the gap begins. */
export const STAGE = { front: 2.4, back: 2.6, bank: 4.2 };

// To add an element: give it an entry here, its powers in ABILITIES, and what they do in sim.js (runAbility).
export const ELEMENTS = {
  earth: { name: 'Earth', role: 'Heavy and slow', hp: 2000, speed: .85, punch: 30, abilities: ['boulder', 'spikes', 'grab', 'mountain'], ult: 'quake',
    // the colour of this element: c1 and c2 are the dirt, light and cracks between his stones, spark is what flies off his blows, dust is what he kicks up.
    // Give every element its own, and all of him glows in it (water: blue).
    colors: { c1: 0x9a6b3c, c2: 0xd9b27c, spark: '#ffb35c', trail: '#ffc890', dust: '#e9d3ae' },
    about: 'Living stone around a glowing core. He is slow on his feet, but every power moves the ground itself.' },
  water: { name: 'Water', role: 'Stun and trap', hp: 2000, speed: 1, punch: 30, abilities: ['beam', 'bubble', 'whip', 'dolphins'], ult: 'whirlpool',
    colors: { c1: 0x1a78c2, c2: 0x74dcff, spark: '#62ccff', trail: '#a6e6f8', dust: '#dcf7ff' },
    about: 'The same stone, with the sea inside it. He is lighter on his feet, holds you where he wants you, and lets his dolphins do the rest.' },
  fire: { name: 'Fire', role: 'Fast, burns', hp: 1800, speed: 1.06, punch: 30, abilities: ['fireball', 'flames', 'blaze', 'dragon'], ult: 'sun',
    colors: { c1: 0xb01c04, c2: 0xff5a14, spark: '#ff5a1f', trail: '#ff9a4a', dust: '#eebf9c' },
    about: 'The same stone, with a furnace inside it. He is quick, and whatever he touches keeps burning after he has moved on. Even his uppercut sets them on fire.' },
  air: { name: 'Air', role: 'Quick, big pushes', hp: 2150, speed: 1.2, punch: 33, abilities: ['blade', 'gust', 'blink', 'tornado'], ult: 'skybreaker',
    colors: { c1: 0x2f9c7c, c2: 0xaef5da, spark: '#8df2cf', trail: '#d2fff0', dust: '#e2f5ed' },
    about: 'The same stone, with the wind inside it. He is the quickest on his feet, he is never where you left him, and he loves to blow people off the edge.' },
  // mix: the two elements that make this one in the Mixing Lab. Until then it is locked.
  ice: { name: 'Ice', role: 'Freeze and shatter', hp: 1950, speed: 1.02, punch: 30, abilities: ['shards', 'prison', 'glacier', 'icequake'], ult: 'blizzard', mix: ['water', 'air'],
    colors: { c1: 0x62addf, c2: 0xe4f8ff, spark: '#c4f1ff', trail: '#eefbff', dust: '#eef8ff' },
    about: 'The same stone, frozen to the core. He slows you down, locks you in ice, and buries the whole map in snow.' },
  smoke: { name: 'Smoke', role: 'Hide and choke', hp: 1740, speed: 1.08, punch: 30, abilities: ['rings', 'bomb', 'vapor', 'phantom'], ult: 'titan', mix: ['fire', 'water'],
    colors: { c1: 0x55506a, c2: 0xcfc8ea, spark: '#cdc4ec', trail: '#e4def6', dust: '#c4bfd2' },
    about: 'The same stone, full of smoke. You lose sight of him, the air chokes you, and then he hits you from the side you were not looking at.' },
  nature: { name: 'Nature', role: 'Plants that fight', hp: 1850, speed: .98, punch: 30, abilities: ['chomper', 'swing', 'vine', 'flower'], ult: 'orchard', mix: ['earth', 'water'],
    colors: { c1: 0x2c7a1c, c2: 0xa8ee52, spark: '#9be24a', trail: '#d6f7a0', dust: '#d9dfae' },
    about: 'The same stone, with roots in every crack. His plants do half of the fighting: they bite, they grab, and they drink the life right out of you.' },
  magma: { name: 'Magma', role: 'Brings the volcano', hp: 1920, speed: .94, punch: 31, abilities: ['lavafist', 'lavastomp', 'lavacombo', 'meteors'], ult: 'eruption', mix: ['earth', 'fire'],
    colors: { c1: 0xd8380a, c2: 0xffd23f, lava: [0xb81603, 0xffc02e], spark: '#ff9a1c', trail: '#ffd98a', dust: '#b9a294' },
    about: 'The same stone, melted from the inside. His fists turn to lava, his stomps make the ground ripple, and in the end a whole mountain wakes up behind him.' },
  sand: { name: 'Sand', role: 'Buries and blinds', hp: 2010, speed: 1.06, punch: 31, abilities: ['sandball', 'tunnel', 'sandtwist', 'sandstorm'], ult: 'sandworm', mix: ['earth', 'air'],
    colors: { c1: 0xb98338, c2: 0xffe9b4, spark: '#efc774', trail: '#fff0c8', dust: '#e8cf9a' },
    about: 'The same stone, worn down by the wind. The ground belongs to him: he swims through it, he drowns you in it, and something very big lives below it.' },
  lightning: { name: 'Lightning', role: 'Zaps from far away', hp: 1900, speed: 1.16, punch: 30, abilities: ['zap', 'thunderfists', 'zigzag', 'bigstorm'], ult: 'thundergod', mix: ['fire', 'air'],
    colors: { c1: 0xd8a000, c2: 0xffec7a, spark: '#ffe83d', trail: '#fff9b8', dust: '#dfe3f4' },
    about: 'The same stone, with a thunderstorm trapped inside it. Blink and he has already hit you, and when the sky goes black it is too late to run.' },
  metal: { name: 'Metal', role: 'Armor and steel', hp: 1880, speed: .94, punch: 32, abilities: ['sawblade', 'ironskin', 'steelball', 'anvil'], ult: 'megamagnet', mix: ['earth', 'lightning'],
    colors: { c1: 0x5f6b78, c2: 0xf4f8fb, steel: true, spark: '#dfe7ee', trail: '#ffffff', dust: '#c9cdd2' },
    about: 'The same stone, with molten steel poured into every crack. He puts on armor, rolls right over you, and every piece of scrap for miles does what his fists say.' },
  robot: { name: 'Robot', role: 'Turns into a mech', hp: 2040, speed: .98, punch: 32, abilities: ['rocketfist', 'conveyor', 'laserfence', 'claw'], ult: 'mechsuit', mix: ['metal', 'lightning'],
    colors: { c1: 0x0f6f96, c2: 0x7df0ff, chip: true, spark: '#2fdcff', trail: '#c8fbff', dust: '#c3cad2' },
    about: 'The same stone, wired up from head to toe. His fists fly off, his floor moves, and when he has had enough of you he climbs into a giant mech.' },
};
// The five stones he can be made of, the same ones ELEMENT FUSION picks from.
export const STONES = { slate: 'Slate', grey: 'Grey', sand: 'Sand', clay: 'Clay', brown: 'Brown' };

// total: steps until he can act again. at: the key moment. range: distances (metres) at which the bot likes to use it.
// low: it also hits someone who is lying on the ground, or on the way down.
// chip: share of the damage that gets through a block. guard: how much block it costs. first: recharge at the start of a round.
export const ABILITIES = {
  boulder: { name: 'Boulder', low: true, text: 'Rolls at them. In the air, lift it and throw it', cd: sec(4), total: 48, rise: 11, at: 30, dmg: 100, v: .164, r: .63, chip: .25, guard: 61, range: [1.7, 9],
    air: { total: 42, rise: 3, at: 24, dmg: 110, splash: 66, near: 1.67, v: .228, float: 25 } },
  spikes: { name: 'Spikes', low: true, text: 'Grow taller along a line', cd: sec(6.5), total: 43, at: 16, dmg: 120, n: 9, every: 4, first: 1.09, gap: .95, h: .837, grow: .237, stay: 57, chip: .25, guard: 65, range: [1.2, 7.5] },
  grab: { name: 'Grab', low: true, text: 'Dash in and slam them. Ignores a block', cd: sec(8), total: 42, dash: [5, 25, .287], reach: 1.3, dmg: 150, slam: 31, slamTotal: 57, range: [1.6, 5] },
  mountain: { name: 'Mountain', low: true, text: 'Erupts inside the red circle. Hits don\'t stop him, and a block doesn\'t stop it', cd: sec(20), ready: sec(6), total: 96, mark: 3, at: 66, dmg: 240, r: 1.75, up: 114, stay: 150, h: 5.4, armored: true, range: [0, 8] },
  // Water. every: steps between hits while the beam is held. trap: how long they float. lash: when it leaves his hand. pull, lift: how long and how high it brings them in
  beam: { name: 'Beam', text: 'Hold the button to keep it going. It stuns them, pushes them back and breaks boulders', cd: sec(5), total: 132, at: 12, min: 27, max: 108, tail: 12, every: 10, dmg: 18, hits: '18 damage a hit, up to 11 hits', stun: 44, push: .05, reach: 7.4, slope: .4, chip: .15, guard: 9, range: [1.1, 6.6], air: { float: 122, slope: 1 } },
  bubble: { name: 'Bubble', text: 'Traps them in a floating bubble. It hurts when it pops, and hitting them pops it early', cd: sec(9), total: 36, at: 12, dmg: 30, hits: '30 damage, and 110 more when it pops', v: .085, r: .42, life: 104, trap: 130, rise: .9, pop: 110, chip: .25, guard: 50, range: [1.4, 6.5] },
  whip: { name: 'Whip', low: true, text: 'Grabs them from far away and yanks them to you. Punch right after to start a combo', cd: sec(7), total: 52, at: 17, lash: 8, dmg: 60, reach: 4.6, pull: 17, lift: .75, stun: 46, chip: .2, guard: 43, range: [1.6, 4.4] },
  // Three dolphins cross the whole stage in two jumps. jump: how long one takes, apart: steps between two of them, rest: how long the first is under before it jumps again. lock: how long before it dives the place is fixed (the red circle). turn: how far past the middle that place can be. start: how far from the edge they come out.
  dolphins: { name: 'Dolphins', low: true, text: 'Three water dolphins leap across the whole map. They dive in where the enemy stands and take them under, then burst out again and throw them. Hits don\'t stop him, and a block doesn\'t stop it. Get out of the red circle', cd: sec(38), ready: sec(10), total: 56, at: 22, jump: 50, apart: 11, rest: 32, lock: 26, turn: 2.4, start: .7, high: 3.4, r: .65, dmg: 100, slam: 160, hits: '100 damage when they dive in, 160 more when they burst out again', armored: true, range: [1.2, 9] },
  // Fire. burn: how long they go on burning (BURN damage a second, but it never takes the last of their health). Water puts it out. Touching flames hurts too, see TOUCH.
  fireball: { name: 'Fireball', text: 'A fast shot that sets them on fire. In the air he throws three', cd: sec(2.3), total: 28, at: 11, dmg: 56, v: .185, r: .34, stun: 25, push: .09, burn: 110, chip: .2, guard: 29, range: [1.8, 8],
    air: { total: 43, at: [8, 17, 27], dmg: 40, v: .149, r: .25, burn: 72, float: 34 } },
  flames: { name: 'Flames', low: true, text: 'Hold the button to keep it going. Any part of the flames burns them, and the last of it blows them back', cd: sec(7), total: 146, at: 12, min: 26, max: 120, tail: 14, every: 9, dmg: 12, hits: '12 damage a hit, up to 14 hits, and they burn', stun: 20, push: .03, blow: .2, reach: 3.4, burn: 150, chip: .1, guard: 8, range: [.5, 2.7] },
  // end: the last step of the rush. tall, life: how high the trail burns and for how long.
  blaze: { name: 'Blaze', low: true, text: 'He turns into fire and shoots right through them. The trail he leaves goes on burning, and hurts them wherever they touch it', cd: sec(12), total: 33, at: 7, end: 20, v: .34, dmg: 80, hits: '80 damage, and more from the trail', up: .16, tall: 1.45, life: 105, burn: 60, chip: .25, guard: 50, range: [1.2, 5.6], air: { float: 24 } },
  // go: when it leaves him. v, turn: how fast it flies and how tightly it turns. long: how much of its path the body covers (steps). r: how thick the body is.
  dragon: { name: 'Dragon', low: true, text: 'A huge dragon of fire winds around him, glides at them, turns in a wide bow and comes back. The head bites, and every part of the body burns. A block takes half', cd: sec(32), ready: sec(8), total: 76, at: 6, go: 46, v: .108, turn: .058, life: 335, long: 70, r: .42, head: .95, dmg: 88, hits: '88 damage a bite, and more from the body', rest: 96, up: .15, burn: 60, chip: .5, guard: 60, armored: true, range: [1.4, 9] },
  // Air. slide: how far a blocked gust still pushes. far: how far away he can step from, ahead: how far he goes if they are further off. life, hold: how long the tornado lasts, and how long it spins them.
  blade: { name: 'Blade', text: 'A fast crescent of wind. In the air he throws two, crossed', cd: sec(1.8), total: 28, at: 9, dmg: 68, v: .1875, r: .42, stun: 22, push: .11, chip: .2, guard: 23, range: [1.6, 8.5],
    air: { total: 36, at: [8, 17], dmg: 50, v: .17, float: 26 } },
  gust: { name: 'Gust', text: 'One huge push. It blows them across the stage and sends their shots back at them', cd: sec(6), total: 44, at: 13, dmg: 70, reach: 3.1, knock: 2.1, up: .105, slide: .24, chip: .25, guard: 81, range: [.4, 2.8] },
  blink: { name: 'Step', low: true, text: 'He turns to wind, steps out behind them and knocks them into the air. Jump after them and punch', cd: sec(7), total: 42, at: 8, hit: 16, dmg: 110, far: 5.6, ahead: 3.1, reach: 1.9, up: .16, chip: .25, guard: 58, range: [1.7, 5.4] },
  tornado: { name: 'Tornado', low: true, text: 'It rises in the red circle and chases them. It pulls them in, spins them and throws them. Hits don\'t stop him, and a block doesn\'t stop it', cd: sec(45), ready: sec(10), total: 92, mark: 3, at: 66, dmg: 30, spin: 22, fling: 110, hits: '250 damage if it catches them', r: .85, v: .0185, grasp: 3.4, pull: .034, life: 300, hold: 86, armored: true, range: [1.2, 8] },
  // Ice, after the powers in Elemental Fusion. chill: how long it slows them down (see CHILL). fan: how far the icicles spread (radians), aim: which way the middle one goes.
  shards: { name: 'Ice Shards', text: 'A fan of five icicles that slow them down. In the air he throws a ring of eight', cd: sec(3), total: 33, at: 12, n: 5, dmg: 26, hits: '26 damage for each one, up to 5', v: .19, r: .16, fan: .40, aim: .05, stun: 24, push: .035, chill: 100, chip: .2, guard: 8, range: [1.2, 7],
    air: { total: 38, at: 11, n: 8, dmg: 34, v: .17, fan: 3.0, aim: -1.571, float: 24 } },
  // mark: the cold closes in. lock: from here on it stays where it is. at: the block shoots up, r wide and up to `high` off the floor. hold: how long they are frozen, mash: how much of that every button they press takes off.
  // burst: when the ice breaks. shatter: a hard hit breaks it early, and does this many times its damage on top.
  prison: { name: 'Ice Prison', low: true, text: 'Cold closes in around them and freezes them in a block of ice. Punch them while they can\'t move: the uppercut shatters it and hurts far more', cd: sec(9), total: 42, mark: 4, lock: 15, at: 22, far: 7.4, v: .05, r: .95, high: 1, dmg: 40, hits: '40 damage, and 90 more when the ice breaks', hold: 100, mash: 3, burst: 90, shatter: 1.6, chill: 110, chip: .5, guard: 55, range: [1.2, 6.6] },
  // h, grow: how tall the first spike is, and how much taller each one gets. lean, tilt: the same for how far they lean over (radians). wider: how much further apart they stand each time. stay: then they break.
  glacier: { name: 'Ice Spikes', low: true, text: 'A line of ice spikes races across the floor. Each one is bigger than the last and leans further over', cd: sec(7), total: 44, at: 16, dmg: 125, n: 8, every: 4, first: 1.2, gap: .90, wider: .07, h: 1.0, grow: .55, lean: .08, tilt: .105, stay: 54, chill: 120, chip: .25, guard: 65, range: [1.2, 8] },
  // near, clear: how close they must be for the fists to hit, and how high up is safe. spikes: how far from him each ring stands, how tall it is, and when it comes up after the slam. stay: then they break.
  icequake: { name: 'Ice Quake', low: true, text: 'He slams both fists into the ground, and giant ice spikes burst up all around him. Hits don\'t stop him', cd: sec(16), ready: sec(5), total: 62, at: 25, dmg: 80, near: 1.6, clear: .6, spikes: [[1.3, 2.1, 3], [2.2, 3.3, 7], [3.2, 4.5, 11], [4.25, 5.7, 15]], spikeDmg: 130, hits: '80 damage from the fists, and 130 more from the spikes', stay: 58, chill: 150, chip: .3, guard: 80, armored: true, range: [0, 4.6] },
  // Smoke, after the powers in Elemental Fusion. choke: how long they cough (see CHOKE). r, swell, most: how big a ring starts, how fast it grows, and how big it gets.
  rings: { name: 'Smoke Rings', text: 'Three rings of smoke that swell as they fly and go right through whoever they hit. In the air he blows them down at them', cd: sec(4.5), total: 42, at: [11, 18, 25], n: 3, dmg: 21, hits: '21 damage for each ring, up to 3, and a little more in the smoke behind them', v: .135, r: .36, swell: .0115, most: .95, stun: 27, push: .04, choke: 80, chip: .2, guard: 14, range: [1.3, 7.5], air: { total: 42, at: [8, 14, 20], v: .15, float: 28 } },
  // v, lift, drop: how it flies. hop: how it bounces, once. near: how close to the bang hurts. cloud: how big it is, how long it hangs there, and what it does to them: see CHOKE.
  bomb: { name: 'Smoke Bomb', low: true, text: 'It bounces once and bursts into a thick cloud. In there you can hardly see him and shots fly straight through him. The other one chokes, loses health and has smoke drifting over their screen', cd: sec(11), total: 32, at: 12, dmg: 30, hits: '30 damage, and 20 a second for as long as they stay in the cloud', v: .085, lift: .07, drop: .0075, hop: .055, near: 1.5, stun: 28, push: .05, choke: 100, chip: .3, guard: 30, range: [.6, 5.4], cloud: { r: 2.3, time: sec(5) }, air: { total: 34, at: 9, v: .19, float: 20 } },
  // go, end: from when to when he is smoke. far: from how far away he finds them, past: where he comes out behind them, ahead: how far he goes if he doesn't.
  vapor: { name: 'Smoke Dash', low: true, text: 'He turns to smoke, pours right through them and stands behind them. Nothing can touch him on the way, and the smoke he leaves behind hurts too. Punch right after. In the air he dives down on them', cd: sec(7.5), total: 40, at: 7, go: 7, end: 19, far: 5.4, past: 1.3, ahead: 4, dmg: 58, stun: 41, choke: 110, chip: .25, guard: 50, range: [1.3, 5.2], trail: 95, air: { at: 6, v: .34, rest: 20, dmg: 68, splash: 1.5, knock: .3, up: .16, float: 90 } },
  // vanish: he is gone. blows: when each one lands, the last one is himself. lock: this many steps before the first one it is settled where it comes from. miss: when he can act again if that one didn't land.
  phantom: { name: 'Phantom Strike', low: true, text: 'He melts away. If the first blow lands, four more come out of the smoke, from every side. Jump, dash or block the first one', cd: sec(18), ready: sec(6), total: 108, at: 30, vanish: 9, lock: 13, blows: [30, 40, 49, 59, 76], back: 9, far: 8, reach: 1.45, dmg: 30, last: 70, hits: '190 damage if the first blow lands', stun: 40, choke: 130, chip: .5, guard: 60, miss: 62, range: [1.2, 7] },
};
// Nature, the four plants from Elemental Arena (Chomper, Vine Swing and Grabby Vine, with the timing they have there), and a giant flower.
Object.assign(ABILITIES, {
  // share, near, far: where he plants it, on the way to them. see: how close they must come. wind: it opens wide, then it bites, that far. rest: until the next bite. tough: how many hits it takes.
  chomper: { name: 'Chomper', low: true, text: 'He plants a flytrap. It bites whoever comes too close, up to three times. Two punches are enough to break it, and fire burns it', cd: sec(8), total: 38, at: 18, share: .65, near: 1.5, far: 3.4, life: sec(7.6), grow: 16, see: 2.7, high: 2.3, wind: 13, reach: 2.75, rest: 78, bites: 3, dmg: 40, stun: 38, push: .03, tough: 2, chip: .25, guard: 34, hits: '40 damage for each bite, up to 3', range: [1.3, 6] },
  // go: from when on he hangs on the vine, swing: how long that takes. R: the least the vine is long. a1, a2: from how far back it starts and how far forward it ends (radians). hop, fling: how he lets go.
  swing: { name: 'Vine Swing', low: true, text: 'A vine drops out of the sky. He swings across the map on it and kicks them on the way. It works in the air too', cd: sec(7), total: 90, at: 6, go: 6, swing: 36, R: 5.2, a1: .62, a2: .88, most: 8.4, least: 2.4, hop: .10, dmg: 105, knock: .9, up: .165, chip: .25, guard: 60, range: [1.8, 8], air: { at: 6, float: 90 } },
  // v: how fast it runs, wave: how long one arch of it is, high: how far it comes out. grip: how close it must come. pull: how fast it drags them back. bump: each time they go through the floor. near: where it lets go of them.
  vine: { name: 'Grabby Vine', low: true, text: 'A vine dives in and out of the ground, grabs them, and drags them back to you through the dirt. A block doesn\'t stop it. Jump over it', cd: sec(9), total: 74, at: 18, v: .205, wave: 1.6, high: 1.45, grip: .66, top: 1.0, most: 10.6, pull: [.035, .0028, .165], dmg: 36, bump: 26, last: 36, stun: 44, near: 1.28, hits: '36 damage for the grab, 26 each time they go through the floor, and 36 at the end', range: [1.8, 9] },
  // at: the seed goes into the floor. open: that long after it the flower is wide open. time: how long it drinks. r: how close is too close, near: this close it drinks more. every, sip, gulp: how much, and how often. heal: the share of it that he gets. pull: how hard it draws them in. fade: how long it takes to wither.
  flower: { name: 'Life Bloom', low: true, text: 'A giant pink flower grows where they stand and opens. Its sweet scent draws in whoever comes near, and it drinks their life and gives it to you. Stay out of the pink ring', cd: sec(18), ready: sec(6), total: 50, at: 20, open: 44, time: sec(5), r: 2.9, near: 1.4, high: 3.3, every: 12, sip: 7, gulp: 10, heal: .6, pull: .016, fade: 50, dmg: 220, hits: '35 to 50 damage a second to anyone near it, and you get more than half of it as health', armored: true, range: [0, 7] },
});
// Magma: a fist of lava, a stomp that makes the ground ripple, a combo, and a rain of meteors. Whoever touches lava burns.
Object.assign(ABILITIES, {
  // out: how many steps the arm takes to stretch, hold: how long it stays out, back: how long it takes to come home. reach: how far the fist gets. slope: how steeply he can aim. fat: how big the fist is.
  lavafist: { name: 'Magma Fist', low: true, text: 'His own fist turns to magma, swells up and stretches way out on an arm of lava. It knocks them away, smashes boulders, and works in the air too', cd: sec(4.5), total: 48, at: 13, out: 8, hold: 6, back: 13, reach: 5.8, slope: .5, fat: .62, dmg: 98, burn: 90, knock: .85, up: .1, chip: .25, guard: 50, range: [1.6, 6], air: { at: 13, float: 34 } },
  // v: how fast a ring runs, rings, gap: how many, and how many steps between them. reach: how far they go, high, wide: how tall and how thick. close, first: what it costs right next to him, and further away. rest: what a second ring costs whoever blocked or jumped the one before.
  lavastomp: { name: 'Magma Stomp', low: true, text: 'He stomps so hard that the ground ripples. Three rings of magma race out to both sides and throw them up, so you can jump after them. Jump over the rings', cd: sec(8), total: 40, at: 16, v: .15, rings: 3, gap: 11, reach: 5.7, high: .8, wide: .5, near: 1.5, close: 110, dmg: 85, burn: 80, knock: .4, up: .17, chip: .25, guard: 34, hits: '85 damage, or 110 right next to him', range: [0, 5] },
  // at: he takes off, v, run: how fast, and for how many steps at most. reach, high: how close he must come. miss: how long he slides if he gets nobody. blows: when each one lands, counted from the moment he has them. first, dmg, both: the shoulder, each fist, and both fists. last: the uppercut.
  lavacombo: { name: 'Magma Combo', low: true, text: 'He charges in with two molten fists. If he catches them: left, right, left, right, both fists, and an uppercut that blows lava out of the ground and sends them flying, so you can jump after them', cd: sec(10), total: 72, at: 12, v: .27, run: 20, reach: 1.45, high: .85, miss: 22, blows: [6, 14, 22, 30, 42, 58], first: 14, dmg: 15, both: 26, last: 54, stun: 30, knock: .35, up: .2, burn: 80, chip: .25, guard: 45, hits: '14 when he runs into them, 15 for each fist, 26 for both, and 54 for the uppercut', range: [1.6, 5.6] },
  // at: the first one is on its way. n, every: how many, and how many steps between them. fall: how long one falls. high, slant: from how far up, and from how far to the side. r: how close is too close. rest: how long nobody can be hit again. big: the last one. puddle, pr: the lava it leaves.
  meteors: { name: 'Meteor Barrage', low: true, text: 'He calls a barrage of magma meteors down from the sky. They rain on them one after another, and the last one is giant. Watch the red circles', cd: sec(18), ready: sec(6), total: 54, at: 22, n: 10, every: 18, fall: 52, high: 9.5, slant: 4.2, r: .85, dmg: 34, knock: .35, up: .02, stun: 20, rest: 24, burn: 50, puddle: sec(.8), pr: .5, big: { r: 1.6, dmg: 95, fall: 66, knock: .7, up: .18 }, hits: '34 damage for each meteor, and 95 for the giant one', range: [0, 8] },
});
/** Standing in a puddle of lava: this much, every so many steps, for as long as they stand in it. */
export const LAVA = { dmg: 9, every: 12, low: .3 };
// Sand, from Elemental Arena too: Sand Tornado and Burrow, and with a ball of sand that swallows them and a sandstorm.
Object.assign(ABILITIES, {
  // rise: it comes up out of the ground. v: how fast it rolls. r0, r1, r2: how big it starts, gets while it rolls, and gets with them in it. grow, swell: how fast. hold: how long it keeps them. squeeze, burst: what that costs. miss: when it bursts next to them. lies: how long the sand stays, slow: how much slower they are in it.
  sandball: { name: 'Sand Ball', low: true, text: 'He pulls a ball of sand out of the ground and sends it rolling. Whoever it hits becomes part of the ball. It keeps growing and sucking up sand, then it bursts and leaves sand everywhere', cd: sec(7), total: 40, at: 14, rise: 12, v: .135, r0: .52, r1: 1.05, r2: 1.75, grow: .0085, swell: .0185, life: 84, dmg: 30, squeeze: 12, hold: 62, burst: 74, miss: 45, knock: .5, up: .16, slow: .35, lies: sec(4.5), hits: '140 damage if it catches them, 45 if it only bursts next to them', range: [1.4, 8] },
  // at: he is under the floor. v: how fast he digs. most: how long at most. swell: the floor bulges before he comes out. r, high: how close he must be. up: how high he flies.
  tunnel: { name: 'Burrow', low: true, text: 'He dives under the sand, digs right up to them and bursts out with an uppercut. Nothing can touch him down there. In the air he dives straight down first', cd: sec(6.5), total: 200, at: 10, v: .18, most: 48, swell: 10, r: 1.1, high: 2.2, dmg: 120, knock: .3, up: .17, hop: .135, chip: .25, guard: 55, range: [1.4, 8], air: { at: 8, float: 300 } },
  // v: how fast it goes, sway: how far it wobbles on the way. grasp, pull: how far and how hard it sucks. r: how close is caught. hold: how long it takes them along. spin, fling: what that costs. dusty: this close to it there is sand all over their screen.
  sandtwist: { name: 'Sand Tornado', low: true, text: 'A tornado of sand that goes straight ahead across the whole map, takes them along and flings them. Their screen is full of sand', cd: sec(11), total: 42, at: 18, v: .072, sway: .16, beat: 64, r: .72, grasp: 3.1, pull: .032, life: sec(5.5), hold: 62, dmg: 30, spin: 20, fling: 75, dusty: 3.4, hits: '165 damage if it catches them', range: [1.2, 8] },
  // v, from: how fast it comes in, and from how far behind the edge. time: how long until its end has gone by too. every, nip: what it costs. push: how hard it blows.
  sandstorm: { name: 'Sandstorm', low: true, text: 'A wall of sand rolls over the whole map. It hurts them all the time, and they can barely see a thing. You see a lot more', cd: sec(20), ready: sec(5), total: 46, at: 20, v: .27, from: 5, time: sec(6.4), every: 20, nip: 9, push: .007, dmg: 140, hits: '27 damage a second, and half of that behind a block', range: [0, 9] },
});
// Lightning, with the four moves of Elemental Arena: Zap, Thunder Fists, Zigzag and the Big Storm.
Object.assign(ABILITIES, {
  // reach, high: how far it finds them. stay: how long the bolt can be seen.
  zap: { name: 'Zap', text: 'A bolt that hits the moment you press it, also in the air', cd: sec(3), total: 28, at: 5, reach: 7.4, high: 3.6, dmg: 58, stun: 30, push: .075, chip: .2, guard: 26, stay: 18, range: [1.5, 7.2], air: { at: 5, float: 24 } },
  // time: how long his fists stay charged, n: for how many punches. dmg: what each of them does on top of the punch.
  thunderfists: { name: 'Thunder Fists', text: 'Lightning strikes him and charges his fists. Each of his next four punches brings another bolt down on them', cd: sec(12), total: 42, at: 20, time: sec(9), n: 4, dmg: 46, hits: '46 more damage for each of the four punches', range: [0, 3.4] },
  // first: how long the first dash takes, reach: how far it goes. passes, beat: how often he goes through them after that, and how long each time takes. wide: how far out he turns round. miss: how long he stands there if he hit nothing.
  zigzag: { name: 'Zigzag', low: true, text: 'He turns into a bolt of lightning and bounces back and forth right through them, then slams them up in the air. Jump after them', cd: sec(8.5), total: 300, at: 7, first: 10, reach: 6.2, tall: 1.35, passes: 6, beat: 7, wide: 2.1, miss: 17, dmg: 30, cut: 15, last: 60, knock: .3, up: .172, chip: .4, guard: 46, hits: '30 damage, 15 for each pass, and 60 for the last one', range: [1.4, 6], air: { at: 7, float: 300 } },
  // n, every: how many bolts, and how often one comes, first: when the first circle appears. mark: how long a circle is there before the bolt. apart: how far next to them, lead: how many steps ahead of them. roll: how long the clouds take to come, fade: and to go.
  bigstorm: { name: 'Big Storm', low: true, text: 'Black clouds roll in over the whole map, and lightning keeps chasing them. The last bolt is the biggest. Keep moving', cd: sec(20), ready: sec(6), total: 46, at: 20, n: 15, every: 22, first: 36, mark: 30, apart: .95, lead: 2, roll: 40, fade: 60, r: .66, dmg: 34, stun: 20, push: .02, rest: 18, chip: .3, guard: 18, big: { mark: 48, lock: 24, r: 1.35, dmg: 95, knock: .6, up: .17 }, hits: '34 damage for each bolt, and 95 for the last one', range: [0, 9] },
});
// Metal: Saw Blade, Steel Ball and Anvil from Elemental Arena, the saw and Iron Skin from Elemental Fusion.
Object.assign(ABILITIES, {
  // out: how long until it turns back, slow: from when on it slows down for that. home: how fast it comes back.
  sawblade: { name: 'Saw Blade', text: 'A steel saw that flies out and comes back to him. It cuts them both ways. In the air he throws it down at them', cd: sec(4.6), total: 32, at: 12, v: .235, out: 30, slow: 18, home: .27, y: .95, r: .52, dmg: 50, stun: 28, push: .05, chip: .2, guard: 26, hits: '50 damage on the way out, and 50 on the way back', range: [1.6, 6.4], air: { at: 9, total: 34, float: 26 } },
  // time: how long he wears it. take: what is left of the damage he gets, give: how much harder he punches. thorns: what every punch costs whoever hits him. wait: how soon he can blast it off.
  ironskin: { name: 'Iron Skin', text: 'Steel plates full of spikes clamp on to him. He takes half the damage, punches harder, and hitting him hurts. Press it again to blast the plates off', cd: sec(12), total: 26, at: 15, time: sec(5), take: .5, give: 1.2, thorns: 14, wait: 26, hits: 'Punching him costs them 14, and blasting the plates off does 85', armored: true, range: [0, 5] },
  platebreak: { name: 'Plate Blast', low: true, text: '', cd: sec(12), total: 34, at: 9, r: 2.35, high: 2.5, dmg: 85, knock: .8, up: .14, chip: .25, guard: 50, armored: true, range: [0, 2.2] },
  // time: how long he rolls. gain: how fast he picks up speed. rest: how soon it can hit them again, most: how often. hop: how hard it jumps. take: what is left of the damage he gets. end: how long he takes to get up.
  steelball: { name: 'Steel Ball', low: true, text: 'He curls up into a steel ball and rolls right over them. Steer with left and right, jump with it, press again to stop. Hits don\'t stop it', cd: sec(11), total: 300, at: 13, time: 150, v: .158, gain: .0085, r: .66, dmg: 60, knock: .4, up: .158, rest: 36, most: 3, hop: .142, take: .4, chip: .3, guard: 45, end: 15, hits: '60 damage each time it hits them, up to 3 times', armored: true, range: [1.3, 7.5], air: { at: 13, float: 0 } },
  // fall: how long from the red circle until it lands, lock: and for the last of that the circle stays where it is. high: where it comes from. flat: how long they are squashed. stays, sinks: what happens to it after that.
  anvil: { name: 'Anvil', low: true, text: 'A giant anvil drops out of the sky and squashes them flat like in a cartoon. Get out of the red circle', cd: sec(12), ready: sec(4), total: 38, at: 12, fall: 50, lock: 21, v: .16, high: 10, r: .92, dmg: 120, flat: 66, chip: .3, guard: 80, stays: 34, sinks: 26, range: [0, 8] },
  // Robot. out: how long his fist flies before it turns around, home: how fast it comes back. carry, shove: how long it keeps pushing them, and how fast. pop: then it goes off.
  rocketfist: { name: 'Rocket Fist', text: 'His fist blasts off, drives them across the floor and blows up in their face. Then it flies back on to his arm. In the air he aims it down at them', cd: sec(4.8), total: 36, at: 10, v: .27, out: 24, home: .34, reach: .62, dmg: 45, stun: 36, carry: 13, shove: .125, pop: { dmg: 60, knock: .75, up: .125 }, chip: .2, guard: 34, hits: '45 damage when it hits, and 60 when it blows up', range: [1.7, 6.6], air: { at: 8, total: 34, float: 26 } },
  // long: how long the belt is, time: how long it runs. pull: how fast it carries them to him. bump: what the ride costs, toss: at the end of it they are thrown right over him.
  conveyor: { name: 'Conveyor Belt', low: true, text: 'A conveyor belt comes up out of the floor. It carries them straight to him and throws them up in the air behind him. Jump off it, and keep off it', cd: sec(11), ready: sec(2), total: 28, at: 13, long: 5.6, up: 9, time: 180, down: 16, pull: .066, bump: 24, toss: { dmg: 100, knock: .55, up: .178 }, chip: .3, guard: 44, hits: '24 damage on the belt, and 100 when it throws them', range: [1.2, 6] },
  // behind: how far behind them it comes up. high: jump over this. rest: how long until it can zap them again.
  laserfence: { name: 'Laser Fence', low: true, text: 'Two towers shoot up behind them with lasers in between. Every time they touch the fence it burns them and throws them back. They can jump over it', cd: sec(12), ready: sec(3), total: 27, at: 13, behind: 1.3, up: 10, time: sec(6), down: 14, high: 1.05, r: .34, dmg: 68, stun: 34, back: .17, rest: 44, most: 5, chip: .25, guard: 36, hits: '68 damage each time they touch it', range: [.5, 3] },
  // fall: the claw comes down, lock: for the last of that the circle stays where it is. lift: how long it takes them up, top: and how high. shakes, fling: and then it throws them on the floor.
  claw: { name: 'Giant Claw', low: true, text: 'A giant arcade claw drops out of the sky, picks them up, shakes them like a toy and slams them down. A block doesn\'t stop it. Get out of the red circle', cd: sec(15), ready: sec(5), total: 36, at: 12, fall: 54, lock: 22, v: .13, r: .86, high: 2.3, grab: 26, lift: 34, top: 2.4, shakes: [44, 56, 68], shake: 14, fling: 84, drop: 9, slam: { dmg: 95, knock: .7, up: .14 }, rise: 30, hits: '26 damage when it grabs them, 14 for each shake, and 95 for the slam', range: [0, 8] },
  // ... and in his mech. burn: what the beam does while it draws its line, boom: and the line when it blows up
  lasereyes: { name: 'Laser Eyes', low: true, mech: true, text: 'Burns a line along the floor, and then the line blows up', cd: sec(2.8), total: 50, at: 12, sweep: 18, first: 1.5, long: 6.2, step: .78, fuse: 13, every: 2, r: .72, burn: 22, stun: 20, boom: { dmg: 58, knock: .55, up: .13 }, high: 1.0, chip: .25, guard: 34, range: [0, 7] },
  rocketstomp: { name: 'Rocket Stomp', low: true, mech: true, text: 'Blasts off, lands on them, and a shockwave runs along the floor', cd: sec(5), ready: sec(1), total: 86, at: 12, top: 34, dive: 52, land: 60, high: 6.2, v: .2, r: 1.45, dmg: 105, knock: .7, up: .165, wave: { v: .16, far: 4.6, dmg: 46, high: .75, knock: .35, up: .11 }, chip: .3, guard: 60, range: [1.4, 9] },
  missiles: { name: 'Missiles', low: true, mech: true, text: 'Twelve missiles fly up out of his shoulders and rain down on them', cd: sec(6.5), ready: sec(2), total: 60, at: 16, n: 12, every: 3, fly: 66, r: .84, high: 1.9, dmg: 32, knock: .22, up: .06, chip: .25, guard: 14, range: [1, 12] },
  megalaser: { name: 'Mega Laser', low: true, mech: true, text: 'Charges up his chest and fires one giant beam', cd: sec(16), ready: sec(3), total: 142, at: 44, time: 76, every: 9, reach: 13, r: .62, slope: .42, turn: .05, dmg: 27, stun: 24, push: .05, last: { knock: 1, up: .13 }, chip: .3, guard: 7, range: [1, 12] },
});
/** Smoke in their lungs: their powers come back at half the speed, and so does their block. */
export const CHOKE = { cds: 2, dmg: 5, every: 15, behind: 2.2 };            // dmg, every: what standing in his smoke costs. behind: how far the smoke behind a ring reaches
/** These fly straight through him while he hides in his cloud. */
export const SHOTS = ['fireball', 'blade', 'shards', 'bubble', 'rings', 'zap', 'sawblade', 'rocketfist'];
/** Ice slows people down: how fast they still walk and dash. */
export const CHILL = { walk: .6, dash: .75 };
export const FISTS = 45;                              // how long an uppercut or the last punch of a combo from Fire sets them on fire (steps)
export const BURN = 12;                               // damage a second while someone is on fire
/** Any flame of his that touches them hurts: this much, every so many steps, for as long as they touch it. A block takes half. */
export const TOUCH = { dmg: 6, every: 12 };

// The ultimate. The bar fills from damage given (x1) and taken (x taken), and a little by itself; `need` fills it.
// leap, top, drop, land: the moments of the jump. r: how far the crater reaches to each side, deep: how deep it is.
// spikes: how far from the middle each one stands, how tall it is, and when it comes up after the slam. They climb both sides.
export const ULTS = {
  quake: { name: 'Earthquake', low: true, text: 'Leap high and slam down with both fists. The ground caves into a giant crater, and huge spikes of rock shoot up both sides of it', need: 1200, taken: .7, idle: .05,
    leap: 14, top: 44, drop: 60, land: 68, total: 112, high: 5.6, dmg: 340, blocked: .5, clear: .5, r: 3.1, deep: .8, drift: 3.4,
    spikes: [[1.2, 1.4, 7], [1.95, 2.3, 12], [2.7, 3.3, 17], [3.4, 4.4, 22]], spikeDmg: 160, then: 'from the spikes', stay: 84, sink: 24 },
  // open: the whirlpool starts to turn. pull, grasp: how hard and from how far it drags. land: it shoots up into a spout, r wide. fling: the spout throws them out.
  whirlpool: { name: 'Whirlpool', low: true, text: 'A whirlpool opens under them and drags them in. Then it shoots up as a waterspout, spins them high in the air and throws them', need: 1200, taken: .7, idle: .05,
    open: 14, land: 92, fling: 40, total: 142, pull: .05, grasp: 5.2, r: 1.75, dmg: 340, spikeDmg: 160, then: 'when it throws them', blocked: .5, drift: 0 },
  // grow: the sun appears. at: he throws it. high: how far up he floats. R: how big it is, r: how far it burns where it lands. burst: it blows up that long after it lands. fire, burns: the ground that goes on burning.
  sun: { name: 'Sun', low: true, text: 'He floats up, grows a giant sun over his head and throws it down. It lands, swells and blows up, and the ground goes on burning. Get out of the red circle', need: 1200, taken: .7, idle: .05,
    grow: 16, at: 104, land: 104, total: 148, high: 1.1, R: 2.35, v: .088, r: 2.9, burst: 24, dmg: 340, spikeDmg: 160, then: 'when it blows up', burn: 180, fire: 2.5, burns: sec(8), blocked: .5, drift: 0 },
  // go, pass: the first rush, all along the floor. Only if it hits come the cuts (dmg is the rush and the cuts together), the hang in the sky and the drop. miss: when he can act again if it didn't.
  skybreaker: { name: 'Skybreaker', low: true, text: 'He turns into wind and vanishes. If his first rush hits, he cuts through them from every side, lifts them into the sky and breaks it with them. Jump twice to clear the rush', need: 1200, taken: .7, idle: .05,
    go: 32, pass: 43, cuts: [50, 57, 63, 69, 74, 79], hang: 90, fall: 106, land: 112, total: 146, miss: 80, high: 3.0, span: 1.5, rush: 100, cut: 40, dmg: 340, spikeDmg: 160, then: 'when they land', blocked: .5, drift: 0 },
  // open: the storm breaks out, and it covers the whole map. time: how long it rages. nip, every: what it does to them, wherever they are. dmg: all of that together.
  blizzard: { name: 'Blizzard', low: true, text: 'A blizzard buries the whole map in snow and ice. It slows them down, it keeps on hurting them wherever they go, and the snow on their screen makes it hard to see. A block takes half', need: 1200, taken: .7, idle: .05,
    open: 30, land: 30, total: 58, time: 480, every: 15, nip: 14, chill: 26, dmg: 430, hits: 'About 430 damage in 8 seconds', blocked: .5, drift: 0 },
  // rise: the smoke starts to build up behind him. blows: when each one lands, how far from the middle of it hurts, and how much. mark: this many steps before that the red circle shows where. reach: how far in front of the giant its fists come down. fade: how long it takes to blow away.
  titan: { name: 'Smoke Giant', low: true, text: 'All the smoke in him rises up behind him and turns into a giant. Whatever he does, the giant does: a left, a right, and then both fists. Get out of the red circles', need: 1200, taken: .7, idle: .05,
    rise: 14, blows: [[80, 1, 100], [118, 1, 110], [162, 1.6, 250]], mark: 28, reach: 2.3, high: 2.8, fade: 60, land: 162, total: 194, dmg: 460, stun: 26, hits: '100, 110 and 250 damage', cloud: 2.9, choke: 160, blocked: .5, drift: 0 },
  // mark, grow: the red circle, and when the tree bursts out of it. hop, grab: he jumps up and gets hold of the branch, high up, out to one side. beat: one swing. n: how many of them. last: the biggest swing of all, and the giant apple. off, land: he lets go and lands.
  // drop: how many apples each swing shakes loose. wiggle: how long one hangs by a thread first. r: how big it is. rest: how long nobody can be hit again. big: the same for the giant one.
  orchard: { name: 'Apple Tree', low: true, text: 'A giant apple tree shoots up next to them. He jumps up, hangs from a branch with both hands and swings until the whole tree shakes. It rains apples, and the last one is huge. Watch the red circles', need: 1200, taken: .7, idle: .05,
    mark: 10, grow: 34, hop: 52, grab: 70, beat: 24, n: 6, off: 238, land: 260, total: 276, burst: 1.15, dmg: 60, branch: 4.3, side: 1.7, arms: 2.3,
    apple: 45, drop: 2, wiggle: 20, r: .36, reach: .66, stun: 22, rest: 20, big: { dmg: 150, r: .95, reach: 1.45, wiggle: 34 }, hits: '60 damage when it grows, 45 for each apple, and 150 for the giant one', blocked: .5, drift: 0, fade: 60 },
  // at: he slams the floor. near, slam: whoever is this close to him then. rise: the volcano comes up behind the map, blast: it erupts, finale: the last wave, everywhere except in one place. time: how long it stays, fade: how long it takes to sink. every, fly: how often it throws something, and how long that is in the air. boulder: how often a giant one. rock, blob, big: what they do.
  eruption: { name: 'Volcano', low: true, text: 'He slams the ground, and a giant volcano rises behind the map and erupts. Rocks, lava and giant boulders come flying from the back, closer and closer, and the whole screen goes crazy for them. Watch the red circles', need: 1200, taken: .7, idle: .05,
    leap: 12, at: 44, land: 44, total: 74, high: 2.4, near: 2.3, slam: 80, clear: .5, knock: .5, up: .15, rise: 62, blast: 66, time: 610, finale: 470, fade: 60, every: 16, fly: 84, boulder: 104, rest: 26, stun: 20, rock: { dmg: 32, r: .78, knock: .3, up: .02 }, blob: { dmg: 24, r: .72, knock: .2, up: .01 }, big: { dmg: 90, r: 1.4, knock: .8, up: .17, fly: 100 }, dmg: 430, hits: '32 damage for each rock, 24 for lava, and 90 for a giant boulder', blocked: .5, drift: 0 },
  // at: he calls it. lock: the red circle stops following them, burst: it comes out. again: if it missed, it comes out again that long after it dived in, warn: and this many steps before that the circle stops. arcs: how far and how high it leaps each time, and how long that takes. under: how long it is below the floor in between. bite: how close its mouth must come. bump: each time it drags them through the floor. drop: what the fall costs.
  sandworm: { name: 'Sandworm', low: true, text: 'He calls a giant sandworm. It bursts out under them, grabs them in its mouth, drags them in and out of the ground, then drops them from way up. If it misses, it comes back once more. Get out of the red circle', need: 1200, taken: .7, idle: .05,
    at: 26, lock: 24, burst: 46, again: 48, warn: 30, arcs: [[4.6, 4.2, 56], [4.6, 3.8, 46], [3.0, 6.9, 78]], under: 15, deep: 1.5, bite: 1.2, land: 26, total: 330, slam: 90, bump: 50, drop: 240, knock: 1, up: .13, dmg: 430, hits: '90 damage for the bite, 50 each time it drags them into the ground, and 240 for the fall', blocked: 1, drift: 0 },
  // top: he is up there. first, waves, every: when the bolts start, how many times, and how often. mark, lock: how long the circles are there, and how long they stay in one place. apart: how far the other two of them are from the one that follows them. last: he comes down himself.
  thundergod: { name: 'Thunder God', low: true, text: 'The sky goes black. He flies up and throws giant bolts all over the map, and then he comes down himself as the biggest bolt of all. Get out of the circles', need: 1200, taken: .7, idle: .05,
    leap: 14, top: 52, high: 4.7, first: 60, waves: 6, every: 38, mark: 46, lock: 23, r: .88, apart: 2.75, dmg: 48, knock: .35, up: .1, stun: 24, last: { mark: 62, lock: 30, r: 2.25, dmg: 200, knock: 1, up: .17 }, land: 350, total: 388, hits: '48 damage for each bolt, and 200 when he comes down', blocked: .5, drift: 0 },
  // at: he slams the floor, and it all comes out of the ground. snap: how long until it shuts, lock: for the last of that the circle no longer follows them, again: if it missed, once more after this long. r, high: whoever is in there then. reach, pull: how hard it already pulls at them before.
  // crush: three times he squeezes it together. lift, low, top: how it goes up, far: how far from him. throw, fall: and how it comes down. rest: how long until he moves again, stays: how long the scrap lies around.
  megamagnet: { name: 'Mega Magnet', low: true, text: 'Scrap steel flies in from everywhere and whirls around him. Then it snaps shut around them, he crushes it into one giant ball, and slams it down like a meteor. If it misses, it comes once more. Get out of the circle', need: 1200, taken: .6, idle: .05,
    at: 18, snap: 106, lock: 32, again: 72, r: 1.15, high: 3.2, reach: 2.4, pull: .005, crush: [26, 50, 74], lift: 88, low: 1.3, top: 4.7, far: 2.7, throw: 106, fall: 11, rest: 26, stays: 110, land: 60, snapDmg: 40, crushDmg: 36, landDmg: 200, dmg: 348, hits: '40 damage when it shuts, 36 each time he crushes it, and 200 when it comes down', blocked: 1, drift: 0 },
  // rise: he takes off while it is built around him, piece by piece. land: he comes down in it. time: how long he keeps it. size: how much bigger he is, wide: how close anybody can stand to him. take, give: how much of a hit gets through, and how much harder he punches. moves: his four powers as long as he is in it.
  mechsuit: { name: 'Mech Suit', low: true, text: 'A giant mech is built around him, piece by piece. He is twice as big, hits harder, takes half the damage and nothing stops him. And he has four new moves: Laser Eyes, Rocket Stomp, Missiles and Mega Laser', need: 1200, taken: .7, idle: .05,
    rise: 18, top: 66, high: 1.5, drop: 88, land: 96, total: 118, near: 2.6, clear: .7, slam: 80, time: sec(10), size: 1.85, wide: 1.52, take: .5, give: 1.4, reach: .75, walk: .82, moves: ['lasereyes', 'rocketstomp', 'missiles', 'megalaser'], dmg: 430, hits: '80 damage when he lands in it, and then 10 seconds of his new moves', blocked: .5, drift: 0 },
};

// The punches, with the numbers from Elemental Arena: 1, 2, 3, uppercut. The uppercut sends them up: jump after them for 1, 2, 3 and a slam back down. That is all: eight at most.
// x: damage, as a multiple of his punch. link: steps after it lands before the next one can start. air: thrown in the air, at someone an uppercut sent up.
export const COMBO = [
  { kind: 'punch', startup: 6, active: 3, recovery: 12, reach: 1.66, stun: 26, link: 6, push: .03, x: 1 },
  { kind: 'punch', startup: 7, active: 3, recovery: 12, reach: 1.66, stun: 27, link: 6, push: .03, x: 1 },
  { kind: 'punch', startup: 8, active: 3, recovery: 15, reach: 1.70, stun: 30, link: 7, push: .03, x: 4 / 3 },
  { kind: 'upper', startup: 11, active: 4, recovery: 22, reach: 1.76, link: 4, up: .172, knock: .2, x: 2 },
  { kind: 'punch', air: true, startup: 6, active: 4, recovery: 12, reach: 1.95, link: 6, x: 1 },
  { kind: 'punch', air: true, startup: 6, active: 4, recovery: 12, reach: 1.95, link: 6, x: 1 },
  { kind: 'punch', air: true, startup: 8, active: 4, recovery: 13, reach: 1.95, link: 7, x: 4 / 3 },
  { kind: 'slam', air: true, startup: 12, active: 4, recovery: 12, reach: 2.05, link: 5, up: -.30, knock: .5, x: 3 },
];
// A punch in a jump, with nobody up there: he comes down on them fist first.
export const DIVE = { kind: 'dive', startup: 5, active: 30, recovery: 6, reach: 1.62, stun: 26, push: .06, x: 4 / 3 };
/** Long combos hurt less, as in Elemental Arena. n: which hit of the combo this is. After `most` hits in a row they are thrown clear, and nothing reaches them until they are up. */
export const wane = n => Math.max(.45, 1 - .09 * Math.max(0, n - 4));
export const CHAIN = { most: 14, small: .25 };
/** How long he lies there, how long he takes to get up, and how long he can't be hit after that. slam: after a full combo, no punch lands for this long. */
export const DOWN = { lie: 14, rise: 14, safe: 2, slam: 14 };

// Hold to block. Holding it and taking hits both drain the guard; at zero it breaks.
export const GUARD = { max: 180, least: 30, refill: .7, perHit: 24, basic: .2, broken: 48 };
/** The punches of the mech: a left, a right, a hook, and one from below that sends them flying. */
export const SMASH = [
  { kind: 'punch', mech: true, startup: 8, active: 3, recovery: 14, reach: 2.35, stun: 30, link: 7, push: .04, x: 1 },
  { kind: 'punch', mech: true, startup: 8, active: 3, recovery: 14, reach: 2.35, stun: 30, link: 7, push: .04, x: 1 },
  { kind: 'punch', mech: true, startup: 9, active: 3, recovery: 17, reach: 2.40, stun: 34, link: 8, push: .04, x: 4 / 3 },
  { kind: 'upper', mech: true, startup: 12, active: 4, recovery: 26, reach: 2.45, link: 4, up: .165, knock: 1, x: 2 },
];
export const fullCombo = r => COMBO.reduce((n, m, i) => n + Math.round(r.punch * m.x * wane(i + 1)), 0);

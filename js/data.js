// Every number a designer would tune lives here.
// The fight rules are the ones from Robot Fight (brawl). The powers are the ones from Elemental Arena:
// same names, timing, recharge and share of a health bar. There a fighter has 200 health, here 2,000, so damage is x10.
export const sec = s => Math.round(s * 60);           // the fight runs at 60 steps a second
export const COMBO = ['punch', 'kick', 'punch', 'punch', 'kick', 'punch', 'kick', 'punch'];
export const ESCAPE_STEPS = [1, 4];                   // a dash breaks out of a combo after hit 2 or hit 5
// edge: how far the stage reaches to each side. pit: how far down is out. fall: share of a full health bar that a fall costs (1 = lose the round).
export const RULES = { roundTime: 99, winsNeeded: 2, walk: 3.4, edge: 6.2, pit: -7.5, fall: .25, escapeCd: sec(7) };
// A jump, a second jump in the air, and a short dash (Elemental Arena: 0.2 s, ready again after 1.1 s, once per time in the air).
export const JUMP = { first: .128, second: .124, drift: .06, turn: .0055 };
export const DASH = { cd: sec(1.1), time: 13, speed: .23 };
/** The platform, front to back, and where the far side of the gap begins. */
export const STAGE = { front: 2.4, back: 2.6, bank: 4.2 };

// To add an element: give it an entry here, its powers in ABILITIES, and what they do in sim.js (runAbility).
export const ELEMENTS = {
  earth: { name: 'Earth', role: 'Heavy and slow', hp: 2000, speed: .85, punch: 25, kick: 40, abilities: ['boulder', 'spikes', 'grab', 'mountain'], ult: 'quake',
    // the colour of this element: c1 and c2 are the dirt, light and cracks between his stones, spark is what flies off his blows, dust is what he kicks up.
    // Give every element its own, and all of him glows in it (water: blue).
    colors: { c1: 0x9a6b3c, c2: 0xd9b27c, spark: '#ffb35c', trail: '#ffc890', dust: '#e9d3ae' },
    about: 'Living stone around a glowing core. He is slow on his feet, but every power moves the ground itself.' },
  water: { name: 'Water', role: 'Stun and trap', hp: 2000, speed: 1, punch: 25, kick: 40, abilities: ['beam', 'bubble', 'whip', 'tsunami'], ult: 'whirlpool',
    colors: { c1: 0x1a78c2, c2: 0x74dcff, spark: '#62ccff', trail: '#a6e6f8', dust: '#dcf7ff' },
    about: 'The same stone, with the sea inside it. He is lighter on his feet, holds you where he wants you, and lets the wave do the rest.' },
  fire: { name: 'Fire', role: 'Fast, burns', hp: 2000, speed: 1.1, punch: 25, kick: 40, abilities: ['fireball', 'flames', 'power', 'phoenix'], ult: 'sun',
    colors: { c1: 0xb01c04, c2: 0xff5a14, spark: '#ff5a1f', trail: '#ff9a4a', dust: '#eebf9c' },
    about: 'The same stone, with a furnace inside it. He is quick, and whatever he touches keeps burning after he has moved on.' },
  air: { name: 'Air', role: 'Quick, big pushes', hp: 2000, speed: 1.2, punch: 26, kick: 41, abilities: ['blade', 'gust', 'blink', 'tornado'], ult: 'skybreaker',
    colors: { c1: 0x2f9c7c, c2: 0xaef5da, spark: '#8df2cf', trail: '#d2fff0', dust: '#e2f5ed' },
    about: 'The same stone, with the wind inside it. He is the quickest on his feet, he is never where you left him, and he loves to blow people off the edge.' },
};
// The five stones he can be made of, the same ones ELEMENT FUSION picks from.
export const STONES = { slate: 'Slate', grey: 'Grey', sand: 'Sand', clay: 'Clay', brown: 'Brown' };

// total: steps until he can act again. at: the key moment. range: distances (metres) at which the bot likes to use it.
// chip: share of the damage that gets through a block. guard: how much block it costs. first: recharge at the start of a round.
export const ABILITIES = {
  boulder: { name: 'Boulder', text: 'Rolls at them. In the air, lift it and throw it', cd: sec(4), total: 48, rise: 11, at: 30, dmg: 100, v: .164, r: .63, chip: .25, guard: 61, range: [1.7, 9],
    air: { total: 42, rise: 3, at: 24, dmg: 110, splash: 66, near: 1.67, v: .228, float: 25 } },
  spikes: { name: 'Spikes', text: 'Grow taller along a line', cd: sec(6.5), total: 43, at: 16, dmg: 120, n: 9, every: 4, first: 1.09, gap: .95, chip: .25, guard: 65, range: [1.2, 7.5] },
  grab: { name: 'Grab', text: 'Dash in and slam them. Ignores a block', cd: sec(8), total: 42, dash: [5, 25, .287], reach: 1.3, dmg: 150, slam: 31, slamTotal: 57, range: [1.6, 5] },
  mountain: { name: 'Mountain', text: 'Erupts inside the red circle. Hits don\'t stop him, and a block doesn\'t stop it', cd: sec(20), ready: sec(6), total: 96, mark: 3, at: 66, dmg: 240, r: 1.75, up: 114, stay: 150, h: 5.4, armored: true, range: [0, 8] },
  // Water. every: steps between hits while the beam is held. trap: how long they float. lash: when it leaves his hand. pull, lift: how long and how high it brings them in
  beam: { name: 'Beam', text: 'Hold the button to keep it going. It stuns them, pushes them back and breaks boulders', cd: sec(5), total: 132, at: 12, min: 27, max: 108, tail: 12, every: 10, dmg: 18, hits: '18 damage a hit, up to 11 hits', stun: 44, push: .05, reach: 7.4, slope: .4, chip: .15, guard: 9, range: [1.1, 6.6], air: { float: 122, slope: 1 } },
  bubble: { name: 'Bubble', text: 'Traps them in a floating bubble. It hurts when it pops, and hitting them pops it early', cd: sec(9), total: 36, at: 12, dmg: 30, hits: '30 damage, and 110 more when it pops', v: .085, r: .42, life: 104, trap: 130, rise: .9, pop: 110, chip: .25, guard: 50, range: [1.4, 6.5] },
  whip: { name: 'Whip', text: 'Grabs them from far away and yanks them to you. Punch right after to start a combo', cd: sec(7), total: 52, at: 17, lash: 8, dmg: 60, reach: 4.6, pull: 17, lift: .75, stun: 46, chip: .2, guard: 43, range: [1.6, 4.4] },
  tsunami: { name: 'Tsunami', text: 'A giant wave crosses the whole stage. Hits don\'t stop him, and a block doesn\'t stop it. A double jump clears it', cd: sec(45), ready: sec(10), total: 122, swell: 6, at: 78, dmg: 260, v: .1, top: 1.5, h: 3.1, armored: true, range: [1.8, 9] },
  // Fire. burn: how long they go on burning (BURN damage a second, but it never takes the last of their health). Water puts it out.
  fireball: { name: 'Fireball', text: 'A fast shot that sets them on fire. In the air he throws three', cd: sec(2.4), total: 29, at: 11, dmg: 75, v: .165, r: .34, stun: 25, push: .09, burn: 132, chip: .2, guard: 29, range: [1.8, 8],
    air: { total: 43, at: [8, 17, 27], dmg: 40, v: .149, r: .25, burn: 72, float: 34 } },
  flames: { name: 'Flames', text: 'Hold the button to keep it going. A flamethrower, up close, and the last of it blows them back', cd: sec(7), total: 147, at: 13, min: 26, max: 120, tail: 14, every: 9, dmg: 14, hits: '14 damage a hit, up to 14 hits, and they burn', stun: 20, push: .03, blow: .2, reach: 3.3, burn: 150, chip: .1, guard: 8, range: [.5, 2.7] },
  power: { name: 'Power', text: 'Flames cover him for 10 seconds. He runs faster, hits harder, and every hit sets them on fire', cd: sec(20), total: 48, at: 25, dmg: 40, hits: '40 damage if they stand close', r: 1.35, time: sec(10), run: 1.38, more: 1.25, burn: 150, range: [1.5, 9] },
  // go, end: the swoop. rise, top: he takes them up. dive, land: the way down. high: how far up.
  phoenix: { name: 'Phoenix', text: 'He spreads burning wings, grabs them, flies them high into the sky and smashes them down. Ignores a block. Jump to get away', cd: sec(32), ready: sec(8), total: 76, at: 17, go: 17, end: 40, v: .27, reach: 1.25, rise: 10, top: 48, dive: 60, land: 71, slamTotal: 104, high: 4.3, dmg: 220, burn: 132, range: [1.4, 5.6], air: { float: 0 } },
  // Air. slide: how far a blocked gust still pushes. far: how far away he can step from, ahead: how far he goes if they are further off. life, hold: how long the tornado lasts, and how long it spins them.
  blade: { name: 'Blade', text: 'A fast crescent of wind. In the air he throws two, crossed', cd: sec(1.8), total: 28, at: 9, dmg: 60, v: .1875, r: .42, stun: 22, push: .11, chip: .2, guard: 23, range: [1.6, 8.5],
    air: { total: 36, at: [8, 17], dmg: 50, v: .17, float: 26 } },
  gust: { name: 'Gust', text: 'One huge push. It blows them across the stage and sends their shots back at them', cd: sec(6), total: 44, at: 13, dmg: 40, reach: 3.1, knock: 2.1, up: .105, slide: .24, chip: .25, guard: 81, range: [.4, 2.8] },
  blink: { name: 'Step', text: 'He turns to wind, steps out behind them and knocks them into the air', cd: sec(7), total: 42, at: 8, hit: 16, dmg: 100, far: 5.6, ahead: 3.1, reach: 1.9, up: .16, chip: .25, guard: 58, range: [1.7, 5.4] },
  tornado: { name: 'Tornado', text: 'It rises in the red circle and chases them. It pulls them in, spins them and throws them. Hits don\'t stop him, and a block doesn\'t stop it', cd: sec(45), ready: sec(10), total: 92, mark: 3, at: 66, dmg: 30, spin: 22, fling: 110, hits: '250 damage if it catches them', r: .85, v: .0185, grasp: 3.4, pull: .034, life: 300, hold: 86, armored: true, range: [1.2, 8] },
};
export const BURN = 18;                               // damage a second while someone is on fire

// The ultimate. The bar fills from damage given (x1) and taken (x taken), and a little by itself; `need` fills it.
// leap, top, drop, land: the moments of the jump. r: how far the crater reaches to each side, deep: how deep it is.
// spikes: how far from the middle each one stands, how tall it is, and when it comes up after the slam. They climb both sides.
export const ULTS = {
  quake: { name: 'Earthquake', text: 'Leap high and slam down with both fists. The ground caves into a giant crater, and huge spikes of rock shoot up both sides of it', need: 1200, taken: .7, idle: .05,
    leap: 14, top: 44, drop: 60, land: 68, total: 112, high: 5.6, dmg: 340, blocked: .5, clear: .5, r: 3.1, deep: .8, drift: 3.4,
    spikes: [[1.2, 1.4, 7], [1.95, 2.3, 12], [2.7, 3.3, 17], [3.4, 4.4, 22]], spikeDmg: 160, then: 'from the spikes', stay: 84, sink: 24 },
  // open: the whirlpool starts to turn. pull, grasp: how hard and from how far it drags. land: it shoots up into a spout, r wide. fling: the spout throws them out.
  whirlpool: { name: 'Whirlpool', text: 'A whirlpool opens under them and drags them in. Then it shoots up as a waterspout, spins them high in the air and throws them', need: 1200, taken: .7, idle: .05,
    open: 14, land: 92, fling: 40, total: 142, pull: .05, grasp: 5.2, r: 1.75, dmg: 340, spikeDmg: 160, then: 'when it throws them', blocked: .5, drift: 0 },
  // grow: the sun appears. at: he throws it. high: how far up he floats. R: how big it is, r: how far it burns where it lands. burst: it blows up that long after it lands. fire, burns: the ground that goes on burning.
  sun: { name: 'Sun', text: 'He floats up, grows a giant sun over his head and throws it down. It lands, swells and blows up, and the ground goes on burning. Get out of the red circle', need: 1200, taken: .7, idle: .05,
    grow: 16, at: 104, land: 104, total: 148, high: 1.1, R: 2.35, v: .088, r: 2.9, burst: 24, dmg: 340, spikeDmg: 160, then: 'when it blows up', burn: 180, fire: 2.5, burns: sec(8), blocked: .5, drift: 0 },
  // go, pass: the first rush, all along the floor. Only if it hits come the cuts (dmg is the rush and the cuts together), the hang in the sky and the drop. miss: when he can act again if it didn't.
  skybreaker: { name: 'Skybreaker', text: 'He turns into wind and vanishes. If his first rush hits, he cuts through them from every side, lifts them into the sky and breaks it with them. Jump twice to clear the rush', need: 1200, taken: .7, idle: .05,
    go: 32, pass: 43, cuts: [50, 57, 63, 69, 74, 79], hang: 90, fall: 106, land: 112, total: 146, miss: 80, high: 3.0, span: 1.5, rush: 100, cut: 40, dmg: 340, spikeDmg: 160, then: 'when they land', blocked: .5, drift: 0 },
};

// The basic attacks. Combo hits can be linked `link` steps after they land.
export const MOVES = {
  punch: { startup: 6, active: 3, recovery: 12, reach: 1.66, stun: 26, link: 6, push: .03 },
  kick: { startup: 11, active: 3, recovery: 18, reach: 1.88, stun: 29, link: 8, push: .045, missed: 12 },
  fly: { startup: 5, active: 30, recovery: 6, reach: 1.62, stun: 24, push: .09 },
};

// Hold to block. Holding it and taking hits both drain the guard; at zero it breaks.
export const GUARD = { max: 180, least: 30, refill: .7, perHit: 24, basic: .2, broken: 48 };
export const fullCombo = r => r.punch * 5 + r.kick * 3;

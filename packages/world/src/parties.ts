// Where the European towns hold their party (Chapter 7 of each story) and what it looks like there: Madrid's neighbourhood party on the
// plaza, King's Day on the bridge in Amsterdam, the Kiezfest in Berlin's park, the party on the boulevard in Moscow. The builder is
// `buildings/town-party.ts`; the story says when it is on (`PartyDef` of the game package).
//
// Everything faces the street (north, -z), where the player comes from. The camera follows from 5 to 9 m behind the player, about 4 m up:
// nothing taller than a table stands north of a friend except the poles, and no garland hangs across there.
import { townParty, type PartyDancer } from './buildings/town-party';
import { PARTY_LIGHTING } from './festival';

const NORTH = Math.PI;
/** rotation.y of somebody at (x, z) looking at (tx, tz) */
const facing = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);

/** people dancing round a point */
const round = (cx: number, cz: number, at: ReadonlyArray<readonly [number, number]>): PartyDancer[] => at.map(([x, z]) => ({ x, z, ry: facing(x, z, cx, cz) }));

// ---------------------------------------------------------------------------------------------------------------

/** Madrid: Javi plays on a stage in the west of the plaza, Nadia waits at the edge of the dance floor, Lucía's tortilla is on the table. */
export const MADRID_PARTY = townParty({
  sign: { text: 'Fiesta del barrio', style: { bg: '#fff6e0', fg: '#b8322a', border: '#e0a52e', sub: 'sábado · 20:00', subColor: '#5a3a2a', round: 14 } },
  label: 'Fiesta',
  floor: { x0: -18.6, x1: -5, z0: 5.4, z1: 12 },
  stage: { x: -14.5, z: 13.4, ry: NORTH, w: 5, d: 2.2, h: 0.5, gear: 'guitar', cloth: ['#c8322e', '#f2c230'], curtain: '#7a2440' },
  poles: [[-19.2, 5], [-3.6, 5], [-19.4, 12], [-4.4, 12.8]],
  bulbs: [['L', 1, 0.6], ['R', 0, 0.4], ['L', 0, 0.6], [1, 3, 0.45]],
  pennants: [['L', 3, 0.35], ['R', 2, 0.15], [0, 2, 0.5]],
  colours: ['#c8322e', '#f2c230', '#3fa7a0', '#ff8fa8', '#f6f1e4'],
  light: PARTY_LIGHTING,
  tables: [{ x: -2, z: 10.6, ry: NORTH, w: 3, cloth: ['#c8322e', '#fbf6ee'], food: ['cups', 'jug', 'tortilla', 'bread', 'cake'] }],
  dancers: [
    ...round(-15.6, 8.6, [[-17.3, 9.7], [-15.3, 6.9], [-13.9, 9.5], [-17.2, 7.4]]),
    ...round(-11.4, 9.4, [[-12, 7.6], [-10.2, 10.4], [-12.2, 11]]),
  ],
  hosts: {
    nadia: { x: -6.4, z: 8.8, face: NORTH }, // from here one sees the stage between a plane tree and a lamp
    javi: { x: -14.5, z: 13.3, face: NORTH, y: 0.55 },
    lucia: { x: -2, z: 11.8, face: NORTH },
  },
  // next to Nadia, looking west along the plaza to the open sky, past the plane trees
  stand: { x: -8, z: 8.6, heading: -Math.PI / 2 },
  fireworks: { x0: -40, x1: -32, y0: 13, y1: 19, z0: 3, z1: 14 },
});

/** Amsterdam: King's Day on the bridge, everything orange: Noor in the middle, Daan's speaker, boats full of people on both sides. */
const deck = (boat: { x: number; z: number }, at: ReadonlyArray<readonly [number, number]>): PartyDancer[] =>
  at.map(([dx, dz], i) => ({ x: boat.x + dx, z: boat.z + dz, y: -0.15, ry: facing(boat.x + dx, boat.z + dz, 10, 9), top: ['#f28c1e', '#ff9d3a', '#e8743b', '#ffffff'][i % 4]! }));
const WEST_BOAT = { x: 2.9, z: 6.4, len: 6.4, hull: '#2f4f9a' };
const EAST_BOAT = { x: 17.3, z: 6.8, len: 6.4, hull: '#23232b' };
const SOUTH_BOAT = { x: 3.4, z: 13.2, len: 5.4, hull: '#7a2a24' };
export const AMSTERDAM_PARTY = townParty({
  sign: { text: 'Fijne Koningsdag!', style: { bg: '#f28c1e', fg: '#ffffff', border: '#ffffff', sub: '27 april', subColor: '#fff3df', round: 14 } },
  banner: { poles: [2, 3], y: 2.75 },
  label: 'Koningsdag',
  floor: { x0: 7, x1: 13, z0: 3, z1: 15 },
  poles: [[7.12, 3.9], [12.88, 3.9], [7.12, 14.1], [12.88, 14.1]], // against the railings
  bulbs: [[0, 3, 0.4], [1, 2, 0.4]],
  pennants: [[0, 2, 0.6], [1, 3, 0.6]],
  colours: ['#f28c1e', '#ffffff', '#f28c1e', '#c8322e', '#2f4f9a'],
  light: PARTY_LIGHTING,
  tables: [{ x: 7.44, z: 6.4, ry: Math.PI / 2, w: 2.4, cloth: ['#f28c1e', '#fff6e6'], food: ['pastries', 'jug', 'cups', 'cake'], drink: '#ff9d3a', behind: 0.4 }],
  dancers: [
    { x: 9.3, z: 13, ry: facing(9.3, 13, 10, 11), top: '#f28c1e' },
    { x: 11.2, z: 12.8, ry: facing(11.2, 12.8, 10, 11), top: '#ff9d3a' },
    ...deck(WEST_BOAT, [[-1.7, 0.2], [-0.4, -0.35], [0.8, 0.35]]),
    ...deck(EAST_BOAT, [[-1.7, -0.2], [-0.4, 0.4], [0.9, -0.2]]),
    ...deck(SOUTH_BOAT, [[-1.1, 0], [0.4, 0.2]]),
  ],
  boats: [WEST_BOAT, EAST_BOAT, SOUTH_BOAT],
  hosts: {
    noor: { x: 10, z: 9.6, face: NORTH },
    sanne: { x: 8.3, z: 10.9, face: facing(8.3, 10.9, 9.4, 6) },
    daan: { x: 11.9, z: 10.7, face: facing(11.9, 10.7, 10.6, 6) },
  },
  stand: { x: 10, z: 8, heading: 0 },
});

/** Berlin: the Kiezfest on the lawn of the park, Kofi's drums in front of the painted wall, Lena's apple cake on the table. */
export const BERLIN_PARTY = townParty({
  sign: { text: 'Kiezfest', style: { bg: '#23232b', fg: '#ffd166', border: '#e8503a', sub: 'Samstag · 19 Uhr', subColor: '#ffffff', round: 14 } },
  label: 'Kiezfest',
  floor: { x0: 37.6, x1: 50, z0: 17.8, z1: 24.6 },
  stage: { x: 44, z: 26, ry: NORTH, w: 5.2, d: 2.2, h: 0.5, gear: 'drums', cloth: ['#3a3a48', '#e8503a'], behind: 0.3 },
  poles: [[36.4, 18.2], [53.6, 18.2], [36.6, 25], [53.6, 25]],
  bulbs: [['L', 1, 0.6], ['R', 0, 0.5], [1, 3, 0.45], [0, 2, 0.45]],
  pennants: [['L', 3, 0.4], ['R', 2, 0.3]],
  colours: ['#e8503a', '#f2c230', '#3fa7a0', '#7a5bbf', '#ff8fa8'],
  light: PARTY_LIGHTING,
  tables: [{ x: 51.4, z: 22.2, ry: NORTH, w: 2.8, cloth: ['#3b7fd1', '#fbf6ee'], food: ['cups', 'jug', 'appleCake', 'bowl', 'pretzels'] }],
  dancers: [
    ...round(41.8, 21.6, [[40.4, 23], [41.6, 19.8], [43.2, 22.6], [43.5, 20.4]]),
    ...round(46.7, 22, [[45.4, 21.9], [47.6, 20.2], [47.9, 23.2]]),
  ],
  hosts: {
    jonas: { x: 38.4, z: 21.6, face: NORTH },
    kofi: { x: 44, z: 26.5, face: NORTH, y: 0.55 },
    lena: { x: 51.4, z: 23.4, face: NORTH },
  },
  // in front of Jonas, clear of the flea market's roofs, looking over the stage and the wall
  stand: { x: 38.6, z: 20, heading: 0 },
  fireworks: { x0: 38, x1: 52, y0: 14, y1: 20, z0: 37, z1: 45 },
  clear: { x0: 35, x1: 55, z0: 17, z1: 27 },
});

/** Moscow: Misha's music on the boulevard west of the pond, Leila by the dancers, Anya's sharlotka and a samovar on the table. */
export const MOSCOW_PARTY = townParty({
  sign: { text: 'Праздник на бульваре', style: { bg: '#fbf6ee', fg: '#2f4f9a', border: '#c8322e', sub: 'суббота · 19:00', subColor: '#5a3a2a', round: 14 } },
  label: 'Праздник',
  floor: { x0: -14, x1: 0, z0: 6.2, z1: 12 },
  // the stage stands east of the lime tree at (-16, 4): in front of it the camera would be in the tree's crown
  stage: { x: -5.4, z: 13.3, ry: NORTH, w: 4.6, d: 2, h: 0.5, gear: 'decks', cloth: ['#2f4f9a', '#fbf6ee'], curtain: '#24305a' },
  poles: [[-14.6, 6.4], [0.8, 7.4], [-15.4, 12.8], [0.6, 12.8]],
  bulbs: [['L', 1, 0.4], ['R', 0, 0.6], [0, 2, 0.4]],
  pennants: [['L', 3, 0.25], ['R', 2, 0.5], [1, 3, 0.35]],
  colours: ['#c8322e', '#fbf6ee', '#3b7fd1', '#f2c230'],
  light: PARTY_LIGHTING,
  tables: [{ x: -12.8, z: 10.8, ry: NORTH, w: 2.8, cloth: ['#c8322e', '#fbf6ee'], food: ['cups', 'samovar', 'sponge', 'bread', 'pastries'], drink: '#b5622a' }],
  dancers: [
    ...round(-5, 9.2, [[-6.4, 10.6], [-4.7, 7.6], [-3.2, 10.4], [-6.2, 9]]),
    ...round(-1.8, 9, [[-2.7, 8.4], [-1.3, 10]]),
  ],
  hosts: {
    leila: { x: -10.2, z: 9.6, face: NORTH },
    misha: { x: -5.4, z: 13.7, face: NORTH, y: 0.55 },
    anya: { x: -12.8, z: 12, face: NORTH },
  },
  // in front of Leila, looking east over the pond
  stand: { x: -10.4, z: 8, heading: Math.PI / 2 },
  fireworks: { x0: 12, x1: 20, y0: 13, y1: 19, z0: 0, z1: 13 },
});
